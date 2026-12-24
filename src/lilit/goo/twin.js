/* What is left in it when the pointer is pulled out: the hole goes back into the body with the flesh it was made in, meat fills it, and the plug climbs out.
   It has the shape of your pointer and hangs on a sinew. It copies your hand a little late, pokes the one it grew from, and after the third poke it is swallowed. */
window.LilitTwin = (() => {
  const { clamp, mix, any, ease, span, bend, Spring } = window.LilitKit,
    { MIDDLE } = window.LilitInk,
    { Strip } = window.LilitGrasp;
  const LATE = 0.26,
    POKES = 3,
    LEASH = 0.8,
    RISE = 0.3,
    SHY = 0.52,
    SCAR = 0.7,
    GROWN = 3.5,
    LEFT = 0.03; // seconds it lags behind the hand; how often it may poke; how far it gets from the hole, how high it stands over it and how close it comes to the real one, in R; how long the meat takes to turn back into skin; its size against the pointer; with less than this of it left it is gone

  class Twin {
    constructor(body, grip) {
      const { size, finger, U, x, y, v, way } = grip;
      Object.assign(this, {
        body,
        size,
        finger,
        way,
        x: [x, y],
        v: v.map(q => q * 0.35),
        tip: U * grip.grip.pad,
        root: grip.sunk,
        born: body.t,
        taut: clamp((grip.L / grip.most - 0.62) * 2.4),
        stay: any(0.55, 0.9),
        wide: new Spring(60, 0.3, 1.16),
        state: 'hole',
        open: 1,
        pokes: 0,
        tilt: new Spring(70, 0.28),
        big: new Spring(38, 0.42, 0),
        trail: [],
        next: 0,
        lean: grip.pull,
      });
      this.wide.to = finger ? 1.1 : 1.5;
      this.wide.v = 6;
    }
    get done() {
      return this.state === 'gone';
    }
    get cast() {
      const s = this.size * this.wide.x,
        [x, y] = this.pit ?? this.x;
      return [x - MIDDLE[0] * s, y - MIDDLE[1] * s, s * (this.finger ? -1 : 1), this.open];
    }
    turn(state) {
      this.state = state;
      this.since = this.body.t;
    }
    step(dt) {
      const { body } = this,
        { R, ptr } = body.e,
        { t } = body,
        home = body.at(this.root), // the very place where it was pressed in
        age = t - this.born;
      this.wide.step(dt);
      this.trail = [...this.trail.filter(q => t - q.t < LATE + 0.1), { t, p: ptr && [...ptr] }];
      if (!this.pit) this.fly(dt, home, 46, 0.55);
      else {
        this.from = this.from.map(v => v * Math.exp(-dt * 6));
        this.pit = this.from.map((f, k) => home[k] + f);
      }
      const end = this.pit ?? this.x,
        far = Math.hypot(end[0] - home[0], end[1] - home[1]) / R;
      if (far > 0.06)
        body.tongue(home, end, 1, {
          tip: this.tip * (1 - 0.5 * ease(age / 1.2)),
          lean: this.lean,
          back: this.way + Math.PI,
          taut: this.taut * (1 - ease(age / 0.4)),
          fat: Math.max(ease((far - 0.06) / 0.3), 1 - age / 0.4),
        });
      if (!this.pit) {
        if (age > this.stay && (far < 0.1 || age > this.stay + 0.7)) {
          this.pit = [...this.x];
          this.from = [0, 1].map(k => this.x[k] - home[k]);
          this.turn('bud');
          this.big.to = GROWN;
        }
        return;
      }
      this.shut ??= t;
      this.open = t - this.shut < 0.5 ? 1 - (t - this.shut) / 0.5 : -clamp((t - this.shut - 0.5) / SCAR);
      this.big.step(dt);
      this.act(dt, home);
      this.draw(dt, home);
    }
    /** Thrown about with weight; the point it is heading for only pulls. */
    fly(dt, to, k, z) {
      for (const j of [0, 1]) {
        this.v[j] += ((to[j] - this.x[j]) * k - this.v[j] * 2 * z * Math.sqrt(k)) * dt;
        this.x[j] += this.v[j] * dt;
      }
    }
    act(dt, home) {
      const { body } = this,
        { R, ptr, press } = body.e,
        { t } = body,
        old = t - this.since,
        out = [Math.cos(this.way), Math.sin(this.way)],
        seen = this.trail.find(q => t - q.t <= LATE)?.p,
        stand = [0, 1].map(k => home[k] + out[k] * R * RISE); // it stands over its own hole
      if (this.state === 'bud') {
        const up = ease((old - 0.35) / 0.5);
        this.fly(
          dt,
          [0, 1].map(k => mix(this.pit[k], stand[k], up)),
          60,
          0.5,
        );
        if (old > 1) {
          this.turn('copy');
          this.met = seen;
          this.next = t + any(1.1, 1.9);
          this.spot = [0, 0];
        }
      }
      if (this.state === 'copy') {
        if (seen && this.met) this.spot = [0, 1].map(k => (seen[k] - this.met[k]) * 0.8);
        else if (seen) this.met = seen;
        else if (t > (this.jerk ?? 0)) {
          this.jerk = t + any(0.3, 0.9);
          this.spot = [any(-0.6, 0.6) * R, any(-0.6, 0.6) * R];
        } // nobody to copy: it moves the way a bored hand does
        let to = [0, 1].map(k => stand[k] + this.spot[k]);
        const d = Math.hypot(to[0] - home[0], to[1] - home[1]) || 1,
          most = R * LEASH;
        if (d > most) to = to.map((v, k) => home[k] + ((v - home[k]) / d) * most);
        if (ptr) {
          const a = [to[0] - ptr[0], to[1] - ptr[1]],
            g = Math.hypot(...a) || 1;
          if (g < R * SHY) to = ptr.map((v, k) => v + (a[k] / g) * R * SHY);
        } // it never gets in the way of the real one
        this.fly(dt, to, 90, 0.62);
        if ((press && !this.was) || t > this.next) this.turn('aim');
      }
      if (this.state === 'aim') {
        const from = (this.spike ??= [...this.x]),
          c = (this.mark ??= [0, 1].map(k => home[k] + (from[k] - home[k]) * -0.5));
        this.fly(
          dt,
          [0, 1].map(k => mix(from[k], c[k], old < 0.24 ? -0.3 : 1.1)),
          old < 0.24 ? 70 : 170,
          0.7,
        );
        if (old > 0.24 && (Math.hypot(this.x[0] - c[0], this.x[1] - c[1]) < R * 0.14 || old > 0.8)) this.poke(t);
      } // draws back, then strikes
      if (this.state === 'gulp') {
        this.fly(dt, home, 60 + 260 * old, 0.6);
        if (!this.big.to && this.big.x < LEFT) this.turn('gone');
        else if (this.big.to && (Math.hypot(this.x[0] - home[0], this.x[1] - home[1]) < R * 0.12 || old > 0.9)) {
          Object.assign(this.big, { to: 0, k: 90, z: 1 });
          body.kick(0.7, this.x);
        } // it goes in where it came out, and there is less and less of it
      }
      this.was = press;
      this.tilt.to = clamp(((this.v[0] * 0.6 - this.v[1] * 0.1) / R) * 0.35, -0.7, 0.7) + 0.06 * Math.sin(t * 5);
      this.tilt.step(dt);
    }
    poke(t) {
      const { body } = this,
        { R } = body.e;
      this.spike = this.mark = null;
      body.dentAt = [...this.x];
      body.s.dent.v += 11;
      body.kick(0.32, this.x);
      const a = Math.atan2(this.x[1] - body.e.y, this.x[0] - body.e.x);
      this.v = [Math.cos(a) * R * 4, Math.sin(a) * R * 4];
      this.tilt.v += any(4, 8) * Math.sign(any(-1, 1));
      this.pokes++;
      if (this.pokes < POKES) {
        this.turn('copy');
        this.next = t + any(0.5, 1.7);
        return;
      }
      this.turn('gulp'); // enough of it
    }
    draw(dt, home) {
      const { body } = this,
        { R } = body.e,
        lot = body.over[body.TWIN],
        s = this.size * mix(this.wide.x, GROWN, clamp(this.big.x / GROWN)) * (this.finger ? 0.62 : 1),
        grown = clamp(this.big.x),
        a = this.tilt.x,
        c = Math.cos(a),
        k = Math.sin(a),
        put = (u, v) => {
          const p = [(u - MIDDLE[0]) * s, (v - MIDDLE[1]) * s];
          return [this.x[0] + p[0] * c - p[1] * k, this.x[1] + p[0] * k + p[1] * c];
        };
      const tip = put(0, 0),
        far = Math.hypot(this.x[0] - home[0], this.x[1] - home[1]) / R;
      if (far > 0.12) {
        const end = put(0.4, 0.92),
          want = span(8, f => bend(home, [(home[0] + end[0]) / 2, (home[1] + end[1]) / 2 + R * 0.16], end, f)),
          cord = (this.cord ??= new Strip(want));
        cord.x[0] = [...home];
        cord.x[8] = end;
        cord.v[8] = [...this.v];
        cord.step(dt, want, { pull: () => 46, loss: 0.55, most: 60 * R, carry: () => [0, 0] });
        const small = body.over[body.SMALL];
        small.rim = 1.2;
        small.frame = body.whole;
        const thread = span(16, f => [
          ...cord.at(f),
          grown * R * (0.055 * (1 - f) ** 4 + mix(0.022, 0.012, f) * (1 + 0.35 * Math.sin(f * 13 - body.t * 6))),
          0,
          ease((f - 0.2) / 0.25),
        ]);
        for (let k = 1; k < thread.length; k++) {
          small.free = ease((k / 16 - 0.02) / 0.18);
          small.flesh([thread[k - 1], thread[k]]);
        }
        small.raw = 0;
        small.free = 1;
      } // it is fed through the sinew: something keeps moving along it
      lot.shape = [...tip, s * (this.finger ? -1 : 1), a];
      lot.raw = 1;
      lot.free = 1;
      lot.frame = [c - 1, k, (body.e.x - this.x[0]) / R, (body.e.y - this.x[1]) / R];
      for (const [p, q, r, w] of [
        [[0.02, 0.04], [0.1, 0.62], 0.13, 0.3],
        [[0.02, 0.04], [0.42, 0.5], 0.13, 0.26],
        [[0.12, 0.45], [0.44, 1.02], 0.3, 0.17],
      ])
        lot.flesh(span(5, f => [...put(mix(p[0], q[0], f), mix(p[1], q[1], f)), s * mix(r, w, f) * ease(grown * 1.4 + 0.05), 0]));
      lot.raw = 0;
    }
  }
  return { Twin };
})();
