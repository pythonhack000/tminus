/* It takes you to what burns: catches the tab by its button and pulls it open, gets over to the card and squeezes it. */
const { any, clamp, ease, hump, span } = window.LilitKit;
const { N, lump, off } = window.LilitTricks.tools;
const { U, R } = window.LilitDesk;

const TUGS = [0.62, 1.08],
  OPEN = 1.12,
  PULLED = 1.5; // when it tugs at the tab; when that gives; when the strands are home again
const HUGS = [0.7, 1.35, 2.0],
  HUGGED = 2.9,
  GIVES = 0.035; // when it squeezes the card; how long that takes in all; how much of its size the card loses
const FREE = 1.3,
  APPEARS = 1.6,
  PATIENCE = 9; // seconds it may take to get free for the tab, for the card to turn up, for all of it
const SETTLES = 0.45,
  PLACES = [0.2, 0.4, 0.6, 0.8]; // seconds until her line has pushed the cards to their places; where along the card it can sit
const ROUND = 24,
  MEET = 0.46; // points, the corners of the way round the card; how much of the way round each strand goes

/** Holds the button of a tab and pulls until it opens. */
const pull = (desk, at, open) => {
  const c = [...desk.x],
    d = Math.hypot(at[0] - c[0], at[1] - c[1]) || 1,
    way = [(at[0] - c[0]) / d, (at[1] - c[1]) / d];
  const hands = span(2, (_, k) => ({ side: k - 1, late: any(0.02, 0.16), bow: any(-0.3, 0.3) }));
  const strain = t => TUGS.reduce((sum, tug) => sum + hump(t - tug, 0.1), 0);
  return {
    life: PULLED,
    firm: 7,
    deed: [OPEN, open],
    beats: [
      [TUGS[0], 0.08],
      [OPEN, 0.4],
    ],
    shape: t =>
      lump(off(c, -way[0] * 0.3 * strain(t), -way[1] * 0.3 * strain(t)), N, t, {
        a: Math.atan2(way[1], way[0]),
        long: 1 + 0.3 * strain(t),
      }),
    cords: t => {
      const p = ease((t - 0.1) / 0.36) * (1 - ease((t - OPEN) / 0.3));
      if (p < 0.06) return [];
      return hands.map(({ side, late, bow }) => {
        const own = clamp(p - late * (1 - p));
        return {
          b: [c[0] + (at[0] - c[0]) * own - way[1] * side * 0.14 * R, c[1] + (at[1] - c[1]) * own + way[0] * side * 0.14 * R],
          w: 0.07,
          web: 0.24,
          bow: bow * (1 - clamp(strain(t))),
        };
      });
    },
  };
};

/** Lays its strands round the card and squeezes. Whoever draws the card is told when it begins. */
const hug = (desk, box, squeeze) => {
  const c = [...desk.x],
    arms = [-1, 1].map(way => ({ way, late: any(0, 0.12), reach: MEET + any(-0.07, 0.02), apart: any(0.45, 0.75) * R, wave: any(0, 9) })),
    foot = rimOf(box(), 1).at(rimOf(box(), 1).near(c)),
    d = gap(c, foot) || 1,
    close = clamp((d - CLOSE * R) / d);
  const strain = t => HUGS.reduce((sum, at) => sum + hump(t - at, 0.13), 0);
  return {
    life: HUGGED,
    firm: 6,
    deed: [HUGS[0] - 0.13, squeeze],
    beats: HUGS.map(at => [at, 0.16]),
    shape: t =>
      lump(off(c, ((foot[0] - c[0]) * close * ease(t / 0.4)) / R, ((foot[1] - c[1]) * close * ease(t / 0.4)) / R), N, t, {
        long: 1 + 0.12 * strain(t),
        size: 1 - 0.08 * strain(t),
      }),
    cords: t => {
      const rim = rimOf(box(), 1 - GIVES * strain(t)),
        back = 1 - ease((t - HUGS[2] - 0.35) / 0.45);
      return arms.flatMap(({ way, late, reach, apart, wave }) => {
        const p = ease((t - 0.05 - late) / 0.5) * back;
        if (p < 0.03) return [];
        const from = rim.near(c) + way * apart;
        return [{ w: 0.12, web: 0.3, b: rim.at(from), line: root => along(rim, root, from, way, reach, p, wave + t * 0.6) }];
      });
    },
  };
};

/** The way round a card, by the distance gone along it. */
const rimOf = ([x0, y0, x1, y1], size) => {
  const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2],
    [w, h] = [((x1 - x0) / 2) * size, ((y1 - y0) / 2) * size],
    r = Math.min(ROUND * U, w, h);
  const sides = [2 * (w - r), 2 * (h - r), 2 * (w - r), 2 * (h - r)],
    bow = (Math.PI / 2) * r,
    long = sides.reduce((sum, side) => sum + side + bow, 0);
  const at = gone => {
    let s = ((gone % long) + long) % long,
      k = 0;
    while (s > sides[k] + bow) {
      s -= sides[k] + bow;
      k += 1;
    }
    const a = (k - 1) * (Math.PI / 2), // of the way out from this side
      turned = Math.max(s - sides[k], 0) / r,
      [ow, oh] = [Math.cos(a), Math.sin(a)],
      deep = k % 2 ? w : h,
      half = sides[k] / 2,
      run = Math.min(s, sides[k]) - half;
    const [x, y] = [ow * (deep - r) - oh * run, oh * (deep - r) + ow * run];
    return [mx + x + r * Math.cos(a + turned), my + y + r * Math.sin(a + turned)];
  };
  const near = p => span(Math.ceil(long / STEP), (_, k) => k * STEP).reduce((best, s) => (gap(at(s), p) < gap(at(best), p) ? s : best), 0);
  return { long, at, near };
};
const STEP = R * 0.12,
  CLOSE = 0.42,
  WANDER = 2.6, // how near it comes to the card, in R; how far a strand strays from the rim, in points
  gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** One strand: from its root to the card and on along the rim, one way or the other. It wanders a little: a rim is held, not traced. */
