/* Long lean strands, the way a symbiote uses them. The skin swells, a neck is drawn out of it like pitch, the end feels its way to whatever it is after and lies down along it like pitch;
   as it goes taut it thins. They are the same matter as the body and are painted with it, so where they touch they melt.
   A strand always grows from the edge that faces what it wants. When the body turns the root slides along the edge and never ends up inside.
   Its line is one bent rod: it leaves the skin straight, two weights on springs bend it, and it cannot fold up at the root however the body is thrown about. */
window.LilitTendrils = (() => {
  const { TAU, clamp, mix, any, sign, pick, ease, hump, span, joints, Spring } = window.LilitKit;
  const KNOTS = 13,
    MANY = 14,
    TIP = 0.036,
    STEP = 1 / 60,
    PEEL = 0.32,
    SKIN = 0.22,
    SWAY = 0.2,
    WRITHE = 0.035,
    RISE = 0.14,
    SEAT = 0.8,
    TOO_DEEP = 0.55,
    GULP = 0.15; // points its line is drawn through; strands at once; how blunt its end is while it is in a good mood, in R; the longest step of the motion; seconds the end takes to come unstuck; tells the ink that a strand keeps its skin, however thin; how far the weights may swing out, against its length; how wide the waves are that run along it, in R; how far past an edge it has its root when it reaches over that edge from behind, in R; how deep inside a lobe the root stays, against its size; how far below an edge it can still reach up to it, in R; seconds a word takes to go through it
  const CLOSE = 1.45,
    LEASH = 2.1,
    CLOSED = 0.28,
    LOST = 7; // how far from the skin it still goes for the pointer, how long it stretches before it lets go, how short it can get (all in R); a pointer quicker than this many R a second tears itself free
  const near = a => Math.atan2(Math.sin(a), Math.cos(a)),
    unit = ([x, y]) => {
      const h = Math.hypot(x, y) || 1;
      return [x / h, y / h];
    };
  /** A weight on a spring. It hangs on a place that moves, and swings after it. */
  class Weight {
    constructor(k, z) {
      Object.assign(this, { k, z, off: [0, 0], v: [0, 0], was: null, run: [0, 0] });
    }
    step(dt, place, most) {
      const run = this.was ? place.map((c, j) => (c - this.was[j]) / dt) : [0, 0];
      this.was = [...place];
      for (const j of [0, 1]) {
        this.v[j] += (-this.off[j] * this.k - this.v[j] * 2 * this.z * Math.sqrt(this.k)) * dt - (run[j] - this.run[j]) * 0.5;
        this.off[j] += this.v[j] * dt;
      }
      this.run = run;
      const far = Math.hypot(...this.off),
        over = far > most ? most / far : 1;
      if (over < 1) {
        this.off = this.off.map(c => c * over);
        this.v = this.v.map(c => c * 0.8);
      }
      return this.off;
    }
  }

  class Strand {
    /** l: a lobe of the piece it belongs to. goal: () => { p, n, round, over } or null once it is gone. over: the edge it reaches over from behind. p: where to hold on, n: the way out of that surface, round: a pointer to be wound about. Without a goal it only tastes the air in the direction `way`. */
    constructor(
      body,
      l,
      {
        goal,
        way = 0,
        aside = 0,
        len = any(0.7, 1.5),
        w = any(0.06, 0.09),
        life = any(2.5, 5),
        late = 0,
        pull = 0,
        speed = any(3, 5.5),
        big = false,
      },
    ) {
      Object.assign(this, {
        body,
        l,
        goal,
        way,
        aside,
        w,
        pull,
        speed,
        life,
        born: body.t + late,
        long: len,
        len: 0.02,
        mode: goal ? 'shoot' : 'feel',
        seed: any(0, 40),
        turn: sign(),
        bow: any(0.1, 0.38) * sign(),
        wind: 0,
        meat: any(0.55, 1),
        swell: new Spring(any(22, 40), any(0.5, 0.7)),
        spread: new Spring(any(26, 48), any(0.42, 0.6)),
        big,
        lies: any(0.12, 0.26) * sign(),
        curl: [any(1.4, 3.4), any(0.35, 0.95), any(0, TAU)],
        x: null,
        shown: 1,
        gulps: [],
        weights: [new Weight(any(60, 110), any(0.4, 0.6)), new Weight(any(35, 70), any(0.32, 0.5))],
      });
    }
    get done() {
      return this.mode === 'home' && this.len < 0.07 && this.swell.x < 0.05;
    }
    get tip() {
      return this.x?.[KNOTS];
    }
    /** Something goes through it from the body to its end. */
    swallow(big) {
      const { t } = this.body;
      this.gulps = [...this.gulps.filter(q => t - q.at < GULP * 1.5), { at: t, big: big ? 1.7 : 0.8 }];
    }
    home() {
      if (this.mode === 'home') return;
      this.mode = 'home';
      this.left = this.body.t;
      this.back = any(2.2, 3.8);
    }
    /** It is thrown aside as the hand tears free. */
    whip(v) {
      this.weights.forEach((q, i) => {
        q.v = q.v.map((c, j) => c + v[j] * (0.35 + 0.4 * i));
      });
      this.home();
      this.left -= PEEL;
    }

    /** The place on the edge it grows from: the one that faces what it is after. */
    base(dt, p) {
      const { body } = this,
        { R } = body.e,
        own = body.kin(this.l),
        h = [0, 1].map(k => own.reduce((s, l) => s + l.x[k], 0) / own.length),
        a = p ? Math.atan2(p[1] - h[1], p[0] - h[0]) + this.aside : this.way,
        c = Math.cos(a),
        s = Math.sin(a);
      let sum = 0;
      const at = [0, 0];
      for (const l of own)
        for (const j of [0, 3]) {
          const w = Math.exp((((l.x[j] - h[0]) * c + (l.x[j + 1] - h[1]) * s + l.x[j + 2]) / R) * 12);
          sum += w;
          at[0] += (l.x[j] - h[0] + c * l.x[j + 2] * 0.5) * w;
          at[1] += (l.x[j + 1] - h[1] + s * l.x[j + 2] * 0.5) * w;
        }
      const { x } = this.l,
        lobe = [0, 1].map(k => (x[k] + x[k + 3]) / 2),
        want = at.map((v, k) => h[k] + v / sum - lobe[k]),
        soft = this.rel ? 1 - Math.exp(-dt * 9) : 1;
      this.rel = (this.rel ?? want).map((v, k) => v + (want[k] - v) * soft);
      this.A = lobe.map((c, k) => c + this.rel[k]);
      if (this.over) {
        const { p, n } = this.over,
          up = R * RISE - (this.A[0] - p[0]) * n[0] - (this.A[1] - p[1]) * n[1];
        if (up > R * TOO_DEEP) this.home();
        if (up > 0) this.A = this.A.map((c, k) => c + n[k] * Math.min(up, R * TOO_DEEP));
      } else this.A = this.seat(own, this.A);
      this.out = (this.out ?? a) + near(a - (this.out ?? a)) * soft; // measured from its own lobe: the middle of a piece jumps when the body comes apart, a lobe never does
    }
    /** Never beside the body: while that comes apart or runs together, the root is drawn into the nearest lobe of its own. */
    seat(own, p) {
      let [q, j] = [own[0], 0],
        best = 1e9;
      for (const l of own)
        for (const i of [0, 3]) {
          const d = Math.hypot(p[0] - l.x[i], p[1] - l.x[i + 1]) - l.x[i + 2];
          if (d < best) [q, j, best] = [l, i, d];
        }
      const r = q.x[j + 2],
        d = best + r;
      return d <= r * SEAT ? p : [0, 1].map(k => q.x[j + k] + ((p[k] - q.x[j + k]) * r * SEAT) / d);
    }
    step(dt) {
      const { body } = this,
        { t } = body;
      if (t < this.born) return;
      const goal = this.mode === 'home' ? null : (this.goal?.() ?? null);
      if (goal) this.last = goal.p;
      if (goal?.over) this.over = goal.over;
      this.base(dt, this.goal && this.last);
      if (this.mode === 'home' && this.len < 0.3) this.swell.to = 0;
      else this.swell.to = 1;
      this.swell.step(dt);
      if ((this.goal && !goal) || t > this.born + this.life) this.home();
      if (!this.x) {
        if (this.swell.x < 0.45 || this.mode === 'home') return;
        this.x = span(KNOTS, () => [...this.A]);
        this.since = t;
      } // first the skin swells, then it comes out
      for (let left = dt; left > 1e-5; left -= STEP) this.move(Math.min(left, STEP), goal);
      this.spread.to = this.mode === 'hold' ? 1 : 0;
      this.spread.step(dt);
    }
    move(dt, goal) {
      const {
          body,
          A,
          weights: [low, high],
        } = this,
        { t } = body,
        { R } = body.e,
        age = t - this.since,
        o = [Math.cos(this.out), Math.sin(this.out)];
      if (goal) this.held = goal;
      else if (this.spread.x < 0.02 && this.wind < 0.02) this.held = null;
      let bend = 0;
      if (goal) {
        const gap = [goal.p[0] - A[0], goal.p[1] - A[1]],
          d = Math.hypot(...gap) || 1,
          k = unit(gap);
        if (d > R * LEASH * (goal.long ?? 1)) {
          this.whip([-k[0] * R * 5, -k[1] * R * 5]);
          body.kick(0.05, A);
        } else if (this.mode === 'shoot') {
          const q = clamp(age / (0.24 + d / R / this.speed)),
            u = 1 - (1 - q) ** 2.3;
          bend = Math.sin(Math.PI * u) * this.bow;
          this.end = [A[0] + gap[0] * u - k[1] * bend * d * 0.6, A[1] + gap[1] * u + k[0] * bend * d * 0.6];
          if (q >= 1) {
            this.mode = 'hold';
            body.kick(0.03, A);
          }
        } else if (k[0] * o[0] + k[1] * o[1] < 0.15 || d < R * CLOSED)
          this.home(); // the body has come over the place it held
        else {
          this.end = this.end.map((v, j) => v + (goal.p[j] - v) * (1 - Math.exp(-dt * 26)));
          if (goal.round) this.wind = Math.min(this.wind + dt * 1.3, 1);
        }
      } else if (this.mode === 'feel') this.len += (this.long - this.len) * (1 - Math.exp(-dt * 1.7));
      const free = this.mode === 'home' ? ease((t - this.left) / PEEL) : 0;
      if (free) {
        this.wind = Math.max(this.wind - dt * 3, 0);
        const pull = Math.exp(-dt * this.back * free);
        if (this.end) this.shown *= pull;
        else this.len *= pull;
      } // it comes unstuck slowly, then the rest is drawn in after it
      if (this.end) {
        if (free) {
          const d = Math.hypot(this.end[0] - A[0], this.end[1] - A[1]),
            a = this.out + this.turn * 0.7;
          [Math.cos(a), Math.sin(a)].forEach((c, j) => {
            this.end[j] += (A[j] + c * d * 0.8 - this.end[j]) * (1 - Math.exp(-dt * 4 * free));
          });
        }
        const gap = [this.end[0] - A[0], this.end[1] - A[1]],
          d = Math.hypot(...gap) || 1,
          k = unit(gap),
          m = [-k[1], k[0]],
          start = unit([k[0] + o[0], k[1] + o[1]]),
          n = goal?.n,
          into = n ? unit([n[0] * 0.6 - k[0], n[1] * 0.6 - k[1]]) : [-k[0], -k[1]],
          lax = this.pull ? 0.02 : 0.1 + 0.17 * (0.5 + 0.5 * Math.sin(t * 0.7 + this.seed)),
          arc = this.mode === 'shoot' ? bend : lax * Math.sign(this.bow),
          sway = this.pull ? 0.02 : 0.09;
        const at = [
            [0, 1].map(j => A[j] + start[j] * d * 0.36 + m[j] * d * (arc + sway * Math.sin(t * 1.1 + this.seed))),
            [0, 1].map(j => this.end[j] + into[j] * d * 0.32 + m[j] * d * (arc * 0.8 + sway * Math.sin(t * 0.83 + this.seed * 2))),
          ],
          [B, C] = [low, high].map((q, i) => q.step(dt, at[i], d * SWAY).map((c, j) => at[i][j] + c));
        this.x = span(KNOTS, f => {
          const u = f * this.shown,
            v = 1 - u;
          return [0, 1].map(j => A[j] * v ** 3 + 3 * B[j] * v * v * u + 3 * C[j] * v * u * u + this.end[j] * u ** 3);
        });
      } else {
        const [curl, beat, at] = this.curl,
          roll = curl * (0.45 + 0.55 * Math.sin(t * beat + at)) * this.turn * ease(this.len / 0.85),
          seg = (this.len * R) / KNOTS,
          q = [...A],
          most = this.len * R * SWAY,
          hook = [A[0] + o[0] * most, A[1] + o[1] * most],
          [B, C] = [low, high].map(w => w.step(dt, hook, most)); // it rolls up and unrolls like a rod with something on the hook
        this.x = span(KNOTS, f => {
          if (f) {
            const a = this.out + roll * f ** 1.7 + 0.6 * Math.sin(f * 4.6 - t * 1.4 + this.seed) * f * ease(this.len / 0.6);
            q[0] += Math.cos(a) * seg;
            q[1] += Math.sin(a) * seg;
          }
          return [0, 1].map(j => q[j] + B[j] * 2 * f * (1 - f) + C[j] * f * f);
        });
      }
      const { x } = this;
      let long = 0;
      this.miles = x.map((p, k) => (long += k ? Math.hypot(p[0] - x[k - 1][0], p[1] - x[k - 1][1]) : 0));
      if (this.end) this.len = long / R;
      const wide = R * WRITHE * (this.pull ? 0.3 : 1) * Math.min(this.len, 1);
      this.x = x.map((p, k) => {
        const f = k / KNOTS,
          [a, b] = [x[Math.max(k - 1, 0)], x[Math.min(k + 1, KNOTS)]],
          v = unit([b[0] - a[0], b[1] - a[1]]),
          w = wide * Math.sin(TAU * (f * 1.2 - t * 0.42) + this.seed) * Math.sin(Math.PI * f) * f ** 0.5;
        return [p[0] - v[1] * w, p[1] + v[0] * w];
      });
    }
    /** The place on its line at so much of its length. */
    along(f) {
      const { x, miles } = this,
        s = f * miles[KNOTS];
      let i = 0;
      while (i < KNOTS - 1 && miles[i + 1] < s) i++;
      const t = clamp((s - miles[i]) / Math.max(miles[i + 1] - miles[i], 1e-6)),
        q = [x[Math.max(i - 1, 0)], x[i], x[i + 1], x[Math.min(i + 2, KNOTS)]];
      return [0, 1].map(
        k =>
          0.5 *
          (2 * q[1][k] +
            (q[2][k] - q[0][k]) * t +
            (2 * q[0][k] - 5 * q[1][k] + 4 * q[2][k] - q[3][k]) * t * t +
            (3 * q[1][k] - q[0][k] - 3 * q[2][k] + q[3][k]) * t ** 3),
      );
    }

    draw() {
      if (!this.A) return;
      const { body, seed, A, out, tip } = this,
        { t } = body,
        { R, px, fierce = 0 } = body.e,
        frame = body.frameOf(this.l),
        held = this.held,
        g = clamp(this.swell.x, 0, 1.25),
        L = this.x ? this.len : 0;
      if (g < 0.04) return;
      const blunt = mix(R * mix(0.062, TIP, ease(L / 1.1)), px * 1.1, fierce),
        web = mix(0.14, 0.2, Math.max(ease((L - 0.5) / 0.7), fierce)),
        long = L + 0.09 * g * (1 - ease(L / 0.4)),
        thin = 1 / Math.sqrt(1 + (this.big ? 0.2 : 0.55) * Math.max(L - 0.5, 0)),
        loose = held && !held.round ? clamp(this.spread.x) * ease((L - 0.15) / 0.3) : 0,
        tense = this.goal ? this.meat * ease((L - 0.35) / 0.6) : 0,
        flow = f =>
          0.16 * hump(((((f - t * 0.32 - seed) % 1) + 1) % 1) - 0.5, 0.13) +
          this.gulps.reduce((sum, q) => sum + q.big * hump(f - (t - q.at) / GULP, 0.13), 0); // something is pumped along it
      const taper = f => mix(1 - 0.96 * f ** 2.6, 1 - 0.35 * f ** 3, loose),
        lean = (f, w = 1) =>
          R *
          w *
          this.w *
          thin *
          ease(L / 0.35) *
          (this.goal ? 0.7 + 0.62 * (1 - f) ** 1.5 - 0.2 * tense * hump(f - 0.55, 0.25) : 1.25 - 1.02 * f ** 1.2) *
          (1 + flow(f)),
        wide = s => Math.max(R * web * g * Math.exp(-s / 0.22) + lean(s / long) * taper(s / long), blunt),
        dark = mix(0.25, 0.6, fierce) * ease((L - 0.5) / 0.6),
        skin = s => -SKIN - dark * ease((s / long - 0.74) / 0.24);
      const back = L > 0.02 ? this.along(0.8) : A,
        h = L > 0.02 ? Math.hypot(tip[0] - back[0], tip[1] - back[1]) || 1 : 1,
        v = L > 0.02 ? [(tip[0] - back[0]) / h, (tip[1] - back[1]) / h] : [Math.cos(out), Math.sin(out)],
        stem = ease(L / 0.16),
        place = s => {
          const p = L > 0.02 ? this.along(Math.min(s / L, 1)) : A,
            over = Math.max(s - L, 0) * R;
          return [0, 1].map(k => mix(A[k] + (k ? Math.sin(out) : Math.cos(out)) * s * R, p[k] + v[k] * over, stem));
        };
      const shaft = joints(long).map(s => [...place(s), wide(s), R * 0.06 * (1 - s / long), skin(s), frame]);
      if (loose > 0.02) {
        const n = held.n,
          k = n ? [-n[1] * Math.sign(this.lies), n[0] * Math.sign(this.lies)] : v,
          far = R * Math.abs(this.lies) * loose,
          w = lean(1, 0.65),
          turn = n ? [v[0] * 0.5 - n[0] * 0.5, v[1] * 0.5 - n[1] * 0.5] : [-v[1] * this.lies * 1.4, v[0] * this.lies * 1.4];
        for (const f of [0.25, 0.5, 0.75, 1])
          shaft.push([
            ...[0, 1].map(
              j => tip[j] + (n ? turn[j] * far * 0.42 * Math.sin(f * 2.4) + k[j] * far * f * f : k[j] * far * f + turn[j] * far * f * f),
            ),
            Math.max(w * (1 - f ** 1.6 * 0.8), blunt * 0.8),
            0,
            -SKIN - dark,
            frame,
          ]);
      } // where it has landed it runs on, thinner and thinner, along whatever is there
      body.chain(shaft);
      body.raw = 0;
      if (held?.round && this.wind > 0.02) {
        const { c, edge } = held.round,
          a0 = Math.atan2(tip[1] - c[1], tip[0] - c[0]),
          full = 1.5 + 1.1 * (seed % 1),
          w0 = lean(1, 0.7);
        body.flesh(
          span(9, f => {
            const a = a0 + this.turn * full * ease(this.wind) * f,
              w = Math.max(w0 * (1 - 0.65 * f), blunt * 0.7),
              d = edge(a) + w * 0.7 + R * 0.012 * f;
            return f ? [c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d, w, 0, 0, frame] : [...tip, w, 0, 0, frame];
          }),
        );
      } // the end creeps on round the pointer
      body.raw = 0;
    }
  }

  class Tendrils {
    constructor(body) {
      Object.assign(this, { body, all: [], at: 0, idle: any(1, 4), fresh: 0 });
    }
    get room() {
      return MANY - this.all.length;
    }
    count(kind) {
      return this.all.filter(q => q.kind === kind && q.mode !== 'home').length;
    }
    add(kind, l, how) {
      if (this.room <= 0) return null;
      const q = new Strand(this.body, l, how);
      q.kind = kind;
      this.all.push(q);
      return q;
    }
    /** Every strand of a kind, or all of them, goes home. */
    call(kind) {
      for (const q of this.all) if (!kind || q.kind === kind) q.home();
    }
    /** Throws a few strands at a place: at a window, a wall, another piece. They leave the edge side by side. */
    reach(kind, p, goal, n = 1, how = {}, own = () => true) {
      const { lobes } = this.body,
        far = l => Math.hypot(p[0] - l.x[0], p[1] - l.x[1]) - l.x[2],
        l = lobes.filter(own).reduce((a, b) => (far(b) < far(a) ? b : a)),
        got = [];
      for (let i = 0; i < n; i++)
        got.push(
          this.add(kind, l, {
            goal: goal && (() => goal(i)),
            way: Math.atan2(p[1] - l.x[1], p[0] - l.x[0]) + any(-0.5, 0.5),
            aside: n > 1 ? (i / (n - 1) - 0.5) * any(0.7, 1.1) : any(-0.3, 0.3),
            late: i * any(0.06, 0.18),
            ...how,
          }),
        );
      return got.filter(Boolean);
    }

    step(dt) {
      const { body } = this,
        { t } = body,
        { ptr } = body.e;
      if (body.e.auto) {
        this.hunt(ptr, t);
        this.idly(t);
      }
      if (body.speed > LOST && ptr)
        for (const q of this.all)
          if (q.kind === 'ptr' && q.mode !== 'home') {
            const v = [Math.cos(body.way), Math.sin(body.way)].map(c => c * body.e.R * 6);
            q.whip(v);
            body.kick(0.06, q.A ?? [body.e.x, body.e.y]);
          }
      this.all = this.all.filter(q => !q.done);
      for (const q of this.all) {
        q.step(dt);
        body.free = q.over ? 1 : (q.l.code ?? 1);
        q.draw();
      }
      body.free = body.cover ?? 1;
    }
    /** What it holds of the pointer: a place on its rim. The rim is hard, so a strand lies round it and never under it. */
    rim(a) {
      const { body } = this,
        { ptr } = body.e;
      if (!ptr || !body.grip.size) return null;
      const c = body.grip.finger ? [...ptr] : window.LilitInk.MIDDLE.map((m, k) => ptr[k] + m * body.grip.size),
        edge = b => body.grip.edge(b),
        d = edge(a) + body.e.R * 0.012;
      return { p: [c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d], round: { c, edge }, long: 0.95 };
    }
    hunt(ptr, t) {
      const { body } = this;
      if (!ptr || body.gap > CLOSE || body.gap < -0.1 || body.speed > LOST * 0.6 || t < this.at) return;
      const held = this.count('ptr'),
        most = body.e.calm ? 1 : body.gap < 0.3 ? 2 : 4;
      if (held >= most) {
        this.at = t + 0.3;
        return;
      }
      this.at = t + (this.burst > 0 ? any(0.1, 0.28) : any(0.8, 2.4));
      this.burst = this.burst > 0 ? this.burst - 1 : pick([0, 1, 2, 2]); // they come in handfuls
      const l = body.lobeAt(ptr),
        aside = any(0.05, 0.7) * sign(),
        hook = Math.atan2(l.x[1] - ptr[1], l.x[0] - ptr[0]) - aside * 1.4;
      this.add('ptr', l, { goal: () => this.rim(hook), aside, life: any(2.2, 5.5), w: any(0.055, 0.085), speed: any(3.5, 6) });
    }
    /** Something has caught its interest. One heavy paw goes out, stops short, thinks better of it, then touches the thing in its own way. at: () => { p, n } or null. */
    touch(at, way = pick(['pat', 'stroke', 'poke', 'press'])) {
      const { body } = this,
        first = at();
      if (!first || this.count('paw')) return null;
      const born = body.t,
        late = any(0.9, 1.7),
        side = sign(),
        beat = any(0.55, 0.85),
        l = body.lobeAt(first.p),
        shy = () => {
          const { R } = body.e,
            a = body.t - born - late,
            back = a < 0 ? 0.34 + 0.05 * Math.sin(body.t * 5) : 0.34 * (1 - ease(a / 0.35)),
            tap = a < 0.5 ? 0 : ((a - 0.5) % beat) / beat;
          return {
            a,
            R,
            back:
              back +
              (way === 'pat' && a < beat * 4
                ? 0.24 * Math.sin(Math.PI * tap) ** 2
                : way === 'poke' && a < beat * 3
                  ? 0.34 * ease(tap / 0.75) * (1 - ease((tap - 0.75) / 0.2))
                  : 0),
            slide: way === 'stroke' && a > 0.5 ? 0.26 * Math.sin((a - 0.5) * 2.1) * side : 0,
          };
        };
      return this.reach(
        'paw',
        first.p,
        () => {
          const g = at();
          if (!g) return null;
          const { a, R, back, slide } = shy(),
            h = [body.e.x, body.e.y],
            d = Math.hypot(g.p[0] - h[0], g.p[1] - h[1]) || 1,
            k = [(g.p[0] - h[0]) / d, (g.p[1] - h[1]) / d],
            s = g.n ? [-g.n[1], g.n[0]] : [-k[1], k[0]];
          return { p: [0, 1].map(j => g.p[j] - k[j] * back * R + s[j] * slide * R), n: a > 0.3 ? g.n : undefined, long: 1.6 };
        },
        1,
        { life: late + any(2.2, 4), w: any(0.165, 0.205), speed: any(1.7, 2.6), big: true, aside: any(0.15, 0.45) * side },
        q => q.piece === l.piece,
      )[0];
    }
    /** With nothing to do a few of them come out, taste the air and go back. */
    idly(t) {
      const { body } = this,
        { x, y, R } = body.e;
      if (t < this.idle || body.grip.mode === 'hold') return;
      this.idle = t + any(4, 11) * (body.e.calm ? 2.5 : 1);
      const a = any(0, TAU),
        n = pick([1, 1, 2, 3]),
        l = pick(body.lobes);
      for (let i = 0; i < n; i++)
        this.add('feel', l, {
          way: a + (i - (n - 1) / 2) * any(0.35, 0.8),
          late: i * any(0.15, 0.5),
          len: any(0.45, 1.3),
          life: any(3, 7),
        });
    }
    follow(d) {
      for (const q of this.all)
        if (q.x) {
          for (const p of q.x) {
            p[0] += d[0];
            p[1] += d[1];
          }
          if (q.end) q.end = q.end.map((c, j) => c + d[j]);
          for (const w of q.weights) w.was &&= w.was.map((c, j) => c + d[j]);
        }
    }
  }
  return { Tendrils, near };
})();
