import type { SupabaseClient } from '@supabase/supabase-js';
import { dayAt } from './moves.ts';
import { PILES, type Pile } from './today.ts';

const BACK_MS = 7 * 864e5;
const TRACKS: [string, string[]][] = [
  ['Взял', ['want', 'drafting', 'in_progress']], ['Подал', ['submitted']], ['Прошёл', ['accepted']], ['Отказали', ['rejected']], ['Выкинул', ['skip']],
];

/** One thing he decided in the app or in the bot. `key` changes when he changes his mind; what the forge only offers him has none. */
export type Choice = { key: string | null; did: string; what: string; url: string | null };
type Decided = { id: string; status: string; opportunities: { title: string; url: string | null; apply_deadline: string | null } | null };

/** What he chose this week: opportunities, ideas, what the forge gave him. */
export async function chosen(db: SupabaseClient, owner: string, now: number): Promise<Choice[]> {
  const since = new Date(now - BACK_MS).toISOString();
  const [tracks, ideas, studies] = await Promise.all([
    db.from('tracks').select('id, status, opportunities(title, url, apply_deadline)').eq('user_id', owner).gte('updated_at', since).order('updated_at', { ascending: false }),
    db.from('ideas').select('id, title, status').eq('user_id', owner).in('status', ['spark', 'dismissed', 'shelved']).gte('updated_at', since).order('updated_at', { ascending: false }),
    db.from('idea_studies').select('id, answer, idea_id').eq('user_id', owner).not('answer', 'is', null).gte('done_at', since).order('done_at', { ascending: false }),
  ]);
  if (tracks.error) throw tracks.error;
  if (ideas.error) throw ideas.error;
  if (studies.error) throw studies.error;
  const rows = tracks.data as unknown as Decided[];
  const idea = (did: string, kept: boolean): Choice[] => ideas.data.filter((i) => (i.status === 'spark') === kept)
    .map((i) => ({ key: `${did} ${i.id}`, did, what: i.title, url: null }));
  return [
    ...TRACKS.flatMap(([did, among]) => rows.flatMap(({ id, status, opportunities: o }) => (o && among.includes(status)
      ? [{ key: `${did} ${id}`, did, what: `${o.title}${o.apply_deadline ? ` (${dayAt(Date.parse(o.apply_deadline))})` : ''}`, url: o.url }] : []))),
    ...idea('Идеи оставил', true), ...idea('Идеи выкинул', false),
    ...studies.data.map(({ id, answer, idea_id }) => ({
      key: idea_id ? `Кузня ${id}` : null, did: 'Кузня', what: `${answer.mix?.title ?? 'ничего не выжило'} (${idea_id ? 'взял' : 'думает'}): ${answer.say}`, url: null,
    })),
  ];
}

type Offer = { id: string; title: string; url: string | null; apply_deadline: string | null; prize_usd: number | null; summary: string | null; brief: { about?: string; aim?: string } | null };
export type Card = { id: string; pile: Pile; title: string; url: string | null; till: string | null; prize_usd: number | null; about: string | null; aim: string | null };

/** The cards of the day he has not decided on yet, the same ones the app shows. */
export async function deck(db: SupabaseClient, owner: string, now: number): Promise<Card[]> {
  const today = dayAt(now);
  const [picks, tracks, later] = await Promise.all([
    db.from('daily_picks').select('pile, opportunities(id, title, url, apply_deadline, prize_usd, summary, brief)').eq('user_id', owner).eq('day', today).order('rank'),
    db.from('tracks').select('opportunity_id').eq('user_id', owner).neq('status', 'new'),
    db.from('card_snoozes').select('opportunity_id').eq('user_id', owner).gt('until', today),
  ]);
  if (picks.error) throw picks.error;
  if (tracks.error) throw tracks.error;
  if (later.error) throw later.error;
  const gone = new Set([...tracks.data, ...later.data].map((r) => r.opportunity_id as string));
  return (picks.data as unknown as { pile: Pile; opportunities: Offer | null }[])
    .flatMap(({ pile, opportunities: o }) => (o && !gone.has(o.id)
      ? [{ id: o.id, pile, title: o.title, url: o.url, till: o.apply_deadline && dayAt(Date.parse(o.apply_deadline)), prize_usd: o.prize_usd, about: o.brief?.about ?? o.summary, aim: o.brief?.aim ?? null }] : []))
    .sort((a, b) => PILES.indexOf(a.pile) - PILES.indexOf(b.pile));
}

/** A card swiped from his Mac. Answers the state the thing was already in when it is no longer a card, and changes nothing then. */
export async function decide(db: SupabaseClient, owner: string, id: string, how: 'want' | 'skip', now: number): Promise<string | null> {
  const prior = await db.from('tracks').select('status').eq('user_id', owner).eq('opportunity_id', id).maybeSingle();
  if (prior.error) throw prior.error;
  if (prior.data && prior.data.status !== 'new') return prior.data.status;
  const put = await db.from('tracks').upsert({ user_id: owner, opportunity_id: id, status: how, updated_at: new Date(now).toISOString() }, { onConflict: 'user_id,opportunity_id' });
  if (put.error) throw put.error;
  if (how === 'want') {
    const seeded = await db.rpc('seed_steps', { p_opportunity: id, p_user: owner });
    if (seeded.error) throw seeded.error;
  }
  return null;
}
