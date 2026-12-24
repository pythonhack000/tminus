/* It grows its own code: two strands climb out of it wound about each other, with rungs of meat between them. Half way through its life the ladder opens from the far end like a zip and shuts again.
   A finger or the pointer that passes over it turns it, and it runs on by itself. */
(() => {
  const { STAY, tools } = window.LilitTricks,
    { TALL: POINTS = 78, TAU, clamp, mix, any, sign, ease, hump, span } = window.LilitKit,
    { N, lump, rise, gone, onTop } = tools,
    R = 430;
  const LONG = POINTS < 50 ? [3.4, 6.4] : [2.8, 4.6], // R from the body to the tips: the least that still reads as a ladder, and the most
    WIDE = 0.86,
    TURN = 3.1, // R along the axis for one turn
    GROOVE = 2.45, // the strands do not face each other squarely: one groove is wide and the other narrow
    RUNG = 0.36,
    STEP = 0.12,
    THICK = 0.15,
    TILT = 0.13, // it is seen a little from above, so the turns are open rings and no zigzag
    SLEEK = -0.22, // keeps its skin however thin it is
    MEAT = 1,
    PASSES = -0.5, // from here on a strand is painted over the other one
    GROWS = 2.1,
    SHUTS = 1.7,
    SPIN = 1.25,
    TOUCH = 2.1, // how near its axis a finger has to be, in R
    WHIRL = 9; // the fastest it can be spun, in radians a second

  STAY.helix = desk => {
    const [x0, y0, x1, y1] = desk.screen,
      from = [desk.x[0], clamp(desk.x[1], y0 + R, y1 - R)],
      up = onTop(desk) ? -1 : from[1] - y0 > y1 - from[1] ? -1 : 1,
      room = (up < 0 ? from[1] - y0 : y1 - from[1]) / R - 0.5,
      long = Math.min(LONG[1], room);
    if (long < LONG[0] || from[0] - x0 < R * 1.1 || x1 - from[0] < R * 1.1) return null;
    const life = any(8.6, 9.8),
      ends = life - SHUTS,
      opens = GROWS + 0.9,
      closes = opens + 2.5,
      way = sign(),
      beads = Math.floor((long - 0.7) / RUNG);
    let last = 0,
      angle = any(0, TAU),
      spin = -SPIN * way,
      lean = 0,
      seen = null;
    /** What your finger does to it. */
    const feel = t => {
      const dt = clamp(t - last, 0, 0.05),
        p = desk.ptr,
        along = p ? ((p[1] - from[1]) * up) / R : -1,
        near = p && along > 0.3 && along < long + 0.6 && Math.abs(p[0] - from[0]) < TOUCH * R;
      last = t;
      if (!dt) return;
      if (near && seen) spin += clamp((p[0] - seen[0]) / R / WIDE / dt, -WHIRL, WHIRL) * -up * 0.09;
      seen = near ? [...p] : null;
      spin += (-SPIN * way - spin) * (1 - Math.exp(-dt * 0.7));
      angle += spin * dt;
      lean += ((near ? clamp((p[0] - from[0]) / R, -1, 1) * 0.5 : 0) - lean) * (1 - Math.exp(-dt * 2.2));
    };
    const grown = (t, m) => rise(t, 0.15 + m * 0.18, GROWS + m * 0.18) * gone(t, ends + m * 0.12, life - 0.1),
      /** The axis sways like a weed under water, more the farther out. */
      axis = (s, t) => {
        const f = s / long;
        return [from[0] + R * f * f * (lean + 0.2 * Math.sin(t * 0.8 + f * 1.6) * long * 0.28), from[1] + up * s * R];
      },
      apart = (s, t) => {
        const front = mix(long + 0.9, long * 0.42, rise(t, opens, opens + 1.5) * gone(t, closes, closes + 1.4));
        return ease((s - front) / 1.1);
      };
    /** Strand m at s: [x, y, how near it is to you, from -1 to 1]. */
    const strand = (m, s, t) => {
      const [x, y] = axis(s, t),
        a = (TAU / TURN) * s * way + angle + m * GROOVE,
        w = WIDE * ease(s / 0.75),
        o = apart(s, t),
        side = m ? 1 : -1,
        z = Math.sin(a) * (1 - o);
      return [x + R * mix(Math.cos(a) * w, side * (w + 0.34 * o + 0.1 * Math.sin(t * 1.7 + s * 2 + m)), o), y + R * TILT * z * ease(s / 0.75), z];
    };
    const thick = (s, top, z, t) =>
      R *
      THICK *
      (1 + 0.2 * z) *
      Math.sqrt(clamp((top - s) / 0.5 + 0.03)) *
      (1 + 0.8 * (1 - ease(s / 0.6))) *
      (1 + 0.2 * hump(((s - t * 1.5) % 2.4) + (s < t * 1.5 ? 2.4 : 0) - 1.2, 0.24));

    const paint = (t, body, stays = 1) => {
      const front = body.over[body.FRONT],
        tops = [0, 1].map(m => grown(t, m) * long * stays);
      Object.assign(front, {
        rim: 1.2,
        drop: 10,
        frame: body.whole,
        raw: SLEEK,
      });
      for (const m of [0, 1]) {
        const top = tops[m];
        if (top < 0.1) continue;
        const run = span(Math.ceil(top / STEP), f => {
          const s = f * top;
          const [x, y, z] = strand(m, s, t);
          return {
            z,
            at: [x, y, thick(s, top, z, t), 0.12 * R * z, SLEEK, body.whole],
          };
        });
        body.chain(run.map(q => q.at));
        let arc = [];
        for (const { z, at } of [...run, { z: -1 }]) {
          if (z > PASSES) arc.push([...at, ease((z - PASSES) / 0.9)]);
          else {
            front.flesh(arc);
            arc = [];
          }
        }
        front.free = 1;
      }
      const reach = Math.min(...tops);
      for (let k = 0; k < beads; k++) {
        const s = 0.62 + k * RUNG,
          on = ease((reach - s - 0.25) / 0.7);
        if (on <= 0.02) continue;
        const ends = [0, 1].map(m => strand(m, s, t)),
          mid = [0, 1].map(j => (ends[0][j] + ends[1][j]) / 2),
          o = apart(s, t);
        ends.forEach((p, m) => {
          const loose = [p[0] + (m ? -1 : 1) * R * 0.36, p[1] + R * 0.07 * Math.sin(t * 2.4 + k + m * 2)],
            to = [0, 1].map(j => mix(p[j], mix(mid[j], loose[j], o), on)),
            w = R * 0.074 * mix(0.6, 1, on);
          body.chain([
            [p[0], p[1], w * 1.5, 0, m === k % 2 ? MEAT : SLEEK, body.whole],
            [(p[0] + to[0]) / 2, (p[1] + to[1]) / 2, w, 0, m === k % 2 ? MEAT : SLEEK, body.whole],
            [to[0], to[1], w * mix(1, 1.45, o), 0, m === k % 2 ? MEAT : SLEEK, body.whole],
          ]);
        });
      }
      body.raw = 0;
    };
    return {
      life,
      clean: true,
      slow: 0.7,
      firm: 5,
      turns: true,
      beats: [
        [opens, 0.12],
        [closes + 1.3, 0.18],
        [life - 0.15, 0.2],
      ],
      shape: t => {
        feel(t);
        const out = grown(t, 0),
          beat = 0.035 * Math.sin(t * 3.1);
        return lump(from, N, t, {
          size: mix(1, 0.7, out) + beat * out,
          a: TAU / 4,
          long: mix(1, 0.9, out),
        });
      },
      paint,
    };
  };
})();
