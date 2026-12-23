/* The small arms. Where your pointer lies on it, its skin swells up round the place and grows into a few of them: broad where they stand, bent like an elbow, blunt and lean at the end.
   Each is moved by the body: it rises, feels for the pointer, taps it, winds round its edge and holds on. Pull away and it is drawn out after you, slips, and tries again; its foot creeps along under the skin to stay close. */
window.LilitBuds = (() => {
  const { TAU, clamp, mix, any, pick, sign, ease, hump, span, bend, joints } = window.LilitKit;
  const OVER = [3, 5],
    BESIDE = [2, 3],
    CLOSE = 0.42,
    STAND = [0.52, 0.78],
    LOST = 1.4,
    CREEP = 1.1; // how many there are on it and beside it; how near the pointer has to be, how far from it they stand and how far one can be drawn out, in R; how fast a foot creeps, in R a second
  const FOOT = 0.24,
    BASE = 0.175,
    WRIST = 0.05,
    TIP = 0.027,
    SLIP = 0.3,
    QUICK = 5.5,
    FINE = 0.05,
    ROUND = 0.022; // how broad the swelling is, and the arm at its foot, where it touches and at its end, in R; so far behind the pointer it loses hold, in R; quicker than this, in R a second, nothing can keep hold; how finely one is drawn, and where it winds round the pointer, in R
  const turnTo = a => Math.atan2(Math.sin(a), Math.cos(a));

  class Buds {
    constructor(body) {
      this.body = body;
      this.all = [];
      this.at = 0;
      this.ptr = null;
      this.pace = 0;
    }
    step(dt) {
      const { body } = this,
        { t } = body,
        { ptr, R } = body.e,
        fast = ptr && this.ptr ? Math.hypot(ptr[0] - this.ptr[0], ptr[1] - this.ptr[1]) / R / Math.max(dt, 0.001) : 0;
      this.pace += (fast - this.pace) * (1 - Math.exp(-dt * 14));
      if (ptr) this.ptr = [...ptr];
      const wanted =
          !!ptr && body.gap < CLOSE && !body.flowing && !body.pieces.length && (body.grip.mode !== 'hold' || body.grip.kind === 'bare'),
        over = wanted && body.depth(ptr) < -R * 0.22;
      if (!wanted) this.many = 0;
      else {
        if (!this.many || over !== this.over) this.many = Math.round(any(...(over ? OVER : BESIDE)));
        this.over = over;
        if (t > this.at && this.all.filter(b => !b.home).length < this.many && this.pace < QUICK) {
          this.at = t + any(0.1, 0.34);
          this.grow(ptr, R, t, over);
        }
      }
      for (const b of this.all) this.live(b, dt, t, R, wanted && ptr);
      this.all = this.all.filter(b => !b.home || b.g > 0.02);
      for (const b of this.all) this.draw(b, t, R);
      body.raw = 0;
    }
    /** A new one, where there is most room round the pointer. */
    grow(ptr, R, t, over) {
      const { body } = this,
        { x, y } = body.e,
        taken = this.all.filter(b => !b.home).map(b => b.a),
        room = a => Math.min(...taken.map(q => Math.abs(turnTo(a - q))), Math.PI),
        out = Math.atan2(ptr[1] - y, ptr[0] - x),
        a = span(9, () => (over ? any(0, TAU) : out + Math.PI + any(-1.25, 1.25))).reduce((p, q) => (room(q) > room(p) ? q : p));
      if (taken.length && room(a) < 0.7) return;
      let far = any(...STAND),
        foot = null;
      for (; far > 0.22; far -= 0.08) {
        const p = [ptr[0] + Math.cos(a) * far * R, ptr[1] + Math.sin(a) * far * R];
        if (body.depth(p) < -R * 0.1) {
          foot = p;
          break;
        }
      }
      if (!foot) {
        const s = body.skinAt(Math.atan2(ptr[1] + Math.sin(a) * R * 0.4 - y, ptr[0] + Math.cos(a) * R * 0.4 - x));
        foot = [mix(s[0], x, 0.22), mix(s[1], y, 0.22)];
        if (Math.hypot(foot[0] - ptr[0], foot[1] - ptr[1]) > R * 1.05) return;
      }
      this.all.push({
        root: body.fasten(body.lobeAt(foot), foot),
        a,
        far,
        way: sign(),
        g: 0,
        wrap: 0,
        near: 0,
        w: any(0.85, 1.2),
        long: any(0.9, 2.3),
        elbow: any(0.2, 0.42),
        p: [...ptr],
        v: [0, 0],
        c: null,
        u: [0, 0],
        phase: 'rise',
        next: t + any(0.3, 0.55),
        taps: pick([1, 2, 2, 3]),
        seed: any(0, 40),
        home: false,
      });
    }
    live(b, dt, t, R, ptr) {
      const { body } = this,
        A = body.at(b.root),
        to = (k, v, pace) => {
          b[k] += (v - b[k]) * (1 - Math.exp(-dt * pace));
        };
      if (!ptr || t > (b.till ?? 1e9)) b.home = true;
      if (b.home) {
        to('wrap', 0, 9);
        to('near', 0, 7);
        to('g', b.wrap > 0.25 ? b.g : -0.06, 5.5);
        return;
      }
      for (const j of [0, 1]) {
        b.v[j] += ((ptr[j] - b.p[j]) * 150 - b.v[j] * 17) * dt;
        b.p[j] += b.v[j] * dt;
      }
      const lag = Math.hypot(ptr[0] - b.p[0], ptr[1] - b.p[1]) / R,
        d = Math.hypot(ptr[0] - A[0], ptr[1] - A[1]) / R; // it is always a little late
      const goal = [ptr[0] + Math.cos(b.a) * b.far * R, ptr[1] + Math.sin(b.a) * b.far * R],
        off = Math.hypot(goal[0] - A[0], goal[1] - A[1]) / R;
      if (off > 0.12) {
        const go = Math.min(CREEP * dt, off - 0.1) / off,
          p = [0, 1].map(j => A[j] + (goal[j] - A[j]) * go);
        if (body.depth(p) < -R * 0.08) b.root = body.fasten(body.lobeAt(p), p);
      }
      if (d > LOST) {
        b.home = true;
        body.kick(0.02, ptr);
        return;
      }
      if (b.phase === 'rise') {
        to('g', 1, 6);
        to('near', 0.35, 6);
        if (t > b.next) {
          b.phase = 'tap';
          b.next = t + 0.3;
        }
      } else if (b.phase === 'tap') {
        to('g', 1, 9);
        const beat = 0.3,
          u = (t - b.next + 0.3) / beat;
        to('near', u < b.taps ? 0.35 + 0.65 * Math.sin(Math.PI * (u % 1)) ** 0.7 : 1, 26);
        if (u > b.taps + 0.4) {
          b.phase = 'wind';
          b.till = t + any(3.5, 8);
        }
      } else if (b.phase === 'wind') {
        to('near', 1, 14);
        to('wrap', b.long * (1 + 0.1 * Math.sin(t * 2.3 + b.seed)), 5);
        if (lag > SLIP || this.pace > QUICK) {
          b.phase = 'slip';
          b.next = t + any(0.35, 0.8);
          body.kick(0.015, ptr);
        }
      } else {
        to('wrap', 0, 16);
        to('near', -0.25, 11);
        if (t > b.next && this.pace < QUICK * 0.7) {
          b.phase = 'tap';
          b.next = t + 0.3;
          b.taps = 1;
          b.way = pick([b.way, -b.way]);
          b.long = any(0.9, 2.3);
        }
      }
    }
    /** Its line: from the foot over the elbow to the edge of the pointer, and round it. Only as much of it is there as has grown. */
    draw(b, t, R) {
      const { body } = this,
        { px } = body.e,
        A = body.at(b.root),
        grown = ease(clamp(b.g)),
        a = Math.atan2(A[1] - b.p[1], A[0] - b.p[0]) + 0.35 * b.way * (1 - b.near) + 0.12 * Math.sin(t * 2.1 + b.seed),
        gap = R * WRIST * b.w * 0.8,
        stand = (1 - b.near) * R * 0.2 + R * 0.012 * Math.sin(t * 5 + b.seed),
        H = [b.p[0] + Math.cos(a) * (body.grip.edge(a) + gap + stand), b.p[1] + Math.sin(a) * (body.grip.edge(a) + gap + stand)];
      const l = Math.hypot(H[0] - A[0], H[1] - A[1]) / R,
        side = b.way * (b.elbow + 0.07 * Math.sin(t * 1.7 + b.seed)) * Math.max(l, 0.25),
        C0 = [
          mix(A[0], H[0], 0.52) - ((H[1] - A[1]) / Math.max(l, 0.1)) * side * 0.9,
          mix(A[1], H[1], 0.52) + ((H[0] - A[0]) / Math.max(l, 0.1)) * side * 0.9,
        ];
      b.c ??= [...C0];
      const soft = 0.22;
      for (const j of [0, 1]) {
        b.u[j] = b.u[j] * 0.8 + (C0[j] - b.c[j]) * soft * 0.5;
        b.c[j] += b.u[j];
      } // the elbow swings after the rest
      const first = Math.max(l * (1 + b.elbow * 0.35), 0.05),
        arc = body.grip.edge(a) / R,
        round = Math.max(b.wrap, 0) * (arc + 0.03),
        all = first + round,
        long = all * grown,
        at = s => {
          if (s <= first) return bend(A, b.c, H, s / first);
          const q = a - (b.way * (s - first)) / (arc + 0.03),
            r = body.grip.edge(q) + gap * mix(1, 0.7, (s - first) / Math.max(round, 0.01));
          return [b.p[0] + Math.cos(q) * r, b.p[1] + Math.sin(q) * r];
        };
      const thick = s => {
        const f = s / first,
          own = f < 1 ? mix(BASE, WRIST, 1 - (1 - f) ** 1.7) : mix(WRIST, TIP, ease((s - first) / Math.max(round, 0.02))),
          end = clamp((long - s) / 0.2),
          pump = 1 + 0.09 * Math.sin(s * 8 - t * 6 + b.seed) * (1 - ease((s - first) / 0.1));
        return (
          R *
          Math.max(
            own * b.w * pump * mix(0.55, 1, grown) * mix(clamp((TIP / own) * 1.5, 0, 1), 1, ease(end)),
            ((px * 1.15) / R) * Math.min(grown * 3, 1),
          )
        );
      };
      body.raw = 0;
      const swell = FOOT * b.w * grown;
      body.flesh(
        span(4, f => {
          const p = at(f * Math.min(long, first) * 0.42);
          return [...p, R * mix(swell, BASE * b.w * grown * 1.05, ease(f)), R * 0.02];
        }),
      );
      if (long < 0.06) return; // the skin itself rises first
      const lot = body.over[body.SMALL],
        n = Math.max(Math.round(Math.min(long, first) / FINE + Math.max(long - first, 0) / ROUND), 3),
        cut = Math.min(long, first),
        knot = f => {
          const k = f * n,
            own = Math.min(Math.round(cut / FINE), n);
          return k <= own ? (cut * k) / Math.max(own, 1) : cut + ((long - cut) * (k - own)) / Math.max(n - own, 1);
        },
        run = span(n, f => {
          const s = knot(f),
            p = at(s);
          return [...p, thick(s), 0];
        });
      lot.raw = 0;
      lot.rim = 2;
      lot.drop = 18;
      lot.frame = body.whole;
      for (let k = 1; k <= n; k++) {
        lot.free = clamp((knot(k / n) - 0.04) / 0.34);
        lot.flesh([run[k - 1], run[k]]);
      }
      lot.free = 1;
    }
  }
  return { Buds };
})();
