/* It gets things for you: reaches past the edge of the screen, tugs three times, each time harder, and out comes what you asked for. */
window.LilitFetch = (() => {
  const { any, clamp, mix, ease, hump, span } = window.LilitKit,
    {
      tools: { N, lump, off },
    } = window.LilitTricks,
    R = 430;
  const TUGS = [
      [0.75, 0.35],
      [1.55, 0.62],
      [2.45, 1],
    ],
    OUT = 2.52,
    LIFE = 3.7,
    REACH = 0.55,
    SPREAD = 0.5,
    PATIENCE = 7,
    CLOSE = 0.95; // when it tugs and how hard; when the thing comes free, and when it is all over; how far past the edge the strands go and how far apart, in R; seconds after which the thing is fetched without a show; how far from the edge it stands
  const strain = t =>
    TUGS.reduce((sum, [at, hard]) => sum + hard * (t < at ? hump(t - at, 0.22) : hump(t - at, at === TUGS[2][0] ? 0.05 : 0.13)), 0);

  /** The act itself. way: -1 at the left edge, 1 at the right one. */
  const haul = (desk, way, got) => {
    const c = [...desk.x],
      [x0, , x1] = desk.screen,
      edge = (way < 0 ? x0 : x1) + way * REACH * R,
      hands = span(3, k => ({ y: (k - 1.5) * SPREAD + any(-0.12, 0.12), late: any(0.05, 0.4), bow: any(-0.35, 0.35) }));
    return {
      life: LIFE,
      firm: 7,
      deed: [OUT, got],
      beats: [
        [0.75, 0.06],
        [1.55, 0.14],
        [OUT, 0.55],
      ],
      shape: t => {
        const s = strain(t),
          free = ease((t - OUT) / 0.12) * (1 - ease((t - OUT - 0.35) / 0.6));
        return lump(off(c, -way * (0.1 * ease(t / 0.5) + 0.42 * s + 0.85 * free), 0.05 * s + 0.1 * Math.sin(t * 38) * s), N, t, {
          a: 0,
          long: 1 + 0.42 * s - 0.22 * free,
          size: 1 - 0.05 * s,
        });
      },
      cords: t =>
        hands.flatMap(({ y, late, bow }) => {
          const go = ease((t - late) / 0.35),
            back = ease((t - OUT) / 0.22),
            p = go * (1 - back);
          if (p < 0.06) return [];
          const from = [c[0], c[1] + y * R * 0.5];
          return [{ b: [mix(from[0], edge, p), mix(from[1], c[1] + y * R, p)], w: 0.075, web: 0.3, bow: bow * (1 - clamp(strain(t))) }];
        }),
    };
  };

  class Errand {
    /** got: called once, when the thing is out. */
    constructor(desk, got) {
      Object.assign(this, {
        desk,
        got: () => {
          this.got = () => {};
          got();
        },
        till: desk.t + PATIENCE,
        way: desk.x[0] < (desk.screen[0] + desk.screen[2]) / 2 ? -1 : 1,
      });
    }
    /** Every moment; false once it is done with. */
    mind() {
      const { desk } = this;
      if (desk.t > this.till) {
        this.got();
        return false;
      }
      if (desk.stage !== 'sit' || desk.body.pieces.length) return true;
      if (!this.set) {
        const [, y0, , y1] = desk.screen;
        this.set = {
          kind: 'sit',
          side: this.way < 0 ? 'left' : 'right',
          f: clamp((desk.x[1] - y0 - R * 0.6) / (y1 - y0 - R * 1.2), 0.1, 0.9),
          on: desk.windows[0]?.id,
          out: CLOSE,
        };
        desk.go(this.set, 'crawl');
        return true;
      }
      if (desk.body.flowing) return true;
      desk.hands.drop();
      desk.tricks.start('haul', haul(desk, this.way, this.got));
      desk.turn('trick');
      return false;
    }
  }
  return { Errand };
})();
