/* Two of them, one on each side of a pane: this one lives on the desk, the other in the app that has just been opened. Neither can see or hear the other. Both keep to one clock, the seconds since that pane came up, and to one place on its edge, and that is enough for them to answer each other. */
window.LilitMeet = (() => {
  const { any, clamp, mix, ease, hump, pick } = window.LilitKit,
    R = 430,
    { TALL = 78 } = window.LilitKit,
    U = R / TALL;
  const UP = 330,
    ROOM = 140,
    STUN = 1.1,
    LATE = 0.45,
    LAST = 7,
    FLAT = 0.75,
    SWIFT = 0.16,
    WAIT = 1.2,
    BIN = 20000; // the place: so many points above the bottom of the pane; with less room than this to the left of it they meet on the right; seconds it stands there and stares; a thing that should have been done longer ago than that is left out; so late it is not worth setting off any more; closer to the edge than this, in R, it is pressed flat against it; seconds a step takes; seconds a word can wait until the body is free for it; both know the time of day well enough to choose the same meeting by it, in ms
  /** out: how far from the edge it keeps, from which second on, in R. does: what it does and when. bye: what it goes off with. */
  const FIRST = {
    outside: {
      out: [
        [0, 1.0],
        [4.9, 0.8],
        [5.5, 1.9],
        [9.7, 1.0],
        [10.2, 0.42],
        [12.6, 0.28],
        [13.3, 0.85],
      ],
      does: [
        [2.6, 'stare'],
        [4.7, 'touch'],
        [5.45, 'shy'],
        [6.0, 'word', 'meet'],
        [10.6, 'strike'],
        [11.0, 'strike'],
        [12.7, 'shove'],
        [13.4, 'glad'],
      ],
      life: 14.4,
      bye: ['laugh', 'swagger', 'beckon'],
    },
    inside: {
      out: [
        [0, 1.0],
        [5.3, 1.8],
        [9.9, 1.0],
        [10.4, 0.42],
        [12.6, 0.28],
        [13.4, 0.9],
      ],
      does: [
        [3.2, 'stare'],
        [5.25, 'shy'],
        [6.5, 'word', 'meet'],
        [11.5, 'strike'],
        [11.9, 'strike'],
        [12.75, 'shove'],
        [13.5, 'glad'],
      ],
      life: 14.6,
      bye: ['bird', 'laugh', 'swagger'],
    },
  };
  const LATER = [
    {
      // a knock and an answer
      outside: {
        out: [
          [0, 0.9],
          [4.0, 0.5],
          [6.6, 0.32],
          [7.6, 0.8],
        ],
        does: [
          [4.4, 'strike'],
          [4.8, 'strike'],
          [6.7, 'shove'],
        ],
        life: 8.2,
        bye: ['swagger', 'laugh'],
      },
      inside: {
        out: [
          [0, 0.9],
          [4.9, 0.5],
          [6.6, 0.32],
          [7.6, 0.8],
        ],
        does: [
          [5.5, 'strike'],
          [5.9, 'strike'],
          [6.75, 'shove'],
        ],
        life: 8.3,
        bye: ['swagger', 'gulp'],
      },
    },
    {
      // it gives the other one a fright
      outside: {
        out: [
          [0, 0.9],
          [4.2, 0.45],
          [6.2, 0.9],
        ],
        does: [
          [5.2, 'shove'],
          [5.9, 'glad'],
        ],
        life: 6.4,
        bye: ['laugh'],
      },
      inside: {
        out: [
          [0, 0.8],
          [5.3, 2.0],
        ],
        does: [
          [5.25, 'shy'],
          [6.2, 'word', 'anger'],
        ],
        life: 9.6,
        bye: ['crank', 'shake'],
      },
    },
    null,
    null, // or each of them has things of its own to do
  ];
  const met = () => {
      try {
        return +localStorage.getItem('goo.met') || 0;
      } catch {
        return 0;
      }
    },
    remember = n => {
      try {
        localStorage.setItem('goo.met', n);
      } catch {
        /* without a memory every time is the first */
      }
    };

  class Meet {
    /** Which of them they play now, or null. opened: the time of day the pane came up. */
    static choose(opened) {
      const n = met();
      remember(n + 1);
      return n ? LATER[Math.floor(opened / BIN) % LATER.length] : FIRST;
    }
    /** play: from `choose`; id: the pane, when it is outside of it; ago: seconds since that came up. */
    constructor(desk, play, { id, ago = 0, side }) {
      Object.assign(this, { desk, id, side, born: desk.t - ago, ...play[id === undefined ? 'inside' : 'outside'], done: 0, off: false });
      this.does = this.does.map(([t, ...rest]) => [t + any(-0.08, 0.08), ...rest]);
    }
    get clock() {
      return this.desk.t - this.born;
    }
    get box() {
      const { desk, id } = this;
      return id === undefined ? desk.screen : desk.windows.find(w => w.id === id)?.box;
    }
    /** Its place, as a perch. */
    get perch() {
      const { desk, id, box, clock: t } = this,
        side = (this.side ??= box[0] / U < ROOM && id !== undefined ? 'right' : 'left'),
        lo = Math.max(box[1], desk.screen[1]) + R * 0.6,
        hi = Math.min(box[3], desk.screen[3]) - R * 0.6,
        steps = this.out.filter(([at]) => at <= t),
        [at, now] = steps.at(-1),
        was = steps.at(-2)?.[1] ?? now;
      const jabs = this.does.reduce(
        (sum, [when, name]) => sum + (name === 'strike' ? 0.17 : name === 'shove' ? 0.1 : 0) * hump(t - when, 0.06),
        0,
      );
      return {
        kind: 'sit',
        id,
        side,
        f: clamp((box[3] - UP * U - lo) / Math.max(hi - lo, 1)),
        out: Math.max(mix(was, now, ease((t - at) / SWIFT)) - jabs, 0.2),
      };
    }
    /** Every moment, whatever it is doing: false once it is over. */
    mind() {
      const { desk, clock: t } = this,
        { body, stage } = desk;
      if (!body.lobes[0].x) return true;
      if (!this.box || t > this.life || (!this.off && t > LAST) || desk.grabbed) return false;
      if (!this.stunned) {
        this.stunned = true;
        body.kick(0.6);
        desk.feels('fright');
        desk.next = Math.max(desk.next, desk.t + STUN);
      }
      if (!this.off && t > STUN && ['sit', 'shock'].includes(stage) && !body.pieces.length) {
        this.off = true;
        desk.go(this.perch, 'crawl');
      }
      return true;
    }
    /** It is at its place. */
    sit() {
      const { desk, clock: t } = this,
        { body } = desk;
      if (!this.off) return;
      desk.perch = this.perch;
      const e = desk.edgeOf(desk.perch);
      while (this.does[this.done]?.[0] <= t) {
        const [when, name, more] = this.does[this.done++];
        if (t - when < LATE) this[name](e, more);
      }
      if (this.wants) this.speak();
      if (t < 5) body.leanTo = Math.atan2(-e.n[1], -e.n[0]);
    }
    stare() {
      this.desk.feels('interest');
    }
    /** One strand, slowly, to the glass. */
    touch({ p, n }) {
      this.desk.body.strands.reach('note', p, () => ({ p, n, long: 3 }), 1, { life: 1.0, w: 0.1, speed: 2.4 });
    }
    strike({ p }) {
      this.desk.body.kick(0.22, p);
      this.desk.depth.dive.ring(p, 0.8, this.id);
    }
    shove({ p }) {
      this.desk.body.kick(0.5, p);
      this.desk.depth.dive.ring(p, 1.2, this.id);
    }
    shy({ p }) {
      this.strike({ p });
      this.desk.feels('fright');
      this.desk.hands.drop();
    }
    glad() {
      this.desk.feels('charge');
    }
    word(e, about) {
      this.wants = { about, till: this.clock + WAIT };
    }
    speak() {
      const { desk, wants } = this;
      if (this.clock > wants.till) this.wants = null;
      else if (!desk.body.pieces.length && desk.tricks.play({ name: 'word', about: wants.about, now: true })) {
        this.wants = null;
        desk.hands.drop();
        desk.turn('trick');
      }
    }
    /** How far it still reaches over the edge it leans on: it draws that in once it is there. */
    get gives() {
      return R * 1.5 * (1 - ease(this.desk.age / 0.6));
    }
    /** The edge stops it, so it is pressed flat there. */
    room([x0, x1, y0, y1]) {
      const { box, side, desk } = this;
      return this.id === undefined || !box || desk.stage !== 'sit' || !this.off || desk.perch.out > FLAT
        ? [x0, x1, y0, y1]
        : side === 'left'
          ? [x0, Math.min(box[0] + this.gives, x1), y0, y1]
          : [Math.max(box[2] - this.gives, x0), x1, y0, y1];
    }
    leave() {
      const { desk } = this;
      if (desk.stage !== 'sit' || !this.off) return;
      if (desk.tricks.play({ name: pick(this.bye) })) {
        desk.hands.drop();
        desk.turn('trick');
      }
      desk.next = desk.t + any(0.5, 2);
    }
  }
  return { Meet };
})();
