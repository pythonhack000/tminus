/* How it holds on where it sits: a few strands, each with a place of its own, over the edge beside it or on the glass in front.
   The places belong to the window and travel with it. When one lets go it takes its time and feels for another. */
window.LilitHands = (() => {
  const { any, pick, hump, clamp } = window.LilitKit;
  const ROLL = 0.84,
    TIGHT = 0.14; // seconds one roll of the fingers takes; closer to the skin than this there is nothing to reach for, in R
  const SETS = {
    hang: ['rope', 'rope', 'rope'],
    face: ['star', 'star'],
    sit: ['side', 'side', 'front', 'front'],
    wall: ['side', 'side'],
    behind: ['front', 'front', 'front', 'side'],
    under: [],
  };

  class Hands {
    constructor(desk) {
      Object.assign(this, { desk, slots: [], beat: -99, beats: 0 });
    }
    take(perch) {
      const { t } = this.desk,
        turn = any(-0.4, 0.4) - Math.PI / 2;
      this.slots = SETS[
        perch.kind === 'sit' && perch.id === undefined
          ? 'wall'
          : perch.low && perch.kind !== 'hang'
            ? perch.kind === 'sit'
              ? 'behind'
              : 'under'
            : perch.kind
      ].map((kind, i, all) => ({
        kind,
        i,
        side: i % 2 ? 1 : -1,
        turn: turn + (i - (all.length - 1) / 2) * any(0.7, 1.5) + any(-0.35, 0.35),
        at: t + (kind === 'rope' ? i * 0.12 : any(0.1, 1.2)),
        q: null,
      }));
    }
    drop() {
      this.desk.body.strands.call('hold');
      this.slots = [];
    }
    /** Bored: the ones on the glass come down one after another, two rolls and a rest. */
    drum(rolls) {
      this.beat = this.desk.t;
      this.beats = rolls;
    }
    get idle() {
      return this.slots.some(h => h.kind === 'front' && h.q?.mode === 'hold');
    }
    lifted(i) {
      const f = this.desk.t - this.beat - i * 0.13,
        k = Math.floor(f / ROLL);
      return f < 0 || k >= this.beats || k % 3 === 2 ? 0 : hump((f % ROLL) - 0.2, 0.13);
    }
    /** Picks a new place for one of them; on open glass it hangs by strands that go up and to the sides, so it never stands on legs: () => { p, n } or null once the window is gone. */
    place(h, perch) {
      const { desk } = this,
        { R } = window.LilitDesk,
        long = 3,
        s =
          h.kind === 'rope'
            ? ((h.i - 1) * any(0.25, 0.5) + any(-0.1, 0.1)) * R
            : perch.low && h.kind === 'front'
              ? ((h.i - 1) * any(0.45, 0.75) + any(-0.1, 0.1)) * R
              : h.kind === 'side'
                ? h.side * any(0.95, 1.7) * R
                : h.side * any(0.12, 0.62) * R,
        deep = any(0.55, 1.05) * R,
        a = h.turn + any(-0.4, 0.4),
        d = any(1.15, 2.1) * R;
      return () => {
        if (h.kind === 'star') {
          const at = desk.spot(perch);
          return at && { p: [at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d], long };
        }
        const e = desk.edgeOf(perch);
        if (!e) return null;
        const { n, box } = e,
          k = [-n[1], n[0]],
          p = [e.p[0] + k[0] * s, e.p[1] + k[1] * s],
          j = +!k[0];
        p[j] = clamp(p[j], box[j], box[j + 2]);
        if (h.kind !== 'front') return { p, n, long };
        const back = deep * (1 - 0.45 * this.lifted(h.i));
        return { p: [p[0] - n[0] * back, p[1] - n[1] * back], long, over: perch.low && { p, n } }; // from behind it reaches over the edge
      };
    }
    step(perch) {
      const { body, t } = this.desk,
        { R } = window.LilitDesk;
      for (const h of this.slots) {
        if (h.q && h.q.mode !== 'home') continue;
        const rope = h.kind === 'rope';
        if (h.q) {
          h.q = null;
          h.at = t + (rope ? any(0.1, 0.4) : any(1.2, 5));
        }
        if (t < h.at) continue;
        const goal = this.place(h, perch),
          g = goal();
        if (!g || body.depth(g.p) < R * TIGHT) {
          h.at = t + any(0.4, 1.2);
          continue;
        }
        h.q =
          body.strands.reach('hold', g.p, goal, 1, {
            life: any(9, 26),
            pull: +rope,
            w: rope ? any(0.1, 0.15) : any(0.08, 0.14),
            aside: rope ? (h.i - 1) * 0.3 : 0,
          })[0] ?? null;
      }
    }
  }
  return { Hands };
})();
