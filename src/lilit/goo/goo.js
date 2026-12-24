/* The one matter everything here is made of. Two bodies of it, both lists of round cones that the shader melts into one surface:
   Clot   what she is without a body: it speaks, turns into signs, rises over her and lets her out;
   Mantle what lives behind her: two halves that part and close, threads between them, creep on the floor, a head over her shoulder.
   Units: 1433 to a metre, floor at y = 0, y grows down. */
window.LilitGoo = (() => {
  const SIZE = 20,
    STILL = [0, 0, 0, 0],
    MAX = 1500,
    TAU = Math.PI * 2,
    LOBES = 24,
    PULLS = 5,
    THREADS = 26,
    KNOTS = 9;
  const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b),
    mix = (a, b, t) => a + (b - a) * t,
    any = (a, b) => a + Math.random() * (b - a);
  const ease = x => {
      const t = clamp(x);
      return t * t * t * (t * (t * 6 - 15) + 10);
    },
    hump = (x, w) => Math.exp(-((x / w) ** 2));
  const arc = (cx, cy, r, from, to, w, n = 6) =>
    Array.from({ length: n }, (_, i) => {
      const a = mix(from, to, i / n),
        b = mix(from, to, (i + 1) / n);
      return [cx + r * Math.cos(a), cy + r * Math.sin(a), w, cx + r * Math.cos(b), cy + r * Math.sin(b), w];
    });
  // What the clot can turn into: [x, y, r, x, y, r], one unit is its radius, y up.
  const SHAPES = {
    heart: [
      [-0.4, 0.3, 0.43, -0.4, 0.3, 0.43],
      [0.4, 0.3, 0.43, 0.4, 0.3, 0.43],
      [-0.4, 0.28, 0.42, 0, -0.72, 0.07],
      [0.4, 0.28, 0.42, 0, -0.72, 0.07],
      [0, 0.1, 0.34, 0, -0.45, 0.2],
    ],
    finger: [
      [-0.22, -0.52, 0.3, 0.24, -0.52, 0.3],
      [-0.22, -0.24, 0.24, 0.26, -0.24, 0.24],
      [-0.4, -0.04, 0.15, -0.4, 0.02, 0.145],
      [0.115, -0.1, 0.15, 0.115, 0.46, 0.135],
      [0.115, 0.46, 0.135, 0.115, 0.96, 0.1],
      [-0.14, 0.0, 0.15, -0.14, 0.06, 0.145],
      [0.38, -0.06, 0.14, 0.38, -0.02, 0.135],
      [-0.5, -0.62, 0.15, -0.62, -0.3, 0.13],
      [-0.62, -0.3, 0.13, -0.18, -0.24, 0.115],
      [0, -0.7, 0.28, 0, -1.25, 0.4],
    ],
    dollar: [
      ...arc(0, 0.34, 0.34, 0.35, 4.71, 0.13),
      ...arc(0, -0.34, 0.34, 1.57, -2.79, 0.13),
      [0, 0.96, 0.075, 0, 0.6, 0.075],
      [0, -0.6, 0.075, 0, -0.96, 0.075],
    ],
  };

  /** Two numbers from -1 to 1 in the place of one: what a cone is made of at its start and at its end. The ink takes them apart again. */
  const both = (a, b) => Math.round(clamp(a, -1, 1) * 200 + 200) * 8 + clamp(b, -1, 1) + 2;

  class Cones {
    constructor(max = MAX) {
      this.max = max;
      this.cones = new Float32Array(max * SIZE);
      this.count = 0;
      this.t = 0;
      this.raw = 0;
      this.free = 1;
      this.frame = STILL;
      this.from = this.rawFrom = null;
      this.rim = 1.5;
    }
    /** raw: 0 skin, 1 torn meat. free: 0 where it grows out of what is painted under it, above 1 the windows that lie over it: see depth.js. frame: how far the matter has been carried off, so that the pattern goes with it: cos - 1 and sin of the turn, then the shift in R. They hold for everything added until they are changed. */
    add(ax, ay, ar, bx, by, br, z = 0, from = 0, on = 0) {
      if (this.count < this.max && Math.max(ar, br) > 0.4)
        this.cones.set(
          [
            ax,
            ay,
            ar,
            z,
            bx,
            by,
            br,
            z,
            from,
            on,
            both(this.rawFrom ?? this.raw, this.raw),
            this.free,
            ...(this.from ?? this.frame),
            ...this.frame,
          ],
          this.count++ * SIZE,
        );
    }
    /** A run of cones that reads as one smooth piece: [x, y, r, height, raw, frame, free] each, the last four if they matter. */
    chain(points) {
      for (let k = 1; k < points.length; k++) {
        const was = this.count;
        this.raw = points[k][4] ?? this.raw;
        this.frame = points[k][5] ?? this.frame;
        this.free = points[k][6] ?? this.free;
        this.from = points[k - 1][5];
        this.rawFrom = points[k - 1][4];
        this.add(...points[k - 1].slice(0, 3), ...points[k].slice(0, 3), points[k - 1][3] ?? 0, +(k > 1), +(k < points.length - 1));
        if (this.count > was) this.cones[this.count * SIZE - 13] = points[k][3] ?? 0;
      }
      this.from = this.rawFrom = null;
    }
    /** The same for a run that is thicker than its steps are long: no joints, the pieces simply melt. */
    flesh(points) {
      for (let k = 1; k < points.length; k++) {
        const was = this.count,
          [a, b] = [points[k - 1], points[k]];
        this.raw = b[4] ?? this.raw;
        this.frame = b[5] ?? this.frame;
        this.free = b[6] ?? this.free;
        this.from = a[5];
        this.rawFrom = a[4];
        this.add(a[0], a[1], a[2], b[0], b[1], b[2], a[3] ?? 0);
        if (this.count > was) this.cones[this.count * SIZE - 13] = b[3] ?? 0;
      }
      this.from = this.rawFrom = null;
    }
    /** The rectangle it all fits in, with some room round it. */
    box(room) {
      const b = [1e9, 1e9, -1e9, -1e9];
      for (let i = 0; i < this.count; i++)
        for (const j of [0, 4]) {
          const [x, y, r] = this.cones.subarray(i * SIZE + j, i * SIZE + j + 3);
          b[0] = Math.min(b[0], x - r - room);
          b[1] = Math.min(b[1], y - r - room);
          b[2] = Math.max(b[2], x + r + room);
          b[3] = Math.max(b[3], y + r + room);
        }
      return b;
    }
    /** A thread between two bodies: it sags, thins in the middle and, once it is cut, draws back into both ends. */
    string(A, B, { r, foot, sag, cut = 0, seed = 0 }) {
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1,
        n = 9,
        at = u => {
          const h = 4 * u * (1 - u);
          return [mix(A[0], B[0], u) + Math.sin(this.t * 2.1 + seed) * h * L * 0.02, mix(A[1], B[1], u) + h * sag * L];
        };
      const thick = u => r + foot * (Math.exp(-u * 9) + Math.exp(-(1 - u) * 9)),
        half = (from, to, end) => {
          const run = Array.from({ length: n }, (_, k) => {
            const u = mix(from, to, k / (n - 1));
            return [...at(u), Math.max(thick(u) * (end ? 1 - (k / (n - 1)) ** 2 : 1), 0.5)];
          });
          this.chain(run);
        };
      if (!cut) return half(0, 1, false);
      const left = 0.5 * (1 - ease(cut)) + 0.02;
      half(0, left, true);
      half(1, 1 - left, true);
    }
  }

  /** A thread with weight: it is thrown about by whatever carries it, so its end always comes last. */
  class Whip {
    constructor(i, n = KNOTS) {
      this.i = i;
      this.seed = i * 2.17;
      this.len = 0.5 + ((i * 7) % 11) / 14;
      this.w = 0.7 + ((i * 5) % 7) / 10;
      this.n = n;
      this.x = null;
      this.lunge = 0;
      this.lungeV = 0;
      this.lungeTo = 0;
      this.at = any(0.5, 6);
    }
    /** root and dir: where it leaves the body; L: how long it wants to be. */
    step(dt, root, dir, L, bend, wind) {
      const { n } = this,
        seg = L / n;
      if (!this.x) {
        this.x = Array.from({ length: n + 1 }, (_, k) => [root[0] + dir[0] * seg * k, root[1] + dir[1] * seg * k]);
        this.p = this.x.map(q => [...q]);
      }
      const side = [-dir[1], dir[0]],
        keep = Math.pow(0.03, dt);
      this.x[0] = [...root];
      for (let k = 1; k <= n; k++) {
        const f = k / n,
          q = this.x[k],
          b = this.p[k],
          v = [(q[0] - b[0]) * keep, (q[1] - b[1]) * keep],
          s = (bend * f * f + 0.12 * Math.sin(f * 7 - wind * 1.7 + this.seed) * f) * L * 0.8;
        const want = [root[0] + dir[0] * L * f + side[0] * s, root[1] + dir[1] * L * f + side[1] * s],
          pull = mix(34, 9, f) * dt; // the end is held loosest
        this.p[k] = [...q];
        this.x[k] = [q[0] + v[0] + (want[0] - q[0]) * Math.min(pull, 1), q[1] + v[1] + (want[1] - q[1]) * Math.min(pull, 1)];
      }
      for (let r = 0; r < 3; r++)
        for (let k = 1; k <= n; k++) {
          const a = this.x[k - 1],
            b = this.x[k],
            d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
            over = (d - seg * 1.25) / d;
          if (over > 0) {
            b[0] -= (b[0] - a[0]) * over;
            b[1] -= (b[1] - a[1]) * over;
          }
        }
    }
    get tip() {
      return this.x[this.n];
    }
    /** Every so often it shoots out, hangs there and is pulled home. */
    hunt(dt, t, lively) {
      if (t > this.at) {
        const out = this.lungeTo > 0;
        this.lungeTo = out ? 0 : any(0.45, 1);
        this.at = t + (out ? any(2, 8) : any(0.35, 1.3)) / (0.4 + lively);
      }
      this.lungeV += ((this.lungeTo - this.lunge) * (this.lungeTo ? 70 : 26) - this.lungeV * 7) * dt;
      this.lunge += this.lungeV * dt;
    }
    /** A sinew: broad where it grows out of the body, then lean, and a point at the end. Drawn as a curve through its knots. */
    run(w, steps = 15) {
      const { x, n } = this,
        at = f => {
          const u = Math.min(f * n, n - 1e-6),
            i = Math.floor(u),
            t = u - i,
            p = [x[Math.max(i - 1, 0)], x[i], x[i + 1], x[Math.min(i + 2, n)]];
          return [0, 1].map(
            k =>
              0.5 *
              (2 * p[1][k] +
                (p[2][k] - p[0][k]) * t +
                (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t +
                (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t ** 3),
          );
        };
      return Array.from({ length: steps + 1 }, (_, k) => {
        const f = k / steps;
        return [...at(f), w * (0.8 * Math.exp(-f * 4.6) + 0.34 * (1 - f) ** 0.9) + 0.4];
      });
    }
  }

  class Clot extends Cones {
    constructor() {
      super();
      this.lobes = Array.from({ length: LOBES }, (_, i) => {
        const a = i * 2.39996,
          d = i ? 0.16 + 0.42 * Math.sqrt(i / LOBES) * (0.62 + ((i * 5) % 7) * 0.09) : 0;
        return {
          i,
          a,
          d,
          r: i ? 0.47 - 0.34 * d + ((i * 3) % 5) * 0.016 - (i > 15 ? 0.1 : 0) : 0.52,
          k: 26 + ((i * 7) % 9) * 5,
          seed: i * 1.93,
          x: null,
          v: new Float64Array(6),
        };
      });
      this.pulls = Array.from({ length: PULLS }, (_, i) => ({ i, seed: i * 2.7 + 1, phase: 'rest', t0: 0, d: 0.3 + i * 0.42 }));
      this.whips = Array.from({ length: THREADS }, (_, i) => new Whip(i));
      this.hunter = { on: 0, x: 0, y: 0, vx: 0, vy: 0 };
    }
    kick(power) {
      this.lobes.forEach(l => {
        if (l.x) {
          const p = power * any(18, 60);
          l.v[0] += Math.cos(l.a) * p;
          l.v[1] += Math.sin(l.a) * p;
          l.v[3] += Math.cos(l.a) * p;
          l.v[4] += Math.sin(l.a) * p;
        }
      });
      this.pulls.forEach(q => {
        if (q.phase === 'rest') q.d = Math.min(q.d, this.t - q.t0 + Math.random() * 0.25);
      });
    }
    /** e: { x, y, R, over 0..1 (how much of her it covers), drain 0..1 (how far it has run down off her), voice [loud, petals, round, phase], shape, morph, view, ptr, flow, amp, think, flat, horn, still, sway } */
    step(dt, e) {
      this.t += dt;
      this.count = 0;
      this.e = e;
      const { R } = e,
        shape = e.shape ? SHAPES[e.shape] : null,
        own = 1 - e.over;
      this.lobes.forEach((l, i) => {
        const w = (k, p) => Math.sin(e.flow * k + l.seed * p),
          spin = e.flow * 0.16 + e.think * e.flow * 0.5,
          a = l.a + spin,
          d = l.d * (1 - 0.25 * e.think),
          swell = 1 + 0.035 * w(1.7, 2) + 0.1 * e.amp * w(9, 3);
        const long = 0.2 * Math.sin(e.flow * 0.37),
          turn = e.flow * 0.11,
          u = Math.cos(a - turn) * d * (1 + long),
          q_ = Math.sin(a - turn) * d * (1 - long);
        let x = e.x + (u * Math.cos(turn) - q_ * Math.sin(turn) + 0.12 * w(0.61, 1) + 0.05 * w(1.13, 2.3)) * R,
          y = e.y + (u * Math.sin(turn) + q_ * Math.cos(turn) + 0.12 * w(0.53, 1.7) + 0.05 * w(1.31, 1.1)) * R,
          r = l.r * R * swell,
          dx = 0.16 * R * w(0.47, 0.9),
          dy = 0.16 * R * w(0.39, 1.4);
        if (e.voice?.[0] > 0.01 && l.d > 0.2) {
          const [loud, petals, round, ph] = e.voice,
            da = Math.atan2(y - e.y, x - e.x),
            p = loud * R * 0.2 * mix(Math.cos(da * petals + 0.6 * Math.sin(ph * 0.13)), 0.35 + 0.5 * Math.sin(ph * 0.8), round);
          x += Math.cos(da) * p;
          y += Math.sin(da) * p;
        }
        if (e.ptr) {
          const lx = e.ptr[0] - x,
            ly = e.ptr[1] - y,
            m = (R * 0.13) / Math.max(Math.hypot(lx, ly), R * 0.6);
          x += lx * m;
          y += ly * m;
        }
        if (e.flat > 0.01) {
          x = e.x + (x - e.x) * (1 + 0.45 * e.flat);
          y = e.y + (y - e.y) * (1 - 0.72 * e.flat) + R * 0.5 * e.flat;
          r *= 1 - 0.42 * e.flat;
          dy *= 1 - e.flat;
        }
        let to = [x - dx, y - dy, r, x + dx, y + dy, r * 0.94];
        if (e.over > 0) {
          // a column round her: three abreast, eight high; it drains from the top, so her face comes out first
          const row = Math.floor(i / 3),
            col = (i % 3) - 1,
            h = row / 7,
            sunk = ease(clamp(e.drain * 1.7 - (1 - h) * 0.7)),
            tall = mix(2330 * h + 40, 30, sunk),
            wide = mix(150 + 60 * Math.sin(h * 3) + 26 * w(0.9, 1), 330, sunk),
            rad = mix(250 - 60 * h * h, 74, sunk) * (1 - smoothen(0.86, 1, e.drain));
          const cx = e.sway * h + col * wide + 18 * w(0.8, 1),
            cy = -tall + 16 * w(0.7, 2),
            column = [cx, cy - rad * 0.25 * (1 - sunk), rad, cx + 20 * w(0.6, 2), cy + rad * 0.25 * (1 - sunk), rad];
          to = to.map((q, k) => mix(q, column[k], ease(clamp(e.over * 1.5 - h * 0.5))));
        }
        if (shape && e.morph > 0.02) {
          const c = shape[i % shape.length],
            inner = i < shape.length ? 1 : 0.55;
          to = [e.x + c[0] * R, e.y - c[1] * R, c[2] * R * inner, e.x + c[3] * R, e.y - c[4] * R, c[5] * R * inner];
          if (e.shape === 'heart')
            to = to.map((q, k) => (k % 3 === 2 ? q * (1 + 0.05 * Math.pow(Math.max(Math.sin(this.t * 5.2), 0), 5)) : q));
        }
        if (!l.x) l.x = Float64Array.from(to);
        const k = l.k * (shape ? 1.7 : 1) * (1 + 2 * e.over),
          n = 2;
        for (let s = 0; s < n; s++)
          for (let j = 0; j < 6; j++) {
            l.v[j] += (((to[j] - l.x[j]) * k - l.v[j] * 1.75 * Math.sqrt(k)) * dt) / n;
            l.x[j] += (l.v[j] * dt) / n;
          }
        const near = shape ? 0 : (1 - Math.min(l.d / 0.58, 1) ** 2) * 0.1;
        this.add(l.x[0], l.x[1], Math.max(l.x[2], 1), l.x[3], l.x[4], Math.max(l.x[5], 1), near * R * own);
      });
      const quiet = (shape ? 1 - e.morph : 1) * own;
      if (quiet > 0.05) this.hair_(dt, quiet);
      else
        this.whips.forEach(q => {
          q.x = null;
        });
      if (!e.still && own > 0.5) {
        this.pulls.forEach(q => this.pull(q));
        this.hunt(dt);
      }
      if (e.horn > 0.02 && own > 0.7)
        for (const m of [-1, 1])
          this.chain(
            Array.from({ length: 8 }, (_, k) => {
              const f = k / 7;
              return [
                e.x + m * R * (0.36 + 0.34 * f + 0.16 * f * f - 0.2 * f ** 4),
                e.y - R * (0.46 + 0.98 * f * e.horn),
                R * (0.24 * Math.pow(1 - f, 1.1) + 0.005) * clamp(e.horn * 1.4),
              ];
            }),
          );
      return this.count;
    }
    /** Threads all round it. A sound throws them out in the same figure that stands on the skin. */
    hair_(dt, quiet) {
      const { x, y, R, flow, flat, amp, burst = 0, voice = [0, 3, 0, 0] } = this.e;
      for (const q of this.whips) {
        const creep =
            Math.max(Math.sin(flow * (0.42 + q.w * 0.2) + q.seed) * 0.5 + Math.sin(flow * 0.29 + q.seed * 1.7) * 0.3 + 0.45, 0.05) * q.len,
          a = (q.i / THREADS) * TAU + 0.14 * Math.sin(q.seed * 3) + flow * 0.04 + 0.1 * Math.sin(flow * 0.5 + q.seed);
        const petal = mix(Math.max(Math.cos(a * voice[1]), 0) ** 2, 0.55 + 0.45 * Math.sin(voice[3] * 0.7 + q.i * 2.4), voice[2]),
          sound = voice[0] * (petal + 0.22 * Math.sin(voice[3] * 1.3 + q.i * 1.9));
        const d = R * (0.56 - 0.1 * flat),
          dir = [Math.cos(a), Math.sin(a)],
          root = [x + dir[0] * d * (1 + 0.35 * flat), y + dir[1] * d * (1 - 0.7 * flat) + R * 0.5 * flat];
        q.hunt(dt, this.t, amp);
        q.step(
          dt,
          root,
          dir,
          R * (0.1 + 0.3 * creep + 0.62 * q.lunge * q.len + 0.44 * Math.max(sound, 0) + 0.24 * burst) * (1 - 0.5 * flat) * quiet,
          Math.sin(flow * 0.6 + q.seed) * (1.1 - 0.7 * q.lunge),
          flow,
        );
        this.chain(q.run(R * 0.115 * q.w * quiet));
      }
      this.whips.forEach((q, i) => {
        const n = this.whips[(i + 1) % THREADS];
        for (let k = 3; k <= q.n; k++) {
          const A = q.x[k],
            B = n.x[k],
            dx = B[0] - A[0],
            dy = B[1] - A[1],
            d = Math.hypot(dx, dy) || 1,
            gap = R * 0.1;
          if (d < gap) {
            const p = ((gap - d) / d) * 0.12;
            A[0] -= dx * p;
            A[1] -= dy * p;
            B[0] += dx * p;
            B[1] += dy * p;
          }
        }
      });
    }
    root(q) {
      const { x, y, R } = this.e;
      return [x + Math.cos(q.a) * R * 0.2, y + Math.sin(q.a) * R * 0.2];
    }
    /** How far the edge of the window is from p along angle a, and which way that edge runs. */
    edge(p, a) {
      const [cx, cy, w, h] = this.e.view,
        c = Math.cos(a),
        s = Math.sin(a),
        ex = c > 0 ? (cx + w - p[0]) / c : c < 0 ? (cx - w - p[0]) / c : 1e9,
        ey = s > 0 ? (cy + h - p[1]) / s : s < 0 ? (cy - h - p[1]) / s : 1e9;
      return ex < ey ? { d: ex, along: Math.PI / 2 } : { d: ey, along: 0 };
    }
    born(q) {
      const { R, think } = this.e;
      q.a = (q.i / PULLS) * TAU + any(-0.42, 0.42) + this.t * 0.13;
      const from = this.root(q),
        wall = this.edge(from, q.a),
        neck = R * any(0.04, 0.085);
      q.stuck = wall.d < R * 1.25 && wall.d > R * 0.35 && Math.random() < 0.8;
      const d = q.stuck ? wall.d + 6 : Math.min(R * any(0.78, 1.08) * (1 - 0.3 * think), wall.d * 0.92);
      Object.assign(q, {
        phase: 'grow',
        t0: this.t,
        d: any(0.75, 1.25),
        to: [from[0] + Math.cos(q.a) * d, from[1] + Math.sin(q.a) * d],
        along: wall.along,
        neck,
        base: R * any(0.18, 0.28),
        foot: neck * (q.stuck ? 1.1 : 0.12),
        sag: any(0.02, 0.13),
        cut: any(0.46, 0.66),
        toes: Array.from({ length: 4 }, () => any(-1, 1)),
        ties: Array.from({ length: 2 }, () => [any(0.3, 0.55) * (Math.random() < 0.5 ? -1 : 1), any(0.55, 0.9), any(0.04, 0.12)]),
      });
    }
    pull(q) {
      const age = this.t - q.t0,
        p = age / q.d,
        { flat, think, shape } = this.e,
        busy = flat > 0.4 || shape;
      if (q.phase === 'rest') {
        if (p > 1 && !busy) this.born(q);
        return;
      }
      const from = this.root(q),
        S = { base: q.base, neck: q.neck, foot: q.foot, sag: q.sag, seed: q.seed };
      if (busy && q.phase !== 'snap') Object.assign(q, { phase: 'snap', t0: this.t, d: 0.8 });
      if (q.phase === 'grow') {
        const g = ease(p);
        this.strand(from, [mix(from[0], q.to[0], g), mix(from[1], q.to[1], g)], {
          ...S,
          base: q.base * (0.4 + 0.6 * g),
          neck: q.neck * (1.5 - 0.5 * g),
        });
        if (p >= 1) Object.assign(q, { phase: 'hold', t0: this.t, d: q.stuck ? any(2, 4.6) : any(0.8, 1.9) });
        return;
      }
      const splay = k => {
        if (q.stuck)
          for (const s of q.toes)
            this.add(
              q.to[0],
              q.to[1],
              q.foot * 0.8 * k,
              q.to[0] + Math.cos(q.along) * s * q.neck * 4 * k,
              q.to[1] + Math.sin(q.along) * s * q.neck * 4 * k,
              q.foot * 0.16 * k,
            );
      };
      if (q.phase === 'hold') {
        const thin = 1 - 0.86 * ease(p);
        this.strand(from, q.to, { ...S, neck: q.neck * thin, sag: q.sag * (0.4 + 0.9 * p) });
        splay(ease(age / 0.7));
        this.cling(q, from, clamp(p * 1.35), ease(age / 0.7));
        if (p >= 1) Object.assign(q, { phase: 'snap', t0: this.t, d: 1.15 });
        return;
      }
      const back = 1 - Math.pow(1 - clamp(p), 3),
        wobble = Math.sin(age * 17) * Math.exp(-age * 4.5) * 0.1,
        left = 1 - ease(p * 1.05);
      this.strand(from, q.to, {
        ...S,
        neck: mix(q.neck * 0.16, q.base * 0.32, back),
        foot: q.neck * 0.12,
        until: q.cut * (1 - back) + 0.02,
        sag: q.sag * 1.3 + wobble,
      });
      if (q.stuck) {
        this.strand(q.to, from, {
          ...S,
          base: q.foot * 1.1 * left,
          neck: q.neck * 0.15 * left,
          foot: q.neck * 0.12 * left,
          until: (1 - q.cut) * (1 - back) + 0.02,
          sag: q.sag * 1.3,
        });
        splay(left);
      }
      if (p >= 1) Object.assign(q, { phase: 'rest', t0: this.t, d: any(0.1, 1.6) * (1 + think * 2) });
    }
    /** Threads that still stick to the mass on both sides of a piece that has pulled away. They go first. */
    cling(q, from, p, grown) {
      const dx = q.to[0] - from[0],
        dy = q.to[1] - from[1],
        L = Math.hypot(dx, dy) || 1,
        nx = -dy / L,
        ny = dx / L,
        big = q.base / 0.3;
      for (const [side, f, sag] of q.ties) {
        const r = big * 0.022 * (1 - ease(p)) * grown;
        if (r < 1) continue;
        const out = (this.e.R * 0.42) / L;
        this.string(
          [from[0] + dx * out + nx * side * big * 1.1, from[1] + dy * out + ny * side * big * 1.1],
          [from[0] + dx * f, from[1] + dy * f],
          { r, foot: big * 0.08 * grown, sag: sag * grown },
        );
      }
    }
    /** One stretched sinew: wide where it leaves the mass, thinner all the way to its end. */
    strand(A, B, { base, neck, foot, sag = 0, seed = 0, until = 1 }) {
      const dx = B[0] - A[0],
        dy = B[1] - A[1],
        L = Math.hypot(dx, dy) || 1,
        nx = -dy / L,
        ny = dx / L,
        f_ = this.e.flow,
        ride = this.e.R * 0.56; // a limb starts as a tendon on top of the mass
      const at = f => {
        const w = Math.sin(Math.PI * f),
          s = w * (Math.sin(3.4 * f - f_ * 1.05 + seed) * 0.085 + Math.sin(6.6 * f + f_ * 0.7 + seed * 2) * 0.03) * L,
          g = w * sag * L;
        return [A[0] + dx * f + nx * s, A[1] + dy * f + ny * s + g];
      };
      const wide = f =>
          Math.max(
            neck + Math.max(base - neck, 0) * Math.exp(-Math.pow((f * L) / (base * 1.5), 1.25)) + (foot - neck) * Math.pow(f / until, 2.2),
            1.2,
          ),
        steps = Math.round(clamp((until * L) / 42, 2, 9));
      this.chain(
        Array.from({ length: steps + 1 }, (_, k) => {
          const f = (until * k) / steps;
          return [...at(f), wide(f), ride * Math.max(1 - (f * L) / (this.e.R * 0.85), 0) ** 1.4];
        }),
      );
    }
    /** One piece goes after the pointer. */
    hunt(dt) {
      const h = this.hunter,
        { ptr, R, x, y, shape, flat } = this.e;
      if (ptr && !shape && flat < 0.3) h.a = Math.atan2(ptr[1] - y, ptr[0] - x);
      const from = this.root({ a: h.a ?? 0 }),
        far = ptr ? Math.hypot(ptr[0] - from[0], ptr[1] - from[1]) : 1e9,
        want = ptr && !shape && flat < 0.3 && far < R * 1.6 && far > R * 0.25;
      if (!h.on && want) Object.assign(h, { on: 0.01, x: from[0], y: from[1], vx: 0, vy: 0 });
      if (!h.on) return;
      h.on = clamp(h.on + (want ? dt * 2.2 : -dt * 1.6), 0, 1);
      const tx = want ? ptr[0] : from[0],
        ty = want ? ptr[1] : from[1],
        k = want ? 26 : 34;
      h.vx += ((tx - h.x) * k - h.vx * 1.7 * Math.sqrt(k)) * dt;
      h.vy += ((ty - h.y) * k - h.vy * 1.7 * Math.sqrt(k)) * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      const L = Math.hypot(h.x - from[0], h.y - from[1]),
        g = ease(h.on);
      if (L > 8)
        this.strand(from, [h.x, h.y], {
          base: R * 0.2 * g,
          neck: (R * 0.06 * g) / Math.sqrt(Math.max(L / R, 0.5)),
          foot: R * 0.01 * g,
          sag: 0.05,
          seed: 5,
        });
    }
  }
  const smoothen = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  class Mantle extends Cones {
    constructor() {
      super();
      this.open = 0.3;
      this.openV = 0;
      this.openTo = 0.3;
      this.openAt = 1;
      this.head = { x: 420, y: -2120, vx: 0, vy: 0 };
      this.side = 1;
      this.sideAt = 9;
      this.ties = Array.from({ length: 8 }, (_, i) => ({
        f: 0.2 + 0.095 * i,
        g: 0.2 + 0.095 * i + any(-0.09, 0.09),
        most: any(0.42, 0.95),
        cut: 0,
        seed: i * 2.3,
        sag: any(0.02, 0.16),
      }));
      this.creep = Array.from({ length: 14 }, (_, i) => ({
        i,
        a: (i / 14) * TAU + any(-0.14, 0.14),
        L: any(260, 560),
        g: Math.random() * 0.6,
        to: 1,
        at: any(0.5, 4),
        rate: any(0.16, 0.34),
        seed: i * 1.7,
        fork: any(0.3, 0.6) * (i % 2 ? 1 : -1),
      }));
      this.whips = Array.from({ length: 22 }, (_, i) => new Whip(i, 6));
    }
    /** Where half m of it stands at height f (0 floor, 1 top) and how thick it is there. */
    spine(m, f) {
      const { flow, sway, tall } = this.e,
        o = this.open,
        lead = m === this.side,
        top = lead ? 1 : 0.8,
        y = -f * tall * top,
        arch = Math.pow(Math.sin(Math.PI * Math.min(f * 0.96 + 0.04, 1)), 0.8);
      const x =
          m * (70 + o * (285 * arch + 60 * f) + 24 * Math.sin(flow * 0.8 + f * 5.2 + m)) +
          sway * f +
          (lead ? 0 : -m * 90 * smoothen(0.72, 1, f) * o),
        r =
          (mix(188, lead ? 104 : 26, Math.pow(f, lead ? 0.9 : 1.25)) + 16 * Math.sin(f * 11 - flow * 1.6 + m * 2)) *
          (1 + 0.03 * Math.sin(flow * 1.7 + m));
      return [x, y + 20, r];
    }
    /** e: { grown 0..1, flow, sway, amp, anger, look [x, y], reach (how wide it may be), still } */
    step(dt, e) {
      this.t += dt;
      this.count = 0;
      if (e.grown < 0.01) {
        this.whips.forEach(q => {
          q.x = null;
        });
        return 0;
      }
      this.e = { ...e, tall: 2060 * ease(clamp(e.grown * 1.35 - 0.35)) };
      const up = clamp(e.grown * 1.35 - 0.35),
        wide = ease(clamp(e.grown * 1.6)),
        { flow } = e;
      if (this.t > this.openAt) {
        this.openTo = this.openTo > 0.5 ? any(0.12, 0.32) : any(0.72, 1.05);
        this.openAt = this.t + any(3.2, 7);
      }
      if (this.t > this.sideAt) {
        this.side = -this.side;
        this.sideAt = this.t + any(10, 20);
      }
      const aim = e.anger > 0.3 ? 1.15 : this.openTo;
      this.openV += ((aim - this.open) * 5.5 - this.openV * 3.4) * dt;
      this.open += this.openV * dt;
      // creep: blunt fingers that push out over the floor, swell, wait and draw back; a pulse of food runs along each
      const floor = (a, d) => [Math.cos(a) * d, 34 + Math.sin(a) * d * 0.22];
      for (const [y, w, r] of [
        [4, 330, 42],
        [40, 420, 56],
        [84, 320, 40],
      ])
        this.add(-w * wide, y, r * wide, w * wide, y, r * wide);
      for (const c of this.creep) {
        if (this.t > c.at) {
          c.to = c.to > 0.5 ? any(0.12, 0.4) : any(0.75, 1.1);
          c.at = this.t + any(3, 8);
        }
        if (!e.still) c.g += clamp(c.to - c.g, -dt * c.rate * 0.8, dt * c.rate);
        const g = ease(c.g) * wide;
        if (g < 0.03) continue;
        const near = 1 + 0.28 * Math.sin(c.a),
          run = 290 * wide,
          L = Math.min(c.L, e.reach - run) * g,
          beat = (flow * 0.3 + c.seed) % 1.7,
          path = (f, off = 0) => {
            const p = floor(c.a + 0.1 * Math.sin(f * 5 + c.seed + flow * 0.2) * f + off * f, run + L * f);
            return p;
          };
        const thick = f => near * (mix(40, 17, f) + 15 * hump(f - beat, 0.11) + 15 * hump(f - 0.98, 0.12));
        this.chain(
          Array.from({ length: 7 }, (_, k) => {
            const f = k / 6;
            return [...path(f), thick(f) * (0.35 + 0.65 * g)];
          }),
        );
        const s = path(0.55),
          bud = clamp((c.g - 0.45) * 2.2);
        if (bud > 0.05)
          this.chain(
            Array.from({ length: 4 }, (_, k) => {
              const f = k / 3,
                p = path(0.55 + 0.3 * f * bud, c.fork * 0.35 * bud);
              return [
                mix(s[0], p[0], Math.min(f * 2, 1)),
                mix(s[1], p[1], Math.min(f * 2, 1)),
                near * (mix(20, 9, f) + 9 * hump(f - 1, 0.3)) * bud,
              ];
            }),
          );
      }
      if (up > 0.02) {
        const thickness = 0.35 + 0.65 * up,
          N = 11;
        for (const m of [-1, 1]) {
          const run = Array.from({ length: N }, (_, k) => {
            const [x, y, r] = this.spine(m, k / (N - 1));
            return [x, y, r * thickness, m === this.side ? 20 : 0];
          });
          if (m === this.side) this.crown = run.at(-1);
          this.chain(run);
        }
        for (const m of [-1, 1])
          for (const [turn_, r0] of [
            [0, 46],
            [2.4, 38],
          ])
            this.chain(
              Array.from({ length: 12 }, (_, k) => {
                const f = k / 11,
                  [x, y, r] = this.spine(m, f),
                  a = f * 6.4 * m + turn_ + flow * 0.16;
                return [x + Math.sin(a) * r * 0.86 * thickness, y, r0 * (1 - 0.45 * f) * thickness, 70 * Math.cos(a)];
              }),
            ); // cords wound round each half
        for (const q of this.ties) {
          // what still holds the two halves together
          const { open } = this;
          if (!q.cut && open > q.most) q.cut = 0.01;
          else if (q.cut && q.cut < 1) q.cut = Math.min(q.cut + dt / 0.55, 1);
          if (q.cut >= 1 && open < 0.22) q.cut = 0;
          if (q.cut >= 1) continue;
          const A = this.spine(-1, q.f),
            B = this.spine(1, q.g),
            slack = clamp(open / q.most);
          this.string([A[0] + A[2] * 0.7, A[1]], [B[0] - B[2] * 0.7, B[1]], {
            r: mix(26, 4, slack) * up,
            foot: 34 * up,
            sag: q.sag,
            cut: q.cut,
            seed: q.seed,
          });
        }
        this.whips.forEach((q, i) => {
          const m = i % 2 ? 1 : -1,
            f = 0.12 + (0.8 * (i >> 1)) / 11 + 0.02 * Math.sin(flow * 0.3 + i),
            [x, y, r] = this.spine(m, f),
            a = -0.5 - 0.5 * Math.sin(q.seed * 3) * 0.8,
            dir = [m * Math.cos(a), Math.sin(a)],
            creep = Math.max(Math.sin(flow * (0.4 + q.w * 0.2) + q.seed) * 0.6 + 0.5, 0.05) * q.len;
          q.step(
            dt,
            [x + dir[0] * r * 0.62 * thickness, y + dir[1] * r * 0.62 * thickness],
            dir,
            (56 + 190 * creep) * up,
            Math.sin(flow * 0.5 + q.seed) * 0.8,
            flow,
          );
          q.hunt(dt, this.t, 0.2);
          this.chain(q.run(46 * q.w * up));
        });
        const h = this.head,
          to = [
            this.side * (395 + 30 * Math.sin(flow * 0.5)) + e.sway + e.look[0] * 26,
            -2120 - 40 * Math.sin(flow * 0.37) + e.look[1] * 22 - e.anger * 60,
          ];
        for (const [i, k] of [
          ['x', 0],
          ['y', 1],
        ]) {
          const v = 'v' + i;
          h[v] += ((to[k] - h[i]) * 13 - h[v] * 5) * dt;
          h[i] += h[v] * dt;
        }
        const c = this.crown,
          s = up,
          S = 1 + 0.16 * e.anger;
        this.chain([
          [c[0], c[1], c[2] * 0.9 * s, 20],
          [mix(c[0], h.x, 0.5), mix(c[1], h.y, 0.5) - 50 * s, 104 * s, 40],
          [h.x, h.y + 10, 118 * s, 60],
        ]);
        const y = mix(c[1], h.y, s),
          x = h.x,
          d = this.side;
        this.add(x - 34 * S, y - 26, 128 * s * S, x + 34 * S, y - 26, 128 * s * S, 60);
        this.add(x, y + 62, 92 * s * S, x, y + 92 + 26 * e.jaw, 70 * s * S, 56);
        this.chain([
          [x - d * 10, y - 90, 96 * s, 40],
          [x - d * 70, y - 172, 60 * s, 20],
          [x - d * 150, y - 206 + 14 * Math.sin(flow), 26 * s, 0],
          [x - d * 214, y - 186 + 22 * Math.sin(flow - 1), 6 * s, 0],
        ]); // a crest that hangs back over its neck
        this.face = [x + e.look[0] * 26, y - 6 + e.look[1] * 16, 150 * S, up > 0.9 ? 1 : 0];
      } else this.face = null;
      return this.count;
    }
  }
  return { Cones, Whip, Clot, Mantle, SIZE, MAX, STILL, SHAPES: Object.keys(SHAPES) };
})();
