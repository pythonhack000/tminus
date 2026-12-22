/* The clot. One look, always: folds of the same matter lying over one another, and a light that lives inside and shows only through the cracks.
   Nothing it does is a recording: how it moves, where it tears, into how many pieces and how it takes hold of the pointer is thrown anew every time. */
window.LilitBeing = (() => {
  const { Cones, STILL } = window.LilitGoo,
    { TAU, clamp, mix, any, sign, pick, ease, hump, span, turned, bend, Spring } = window.LilitKit,
    LOBES = 22,
    GOLD = 2.39996,
    LEAN = 0.1,
    REST = [3, 7.5],
    TAPS = 3,
    PUSH = 0.25,
    MARBLE = 0.36,
    DRUM = 0.92,
    REEL = 0.75,
    ROAM = 1.7,
    SMALLEST = 4; // seconds of quiet between two things it does; pokes at one spot before it comes off; a press longer than this is a push, not a poke; how raw stretched flesh is: skin with meat showing through its strands; seconds between two rolls of the paws; how long the pieces haul on each other before they close; how far one can stray, in R; lobes a piece needs to be torn once more
  const HABITS = [...Array(6).fill('whim'), ...Array(4).fill('tear'), 'paws', 'paws', 'drum', 'bridge', 'toss', 'hang'],
    GAMES = ['paw', 'yank', 'shake', 'trap'],
    WALLS = [
      [0, -1],
      [0, -1],
      [-1, 0],
      [1, 0],
    ]; // it never lies down on the floor
  // wide: how far the pieces go. rip: it gives way in jerks. bands: cut in parallel slices. hinge: holds on at one end and opens like a book.
  const TEARS = {
    halves: { wide: [1.0, 1.4], rip: true },
    bite: { wide: [1.2, 1.7], rip: true, share: [0.18, 0.28] },
    three: { wide: [0.95, 1.25], many: [3, 3], rip: true },
    shred: { wide: [0.85, 1.1], many: [4, 5], rip: true },
    peel: { wide: [0.46, 0.62], rip: true, hinge: [0.55, 0.95] },
    slices: { wide: [0.4, 0.52], many: [3, 4], bands: true, rip: true },
    tear: {},
    toss: { wide: [1, 1], share: [0.2, 0.3], rip: true },
    bridge: { wide: [1, 1], rip: true },
    trap: { wide: [1, 1] },
    pinch: { wide: [1.5, 2.1], share: [0.1, 0.17] },
    slide: { wide: [0.8, 1], rip: true, shear: [0.45, 0.7] },
  };

  /** A tear nobody has seen yet. */
  const anyTear = () => {
    const many = pick([2, 2, 2, 3, 3, 4]),
      bands = many > 2 && Math.random() < 0.4,
      how = { rip: true, many: [many, many], wide: bands ? [0.38, 0.54] : [any(0.55, 1), any(1, 1.45)], bands };
    if (many === 2)
      Object.assign(
        how,
        Math.random() < 0.3 ? { hinge: [0.4, 1], wide: [0.44, 0.7] } : {},
        Math.random() < 0.5 ? { share: [0.15, 0.42] } : {},
        Math.random() < 0.35 ? { shear: [0.2, 0.7] } : {},
      );
    return how;
  };

  /* Painted in several lots: itself, and `over`: four slabs that come away from it to take hold of the pointer, the small stuff and the twin that grows where the pointer was, each with an edge of its own. */
  class Being extends Cones {
    constructor() {
      super();
      this.over = Array.from({ length: 6 }, () => new Cones(110));
      this.SMALL = 4;
      this.TWIN = 5;
      this.over[this.SMALL] = new Cones(240);
      Object.assign(this.over[this.SMALL], { drop: 7, K: 4 });
      this.grip = new window.LilitGrasp.Grasp(this);
      this.buds = new window.LilitBuds.Buds(this);
      this.strands = new window.LilitTendrils.Tendrils(this);
      this.lobes = Array.from({ length: LOBES }, (_, i) => ({
        i,
        seed: any(0, 40),
        stiff: any(24, 64),
        piece: 0,
        x: null,
        v: new Float64Array(6),
      }));
      this.waves = [0, 1, 2, 3].map(i => ({
        i,
        size: 1,
        a: any(0, TAU),
        turn: sign(),
        sweep: any(0.55, 0.95),
        lift: any(0.46, 0.74),
        deep: 0.36,
        g: new Spring(5, 0.8),
        at: 0.5 + i * 1.2,
        x: null,
      }));
      this.pieces = [];
      this.ties = [];
      this.rags = [];
      this.walls = [];
      this.anchors = [];
      this.recent = [];
      this.taps = [];
      this.whole = STILL;
      this.frames = [];
      this.s = {
        twist: new Spring(7, 0.3),
        tight: new Spring(70, 0.42, 1),
        lean: new Spring(16, 0.55),
        pace: new Spring(2, 1, 1),
        run: new Spring(3, 0.9, 1),
        dent: new Spring(210, 0.3),
        purr: new Spring(20, 1),
        lx: new Spring(9, 0.55),
        ly: new Spring(9, 0.55),
        px: new Spring(20, 0.5),
        py: new Spring(20, 0.5),
      };
      Object.assign(this, {
        inner: any(0, 50),
        drift: [any(-9, 9), any(-9, 9), any(-1, 1)],
        stream: [0, 0, 0],
        course: [0, 0, 0],
        turnAt: 0,
        flow: any(0, 50),
        axis: 0,
        until: 0,
        next: 2,
        doing: null,
        was: null,
        speed: 0,
        way: 0,
        pets: 0,
        calmTill: 0,
        mood: 0,
        torn: 0,
        strain: 0,
        tease: 0,
        away: null,
        twin: null,
        whim: null,
        gap: 9,
        near: false,
        leanTo: 0,
      });
    }
    kick(power, from) {
      for (const l of this.lobes)
        if (l.x) {
          const a = from ? Math.atan2(l.x[1] - from[1], l.x[0] - from[0]) : any(0, TAU),
            p = power * any(0.6, 1.4) * this.e.R;
          for (const j of [0, 3]) {
            l.v[j] += Math.cos(a) * p;
            l.v[j + 1] += Math.sin(a) * p;
          }
        }
    }
    /** Fastens a point to the lobe it lies in; from then on it goes wherever that lobe goes, and turns with its piece. */
    fasten(l, [px, py]) {
      return { l, off: turned([(px - l.x[0]) / l.x[2], (py - l.x[1]) / l.x[2]], -this.turnOf(l)) };
    }
    at({ l, off, wound, s, deep }) {
      if (wound !== undefined) return this.wound(l.piece, wound + this.turnOf(l), s, deep);
      const [u, v] = turned(off, this.turnOf(l));
      return [l.x[0] + u * l.x[2], l.x[1] + v * l.x[2]];
    }
    /** The lobes that hang together with this one. */
    kin(l) {
      return this.pieces.length ? this.lobes.filter(q => q.piece === l.piece) : this.lobes;
    }
    /** A point on the side of a piece where it was torn off: a is the way that side looks, s goes along it from -1 to 1. Whatever belongs to the wound hangs here, so none of it turns up on the whole skin. */
    wound(i, a, s, deep) {
      const c = Math.cos(a),
        k = Math.sin(a),
        { R } = this.e;
      let lo = 1e9,
        hi = -1e9;
      const own = this.lobes.filter(l => l.piece === i);
      for (const { x } of own) {
        const v = ((x[1] + x[4]) / 2) * c - ((x[0] + x[3]) / 2) * k;
        lo = Math.min(lo, v - x[2] * 0.3);
        hi = Math.max(hi, v + x[2] * 0.3);
      }
      const want = mix(lo, hi, 0.5 + 0.46 * s);
      let sum = 1e-9,
        u = 0,
        v = 0,
        top = -1e9;
      for (const { x } of own) top = Math.max(top, x[0] * c + x[1] * k + x[2]);
      for (const { x } of own)
        for (const j of [0, 3]) {
          const f = x[j] * c + x[j + 1] * k,
            t = x[j + 1] * c - x[j] * k,
            w = Math.exp(((f + x[j + 2] - top) / R) * 7 - ((t - want) / (R * 0.24)) ** 2);
          sum += w;
          u += (f + x[j + 2] * (1 - deep)) * w;
          v += t * w;
        }
      u /= sum;
      v = mix(v / sum, want, 0.5);
      return [u * c - v * k, u * k + v * c];
    }
    turnOf(l) {
      return this.pieces[l.piece] ? (this.frames[l.piece]?.turn ?? 0) : 0;
    }
    /** Takes root under the skin in the direction a. */
    graft(a, deep) {
      const c = Math.cos(a),
        k = Math.sin(a),
        out = l => l.x[0] * c + l.x[1] * k + l.x[2],
        l = this.lobes.reduce((b, q) => (out(q) > out(b) ? q : b));
      return this.fasten(l, [l.x[0] + c * l.x[2] * deep, l.x[1] + k * l.x[2] * deep]);
    }
    /** How far round the body a root has drifted from the direction a. */
    turnAway(root, a) {
      const p = this.at(root),
        d = Math.atan2(p[1] - this.e.y, p[0] - this.e.x) - a;
      return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
    }
    /** Where the edge of the screen is from here, in the direction n. */
    wallAt([px, py], n) {
      const [x0, x1, y0, y1] = this.room;
      return [n[0] ? (n[0] < 0 ? x0 : x1) : clamp(px, x0, x1), n[1] ? (n[1] < 0 ? y0 : y1) : clamp(py, y0, y1)];
    }

    /** One of HABITS; `at` is where it starts, `axis` the line a tear opens along. */
    act(what, { at, axis = any(0, TAU), hold = any(1.7, 3.4) } = {}) {
      const { x, y, R } = this.e,
        [x0, x1, y0, y1] = this.room;
      this.away = null;
      this.recent = [...this.recent, ...(what === 'whim' || what === 'tear' ? [] : [what])].slice(-4);
      this.doing = what;
      if (what === 'bridge') axis = Math.PI / 2;
      this.axis = axis;
      if (what === 'drum') hold = this.drumUp();
      if (what === 'whim') {
        this.whim = new window.LilitWhim.Whim(this.t);
        hold = this.whim.life;
      }
      if (what === 'tear') hold = any(4.5, 9);
      if (what === 'paws') hold = any(3.5, 6);
      if (what === 'trap') {
        hold = any(1.5, 2.6);
        this.calmTill = this.t + hold;
      }
      if (what === 'paws') {
        const n = pick(WALLS),
          W = this.wallAt([x, y], n);
        this.away = {
          n,
          to: [mix(x, W[0] - n[0] * R * 1.1, 0.45), mix(y, W[1] - n[1] * R * 1.1, 0.45)],
          swing: any(0.1, 0.3),
          beat: any(0.9, 1.6),
          born: this.t,
        };
        for (const c of this.waves) if (c.g.to < 0.5) c.at = this.t + any(0, 0.9);
      }
      if (what === 'hang') {
        const n = pick(WALLS),
          W = this.wallAt([x + any(-0.5, 0.5) * R, y + any(-0.4, 0.4) * R], n);
        this.anchor(n, W, Math.round(any(2.6, 4.4)), 0.6);
        this.away = {
          n,
          to: [W[0] - n[0] * R * any(0.95, 1.25), W[1] - n[1] * R * any(0.95, 1.25)],
          born: this.t,
          swing: any(0.25, 0.6) * sign(),
          beat: any(1.6, 2.6),
        };
        hold = any(3, 5.5);
      }
      if (TEARS[what]) this.split(what, at);
      this.until = this.t + hold;
      this.next = this.until + any(...REST) * (this.e.calm ? 3 : 1);
    }
    /** Strands shot at a wall. `piece`: which piece holds on by them, or none for the whole clot. */
    anchor(n, W, count, wide, piece = -1) {
      const { R } = this.e;
      for (let i = 0; i < count; i++) {
        const f = ((i + any(0.2, 0.8)) / count - 0.5) * 2 * wide * R;
        this.anchors.push({
          n,
          W: [W[0] - n[1] * f, W[1] + n[0] * f],
          piece,
          born: this.t + any(0, 0.45),
          end: 0,
          g: 0,
          cut: 0,
          w: any(0.8, 1.35),
          creep: any(0.12, 0.3),
          seed: any(0, TAU),
        });
      }
    }

    /** Cuts the lobes into pieces and decides how each of them leaves. */
    split(what, at) {
      const { x, y, R } = this.e,
        how = what === 'tear' ? anyTear() : TEARS[what],
        n = [-Math.sin(this.axis), Math.cos(this.axis)],
        many = Math.round(any(...(how.many ?? [2, 2]))),
        wide = any(...how.wide),
        side = sign(),
        far = p => (p[0] - x) * n[0] + (p[1] - y) * n[1];
      let ways = [];
      if (many === 2 || how.bands) {
        const by = [...this.lobes].sort((a, b) => far(a.x) - far(b.x)),
          low =
            many === 2
              ? at
                ? clamp(
                    by.findIndex(l => far(l.x) > far(at)),
                    5,
                    LOBES - 5,
                  )
                : Math.round(LOBES * (how.share ? 1 - any(...how.share) : any(0.36, 0.64)))
              : 0;
        by.forEach((l, i) => {
          l.piece = many === 2 ? +(i >= low) : Math.min(Math.floor((i / LOBES) * many), many - 1);
        });
        ways = Array.from({ length: many }, (_, i) => {
          const o = i - (many - 1) / 2;
          return {
            a: Math.atan2(n[1], n[0]) + (o < 0 ? Math.PI : 0),
            far: how.bands ? Math.abs(o) : 1,
            shear: how.bands ? (i % 2 ? 1 : -1) * Math.sign(o || 1) * any(0.32, 0.55) : 0,
          };
        });
      } else {
        // Cut round its real middle and by number: drawn out along an edge it may lie wholly to one side of the point it belongs to, and a piece without a lump in it is no piece.
        const c = [0, 1].map(k => this.lobes.reduce((sum, l) => sum + l.x[k], 0) / LOBES),
          round = l => Math.atan2(l.x[1] - c[1], l.x[0] - c[0]),
          turn = l => (round(l) - this.axis + TAU * 3) % TAU,
          cuts = Array.from({ length: many - 1 }, (_, i) => Math.round((LOBES * (i + 1 + any(-0.22, 0.22))) / many));
        [...this.lobes]
          .sort((a, b) => turn(a) - turn(b))
          .forEach((l, i) => {
            l.piece = cuts.filter(q => i >= q).length;
          });
        ways = Array.from({ length: many }, (_, i) => {
          const own = this.lobes.filter(l => l.piece === i).map(round);
          return {
            a: Math.atan2(
              own.reduce((sum, a) => sum + Math.sin(a), 0),
              own.reduce((sum, a) => sum + Math.cos(a), 0),
            ),
            far: 1,
            shear: 0,
          };
        });
      }
      const jerks = how.rip ? Math.round(any(2, 4)) : 1;
      let when = 0;
      const steps = how.rip
        ? [
            [0, 0.1],
            ...Array.from({ length: jerks }, (_, i) => [
              (when += any(0.25, 0.7)),
              i === jerks - 1 ? 1 : mix(0.1, 1, (i + any(0.5, 1)) / jerks),
            ]),
          ]
        : [[0, 1]];
      this.pieces = ways.map((w, i) => {
        const share = this.lobes.filter(l => l.piece === i).length / LOBES,
          spin = how.hinge ? any(...how.hinge) * side * (i ? 1 : -1) : any(-0.5, 0.5) * (how.bands ? 0.2 : 1);
        return {
          zip: how.rip && !how.hinge ? any(0.7, 1.3) * side : 0,
          dir: [Math.cos(w.a), Math.sin(w.a)],
          dist: wide * w.far * (many === 2 && !how.hinge ? 1 - share : 1) * (1 - 0.45 * Math.max(Math.sin(w.a), 0)) * any(0.9, 1.1),
          shear: w.shear || (how.shear ? any(...how.shear) : any(-0.12, 0.12)),
          spin,
          steps,
          late: many > 2 && !how.bands ? any(0, 0.45) : 0,
          born: this.t,
          off: [0, 0],
          run: [0, 0],
          hop: this.t + any(0.8, 2),
          stuck: null,
          touched: -9,
          alone: what === 'tear' || what === 'slide' || what === 'halves' || what === 'three' || what === 'shred',
          tight: many > 2 ? 0.4 : 0.56,
          open: how.rip ? new Spring(any(34, 80), any(0.5, 0.7)) : new Spring(any(7, 14), any(0.6, 0.95)),
        };
      });
      if (what === 'bridge' || what === 'toss') this.throwAt(what);
      this.slam = Math.random() < 0.4 ? any(24, 44) : any(7, 14);
      this.tieUp(what, how, side);
    }
    /** A piece that flies to a wall and holds on there. */
    throwAt(what) {
      const { x, y, R } = this.e,
        small = +(this.lobes.filter(l => l.piece).length < LOBES / 2);
      this.pieces.forEach((p, i) => {
        if (what === 'toss' && i !== small) return;
        if (what === 'toss') p.dir[1] = -Math.abs(p.dir[1]);
        const d = Math.abs(p.dir[0]) > Math.abs(p.dir[1]) ? [Math.sign(p.dir[0]), 0] : [0, Math.sign(p.dir[1])],
          W = this.wallAt(what === 'toss' ? [x + p.dir[0] * R * 1.6, y + p.dir[1] * R * 1.6] : [x, y + any(-1.1, 0.4) * R], d),
          deep = R * (what === 'toss' ? 0.44 : 0.62);
        p.goal = [W[0] - d[0] * deep, W[1] - d[1] * deep];
        p.spin = what === 'toss' ? any(-2.5, 2.5) : p.spin * 0.4;
        p.open.k = what === 'toss' ? 40 : 60;
        this.anchor(d, W, what === 'toss' ? 3 : 4, what === 'toss' ? 0.3 : 0.55, i);
      });
    }
    /** What still holds the pieces together, and the shreds along both sides of the wound. Every one of them has grown fast to its own lobe. */
    tieUp(what, how, side) {
      const { R } = this.e,
        many = this.pieces.length,
        pairs =
          many === 1
            ? []
            : many === 2 || how.bands
              ? Array.from({ length: many - 1 }, (_, i) => [i, i + 1])
              : this.pieces.map((_, i) => [i, (i + 1) % many]),
        long = what === 'bridge' || what === 'toss' || what === 'pinch';
      const hearts = this.pieces.map((_, i) => this.middle(i, l => l.x)),
        wounds = pairs.map(([i, j]) => {
          const [A, B] = [hearts[i], hearts[j]],
            L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
          return { mid: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], n: [(B[0] - A[0]) / L, (B[1] - A[1]) / L] };
        });
      const root = (k, m, f, deep = 0.5) => ({
        l: this.lobes.find(l => l.piece === pairs[k][m]),
        wound: Math.atan2(wounds[k].n[1], wounds[k].n[0]) + (m ? Math.PI : 0),
        s: f,
        deep,
      });
      const tie = (k, f, g, more) => {
        const q = { a: root(k, 0, f), b: root(k, 1, g), cut: 0, seed: any(0, TAU), sag: any(-0.05, 0.1), k, ...more },
          [A, B] = [this.at(q.a), this.at(q.b)];
        return { ...q, rest: Math.hypot(B[0] - A[0], B[1] - A[1]) / R };
      };
      this.ties = pairs.flatMap((_, k) =>
        Array.from({ length: Math.round(many === 2 ? any(8, 12) : any(3.6, 5.6)) }, () => {
          const f = any(-1, 1);
          return tie(k, f, clamp(f + any(-0.4, 0.4), -1, 1), {
            most: long ? any(1, 3.4) : how.hinge ? mix(1.4, 0.2, (f * side + 1) / 2) * any(0.8, 1.2) : any(0.3, 1.2),
            w: any(0.75, 1.7),
          });
        }),
      );
      const bound = what === 'tear' || what === 'shred' || what === 'three' ? Math.random() < 0.3 : true;
      for (let k = 0; k < pairs.length; k++)
        for (let i = Math.round(any(1, 2.2)); i > 0; i--) {
          const f = any(-0.75, 0.75);
          this.ties.push(
            tie(k, f, clamp(f + any(-0.3, 0.3), -1, 1), {
              most: bound ? Infinity : any(0.9, 2),
              jelly: true,
              meat: pick([0.75, 0.9, 0.95]),
              w: any(0.9, 1.5),
            }),
          );
        } // jelly between the meat: now and then it never lets go, more often the pieces come right off
      this.walls = how.rip
        ? pairs.flatMap((_, k) => [0, 1].map(m => span(6, f => ({ root: root(k, m, f * 2 - 1, 0.42), w: any(0.8, 1.4) }))))
        : []; // both sides of the wound are bare meat
      if (what === 'trap')
        this.ties.forEach((q, i) => {
          q.most = Infinity;
          q.sag = (i % 2 ? 1 : -1) * any(0.3, 0.55);
        }); // they pass round what is caught between the two
      this.rags = pairs.flatMap((_, k) =>
        Array.from({ length: many === 2 ? 9 : 5 }, (_, i) =>
          this.rag(
            root(k, i % 2, any(-1, 1), 0.62),
            Math.atan2(wounds[k].n[1], wounds[k].n[0]) + (i % 2 ? Math.PI : 0) + any(-0.55, 0.55),
            any(0.16, 0.46),
          ),
        ),
      );
    }
    /** Torn flesh hanging off a wound. root: what it has grown to, a: where it points. */
    rag(root, a, len) {
      return {
        root,
        a: a - this.turnOf(root.l),
        len: new Spring(any(40, 90), 0.6, 0),
        to: len,
        sag: any(0.1, 0.6),
        w: any(0.8, 1.6),
        k: any(50, 130),
        x: null,
        v: [0, 0],
      };
    }

    /** e: { x, y, R, view, ptr [x, y] or null, finger, press, flow, voice [loud, petals, round, phase], think, auto } */
    step(dt, e) {
      this.t += dt;
      this.count = 0;
      for (const c of this.over) c.count = 0;
      const s = this.s,
        now = this.t;
      if (now > this.mood) {
        this.mood = now + any(1.5, 5);
        s.pace.to = any(0.5, 1.9);
      }
      this.flow += dt * (s.pace.x + (e.think ?? 0) * 2);
      this.wander(dt, e.think ?? 0);
      this.room = e.room ?? [e.view[0] - e.view[2], e.view[0] + e.view[2], e.view[1] - e.view[3], e.view[1] + e.view[3]];
      this.feel(dt, e);
      this.e = { ...e, x: e.x + s.px.x, y: e.y + s.py.x };
      this.follow();
      if (e.auto) this.live(now);
      if (this.doing && now > this.until) {
        if (TEARS[this.doing] && !this.reel && this.pieces.length) this.haul(now);
        else this.end(now);
      }
      if (this.doing === 'trap' && e.ptr)
        this.pieces.forEach(p => {
          p.goal = [e.ptr[0] + p.dir[0] * e.R * 0.84, e.ptr[1] + p.dir[1] * e.R * 0.84];
        });
      if (this.whim && now > this.whim.born + this.whim.life) this.whim = null;
      this.open(dt, now);
      this.roam(dt);
      for (const k in s) if (k !== 'px' && k !== 'py') s[k].step(dt);
      this.heart = this.pieces.map((_, i) => this.middle(i, l => [l.X, l.Y]));
      this.lobes.forEach(l => this.lobe(dt, l));
      this.carry();
      this.frame = this.whole;
      this.roll(dt);
      if (this.pieces.length) this.hold(dt);
      this.flowing?.draw();
      this.glue?.step(dt);
      this.stick(dt);
      this.grip.step(dt);
      this.buds.step(dt);
      this.strands.step(dt);
      this.twin?.step(dt);
      if (this.twin?.done) this.twin = null;
      return this.count;
    }
    /** The matter inside runs by itself: it hurries, stands almost still, turns off another way, never twice the same. */
    wander(dt, think) {
      const { s, t } = this;
      if (t > this.turnAt) {
        this.turnAt = t + any(1.2, 5);
        const a = any(0, TAU),
          v = any(0.01, 0.11);
        this.course = [Math.cos(a) * v, Math.sin(a) * v, any(-0.09, 0.09)];
        s.run.to = pick([any(0.25, 0.8), any(0.8, 1.6), any(1.6, 3)]);
      }
      const soft = 1 - Math.exp(-dt * 1.1),
        pace = s.run.x + think * 2;
      this.inner += dt * pace;
      this.stream = this.stream.map((v, k) => v + (this.course[k] - v) * soft);
      this.drift = this.drift.map((v, k) => v + this.stream[k] * dt * Math.max(pace, 0.3));
    }
    /** What hangs on it goes where it goes, and only sways a little behind. */
    follow() {
      const { x, y } = this.e,
        d = [x - (this.at0?.[0] ?? x), y - (this.at0?.[1] ?? y)].map(v => v * 0.8);
      this.at0 = [x, y];
      for (const p of [...this.waves.flatMap(c => c.x ?? []), ...this.rags.flatMap(q => (q.x ? [q.x] : []))]) {
        p[0] += d[0];
        p[1] += d[1];
      }
      this.strands.follow(d);
    }
    /** Left to itself it picks what to do; when it has hold of the pointer it plays with it. */
    live(now) {
      const { grip } = this;
      if (now > this.next && !this.doing && !this.pieces.length && grip.mode === 'rest')
        this.act(
          pick(
            HABITS.filter(
              h =>
                !this.recent.includes(h) &&
                (!this.e.calm || h === 'whim') &&
                (!this.e.room || !['paws', 'hang', 'toss', 'bridge'].includes(h)),
            ),
          ),
        );
      if (grip.mode === 'hold' && grip.coat > 0.55 && now > this.tease && !this.doing) this.play(pick(GAMES.filter(g => g !== this.game)));
    }
    end(now) {
      this.reel = false;
      if (TEARS[this.doing]) this.shut = true;
      if (this.away) {
        this.away = null;
        this.kick(0.3);
      }
      for (const q of this.anchors) q.end ||= now + any(0, 0.25);
      if (this.doing === 'trap') this.tease = now + 1;
      this.doing = null;
    }
    /** Time to be one again: the pieces throw strands at each other, take hold and pull. */
    haul(now) {
      this.reel = true;
      this.until = now + REEL;
      const heart = i => this.middle(i, l => l.x);
      this.pieces.forEach((p, i) => {
        p.stuck = null;
        const others = this.pieces.map((_, j) => j).filter(j => j !== i),
          a = heart(i),
          far = j => {
            const b = heart(j);
            return Math.hypot(b[0] - a[0], b[1] - a[1]);
          },
          j = others.reduce((b, c) => (far(c) < far(b) ? c : b));
        this.strands.reach(
          'kin',
          heart(j),
          this.holdOn(j, a),
          pick([1, 2, 2]),
          { life: any(1.6, 2.6), w: any(0.06, 0.1), pull: 1, long: 2 },
          l => l.piece === i,
        );
      });
    }
    /** Places on the piece j that face p, for the strands of its neighbours. */
    holdOn(j, p) {
      const { R } = this.e,
        spots = Array.from({ length: 3 }, () => {
          const own = this.lobes.filter(l => l.piece === j),
            gap = l => Math.hypot(l.x[0] - p[0], l.x[1] - p[1]) - l.x[2] + any(0, 0.5) * R,
            l = own.reduce((a, b) => (gap(b) < gap(a) ? b : a)),
            a = Math.atan2(p[1] - l.x[1], p[0] - l.x[0]) + any(-0.5, 0.5);
          return this.fasten(l, [l.x[0] + Math.cos(a) * l.x[2] * 0.8, l.x[1] + Math.sin(a) * l.x[2] * 0.8]);
        });
      return i => ({ p: this.at(spots[i % 3]), long: 2.4 });
    }
    /** Torn off, every piece is a creature of its own: it hops about, sniffs at the pointer, sticks to it and to its neighbours, can be carried off and thrown. */
    roam(dt) {
      const { ptr, R, press } = this.e,
        now = this.t,
        home = this.shut || this.reel;
      if (!this.pieces.length) return;
      const hearts = this.pieces.map((_, i) => this.middle(i, l => l.x)),
        v = ptr && this.last ? [0, 1].map(k => (ptr[k] - this.last[k]) / dt) : [0, 0],
        fast = Math.hypot(...v) / R / (this.e.hurry ?? 1);
      this.last = ptr ? [...ptr] : null;
      this.pieces.forEach((p, i) => {
        const force = p.off.map(o => -o * (home ? 26 : p.alone ? 0.9 : 9)),
          drag = home ? 9 : p.stuck ? 7 : 2.6;
        if (home) p.stuck = null;
        else if (p.open.x > 0.6 && !p.goal) {
          const at = hearts[i];
          if (ptr) {
            const own = this.lobes.filter(l => l.piece === i),
              deep = Math.min(...own.map(l => Math.hypot(ptr[0] - l.x[0], ptr[1] - l.x[1]) - l.x[2])) / R;
            if (deep < 0.02) {
              p.touched = now;
              if (!p.stuck && (press || (fast < 2.5 && now > (p.free ?? 0))))
                p.stuck = { at: ptr.map((q, k) => q - at[k]), till: now + any(1.2, 3.2) };
              else if (!p.stuck && fast > 2.5) for (const k of [0, 1]) p.run[k] += clamp(v[k] * 0.16, -R * 1.2, R * 1.2) * dt * 20;
            }
            if (p.stuck) {
              const pull = [0, 1].map(k => ptr[k] - p.stuck.at[k] - at[k]),
                far = Math.hypot(...pull) / R;
              for (const k of [0, 1]) force[k] += pull[k] * (press ? 90 : 30);
              p.touched = now;
              if (far > (press ? 1.1 : 0.5) || (!press && now > p.stuck.till)) {
                p.stuck = null;
                p.free = now + any(0.8, 2);
                this.kick(0.12, ptr);
              }
            } // it lets go with a smack
          } else p.stuck = null;
          this.pieces.forEach((q, j) => {
            if (j === i || !q.alone) return;
            const d = [hearts[j][0] - at[0], hearts[j][1] - at[1]],
              far = Math.hypot(...d) || 1,
              gap = far / R - 0.95;
            if (gap < 0.35) for (const k of [0, 1]) force[k] += (d[k] / far) * R * (gap > 0.06 ? 1.6 : -5);
          }); // close by they pull at each other, but they do not grow together yet
          if (p.alone && !p.stuck && now > p.hop) {
            const near = ptr && Math.hypot(ptr[0] - at[0], ptr[1] - at[1]) < R * 2.6,
              a = near && Math.random() < 0.65 ? Math.atan2(ptr[1] - at[1], ptr[0] - at[0]) + any(-0.5, 0.5) : any(0, TAU),
              m = any(0.7, 2.1) * R;
            p.run[0] += Math.cos(a) * m;
            p.run[1] += Math.sin(a) * m;
            p.hop = now + any(0.7, 2.4);
            if (Math.random() < 0.5)
              this.strands.reach(
                'kin',
                [at[0] + Math.cos(a) * R * 3, at[1] + Math.sin(a) * R * 3],
                undefined,
                1,
                { goal: null, len: any(0.4, 0.9), life: any(0.8, 1.8), w: any(0.045, 0.07) },
                l => l.piece === i,
              );
          }
        }
        for (const k of [0, 1]) {
          p.run[k] += (force[k] - p.run[k] * drag) * dt;
          p.off[k] += p.run[k] * dt;
        }
        const out = Math.hypot(...p.off) / R;
        if (out > ROAM)
          for (const k of [0, 1]) {
            p.off[k] *= ROAM / out;
            p.run[k] *= 0.5;
          }
      });
      if (!home && this.pieces.some(p => now - p.touched < 0.1))
        this.until = Math.max(this.until, Math.min(now + 2.5, this.pieces[0].born + 40)); // while it is being played with it does not hurry home
    }
    /** A poke at a loose piece bursts it in two. */
    burst(at) {
      const l = this.lobeAt(at),
        i = l.piece,
        p = this.pieces[i],
        own = this.lobes.filter(q => q.piece === i);
      if (!p?.alone || own.length < SMALLEST * 2 || this.pieces.length > 5) return false;
      const m = this.middle(i, q => q.x),
        a = Math.atan2(at[1] - m[1], at[0] - m[0]) + Math.PI / 2,
        n = [Math.cos(a), Math.sin(a)],
        by = own.sort((x, y) => (x.x[0] - y.x[0]) * n[0] + (x.x[1] - y.x[1]) * n[1]),
        was = this.middle(i, q => [q.X, q.Y]),
        j = this.pieces.length;
      by.slice(Math.floor(by.length / 2)).forEach(q => {
        q.piece = j;
      });
      this.pieces.push({
        ...p,
        off: [...p.off],
        run: [...p.run],
        hop: this.t + any(0.4, 1),
        stuck: null,
        open: Object.assign(new Spring(p.open.k, p.open.z, p.open.x), { to: p.open.to }),
        steps: [[0, 1]],
        turn: p.turn,
      });
      [i, j].forEach((k, s) => {
        const q = this.pieces[k],
          now = this.middle(k, z => [z.X, z.Y]);
        for (const c of [0, 1]) {
          q.off[c] += was[c] - now[c] + (now[c] - was[c]) * 1;
          q.run[c] = p.run[c] + (s ? 1 : -1) * n[c] * this.e.R * 2.6;
        }
        q.stuck = null;
        q.free = this.t + 0.8;
      });
      this.kick(0.35, at);
      return true;
    }
    /** How far each piece has really been carried and turned. The pattern on the skin is painted by this, so it goes with the flesh and never slides over it. */
    carry() {
      const { x, y, R } = this.e,
        fit = own => {
          const n = own.length || 1,
            h = [0, 0],
            m = [0, 0];
          for (const l of own) {
            h[0] += l.X / n;
            h[1] += l.Y / n;
            m[0] += (l.x[0] + l.x[3]) / 2 / n;
            m[1] += (l.x[1] + l.x[4]) / 2 / n;
          }
          let dot = R * R * 0.02,
            cross = 0;
          for (const l of own) {
            const a = [l.X - h[0], l.Y - h[1]],
              b = [(l.x[0] + l.x[3]) / 2 - m[0], (l.x[1] + l.x[4]) / 2 - m[1]];
            dot += a[0] * b[0] + a[1] * b[1];
            cross += a[0] * b[1] - a[1] * b[0];
          }
          return { h, m, turn: Math.atan2(cross, dot) };
        },
        frame = ({ h, m }, turn) => {
          const c = Math.cos(turn),
            k = Math.sin(turn),
            dx = m[0] - x,
            dy = m[1] - y;
          return [c - 1, k, (h[0] - x - c * dx - k * dy) / R, (h[1] - y + k * dx - c * dy) / R];
        };
      const all = fit(this.lobes);
      this.whole = frame(all, 0);
      this.frames = this.pieces.map((p, i) => {
        const f = fit(this.lobes.filter(l => l.piece === i)),
          g = ease(p.open.x * 7),
          near = f.turn - (p.turn ?? 0);
        p.turn = (p.turn ?? 0) + Math.atan2(Math.sin(near), Math.cos(near));
        return { turn: p.turn * g, at: frame(f, p.turn).map((v, k) => mix(this.whole[k], v, g)) };
      });
    }
    frameOf(l) {
      return (this.pieces[l.piece] && this.frames[l.piece]?.at) || this.whole;
    }
    /** How far apart the pieces are by now. A rip strains, gives a little, sticks again, gives way. */
    open(dt, now) {
      const tearing = !!TEARS[this.doing];
      this.strain = 0;
      for (const p of this.pieces) {
        const age = now - p.born - p.late,
          stage = tearing ? (p.steps.findLast(([at]) => age >= at)?.[1] ?? 0) : 0;
        if (stage > (p.stage ?? 0) + 0.05) this.kick(0.16, [this.e.x, this.e.y]);
        p.stage = stage;
        if (tearing && stage < 1) this.strain = 1 - stage;
        p.open.to = stage === 1 ? 1 + 0.06 * Math.sin(now * 2.3 + p.spin * 9) : stage;
        if (!tearing && !this.met) p.open.k = this.slam;
        p.open.step(dt);
      }
      this.torn = Math.max(0, ...this.pieces.map(p => p.open.x));
      if (!this.shut || this.torn > 0.12) return;
      if (!this.met) {
        this.met = true;
        for (const p of this.pieces) Object.assign(p.open, { k: 60, z: 1 });
        this.kick(this.slam > 30 ? any(0.7, 1.1) : 0.15, [this.e.x, this.e.y]);
      } // the pieces meet and the shock runs out through the skin
      if (this.pieces.every(p => Math.abs(p.open.x) < 0.004)) {
        this.shut = this.met = false;
        this.pieces = [];
        this.frames = [];
        this.rags = [];
        this.ties = [];
        this.walls = [];
        this.torn = 0;
      }
    }
    /** What it does with you once it has hold of you. */
    play(game) {
      const { s, grip } = this,
        { x, y, R, ptr } = this.e;
      if (!ptr) return;
      const d = Math.hypot(ptr[0] - x, ptr[1] - y) || 1,
        to = [(ptr[0] - x) / d, (ptr[1] - y) / d];
      this.game = game;
      this.tease = this.t + any(5, 11);
      if (game === 'paw' && this.e.room) this.strands.touch(() => this.e.ptr && { p: this.e.ptr });
      else if (game === 'paw') for (const c of this.waves.slice(0, 2)) if (c.g.to < 0.5) this.swing(c);
      if (game === 'yank') {
        const m = any(1.8, 3);
        s.px.v -= to[0] * R * m;
        s.py.v -= to[1] * R * m;
        this.kick(0.2);
      } // tugs the pointer home
      if (game === 'shake') {
        const m = any(2, 3.4) * sign();
        s.px.v -= to[1] * R * m;
        s.py.v += to[0] * R * m;
        s.twist.v += any(2, 5) * sign();
      }
      if (game === 'trap' && !this.pieces.length) {
        grip.home();
        this.act('trap', { axis: Math.atan2(to[1], to[0]) + any(-0.5, 0.5) });
      }
    }

    middle(i, of) {
      const own = this.lobes.filter(l => l.piece === i);
      return [0, 1].map(k => own.reduce((sum, l) => sum + of(l)[k], 0) / (own.length || 1));
    }
    lobe(dt, l) {
      const { x, y, R, voice, ptr } = this.e,
        { s, flow } = this,
        { i } = l,
        w = (k, p) => Math.sin(flow * k + l.seed * p),
        a = i * GOLD + flow * 0.13 + s.twist.x * 0.35,
        d = i ? 0.17 + 0.53 * Math.sqrt(i / LOBES) * (0.62 + ((i * 5) % 7) * 0.095) : 0;
      const u = Math.cos(a) * d + 0.11 * w(0.61, 1) + 0.05 * w(1.13, 2.3),
        q = Math.sin(a) * d + 0.11 * w(0.53, 1.7) + 0.05 * w(1.31, 1.1);
      const nod = s.lean.x * Math.max(Math.cos(Math.atan2(q, u) - this.leanTo), 0) ** 3 * Math.min(d * 2.2, 1),
        X = (l.X = x + (u * s.tight.x + Math.cos(this.leanTo) * nod) * R),
        Y = (l.Y = y + (q * s.tight.x + Math.sin(this.leanTo) * nod) * R),
        r = (i ? 0.45 - 0.28 * d : 0.5) * R * (1 + 0.07 * w(1.3, 2)) * (i > 12 ? 0.84 : 1),
        dx = 0.11 * R * w(0.47, 0.9),
        dy = 0.11 * R * w(0.39, 1.4),
        quiver = this.strain * R * 0.014 * Math.sin(this.t * 53 + l.seed);
      const to = [
          X - dx + quiver,
          Y - dy,
          r * s.tight.x,
          X + dx,
          Y + dy + quiver,
          r * 0.94 * s.tight.x,
          (1 - Math.min(d / 0.58, 1) ** 2) * 0.1 * R,
        ],
        p = this.pieces[l.piece];
      this.flowing?.lay(to, l);
      for (const j of [0, 3]) {
        if (this.whim && !this.flowing) this.whim.warp(to, j, this.e, this.t);
        if (p) this.part(to, j, p, this.heart[l.piece]);
        this.press(to, j);
      }
      const [x0, x1, y0, y1] = this.room;
      for (const j of [0, 3]) {
        const pad = to[j + 2] * 0.94;
        to[j] = clamp(to[j], x0 + pad, x1 - pad);
        to[j + 1] = clamp(to[j + 1], y0 + pad, y1 - pad);
      } // it lies against the edge of the screen and does not push at it
      if (!l.x) l.x = Float64Array.from(to.slice(0, 6));
      const n = 2,
        k = l.stiff * (l.grab ?? 1) * (this.shut && this.slam > 30 ? 3 : p && this.doing ? 1.7 : 1);
      for (let c1 = 0; c1 < n; c1++)
        for (let j = 0; j < 6; j++) {
          l.v[j] += (((to[j] - l.x[j]) * k - l.v[j] * 1.25 * Math.sqrt(k)) * dt) / n;
          l.x[j] += (l.v[j] * dt) / n;
        }
      for (const j of [0, 3]) {
        const pad = l.x[j + 2] * 0.94;
        for (const [k1, lo, hi] of [
          [j, x0 + pad, x1 - pad],
          [j + 1, y0 + pad, y1 - pad],
        ])
          if (l.x[k1] < lo || l.x[k1] > hi) {
            l.x[k1] = clamp(l.x[k1], lo, hi);
            l.v[k1] *= -0.25;
          }
      } // the edge of the screen is a wall
      l.z = mix(l.z ?? to[6], to[6], clamp(dt * 4));
      this.frame = this.frameOf(l);
      this.add(l.x[0], l.x[1], Math.max(l.x[2], 1), l.x[3], l.x[4], Math.max(l.x[5], 1), l.z);
    }
    /** Carries one end of a lobe off with its piece: a slab with a flat wound. The crack starts at one end of it (`zip`) and runs to the other, which holds longest. */
    part(to, j, p, h) {
      const { R } = this.e,
        v = [to[j] - h[0], to[j + 1] - h[1]],
        d = Math.hypot(...v) || 1,
        whole = p.open.x,
        run = clamp(((v[0] * -p.dir[1] + v[1] * p.dir[0]) / R) * Math.sign(p.zip) + 0.5),
        z = Math.abs(p.zip),
        o = whole > 0 && z ? Math.min(Math.max(whole * (1 + z) - z * run, 0), Math.max(whole, 1)) : whole,
        c = clamp(o * 1.2),
        lim = p.tight * R,
        tight = mix(1, (lim * Math.tanh(d / lim)) / d, c),
        ca = Math.cos(this.axis),
        sa = Math.sin(this.axis),
        a = (v[0] * ca + v[1] * sa) * tight * (1 + 0.1 * c),
        b = (v[1] * ca - v[0] * sa) * tight * (1 - 0.24 * c);
      const [ex, ey] = turned([a * ca - b * sa, a * sa + b * ca], p.spin * o),
        go = p.goal
          ? [p.goal[0] - h[0], p.goal[1] - h[1]]
          : [(p.dir[0] * p.dist - p.dir[1] * p.shear) * R, (p.dir[1] * p.dist + p.dir[0] * p.shear) * R];
      to[j] = h[0] + ex + go[0] * o + p.off[0];
      to[j + 1] = h[1] + ey + go[1] * o + p.off[1];
      to[j + 2] *= 1 - 0.14 * c;
    }
    /** What a sound, a finger and a pointer close by do to the shape. */
    press(to, j) {
      const { x, y, R, voice, ptr } = this.e,
        { s } = this;
      if (voice[0] > 0.01) {
        const b = Math.atan2(to[j + 1] - y, to[j] - x),
          f =
            voice[0] *
            R *
            0.15 *
            mix(Math.cos(b * voice[1] + 0.6 * Math.sin(voice[3] * 0.13)), 0.35 + 0.5 * Math.sin(voice[3] * 0.8), voice[2]);
        to[j] += Math.cos(b) * f;
        to[j + 1] += Math.sin(b) * f;
      }
      if (this.dentAt && Math.abs(s.dent.x) > 0.01) {
        const ex = to[j] - this.dentAt[0],
          ey = to[j + 1] - this.dentAt[1],
          g = Math.hypot(ex, ey) || 1,
          f = s.dent.x * R * 0.26 * hump(g / R, 0.7);
        to[j] += (ex / g) * f;
        to[j + 1] += (ey / g) * f;
        to[j + 2] *= 1 - 0.1 * clamp(s.dent.x) * hump(g / R, 0.5);
      }
      if (this.near && ptr) {
        const ex = ptr[0] - to[j],
          ey = ptr[1] - to[j + 1],
          f = (R * 0.1) / Math.max(Math.hypot(ex, ey), R * 0.6);
        to[j] += ex * f;
        to[j + 1] += ey * f;
      }
    }
    /** Big lazy paws. A piece of the edge swells, leans over, comes down on whatever is there and sinks back. Two of them as a rule, four when it is in the mood. */
    roll(dt) {
      const { x, y, R, voice } = this.e,
        N = 9;
      for (const c of this.waves) {
        if (this.torn > 0.1) {
          c.g.to = 0;
          c.g.k = 40;
          c.at = this.t + any(0.4, 1.4);
        } else if (this.doing === 'drum') {
          const f = this.t - c.at;
          c.g.to = +(f > 0 && f % DRUM < 0.26 && Math.floor(f / DRUM) % 3 < 2);
        } else if (this.t > c.at && !(this.e.room && c.g.to < 0.5)) {
          if (c.g.to > 0.5) {
            c.g.to = 0;
            c.g.k = any(7, 13);
            c.at = this.t + any(2.5, 7);
          } else if (c.i < 2 || this.doing === 'paws') this.swing(c);
        }
        const was = c.g.x,
          g = clamp(c.g.step(dt) + 0.3 * voice[0] * Math.max(Math.sin(voice[3] * 0.6 + c.i * 2), 0), 0, 1.3),
          S = c.size;
        if (!c.g.to && was > 0.3 && c.g.x <= 0.3 && c.x) this.kick(0.24 * c.size ** 2, c.x[N]);
        if (g < 0.02) {
          c.x = null;
          continue;
        } // it lands and the skin shakes
        const a0 = c.a + this.flow * 0.13 + this.s.twist.x * 0.35,
          at = this.skinAt(a0),
          out = (at[0] - x) * Math.cos(a0) + (at[1] - y) * Math.sin(a0),
          base = (out + at[2]) / R,
          ox = at[0] - Math.cos(a0) * out,
          oy = at[1] - Math.sin(a0) * out;
        const want = span(N, f => {
          const a = a0 + c.turn * (0.08 + c.sweep * S * g) * f ** 1.3,
            d = base - c.deep + (0.12 + c.lift * S * g) * Math.sin(Math.PI * 0.5 * f);
          return [ox + Math.cos(a) * d * R, oy + Math.sin(a) * d * R];
        });
        if (!c.x) {
          c.x = want.map(p => [...p]);
          c.v = want.map(() => [0, 0]);
        }
        want.forEach((p, k) => {
          const K = mix(80, 20, k / N);
          for (const j of [0, 1]) {
            c.v[k][j] += ((p[j] - c.x[k][j]) * K - c.v[k][j] * 1.15 * Math.sqrt(K)) * dt;
            c.x[k][j] += c.v[k][j] * dt;
          }
        });
        this.flesh(
          c.x.map((p, k) => {
            const f = k / N;
            return [
              ...p,
              R * S * (0.25 * (1 - f) ** 1.4 + 0.135 * (1 - f ** 2.6 * 0.7)) * (0.12 + 0.88 * clamp(g * 1.5)),
              R * 0.07 * (1 - f),
            ];
          }),
        );
      }
    }
    /** Bored: four small paws side by side drum on the air, one after another, twice and a rest. */
    drumUp() {
      const turn = sign(),
        mid = this.near ? this.grip.way : pick([-1, 0, 1]) * any(0.7, 1.3) - Math.PI / 2;
      for (const c of this.waves) {
        Object.assign(c, {
          turn,
          sweep: 0.34,
          size: any(0.5, 0.6),
          lift: any(0.5, 0.62),
          deep: 0.2,
          a: mid + turn * (c.i - 1.5) * 0.3 - this.flow * 0.13,
          x: null,
          at: this.t + 0.3 + c.i * 0.12,
        });
        Object.assign(c.g, { to: 0, k: 90, z: 0.7 });
      }
      return DRUM * pick([3, 5, 6]) - 0.1;
    }
    /** Sends a paw up: at the pointer if it is close, otherwise anywhere. */
    swing(c) {
      const turn = sign(),
        sweep = any(0.55, 0.95),
        size = any(0.68, 0.95),
        at =
          (this.near && Math.random() < 0.7 ? this.grip.way : ((any(-1.25, 1.25) * Math.PI) / 2) * 1.35 - Math.PI / 2) -
          turn * sweep * 0.7 -
          this.flow * 0.13;
      Object.assign(c, { turn, sweep, size, a: at, lift: any(0.46, 0.74), deep: 0.36, x: null, at: this.t + any(1.6, 3.6) });
      c.g.to = 1;
      c.g.k = any(3, 6);
      c.g.z = any(0.6, 0.85);
    }

    /** The wound. First the skin stretches, then meat comes out of it, then it gives way; when the pieces close, all of it draws back into the body. */
    hold(dt) {
      const { R } = this.e,
        show = ease(this.torn * 5),
        raw = this.pieces[0]?.alone ? 1 - 0.7 * ease((this.t - this.pieces[0].born - 6) / 4) : 1; // left alone the wounds skin over
      for (const wall of this.walls)
        this.flesh(
          wall.map(({ root, w }, i) => [
            ...this.at(root),
            R * 0.2 * w * show * (0.45 + 0.55 * raw) * (i % 6 ? 1 : 0.55),
            R * 0.02,
            raw * (i % 6 ? 1 : 0.6),
            this.frameOf(root.l),
          ]),
        );
      this.raw = 0;
      for (const q of this.ties) {
        if (q.cut) continue;
        const A = this.at(q.a),
          B = this.at(q.b),
          far = Math.max(Math.hypot(B[0] - A[0], B[1] - A[1]) / R - q.rest, 0),
          jelly = q.jelly || q.most === Infinity,
          tight = q.most === Infinity ? clamp(far / 2) : clamp(far / q.most);
        if (tight === 1 && q.most !== Infinity) {
          q.cut = 1;
          const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2],
            a = Math.atan2(B[1] - A[1], B[0] - A[0]);
          for (const [root, way, from] of [
            [q.a, a, A],
            [q.b, a + Math.PI, B],
          ]) {
            const rag = this.rag(root, way, any(0.12, 0.32)),
              run = any(2, 5) * R;
            rag.len.x = far * 0.55;
            rag.x = [...M];
            rag.v = [((from[0] - M[0]) / (far * R)) * run, ((from[1] - M[1]) / (far * R)) * run];
            rag.w = q.w;
            this.rags.push(rag);
          }
          this.kick(0.06, M);
          continue;
        }
        this.sinew(A, B, {
          r: R * q.w * (jelly ? mix(0.104, 0.062, tight) : mix(0.115, 0.036, tight ** 0.8)) * show,
          foot: R * 0.09 * q.w * show,
          meat: jelly ? q.meat * ease((far - 0.25) / 0.6) : 0.95 * ease(far / 0.1),
          waist: jelly ? 0.45 * ease(far / 1.2) : 0,
          sag: q.sag,
          seed: q.seed,
          from: this.frameOf(q.a.l),
          to: this.frameOf(q.b.l),
        });
      }
      for (const q of this.rags) {
        const root = this.at(q.root),
          a = q.a + this.turnOf(q.root.l),
          L = R * q.len.step(dt);
        q.len.to = q.to * show * raw * (this.shut ? 0.2 : 1);
        const to = [root[0] + Math.cos(a) * L, root[1] + Math.sin(a) * L + q.sag * L];
        if (!q.x) q.x = [...to];
        for (const j of [0, 1]) {
          q.v[j] += ((to[j] - q.x[j]) * q.k - q.v[j] * 0.5 * Math.sqrt(q.k)) * dt;
          q.x[j] += q.v[j] * dt;
        }
        const c = [root[0] + Math.cos(a) * L * 0.6, root[1] + Math.sin(a) * L * 0.6],
          frame = this.frameOf(q.root.l);
        this.flesh(
          span(5, f => [
            ...bend(root, c, q.x, f),
            R * q.w * show * (0.1 * (1 - f) ** 0.8 + 0.012),
            R * 0.08,
            ease((f - 0.1) / 0.3) * raw,
            frame,
          ]),
        );
      }
      this.raw = 0;
      this.frame = this.whole;
    }
    /** A sinew: sleeves of skin at both ends, and the meat that has come out between them. */
    sinew(A, B, { r, foot, meat = 0, waist = 0, sag = 0, cut = 0, seed = 0, from = this.whole, to = this.whole }) {
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1,
        part = (a, b) =>
          this.chain(
            span(10, f => {
              const u = mix(a, b, f),
                e = Math.min(u, 1 - u),
                h = 4 * u * (1 - u),
                bare = ease((e - 0.06) / 0.22) * meat;
              return [
                mix(A[0], B[0], u) + Math.sin(this.t * 2.1 + seed) * h * L * 0.02,
                mix(A[1], B[1], u) + h * sag * L,
                Math.max(
                  (r * (1 + 0.5 * Math.min(meat, 0.36) - 0.5 * Math.min(bare, 0.36) - waist * hump(u - 0.5, 0.24)) +
                    foot * Math.exp(-e * 9)) *
                    (cut ? 1 - f * f : 1),
                  0.5,
                ),
                0,
                bare,
                from.map((v, k) => mix(v, to[k], u)),
              ];
            }),
          );
      if (!cut) part(0, 1);
      else {
        const left = 0.5 * (1 - ease(cut)) + 0.02;
        part(0, left);
        part(1, 1 - left);
      }
      this.raw = 0;
      this.frame = this.whole;
    }
    /** Feet on a wall: thick at the body, lean in between, spread flat where they have landed. When they let go they are drawn back in whole, nothing is left behind. */
    stick(dt) {
      const { R } = this.e;
      this.anchors = this.anchors.filter(q => q.cut < 1);
      for (const q of this.anchors) {
        if (this.t < q.born) continue;
        if (q.end && this.t > q.end) q.cut = Math.min(q.cut + dt / 0.7, 1);
        q.g = clamp(q.g + dt * 2.6);
        if (!q.root) {
          const own = this.lobes.filter(l => q.piece < 0 || l.piece === q.piece),
            gap = l => Math.hypot(l.x[0] - q.W[0], l.x[1] - q.W[1]) - l.x[2],
            l = own.reduce((a, b) => (gap(b) < gap(a) ? b : a)),
            a = Math.atan2(q.W[1] - l.x[1], q.W[0] - l.x[0]);
          q.root = this.fasten(l, [l.x[0] + Math.cos(a) * l.x[2] * 0.5, l.x[1] + Math.sin(a) * l.x[2] * 0.5]);
        }
        q.grown = clamp((q.grown ?? 0) + (q.g === 1 && !q.cut ? dt * 2.2 : -dt * 5));
        const A = this.at(q.root),
          out = ease(q.g) * (1 - ease(q.cut)),
          W = [0, 1].map(j => mix(A[j], q.W[j] - q.n[j] * R * 0.05, out)),
          far = Math.hypot(W[0] - A[0], W[1] - A[1]) / R,
          k = [-q.n[1], q.n[0]],
          foot = ease(q.grown),
          frame = this.frameOf(q.root.l);
        const waist = mix(0.12, 0.07, clamp(far / 1.4)) * q.w,
          sag = far * R * 0.1 * Math.sin(this.t * 1.6 + q.seed),
          c = [(A[0] + W[0]) / 2 + k[0] * sag, (A[1] + W[1]) / 2 + k[1] * sag],
          strain = MARBLE * ease((far - 0.45) / 0.5);
        this.flesh(
          span(10, f => [
            ...bend(A, c, W, f),
            R * (0.17 * q.w * (1 - f) ** 2.2 + waist + 0.06 * foot * ease((f - 0.72) / 0.28)) * clamp(q.g * 5),
            R * 0.05 * (1 - f),
            strain * hump(f - 0.5, 0.2),
            frame,
          ]),
        );
        if (foot > 0.02)
          this.flesh(
            span(6, f => {
              const u = (f - 0.5) * 2,
                w = R * (0.1 + q.creep) * foot;
              return [W[0] + k[0] * u * w, W[1] + k[1] * u * w, R * (0.085 * Math.sqrt(1 - 0.8 * u * u)) * foot, 0, 0, frame];
            }),
          );
      }
      this.raw = 0;
      this.frame = this.whole;
    }
    /** A tongue of the body: heavy at the root and heavy at the end; it thins in between the farther it has to go. */
    tongue(A, to, g, { tip, lean, back, taut, fat = 1 }) {
      const { R } = this.e,
        end = [mix(A[0], to[0], g), mix(A[1], to[1], g)],
        len = Math.hypot(end[0] - A[0], end[1] - A[1]),
        c = [(A[0] + end[0]) / 2 - Math.sin(back) * lean * len, (A[1] + end[1]) / 2 + Math.cos(back) * lean * len],
        waist = mix(R * 0.21, R * 0.085, clamp(len / R / 1.9));
      this.flesh(
        span(9, f => [
          ...bend(A, c, end, f),
          (R * 0.24 * (1 - f) ** 3 + waist * 4 * f * (1 - f) * 0.9 + tip * ease((f - 0.45) / 0.55) + waist * 0.35) * clamp(g * 3) * fat,
          R * 0.07 * (1 - f),
          taut * hump(f - 0.5, 0.2),
        ]),
      );
      this.raw = 0;
    }
    /** The pointer has been torn out of it. */
    mark(grip) {
      if (this.twin) return;
      grip.given = true;
      this.twin = new window.LilitTwin.Twin(this, grip);
      this.kick(0.4, [grip.x, grip.y]);
    }
    /** The window itself has been moved: the glass goes, the matter stays behind and sloshes after it. */
    slosh(dx, dy) {
      const { s } = this,
        m = 900;
      dx = clamp(dx, -m, m);
      dy = clamp(dy, -m, m);
      s.px.x -= dx * 0.8;
      s.py.x -= dy * 0.8;
      for (const l of this.lobes)
        if (l.x) {
          const w = any(0.55, 1);
          for (const j of [0, 3]) {
            l.x[j] -= dx * w;
            l.x[j + 1] -= dy * w;
          }
        }
    }
    /** The farthest point of the mass in direction a. */
    skinAt(a) {
      let best = -1e9,
        at = [this.e.x, this.e.y, 1];
      const c = Math.cos(a),
        k = Math.sin(a);
      for (const { x } of this.lobes)
        for (const j of [0, 3]) {
          const d = x[j] * c + x[j + 1] * k + x[j + 2];
          if (d > best) {
            best = d;
            at = [x[j], x[j + 1], x[j + 2]];
          }
        }
      return at;
    }

    /** The same, but it slides from one lobe to the next instead of jumping. */
    shore(a) {
      const c = Math.cos(a),
        k = Math.sin(a),
        { x, y, R } = this.e;
      let sum = 0;
      const at = [0, 0, 0];
      for (const l of this.lobes)
        for (const j of [0, 3]) {
          const w = Math.exp((((l.x[j] - x) * c + (l.x[j + 1] - y) * k + l.x[j + 2]) / R) * 14);
          sum += w;
          for (const i of [0, 1, 2]) at[i] += l.x[j + i] * w;
        }
      return at.map(v => v / sum);
    }

    /** How far a point is from the skin; below zero it is inside. */
    depth(p) {
      return Math.min(
        ...this.lobes.map(l =>
          Math.min(Math.hypot(p[0] - l.x[0], p[1] - l.x[1]) - l.x[2], Math.hypot(p[0] - l.x[3], p[1] - l.x[4]) - l.x[5]),
        ),
      );
    }
    lobeAt(p) {
      const far = l => Math.hypot(p[0] - l.x[0], p[1] - l.x[1]) - l.x[2];
      return this.lobes.reduce((a, b) => (far(b) < far(a) ? b : a));
    }
    /** What the pointer is doing to it. */
    feel(dt, e) {
      const { s, grip } = this,
        { ptr, R, voice } = e,
        last = this.was;
      if (!this.lobes[0].x) return;
      if (ptr && last) {
        const vx = (ptr[0] - last[0]) / dt,
          vy = (ptr[1] - last[1]) / dt,
          v = Math.hypot(vx, vy) / R / (e.hurry ?? 1);
        this.speed += (v - this.speed) * clamp(dt * 16);
        if (v > 0.5) this.way = Math.atan2(vy, vx);
      } else this.speed *= Math.exp(-dt * 6);
      if (!ptr && last) this.chase(last);
      this.was = ptr ? [...ptr] : null;
      const x = e.x + s.px.x,
        y = e.y + s.py.x;
      this.gap = ptr ? this.depth(ptr) / R : 9;
      this.near = this.gap < 1.15;
      const inside = this.gap < -0.02;
      this.entry = inside ? (this.entry ?? ptr) : null;
      if (
        inside &&
        this.speed > 8 &&
        Math.hypot(ptr[0] - this.entry[0], ptr[1] - this.entry[1]) > R * 0.7 &&
        grip.mode === 'rest' &&
        !this.pieces.length &&
        this.t > this.calmTill
      ) {
        this.calmTill = this.t + 1.8;
        this.act(pick(['slide', 'halves', 'peel']), { axis: this.way, at: ptr, hold: any(1.2, 2) });
        this.kick(0.5, ptr);
      } // cut across: it opens along the cut
      if (e.press && !this.pressed && ptr && this.gap < 0.25) {
        this.dentAt = [...ptr];
        s.dent.to = 1;
        this.held = 0;
      }
      if (e.press) {
        this.held += dt;
      }
      if (!e.press && this.pressed && s.dent.to) {
        s.dent.to = 0;
        this.kick(0.7, this.dentAt);
        if (this.held < PUSH) this.poked(this.dentAt);
      }
      this.pressed = e.press;
      if (e.press && ptr && s.dent.to) this.dentAt = [...ptr];
      const petting = ptr && inside && this.speed > 0.15 && this.speed < 3 && !e.press;
      this.pets = clamp(this.pets + (petting ? dt * 0.9 : -dt * 0.5));
      s.purr.to = ease(this.pets);
      const loud = voice[0];
      s.lx.to = ptr && this.near ? clamp((ptr[0] - x) / R, -0.62, 0.62) : 0.42 * Math.sin(this.flow * 0.47) * (1 - loud);
      s.ly.to = ptr && this.near ? clamp((ptr[1] - y) / R, -0.62, 0.62) : 0.38 * Math.sin(this.flow * 0.39 + 1.3) * (1 - loud);
      this.lead(dt, e); // the light inside goes where the interest is
    }
    /** Three pokes at one spot and that spot has had enough: it comes off, rolls away and crawls home. */
    poked(p) {
      const { x, y, R } = this.e;
      this.taps = [
        ...this.taps.filter(q => this.t - q.t < 1.6 && Math.hypot(q.p[0] - p[0], q.p[1] - p[1]) < R * 0.35),
        { t: this.t, p: [...p] },
      ];
      if (this.pieces.length) {
        if (!this.shut && this.burst(p)) this.taps = [];
        return;
      }
      if (this.taps.length < TAPS) return;
      this.taps = [];
      this.grip.home();
      this.act('pinch', { axis: Math.atan2(p[1] - y, p[0] - x) - Math.PI / 2, hold: any(1.3, 2.2) });
      this.kick(0.6, p);
    }
    /** The pointer has left the screen: it throws itself after it and slaps into that edge. */
    chase([px, py]) {
      const { R } = this.e,
        [x0, x1, y0, y1] = this.room,
        [, n] = [
          [px - x0, [-1, 0]],
          [x1 - px, [1, 0]],
          [py - y0, [0, -1]],
          [y1 - py, [0, 1]],
        ].reduce((a, b) => (b[0] < a[0] ? b : a));
      if (this.e.finger || this.speed < 1.2 || this.pieces.length || this.away || n[1] > 0 || this.e.room || Math.random() > 0.35) return;
      const W = this.wallAt([px, py], n);
      this.away = { n, to: [W[0] - n[0] * R * 0.8, W[1] - n[1] * R * 0.8], swing: 0, beat: 1, born: this.t };
      this.doing = 'chase';
      this.until = this.t + any(0.8, 1.4);
      this.next = this.until + any(...REST);
      this.s.px.v += n[0] * R * 5;
      this.s.py.v += n[1] * R * 5;
      this.anchor(n, W, 3, 0.3);
      for (const c of this.waves.slice(0, 2)) if (c.g.to < 0.5) this.swing(c);
    }
    /** Where the whole of it goes. It has a place of its own and does not follow the hand: only its pieces reach for it. */
    lead(dt, e) {
      const { s, grip } = this,
        { ptr, R } = e,
        go = this.away,
        [x0, x1, y0, y1] = this.room,
        inside = ([a, b], pad) => [clamp(a, x0 + pad, Math.max(x1 - pad, x0 + pad)), clamp(b, y0 + pad, Math.max(y1 - pad, y0 + pad))];
      let post = [e.x, e.y];
      if (go) {
        const age = this.t - go.born,
          w = go.swing * R * Math.sin(age * go.beat) * Math.exp(-age * 0.22);
        post = [go.to[0] - go.n[1] * w, go.to[1] + go.n[0] * w];
      }
      const held = grip.mode === 'hold' && grip.coat > 0.2,
        drag = go || !held ? 0 : LEAN,
        dx = ptr ? ptr[0] - e.x : 0,
        dy = ptr ? ptr[1] - e.y : 0,
        d = Math.hypot(dx, dy) || 1,
        pull = Math.min(d * drag, R * 0.16);
      post = inside(post, R * 0.7);
      s.px.to = post[0] - e.x + (dx / d) * pull;
      s.py.to = post[1] - e.y + (dy / d) * pull;
      s.px.step(dt);
      s.py.step(dt);
    }
    /** What the painter needs to know. */
    look({ voice, ptr }) {
      const { x, y, R } = this.e,
        { s, flow, grip } = this,
        loud = voice[0],
        small = (k, p) => [x + R * 0.55 * Math.sin(flow * k + p), y + R * 0.5 * Math.cos(flow * k * 1.3 + p * 2)],
        [a, b] = [small(0.31, 0), small(0.23, 2.4)],
        c = ease(grip.coat * 1.3 - 0.2);
      return {
        cast: [...grip.cast, ...(this.twin?.cast ?? [0, 0, 0, 0])],
        core: [x, y],
        flow: this.inner,
        drift: this.drift,
        twist: s.twist.x,
        lamps: [
          mix(x + s.lx.x * R, grip.x, c),
          mix(y + s.ly.x * R, grip.y, c),
          0.8 + 0.2 * loud + 0.2 * s.purr.x,
          ...a,
          0.34 + 0.4 * Math.max(loud, c),
          ...b,
          0.24 + 0.55 * Math.max(loud, this.torn * 0.8),
        ],
      };
    }
  }
  return { Being, HABITS: [...new Set(HABITS)], GAMES: [...new Set(GAMES)] };
})();
