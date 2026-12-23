/* It sticks. Wherever it sits or runs, some of it stays on the glass and is drawn out into strings: thick at both ends, thinner and thinner between.
   They hold as long as they can. Most of them then let go of the glass and spring back into the body whole. Now and then one breaks in the middle: its far half stays where it stuck, in full view, draws itself together there and runs after the body. */
window.LilitGlue = (() => {
  const { clamp, mix, any, ease, bend, joints } = window.LilitKit,
    R = 430;
  const MANY = 6,
    DEEP = 0.06,
    STALE = 2.6,
    PART = 0.3,
    DRY = 0.28,
    SELDOM = [50, 110],
    SEEN = 0.3,
    CLEAR = 0.1,
    SKIN = 0.22; // spots at once; how deep under the skin a spot has to be laid, in R; seconds a spot is worth keeping while nothing pulls at it; seconds the halves take to fall apart and the rest on the glass to draw together; seconds between two that break and leave a half behind; how long that half has to be to be left, in R, and how far clear of the body it has to lie; tells the ink that a string keeps its skin

  class Glue {
    constructor(desk) {
      Object.assign(this, { desk, spots: [], at: 0, leaveAt: any(15, 40) });
    }
    /** Somewhere under it: mostly on the edge it holds, otherwise on the glass. */
    touch() {
      const { body } = this.desk,
        l = body.lobes[Math.floor(any(0, body.lobes.length))],
        a = any(0, Math.PI * 2),
        p = [l.x[0] + Math.cos(a) * l.x[2] * 0.7, l.x[1] + Math.sin(a) * l.x[2] * 0.7],
        near = this.desk.snap(p, 0.5),
        q = near && body.depth(near.p) < -R * DEEP ? near.p : body.depth(p) < -R * DEEP * 2 ? p : null;
      if (!q) return null;
      const on = this.desk.topAt(q);
      if (!near && Math.random() < 0.6) return null;
      return { p: q, id: on?.id, off: on && [q[0] - on.box[0], q[1] - on.box[1]], along: q === near?.p ? near.along : undefined };
    }
    /** It lets go of everything at once. */
    let() {
      for (const q of this.spots) q.torn ??= this.desk.body.t;
    }
    step(dt) {
      const { desk } = this,
        { body } = desk,
        { t } = body;
      if (t > this.at && this.spots.length < MANY && !desk.gone && !(body.flowing && desk.tricks.act?.clean) && !body.pieces.length) {
        this.at = t + any(0.12, 0.4);
        const s = this.touch();
        if (s && this.spots.every(q => Math.hypot(q.p[0] - s.p[0], q.p[1] - s.p[1]) > R * 0.22))
          this.spots.push({
            ...s,
            l: body.lobeAt(s.p),
            born: t,
            most: any(0.45, 1.25) * (s.along === undefined ? 0.8 : 1.35),
            w: any(0.045, 0.085),
            run: [any(0.14, 0.44), any(0.14, 0.44)],
            sag: any(-0.12, 0.12),
            seed: any(0, 9),
            cut: 0,
          });
      }
      for (const q of this.spots) {
        if (!q.off) continue;
        const w = desk.windows.find(v => v.id === q.id);
        if (w) q.p = [w.box[0] + q.off[0], w.box[1] + q.off[1]];
        else q.torn ??= t;
      }
      this.spots = this.spots.filter(
        q => !q.gone && (q.dry !== undefined ? t < q.dry + DRY : !(t - q.born > STALE && body.depth(q.p) < 0)),
      );
      for (const q of this.spots) {
        body.free = q.l.code ?? 1;
        this.draw(q, t, body, dt);
      }
      body.free = body.cover ?? 1;
    }
    draw(q, t, body, dt) {
      if (q.dry === undefined) {
        const { x } = this.desk,
          root = this.desk.flow.root({ p: q.p, aside: 0 }).map((c, j) => c - x[j]),
          soft = 1 - Math.exp(-dt * 16);
        q.root = (q.root ?? root).map((c, j) => c + (root[j] - c) * soft);
        q.A = q.root.map((c, j) => c + x[j]);
      }
      const { A } = q,
        away = Math.hypot(q.p[0] - A[0], q.p[1] - A[1]) / R,
        shown = q.dry === undefined ? ease((body.depth(q.p) / R + 0.01) / 0.09) : 1;
      if (shown < 0.02) {
        q.gone = !!q.torn;
        return;
      }
      if (away > q.most) q.torn ??= t;
      const edge = q.along !== undefined;
      if (q.torn && q.stays === undefined) {
        q.stays = edge && shown === 1 && away > SEEN && t > this.leaveAt;
        if (q.stays) this.leaveAt = t + any(...SELDOM);
      }
      const cut = q.torn ? clamp((t - q.torn) / PART) : 0,
        back = q.stays ? 0 : ease(cut);
      if (cut === 1 && !q.stays) {
        q.gone = true;
        return;
      }
      if (cut === 1 && q.dry === undefined) {
        if (body.depth(q.p) < R * CLEAR) {
          q.gone = true;
          return;
        }
        q.dry = t;
        body.crumbs.drop(q.p, R * any(0.08, 0.11), { l: q.l, grow: DRY });
      }
      const reach = q.stays ? 1 : Math.min(q.most / (away || 1), 1) * (1 - back),
        p = q.stays || !q.torn ? q.p : [0, 1].map(k => mix(A[k], q.p[k], reach)),
        d = Math.max(Math.hypot(p[0] - A[0], p[1] - A[1]) / R, 0.001),
        far = Math.min(d, q.most),
        apart = q.stays ? cut : 0;
      const thin = q.w / (1 + 1.9 * d),
        m = [(A[0] + p[0]) / 2 - (p[1] - A[1]) * q.sag, (A[1] + p[1]) / 2 + (p[0] - A[0]) * q.sag + d * R * 0.05],
        frame = body.whole,
        left = (q.dry === undefined ? 1 : 1 - ease((t - q.dry) / DRY)) * shown;
      const run = (from, to, long, wide) => {
          if (long > 0.03)
            body.chain(
              joints(long).map(s => [
                ...bend(from, m, to, clamp(s / d)),
                R * Math.max(wide(s) * shown, 0.012 * left),
                R * 0.02,
                -SKIN,
                frame,
              ]),
            );
        },
        tip = (s, long) => (apart ? 1 - 0.75 * (s / long) ** 2 : 1);
      if (q.dry === undefined) {
        const long = far * (edge ? 0.5 + 0.05 * +!!apart : 1) * (apart ? 1 - ease(apart) : 1);
        run(A, p, long, s => 0.17 * ease(long / 0.25) * Math.exp(-s / 0.15) + thin * tip(s, long) * (edge ? 1 : 1 - 0.6 * (s / d) ** 2));
      }
      if (edge) {
        const long = far * (apart ? 0.45 * (1 - ease(apart)) : 0.5) + 0.001,
          c = Math.cos(q.along),
          k = Math.sin(q.along),
          flat = left * (1 - back);
        run(p, A, long, s => (0.05 * Math.exp(-s / 0.07) + thin * tip(s, long)) * left);
        body.chain(
          [-1, -0.72, -0.4, 0, 0.4, 0.72, 1].map((u, i) => {
            const g = u * q.run[+(u > 0)] * R * flat;
            return [
              p[0] + c * g,
              p[1] + k * g,
              R * 0.03 * (1 - 0.72 * Math.abs(u) ** 2.4) * (1 + 0.22 * Math.sin(q.seed + i * 2.1)) * left,
              0,
              -SKIN,
              frame,
            ];
          }),
        );
      }
      body.raw = 0;
    }
  }
  return { Glue };
})();
