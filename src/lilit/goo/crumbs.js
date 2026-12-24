/* What it leaves behind comes after it. A scrap draws itself together into a clot, lies there a moment and flows home: the front of it runs ahead in slow surges, the rest is drawn out behind and catches up when it slows down.
   Next to the body the two run into each other, and the body swells where it went in. Nothing of it ever fades away. */
window.LilitCrumbs = (() => {
  const { clamp, mix, any, ease, span } = window.LilitKit;
  const MANY = 4,
    SKIN = 0.22,
    WAIT = [0.25, 0.8],
    SHY = 0.55,
    GULP = 6,
    PACE = [0.45, 0.42, 4.5],
    SURGE = 3.4,
    DRAWN = 5,
    BENDS = 0.38,
    FINE = 0.03,
    DEEP = 0.5; // scraps at once; tells the ink to keep the skin however thin it gets; seconds it lies there first; how near a pointer may come, in R; how hard the body swells round what it has taken in; how fast it sets out, how much it gains every second and the most it does, in R a second; how fast the surges come; how long it gets in a surge, in its own size; how far off the straight way it wanders; how finely its track is kept, in R; how deep in a lump thinner than itself is deep enough, against that

  class Crumbs {
    constructor(body) {
      this.body = body;
      this.all = [];
    }
    /** Something of it has stayed at p. r: how big, in the units of the body. l: the lobe it comes from, which knows what lies over it. grow: seconds it takes to draw itself together. */
    drop(p, r, { l = this.body.lobeAt(p), grow }) {
      const {
        all,
        body: { t },
      } = this;
      if (all.length >= MANY) {
        const near = all.reduce((a, b) => (Math.hypot(b.x[0] - p[0], b.x[1] - p[1]) < Math.hypot(a.x[0] - p[0], a.x[1] - p[1]) ? b : a));
        near.r = Math.hypot(near.r, r);
        return;
      }
      all.push({ x: [...p], v: [0, 0], r, l, grow, born: t, go: t + grow + any(...WAIT), track: [[...p]], long: 0, seed: any(0, 9) });
    }
    step(dt) {
      if (!this.all.length) return;
      for (const c of this.all) this.move(c, dt);
      this.all = this.all.filter(c => !c.in);
      for (const c of this.all) this.draw(c);
      const { body } = this;
      body.raw = 0;
      body.free = body.cover ?? 1;
    }
    move(c, dt) {
      const { body } = this,
        { t } = body,
        { R, ptr } = body.e,
        [x0, x1, y0, y1] = body.room,
        old = t - c.go;
      if (old < 0) return;
      const { x: l } = (c.l = body.lobeAt(c.x)),
        a = Math.atan2(c.x[1] - l[1], c.x[0] - l[0]),
        p = [l[0] + Math.cos(a) * l[2] * 0.4, l[1] + Math.sin(a) * l[2] * 0.4],
        d = Math.hypot(p[0] - c.x[0], p[1] - c.x[1]) || 1;
      if (body.depth(c.x) < -Math.min(c.r * 0.7, l[2] * DEEP) && body.depth(this.back(c, c.long)) < 0) {
        c.in = true;
        c.l.v[2] += c.r * GULP;
        c.l.v[5] += c.r * GULP;
        body.kick(0.02, c.x);
        return;
      }
      const surge = 0.5 + 0.5 * Math.sin(t * SURGE + c.seed),
        [slow, gain, most] = PACE,
        pace = Math.min(slow + old * gain, most) * (0.4 + 1.2 * surge) * R,
        way = Math.atan2(p[1] - c.x[1], p[0] - c.x[0]) + BENDS * Math.sin(t * 1.7 + c.seed * 2) * clamp(d / R - 0.3),
        soft = 1 - Math.exp(-dt * 5),
        go = Math.min(pace, d * 6);
      c.v = [mix(c.v[0], Math.cos(way) * go, soft), mix(c.v[1], Math.sin(way) * go, soft)];
      if (ptr) {
        const g = Math.hypot(c.x[0] - ptr[0], c.x[1] - ptr[1]) || 1,
          near = clamp(1 - g / (R * SHY));
        for (const k of [0, 1]) c.v[k] += ((c.x[k] - ptr[k]) / g) * near * R * 14 * dt;
      } // it flows round your hand
      c.x = [clamp(c.x[0] + c.v[0] * dt, x0 + c.r, x1 - c.r), clamp(c.x[1] + c.v[1] * dt, y0 + c.r, y1 - c.r)];
      const [last] = c.track;
      if (Math.hypot(c.x[0] - last[0], c.x[1] - last[1]) > R * FINE) c.track = [[...c.x], ...c.track].slice(0, 40);
      const home = body.depth(c.x) < 0; // then the rest is pulled in after the front, or a body on the run would never have it all
      c.long = home ? c.long * Math.exp(-dt * 10) : mix(c.long, c.r * DRAWN * clamp(Math.hypot(...c.v) / R / 1.3), 1 - Math.exp(-dt * 3.2));
    }
    /** The place on its track so far behind the front. */
    back(c, far) {
      let from = c.x,
        left = far;
      for (const p of c.track) {
        const l = Math.hypot(p[0] - from[0], p[1] - from[1]);
        if (l >= left) return [0, 1].map(k => mix(from[k], p[k], left / (l || 1)));
        left -= l;
        from = p;
      }
      return from;
    }
    draw(c) {
      const { body } = this,
        { t, whole } = body,
        { px } = body.e,
        r = Math.max((c.r * (0.35 + 0.65 * ease((t - c.born) / c.grow))) / Math.sqrt(1 + (c.long / c.r) * 0.22), px * 1.2),
        flat = r * 0.22 * (1 - clamp(c.long / c.r));
      body.free = c.l.code ?? 1;
      if (c.long < c.r * 0.3) {
        const [x, y] = c.x;
        body.chain([
          [x - flat, y, r, 0, -SKIN, whole],
          [x + flat + 0.1, y, r, 0, -SKIN, whole],
        ]);
        return;
      } // at rest it is a drop
      body.chain(
        span(7, f => [
          ...this.back(c, c.long * f),
          Math.max(r * (1 - 0.66 * f ** 1.4) * (1 + 0.1 * Math.sin(t * 4 - f * 5 + c.seed)), px),
          0,
          -SKIN,
          whole,
        ]),
      );
    }
  }
  return { Crumbs };
})();
