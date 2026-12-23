/* The small stuff: little hooks of skin round the pointer, a few side by side. Each lives its own life. It creeps up where it is rooted, stretches out, hooks itself on the edge of the pointer,
   stays a moment, sinks back and comes up again somewhere else. */
window.LilitBuds = (() => {
  const { clamp, any, sign, ease, span, bend, Spring } = window.LilitKit;
  const KNOTS = 9,
    MANY = 9,
    REACH = 0.55,
    CLOSE = 0.5; // how many there are; how long one gets and how near the pointer has to be, in R

  class Buds {
    constructor(body) {
      this.body = body;
      this.last = null;
      this.all = Array.from({ length: MANY }, () => ({
        g: new Spring(any(16, 40), any(0.5, 0.8)),
        at: 0,
        root: null,
        x: null,
        v: [0, 0],
        seed: any(0, 40),
      }));
    }
    step(dt) {
      const { body } = this,
        { t } = body,
        { ptr, R } = body.e,
        wanted = ptr && body.gap < CLOSE && !body.flowing;
      this.all.forEach(b => {
        if (!wanted || body.grip.mode === 'hold') b.g.to = 0;
        else if (t > b.at) {
          if (b.g.to) {
            b.g.to = 0;
            b.at = t + any(0.35, 1.1);
          } else if (b.g.x < 0.06) this.rise(b, ptr, R, t);
        }
        const g = clamp(b.g.step(dt), 0, 1.15);
        if (g < 0.03 || !b.root) {
          b.x = null;
          return;
        }
        this.draw(dt, b, g, ptr ?? b.last, R);
      });
    }
    /** Comes up out of the skin close to the pointer: next to the one before it, or somewhere new. */
    rise(b, ptr, R, t) {
      const { body } = this,
        { x, y } = body.e,
        over = body.depth(ptr) < -R * 0.15,
        out = Math.atan2(ptr[1] - y, ptr[0] - x),
        beside = this.last && t - this.last.t < 0.7 && this.last.many < 3 && this.last.over === over;
      const a = beside ? this.last.a + any(0.55, 0.95) * this.last.side : over ? any(0, Math.PI * 2) : out + any(0.12, 0.95) * sign(),
        far = R * (beside ? this.last.far + any(-0.03, 0.03) : any(0.14, 0.27)),
        s = over ? [ptr[0] + Math.cos(a) * far, ptr[1] + Math.sin(a) * far] : body.shore(a);
      if (over && body.depth(s) > -R * 0.04) {
        b.at = t + 0.1;
        return;
      }
      if (!over && Math.hypot(s[0] - ptr[0], s[1] - ptr[1]) - s[2] > R * 0.9) {
        b.at = t + 0.3;
        return;
      }
      this.last = beside ? { ...this.last, a, t, many: this.last.many + 1 } : { a, t, over, many: 1, side: sign(), far: far / R };
      b.lean = this.last.side * (any(-0.1, 0.2) + 0.5 * (this.last.many - 1)); // each one hooks on at a place of its own, one after another round the edge
      b.root = body.fasten(body.lobeAt(s), over ? s : [s[0] + Math.cos(a) * s[2] * 0.72, s[1] + Math.sin(a) * s[2] * 0.72]);
      b.over = over;
      b.w = any(0.016, 0.025);
      b.len = any(0.6, 1.1);
      b.g.to = 1;
      b.at = t + any(0.9, 2.4);
      b.x = null;
      b.last = [...ptr];
    }
    draw(dt, b, g, ptr, R) {
      const { body } = this,
        { t } = body,
        A = body.at(b.root),
        a = Math.atan2(ptr[1] - A[1], ptr[0] - A[0]),
        hook = a + Math.PI + b.lean,
        rim = body.grip.edge(hook) + R * b.w * 0.5,
        H = [ptr[0] + Math.cos(hook) * rim, ptr[1] + Math.sin(hook) * rim],
        d = Math.hypot(H[0] - A[0], H[1] - A[1]) || 1,
        L = Math.min(d, R * REACH * b.len) * ease(g),
        to = [(H[0] - A[0]) / d, (H[1] - A[1]) / d];
      b.last = [...ptr];
      const want = [A[0] + to[0] * L, A[1] + to[1] * L + Math.sin(t * 3.1 + b.seed) * R * 0.006];
      if (!b.x) {
        b.x = [...A];
        b.v = [0, 0];
      }
      for (const j of [0, 1]) {
        b.v[j] += ((want[j] - b.x[j]) * 95 - b.v[j] * 13) * dt;
        b.x[j] += b.v[j] * dt;
      }
      const lag = Math.hypot(b.x[0] - A[0], b.x[1] - A[1]) / (R * REACH);
      if (lag > 1) b.x = [0, 1].map(j => A[j] + (b.x[j] - A[j]) / lag);
      const bow = L * 0.55 * -b.lean,
        c = [A[0] + to[0] * L * 0.72 - to[1] * bow, A[1] + to[1] * L * 0.72 + to[0] * bow],
        run = span(KNOTS, f => [
          ...bend(A, c, b.x, f),
          R * b.w * clamp(g * 1.6) * (0.3 + 1.25 * Math.sin(Math.PI * Math.min(f * 0.72 + 0.16, 1)) ** 1.3),
          0,
        ]),
        lot = body.over[body.SMALL],
        apart = ease(L / (R * 0.06) - 0.4); // heavy where it is rooted, bowed, lean at the end that hooks on
      body.raw = lot.raw = 0;
      body.flesh(run.slice(0, 4).map(([x, y, r]) => [x, y, r * 0.92, 0]));
      lot.rim = 1.2;
      lot.frame = body.whole;
      for (let k = 1; k <= KNOTS; k++) {
        lot.free = ease((k / KNOTS) * 5) * apart;
        lot.flesh([run[k - 1], run[k]]);
      }
      lot.free = 1;
    }
  }
  return { Buds };
})();
