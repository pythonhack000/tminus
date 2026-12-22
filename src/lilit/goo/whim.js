/* What it does with itself when nobody touches it. There is no list of poses: every time two or three bends of the matter are thrown together, each with its own line,
   strength and pace, and none of those used last time is taken again. */
window.LilitWhim = (() => {
  const { TAU, clamp, mix, any, sign, ease, hump, turned } = window.LilitKit;
  // Each makes one bend. p: [along its line, across it, thickness, height] in R; a: how far it has come, 0 to 1; t: seconds since it began.
  const BENDS = {
    curl() {
      const c = any(0.7, 1.5) * sign(),
        s = any(-0.35, 0.35);
      return ([u, v, r, z], a) => {
        const k = c * a,
          d = u - s;
        return Math.abs(k) < 0.01
          ? [u, v, r, z]
          : [s + Math.sin(k * d) / k - v * Math.sin(k * d), v * Math.cos(k * d) + (1 - Math.cos(k * d)) / k, r, z];
      };
    },
    waist() {
      const from = any(-0.5, 0.5),
        to = any(-0.5, 0.5),
        w = any(0.18, 0.34),
        deep = any(0.4, 0.68),
        pace = any(0.18, 0.4);
      return ([u, v, r, z], a, t) => {
        const d = u - mix(from, to, ease(t * pace)),
          h = hump(d, w) * a;
        return [u + a * 0.18 * Math.tanh(d * 4), v * (1 - deep * h), r * (1 - 0.32 * h), z];
      };
    },
    lump() {
      const from = any(0, TAU),
        way = any(1.4, 3) * sign(),
        far = any(0.25, 0.5),
        pace = any(0.16, 0.3),
        big = any(0.2, 0.32);
      return ([u, v, r, z], a, t) => {
        const b = from + way * ease(t * pace),
          d = [u - Math.cos(b) * far, v - Math.sin(b) * far],
          l = Math.hypot(...d) || 1,
          h = a * hump(l, 0.42);
        return [u + (d[0] / l) * big * h, v + (d[1] / l) * big * h, r * (1 + 0.34 * h), z + 0.22 * h];
      };
    }, // something is carried round under the skin
    wave() {
      const k = any(2.4, 4.8),
        pace = any(0.9, 1.8) * sign(),
        big = any(0.12, 0.22);
      return ([u, v, r, z], a, t) => [u, v + a * big * Math.sin(u * k - t * pace), r, z];
    },
    fold() {
      const line = any(-0.05, 0.3),
        far = any(0.7, 0.95),
        side = any(-0.5, 0.5);
      return ([u, v, r, z], a) => {
        const d = u - line;
        if (d <= 0) return [u, v, r, z];
        const b = Math.PI * far * a;
        return [line + d * Math.cos(b), v + d * Math.sin(b) * side, r, z + d * Math.sin(b * 0.5) * 0.5];
      };
    }, // one side is lifted and laid over the other
    slip() {
      const big = any(0.22, 0.42) * sign(),
        line = any(-0.15, 0.15);
      return ([u, v, r, z], a) => [u + a * big * Math.tanh((v - line) * 5), v, r, z];
    },
    arch() {
      const big = any(0.24, 0.42) * sign();
      return ([u, v, r, z], a) => [u * (1 + 0.18 * a), v + a * big * (0.5 - (u / 0.7) ** 2), r * (1 - 0.1 * a), z];
    },
    knead() {
      const from = any(0, 40),
        big = any(0.12, 0.22),
        k = any(2.6, 4.4),
        pace = any(0.25, 0.6);
      return ([u, v, r, z], a, t) => {
        const b = Math.sin(u * k + from + t * pace) * Math.sin(v * k * 1.2 + from * 1.7 - t * pace * 0.8);
        return [u + a * big * b, v + a * big * Math.sin(v * k + from * 2.3 + t * pace), r * (1 + 0.3 * a * b), z + 0.16 * a * b];
      };
    },
    pulse() {
      const pace = any(0.16, 0.28),
        big = any(0.22, 0.36),
        w = any(0.26, 0.4);
      return ([u, v, r, z], a, t) => {
        const h = a * hump(u - mix(-0.8, 0.8, ease(t * pace)), w);
        return [u + 0.16 * h, v * (1 + big * h), r * (1 + 0.3 * h), z + 0.16 * h];
      };
    }, // a swallow that travels through it
    wring() {
      const k = any(1.6, 3) * sign(),
        pace = any(-0.5, 0.5);
      return ([u, v, r, z], a, t) => {
        const b = a * (k * u + pace * Math.sin(t * 0.8));
        return [u, v * (1 - a * 0.5 + a * 0.5 * Math.cos(b)), r * (1 - 0.14 * a * Math.abs(Math.sin(b))), z + v * Math.sin(b) * 0.6];
      };
    }, // twisted like a wet cloth
    lean() {
      const big = any(0.24, 0.42),
        end = any(1.4, 2.4);
      return ([u, v, r, z], a) => {
        const h = clamp((u + 0.7) / 1.4) ** end;
        return [u + a * big * h, v * (1 - 0.22 * a * h), r * (1 + 0.14 * a * h), z];
      };
    },
  };

  const FAR = 0.6,
    OUT = 0.72,
    SPARE = 0.2; // how far a point is ever carried, and how far out it may stand, in R
  let last = [];
  class Whim {
    constructor(t) {
      const names = Object.keys(BENDS)
        .filter(n => !last.includes(n))
        .sort(() => Math.random() - 0.5)
        .slice(0, Math.random() < 0.55 ? 2 : 3);
      last = names;
      this.names = names;
      this.born = t;
      this.bends = names.map((n, i) => {
        const late = i * any(0.3, 1.4),
          up = any(1.3, 2.8),
          stay = any(0.8, 2.8),
          down = any(1.5, 3);
        return { bend: BENDS[n](), axis: any(0, TAU), drift: any(-0.12, 0.12), late, up, off: late + up + stay, down };
      });
      this.life = Math.max(...this.bends.map(b => b.off + b.down));
    }
    /** Moves one end of a lobe. */
    warp(to, j, { x, y, R }, t) {
      const age = t - this.born;
      let p = [(to[j] - x) / R, (to[j + 1] - y) / R, 1, 0];
      for (const { bend, axis, drift, late, up, off, down } of this.bends) {
        const a = ease((age - late) / up) * (1 - ease((age - off) / down));
        if (a <= 0) continue;
        const b = axis + drift * age,
          [u, v] = turned([p[0], p[1]], -b),
          q = bend([u, v, p[2], p[3]], a, age - late),
          w = turned([q[0], q[1]], b);
        p = [w[0], w[1], q[2], q[3]];
      }
      const from = [(to[j] - x) / R, (to[j + 1] - y) / R],
        go = [p[0] - from[0], p[1] - from[1]],
        d = Math.hypot(...go) || 1,
        k = (FAR * Math.tanh(d / FAR)) / d; // however the bends add up, nothing is carried so far that it comes off
      const at = [0, 1].map(i => from[i] + go[i] * k),
        m = Math.hypot(...at),
        short = m > OUT ? (OUT + SPARE * Math.tanh((m - OUT) / SPARE)) / m : 1;
      to[j] = x + at[0] * short * R;
      to[j + 1] = y + at[1] * short * R;
      to[j + 2] *= clamp(p[2], 0.8, 1.35);
      if (!j) to[6] += p[3] * R;
    }
  }
  return { Whim, BENDS: Object.keys(BENDS) };
})();
