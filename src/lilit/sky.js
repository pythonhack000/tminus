const HOUR_MS = 36e5, DAY_MS = 24 * HOUR_MS, EDGE_MS = 1.5 * HOUR_MS, POINTS = 64;
const COLUMNS = [10, 30, 50, 70, 90]; // середины пяти колонок, в процентах

/** Наклоны, при которых кривая не вылезает за свои точки: на полдне она ложится, а не подпрыгивает. */
function slopes(xs, ys) {
  const steps = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  return xs.map((_, i) => {
    const a = steps[i - 1] ?? steps[i], b = steps[i] ?? a;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
}

/**
 * Путь солнца за день. Каждый намаз стоит в середине своей колонки, а высота настоящая: 1 в полдень, 0 на восходе и закате,
 * ниже нуля ночь. at(t) даёт место солнца, path(t, y) линию от начала дня до этого часа.
 */
export function skyOf(prayers) {
  const [fajr, dhuhr, asr, maghrib, isha] = prayers.map(p => p.at), sunrise = prayers[0].till;
  const turn = t => Math.cos(((t - dhuhr) / DAY_MS) * 2 * Math.PI), horizon = turn(maghrib);
  const dawnX = COLUMNS[0] + ((sunrise - fajr) / (dhuhr - fajr)) * (COLUMNS[1] - COLUMNS[0]);
  const ts = [fajr - EDGE_MS, fajr, sunrise, dhuhr, asr, maghrib, isha, isha + EDGE_MS];
  const xs = [0, COLUMNS[0], dawnX, ...COLUMNS.slice(1), 100];
  const ys = ts.map(t => (t === sunrise ? 0 : (turn(t) - horizon) / (1 - horizon)));
  const ms = slopes(xs, ys), from = ts[0], to = ts.at(-1);

  const at = time => {
    const t = Math.min(Math.max(time, from), to), i = Math.min(ts.findLastIndex(k => k <= t), ts.length - 2);
    const u = (t - ts[i]) / (ts[i + 1] - ts[i]), w = xs[i + 1] - xs[i], v = 1 - u;
    const y = (1 + 2 * u) * v * v * ys[i] + u * v * v * w * ms[i] + u * u * (3 - 2 * u) * ys[i + 1] - u * u * v * w * ms[i + 1];
    return { x: xs[i] + u * w, y };
  };
  const path = (till, toPx) => Array.from({ length: POINTS + 1 }, (_, i) => at(from + (Math.min(Math.max(till, from), to) - from) * (i / POINTS)))
    .map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${toPx(y).toFixed(2)}`).join('');
  return { from, to, low: Math.min(...ys), at, path };
}
