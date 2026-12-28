/* Its life on the desk. It lives among the windows: sits on their edges, looks out from behind them, hangs from them on its strands, crawls over them and under them (see depth.js), stalks the pointer.
   Points of the screen come in, all the rest is counted in the units of the body. */
window.LilitDesk = (() => {
  const { TAU, clamp, mix, any, pick, sign, ease, Spring } = window.LilitKit,
    { Hands } = window.LilitHands,
    { Flow } = window.LilitFlow,
    { Tricks, round } = window.LilitTricks,
    { Glue } = window.LilitGlue,
    { Depth } = window.LilitDepth,
    { Meet } = window.LilitMeet,
    { Errand } = window.LilitFetch,
    { Ferry } = window.LilitFerry,
    Pass = window.LilitPass;
  const R = 430,
    { TALL = 78 } = window.LilitKit,
    U = R / TALL; // R in points of the screen: the shell of a small screen sets its own
  const SIDES = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] },
    PLACES = [0.08, 0.26, 0.5, 0.74, 0.92];
  const AWAY = 45,
    TYPING = 3,
    QUIET = 1.5,
    POKE = 0.3,
    TWICE = 0.45,
    KEPT = 0.42, // seconds under a finger that does not move, after which that is no poke but a wish of its own
    HUNG = 1.9,
    LETS = 1.1,
    COMES = 2.5,
    FALL = 26,
    SWING = 13; // seconds without a hand on the machine; seconds after a key during which it keeps still; seconds without a move of yours after which it dares to lie on a window; a press shorter than this is a poke; two pokes within this are a word with it; how far it can lag behind a window before it falls off; how hard it falls and how hard it is drawn back when it hangs, in R a second a second
  const THROUGH = 0.8,
    FANCY = 0.6,
    STEP = 1.6,
    REST = [3.5, 8],
    TRAIL = 2.4,
    FLOWING = ['crawl', 'stalk'],
    REACH = [1.15, 2.5]; // how often it goes through a window when it could go round its edge; how often it gets about by a trick; a place nearer than this, in R, is hardly another place; seconds of peace between two tricks; seconds of the pointer's way it remembers; how near a thing has to be to be touched from where it sits, in R
  const DOORWAY = 1.25,
    STEP_IN = 1.6; // how far from the edges of a window it goes down through it for good, and how far from there it may start, in R
  const WARMS = 5; // how fast a mood lights it up and lets it go dark again, a second
  const OVER = 5.5,
    ELSEWHERE = 9; // thrown at an edge faster than this, in R a second, it goes over it to your other screen; seconds it stays there when nobody calls it back
  const MOODS = {
    calm: {},
    fright: { tight: 0.78, shake: 1, last: [0.35, 0.6] },
    anger: { tight: 0.9, think: 1.1, glow: 0.8, last: [3, 5] },
    interest: { lean: 0.3, tight: 1.02, last: [2.6, 4.2] },
    hunger: { tight: 0.92, think: 0.5, last: [6, 9] },
    charge: { tight: 1.08, glow: 1, last: [3.5, 5] },
  };
  const FEEL = [
      [0, 0],
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ],
    BURIED = [0.4, 1.4],
    HURRY = 1.9,
    DASH = 3.4,
    UNDER = 1.3,
    LONG = 16,
    VISIT = 0.3,
    SHY = 0.45,
    TIGHT = 0.9,
    BREATH = [3.5, 8],
    BELOW = 0.24,
    DIP = 0.34,
    RIDE = [0.9, 2.2],
    SMALL = 0.5,
    STUCK = 0.8,
    FLIES = 0.03; // where it feels whether a place can be seen, in R from its middle; seconds it bears a window you have thrown over it; how fast it makes off when it is hit, how fast it runs to another of its kind or for something you want, how fast it goes where it is out of sight, against its ordinary pace; seconds after which it gives up going round; how often it goes over to a thing it cannot reach; how little it likes to lie on what you are working in; with less room than that past an edge it keeps behind it, in R; seconds it stays out of sight; how often it would rather be behind a window than on it; how often it goes down for a while in place of a trick; seconds between two leaps while the windows are spread out, and how small it gets with them; how much of the way of a flying window it is carried along at once, and how fast one has to shrink or grow to count as flying, in R at a look
  const sunken = ({ kind, id, low }) => !!low && (kind === 'face' || id === undefined); // all of it is under a window
  const STRUGGLE = 0.72,
    DOWN = 16,
    TIGHTLY = 0.5; // how often it has trouble getting out from under a window, and seconds after which it has had enough of that; how often it tries to squeeze out past the edge it is behind
  const DOCK = -1,
    CROWD = 6,
    NOOKS = [0.02, 0.97],
    WORN = [0.24, 3],
    FORGETS = 260,
    TOWED = 9; // the Dock counts as a window; so many windows from the front are looked at; how far along the side of the screen a corner is; how much less it likes a window for every time it has been there, up to so many times, and seconds in which that wears off; so many R of being dragged about on a window are worth a word
  /** What there is to touch in an app besides the buttons and corners every window has: a tab, the line you write on, a list. In points from its corner. */
  const INSIDE = {
    web: (w, h) => [
      [any(90, w * 0.6), 17],
      [w * 0.45, 50],
      [30, 50],
    ],
    term: (w, h) => [
      [any(20, 160), h - any(14, 60)],
      [any(20, w * 0.5), any(50, h * 0.8)],
    ],
    claude: (w, h) => [
      [w * 0.55, h - 60],
      [any(20, 200), any(70, h * 0.7)],
    ],
    files: (w, h) => [
      [any(20, 140), any(60, h * 0.7)],
      [any(0.3, 0.9) * w, any(90, h * 0.8)],
    ],
    chat: (w, h) => [
      [any(30, 200), any(80, h * 0.8)],
      [w * 0.6, h - 28],
    ],
  };
  const inUnits = ([x, y, w, h]) => [x * U, y * U, (x + w) * U, (y + h) * U];
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) / R,
    free = ({ doing, pieces, grip }) => !pieces.length && grip.mode === 'rest' && doing !== 'pinch';

  class Desk {
    /** haste: how long it stays in one place, 1 on a desk, less where you look in for a minute. lazy: how much it minds a long way. deep: how fond it is of going through the glass. tilt: where down is, when what it lives on is held in a hand. */
    constructor(body) {
      this.hands = new Hands(this);
      this.flow = new Flow(body);
      this.tricks = new Tricks(this);
      this.flow.snap = (p, reach) => this.snap(p, reach);
      body.glue = new Glue(this);
      this.way = [];
      this.fierce = 0;
      this.trail = [];
      this.trickAt = any(3, 6);
      Object.assign(this, {
        body,
        x: [0, 0],
        v: [0, 0],
        windows: [],
        perch: null,
        stage: 'born',
        since: 0,
        t: 0,
        out: 0,
        indoors: false,
        sunk: null,
        next: 0,
        huntAt: any(9, 18),
        lookAt: any(4, 7),
        mood: 'calm',
        until: 0,
        past: [],
        angle: 0,
        spin: 0,
        pokes: [],
        falls: [],
        first: null,
        busy: false,
        haste: 1,
        lazy: -0.03,
        deep: 1,
        tilt: 0,
        hand: null,
        glow: 0,
        think: 0,
        buried: 0,
        hitAt: -9,
        told: null,
      });
      this.depth = new Depth(this);
      this.ferry = new Ferry(this);
      this.world = { s: [1280, 832], top: 33, p: null, b: 0, i: 0, k: 99, w: null, full: false, apart: false };
      this.wide = new Map();
      this.far = 1;
      this.known = new Map();
      this.towed = 0;
    }
    /** s: size of the screen, top: height of the menu bar, p: the pointer, b: buttons held, i: seconds since the last touch of any kind, k: since the last key, finger: it is a finger and not a pointer, full: something fills the whole screen, apart: all windows are flying apart, or lie spread out side by side, w: windows front to back, [id, x, y, width, height, kind of app, how round it is, name of the app] each, dock: how high the Dock stands. g and land: the whole desktop slides away for another, see ferry.js. Only what has changed has to be named. */
    feed(news) {
      Object.assign(this.world, news);
      if (news.g !== undefined || news.land !== undefined) this.ferry.feed(news);
      if (news.w && !this.world.apart) this.wide = new Map(news.w.map(([id, , , w]) => [id, w]));
      if (
        news.w &&
        this.world.apart &&
        this.windows.some(({ id, box }) => {
          const w = news.w.find(q => q[0] === id);
          return w && Math.abs(w[3] * U - box[2] + box[0]) > FLIES * R;
        })
      )
        this.flown = this.t;
      if (news.w)
        this.depth.shuffle(() => {
          this.windows = [
            ...(this.world.dock && !this.world.apart
              ? [[DOCK, this.world.s[0] * 0.3, this.world.s[1] - this.world.dock, this.world.s[0] * 0.4, this.world.dock]]
              : []),
            ...this.world.w,
          ].map(([id, x, y, w, h, app, round, name]) => ({
            id,
            app,
            round: round ?? undefined,
            name,
            box: [x * U, y * U, (x + w) * U, (y + h) * U],
          }));
        });
    }
    get screen() {
      const { s, top } = this.world;
      return [0, top * U, s[0] * U, s[1] * U];
    }
    get typing() {
      return this.world.k < TYPING;
    }
    get age() {
      return this.t - this.since;
    }
    turn(stage) {
      if (!FLOWING.includes(stage)) this.flow.leave();
      if (stage !== 'trick') this.tricks.leave();
      if (stage !== 'dive') {
        this.depth.dive.leave();
        this.sunk = null;
      }
      this.depth.forced = false;
      this.stage = stage;
      this.since = this.t;
    }
    feels(mood) {
      this.mood = mood;
      this.until = this.t + any(...(MOODS[mood].last ?? [1e9, 1e9]));
    }
    topAt([x, y]) {
      return this.windows.find(({ box: [a, b, c, d] }) => x > a && x < c && y > b && y < d);
    }

    /** The point of the edge a perch belongs to and the way out from it. The edge of the screen is held from the inside. */
    edgeOf({ id, side, f }) {
      const all = this.screen,
        own = id === undefined ? all : this.windows.find(w => w.id === id)?.box;
      if (!own) return null;
      const n = SIDES[side].map(c => (id === undefined ? -c : c)),
        i = +!SIDES[side][1],
        a = Math.max(own[i], all[i]),
        b = Math.min(own[i + 2], all[i + 2]),
        s = b - a < R * 1.3 ? (a + b) / 2 : mix(a + R * 0.6, b - R * 0.6, f),
        e = own[side === 'top' || side === 'left' ? 1 - i : 3 - i];
      return { p: i ? [e, s] : [s, e], n, box: own };
    }
    /** The nearest edge that can be seen within so many R of a point: the place on it and the way it runs. */
    snap(p, reach) {
      const [x0, y0, x1, y1] = this.screen;
      let best = reach * R,
        got = null;
      if (Math.abs(p[1] - y0) < best) {
        best = Math.abs(p[1] - y0);
        got = { p: [clamp(p[0], x0, x1), y0], along: 0 };
      }
      for (const {
        id,
        box: [a, b, c, d],
      } of this.windows.slice(0, CROWD)) {
        const q = [clamp(p[0], a, c), clamp(p[1], b, d)],
          gaps = [q[0] - a, c - q[0], q[1] - b, d - q[1]],
          i = gaps.indexOf(Math.min(...gaps)),
          j = +(i > 1),
          side = [a, c, b, d][i];
        q[j] = side;
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (l >= best || q[0] < x0 || q[0] > x1 || q[1] < y0 || q[1] > y1) continue;
        const inner = [...q];
        inner[j] += (i % 2 ? -1 : 1) * R * 0.06;
        if (this.topAt(inner)?.id !== id) continue;
        best = l;
        got = { p: q, along: j ? 0 : Math.PI / 2 };
      }
      return got;
    }
    /** The way to a perch along things that stick out: round the edges of its own window, over the gap, round the edges of the other. Straight across the glass if that is a long way round. */
    route(from, to) {
      const goal = this.spot(to),
        box = q => q.kind !== 'face' && this.windows.find(w => w.id === q.id)?.box,
        a = far(this.spot(from) ?? goal, this.x) < 2 && box(from),
        b = box(to),
        way = [],
        [x0, y0, x1, y1] = this.screen,
        round_ = (own, p, q) => round(own, R * 0.52).turns(p, q);
      if (a && b && from.id === to.id) way.push(...round_(a, this.x, goal));
      else {
        let x = this.x;
        if (a) {
          const p = round(a, R * 0.52).near(goal);
          way.push(...round_(a, x, p), p);
          x = p;
        }
        if (b) {
          const p = round(b, R * 0.52).near(x);
          way.push(p, ...round_(b, p, goal));
        }
      }
      const all = [this.x, ...way, goal],
        long = all.slice(1).reduce((s, p, k) => s + far(p, all[k]), 0);
      return way.every(([x, y]) => x > x0 + R * 0.2 && x < x1 - R * 0.2 && y > R * 0.3 && y < y1 - R * 0.2) &&
        long < far(goal, this.x) * 1.8 + 2.5
        ? way.filter(p => far(p, this.x) > 0.6 && far(p, goal) > 0.5)
        : [];
    }
    /** Where its middle is on a perch. */
    spot(perch) {
      if (perch.kind === 'face') {
        const w = this.windows.find(q => q.id === perch.id);
        return w && [mix(w.box[0], w.box[2], perch.f), mix(w.box[1], w.box[3], perch.g)];
      }
      const e = this.edgeOf(perch);
      return (
        e &&
        (perch.kind === 'hang'
          ? [e.p[0] + Math.sin(this.angle) * this.hangs(perch) * R * this.far, e.p[1] + Math.cos(this.angle) * this.hangs(perch) * R * this.far]
          : [e.p[0] + e.n[0] * perch.out * R * this.far, e.p[1] + e.n[1] * perch.out * R * this.far])
      );
    }
    /** How far below its edge it hangs, in R: when it lets itself down it begins above it. */
    hangs({ rope, from }) {
      return from === undefined ? rope : mix(-2, rope, ease((this.t - from) / LETS));
    }
    /** How much of a place is taken away from it by windows that stand in front. */
    covered(perch, at) {
      const over = this.depth.above({ ...perch, low: false });
      return over.length ? FEEL.filter(([u, v]) => over.includes(this.topAt([at[0] + u * R, at[1] + v * R])?.id)).length / FEEL.length : 0;
    }
    /** What it costs to lie on the window you are at. A shell that knows what is written there has its own. */
    dear([x, y]) {
      const own = this.windows.find(w => w.id !== DOCK);
      return own ? (FEEL.filter(([u, v]) => this.topAt([x + u * R, y + v * R]) === own).length / FEEL.length) * SHY : 0;
    }
    /** Where to spread out something so many units wide and high: at p, unless the shell knows a better place, or null when it knows there is none. */
    clear(p) {
      return p;
    }
    /** Places only the shell knows of, where it is in nobody's way. */
    nooks() {
      return [];
    }
    /** Every place it could be at now, and the one it fancies. near: rather close by; rather: the window it would like best; only: no other window will do, and it keeps off the face of that one; up: not below one. */
    choose({ near = 0, rather, only, up } = {}) {
      const { p, i } = this.world,
        ptr = p && p.map(v => v * U),
        [x0, y0, x1, y1] = this.screen,
        all = [],
        on = this.windows.find(w => w.id !== DOCK)?.id,
        low = () => Math.random() < BELOW,
        tight = ([a, b, c, d]) => ({ top: b - y0, left: a - x0, right: x1 - c }),
        sunk = this.past.filter(sunken).length,
        fits = ([x, y]) => x > x0 + R * 0.28 && x < x1 - R * 0.28 && y > y0 + R * 0.55 && y < y1 - R * 0.75;
      const angle = this.angle;
      this.angle = 0;
      const add = (perch, love = 0) => {
        const at = this.spot(perch);
        if (!at || !fits(at)) return;
        if (perch.kind !== 'face' && perch.id !== undefined) {
          const { p: e, n } = this.edgeOf(perch);
          if (this.topAt([e[0] - n[0] * R * 0.12, e[1] - n[1] * R * 0.12])?.id !== perch.id) return;
        }
        const under = sunken(perch);
        if (under && this.topAt(at)?.id !== (perch.id ?? perch.on)) return;
        const again = this.past.filter(q => q.kind === perch.kind && q.side === perch.side && q.id === perch.id).length;
        all.push([
          perch,
          any(0, 1) +
            love -
            again * 0.45 -
            far(at, this.x) * (near ? 0.3 : this.lazy) -
            (!near && far(at, this.x) < STEP ? 0.6 : 0) -
            (ptr && far(ptr, at) < 1.7 ? 0.8 : 0) +
            (perch.id !== undefined && perch.id === rather ? 0.6 : 0) -
            this.worn(perch.id) -
            (under ? 0.05 + sunk * 0.4 : this.dear(at) * (perch.low ? 0.4 : 1)) -
            this.covered(perch, at) * 1.4,
        ]);
      };
      this.windows
        .slice(0, CROWD)
        .filter(({ id }) => only === undefined || id === only)
        .forEach(({ id, box }) => {
          const past = tight(box),
            roomy = this.depth.roomy(id);
          for (const f of PLACES) {
            for (const side of ['top', 'left', 'right']) {
              const tight = id !== DOCK && past[side] < R * TIGHT;
              add(
                roomy && (tight || (id !== DOCK && low()))
                  ? { kind: 'sit', id, side, f, low: true, out: any(0.3, 0.52) }
                  : { kind: 'sit', id, side, f, out: any(0.5, 0.72) },
                tight ? -0.6 : 0.15,
              );
            }
            add({ kind: 'hang', id, side: 'bottom', f, low: roomy && low(), rope: any(1.2, 2.1) });
            if (!this.typing && only === undefined) add({ kind: 'hang', id, side: 'top', f, rope: any(1.3, 2.4) }, -0.3);
          }
          if (i > QUIET && only === undefined)
            for (let k = 0; k < 3; k++) add({ kind: 'face', id, f: any(0.1, 0.9), g: any(0.12, 0.88) }, -0.05);
          if (!this.typing && !up && only === undefined && id !== DOCK && roomy)
            for (let k = 0; k < 3; k++) add({ kind: 'face', low: true, id, f: any(0.08, 0.92), g: any(0.1, 0.9) }, 0.1);
        });
      if (only === undefined || !all.length)
        for (const f of PLACES) {
          for (const side of ['left', 'right']) add({ kind: 'sit', side, f, on, out: any(0.52, 0.7) }, -0.15);
          add({ kind: 'hang', side: 'top', f, on, rope: any(1.2, 2.3) }, -0.15);
          if (!this.typing && !up && only === undefined && on !== undefined) {
            add({ kind: 'sit', side: pick(['left', 'right']), f, on, low: true, out: any(0.52, 0.7) }, 0.1);
            add({ kind: 'hang', side: 'top', f, on, low: true, rope: any(1.2, 2.3) }, 0.1);
          }
        }
      if (only === undefined && !up)
        for (const f of NOOKS)
          for (const side of ['left', 'right']) add({ kind: 'sit', side, f, on, nook: true, out: any(0.42, 0.55) }, 0.12);
      if (only === undefined) for (const perch of this.nooks()) add(perch, 0.1);
      this.angle = angle;
      return all.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    }

    /** What it has seen often is dull, what it has not been on yet draws it. */
    worn(id) {
      return id === undefined ? 0 : Math.min(this.known.get(id) ?? 0, WORN[1]) * WORN[0];
    }
    wear(dt) {
      for (const [id, n] of this.known)
        if (n < 0.05) this.known.delete(id);
        else this.known.set(id, n * Math.exp(-dt / FORGETS));
    }

    /** Sets off for another place: along the ground, by a throw of its strands, or simply lets itself drop. */
    go(perch = this.choose(), how) {
      this.hands.drop();
      const hole = how !== 'on' && !this.body.pieces.length && this.depth.hole(perch);
      if (hole && Math.random() < THROUGH) {
        this.perch = perch;
        this.way = [];
        const act = !this.body.flowing && Pass.choose(this, hole, perch);
        if (act) {
          this.tricks.start(...act);
          return this.turn('trick');
        }
        this.turn('dive');
        return this.depth.dive.begin(hole.at, hole.under, hole.down, hole.id);
      }
      const doors = this.depth.way(this.x, perch);
      this.way = doors.length ? doors : this.perch && this.spot(perch) ? this.route(this.perch, perch) : [];
      this.perch = perch;
      this.buried = 0;
      this.past = [...this.past, perch].slice(-5);
      this.angle = 0;
      const to = this.spot(perch),
        d = far(to, this.x),
        under = to[1] - this.x[1] > R && Math.abs(to[0] - this.x[0]) < R * 2 && perch.kind === 'sit' && perch.side === 'top';
      if (!how && !doors.length && Math.random() < FANCY && this.tricks.play({ to: perch })) return this.turn('trick');
      this.turn(doors.length || how === 'on' ? 'crawl' : (how ?? (under && Math.random() < 0.5 ? 'drop' : 'crawl')));
      if (this.stage === 'drop') this.v[1] = -R * 2.4;
    }
    settle(power = 0.22) {
      if (this.wants) {
        this.lookAt = this.t + 0.4;
        this.after = this.wants;
        this.wants = null;
      }
      this.turn('sit');
      this.trickAt = Math.max(this.trickAt, this.t + any(...REST) * this.haste);
      this.next = this.t + (this.typing ? any(30, 70) : any(9, 24)) * this.haste;
      const { body, perch } = this;
      if (perch.id !== undefined) this.known.set(perch.id, (this.known.get(perch.id) ?? 0) + 1);
      if (perch.nook) this.told = 'corner';
      this.hands.take(perch);
      body.s.lean.to = 0;
      body.kick(power);
      if (perch.kind === 'hang') {
        const e = this.edgeOf(perch);
        if (e) {
          this.angle = clamp(Math.atan2(this.x[0] - e.p[0], Math.max(this.x[1] - e.p[1], R * 0.3)), -1.1, 1.1);
          this.spin = clamp(this.v[0] / R / perch.rope, -3, 3);
        }
      }
    }
    pull(dt, to, k, z) {
      for (const j of [0, 1]) {
        this.v[j] += ((to[j] - this.x[j]) * k - this.v[j] * 2 * z * Math.sqrt(k)) * dt;
        this.x[j] += this.v[j] * dt;
      }
    }

    /** It pours itself along: see flow.js. Torn apart it stays where it is until it has grown together, or the front would leave without the rest. */
    creep(dt, to, pace = 1, more = 0) {
      this.body.s.lean.to = 0;
      if (this.body.pieces.length) {
        this.flow.leave();
        this.since += dt;
        this.v = this.v.map(v => v * Math.exp(-dt * 6));
        return false;
      }
      const there = this.flow.step(dt, to, pace, more),
        m = this.flow.middle();
      for (const j of [0, 1]) {
        this.v[j] = (m[j] - this.x[j]) / Math.max(dt, 0.001);
        this.x[j] = m[j];
      }
      return there;
    }
    crawl(dt) {
      const to = this.spot(this.perch);
      if (!to) return this.fright();
      const at = this.flow.on && !this.flow.leaving ? this.flow.head : this.x;
      if (this.age > LONG) {
        this.way = [];
        this.depth.forced = false;
      }
      const [door] = this.way;
      if (door?.gate !== undefined) {
        if (far(at, door) < 0.4 && this.depth.through(door, dt)) this.way.shift();
      } else while (this.way.length && this.way[0].gate === undefined && far(at, this.way[0]) < 0.7) this.way.shift();
      const legs = [...this.way, to],
        more = legs[0].gate === undefined ? legs.slice(1).reduce((s, p, k) => s + far(p, legs[k]), 0) : 0,
        pace = this.meeting || this.errand || this.rush ? DASH : this.mood === 'fright' ? HURRY : this.depth.lost > 0.5 ? UNDER : 1;
      if (this.creep(dt, legs[0], pace, more) && legs.length === 1) this.settle(0.14);
    }
    /** Straight through the glass, and on to where it was going. */
    dive(dt) {
      const through = this.depth.dive.step(dt);
      if (through === null) return this.fright();
      if (!through) return;
      const { sunk } = this;
      this.go(this.perch, 'on');
      sunk?.([...this.x]);
    }
    /** Lets go of everything it was in the middle of. */
    recover() {
      this.tricks.act = null;
      this.flow.stop();
      this.body.flowing = null;
      for (const l of this.body.lobes) l.grab = 1;
      this.fright();
    }
    /** One of its numbers: see tricks.js. */
    trick(dt) {
      const over = this.tricks.step(),
        m = this.flow.middle();
      for (const j of [0, 1]) {
        this.v[j] = (m[j] - this.x[j]) / Math.max(dt, 0.001);
        this.x[j] = m[j];
      }
      if (over === null) return this.fright();
      if (!over) return;
      if (this.meeting?.off) return this.go(this.meeting.perch, 'on');
      const { act } = this.tricks;
      if (act.on) return this.go(act.on, 'on');
      this.perch = act.then ?? this.perch;
      this.trickAt = this.t + any(...REST) * this.haste;
      const at = this.spot(this.perch);
      if (at && far(at, this.x) < HUNG * 0.8) {
        this.settle(0.1);
        if (act.burst && Math.random() < act.burst) this.body.act('tear');
      } else this.go(this.choose({ near: 1 }), 'crawl');
    }
    drop(dt) {
      const to = this.spot(this.perch);
      if (!to) return this.fright();
      this.v[1] += FALL * R * dt;
      this.v[0] += ((to[0] - this.x[0]) * 5 - this.v[0]) * (1 - Math.exp(-dt * 6));
      for (const j of [0, 1]) this.x[j] += this.v[j] * dt;
      this.body.leanTo = Math.PI / 2;
      this.body.s.lean.to = clamp(this.v[1] / R / 30, 0, 0.4);
      if (this.v[1] > 0 && this.x[1] >= to[1]) {
        this.x[1] = to[1];
        this.v = [0, this.v[1] * 0.12];
        this.settle(0.8);
      }
    }
    /** Thrown by the hand it flies and bounces off the edges of the screen until it has had enough. */
    fly(dt) {
      const [x0, y0, x1, y1] = this.screen,
        lo = [x0 + R * 0.7, y0 + R * 0.7],
        hi = [x1 - R * 0.7, y1 - R * 0.7];
      this.v[1] += FALL * 0.45 * R * dt;
      for (const j of [0, 1]) {
        this.v[j] *= Math.exp(-dt * 0.9);
        this.x[j] += this.v[j] * dt;
        if (this.x[j] < lo[j] || this.x[j] > hi[j]) {
          if (Math.abs(this.v[j]) > R * OVER && this.beyond?.()) {
            this.out = this.t + ELSEWHERE;
            return;
          }
          this.x[j] = clamp(this.x[j], lo[j], hi[j]);
          if (Math.abs(this.v[j]) > R * 2) {
            this.body.kick(0.55, [this.x[0] + (j ? 0 : Math.sign(this.v[0]) * R), this.x[1] + (j ? Math.sign(this.v[1]) * R : 0)]);
          }
          this.v[j] *= -0.52;
        }
      }
      this.body.leanTo = Math.atan2(this.v[1], this.v[0]);
      this.body.s.lean.to = clamp(Math.hypot(...this.v) / R / 34, 0, 0.4);
      if (this.age > 0.5 && (Math.hypot(...this.v) < R * 2.6 || this.age > 2.2)) {
        this.told = 'tossed';
        if (Math.random() < 0.5) this.feels('anger');
        this.go(this.choose({ near: 1 }));
      }
    }
    /** What it held on to is gone. */
    fright(mood = 'fright') {
      this.hands.drop();
      for (const q of this.body.strands.all) q.home();
      this.feels(mood);
      this.turn('shock');
      this.wake = any(0.4, 0.75);
    }
    shock(dt) {
      this.v[0] *= Math.exp(-dt * 5);
      this.v[1] += (R * 4 - this.v[1]) * (1 - Math.exp(-dt * 4));
      for (const j of [0, 1]) this.x[j] += this.v[j] * dt;
      if (this.age > this.wake) this.go(this.choose({ near: 1 }));
    }

    /** The hunt: it creeps up in rushes, freezes, wriggles and leaps on the pointer. */
    hunt() {
      this.feels('hunger');
      this.hands.drop();
      this.set = 0;
      this.turn('stalk');
    }
    stalk(dt) {
      const p = this.prey;
      if (!p || this.age > 8 || this.typing || this.world.b) return this.giveUp();
      const d = far(p, this.x);
      if (this.set) {
        this.v = this.v.map(v => v * Math.exp(-dt * 12));
        this.x[0] += Math.sin(this.t * 34) * R * 0.012;
        this.body.s.tight.to = 0.84;
        this.body.leanTo = Math.atan2(p[1] - this.x[1], p[0] - this.x[0]);
        this.body.s.lean.to = -0.2;
        if (d > 3.4) this.set = 0;
        else if (this.t > this.set) {
          this.set = 0;
          this.side = Math.atan2(this.x[1] - p[1], this.x[0] - p[0]) + any(-0.7, 0.7);
          this.body.strands.at = 0;
          this.body.strands.burst = 4;
          this.stay = any(1.8, 4);
          this.turn('pounce');
        }
        return;
      }
      if (d < 2.5) {
        this.set = this.t + any(0.35, 0.8);
        return;
      }
      const k = 1 - 2.2 / d;
      this.creep(dt, [mix(this.x[0], p[0], k), mix(this.x[1], p[1], k)], d > 6 ? 2 : 1.35);
    }
    pounce(dt) {
      const p = this.prey;
      if (!p || this.world.b || this.typing) return this.giveUp();
      const reach = this.age < 0.5 ? 0.75 : 1.0,
        to = [p[0] + Math.cos(this.side) * R * reach, p[1] + Math.sin(this.side) * R * reach];
      this.body.leanTo = this.side + Math.PI;
      this.body.s.lean.to = this.age < 0.35 ? 0.55 : 0.12;
      this.pull(dt, to, this.age < 0.4 ? 95 : 30, 0.55);
      if (this.age > this.stay || far(p, this.x) > 3.2) this.giveUp(far(p, this.x) > 3.2);
    }
    giveUp(lost) {
      this.huntAt = this.t + any(28, 75);
      if (lost && Math.random() < 0.5) this.feels('anger');
      else if (this.mood === 'hunger') this.mood = 'calm';
      this.set = 0;
      this.go();
    }

    /** The hand on it: a press that moves carries it along, and it can be thrown. */
    carry(ptr) {
      const { world, body, t } = this,
        down = !!(world.b & 1);
      if (down && !this.down && ptr && body.depth(ptr) < 0)
        this.grabbed = { at: [...ptr], off: [this.x[0] - ptr[0], this.x[1] - ptr[1]], t };
      if (down && !this.down && !ptr && this.hand && body.depth(this.hand) < 0) this.flinch();
      this.down = down;
      if (!down) {
        if (this.stage === 'carried') {
          if (Math.hypot(...this.v) > R * 7) this.turn('fly');
          else this.go(this.choose({ near: 1 }));
        } else if (this.grabbed && t - this.grabbed.t < POKE) this.poked();
        this.grabbed = null;
        return;
      }
      const { grabbed } = this;
      if (grabbed && !grabbed.kept && this.stage !== 'carried' && ptr && far(ptr, grabbed.at) < 0.2 && t - grabbed.t > KEPT) {
        grabbed.kept = this.kept = true;
        body.kick(0.6, ptr);
      }
      if (this.grabbed && this.stage !== 'carried' && !this.tricks.act?.turns && ptr && far(ptr, this.grabbed.at) > 0.32 && !body.pieces.length) {
        this.hands.drop();
        this.turn('carried');
      }
    }
    /** You hit it through the window it is under: it darts off below. */
    flinch() {
      this.body.kick(0.7, this.hand);
      this.hitAt = this.t;
      this.told = 'hit';
      this.feels('fright');
      if (this.stage === 'sit' && !this.body.pieces.length) this.go(this.choose(), 'crawl');
    }
    carried(dt, ptr) {
      if (ptr) this.pull(dt, [ptr[0] + this.grabbed.off[0], ptr[1] + this.grabbed.off[1]], 60, 0.6);
    }
    poked() {
      const { t } = this;
      this.pokes = [...this.pokes.filter(q => t - q < 5), t];
      this.v[1] += R * 3;
      const [a, b] = this.pokes.slice(-2);
      if (this.pokes.length > 5) {
        this.pokes = [];
        this.feels('anger');
        this.body.act('tear');
      } else if (b - a < TWICE) this.called = true;
      else this.touched = true;
    }

    /** What has happened to the desk since the last time. */
    notice() {
      const first = this.windows.find(w => w.id !== DOCK)?.id ?? null;
      if (first !== this.first) {
        if (this.first !== null && this.stage === 'sit' && !this.busy && Math.random() < 0.5) {
          this.rather = first;
          this.next = Math.min(this.next, this.t + any(1, 4));
        }
        this.first = first;
      } // you have gone to another window: it may come along
    }
    sit(dt, ptr) {
      const { t, body, world, perch } = this;
      if (perch.kind === 'hang') {
        this.spin += ((-SWING / perch.rope) * Math.sin(this.angle - this.tilt) - this.spin * 0.55) * dt;
        if (t > (this.push ?? 0)) {
          this.push = t + any(2, 6);
          this.spin += any(0.5, 1.7) * sign();
        }
        this.angle += this.spin * dt;
      }
      const at = this.spot(perch);
      if (!at) {
        this.told = 'fell';
        return this.fright();
      }
      const lag = far(at, this.x);
      if (world.b & 1 && !this.down && lag > 0.05) {
        this.towed += lag * dt * 8;
        if (this.towed > TOWED) {
          this.towed = 0;
          this.told = 'drag';
        }
      } else this.towed *= Math.exp(-dt);
      if (world.apart) return this.ride(dt, at, lag);
      if (lag > HUNG) {
        this.falls = [...this.falls.filter(q => t - q < 20), t];
        body.kick(0.5, at);
        return this.fright(this.falls.length > 2 ? 'anger' : 'fright');
      }
      this.pull(dt, at, 58, 0.58); // pulled out from under it
      if (body.lobes[0].x) this.hands.step(perch);
      if (this.meeting) return this.meeting.sit();
      if (this.errand) return;
      if (this.busy || this.down) {
        this.next = Math.max(this.next, t + 2);
        return;
      }
      const own = sunken(perch);
      if (this.depth.lost < 0.6) {
        this.buried = 0;
        if (!own) this.downAt = 0;
      } else {
        this.buried ||= t + (own ? any(...BREATH) * this.haste : any(...BURIED));
        if (t > this.buried) {
          if (own && free(body) && this.stuck(t)) return;
          if (!own) {
            this.told = 'buried';
            this.feels(Math.random() < 0.5 ? 'anger' : 'fright');
          } else if (this.downAt) this.told = 'out';
          return this.go(this.choose({ up: true }), 'crawl');
        }
      } // you have thrown a window over it, or it has been down there long enough
      if (perch.id !== undefined && perch.kind !== 'face') {
        const { p, n } = this.edgeOf(perch);
        if (this.topAt([p[0] - n[0] * R * 0.12, p[1] - n[1] * R * 0.12])?.id !== perch.id) this.next = Math.min(this.next, t + 1);
      }
      if (this.typing && perch.kind === 'face') this.next = Math.min(this.next, t); // the edge got covered; or you are writing and it sits on the text
      ptr = this.hand;
      if (ptr && this.mood === 'calm') {
        const d = far(ptr, this.x);
        if (d < 2.6 && d > 1.1 && body.speed < 0.05 && t > (this.asked ?? 0)) {
          this.asked = t + any(7, 16);
          body.leanTo = Math.atan2(ptr[1] - this.x[1], ptr[0] - this.x[0]);
          this.feels('interest');
        }
      } // you stopped close by
      if (world.i > 9 && t > (this.drumAt ?? 0) && this.hands.idle) {
        this.hands.drum(pick([3, 5, 6]));
        this.drumAt = t + any(10, 22);
      }
      if (!free(body) || this.rush) return; // on its way to show him something it starts nothing of its own
      if (t > this.trickAt && !this.typing) {
        this.trickAt = t + 1;
        if ((Math.random() < DIP * this.deep && this.dip()) || (perch.low && Math.random() < TIGHTLY && this.tries(['wedge']))) return;
        if (this.tricks.play()) {
          this.hands.drop();
          body.s.lean.to = 0;
          return this.turn('trick');
        }
      }
      if (t > this.lookAt && !this.typing) {
        if (this.after) {
          this.study(this.after);
          this.after = null;
          this.lookAt = t + any(5, 9);
        } else this.look();
        if (this.stage !== 'sit') return;
      }
      if (ptr && t > this.huntAt && !this.typing && world.i < AWAY && far(ptr, this.x) < 14) this.hunt();
      else if (t > this.next && !this.typing) {
        this.go(this.choose({ rather: this.rather }));
        this.rather = undefined;
      }
    }
    tries(name) {
      if (!this.tricks.play({ name })) return false;
      this.hands.drop();
      this.body.s.lean.to = 0;
      this.turn('trick');
      return true;
    }
    /** It has been under the glass long enough and wants out. That is not so easy: it pounds, squeezes, runs about below. After a while it just comes up. */
    stuck(t) {
      this.downAt ||= t;
      if (this.typing || t - this.downAt > DOWN * this.haste || Math.random() > STRUGGLE) return false;
      this.buried = t + any(0.8, 2.4);
      return this.tries(['shove', 'grope', 'burrow', 'knock', 'mole'].sort(() => any(-1, 1)));
    }
    /** Another of its kind has turned up behind a pane: see meet.js. opened: the time of day that happened; ago: seconds since then. */
    meets({ opened, ...where }) {
      const play = Meet.choose(opened);
      if (play) this.meeting = new Meet(this, play, where);
    }
    /** Opens something for you: see fetch.js. where: the box its window is going to have, when that is known, in points. */
    fetch(got, where) {
      if (this.gone || this.ferry.on) return got();
      this.errand = new Errand(this, got, where && inUnits(where));
    }
    born([id, ...box]) {
      this.errand?.born(id, inUnits(box));
    }
    /** All the windows have come loose at once: whatever it was doing, it grabs the one it is on. */
    loosened() {
      const { x, perch, body } = this,
        own = this.windows.find(w => w.id === perch?.id) ?? this.topAt(x) ?? this.windows.find(w => w.id !== DOCK),
        holds = own && this.stage === 'sit' && perch.id === own.id;
      if (own && !holds) {
        const [a, b, c, d] = own.box;
        this.perch = { kind: 'face', id: own.id, f: clamp((x[0] - a) / (c - a), 0.1, 0.9), g: clamp((x[1] - b) / (d - b), 0.1, 0.9) };
      }
      this.hands.drop();
      this.errand?.got();
      this.grabbed = this.meeting = this.errand = null;
      this.turn('sit');
      this.hands.take(this.perch);
      this.rode = null;
      body.kick(0.55);
      this.feels('fright');
      this.next = this.t + any(...RIDE);
    }
    /** It flies along on its window, gets as small as that, and leaps from one to the next while they lie there side by side. */
    ride(dt, at, lag) {
      const { rode, perch, body } = this;
      this.rode = { perch, at, far: this.far };
      if (rode?.perch === perch) {
        const d = at.map((v, k) => (v - rode.at[k]) * STUCK),
          k = this.far / rode.far;
        this.x = this.x.map((v, j) => v + d[j]);
        for (const l of body.lobes)
          for (const j of [0, 3]) for (const i of [0, 1]) l.x[j + i] = this.x[i] + (l.x[j + i] + d[i] - this.x[i]) * k;
      }
      this.pull(dt, at, lag > 0.3 ? 420 : 160, 0.8);
      this.hands.step(this.perch);
      if (this.t > this.next && lag < 0.3 && free(this.body) && !this.down) {
        this.go(this.choose({ near: 1 }));
        this.next = this.t + any(...RIDE);
      }
    }
    /** Lets itself down from the top of the screen. */
    arrive() {
      this.perch = { kind: 'hang', side: 'top', f: any(0.3, 0.8), rope: any(1.3, 2), from: this.t };
      this.angle = 0;
      this.gather();
      this.shift(this.spot(this.perch));
      this.settle();
    }
    /** Whether the edges of the screen are open to it: while it is away, and for as long after that as some of it is still on the way in. */
    comes(away) {
      const { t, screen } = this;
      if (away) this.awayAt = t;
      return away || (t - this.awayAt < COMES && this.body.lobes.some(({ x }) => x && (x[0] < screen[0] || x[0] > screen[2] || x[1] < 0 || x[1] > screen[3])));
    }
    /** Nobody sees it: it may be in one lump at once, however far it was drawn out. */
    gather() {
      for (const l of this.body.lobes)
        if (l.x)
          for (const j of [0, 3]) {
            const d = [0, 1].map(k => l.x[j + k] - this.x[k]),
              near = Math.min((R * 0.5) / (Math.hypot(...d) || 1), 1);
            for (const k of [0, 1]) l.x[j + k] = this.x[k] + d[k] * near;
          }
    }
    /** All of it to another place, as it is. */
    shift(to) {
      const d = to.map((v, k) => v - this.x[k]);
      for (const l of this.body.lobes)
        if (l.x)
          for (const j of [0, 3]) {
            l.x[j] += d[0];
            l.x[j + 1] += d[1];
          }
      this.x = [...to];
      this.v = [0, 0];
    }
    /** Back after a film: it comes up through the window where it went away, or lets itself down from the top. */
    back() {
      const { was } = this,
        w = was && this.topAt(was),
        { lobes } = this.body,
        { dive } = this.depth;
      if (!w || w.id === DOCK || !dive.fits(w.box, was)) return this.arrive();
      this.shift(was);
      for (const l of lobes) {
        l.low = new Set([w.id]);
        l.sunk = l.sink = 1;
      }
      this.perch = {
        kind: 'face',
        id: w.id,
        f: (was[0] - w.box[0]) / (w.box[2] - w.box[0]),
        g: (was[1] - w.box[1]) / (w.box[3] - w.box[1]),
      };
      this.turn('dive');
      dive.begin(was, [], false, w.id);
    }
    /** Down through a window and out of this place: gone(at) is told where. If it is not over that window yet it goes there first. now: it leaves off in the middle of a number. false: ask again. */
    sink(id, gone, now) {
      const { x, body, perch, stage } = this,
        w = this.windows.find(q => q.id === id),
        stuck = this.grabbed || this.busy || this.meeting || this.errand || this.ferry.on || body.pieces.length;
      if (!w || this.gone || stuck || (stage !== 'sit' && !(now && stage === 'trick'))) return false;
      const all = this.screen,
        lo = [0, 1].map(k => Math.max(w.box[k], all[k]) + DOORWAY * R),
        hi = [0, 1].map(k => Math.min(w.box[k + 2], all[k + 2]) - DOORWAY * R);
      if (lo[0] > hi[0] || lo[1] > hi[1]) return false;
      const to = x.map((v, k) => clamp(v, lo[k], hi[k])),
        [f, g] = [0, 1].map(k => (to[k] - w.box[k]) / (w.box[k + 2] - w.box[k]));
      if (far(to, x) > STEP_IN && !(perch.kind === 'face' && perch.id === id)) {
        this.go({ kind: 'face', id, f, g }, 'crawl');
        return false;
      }
      this.hands.drop();
      this.perch = { kind: 'face', low: true, id, f, g };
      this.turn('dive');
      this.depth.dive.begin(to, [id], true, id);
      this.sunk = gone;
      return true;
    }
    /** Back in this place, up through the window that lies there. */
    rise(at) {
      Object.assign(this, { was: at, indoors: false, out: 0, gone: true });
    }
    /** Back in this place at full speed. v: units a second. */
    burst(at, v) {
      Object.assign(this, { indoors: false, out: 0, gone: false });
      this.flow.stop();
      this.body.flowing = null;
      for (const l of this.body.lobes) {
        l.low = new Set();
        l.sunk = l.sink = 0;
      }
      this.shift(at);
      this.turn('fly');
      this.v = [...v];
      this.body.kick(0.6);
    }
    /** Down through the window it is on, and up again a while later somewhere else. */
    dip() {
      const { perch, x } = this,
        w = [this.topAt(x), this.windows.find(q => q.id === perch.id), ...this.windows].find(
          q => q && q.id !== DOCK && this.depth.roomy(q.id),
        );
      if (!w || perch.low) return false;
      const [a, b, c, d] = w.box,
        to = {
          kind: 'face',
          low: true,
          id: w.id,
          f: clamp((x[0] + any(-2, 2) * R - a) / (c - a), 0.1, 0.9),
          g: clamp((x[1] + any(-1, 2.2) * R - b) / (d - b), 0.1, 0.9),
        };
      if (!this.depth.hole(to)) return false;
      this.trickAt = this.t + any(...REST) * this.haste;
      this.go(to);
      return true;
    }
    /** Things worth a touch: the buttons and corners of windows, their titles, the bar on top, the pointer lying still. Each of them stays where it is on its window. */
    things() {
      const { i, top } = this.world,
        all = this.screen,
        own = this.windows
          .slice(0, CROWD)
          .filter(w => w.id !== DOCK)
          .flatMap(({ id, app }) => {
            const spot = (u, v, n) => () => {
                const w = this.windows.find(q => q.id === id);
                return w && { p: [w.box[u < 0 ? 2 : 0] + u * U, w.box[v < 0 ? 3 : 1] + v * U], n, id };
              },
              [a, b, c, d] = this.windows.find(q => q.id === id).box.map(v => v / U);
            return [
              spot(any(16, 58), 17),
              spot((c - a) * any(0.35, 0.65), 16),
              spot(0, 1, [0, -1]),
              spot(-1, 1, [1, 0]),
              spot(-1, -1, [0, 1]),
              spot(1, -1, [-1, 0]),
              spot((c - a) * any(0.1, 0.9), 1, [0, -1]),
              spot(1, (d - b) * any(0.1, 0.9), [-1, 0]),
              spot(-1, (d - b) * any(0.1, 0.9), [1, 0]),
              spot((c - a) * any(0.15, 0.85), (d - b) * any(0.2, 0.8)),
              ...(INSIDE[app]?.(c - a, d - b) ?? []).map(([u, v]) => spot(u, v)),
            ];
          });
      const x = any(all[0], all[2]);
      return [
        ...own.filter(f => {
          const g = f(),
            q = [g.p[0] - (g.n?.[0] ?? 0) * 6, g.p[1] - (g.n?.[1] ?? 0) * 6];
          return this.topAt(q)?.id === g.id && q[1] > all[1];
        }),
        () => ({ p: [x, top * U], n: [0, 1] }),
        ...(this.ptr && i > 1.5 ? [() => this.ptr && { p: this.ptr }] : []),
      ];
    }
    /** Looks round for something to touch from where it is; now and then it goes over to a thing that is farther off. */
    look() {
      const { t, body } = this;
      if (sunken(this.perch)) {
        this.lookAt = t + any(5, 12);
        return;
      }
      const all = this.things().map(at => ({ at, d: far(at().p, this.x) })),
        close = all.filter(({ at, d }) => d > REACH[0] && d < REACH[1] && body.depth(at().p) > R * 0.15);
      this.lookAt = t + any(5, 12);
      if (close.length && Math.random() < 0.75) return this.study(pick(close).at);
      const off = all.filter(({ d }) => d > REACH[1] && d < 9);
      if (off.length && Math.random() < VISIT) {
        const { at } = pick(off),
          p = at().p,
          a = any(0, TAU),
          [x0, y0, x1, y1] = this.screen,
          to = [
            clamp(p[0] + Math.cos(a) * R * 1.7, x0 + R * 0.8, x1 - R * 0.8),
            clamp(p[1] + Math.sin(a) * R * 1.7, y0 + R * 0.8, y1 - R * 0.8),
          ],
          w = this.topAt(to);
        if (w) {
          this.wants = at;
          this.go({ kind: 'face', id: w.id, f: (to[0] - w.box[0]) / (w.box[2] - w.box[0]), g: (to[1] - w.box[1]) / (w.box[3] - w.box[1]) });
        }
      }
    }
    study(at) {
      const { body, t } = this,
        g = at();
      if (!g) return;
      this.feels('interest');
      body.leanTo = Math.atan2(g.p[1] - this.x[1], g.p[0] - this.x[0]);
      body.strands.touch(at);
      this.next = Math.max(this.next, t + 5 * this.haste);
    }

    step(dt) {
      this.t += dt;
      this.wear(dt);
      const { body, world, t } = this,
        [x0, y0, x1, y1] = this.screen,
        at = world.p?.map(v => v * U) ?? null,
        ptr = at && this.depth.hides(at) ? null : at;
      this.hand = at;
      if (this.stage === 'born') this.arrive();
      this.ferry.mind();
      const away = !!world.full || t < this.out || (this.indoors && !!body.lobes[0].x); // before its first frame it has no body yet to be away with
      if (away !== !!this.gone && !this.ferry.on) {
        this.gone = away;
        this.hands.drop();
        this.tricks.leave();
        for (const q of body.strands.all) q.home();
        if (this.gone) {
          this.errand?.got();
          this.meeting = this.errand = null;
          this.was = [...this.x];
          this.turn('sit');
          this.exit = world.full ? [this.x[0] < x1 / 2 ? x0 - R * 1.8 : x1 + R * 1.8, this.x[1]] : this.x.map((v, j) => v + Math.sign(this.v[j]) * (Math.abs(this.v[j]) > R * OVER ? 4 : 1) * R);
        } else if (body.lobes.some(({ x: l }) => l && l[0] > x0 - R && l[0] < x1 + R && l[1] > y0 - R && l[1] < y1 + R)) this.go(this.choose({ near: 1 }), 'crawl');
        else {
          this.flow.stop();
          body.flowing = null;
          this.back();
        }
      } // a film or a talk fills the screen: it slips out over the side and waits there
      if (this.indoors && this.gone && this.x[0] < x1 + R * 3) {
        this.exit = [x1 + R * 6, y0 + R];
        this.shift(this.exit);
      } // it is in its other place, and none of it may be seen here
      if (world.apart !== !!this.loose) {
        this.loose = world.apart;
        if (this.loose && !this.gone) this.loosened();
      }
      if (world.apart && t - this.flown < 0.05 && this.stage !== 'sit' && !this.gone) this.loosened();
      const own = world.apart && this.windows.find(w => w.id === this.perch?.id),
        size = own ? clamp((own.box[2] - own.box[0]) / U / (this.wide.get(own.id) ?? 1e9), SMALL, 1) : 1;
      this.far += (size - this.far) * (1 - Math.exp(-dt * 16));
      this.prey = at;
      if (ptr && (!this.trail.length || far(ptr, this.trail.at(-1).p) > 0.06)) this.trail.push({ p: ptr, t });
      while (this.trail[0]?.t < t - (world.i < 6 ? TRAIL + world.i : TRAIL)) this.trail.shift();
      if (this.gone && !this.ferry.on) this.creep(dt, this.exit, 2.4);
      else {
        if (this.meeting && !this.meeting.mind()) {
          this.meeting.leave();
          this.meeting = null;
        }
        if (this.errand && !this.meeting && !this.errand.mind()) this.errand = null;
        this.notice();
        this.carry(ptr);
        this[this.stage](dt, ptr);
      }
      if (t > this.until) this.mood = 'calm';
      const m = MOODS[this.mood],
        { s } = body;
      if (!this.set) s.tight.to = m.tight ?? 1;
      if (this.stage === 'sit') s.lean.to = m.lean ?? 0;
      const shake = m.shake ? R * 0.016 * Math.sin(t * 86) : 0,
        lively = this.stage === 'sit' || this.stage === 'pounce';
      this.fierce += (+(this.mood === 'anger' || this.mood === 'hunger') - this.fierce) * (1 - Math.exp(-dt * 4));
      const warms = 1 - Math.exp(-dt * WARMS);
      this.glow += ((m.glow ?? 0) - this.glow) * warms;
      this.think += ((m.think ?? 0) - this.think) * warms;
      this.ptr = ptr;
      this.depth.step(dt);
      return {
        x: this.x[0] + shake,
        y: this.x[1],
        R,
        ptr,
        px: U,
        hurry: 2.4,
        finger: !!world.finger,
        press: !!(world.b & 1) && !!this.grabbed,
        think: this.think,
        glow: this.glow,
        fierce: this.fierce,
        auto: lively && !m.shake && !this.busy && !this.meeting && !this.errand && !this.depth.hidden,
        calm: this.typing,
        room:
          this.comes(!!this.gone || this.ferry.on)
            ? [-9 * R, x1 + 9 * R, -9 * R, y1 + 9 * R]
            : this.meeting
              ? this.meeting.room([x0, x1, 0, y1])
              : [x0, x1, 0, y1],
      };
    }
  }
  return { Desk, R, U };
})();
