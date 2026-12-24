/* From one side of the glass to the other, where you can see it. A window is a skin stretched over whatever lies under it: to get below it has to break through, and to come out it has to push until the skin gives.
   While it is up in the air it is nearer to you: bigger, and its shadow falls farther off. Below it is smaller, and there is only the bulge. */
window.LilitDive = (() => {
  const { TAU, clamp, mix, any, pick, sign, ease, hump } = window.LilitKit,
    R = 430;
  const NEAR = 0.4,
    DEEP = 0.84,
    SINK = 0.13,
    WAVE = 3.9,
    LONG = 0.85,
    ROOM = 1.15; // how much bigger it looks at the top of a leap and how much smaller below, in all; seconds one lump takes to get through; how fast the ring runs out over the glass, in R a second, and how long it lasts; how far from the edges of a window it has to be to go through it, in R
  const rise = (t, a, b) => ease((t - a) / (b - a)),
    flat = (l, c) => Math.hypot((l.x[0] + l.x[3]) / 2 - c[0], (l.x[1] + l.x[4]) / 2 - c[1]) / R,
    turn = (l, c) => (Math.atan2(l.x[1] - c[1], l.x[0] - c[0]) / TAU + 1) % 1;

  /** at: when each lump goes through; lift: how high it is; push: how hard it presses the glass from below; tight: how close it holds together; go: how far it has got from where it started to where it goes through; wave: when a ring runs out and how strong. */
  const DOWN = {
    /** Crouches, leaps and goes in head first, the middle before the rest. */
    plunge: () => ({
      life: 1.25,
      at: (l, c) => 0.62 + 0.17 * flat(l, c),
      lift: t => rise(t, 0.16, 0.4) * (1 - rise(t, 0.42, 0.62)),
      tight: t => 1 - 0.2 * hump(t - 0.13, 0.09) + 0.1 * hump(t - 0.42, 0.1) - 0.16 * hump(t - 0.62, 0.07) + 0.26 * hump(t - 0.82, 0.1),
      go: t => rise(t, 0.15, 0.62),
      wave: [
        [0.63, 1],
        [0.95, 0.4],
      ],
    }),
    /** Lies down flat and soaks in from the rim. The last drop of it stands there for a moment. */
    seep: () => {
      const late = Array.from({ length: 24 }, () => any(0, 0.28));
      return {
        life: 1.9,
        at: (l, c) => 0.35 + 0.62 * clamp(1 - flat(l, c) / 0.85) + late[l.i] + (l.i === 0 ? 0.35 : 0),
        lift: t => 0.1 * hump(t - 0.15, 0.12),
        tight: t => 1 + 0.24 * rise(t, 0.1, 0.5) * (1 - rise(t, 1.2, 1.7)),
        go: t => rise(t, 0, 0.5),
        wave: [[1.62, 0.55]],
      };
    },
    /** Screws itself in, one side after the other. */
    drill: () => {
      const way = sign(),
        from = any(0, 1);
      return {
        life: 1.5,
        spin: way * 1.9,
        at: (l, c) => 0.3 + 0.75 * ((way * turn(l, c) + from + 2) % 1),
        lift: t => 0.32 * rise(t, 0.05, 0.25) * (1 - rise(t, 0.5, 1.1)),
        tight: t => 1 - 0.22 * rise(t, 0.15, 0.5) * (1 - rise(t, 1.05, 1.4)),
        go: t => rise(t, 0, 0.4),
        wave: [
          [0.45, 0.35],
          [0.8, 0.45],
          [1.12, 0.6],
        ],
      };
    },
  };
  const UP = {
    /** Pushes twice, the glass gives a little each time, and the third time it is out. */
    breach: () => ({
      life: 1.75,
      at: (l, c) => 0.92 + 0.13 * flat(l, c),
      lift: t => rise(t, 0.9, 1.1) * (1 - rise(t, 1.16, 1.42)),
      push: t => 0.55 * hump(t - 0.18, 0.1) + 0.85 * hump(t - 0.5, 0.11) + 1.25 * rise(t, 0.68, 0.92) * (1 - rise(t, 0.94, 1.0)),
      tight: t =>
        1 -
        0.14 * hump(t - 0.34, 0.08) -
        0.2 * hump(t - 0.7, 0.08) -
        0.1 * hump(t - 0.94, 0.05) +
        0.1 * hump(t - 1.12, 0.08) -
        0.18 * hump(t - 1.43, 0.06),
      go: t => rise(t, 0, 0.5),
      wave: [
        [0.2, 0.3],
        [0.52, 0.45],
        [0.95, 1],
        [1.43, 0.5],
      ],
    }),
    /** Comes through like sweat: a lump here, a lump there, until they are all out and run together. */
    sweat: () => {
      const late = Array.from({ length: 24 }, () => any(0.1, 1.15));
      return {
        life: 1.75,
        at: l => late[l.i],
        lift: t => 0.28 * hump(t - 1.36, 0.14),
        push: t => 0.45 * (1 - rise(t, 0.9, 1.3)) * (0.6 + 0.4 * Math.sin(t * 17)),
        tight: t => 1 + 0.16 * rise(t, 0, 0.4) * (1 - rise(t, 1.05, 1.3)) - 0.16 * hump(t - 1.3, 0.1),
        go: t => rise(t, 0, 0.6),
        wave: [[1.34, 0.4]],
      };
    },
    /** Bores its way up, and shakes itself when it is out. */
    drill: () => {
      const way = sign(),
        from = any(0, 1);
      return {
        life: 1.6,
        spin: way * 2.1,
        at: (l, c) => 0.35 + 0.7 * ((way * turn(l, c) + from + 2) % 1),
        lift: t => 0.55 * hump(t - 1.12, 0.16),
        push: t => 0.8 * hump(t - 0.3, 0.16),
        tight: t => 1 - 0.2 * rise(t, 0.1, 0.4) * (1 - rise(t, 1.0, 1.25)) + 0.06 * Math.sin(t * 44) * hump(t - 1.32, 0.09),
        go: t => rise(t, 0, 0.4),
        wave: [
          [0.35, 0.5],
          [0.7, 0.4],
          [1.05, 0.7],
        ],
      };
    },
  };

  class Dive {
    constructor(desk) {
      Object.assign(this, { desk, act: null, was: [], lift: 0, push: 0, dents: [], rings: [] });
    }
    /** Whether there is room for it to go through a window at a place. */
    fits([x0, y0, x1, y1], [x, y]) {
      const near = ROOM * R,
        [a, b, c, d] = this.desk.screen;
      return x > Math.max(x0, a) + near && x < Math.min(x1, c) - near && y > Math.max(y0, b) + near && y < Math.min(y1, d) - near;
    }
    /** Goes through every window that has to be crossed at once, from where it is to a place. under: what should lie over it when it is through. */
    begin(to, under, down, id) {
      const { desk } = this,
        list = down ? DOWN : UP,
        name = pick(Object.keys(list).filter(n => n !== this.was.at(-1)));
      this.was = [...this.was, name].slice(-2);
      this.act = { ...list[name](), name, down, under, id, from: [...desk.x], to, born: desk.t, waves: 0 };
      desk.body.s.twist.v += (this.act.spin ?? 0) * 3;
      return name;
    }
    /** What lies over a lump in the middle of it: nothing has changed for it until it is its turn. */
    due(l) {
      const { act, desk } = this;
      return desk.t - act.born >= (l.pass ?? 0) ? act.under : [...(l.low ?? [])];
    }
    /** True once it is through. */
    step(dt) {
      const { act, desk } = this,
        { body } = desk,
        t = desk.t - act.born,
        g = act.go(t),
        box = act.id !== undefined && desk.windows.find(w => w.id === act.id)?.box;
      if (act.id !== undefined && !box) return null;
      act.box ??= box;
      const move = (box && [box[0] - act.box[0], box[1] - act.box[1]]) || [0, 0];
      const at = [0, 1].map(k => mix(act.from[k], act.to[k], g) + move[k]),
        hole = act.down ? act.to.map((v, k) => v + move[k]) : at;
      desk.pull(dt, at, 150, 0.8);
      for (const l of body.lobes) if (l.x) l.pass = act.at(l, desk.x);
      this.lift = act.lift(t);
      this.push = (act.push?.(t) ?? 0) * rise(t, 0, 0.14);
      this.bend(
        act.down ? [[...hole, 1.1, -0.9 * act.go(t) * (1 - ease((t - act.life * 0.55) / 0.4))]] : [[...hole, 1.1, 1.15 * this.push]],
        act.id,
      );
      body.s.tight.to = act.tight(t);
      body.s.lean.to = 0;
      while (act.waves < act.wave.length && t > act.wave[act.waves][0]) {
        this.ring(hole, act.wave[act.waves++][1], act.id);
      }
      if (t < act.life) return false;
      this.leave();
      return true;
    }
    leave() {
      if (!this.act) return;
      this.act = null;
      this.desk.body.s.tight.to = 1;
      for (const l of this.desk.body.lobes) l.pass = 0;
    }
    /** Where the glass is bent now: [x, y, how wide in R, how far, up above zero] each. */
    bend(dents, id) {
      this.dents = dents.map(([x, y, r, h]) => ({ p: [x, y], r, h, id }));
    }
    /** Nothing goes through any more: the glass comes to rest. */
    rest(dt) {
      const k = Math.exp(-dt * 14);
      this.lift *= k;
      this.push *= k;
      this.dents = this.dents.filter(q => Math.abs(q.h) > 0.02).map(q => ({ ...q, h: q.h * k }));
    }
    get bends() {
      const { desk } = this;
      return this.dents.flatMap(({ p, r, h, id }) => {
        const own = id === undefined ? desk.screen : desk.windows.find(w => w.id === id)?.box;
        return own && h ? [{ at: [...p, r * R, h], box: own }] : [];
      });
    }
    /** The glass has been struck here: a ring runs out from it, and only as far as the window goes. */
    ring(p, power, id) {
      this.rings = [...this.rings, { p, power, id, born: this.desk.t }].slice(-2);
    }
    /** The rings that still run: place, how far each has got, how strong it is, and the window it is on, or the whole screen. */
    get waves() {
      const { desk } = this;
      this.rings = this.rings.filter(q => desk.t - q.born < LONG);
      return this.rings.flatMap(({ p, power, id, born }) => {
        const t = desk.t - born,
          own = id === undefined ? desk.screen : desk.windows.find(w => w.id === id)?.box;
        return own ? [{ at: [...p, t * WAVE * R * (1 - (0.35 * t) / LONG), power * (1 - t / LONG) ** 1.6], box: own }] : [];
      });
    }
    /** How much bigger a lump looks for being nearer, or smaller for being farther off. */
    size(l) {
      return this.desk.far * mix(1, DEEP, ease(l.sunk ?? 0)) * (1 + NEAR * this.lift + 0.22 * this.push);
    }
  }
  return { Dive, SINK };
})();
