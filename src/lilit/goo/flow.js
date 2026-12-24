/* How it gets about. The front pours ahead in rushes and the rest runs after it down the same track: drawn out thin while it hurries, pooling when it slows.
   All the time it throws cords at the glass round it. Those in front haul, those at the sides stretch the skin between them, and the ones left behind thin out, come off and are drawn in. */
window.LilitFlow = (() => {
  const { clamp, mix, any, pick, sign, ease, span, bend, joints } = window.LilitKit,
    R = 430;
  const PACE = 2.7,
    RUSHES = [0.22, 0.7, 1.15, 1.75],
    CORDS = 8,
    FORK = 0.62,
    HOLD = 2.6,
    CREST = 0.3,
    SKIN = 0.22,
    TIP = 0.028; // R a second at an ordinary pace; how quick the rushes are against it; cords at once; how far the streams part where the matter runs round something nobody else can see, in R; how much harder the matter is held to its place than at rest; how far the first of it runs ahead of the front, in R; tells the ink that a cord keeps its skin; how blunt a cord ends, in R
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) / R;

  class Flow {
    constructor(body) {
      Object.assign(this, { body, on: false, leaving: 0, cords: [], lumps: [] });
    }
    begin(to) {
      const { body } = this,
        { t } = body,
        x = this.middle(),
        a = Math.atan2(to[1] - x[1], to[0] - x[0]),
        dir = (this.dir = [Math.cos(a), Math.sin(a)]),
        along = l => (l.x[0] + l.x[3]) * dir[0] + (l.x[1] + l.x[4]) * dir[1];
      this.head = [...x];
      this.gone = 0;
      this.track = span(40, f => ({ s: -(1 - f) * 4, p: [x[0] - dir[0] * (1 - f) * 4 * R, x[1] - dir[1] * (1 - f) * 4 * R] }));
      this.speed = 0.2;
      this.long = 0.9;
      this.surge = 1;
      this.surgeAt = this.cordAt = 0;
      this.veer = any(0, 40);
      this.on = true;
      this.leaving = this.left = 0;
      body.flowing = this;
      const n = body.lobes.length;
      this.lumps = [];
      [...body.lobes]
        .sort((p, q) => along(q) - along(p))
        .forEach((l, i) => {
          const u = i / (n - 1);
          this.lumps[l.i] = {
            u,
            side: ((i % 3) - 1) * any(0.5, 1),
            bank: i % 3 === 1 ? sign() : (i % 3) - 1,
            big: any(0.88, 1.12),
            from: t + u * 0.28,
            fade: 0,
            seed: any(0, 40),
          };
        }); // whatever lies in front goes first
    }
    middle() {
      const { lobes } = this.body;
      return [0, 1].map(k => lobes.reduce((s, l) => s + (l.x[k] + l.x[k + 3]) / 2, 0) / lobes.length);
    }
    /** The place on the track so far behind the front. */
    at(back) {
      const { track, head, gone, dir } = this,
        s = gone - back;
      if (back <= 0) return [head[0] - dir[0] * back * R, head[1] - dir[1] * back * R];
      let i = track.length - 1;
      while (i > 0 && track[i - 1].s > s) i--;
      const b = track[i] ?? track[0],
        a = track[Math.max(i - 1, 0)],
        f = clamp((s - a.s) / Math.max(b.s - a.s, 1e-4));
      return [mix(a.p[0], b.p[0], f), mix(a.p[1], b.p[1], f)];
    }
    /** Now and then the tail of it comes apart in two; never so that a hole is left in it. */
    part(back) {
      return (
        FORK *
        Math.max(Math.sin(this.gone * 0.9 + this.veer), 0) ** 2 *
        ease((back / this.long - 0.42) / 0.5) *
        ease(this.left - 0.3) *
        ease((this.long - 1.5) / 0.8)
      );
    }
    /** Goes on towards a place; true once it has poured itself out there. more: how far it still has to go after that, in R. */
    step(dt, to, pace = 1, more = 0) {
      if (!this.on || this.leaving) this.begin(to);
      const { body, head } = this,
        { t } = body,
        d = far(to, head),
        a =
          Math.atan2(to[1] - head[1], to[0] - head[0]) +
          ((more ? 0.3 : 0.85) * Math.sin(t * 1.5 + this.veer) * clamp(d / 2.5 - 0.2)) / Math.max(pace, 1),
        soft = 1 - Math.exp(-dt * 6 * Math.max(pace, 1) ** 1.4),
        v = [mix(this.dir[0], Math.cos(a), soft), mix(this.dir[1], Math.sin(a), soft)],
        l = Math.hypot(...v) || 1,
        dir = (this.dir = v.map(c => c / l));
      if (t > this.surgeAt) {
        this.surgeAt = t + any(0.28, 0.8);
        this.surge = pick(RUSHES.filter(r => r !== this.surge));
        if (this.surge > 1) this.burst = pick([2, 3, 4]);
      }
      this.speed = mix(this.speed, this.surge, 1 - Math.exp(-dt * (this.surge > this.speed ? 9 : 4)));
      this.left = d + more;
      const go = Math.min(PACE * pace * this.speed, (d + more) * 5) * dt;
      for (const k of [0, 1]) head[k] += (d < 0.8 && !more ? (to[k] - head[k]) / (d * R || 1) : dir[k]) * go * R;
      this.gone += go;
      if (this.gone - this.track.at(-1).s > 0.05) {
        this.track.push({ s: this.gone, p: [...head] });
        if (this.track.length > 160) this.track.shift();
      }
      this.long = mix(
        this.long,
        clamp(0.7 + 1.45 * this.speed * Math.sqrt(pace), 0.8, 2.5) * ease(0.35 + d + more),
        1 - Math.exp(-dt * 3.2),
      );
      if (t > this.cordAt && this.cords.length < CORDS) this.throw(d, pace);
      return !more && d < 0.1 && this.long < 0.85;
    }
    throw(d, pace) {
      const { head, dir, body } = this,
        a = Math.atan2(dir[1], dir[0]) + any(-1, 1) ** 3 * 1.9 + any(-0.35, 0.35),
        f = Math.min(any(1.05, 1.95), d + 0.9);
      this.burst = Math.max((this.burst ?? 0) - 1, 0);
      this.cordAt = body.t + (this.burst ? any(0.02, 0.07) : any(0.12, 0.34)) / pace;
      const at = [head[0] + Math.cos(a) * f * R, head[1] + Math.sin(a) * f * R],
        edge = this.snap?.(at, 0.9); // if there is an edge about, it goes for that
      this.cords.push({
        lead: body.lobeAt(head),
        p: edge?.p ?? at,
        born: body.t,
        took: any(0.15, 0.28) / Math.sqrt(pace),
        most: any(1.25, 2.4),
        w: any(0.035, 0.075),
        bow: any(-0.22, 0.22),
        lies: edge ? edge.along + (Math.cos(edge.along - a) < 0 ? Math.PI : 0) : a + any(-0.5, 0.5),
        run: any(0.14, 0.34),
        web: any(0.26, 0.4),
        wide: pick([0.2, 0.3, 0.34, 0.55]),
        seed: any(0, 40),
        aside: any(-0.22, 0.22),
        cut: 0,
      });
    }
    /** At once, without letting go of things one after the other: something else has the body now. */
    stop() {
      this.on = false;
      this.leaving = 0;
      this.cords = [];
    }
    /** The same, but what it was holding on by can still be seen: it snaps and is drawn in. */
    snapOff() {
      const { body, cords } = this,
        { t } = body;
      for (const q of cords) q.off = t;
      this.stop();
      body.waning.push(() => this.cords_(cords).length > 0);
    }
    leave() {
      if (!this.on || this.leaving) return;
      const { t } = this.body;
      this.leaving = t;
      for (const c of this.lumps) c.fade = t + c.u * 0.4 + any(0, 0.2);
      for (const q of this.cords) q.off = t + any(0.15, 1.3);
    }
    /** One lump's place instead of the one it has at rest. */
    lay(to, l) {
      const c = this.lumps[l.i],
        { t } = this.body,
        g = this.leaving ? 1 - ease((t - c.fade) / 0.55) : ease((t - c.from) / 0.35);
      l.grab = 1 + (HOLD - 1) * g;
      if (g <= 0) return;
      const { long } = this,
        fat = Math.min(1, 1.25 / Math.sqrt(long)),
        wide = 0.44 * Math.sin(Math.PI * Math.min(c.u * 0.75 + 0.16, 1)) ** 0.8 * fat,
        back = c.u * long - CREST,
        reach = 0.05 + 0.1 * long,
        p = this.at(back - reach),
        q = this.at(back + reach),
        h = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1,
        v = [(p[0] - q[0]) / h, (p[1] - q[1]) / h],
        s = R * (wide * (c.side + 0.22 * Math.sin(t * 2.1 + c.seed)) + c.bank * this.part(back)),
        r = R * c.big * mix(0.36, 0.19, ease((c.u - 0.3) / 0.7)) * mix(1, fat, 0.6) * (1 + 0.1 * Math.sin(t * 3.4 - c.u * 7)),
        o = [-v[1] * s, v[0] * s];
      const lay = [p[0] + o[0], p[1] + o[1], r, q[0] + o[0], q[1] + o[1], r * 0.9, R * 0.08 * (1 - Math.abs(c.side))];
      for (let k = 0; k < 7; k++) to[k] = mix(to[k], lay[k], g);
    }
    /** The root of a cord slides along the body as the body runs past the place it is stuck to. */
    root({ p, aside }) {
      const { lobes } = this.body;
      let sum = 0;
      const at = [0, 0];
      for (const l of lobes)
        for (const j of [0, 3]) {
          const w = Math.exp((-(Math.hypot(p[0] - l.x[j], p[1] - l.x[j + 1]) - l.x[j + 2]) / R) * 6);
          sum += w;
          at[0] += l.x[j] * w;
          at[1] += l.x[j + 1] * w;
        }
      const q = at.map(v => v / sum),
        d = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
      return [q[0] - ((p[1] - q[1]) / d) * aside * R, q[1] + ((p[0] - q[0]) / d) * aside * R];
    }
    draw() {
      const { body, leaving, lumps } = this,
        { t } = body;
      if (leaving && !this.cords.length && lumps.every(c => t > c.fade + 0.55)) {
        this.on = false;
        this.leaving = 0;
        body.flowing = null;
        for (const l of body.lobes) l.grab = 1;
        return;
      }
      this.cords = this.cords_(this.cords);
    }
    /** Draws them and gives back those that still hold. */
    cords_(cords) {
      const { body } = this,
        least = mix(R * TIP, body.e.px * 1.1, body.e.fierce ?? 0),
        mid = this.middle(),
        left = cords.filter(q => q.cut < 1);
      for (const q of left) {
        body.free = q.lead.code ?? 1;
        this.cord(q, mid, least);
      }
      body.free = body.cover ?? 1;
      return left;
    }
    cord(q, mid, least) {
      const { body } = this,
        { t } = body,
        soft = 1 - Math.exp(-(t - (q.at ?? t)) * 16);
      q.at = t;
      const root = this.root(q).map((c, k) => c - mid[k]);
      q.root = (q.root ?? root).map((c, k) => c + (root[k] - c) * soft);
      const A = q.root.map((c, k) => c + mid[k]),
        d = far(A, q.p);
      if (!q.torn && (d > q.most || t > (q.off ?? 1e9))) {
        q.torn = t;
        body.kick(0.03, q.p);
      }
      if (q.torn) q.cut = Math.min((t - q.torn) / (0.16 + 0.1 * d), 1);
      const out = q.torn ? (1 - ease(q.cut) ** 1.5) * Math.min(q.most / d, 1) : 1 - (1 - clamp((t - q.born) / q.took)) ** 2.4;
      const there = q.torn ? 1 : ease((d - 0.22) / 0.25);
      if (!there) return;
      const tip = [0, 1].map(k => mix(A[k], q.p[k], out)),
        L = Math.max(d * out, 0.02),
        slack = q.bow * (q.torn ? 1 + 2.5 * Math.sin(q.cut * 9) : 1 - 0.8 * ease((d - 0.5) / q.most)),
        M = [(A[0] + tip[0]) / 2 - (tip[1] - A[1]) * slack, (A[1] + tip[1]) / 2 + (tip[0] - A[0]) * slack],
        lies = q.torn ? 0 : ease((t - q.born - q.took) / 0.22),
        thin = q.w / Math.sqrt(1 + 1.3 * Math.max(L - 0.4, 0)),
        taut = ease((L - 0.35) / 0.5),
        pump = (t * 1.6 + q.seed) % 1.6,
        dark = ease((L - 0.5) / 0.6);
      const rod = joints(L).map(s => {
        const f = s / L;
        return [
          ...bend(A, M, tip, f),
          Math.max(
            R *
              there *
              (q.web * ease(L / 0.45) * Math.exp(-s / q.wide) +
                thin *
                  (1 + 0.3 * Math.exp(-(((f - pump) / 0.12) ** 2)) - 0.25 * taut * Math.sin(Math.PI * f)) *
                  ease(L / 0.2) *
                  (lies ? mix(1 - f ** 3 * 0.9, 1, lies) : 1 - f ** 3 * 0.9)),
            least * there * ease(L / 0.2),
          ),
          R * 0.04 * (1 - f),
          -SKIN - 0.3 * dark * ease((f - 0.8) / 0.2),
          body.whole,
        ];
      });
      if (lies > 0.02)
        for (const k of [0.25, 0.5, 0.75, 1])
          rod.push([
            tip[0] + Math.cos(q.lies) * q.run * R * k * lies + ((tip[0] - A[0]) / L) * 0.1 * (k - k * k) * 2,
            tip[1] + Math.sin(q.lies) * q.run * R * k * lies + ((tip[1] - A[1]) / L) * 0.1 * (k - k * k) * 2,
            Math.max(R * thin * 1.15 * (1 - k ** 1.4), least * 0.8),
            0,
            -SKIN - 0.3 * dark,
            body.whole,
          ]); // it runs on along the glass where it has landed
      body.chain(rod);
      body.raw = 0;
    }
  }
  return { Flow };
})();
