import { STARTED, mondayOf } from '../../supabase/functions/_shared/moves.ts';

const WEEK_MS = 6048e5;
const ms = day => Date.parse(`${day}T00:00:00Z`);
const dayOf = at => new Date(at).toISOString().slice(0, 10);

/** Недели до срока цели: что в какую пришло и сколько надо в каждую, что осталась. */
export function weeksOf(incomes, goal, saved, today) {
  const now = mondayOf(today), last = ms(goal.by), first = Math.min(ms(STARTED), ms(now));
  const came = from => incomes.reduce((a, i) => (i.date >= from && i.date < dayOf(ms(from) + WEEK_MS) ? a + (i.tjs ?? 0) : a), 0);
  const left = Math.max(1, Math.ceil((last - ms(now)) / WEEK_MS)), need = Math.max(goal.tjs - saved + came(now), 0) / left;
  return Array.from({ length: Math.max(1, Math.ceil((last - first) / WEEK_MS)) }, (_, i) => {
    const from = dayOf(first + i * WEEK_MS);
    return { from, until: dayOf(first + (i + 1) * WEEK_MS - 1), got: from > now ? 0 : came(from), need: from < now ? 0 : need, state: from < now ? 'past' : from > now ? 'ahead' : 'now' };
  });
}
