/* Where it is between the windows. It lives among them and not on top of them: every lump of it knows which windows lie over it, and only outside of a window, past its edge, can a lump get from one side of it to the other.
   So it hooks over an edge, slides under, shows from below as a bulge and comes out on another side. The ink does the rest: see `buried` there. */
window.LilitDepth = (() => {
  const { TALL = 78, clamp, mix } = window.LilitKit,
    { SINK: THROUGH } = window.LilitDive;
  const R = 430,
    DOCK = -1,
    MOST = 12,
    STEPS = 63,
    SINK = 0.16,
    MELT = 0.45,
    FADES = 0.26,
    LAP = 0.8,
    DOOR = 0.3,
    OUT = [0.26, 0.66],
    PATIENCE = 1.1,
    STRAY = 0.22,
    NEAR = 1.2,
    PAST = 1.2,
    LEAP = 3,
    HIDDEN = 0.3,
    ROOMY = 2.4,
    SETTLED = 0.05; // so many windows can lie over it at once; how finely the way down is counted; seconds a lump takes to go under an edge, and to soak straight through a window when there is no way round, or for a window to close over it or to be gone from over it; the part of a lump that may still lie over an edge when it goes under it; the least room past an edge that will do as a way out and how far out it goes there, in R; seconds it waits at an edge for its last lumps, and seconds after which a lump that is on the wrong side soaks through when most of it has got past; how close to a window it has to be to go round its edge first, in R; how far from an edge it goes through the glass and how far it leaps to get there, in R; with more of it than this under the glass it does not come apart: nobody would know the pieces for its own; a pane narrower or lower than this, in R, cannot hide it: it goes over that one
  const outside = ([x0, y0, x1, y1], x, y) => {
    const u = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2,
      v = Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2;
    return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0);
  };
  const within = ([x0, y0, x1, y1], [x, y]) => x > x0 && x < x1 && y > y0 && y < y1;

  class Depth {
    constructor(desk) {
      Object.assign(this, { desk, over: [], shares: [], left: new Map(), soak: false, dive: new window.LilitDive.Dive(desk) });
      desk.body.free = desk.body.cover = 1;
    }
    box(id) {
      return (this.desk.windows.find(w => w.id === id) ?? this.left.get(id))?.box;
    }
    /** Whether there is room for it under a window. */
    roomy(id) {
      const [x0, y0, x1, y1] = this.box(id) ?? [0, 0, 0, 0];
      return Math.min(x1 - x0, y1 - y0) > R * ROOMY;
    }
    /** The windows that lie over a perch, from the front. low: it is behind the window it belongs to as well. */
    above(perch) {
      const own = perch?.id ?? perch?.on,
        all = this.desk.windows.filter(w => w.id !== DOCK).map(w => w.id),
        i = all.indexOf(own);
      return i < 0 ? [] : all.slice(0, i + +!!perch.low).filter(id => this.roomy(id));
    }
    /** What should lie over each lump of it now. In your hand, in a talk with you and as a word it is on top of everything; in the middle of a number that says which of them are under its window. */
    due() {
      const { desk, dive } = this,
        { perch, tricks } = desk;
      if (dive.act) return l => dive.due(l);
      if (desk.busy || desk.grabbed || desk.stage === 'fly' || desk.stage === 'born') return () => [];
      if (desk.stage === 'sit' && desk.age < SETTLED) return l => [...(l.low ?? [])];
      const all = this.above(perch),
        { act, age, seats } = tricks;
      if ((act?.said || act?.over) && !tricks.off) return () => [];
      if (act?.pass && !tricks.off) return l => (act.pass(age, seats[l.i]) ? act.under : [...(l.low ?? [])]);
      if (act?.ids && !tricks.off) return () => act.ids;
      if (!act?.veil || tricks.off) return () => all;
      const out = all.filter(id => id !== act.id),
        under = [...out, act.id];
      return l => (act.veil(age, seats[l.i]) ? under : out);
    }

    /** You have brought a window to the front, sent one back or shut it: that happens to it wherever it is. What lay over it and is gone stays there for as long as it takes it to show. */
    shuffle(change) {
      const { desk } = this,
        was = this.above(desk.perch),
        before = desk.windows;
      change();
      for (const w of before)
        if (w.id !== DOCK && !desk.windows.some(q => q.id === w.id) && desk.body.lobes.some(l => l.low?.has(w.id))) this.left.set(w.id, w);
      const now = this.above(desk.perch),
        { act, off } = desk.tricks;
      if (desk.busy || desk.grabbed || (act?.over && !off)) return;
      for (const l of desk.body.lobes) {
        if (!l.low) continue;
        for (const id of now)
          if (!was.includes(id)) {
            l.low.add(id);
            l.rush = true;
          }
        for (const id of was) if (!now.includes(id) && !this.left.has(id)) l.low.delete(id);
      }
    }
    /** Whether a lump can change sides of a window without anyone seeing it do that: it is past the edge, or another window hides the place. */
    clear(l, id) {
      if (this.soak || this.quick || l.stray > STRAY || this.left.has(id)) return true;
      const box = this.box(id);
      if (!box) return true;
      const { x } = l;
      if ([0, 3].every(j => outside(box, x[j], x[j + 1]) > x[j + 2] * (1 - LAP))) return true;
      const a = Math.max(Math.min(x[0] - x[2], x[3] - x[5]), box[0]),
        b = Math.max(Math.min(x[1] - x[2], x[4] - x[5]), box[1]),
        c = Math.min(Math.max(x[0] + x[2], x[3] + x[5]), box[2]),
        d = Math.min(Math.max(x[1] + x[2], x[4] + x[5]), box[3]);
      return (
        l.sunk === 1 &&
        [...l.low].some(v => {
          const q = v !== id && this.box(v);
          return q && q[0] <= a && q[1] <= b && q[2] >= c && q[3] >= d;
        })
      );
    }
    /** It is on its way through the glass itself. */
    get quick() {
      const { stage, tricks } = this.desk;
      return !!this.dive.act || (stage === 'trick' && !tricks.off && !!(tricks.act?.pass || tricks.act?.pierce));
    }
    sift(l, due, dt) {
      const low = (l.low ??= new Set());
      l.sunk ??= 0;
      for (const id of low) if (!this.box(id)) low.delete(id);
      if (!low.size) l.sunk = l.sink = 0;
      const more = due.filter(id => !low.has(id) && this.clear(l, id)),
        less = [...low].filter(id => !due.includes(id) && this.clear(l, id));
      if (more.length) {
        more.forEach(id => low.add(id));
        l.sink = 1;
      } else if (low.size) l.sink = +(less.length < low.size);
      if (l.sink) less.forEach(id => low.delete(id));
      if (less.some(id => this.left.has(id))) l.rush = true;
      l.sunk = clamp(l.sunk + (l.sink ? dt : -dt) / (l.rush ? FADES : this.quick ? THROUGH : this.soak || l.stray > STRAY ? MELT : SINK));
      if (l.sunk === l.sink) l.rush = false;
      if (!l.sunk && !l.sink) low.clear();
    }
    step(dt) {
      const { desk } = this,
        { body, stage } = desk,
        { lobes } = body;
      if (!lobes[0].x) return;
      if (!this.dive.act && !(stage === 'trick' && desk.tricks.act?.glass)) this.dive.rest(dt);
      const due = this.due();
      this.soak = !!(
        desk.busy ||
        desk.grabbed ||
        this.forced ||
        desk.tricks.act?.said ||
        desk.tricks.act?.over ||
        (stage === 'sit' && desk.age > 0.25) ||
        stage === 'fly'
      );
      const wrong = lobes.map(l => {
          const own = due(l);
          this.sift(l, own, dt);
          return l.low.size !== own.length || own.some(id => !l.low.has(id));
        }),
        few = wrong.filter(Boolean).length <= lobes.length / 3;
      lobes.forEach((l, i) => {
        l.stray = wrong[i] && few ? (l.stray ?? 0) + dt : l.sunk > 0 && l.sunk < 1 ? l.stray : 0;
      });
      for (const id of this.left.keys()) if (!lobes.some(l => l.low.has(id)) || desk.windows.some(w => w.id === id)) this.left.delete(id);
      this.over = [...desk.windows, ...this.left.values()].filter(({ id }) => lobes.some(l => l.low.has(id))).slice(0, MOST);
      this.shares = this.over.map(({ id }) => lobes.reduce((sum, l) => sum + (l.low.has(id) ? l.sunk : 0), 0) / lobes.length);
      const votes = new Map();
      for (const l of lobes) {
        const bits = this.over.reduce((sum, { id }, i) => sum + (l.low.has(id) ? 2 ** i : 0), 0);
        l.code = bits ? 2 + bits * (STEPS + 1) + Math.round(l.sunk * STEPS) : 1;
        votes.set(l.code, (votes.get(l.code) ?? 0) + 1);
      }
      body.cover = [...votes].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
      for (const l of lobes) l.size = this.dive.size(l);
    }

    /** Whether a point of the screen lies on a window it is under just there. */
    hides(p) {
      if (!this.over.length) return false;
      const l = this.desk.body.lobeAt(p);
      return (
        l.sunk > 0.5 &&
        [...l.low].some(id => {
          const box = this.box(id);
          return box && within(box, p);
        })
      );
    }
    /** How much of it is out of sight. */
    get lost() {
      const { lobes } = this.desk.body;
      return (
        lobes.filter(
          l =>
            l.low &&
            [...l.low].some(id => {
              const box = this.box(id);
              return box && within(box, l.x);
            }),
        ).length / lobes.length
      );
    }

    get hidden() {
      return this.lost > HIDDEN;
    }

    /** A place to go straight through the glass on its way to a perch: { at, under, down, id }, or null when there is nothing to cross or no room to be seen doing it. */
    hole(perch) {
      const { desk, dive } = this,
        { x } = desk,
        due = this.above(perch),
        now = id => desk.body.lobes.filter(l => l.low?.has(id)).length > desk.body.lobes.length / 2,
        cross = desk.windows.filter(({ id }) => id !== DOCK && due.includes(id) !== now(id));
      if (!cross.length) return null;
      const down = due.includes(cross[0].id),
        boxes = cross.map(w => w.box),
        near = R * PAST,
        at = boxes.reduce(
          ([u, v], [a, b, c, d]) => [clamp(u, a + near, Math.max(c - near, a + near)), clamp(v, b + near, Math.max(d - near, b + near))],
          x,
        );
      if (
        cross.some(w => due.includes(w.id) !== down) ||
        Math.hypot(at[0] - x[0], at[1] - x[1]) > R * LEAP ||
        !boxes.every(box => dive.fits(box, at))
      )
        return null; // on its way in it may leap from the edge, on its way out the bulge runs there first
      return desk.topAt(at)?.id === cross[0].id ? { at, under: due, down, id: cross[0].id } : null;
    }

    /** The edges of a window past which there is room for it, and the points it can go round them at. */
    doors([x0, y0, x1, y1], from, to) {
      const [a, b, c, d] = this.desk.screen,
        pad = R * 0.5,
        top = b - ((this.desk.world.top ?? 0) * R) / TALL,
        along = (lo, hi, k) => clamp(mix(from[k], to[k], 0.3), lo + pad, Math.max(hi - pad, lo + pad)),
        place = (room, p) => ({ room: room / R, p: p(clamp(room * 0.55, OUT[0] * R, OUT[1] * R)) });
      return [
        place(y0 - top, o => [along(Math.max(x0, a), Math.min(x1, c), 0), y0 - o]),
        place(d - y1, o => [along(Math.max(x0, a), Math.min(x1, c), 0), y1 + o]),
        place(x0 - a, o => [x0 - o, along(Math.max(y0, b), Math.min(y1, d), 1)]),
        place(c - x1, o => [x1 + o, along(Math.max(y0, b), Math.min(y1, d), 1)]),
      ]
        .filter(q => q.room > DOOR)
        .map(q => q.p);
    }
    /** The places it has to go round on its way to a perch, so that it ends up on the right side of every window. */
    way(from, perch) {
      const { desk } = this,
        to = desk.spot(perch),
        due = this.above(perch),
        { lobes } = desk.body,
        now = id => lobes.filter(l => l.low?.has(id)).length > lobes.length / 2,
        near = (box, p) => outside(box, p[0], p[1]) < R * NEAR;
      if (!to) return [];
      const gates = [];
      let at = from;
      for (const { id, box } of desk.windows) {
        if (id === DOCK) continue;
        const want = due.includes(id),
          is = now(id);
        if (want === is || !near(box, want ? at : to) || (!want && outside(box, to[0], to[1]) > 0)) continue;
        const doors = this.doors(box, at, to);
        if (!doors.length) continue;
        const far = p => Math.hypot(p[0] - at[0], p[1] - at[1]) + Math.hypot(p[0] - to[0], p[1] - to[1]),
          p = doors.reduce((a, b) => (far(b) < far(a) ? b : a));
        gates.push(Object.assign(p, { gate: id, want }));
        at = p;
      }
      return gates;
    }
    /** At an edge it gathers until all of it is past; the last lumps are dragged along. */
    through(gate, dt) {
      const { lobes } = this.desk.body,
        done = lobes.filter(l => !!l.low?.has(gate.gate) === gate.want).length / lobes.length;
      gate.age = (gate.age ?? 0) + dt;
      this.forced = gate.age > PATIENCE;
      if (done < 1 && gate.age < PATIENCE + MELT) return false;
      this.forced = false;
      return true;
    }
  }
  return { Depth };
})();
