// Деньги месяца как река: источники втекают сверху, внизу русло делится на вложения и то, что на руках.
export const WIDE = 340;
const TRUNK = [30, 310], THIN = 5;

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
    outlets: [{ id: 'invest', v: Math.min(invested, total) }, { id: 'left', v: Math.max(total - invested, 0) }].filter(o => o.v > 0),
  };
}

/** Рукава: снаружи каждый стоит в своей колонке, у русла они прижаты друг к другу. Ширина это доля денег. */
export function arms(parts, height, isInlet) {
  const total = parts.reduce((a, p) => a + p.v, 0), [left, right] = TRUNK;
  let x = left;
  return parts.map((p, i) => {
    const w = (p.v / total) * (right - left), far = Math.max(Math.min(w, WIDE / parts.length - 10), THIN), mid = ((i + 0.5) * WIDE) / parts.length;
    const near = [x, x + w], out = [mid - far / 2, mid + far / 2];
    x += w;
    const [y, top, low] = [height / 2, isInlet ? out : near, isInlet ? near : out].map(v => (Array.isArray(v) ? v.map(n => n.toFixed(1)) : v));
    return { ...p, d: `M${top[0]} 0C${top[0]} ${y} ${low[0]} ${y} ${low[0]} ${height}L${low[1]} ${height}C${low[1]} ${y} ${top[1]} ${y} ${top[1]} 0Z` };
  });
}
