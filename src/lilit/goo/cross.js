/* It takes a line off the list: an arm goes to the first letter, leans on it and drags the stroke through to the last one. */
const { any, clamp, ease, hump } = window.LilitKit;
const { N, lump, off } = window.LilitTricks.tools;
const { U } = window.LilitDesk;

const REACHES = 0.18,
  DRAGS = 0.52,
  HOME = 0.82; // seconds: the arm is at the first letter; it is through the last one; it is home again

/** How much of the line is struck out at that moment. */
export const struck = t => ease((t - REACHES) / (DRAGS - REACHES));

/** at(part): the point of the line, in points on the page of the app. put(part): draws the stroke up to it. landed: called once. */
export const cross = (desk, { at, put, landed }) => {
  const c = [...desk.x],
    bow = any(-0.3, 0.3);
  return {
    life: HOME,
    firm: 7,
    deed: [DRAGS, landed],
    beats: [
      [REACHES, 0.3],
      [DRAGS, 0.4],
    ],
    shape: t => {
      const [x, y] = at(struck(t)).map(v => v * U),
        d = Math.hypot(x - c[0], y - c[1]) || 1,
        way = [(x - c[0]) / d, (y - c[1]) / d],
        strain = clamp(hump(t - REACHES, 0.1) + hump(t - DRAGS, 0.14));
      return lump(off(c, way[0] * 0.2 * strain, way[1] * 0.2 * strain), N, t, { a: Math.atan2(way[1], way[0]), long: 1 + 0.3 * strain });
    },
    cords: t => {
      const part = struck(t),
        out = ease(t / REACHES) * (1 - ease((t - DRAGS) / (HOME - DRAGS)));
      put(part);
      if (out < 0.05) return [];
      const [x, y] = at(part).map(v => v * U);
      return [{ b: [c[0] + (x - c[0]) * out, c[1] + (y - c[1]) * out], w: 0.11, web: 0.3, bow }];
    },
  };
};
