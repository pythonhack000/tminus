import type { SupabaseClient } from '@supabase/supabase-js';
import { readBoard } from './moveBot.ts';
import { closes, dayAt, HABITS, type Board } from './moves.ts';
import { LINES } from './voice.ts';

/** The day told back to him at half past eleven: what went out and where to, what got done, what is next. */

const DAY = 864e5, OFFSET = '+05:00';
const LINES_MAX = 6;
export type Went = { title: string; org: string | null };
export type DayFacts = {
  sent: Went[]; won: string[];
  cash: { sum: number; currency: string }[];
  steps: { what: string; of: string }[];
  projects: { title: string; state: string }[];
  /** What he closed himself, by its name, and how many times. */
  own: { name: string; n: number }[];
  prayed: number;
  next: { title: string; day: string; left: number } | null;
};

const some = <T>(xs: T[], line: (x: T) => string) => [
  ...xs.slice(0, LINES_MAX).map((x) => `· ${line(x)}`), ...(xs.length > LINES_MAX ? [`· ${LINES.report.more(xs.length - LINES_MAX)}`] : []),
];

export function reportText(f: DayFacts, day: string): string {
  const say = LINES.report, blocks = [
    f.won.length ? [say.won, ...some(f.won, (t) => t)] : [],
    f.sent.length ? [say.sent(f.sent.length), ...some(f.sent, (s) => (s.org ? `${s.title} → ${s.org}` : s.title))] : [],
    f.steps.length ? [say.steps, ...some(f.steps, (s) => `${s.of}: ${s.what}`)] : [],
    f.projects.length ? [say.projects, ...some(f.projects, (p) => `${p.title}: ${p.state}`)] : [],
    [
      f.own.length && `${say.own}: ${f.own.map((o) => (o.n > 1 ? `${o.name} ×${o.n}` : o.name)).join(', ')}.`,
      f.cash.length && `${say.cash}: ${f.cash.map((c) => `${c.sum} ${c.currency}`).join(', ')}.`,
      say.prayed(f.prayed),
      f.next && say.next(f.next.title, f.next.day, f.next.left),
    ].filter((l): l is string => Boolean(l)),
  ].filter((b) => b.length);
  const idle = !f.won.length && !f.sent.length && !f.steps.length && !f.projects.length && !f.own.length;
  return [say.head(day), ...(idle ? [say.idle] : []), ...blocks.map((b) => b.join('\n'))].join('\n\n');
}

const daysLeft = (day: string, today: string) => Math.round((Date.parse(day) - Date.parse(today)) / DAY);

/** What he did with his own hands today: habits by name, his own things by theirs. */
function ownOf(board: Board, today: string): DayFacts['own'] {
  const names = board.scenes.filter((s) => dayAt(s.at) === today).flatMap((s) => {
    const habit = HABITS.find((h) => closes(s, h));
    return habit ? [LINES.report.habits[habit]] : s.kind === 'own' && s.title ? [s.title] : [];
  });
  return [...new Set(names)].map((name) => ({ name, n: names.filter((x) => x === name).length }));
}

export async function dayFacts(db: SupabaseClient, owner: string, now: number): Promise<DayFacts & { mute: boolean }> {
  const today = dayAt(now), from = new Date(`${today}T00:00:00${OFFSET}`).toISOString();
  const [board, events, steps, projects] = await Promise.all([
    readBoard(db, owner, now),
    db.from('life_events').select('kind, title, amount, currency, ref').eq('user_id', owner).in('kind', ['submitted', 'won', 'money']).gte('at', from).order('at'),
    db.from('milestones').select('title, ru, tracks(opportunities(title))').eq('user_id', owner).gte('done_at', from).order('done_at'),
    db.from('ideas').select('title, state').eq('user_id', owner).not('project', 'is', null).not('state', 'is', null).gte('touched_at', from).order('touched_at', { ascending: false }),
  ]);
  if (events.error) throw events.error;
  if (steps.error) throw steps.error;
  if (projects.error) throw projects.error;
  const refs = events.data.filter((e) => e.kind === 'submitted' && e.ref).map((e) => e.ref as string);
  const tracks = refs.length ? await db.from('tracks').select('id, opportunities(org)').in('id', refs) : { data: [], error: null };
  if (tracks.error) throw tracks.error;
  const orgOf = new Map(tracks.data.map((t) => [t.id as string, (t.opportunities as unknown as { org: string | null } | null)?.org ?? null]));
  const of = (kind: string) => events.data.filter((e) => e.kind === kind);
  const next = board.tracks.filter((t) => t.deadline && t.deadline > now).sort((a, b) => a.deadline! - b.deadline!)[0];
  return {
    mute: board.voice === 'mute',
    sent: of('submitted').map((e) => ({ title: e.title, org: orgOf.get(e.ref) ?? null })),
    won: of('won').map((e) => e.title),
    cash: of('money').filter((e) => e.amount !== null).map((e) => ({ sum: Number(e.amount), currency: e.currency ?? '' })),
    steps: steps.data.map((m) => ({
      what: (m.ru as { t?: string } | null)?.t ?? m.title,
      of: (m.tracks as unknown as { opportunities: { title: string } | null } | null)?.opportunities?.title ?? '',
    })),
    projects: projects.data.map((p) => ({ title: p.title, state: p.state as string })),
    own: ownOf(board, today), prayed: board.prayed,
    next: next ? { title: next.title, day: dayAt(next.deadline!), left: daysLeft(dayAt(next.deadline!), today) } : null,
  };
}
