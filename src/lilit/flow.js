// Деньги месяца: откуда пришли и куда ушли.
/** Месяцы с доходами и всё между ними, не больше `n`, последним текущий. */
export function monthsOf(incomes, today, n = 6) {
  const now = today.slice(0, 7), first = incomes.reduce((min, i) => (i.date.slice(0, 7) < min ? i.date.slice(0, 7) : min), now);
  const months = [];
  for (let m = now; m >= first && months.length < n; m = before(m)) months.unshift({ id: m, total: incomes.reduce((a, i) => (i.date.startsWith(m) ? a + (i.tjs ?? 0) : a), 0) });
  return months;
}
const before = month => { const [y, m] = month.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };

export function flowOf(incomes, month, streams, invested) {
  const mine = incomes.filter(i => i.date.startsWith(month)), rated = mine.filter(i => i.tjs !== null);
  const total = rated.reduce((a, i) => a + i.tjs, 0);
  return {
    total, unrated: mine.filter(i => i.tjs === null),
    sources: [...new Set([...streams, ...rated.map(i => i.stream)])].map(id => ({ id, v: rated.reduce((a, i) => (i.stream === id ? a + i.tjs : a), 0) })).filter(s => s.v > 0),
    invested: Math.min(invested, total), left: Math.max(total - invested, 0),
  };
}
