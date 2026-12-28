import type { Told } from '../../supabase/functions/_shared/inbox';
import type { Made } from '../../supabase/functions/_shared/tell';
import { LINES } from '../life/voice';

export type Place = { tab: string; seg?: string; id?: string; open?: boolean };
/** One line of what she made of it. Without `deed` there is nothing to take back. */
export type Row = { key: string; icon: string; name: string; where: string; to: Place; deed?: string; kind?: Made['kind']; undone: boolean; plays?: string; about?: string };

const ICON: Record<Made['kind'], string> = { task: 'now', done: 'check', step: 'deck', goal: 'flag', plan: 'now', change: 'swap', drop: 'x', income: 'money', invest: 'growth', idea: 'ideas', post: 'content', drill: 'body', pray: 'check', stage: 'deck', set: 'swap' };

const SENT = ['submitted', 'won', 'lost'];
const PLAYS: Record<Made['kind'], string> = { task: 'strike', done: 'strike', step: 'step', goal: 'step', plan: 'save', change: 'save', drop: 'drop', income: 'income', invest: 'invest', idea: 'spark', post: 'draft', drill: 'workout', pray: 'strike', stage: 'step', set: 'save' };
const SPORT = /тренир|качал|(^|\s)зал|пробеж|бег(ать|ом)?($|\s)|отжим|заряд|турник|футбол|спорт/i;
/** What she does about a thing for the day, by the names in goo/deeds.js; null when it is nothing special. */
export const dayPlay = (title: string, time?: string | null): string | null => (SPORT.test(title) ? 'workout' : time ? 'remind' : null);
/** And about one he has just closed. */
export const closedPlay = ({ kind, title }: { kind: string; title?: string | null }): string =>
  (kind === 'body' || SPORT.test(title ?? '') ? 'workout' : { step: 'step', work: 'step', post: 'draft', idea: 'spark' }[kind] ?? 'strike');
const playOf = ({ kind, title, facts }: Made): string => {
  if (kind === 'task') return dayPlay(title, facts.time) ?? PLAYS.task;
  if (kind === 'done' && facts.goal) return 'closed';
  if (kind === 'stage') return { won: 'closed', lost: 'lost', skip: 'drop' }[String(facts.to)] ?? PLAYS.stage;
  return kind === 'done' && (facts.habit === 'body' || SPORT.test(title)) ? 'workout' : PLAYS[kind];
};

function placeOf(d: Made, oppOf: (trackId: string) => string | undefined): Place {
  if (d.kind === 'step' || d.kind === 'stage') return { tab: 'opps', seg: SENT.includes(String(d.facts.to)) ? 'stats' : 'pipe', id: oppOf(d.facts.track ?? ''), open: true };
  if (d.kind === 'goal' && d.facts.amount) return { tab: 'money', seg: 'income' };
  const what = d.facts.row ? d.facts.what : d.kind;
  if (what === 'income' || what === 'invest') return { tab: 'money', seg: what };
  if (what === 'idea') return { tab: 'ideas', seg: 'atlas', id: d.ref, open: true };
  if (what === 'step') return { tab: 'opps', seg: 'pipe' };
  return { tab: what === 'post' ? 'content' : 'now' };
}

/** Everything that came of one note, in the order he said it, and last the project the note itself went to. */
export function rowsOf(told: Told, today: string, oppOf: (trackId: string) => string | undefined): Row[] {
  const rows = told.deeds.map((d): Row => ({
    key: d.id, icon: ICON[d.kind], name: d.title, where: d.undone ? LINES.tell.back(d.kind) : LINES.tell.where(d, today), to: placeOf(d, oppOf), deed: d.id, kind: d.kind, undone: d.undone, plays: playOf(d), about: d.facts.time ?? undefined,
  }));
  const { filed } = told;
  return filed ? [...rows, { key: filed.ideaId, icon: 'ideas', name: filed.title, where: 'запись легла в проект', to: { tab: 'ideas', seg: 'atlas', id: filed.ideaId, open: true }, undone: false }] : rows;
}
