/* It takes a finished frame off the button with a long arm, swings it round and slaps it into the day it belongs to. */
const { any, clamp, ease, hump, span } = window.LilitKit;
const { N, lump, off } = window.LilitTricks.tools;
const { U, R } = window.LilitDesk;

const GRABS = 0.2,
  SWINGS = 0.32,
  LANDS = 0.68,
  HOME = 0.98; // seconds: its arm is at the frame; it has drawn it back; the frame is in its place; the arm is home again
const BACK = 0.16,
  ARCH = 0.34; // how far it draws the frame back before the throw, and how high the frame swings, both against the way there

const between = (a, b, f) => a.map((v, k) => v + (b[k] - v) * f);

/** Where the frame is at that moment, in points, and whether it is held. */
export const frameAt = (from, to, home, t) => {
  if (t < GRABS) return from;
  const drawn = between(from, home, BACK);
  if (t < SWINGS) return between(from, drawn, ease((t - GRABS) / (SWINGS - GRABS)));
  const f = clamp((t - SWINGS) / (LANDS - SWINGS)) ** 1.6,
    [x, y] = between(drawn, to, f),
    high = Math.hypot(to[0] - drawn[0], to[1] - drawn[1]) * ARCH;
  return [x + Math.sign(home[0] - x || 1) * Math.sin(f * Math.PI) * high * 0.5, y - Math.sin(f * Math.PI) * high * 0.4];
};

/** from, to: in points on the page of the app. put(at): moves the frame. landed: called once. */
export const carry = (desk, { from, to, put, landed }) => {
  const c = [...desk.x],
    home = c.map(v => v / U);
  const fingers = span(2, (_, k) => ({ side: k - 0.5, bow: any(-0.22, 0.22) }));
  return {
    life: HOME,
    firm: 7,
    deed: [LANDS, landed],
    beats: [
      [GRABS, 0.12],
      [LANDS, 0.5],
    ],
    shape: t => {
      const [x, y] = frameAt(from, to, home, t).map(v => v * U),
        d = Math.hypot(x - c[0], y - c[1]) || 1,
        way = [(x - c[0]) / d, (y - c[1]) / d],
        strain = hump(t - SWINGS, 0.1) + hump(t - LANDS, 0.12);
      return lump(off(c, -way[0] * 0.24 * strain, -way[1] * 0.24 * strain), N, t, { a: Math.atan2(way[1], way[0]), long: 1 + 0.28 * strain });
    },
    cords: t => {
      const at = frameAt(from, to, home, t),
        out = ease(t / GRABS) * (1 - ease((t - LANDS) / (HOME - LANDS)));
      put(at);
      if (out < 0.05) return [];
      return fingers.map(({ side, bow }) => {
        const tip = at.map(v => v * U),
          d = Math.hypot(tip[0] - c[0], tip[1] - c[1]) || 1;
        return {
          b: [c[0] + (tip[0] - c[0]) * out - ((tip[1] - c[1]) / d) * side * 0.2 * R, c[1] + (tip[1] - c[1]) * out + ((tip[0] - c[0]) / d) * side * 0.2 * R],
          w: 0.08,
          web: 0.24,
          bow,
        };
      });
    },
  };
};