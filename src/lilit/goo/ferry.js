/* You go to another desktop, and it goes with you. The old one slides away with it: it digs in and is dragged along, its front shoots out for the seam where the new one begins,
   gets hold there, and the rest is pulled after it until it snaps loose. So it always comes from the side you are going to. How far everything has slid comes in as `g`, see `feed` in desk.js. */
window.LilitFerry = (() => {
  const { TAU, clamp, mix, any, pick, ease, hump, Spring } = window.LilitKit,
    { N, lump, rope, off } = window.LilitTricks.tools,
    R = 430;
  const FEELS = 0.1,
    LATE = 0.9,
    HOLD = [2.2, 3.4],
    NEAR = 0.22,
    REST = 0.16,
    ENOUGH = 2.6,
    INSET = [0.2, 0.56],
    CLINGS = 0.86,
    LOTS = [9, 7, 6]; // seconds until it understands that it is being carried off; how far everything has slid when even the last of it lets go; how long it gets before that, in R; how close to its new place it has to be, in R, and for how long; seconds after which it is over in any case; where that is, against the width of the screen; how much of the slide the part that holds on is dragged along; the lots it goes over in when it does not go in one piece

  /** A point with weight. */
  const weight = (p, k, z) => ({
    x: [...p],
    v: [0, 0],
    k,
    z,
    to(goal, dt) {
      for (const j of [0, 1]) {
        this.v[j] += ((goal[j] - this.x[j]) * this.k - this.v[j] * 2 * this.z * Math.sqrt(this.k)) * dt;
        this.x[j] += this.v[j] * dt;
      }
    },
  });
  /** dir: the way you are going, 1 for the desktop on the right. slid: how much of the way has gone by, 0 to 1. landed: whether you are there; false again when you have thought better of it. */
  const cross = (desk, dir, { slid, landed }) => {
    const [x0, y0, x1, y1] = desk.screen,
      wide = x1 - x0,
      from = [...desk.x],
      y = clamp(from[1] + any(-1.6, 1.6) * R, y0 + R, y1 - R * 1.2),
      inset = any(...INSET) * wide,
      way = desk.fond?.ferry ?? (desk.haste < 1 ? 'cord' : pick(['cord', 'cord', 'kick', 'lots'])),
      hold = any(...HOLD),
      arch = any(0.25, 0.7) * -1,
      seam = () => (dir > 0 ? x1 - wide * slid() : x0 + wide * slid());
    const old = (x, much = CLINGS) => x - dir * wide * slid() * much,
      goal = () => [seam() + dir * inset, y],
      act = { life: Infinity, over: true, firm: 8, beats: [[FEELS, 0.16]], away: true };
    let last = 0,
      still = 0,
      done = 0;
    const time = t => {
        const dt = clamp(t - last, 0, 0.05);
        last = t;
        return dt;
      },
      over = (t, dt, c) => {
        const back = landed() === false,
          there = back ? from : goal();
        still = (landed() || back) && Math.hypot(c[0] - there[0], c[1] - there[1]) < R * NEAR ? still + dt : 0;
        done = landed() === undefined ? t : done;
        if (still > REST || t - done > ENOUGH) act.life = t;
      };

    if (way === 'cord') {
      const head = weight(from, 90, 0.62),
        tail = weight(from, 120, 0.7),
        wave = new Spring(60, 0.25);
      let free = 0,
        snap = 0;
      const tips = [-0.7, 0, 0.75].map(k => ({ up: k + any(-0.2, 0.2), deep: any(0.2, 1.2), late: any(0, 0.1), bow: any(-0.2, 0.2) }));
      return Object.assign(act, {
        shape: t => {
          const dt = time(t),
            back = landed() === false,
            far = Math.hypot(head.x[0] - tail.x[0], head.x[1] - tail.x[1]) / R;
          if (!free && !back && t > FEELS && (far > hold || slid() > LATE || landed())) {
            free = t;
            tail.k = 210;
            tail.z = 0.5;
            wave.v = 16;
            desk.body.kick(0.35, tail.x);
          }
          if (free && !snap && far < 0.8) {
            snap = t;
            desk.body.kick(0.45, [head.x[0] - dir * R, head.x[1]]);
          }
          head.to(back ? from : t < FEELS ? [old(from[0]) - dir * 0.2 * R, from[1]] : goal(), dt);
          tail.to(back ? from : free ? off(head.x, -dir * 0.1, 0) : [old(from[0]), from[1]], dt);
          wave.step(dt);
          over(t, dt, head.x);
          if (far < 0.75)
            return lump([(head.x[0] + tail.x[0]) / 2, (head.x[1] + tail.x[1]) / 2], N, t, {
              a: Math.atan2(head.v[1], head.v[0] || 1e-6),
              long: 1 + Math.min(Math.hypot(...head.v) / R / 40, 0.4),
            });
          const rises = arch * Math.min(far * 0.16, 0.55),
            lean = free ? 1 : clamp((t - FEELS) / 0.35),
            thin = Math.max(0.62 / Math.sqrt(far), 0.16),
            at = f => [
              mix(tail.x[0], head.x[0], f),
              mix(tail.x[1], head.x[1], f) +
                (rises * Math.sin(Math.PI * f) * (free ? 1 - ease((t - free) / 0.2) : 1) +
                  0.3 * wave.x * Math.sin(TAU * f * 1.5) * Math.sin(Math.PI * f)) *
                  R,
            ];
          return rope(
            at,
            f =>
              thin * (0.52 + 0.62 * Math.max(hump(f - 1, 0.3) * lean, hump(f, 0.26) * (1 - 0.8 * lean)) + 0.1 * Math.sin(f * 11 - t * 13)),
            t,
          ); // the weight of it runs over from the end that holds to the one that has got there
        },
        cords: t => {
          const out = ease((t - 0.03) / 0.16) * (1 - ease((slid() - 0.55) / 0.3));
          return out < 0.06 || landed() === false
            ? []
            : tips.map(({ up, deep, late, bow }) => {
                const p = [seam() + dir * deep * R, head.x[1] + up * R],
                  g = out * ease((t - late) / 0.12);
                return { b: [mix(head.x[0], p[0], g), mix(head.x[1], p[1], g)], w: 0.075, web: 0.3, bow };
              });
        },
      });
    }
    if (way === 'kick') {
      // it lets itself be carried off as far as the edge of the glass, is pressed flat there and kicks itself off
      const c = weight(from, 170, 0.8),
        wall = dir > 0 ? x0 + R * 0.5 : x1 - R * 0.5;
      let off_ = 0;
      return Object.assign(act, {
        shape: t => {
          const dt = time(t),
            back = landed() === false,
            x = old(from[0], 1.15),
            pressed = dir > 0 ? x < wall : x > wall;
          if (!off_ && !back && ((pressed && slid() > 0.3) || slid() > 0.72 || landed())) {
            off_ = t;
            Object.assign(c, { k: 70, z: 0.62 });
            c.v[1] -= R * 7;
            desk.body.kick(0.4, [wall, c.x[1]]);
          }
          c.to(back ? from : off_ ? goal() : [dir > 0 ? Math.max(x, wall) : Math.min(x, wall), from[1]], dt);
          over(t, dt, c.x);
          const quick = Math.hypot(...c.v) / R,
            flat = off_ ? 0 : ease(slid() * 3) * +pressed;
          return lump(c.x, N, t, {
            a: off_ ? Math.atan2(c.v[1], c.v[0] || 1e-6) : 0,
            long: off_ ? 1 + Math.min(quick / 26, 0.7) : 1 - 0.34 * flat + Math.min(quick / 40, 0.25) * (1 - flat),
          });
        },
      });
    }
    const lots = LOTS.map((n, i) => ({ n, c: weight(from, 80 - i * 8, 0.6), at: FEELS + i * any(0.07, 0.13), hop: any(5, 9) })); // one part of it after the other
    return Object.assign(act, {
      apart: [
        [0, 9, 9, 7],
        [9, 7, 16, 6],
      ],
      shape: t => {
        const dt = time(t),
          back = landed() === false;
        const all = lots.flatMap(({ n, c, at, hop }, i) => {
          const go = t > at && !back;
          if (go && !lots[i].gone) {
            lots[i].gone = true;
            c.v[1] -= R * hop;
          }
          const s = i * 2.1;
          c.to(
            back
              ? from
              : go
                ? off(goal(), Math.cos(s) * 0.36, Math.sin(s) * 0.3)
                : off([old(from[0]), from[1]], Math.cos(s) * 0.3, Math.sin(s) * 0.3),
            dt,
          );
          return lump(c.x, n, t, {
            size: 1.1,
            a: Math.atan2(c.v[1], c.v[0] || 1e-6),
            long: 1 + Math.min(Math.hypot(...c.v) / R / 30, 0.55),
          });
        });
        const [x, y_] = lots.at(-1).c.x,
          s = (lots.length - 1) * 2.1;
        over(t, dt, [x - Math.cos(s) * (back ? 0.3 : 0.36) * R, y_ - Math.sin(s) * 0.3 * R]);
        return all;
      },
    });
  };

  class Ferry {
    constructor(desk) {
      Object.assign(this, { desk, on: false, slid: 0, landed: undefined });
    }
    /** g: how far everything on the screen has slid, in points, to the left below zero. land: you are on the other desktop, 1 for the one on the right; 0: you stayed. */
    feed({ g, land }) {
      const { desk } = this;
      if (g && !this.on && Math.abs(g) > FERRY && !desk.world.apart) this.begin(-Math.sign(g));
      if (!this.on) {
        if (land) {
          this.begin(land);
          this.landed = true;
          this.slid = 1;
        }
        return;
      }
      if (g !== undefined && this.landed === undefined) this.slid = clamp((-g * this.dir) / desk.world.s[0]);
      if (land !== undefined) {
        this.landed = !!land;
        this.slid = +!!land;
      }
    }
    begin(dir) {
      const { desk } = this,
        { body, tricks, flow } = desk;
      if (!body.lobes[0].x) return;
      Object.assign(this, { on: true, dir, slid: 0, landed: undefined });
      desk.hands.drop();
      desk.grabbed = null;
      body.glue.let();
      if (body.pieces.length) body.end(body.t);
      body.doing = body.whim = null;
      for (const q of body.strands.all) q.home();
      flow.stop();
      desk.errand?.got();
      desk.meeting = desk.errand = null;
      desk.way = [];
      tricks.start('ferry', cross(desk, dir, { slid: () => this.slid, landed: () => this.landed }));
      desk.turn('trick');
      desk.feels('fright');
    }
    /** Every moment. Something else may have taken it away from here: then it is over as well. */
    mind() {
      if ((this.on && this.desk.tricks.name !== 'ferry') || this.desk.stage !== 'trick') this.on = false;
    }
  }
  const FERRY = 14; // so many points everything has to slide before it takes it seriously
  return { Ferry };
})();
