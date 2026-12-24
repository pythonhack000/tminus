/* You sit there and do nothing: an arm takes hold of the headline and pulls at it, twice for show and once in earnest. */
const { any, clamp, ease, hump } = window.LilitKit;
const { N, lump, off } = window.LilitTricks.tools;
const { U } = window.LilitDesk;

const GRABS = 0.24,
  TRIES = [0.5, 0.88],
  HAULS = 1.12,
  LETS = 1.6,
  HOME = 1.95; // seconds: the arm has hold of it; the two short pulls; the long one begins; it slips out of the hand; the arm is home

/** How far it is pulled at that moment, 1 at the most. */
export const pulled = t => (t >= LETS ? 0 : clamp(0.4 * hump(t - TRIES[0], 0.09) + 0.55 * hump(t - TRIES[1], 0.09) + ease((t - HAULS) / (LETS - HAULS - 0.08))));

/** at(pull): where it is held, in points on the page of the app. put(pull): moves the thing. landed: called once, when it slips. */
export const tug = (desk, { at, put, landed }) => {
  const c = [...desk.x],
    bows = [any(-0.24, -0.1), any(0.1, 0.24)];
  return {
    life: HOME,
    firm: 7,
    deed: [LETS, landed],
    beats: [...TRIES.map(s => [s, 0.12]), [LETS, 0.6]],
    shape: t => {
      const [x, y] = at(0).map(v => v * U),
        d = Math.hypot(x - c[0], y - c[1]) || 1,
        way = [(x - c[0]) / d, (y - c[1]) / d],
        pull = pulled(t),
        falls = hump(t - LETS - 0.1, 0.12);
      return lump(off(c, -way[0] * (0.3 * pull + 0.45 * falls), -way[1] * (0.3 * pull + 0.45 * falls)), N, t, { a: Math.atan2(way[1], way[0]), long: 1 + 0.34 * pull });
    },
    cords: t => {
      const pull = pulled(t),
        out = ease(t / GRABS) * (1 - ease((t - LETS) / (HOME - LETS)));
      if (t < LETS) put(pull);
      if (out < 0.05) return [];
      const [x, y] = at(pull).map(v => v * U);
      return bows.map(bow => ({ b: [c[0] + (x - c[0]) * out, c[1] + (y - c[1]) * out], w: 0.09, web: 0.26, bow: bow * (1 - 0.8 * pull), taut: pull > 0.5 }));
    },
  };
};
