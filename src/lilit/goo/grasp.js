/* How it takes hold of the pointer: with pieces of itself. Every piece has weight. It is pulled towards where it wants to be with a limited force, the pointer is
   solid and pushes it aside, and it sticks to that edge until the hand is too quick for it; then it slips, opens and catches hold again. */
window.LilitGrasp = (() => {
  const { TAU, clamp, mix, any, sign, pick, ease, hump, span, bend, Spring } = window.LilitKit,
    { OUTLINE, MIDDLE, ROUND } = window.LilitInk;
  const TALL = 20,
    FINGER = 46,
    HAND = 48,
    KNOTS = 14,
    ELBOW = 0.44; // the pointer, a fingertip and the hand in pixels of the page; knots in a slab; where along it the bend round the pointer starts
  const TORN_OUT = 6.5,
    STEPS = 3,
    MUSCLE = 80,
    TURN = 2.2,
    SWING = 9; // pulled faster than this many R a second it comes out; steps of the motion in one picture; the most a piece can pull, R a second squared; how fast the whole grip can turn round the pointer, and a piece over its own length
  const EDGE = 12,
    REACH = 1.7; // knots along the edge of the heavy fold; how far it can be dragged from where it grows, in hands
  const PUSH = 0.25,
    DENT = 1.6; // a press this long drives the pointer in; how long after that it still leaves its print when it is pulled out
  // pad: how much of it lies under the pointer. most: how far it can be stretched. arms: side, where on the pointer it starts and how far round it goes, how far along the body it grows, how heavy it is.
  const GRIPS = {
    gather: {
      pad: 0.42,
      most: [1.9, 2.5],
      arms: m => [
        [m, 0.9, 2.1, 0.75, 1.1],
        [-m, 0.8, 1.8, 0.7, 1],
        [m, 0.3, 1.1, 0.3, 0.8],
        ...(Math.random() < 0.5 ? [[-m, 1.7, 1.2, 1.1, 0.85]] : []),
      ],
    },
    vice: {
      pad: 0.34,
      most: [1.8, 2.3],
      arms: m => [
        [-m, 1.2, 1.1, 0.45, 0.95],
        [m, 0.5, 2.7, 0.95, 1.45],
      ],
    },
    pocket: { pad: 0.62, most: [1.9, 2.5], arms: m => [[m, any(0.5, 2.2), 0, 0, any(1.2, 1.5)]] },
    bare: { pad: 0.42, most: [1.9, 2.5], arms: () => [] }, // over the body itself only the strands take hold
    snail: { pad: 0.4, most: [1.9, 2.5], arms: m => [[m, 0.6, 1.6, 0.55, 1.25]] },
  };
  const near = a => Math.atan2(Math.sin(a), Math.cos(a)),
    lerp = (x, f) => {
      const u = clamp(f) * (x.length - 1),
        k = Math.min(Math.floor(u), x.length - 2);
      return mix(x[k], x[k + 1], u - k);
    };

  /** A run of knots with weight. */
  class Strip {
    constructor(points) {
      this.x = points.map(p => [p[0], p[1]]);
      this.v = points.map(() => [0, 0]);
      this.a = null;
    }
    /** want: where each knot would like to be. pull: how hard. carry: the speed of what it lies on. solid: pushes a knot out of whatever is there. */
    step(dt, want, { pull, loss = 1.5, carry, most, solid, loose = 1.7 }) {
      const { x, v } = this,
        h = dt / STEPS;
      for (let s = 1; s <= STEPS; s++) {
        x.forEach((p, k) => {
          const K = pull(k),
            c = carry(k),
            f = [0, 1].map(j => (want[k][j] - p[j]) * K),
            F = Math.hypot(...f),
            cut = Math.min(1, most / (F || 1));
          for (const j of [0, 1]) {
            v[k][j] += (f[j] * cut - (v[k][j] - c[j]) * loss * Math.sqrt(K)) * h;
            p[j] += v[k][j] * h;
          }
        });
        for (let k = 1; k < x.length; k++) {
          const [a, b] = [x[k - 1], x[k]],
            d = Math.hypot(b[0] - a[0], b[1] - a[1]),
            rest = Math.hypot(want[k][0] - want[k - 1][0], want[k][1] - want[k - 1][1]) * loose + 4;
          if (d <= rest) continue;
          const over = ((d - rest) / d) * 0.5;
          for (const j of [0, 1]) {
            const m = (b[j] - a[j]) * over;
            if (k > 1) {
              a[j] += m;
              v[k - 1][j] += (m / dt) * 0.3;
            }
            b[j] -= m;
            v[k][j] -= (m / dt) * 0.3;
          }
        }
        for (let k = 1; k < x.length - 1; k++) {
          const [a, b, c] = [x[k - 1], x[k], x[k + 1]],
            u = [b[0] - a[0], b[1] - a[1]],
            w = [c[0] - b[0], c[1] - b[1]],
            stiff = clamp(0.35 - (u[0] * w[0] + u[1] * w[1]) / (Math.hypot(...u) * Math.hypot(...w) || 1)) * 0.5;
          if (stiff) for (const j of [0, 1]) b[j] += ((a[j] + c[j]) / 2 - b[j]) * stiff;
        } // thick flesh does not crease sharply
        x.forEach((p, k) => solid?.(p, v[k], k, s / STEPS));
      }
      const n = x.length - 1,
        most1 = dt * SWING,
        way = x.map((_, k) => {
          const a = x[Math.max(k - 2, 0)],
            b = x[Math.min(k + 2, n)];
          return [Math.atan2(b[1] - a[1], b[0] - a[0]), Math.hypot(b[0] - a[0], b[1] - a[1])];
        });
      if (!this.a) {
        this.a = way.map(([a]) => a);
        for (let k = 1; k <= n; k++) this.a[k] = this.a[k - 1] + near(this.a[k] - this.a[k - 1]);
        return;
      }
      this.a.forEach((a, k) => {
        const twist = k ? a - this.a[k - 1] : 0;
        this.a[k] =
          a +
          (Math.abs(twist) > Math.PI
            ? -Math.sign(twist) * most1
            : clamp(near(way[k][0] - a) * Math.min(dt * 18, 1) * clamp(way[k][1] / 40), -most1, most1));
      }); // which way it runs; it cannot turn over in one picture
    }
    at(f, off = 0) {
      const a = this.heading(f);
      const u = clamp(f) * (this.x.length - 1),
        k = Math.min(Math.floor(u), this.x.length - 2),
        [p, q] = [this.x[k], this.x[k + 1]];
      return [mix(p[0], q[0], u - k) + Math.sin(a) * off, mix(p[1], q[1], u - k) - Math.cos(a) * off];
    }
    heading(f) {
      return lerp(this.a, f);
    }
  }

  class Grasp {
    constructor(body) {
      this.body = body;
      this.x = this.y = this.way = this.coat = this.cool = this.till = this.pushed = 0;
      this.v = [0, 0];
      this.mode = 'rest';
      this.arms = [];
      this.pad = new Spring(46, 0.62);
    }
    get grip() {
      return GRIPS[this.kind] ?? GRIPS.gather;
    }
    /** How far the pointer reaches from its middle in the direction a. */
    edge(a) {
      const c = Math.cos(a),
        s = Math.sin(a);
      return this.size * 1.1 * (this.finger ? ROUND : Math.max(...OUTLINE.map(([u, v]) => (u - MIDDLE[0]) * c + (v - MIDDLE[1]) * s)));
    }
    step(dt) {
      const { body } = this,
        { ptr, px, finger, x, y, R } = body.e,
        { t } = body;
      if (ptr) {
        this.finger = finger;
        this.size = (finger ? FINGER : TALL) * px;
        this.U = clamp(HAND * px, R * 0.2, R * 0.36) * (finger ? 1.25 : 1);
        this.tip = finger ? [ptr[0] - MIDDLE[0] * this.size, ptr[1] - MIDDLE[1] * this.size] : ptr;
      }
      if (body.pressed && body.held > PUSH && ptr) {
        this.pushed = t;
        const l = body.lobeAt(ptr),
          d = [ptr[0] - l.x[0], ptr[1] - l.x[1]],
          k = Math.min(1, (l.x[2] * 0.7) / (Math.hypot(...d) || 1));
        this.sunk = { l, off: body.fasten(l, [l.x[0] + d[0] * k, l.x[1] + d[1] * k]).off };
      }
      const want = !!ptr && body.near && !body.pieces.length && body.speed < TORN_OUT && t > body.calmTill;
      if (this.mode === 'rest') {
        if (ptr) this.way = Math.atan2(ptr[1] - y, ptr[0] - x);
        if (!ptr || !body.near) this.felt = false;
        else if (!this.felt) {
          this.felt = true;
          this.cool = Math.max(this.cool, t + any(1.4, 2.8));
        }
        if (want && body.gap < 0.4 && (t > this.cool || body.pressed)) this.take();
        else return;
      } // the little hooks feel it first, the heavy pieces come after them
      const hold = this.mode === 'hold' && ptr,
        was = [this.x, this.y],
        goal = hold ? MIDDLE.map((m, k) => this.tip[k] + m * this.size) : [this.x + x - this.at[0], this.y + y - this.at[1]],
        stick = hold ? 1 - Math.exp(-dt * mix(14, 90, this.coat)) : 1;
      this.x += (goal[0] - this.x) * stick;
      this.y += (goal[1] - this.y) * stick;
      this.at = [x, y];
      this.from = was;
      const soft = 1 - Math.exp(-dt * 22);
      this.v = this.v.map((v, k) => v + (([this.x, this.y][k] - was[k]) / dt - v) * soft);
      this.L = Math.hypot(this.x - x, this.y - y) / R;
      const to = Math.atan2(this.y - y, this.x - x);
      this.way += clamp(near(to - this.way) * dt * 9, -TURN * dt, TURN * dt) * ease(this.L / 0.4);
      this.back = this.way + Math.PI; // over the middle there is no direction to turn to, so it stays as it is
      if (this.mode === 'hold') this.keep(want, ptr, t);
      const out = this.mode === 'hold';
      this.pad.to = +out;
      this.pad.k = out ? 26 : 13;
      this.pad.step(dt);
      this.coat = clamp(this.coat + (out ? (this.pad.x > 0.6 ? dt * 1.8 : 0) : -dt * 2));
      this.palm(dt);
      for (const q of this.arms) this.kind === 'pocket' ? this.lapel(dt, q, out) : this.slab(dt, q, out);
      if (!out && this.pad.x < 0.05 && this.arms.every(q => q.g.x < 0.04)) {
        this.mode = 'rest';
        this.arms = [];
        this.coat = 0;
      }
    }
    /** Takes hold, never the same way twice running. A fold can only be lifted where there is skin under the pointer. */
    take() {
      const { body } = this,
        { x, y } = body.e,
        { t } = body,
        s = body.skinAt(this.way);
      this.kind =
        body.gap < -0.1
          ? 'bare'
          : pick(Object.keys(GRIPS).filter(k => k !== this.kind && k !== 'pocket' && (k !== 'bare' || this.kind !== 'bare')));
      this.mode = 'hold';
      this.till = t + any(10, 18);
      this.most = any(...this.grip.most);
      this.pull = any(-0.25, 0.25);
      this.coat = 0;
      this.v = [0, 0];
      this.given = false;
      this.x = s[0] + Math.cos(this.way) * s[2] * 0.6;
      this.y = s[1] + Math.sin(this.way) * s[2] * 0.6;
      this.at = [x, y];
      this.pad.x = this.pad.v = this.pushed = 0;
      this.turn = t + any(2.5, 5);
      this.root = this.plant(this.way, 0.3);
      this.arms = this.grip
        .arms(sign())
        .map(([side, enter, wrap, spread, w], i) => ({
          side,
          i,
          enter: enter * any(0.8, 1.2),
          wrap: wrap * any(0.85, 1.15),
          spread: spread * any(0.8, 1.2),
          w: w * any(0.88, 1.14),
          g: new Spring(any(9, 20), any(0.62, 0.85)),
          lift: new Spring(30, 0.8, 0.6),
          flat: new Spring(90, 0.45),
          firm: 1,
          slip: any(3.2, 5),
          most: i ? any(0.74, 1) : 1,
          phase: 'draw',
          born: t + any(0.05, 0.4) + i * any(0.15, 0.45),
          at: 0,
          crawl: any(1.4, 2.4),
          seed: any(0, TAU),
          apart: any(0.08, 0.22),
          ends: [
            any(0.62, 0.88),
            Array.from({ length: Math.round(any(4, 6)) }, (_, k) => [
              any(0.8, 0.97),
              any(-0.5, 0.9),
              any(-0.9, 0.7),
              any(0.7, 1.6),
              any(0.28, 0.5),
            ]),
          ],
          strip: null,
        }));
      this.arms.forEach((q, i) => {
        q.bare = i % 2 === +(this.pull > 0);
      }); // every other one shows its meat, so it never closes into a ring
    }
    keep(want, ptr, t) {
      const { body } = this;
      if (body.pieces.length) this.home();
      else if (!ptr || body.speed > TORN_OUT || this.L > this.most) {
        if (this.coat > 0.45 && t - this.pushed < DENT) body.mark(this);
        this.home();
        this.cool = t + any(0.8, 1.6);
      } else if (t > this.till && !body.pressed) {
        this.home();
        this.cool = t + any(2.5, 5);
      }
    }
    home() {
      this.mode = 'home';
      for (const q of this.arms) q.g.k = any(9, 20);
    }
    /** The pointer that sits in it now, for the painter. */
    get cast() {
      return this.mode === 'rest'
        ? [0, 0, 0, 0]
        : [
            this.x - MIDDLE[0] * this.size * 1.16,
            this.y - MIDDLE[1] * this.size * 1.16,
            this.size * (this.finger ? -1.16 : 1.16),
            this.given ? 0 : this.coat,
          ];
    }

    /** A place it grows from. When the hand goes round the body the root crawls after it through the skin. */
    plant(a, deep) {
      return { on: this.body.graft(a, deep), deep, slid: [0, 0] };
    }
    follow(root, a, most, dt) {
      const { body } = this,
        at = body.at(root.on);
      if (body.turnAway(root.on, a) > most) {
        root.on = body.graft(a, root.deep);
        const now = body.at(root.on);
        root.slid = [0, 1].map(k => root.slid[k] + at[k] - now[k]);
        return [now[0] + root.slid[0], now[1] + root.slid[1]];
      }
      const left = Math.exp(-dt * 4);
      root.slid = root.slid.map(v => v * left);
      return [at[0] + root.slid[0], at[1] + root.slid[1]];
    }
    /** The pointer is a hard thing: whatever would be inside it is pushed out, and what touches it is dragged along. */
    solid(room, first, drag) {
      return (p, v, k, s) => {
        if (k < first) return;
        const cx = mix(this.from[0], this.x, s),
          cy = mix(this.from[1], this.y, s),
          dx = p[0] - cx,
          dy = p[1] - cy,
          d = Math.hypot(dx, dy) || 1,
          n = [dx / d, dy / d],
          deep = this.edge(Math.atan2(dy, dx)) + room(k) - d;
        if (deep <= 0) return;
        const out = Math.min(deep, this.U * 0.12);
        p[0] += n[0] * out;
        p[1] += n[1] * out;
        const rel = [v[0] - this.v[0], v[1] - this.v[1]],
          in_ = Math.min(rel[0] * n[0] + rel[1] * n[1], 0);
        v[0] = v[0] - n[0] * in_ - (rel[0] - n[0] * in_) * drag;
        v[1] = v[1] - n[1] * in_ - (rel[1] - n[1] * in_) * drag;
      };
    }

    /** What slides in under the pointer: a tongue of the body, heavy at the root and heavy at the end; it thins in between the farther it has to go. */
    palm(dt) {
      const { body } = this;
      if (!this.given)
        body.tongue(this.follow(this.root, this.way, 0.7, dt), [this.x, this.y], clamp(this.pad.x, 0, 1.15), {
          tip: this.U * this.grip.pad * (1 + 0.05 * Math.sin(body.t * 2.1)),
          lean: this.pull,
          back: this.back,
          taut: clamp((this.L / this.most - 0.62) * 2.4),
        });
    }
    /** One slab. It lies along the body as part of it, peels away tip first, comes round the pointer and beats against its edge: draws back, slams, spreads, slides, lets go. */
    slab(dt, q, out) {
      const { body, U } = this,
        { R } = body.e,
        { t } = body;
      q.g.to = +(out && t > q.born);
      const g = clamp(q.g.step(dt), 0, 1.08);
      if (g < 0.02) {
        q.strip = null;
        return;
      }
      this.beatOn(dt, q, t, g);
      this.slipOn(dt, q, t);
      if (this.L > this.most * q.most) q.off = true;
      if (q.off) q.g.to = 0; // pulled too far it peels off, one piece after another
      const a0 = this.way + q.side * q.spread;
      q.root ??= this.plant(a0, 0.35);
      const root = this.follow(q.root, a0, 0.75, dt),
        r = U * 0.33 * q.w,
        crawl = 1 + 0.22 * Math.sin(t * q.crawl + q.seed);
      const round = u => {
          const a = this.back - q.side * (q.enter + (q.wrap + q.flat.x * 0.5) * u),
            d =
              this.edge(a) +
              r * (0.46 - 0.2 * q.flat.x * u) +
              q.lift.x * U * (0.12 + 0.88 * u) +
              (this.kind === 'snail' ? (r * 0.5 * Math.max(q.wrap * u - 3, 0)) / 2 : 0);
          return [this.x + Math.cos(a) * d, this.y + Math.sin(a) * d, a];
        },
        E = round(0),
        far = Math.hypot(E[0] - root[0], E[1] - root[1]),
        c = [E[0] - q.side * Math.sin(E[2]) * far * 0.5, E[1] + q.side * Math.cos(E[2]) * far * 0.5];
      const skin = f => {
          const a = this.way + q.side * q.spread * (1 - f * 0.9),
            s = body.shore(a);
          const deep = mix(0.1, 0.72, ease(g * 2));
          return [s[0] + Math.cos(a) * s[2] * deep, s[1] + Math.sin(a) * s[2] * deep];
        },
        loose = f => ease((f - q.apart) / 0.28) * ease((f - 1 + g * 1.7) / 0.3); // it starts inside the skin; the crack that frees it runs from its tip back to its root
      const want = span(KNOTS, f => {
        const p = f < ELBOW ? bend(root, c, E, f / ELBOW) : round((f - ELBOW) / (1 - ELBOW)),
          up = ease(g * 1.8 - (1 - f) * 0.8);
        if (up >= 1) return p;
        const s = f ? skin(f) : root;
        return [mix(s[0], p[0], up), mix(s[1], p[1], up)];
      });
      const strip = (q.strip ??= new Strip(want)),
        held = f => ease(f / ELBOW) * g * q.firm;
      strip.x[0] = [...root];
      strip.step(dt, want, {
        pull: k => mix(300, 130, k / KNOTS) * mix(0.45, 1, q.firm),
        most: MUSCLE * R,
        carry: k => {
          const c1 = held(k / KNOTS);
          return [this.v[0] * c1, this.v[1] * c1];
        },
        solid: out && g > 0.5 ? this.solid(() => r * 0.62, 5, 0.45 * q.firm) : null,
      });
      const show = ease(g * 1.6),
        healed = ease(g * 1.7 - 0.35),
        taut = clamp((this.L / this.most - 0.55) * 2 + (1 - q.firm) * 0.5),
        cloth = body.over[q.i],
        coils = this.kind === 'snail',
        long = strip.x.reduce((sum, p, k) => (k ? sum + Math.hypot(p[0] - strip.x[k - 1][0], p[1] - strip.x[k - 1][1]) : 0), 0),
        thin = mix(1, 0.55, ease((long / U - 3) / 4));
      cloth.rim = 1.5; // the farther it is stretched the leaner it gets; a coil goes over itself, so its second half is painted on top of the first
      const lump = f =>
          1 +
          0.2 * Math.sin(f * 9 + q.seed) * Math.sin(f * 5.3 + q.seed * 2) +
          0.14 * hump(((((f * 1.4 - t * 0.32 - q.seed) % 1) + 1) % 1) - 0.5, 0.16),
        wide = f =>
          show *
          thin *
          lump(f) *
          mix(R * 0.17 * q.w, r * (1 + 0.25 * q.flat.x), ease(f / 0.7)) *
          (1 - 0.3 * taut * hump(f - 0.4, 0.25)) *
          (this.kind === 'snail' ? crawl : 1),
        at = (f, off) => strip.at(f, wide(f) * off * q.side); // off to the outer side
      const run = (from, to, off, thick, raw, n = 12) => {
        for (let k = 0; k < n; k++) {
          const f = mix(from, to, k / n),
            h = mix(from, to, (k + 1) / n);
          cloth.free = loose(f);
          cloth.flesh([
            [...at(f, off), thick(k / n) * wide(f), 0],
            [...at(h, off), thick((k + 1) / n) * wide(h), 0, raw((k + 1) / n)],
          ]);
        }
      };
      {
        const most = mix(1, ELBOW * 1.2, ease(g * 1.4 - 0.3));
        body.flesh(span(8, f => [...strip.at(f * most), wide(f * most) * 0.92, 0]));
      } // its root is painted with the body as well, so it stays joined on where there is nothing under it
      cloth.frame = body.whole;
      run(
        0,
        coils ? 0.62 : 0.97,
        0,
        f => 1 - 0.12 * f ** 3,
        f => Math.max(taut * hump(f - 0.4, 0.16), ease((f - 0.92) / 0.06) * healed * (q.bare ? 1 : taut)),
        KNOTS,
      );
      if (coils) {
        const on = body.over[q.i + 1];
        on.rim = 1.5;
        on.frame = body.whole;
        for (let k = 0; k < KNOTS; k++) {
          const f = mix(0.38, 0.97, k / KNOTS),
            h = mix(0.38, 0.97, (k + 1) / KNOTS);
          on.free = ease((f - 0.48) / 0.12) * loose(f);
          on.flesh([
            [...at(f, 0), wide(f), 0],
            [...at(h, 0), wide(h), 0, ease((h - 0.92) / 0.06) * healed],
          ]);
        }
        on.free = 1;
      }
      if (!coils)
        run(
          0.05,
          q.ends[0],
          0.85,
          f => 0.8 - 0.3 * f * f,
          () => 0,
        );
      if (q.bare && healed > 0.3)
        run(
          0.34,
          0.93,
          -0.52,
          f => 0.62 * ease(f * 4) * (1 - 0.3 * f),
          () => 1,
          8,
        ); // the slab, the fold along its outer side, the meat along its inner one
      cloth.raw = 1;
      for (const [f, off, a, len, w] of q.ends[1]) {
        const p = at(f, off),
          d = strip.heading(f) + a * q.side + 0.15 * Math.sin(t * 2.3 + a * 9),
          l = r * len * show * healed * mix(0.3, 1, Math.max(taut, +!!q.off));
        cloth.flesh(
          span(3, u => [p[0] + Math.cos(d) * l * u, p[1] + Math.sin(d) * l * u + l * 0.3 * u * u, r * w * show * (1 - u) ** 0.7 + 1, 0]),
        );
      }
      cloth.raw = 0;
      cloth.free = 1; // where it was torn off
    }
    /** Too quick for it and it loses its hold: it drags behind, wide open, until the hand slows down and it can catch it again. */
    slipOn(dt, q, t) {
      const speed = Math.hypot(...this.v) / this.body.e.R / (this.body.e.hurry ?? 1);
      if (!q.lost && speed > q.slip && this.mode === 'hold') {
        q.lost = t + any(0.25, 0.6);
        q.slip = any(3.2, 5);
        q.phase = 'draw';
        Object.assign(q.lift, { k: any(30, 55), z: 0.7, to: any(0.3, 0.6) });
        q.at = t + 9;
      }
      if (q.lost && t > q.lost && speed < q.slip * 0.6) {
        q.lost = 0;
        q.at = t + any(0.1, 0.5);
      }
      q.firm += ((q.lost ? 0.12 : 1) - q.firm) * (1 - Math.exp(-dt * (q.lost ? 14 : 6)));
    }
    /** It closes, and then it holds: it only kneads, slowly. Now and then one of them opens a little, moves over and closes again while the others keep their hold. */
    beatOn(dt, q, t, g) {
      const { body } = this;
      if (this.kind === 'snail') {
        q.way ??= 1;
        const push = Math.max(Math.sin(t * q.crawl + q.seed), 0) ** 2;
        q.wrap += q.way * push * dt * 1.7 * +(g > 0.7);
        if (q.wrap > 5.2) q.way = -1;
        if (q.wrap < 1) q.way = 1;
        if (!q.lost) q.lift.to = 0;
        q.lift.step(dt);
        q.flat.to = 0.3 * push;
        q.flat.step(dt);
        return;
      } // creeps round and round by its own length
      if (t > q.at && g > 0.75) {
        if (q.phase === 'draw') {
          q.phase = 'hit';
          Object.assign(q.lift, { k: any(60, 130), z: 0.9, to: -0.06 });
          q.at = t + 2;
        } else if (q.phase === 'stick' && t > this.turn && !this.pushed) {
          this.turn = t + any(2.5, 6);
          q.phase = 'draw';
          Object.assign(q.lift, { k: any(16, 30), z: 0.85, to: any(0.2, 0.42) });
          q.shift = any(-0.35, 0.35);
          q.flat.to = 0;
          q.at = t + any(0.6, 1.1);
        }
      }
      if (q.phase === 'draw' && g <= 0.75) q.lift.to = 0.5;
      if (q.phase === 'draw' && q.shift) {
        q.enter += q.shift * dt;
      }
      if (q.phase === 'stick')
        q.flat.to = 0.22 + 0.16 * Math.sin(t * q.crawl * 0.5 + q.seed) + (this.pushed && t - this.pushed < 0.1 ? 0.35 : 0);
      q.lift.step(dt);
      q.flat.step(dt);
      if (q.phase !== 'hit' || q.lift.x > 0) return;
      q.phase = 'stick';
      Object.assign(q.lift, { x: 0, v: 0, to: 0 });
      q.shift = 0;
      q.flat.v = any(3, 6);
      q.at = t + any(1.5, 4);
      body.kick(0.05, [this.x, this.y]);
    }
    /** A heavy fold of the skin. It grows on the body, not on the pointer: it is hauled over until the pointer stops it, hangs round it on both sides, is ploughed into pleats when the pointer pushes back, and is thrown over it when it is pushed too far. */
    lapel(dt, q, out) {
      const { body, U } = this,
        { x, y, R } = body.e,
        { t } = body;
      q.g.to = +(out && this.pad.x > 0.7 && t > q.born);
      const g = clamp(q.g.step(dt), 0, 1.1);
      if (g < 0.02) {
        q.strip = null;
        return;
      }
      const r = U * 0.4 * q.w * ease(g * 1.6);
      if (!q.strip) {
        const n0 = this.back + q.side * (q.enter - 1.3),
          place = a => [this.x + Math.cos(a) * U * 1.25, this.y + Math.sin(a) * U * 1.25];
        q.n = [0, 0.5, -0.5, 1, -1, 1.6, -1.6]
          .map(d => n0 + d)
          .reduce((a, b) => (body.depth(place(b)) < body.depth(place(a)) - R * 0.06 ? b : a));
        q.base = [place(q.n)[0] - x, place(q.n)[1] - y];
        q.over = 0;
      }
      const n = [Math.cos(q.n), Math.sin(q.n)],
        gap = (this.x - x - q.base[0]) * n[0] + (this.y - y - q.base[1]) * n[1],
        side = (this.x - x - q.base[0]) * -n[1] + (this.y - y - q.base[1]) * n[0],
        late = clamp(-gap - U * 1.25, -U, U),
        slide = late * dt * (late > 0 ? 1.4 : 0.25),
        aside = clamp(side, -U, U) * dt * 2.2;
      q.base[0] += -n[0] * slide - n[1] * aside;
      q.base[1] += -n[1] * slide + n[0] * aside; // the place it grows from creeps after the pointer
      if (
        gap > -U * 0.1 &&
        !q.over &&
        t > (q.rests ?? 0) &&
        body.depth([x + q.base[0] + n[0] * (gap - U * 1.25), y + q.base[1] + n[1] * (gap - U * 1.25)]) < 0
      ) {
        q.over = t + 0.5;
        q.rests = t + 3;
        q.n += Math.PI;
        q.base = q.base.map((b, k) => b + n[k] * (gap - U * 1.25));
        q.strip.v.forEach(v => {
          v[0] -= n[0] * R * 1.4;
          v[1] -= n[1] * R * 1.4;
        });
        body.kick(0.22, [this.x, this.y]);
      }
      if (q.over && t > q.over) {
        q.over = 0;
        body.kick(0.3, [this.x, this.y]);
      }
      const m = [Math.cos(q.n), Math.sin(q.n)],
        turned = 1 - Math.exp(-dt * 7),
        lay = (q.lay = (q.lay ?? m).map((v, k) => v + (m[k] - v) * turned)),
        breath = 0.1 * Math.sin(t * q.crawl * 0.5 + q.seed),
        want = span(EDGE, f => {
          const u = (f - 0.5) * 2,
            w = -u * U * 0.95 * q.w,
            b = -ease(g) * U * (REACH + breath - u * u * (0.55 + 0.15 * Math.sin(q.seed))) + Math.sin(f * 7 + q.seed) * U * 0.08;
          return [x + q.base[0] + m[0] * b - m[1] * w, y + q.base[1] + m[1] * b + m[0] * w];
        });
      // `lay`: which way it lies; when it is thrown over it folds flat and opens again on the other side
      const strip = (q.strip ??= new Strip(want.map(p => [p[0] + m[0] * U * 0.8, p[1] + m[1] * U * 0.8])));
      strip.step(dt, want, {
        pull: () => 40,
        loss: 1.35,
        most: MUSCLE * R * 0.55,
        loose: 1.45,
        carry: () => [0, 0],
        solid: q.over ? null : this.solid(k => r * (0.86 - 0.1 * Math.abs(k / EDGE - 0.5)), 0, 0.1),
      });
      const cloth = body.over[q.i],
        rows = 4;
      cloth.rim = 1.2;
      const room = strip.x.map(p =>
        clamp(((x + q.base[0] - p[0]) * m[0] + (y + q.base[1] - p[1]) * m[1]) / 3 + r * 0.5, r * 0.36, r * 0.95),
      );
      q.room = room.map((v, k) => mix(q.room?.[k] ?? v, v, turned));
      cloth.frame = body.whole;
      for (let j = rows - 1; j >= 0; j--) {
        cloth.free = (1 - ease(j / (rows - 1))) * ease(g * 2.5 - 0.3);
        const row = strip.x.map((p, k) => {
          const u = (k / EDGE - 0.5) * 2,
            deep = q.room[k],
            tight = 1 - deep / (r * 0.95),
            th = r * (1 - 0.34 * u * u) * (1 + tight * (j % 2 ? 0.1 : 0.42));
          return [p[0] + lay[0] * deep * j, p[1] + lay[1] * deep * j, th, R * 0.05 * tight * (j % 2 ? -1 : 1)];
        });
        cloth.flesh(row);
        if (j > 1) body.flesh(row.map(([a, b, c]) => [a, b, c * 0.92, 0]));
      }
      cloth.free = 1;
    }
  }
  return { Grasp, Strip, GRIPS: Object.keys(GRIPS), near };
})();
