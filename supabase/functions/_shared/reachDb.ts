import type { SupabaseClient } from '@supabase/supabase-js';
import { dayAt, type Board, type SceneKind } from './moves.ts';
import type { Row } from './reach.ts';
import type { Around } from './tell.ts';
import { LINES } from './voice.ts';

const LAST = { incomes: 15, investments: 25, posts: 10, sent: 20 };
const DAY_MS = 864e5, OPENING = 60;

const opening = (text: string) => (text.length > OPENING ? `${text.slice(0, OPENING).trimEnd()}…` : text);

/** What stands written down besides the day and the goals, newest first: so that a word can find it and change it. */
export async function writtenDown(db: SupabaseClient, owner: string, board: Board, now: number): Promise<Row[]> {
  const midnight = Date.parse(`${dayAt(now)}T00:00:00+05:00`);
  const [incomes, investments, posts, scenes, steps] = await Promise.all([
    db.from('incomes').select('id, title, amount, currency, received_on, arrived, paid').eq('user_id', owner).order('created_at', { ascending: false }).limit(LAST.incomes),
    db.from('investments').select('id, title, kind, amount, currency, qty, price').eq('user_id', owner).order('created_at', { ascending: false }).limit(LAST.investments),
    db.from('post_drafts').select('id, body, status, on_day').eq('user_id', owner).order('updated_at', { ascending: false }).limit(LAST.posts),
    db.from('scenes').select('id, kind, note').eq('user_id', owner).gte('at', new Date(midnight).toISOString()).order('at'),
    db.from('milestones').select('id, title, ru').eq('user_id', owner).gte('done_at', new Date(midnight - DAY_MS).toISOString()),
  ]);
  const failed = incomes.error ?? investments.error ?? posts.error ?? scenes.error ?? steps.error;
  if (failed) throw failed;
  return [
    ...(incomes.data ?? []).map((r): Row => ({
      id: r.id, what: 'income', title: r.title, sum: Number(r.amount), paid: Number(r.paid), done: r.arrived,
      note: `${r.amount} ${r.currency}, ${r.arrived ? r.received_on : 'ещё не пришли'}`,
    })),
    ...(investments.data ?? []).map((r): Row => ({
      id: r.id, what: 'invest', title: r.title, counted: r.qty !== null, note: `${r.amount} ${r.currency}${r.qty === null ? '' : `, ${r.qty} шт по ${r.price ?? '?'}`}`,
    })),
    ...(posts.data ?? []).filter((r) => r.body.trim()).map((r): Row => ({ id: r.id, what: 'post', title: opening(r.body.trim()), done: r.status === 'posted', note: r.on_day ?? undefined })),
    ...board.drills.map((r): Row => ({ id: r.id, what: 'drill', title: r.words, note: `${r.done ? 'сделал' : 'собирается'} ${r.on ?? 'всегда'}` })),
    ...(scenes.data ?? []).map((r): Row => ({ id: r.id, what: 'scene', title: r.note ?? LINES.move.scene[r.kind as SceneKind] })),
    ...(steps.data ?? []).map((r): Row => ({ id: r.id, what: 'step', title: (r.ru as { t?: string } | null)?.t ?? r.title, done: true })),
  ];
}

/** Applications that are out and wait for an answer: the board of the day does not hold them. */
export async function sentOut(db: SupabaseClient, owner: string): Promise<Around['tracks']> {
  const { data, error } = await db.from('tracks').select('id, opportunities(title)').eq('user_id', owner).eq('status', 'submitted')
    .order('applied_at', { ascending: false, nullsFirst: false }).limit(LAST.sent);
  if (error) throw error;
  return ((data ?? []) as unknown as { id: string; opportunities: { title: string } }[]).map((t) => ({ id: t.id, title: t.opportunities.title, sent: true, steps: [] }));
}
