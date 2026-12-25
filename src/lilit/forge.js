/** Названия отданных идей: взятых, найденных и той, что с тех пор уже не видна. */
export const namesOf = (study, { ideas, finds }) => study.ideas.map(id => [...ideas, ...finds].find(i => i.id === id)?.t ?? 'убранная идея');

/** Что предлагают: сперва то, где есть план. Побывавшее в кузне лежит там, второй раз его не показывают. */
export function offersOf({ finds, studies }) {
  const forged = new Set(studies.flatMap(s => s.ideas)), left = finds.filter(f => !forged.has(f.id));
  return [...left.filter(f => f.plan.length), ...left.filter(f => !f.plan.length)];
}

/** Счёт кузни одной строкой: «за 2, против 1, умерло 6». Чего не было, про то молчит. */
export function tallyOf({ voices, dead }) {
  const yes = voices.filter(v => v.yes).length, no = voices.length - yes;
  return [yes && `за ${yes}`, no && `против ${no}`, dead.length && `умерло ${dead.length}`].filter(Boolean).join(', ');
}
