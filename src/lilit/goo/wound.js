/* Where it has come apart: the two sides it was torn along, the strands that still hold them, the shreds that are left.
   Nothing of it shows while the parts lie together. It opens from one end; the meat comes out with the gap, the strands run straight across it, get thin and snap one after another, and what is left of them flies back. Close it and it grows together. */
window.LilitWound = (() => {
  const { TAU, clamp, mix, any, sign, pick, ease, span, bend, Spring } = window.LilitKit;
  const EDGE = 7,
    NAP = 11,
    LIFT = 0.5,
    DEEP = 0.42,
    SIDE = 0.74,
    OPEN = 0.16,
    KNIT = 0.02,
    SLACK = 0.03,
    LAP = 0.25,
    CRACK = [0.3, 0.45],
    REACH = 0.8,
    SLIP = 1.5,
    HEAL = [6, 4],
    SCAR = 0.7,
    KNOTS = 0.12,
    SNAP = 0.06,
    LAST = 0.26,
    ASKEW = 0.9,
    SWING = 4,
    FADE = 8,
    SHALLOW = 0.34,
    CLOSE = 14; // joints along each side; loose fibres on it and how far they stand out of the flesh, so that its grain runs with them; how far under the skin it has its roots; how much of a side can carry anything; the gap at which the meat is all out, the one at which it has closed and how much it always gives; how far they lie over each other at the least, and the part of that they have to give before the skin cracks and until it has cracked through; the longest rest of a strand, in R; how far a shred can be drawn out when its side flies off, against its length; seconds until it skins over, seconds that takes and how much of it goes; the jolt of a strand that snaps and of the last one; a part that has come to look so far away from where it was torn keeps no meat to show, how fast the meat can go round it, and how fast it goes under; how deep the meat of a piece of pie is rooted; how fast a wound closes when the pieces are home

  /** The raw side of a part, as a run of flesh along it. out: how much of it shows at f. */
  const meat = (body, own, a, { frame, jags, raw, out, deep = DEEP }) =>
    body.flesh(
      span(EDGE, f => {
        const [x, y] = body.wound(own, a, (f * 2 - 1) * SIDE, deep),
          o = out(f);
        return [x, y, body.e.R * 0.15 * jags[Math.round(f * EDGE)] * o * (0.45 + 0.55 * raw), body.e.R * 0.02, raw * o, frame];
      }),
    );
  /** The ends of the torn fibres: each has its own length, hangs behind when the part is jerked away and feels for the other side. */
  class Nap {
    constructor(n) {
      this.hairs = Array.from({ length: n }, (_, i) => ({
        s: (((i + any(0.2, 0.8)) / n) * 2 - 1) * SIDE,
        long: pick([0.09, 0.13, 0.17, 0.24, 0.33]) * any(0.85, 1.15),
        w: any(0.75, 1.35),
        a: any(-0.42, 0.42),
        seed: any(0, TAU),
        k: any(45, 130),
        x: null,
        v: [0, 0],
      }));
    }
    /** out: how much of the wound shows at s. room: how far a fibre can go there before it meets the other side, in R. to: where the other part is, if they still feel each other. */
    draw(dt, body, own, a, { frame, raw, out, room, mirror, to }) {
      const { R } = body.e,
        { t } = body;
      for (const q of this.hairs) {
        const s = mirror * q.s,
          open = out(s);
        if (open < 0.04) {
          q.x = null;
          continue;
        }
        const root = body.wound(own, a, s, 0.8),
          edge = body.wound(own, a, s, 0.16),
          L = R * Math.min(q.long * (0.75 + 0.25 * Math.sin(t * 1.9 + q.seed)), room(s) * 0.55 + 0.03) * mix(0.35, 1, raw) * open;
        let b = a + q.a + 0.3 * Math.sin(t * 2.7 + q.seed * 3);
        if (to) {
          const d = Math.atan2(to[1] - edge[1], to[0] - edge[0]) - b;
          b += clamp(Math.atan2(Math.sin(d), Math.cos(d)), -0.9, 0.9) * 0.45;
        }
        const want = [edge[0] + Math.cos(b) * L, edge[1] + Math.sin(b) * L];
        q.x ??= [...edge];
        for (const j of [0, 1]) {
          q.v[j] += ((want[j] - q.x[j]) * q.k - q.v[j] * 0.62 * Math.sqrt(q.k)) * dt;
          q.x[j] += q.v[j] * dt;
        }
        const far = Math.hypot(q.x[0] - edge[0], q.x[1] - edge[1]) / (L * 1.7 + R * 0.02);
        if (far > 1) q.x = q.x.map((v, j) => edge[j] + (v - edge[j]) / far);
        const thick = R * q.w * (0.45 + 0.55 * raw) * open,
          mid = [edge[0] + Math.cos(a) * L * 0.5, edge[1] + Math.sin(a) * L * 0.5];
        body.flesh([
          [root[0], root[1], thick * 0.05, R * LIFT, raw, frame],
          [edge[0], edge[1], thick * 0.068, R * LIFT, raw, frame],
          ...span(2, f => [...bend(edge, mid, q.x, 0.34 + 0.66 * f), thick * mix(0.052, 0.016, f), R * LIFT, raw, frame]),
        ]);
      }
    }
    shift(d) {
      for (const q of this.hairs) if (q.x) q.x = q.x.map((v, k) => v + d[k]);
    }
  }
  /** 0 once the pieces have met: they bump past each other for a moment, and that is no new tear. */
  const homing = (body, pieces) => (!pieces || !body.shut ? 1 : body.met ? 0 : ease(body.torn * 3));
  const ragged = () => span(EDGE, () => any(0.55, 1.5)),
    near = a => Math.atan2(Math.sin(a), Math.cos(a));

  class Wound {
    /** parts: two functions that give the lobes on either side. core: the parts were cut out like a pie, their raw sides are painted as one: see Core. a: the way the second part lies from the first. first: the end it opens from. most: how long a strand gets before it snaps, at that end and at the other. jelly: how many never snap. rigid: a part keeps the side it was torn at, however it turns; otherwise that is always the side that looks at the other part. hug: the strands go round what is caught between them. jolt: how much of a shock it is when one of them snaps. */
    constructor(
      body,
      parts,
      {
        first = sign(),
        strands = 9,
        most = [0.16, 1.35],
        jelly = 0,
        shreds = 8,
        hug = false,
        bare = true,
        core = false,
        rigid = false,
        jolt = 1,
        a = null,
      } = {},
    ) {
      const along = (i, n) => (((i + any(0.15, 0.85)) / n) * 2 - 1) * SIDE;
      Object.assign(this, {
        body,
        parts,
        bare,
        core,
        rigid,
        jolt,
        a,
        opened: null,
        rest: null,
        gaps: [],
        jags: [0, 1].map(ragged),
        shown: 1,
        coats: [0, 1].map(() => ({ a: null, raw: 1, gone: false })),
      });
      this.naps = bare && !core ? [0, 1].map(() => new Nap(NAP)) : [];
      this.strands = [
        ...Array.from({ length: strands }, (_, i) => {
          const f = along(i, strands);
          return {
            f,
            most: hug ? Infinity : mix(...most, (1 - (f * first) / SIDE) / 2) * any(0.75, 1.4),
            w: pick([0.32, 0.42, 0.6, 1, 1.5]) * any(0.85, 1.15),
            sag: hug ? (i % 2 ? 1 : -1) * any(0.3, 0.55) : any(-0.04, 0.08),
          };
        }),
        ...Array.from({ length: jelly }, () => ({ f: any(-0.7, 0.7), most: Infinity, w: any(0.9, 1.5), sag: any(-0.05, 0.1) })),
      ].map(q => ({ ...q, g: clamp(q.f + any(-0.14, 0.14), -SIDE, SIDE), seed: any(0, TAU), meat: pick([0.75, 0.9, 0.95]), cut: false }));
      this.shreds = Array.from({ length: shreds }, (_, i) => this.shred(i % 2, along(i >> 1, Math.ceil(shreds / 2)), any(0.1, 0.3)));
    }
    /** Torn flesh that hangs off one side at s. of: the strand it is the rest of. */
    shred(m, s, long, of) {
      return {
        m,
        s,
        of,
        a: any(-0.45, 0.45),
        len: new Spring(any(40, 90), 0.6),
        to: long,
        sag: any(0.1, 0.5),
        w: any(0.8, 1.6),
        k: any(50, 130),
        x: null,
        v: [0, 0],
      };
    }
    /** Which way the second part lies from the first. */
    across(of) {
      const [A, B] = this.own.map(own => [0, 1].map(j => own.reduce((sum, l) => sum + of(l)[j], 0) / own.length));
      return Math.atan2(B[1] - A[1], B[0] - A[0]);
    }
    /** A point of one side; the same s lies opposite on the other. */
    point(m, s, deep) {
      return this.body.wound(this.own[m], this.faces[m], m ? -s : s, deep);
    }
    /** How far the sides stand apart at s, in R. Below zero they lie over each other. */
    gap(s) {
      const u = clamp((s / SIDE + 1) / 2) * EDGE,
        k = Math.min(Math.floor(u), EDGE - 1);
      return mix(this.gaps[k], this.gaps[k + 1], u - k);
    }

    step(dt) {
      const { body } = this,
        { R } = body.e;
      this.own = this.parts.map(part => part());
      if (this.own.some(own => !own.length)) return;
      const a = (this.look = this.across(l => l.x)),
        n = [Math.cos(a), Math.sin(a)];
      this.a ??= this.across(l => [l.X, l.Y]);
      this.faces = [0, 1].map(m => (this.rigid ? this.a + body.turnOf(this.own[m][0]) : a) + m * Math.PI);
      this.frames = this.own.map(own => body.frameOf(own[0]));
      this.hearts = this.own.map(own => [0, 1].map(j => own.reduce((sum, l) => sum + l.x[j], 0) / own.length));
      const sides = [0, 1].map(m => span(EDGE, f => this.point(m, (f * 2 - 1) * SIDE, DEEP)));
      this.gaps = sides[0].map((p, k) => {
        const q = sides[1][k];
        return ((q[0] - p[0]) * n[0] + (q[1] - p[1]) * n[1] - DEEP * (p[2] + q[2])) / R;
      });
      this.rest ??= [...this.gaps];
      this.seam(sides);
      this.gaps = this.gaps.map((g, k) => g - Math.max(this.rest[k], 0) - SLACK); // where the outline had a notch to begin with, nothing is torn yet
      this.coat(dt);
      this.shown += (homing(body, this.rigid) - this.shown) * (1 - Math.exp(-dt * CLOSE));
      if (Math.max(...this.gaps) < KNIT) {
        if (this.opened !== null && this.touching) {
          this.opened = null;
          this.shreds = this.shreds.filter(q => !q.of);
          for (const q of this.strands) q.cut = false;
        }
        return;
      }
      this.opened ??= body.t;
      const raw = this.raw;
      if (this.bare && !this.core)
        this.coats.forEach(
          (q, m) =>
            q.raw > 0.02 &&
            meat(body, this.own[m], q.a, {
              frame: this.frames[m],
              jags: this.jags[m],
              raw: raw * q.raw,
              out: f => ease(this.gaps[Math.round(f * EDGE)] / OPEN) * ease(q.raw * 1.6) * this.shown,
            }),
        );
      this.naps.forEach((nap, m) => {
        const q = this.coats[m];
        if (q.raw > 0.05)
          nap.draw(dt, body, this.own[m], q.a, {
            frame: this.frames[m],
            raw: raw * q.raw,
            mirror: m ? -1 : 1,
            out: s => ease(this.gap(m ? -s : s) / OPEN) * ease(q.raw * 1.6) * this.shown,
            room: s => Math.max(this.gap(m ? -s : s), 0),
            to: this.hearts?.[1 - m],
          });
      });
      for (const q of this.strands) if (!q.cut) this.strand(q);
      for (const q of this.shreds) this.hang(q, raw, dt);
      body.raw = 0;
      body.frame = body.whole;
    }
    /** Whether the parts have really come together. When they are drawn out and pass each other far off, their sides can seem to meet. */
    get touching() {
      const near = KNOTS * this.body.e.R;
      return this.own[0].some(p =>
        this.own[1].some(q =>
          [0, 3].some(i => [0, 3].some(j => Math.hypot(p.x[i] - q.x[j], p.x[i + 1] - q.x[j + 1]) < p.x[i + 2] + q.x[j + 2] + near)),
        ),
      );
    }
    /** How raw it still is. */
    get raw() {
      return 1 - SCAR * ease((this.body.t - (this.opened ?? this.body.t) - HEAL[0]) / HEAL[1]);
    }
    /** The meat lies where it was torn. It goes round with the part while that turns towards the other, and when the parts have passed each other it goes under: it never wanders over whole skin. */
    coat(dt) {
      const shut = Math.max(...this.gaps) < KNIT && this.touching;
      this.coats.forEach((q, m) => {
        const { body } = this,
          home = body.shut || body.reel,
          look = this.rigid ? this.look + m * Math.PI : this.faces[m],
          d = near(look - (this.rigid ? this.faces[m] : (q.a ?? look)));
        if (shut || q.a === null || (this.rigid && !home && !q.gone)) return Object.assign(q, { a: this.faces[m], raw: 1, gone: false });
        if (Math.abs(d) > ASKEW) q.gone = true;
        if (this.rigid) q.a = this.faces[m];
        else if (!q.gone) q.a += clamp(d, -SWING * dt, SWING * dt);
        q.raw += (+!q.gone - q.raw) * (1 - Math.exp(-dt * FADE));
      });
    }
    /** Before there is a gap the skin gives: a crack runs along the line where the sides are still drawn over each other. */
    seam([near, over]) {
      const { body } = this,
        { R } = body.e;
      if (!this.bare) return;
      const crack = this.gaps.map((g, k) => {
        const lap = Math.max(-this.rest[k], LAP),
          u = 1 + g / lap;
        return ease((u - CRACK[0]) / CRACK[1]) * (1 - ease(g / OPEN));
      });
      if (Math.max(...crack) < 0.02) return;
      body.flesh(
        near.map((p, k) => {
          const q = over[k],
            shift = (this.jags[0][k] - 1) * 0.16 * R,
            L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
          return [
            (p[0] + q[0]) / 2 + ((q[0] - p[0]) / L) * shift,
            (p[1] + q[1]) / 2 + ((q[1] - p[1]) / L) * shift,
            R * 0.075 * this.jags[1][k] * crack[k],
            R * 0.1,
            crack[k],
            this.frames[0],
          ];
        }),
      );
      body.raw = 0;
      body.frame = body.whole;
    }
    strand(q) {
      const { body } = this,
        { R } = body.e;
      if (this.gap(q.f) <= 0) return;
      const A = this.point(0, q.f, 0.5),
        B = this.point(1, q.g, 0.5),
        far = Math.max((Math.hypot(B[0] - A[0], B[1] - A[1]) - 0.5 * (A[2] + B[2])) / R, 0),
        holds = q.most === Infinity,
        tight = clamp(far / (holds ? 2 : q.most));
      if (tight === 1 && !holds) return this.snap(q, A, B, far);
      const out = ease(far / 0.08) * this.shown;
      if (out > 0.01)
        body.sinew(A, B, {
          r: R * q.w * (holds ? mix(0.104, 0.062, tight) : mix(0.115, 0.034, tight ** 0.8)) * out,
          foot: R * 0.09 * q.w * out,
          meat: q.meat * ease(far / (holds ? 0.5 : 0.1)),
          waist: holds ? 0.45 * ease(far / 1.2) : 0,
          sag: q.sag,
          seed: q.seed,
          from: this.frames[0],
          to: this.frames[1],
          bead: out * ease((far - 0.22) / 0.25) * (1 - ease((tight - 0.7) / 0.25)),
        });
    }
    snap(q, A, B, far) {
      const { body } = this,
        { R } = body.e,
        M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
      q.cut = true;
      for (const [m, s, from] of [
        [0, q.f, A],
        [1, q.g, B],
      ]) {
        const rest = this.shred(m, s, any(0.03, 0.15), q),
          run = any(3, 6),
          near = Math.min(1, REACH / Math.max(far * 0.5, 0.01));
        rest.len.x = Math.min(far * 0.55, REACH);
        rest.x = [0, 1].map(j => mix(from[j], M[j], near));
        rest.v = [0, 1].map(j => ((from[j] - rest.x[j]) / Math.max(far, 0.05)) * run);
        rest.w = q.w;
        this.shreds.push(rest);
      }
      body.kick((this.strands.some(s => !s.cut) ? SNAP : LAST) * this.jolt, M);
    }
    hang(q, raw, dt) {
      const { body } = this,
        { R } = body.e,
        room = Math.max(this.gap(q.s), 0),
        out = ease(room / OPEN) * this.shown;
      if (out < 0.01) {
        q.x = null;
        return;
      } // it never reaches across to the other side
      const coat = this.coats[q.m];
      if (coat.raw < 0.05) {
        q.x = null;
        return;
      }
      raw *= coat.raw;
      const root = body.wound(this.own[q.m], coat.a, q.m ? -q.s : q.s, 0.62),
        a = coat.a + q.a,
        L = R * q.len.step(dt);
      q.len.to = Math.min(q.to, room * 0.6) * raw;
      const to = [root[0] + Math.cos(a) * L, root[1] + Math.sin(a) * L + q.sag * L];
      q.x ??= [...to];
      for (const j of [0, 1]) {
        q.v[j] += ((to[j] - q.x[j]) * q.k - q.v[j] * 0.5 * Math.sqrt(q.k)) * dt;
        q.x[j] += q.v[j] * dt;
      }
      const lag = Math.hypot(q.x[0] - root[0], q.x[1] - root[1]) / (L * SLIP + R * 0.05);
      if (lag > 1) q.x = q.x.map((v, j) => root[j] + (v - root[j]) / lag);
      const c = [root[0] + Math.cos(a) * L * 0.6, root[1] + Math.sin(a) * L * 0.6];
      body.flesh(
        span(5, f => [
          ...bend(root, c, q.x, f),
          R * q.w * out * ease(coat.raw * 1.6) * (0.085 * (1 - f) ** 0.8 + 0.026),
          R * 0.08,
          ease((f - 0.1) / 0.3) * raw,
          this.frames[q.m],
        ]),
      );
    }
    /** It has been carried along. */
    shift(d) {
      for (const q of this.shreds) if (q.x) q.x = q.x.map((v, k) => v + d[k]);
      for (const nap of this.naps) nap.shift(d);
    }
  }
  /** The raw side of a part that has come loose from several others at once: one piece of a pie, torn all along its inside, from one neighbour to the other. of: the wounds towards them. a: the way it looks. */
  class Core {
    constructor(body, i, a, of) {
      Object.assign(this, { body, i, a, of, jags: ragged().map(j => j * 0.7 + 0.6), raw: 1, shown: 1, nap: new Nap(NAP) });
    }
    draw(dt) {
      const { body } = this,
        own = body.lobes.filter(l => l.piece === this.i),
        [p, q] = this.of.map(w => Math.max(0, ...w.gaps)),
        raw = Math.min(...this.of.map(w => w.raw)) * this.raw;
      if (!own.length) return;
      const a = this.a + body.turnOf(own[0]),
        at = body.middle(this.i, l => l.x),
        away = Math.abs(near(Math.atan2(body.e.y - at[1], body.e.x - at[0]) - a)) > ASKEW,
        home = body.shut || body.reel;
      if (home && away) this.gone = true;
      else if (!home) this.gone = false;
      this.raw += (+!this.gone - this.raw) * (1 - Math.exp(-dt * FADE));
      this.shown += (homing(body, true) - this.shown) * (1 - Math.exp(-dt * CLOSE));
      if (Math.max(p, q) < KNIT) return;
      meat(body, own, a, {
        frame: body.frameOf(own[0]),
        jags: this.jags,
        raw,
        deep: SHALLOW,
        out: f => ease(mix(p, q, f) / OPEN) * ease(this.raw * 1.6) * this.shown,
      });
      if (this.raw > 0.05)
        this.nap.draw(dt, body, own, a, {
          frame: body.frameOf(own[0]),
          raw,
          mirror: 1,
          out: s => ease(mix(p, q, (s + 1) / 2) / OPEN) * ease(this.raw * 1.6) * this.shown,
          room: s => mix(p, q, (s + 1) / 2),
          to: [body.e.x, body.e.y],
        });
      body.raw = 0;
      body.frame = body.whole;
    }
  }
  return { Wound, Core };
})();
