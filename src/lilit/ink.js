// Черта от руки: три волоска кисти по каждой строке текста. Одна и та же строка вычёркивается всегда одинаково.
const LEAD = 5, TAIL = 9; // начинается до слова и проскакивает за него
const STEP = 34, WAVE = 1.4, RISE = 0.03, HIGHEST = 5; // раз в столько пикселей рука дрожит, на столько, и черта чуть лезет вверх
const HAIRS = [{ y: 0, end: 1 }, { y: -1.5, end: 0.94 }, { y: 1.7, end: 0.8 }]; // тонкие кончаются раньше: краска кончилась

const seedOf = text => [...text].reduce((a, c) => (a * 31 + c.codePointAt(0)) >>> 0, 7);
const dice = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 - 0.5; };

/** Волоски по строкам: d для svg и доля черты, на которой строка начинается и кончается. big: во сколько раз слова крупнее строки списка. */
export function inkOf(rows, text, big = 1) {
  const roll = dice(seedOf(text)), whole = rows.reduce((a, r) => a + r.w, 0);
  let gone = 0;
  return rows.flatMap(({ x, y, w }) => {
    const from = gone / whole, to = (gone += w) / whole;
    return HAIRS.map((hair, i) => {
      const x0 = x - LEAD + i * 2 * big, long = (w + LEAD + TAIL) * hair.end, n = Math.max(2, Math.round(long / (STEP * big)));
      const at = Array.from({ length: n + 1 }, (_, k) => [x0 + (long * k) / n, y + (hair.y + roll() * 2 * WAVE) * big - Math.min(long * RISE, HIGHEST) * (k / n - 0.5)]);
      const d = at.slice(1).map(([px, py], k) => {
        const [qx, qy] = at[k];
        return `Q${qx.toFixed(1)} ${qy.toFixed(1)} ${((qx + px) / 2).toFixed(1)} ${((qy + py) / 2).toFixed(1)}`;
      }).join('');
      return { d: `M${at[0].map(v => v.toFixed(1)).join(' ')}${d}L${at.at(-1).map(v => v.toFixed(1)).join(' ')}`, from, to, hair: i };
    });
  });
}
