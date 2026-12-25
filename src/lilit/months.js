// Месяц и год складываются из тех же дел, что и день.
export const monthsIn = (year, scenes) => Array.from({ length: 12 }, (_, i) => {
  const id = `${year}-${String(i + 1).padStart(2, '0')}`;
  return { id, from: `${id}-01`, scenes: scenes.filter(s => s.day.startsWith(id)) };
});

/** Самый сделанный день, из равных последний. Один кадр ещё не рекорд. */
export function bestDay(scenes) {
  const days = scenes.reduce((m, s) => m.set(s.day, (m.get(s.day) ?? 0) + 1), new Map());
  const [day, n] = [...days].reduce((best, own) => (own[1] > best[1] || (own[1] === best[1] && own[0] > best[0]) ? own : best), ['', 0]);
  return n > 1 ? { day, n } : null;
}

const GROUPS = { work: ['step', 'work'], send: ['sent'], won: ['won'], biz: ['biz'], body: ['body'], film: ['film', 'post'], idea: ['idea'], money: ['money'], own: ['own'], pray: ['pray'] };
export const groupOf = kind => Object.keys(GROUPS).find(g => GROUPS[g].includes(kind));
const PRAYERS_A_DAY = 5;
/** Чем он жил, крупное первым. size от 0 до 1: пять намазов весят как одно дело. */
export function weights(scenes, prayed) {
  const all = Object.keys(GROUPS).map(id => {
    const n = id === 'pray' ? prayed : scenes.filter(s => GROUPS[id].includes(s.kind)).length;
    return { id, n, weight: id === 'pray' ? n / PRAYERS_A_DAY : n };
  }).filter(g => g.n > 0).sort((a, b) => b.weight - a.weight);
  const most = all[0]?.weight ?? 1;
  return all.map(({ id, n, weight }) => ({ id, n, size: Math.sqrt(weight / most) }));
}