const along = (rim, root, from, way, reach, p, wave) => {
  const foot = rim.at(from),
    lead = gap(root, foot),
    long = (lead + rim.long * reach) * p;
  const slack = s => WANDER * U * (Math.sin(s / R / 1.1 + wave) + 0.6 * Math.sin(s / R / 0.47 - wave * 1.7));
  return {
    long: long / R,
    at: f => {
      const s = f * long;
      if (s < lead) return root.map((v, j) => v + ((foot[j] - v) * s) / lead);
      const at = rim.at(from + way * (s - lead)),
        next = rim.at(from + way * (s - lead) + STEP),
        d = gap(at, next) || 1,
        aside = slack(s) * clamp((s - lead) / R);
      return [at[0] - ((next[1] - at[1]) / d) * aside, at[1] + ((next[0] - at[0]) / d) * aside];
    },
  };
};

/** How the card gives under the strands: the same three times. */
export const squeezed = el => {
  const from = HUGS[0] - 0.13,
    long = (HUGS[2] + 0.25 - from) * 1000;
  const frames = HUGS.flatMap(at => [
    { scale: 1, offset: ((at - 0.13 - from) * 1000) / long },
    { scale: 1 - GIVES, offset: ((at - from) * 1000) / long, easing: 'cubic-bezier(.2,1.6,.4,1)' },
  ]);
  el.animate([...frames, { scale: 1, offset: 1 }], { duration: long });
};

export class Show {
  /** find: the card, once it is on the screen; tab: the button it lies behind, or null; open: shows that place, called exactly once. */
  constructor(pocket, { find, tab, open }) {
    const { desk } = pocket;
    Object.assign(this, {
      pocket,
      desk,
      find,
      tab,
      open: () => {
        this.open = null;
        this.shown = desk.t;
        open();
      },
      born: desk.t,
      step: tab ? 'pull' : 'open',
    });
  }
  get free() {
    const { desk } = this;
    return desk.stage === 'sit' && !desk.body.pieces.length && !desk.grabbed;
  }
  /** At its upper or lower edge, whichever is seen better and nearer: at its sides it would hang half off the screen. */
  beside(id) {
    const { desk } = this,
      [, y0, , y1] = desk.screen,
      spots = ['top', 'bottom'].flatMap(side => PLACES.map(f => ({ kind: 'sit', id, side, f: f + any(-0.05, 0.05), out: 0.55 })));
    const cost = perch => {
      const [x, y] = desk.spot(perch);
      return desk.dear([x, y]) * 2 + Math.hypot(x - desk.x[0], y - desk.x[1]) / R / 6 + (y < y0 + R || y > y1 - R * 2.6 ? 9 : 0);
    };
    return spots.map(perch => [cost(perch), perch]).reduce((a, b) => (b[0] < a[0] ? b : a))[1];
  }
  start(name, act) {
    const { desk } = this;
    desk.hands.drop();
    desk.tricks.start(name, act);
    desk.turn('trick');
  }
  /** Every moment; false once it is done with. */
  mind() {
    const { desk, pocket, born } = this,
      { t } = desk;
    // The place opens whatever becomes of the show: he asked for it, and the creature may be busy.
    if (this.open && t > born + FREE + OPEN) this.open();
    if (t > born + PATIENCE) return false;
    if (desk.body.pieces.length) desk.body.until = Math.min(desk.body.until, desk.body.t); // whatever it is torn into comes home first
    if (this.step === 'pull') {
      if (!this.open || t > born + FREE) this.step = 'open';
      else if (this.free) {
        const { left, top } = pocket.root.getBoundingClientRect(),
          r = this.tab.getBoundingClientRect();
        this.start(
          'pull',
          pull(desk, [(r.left + r.width / 2 - left) * U, (r.top + r.height / 2 - top) * U], () => this.open?.()),
        );
        this.step = 'open';
        this.pulling = true;
      }
      return true;
    }
    if (this.step === 'open') {
      if (this.open && !this.pulling) this.open();
      if (this.open) return true;
      const el = this.find();
      if (!el) return t < this.shown + APPEARS;
      this.el = el;
      this.step = 'go';
      this.goAt = t + SETTLES;
      return true;
    }
    if (!this.el.isConnected) return false;
    if (this.step === 'go') {
      // Caught in the middle of one of its numbers, it breaks off: he is waiting.
      if (t < this.goAt || !['sit', 'crawl', 'shock', 'trick'].includes(desk.stage) || desk.body.pieces.length) return true;
      this.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      pocket.look();
      const id = pocket.id(this.el);
      if (!desk.windows.some(w => w.id === id)) return false;
      if (desk.stage !== 'sit' || desk.perch.id !== id || desk.perch.low) {
        desk.go(this.beside(id), 'crawl');
        desk.way = [];
      }
      this.step = 'hug';
      return true;
    }
    if (!this.free) return true;
    const id = pocket.id(this.el),
      own = desk.windows.find(w => w.id === id);
    if (!own) return false;
    this.start(
      'hug',
      hug(
        desk,
        () => own.box,
        () => squeezed(this.el),
      ),
    );
    return false;
  }
}
