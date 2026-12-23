/* What it does with the depth of the desk: it goes round an edge, under the glass and out again. Which of its lumps lie under the window says `veil`; the ink shows those as a bulge. See depth.js. */
(() => {
  const { STAY, tools } = window.LilitTricks,
    { TAU, clamp, mix, any, pick, ease, hump } = window.LilitKit,
    { N, far, between, off, lump, rope, fat, ledge } = tools,
    R = 430;
  const CHASE = 1.0,
    DASH = [9, 0.45],
    TURN = 6.5,
    OUT = 1.0; // how close to your pointer it keeps under the glass, in R; how fast it runs from a blow, in R a second, and how long; how sharply it can turn; seconds it takes to come up
  const own = desk => {
    const w = desk.windows.find(q => q.id === desk.perch.id);
    return w &&
      desk.windows
        .slice(0, desk.windows.indexOf(w))
        .every(({ box: [a, b, c, d] }) => a > w.box[2] || c < w.box[0] || b > w.box[3] || d < w.box[1])
      ? w
      : null;
  };
  const seen = ([x0, y0, x1, y1], [a, b, c, d], pad) => [
      Math.max(x0, a) + pad * R,
      Math.max(y0, b) + pad * R,
      Math.min(x1, c) - pad * R,
      Math.min(y1, d) - pad * R,
    ],
    holds = ([x0, y0, x1, y1], p) => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1;
  /** The places at the edges of a window where it can come out. */
  const exits = (desk, id, but) =>
    ['top', 'left', 'right', 'bottom']
      .filter(s => s !== but)
      .flatMap(side =>
        [0.2, 0.5, 0.8].map(f => ({
          id,
          side,
          f: f + any(-0.12, 0.12),
          ...(side === 'bottom' ? { kind: 'hang', rope: any(1.2, 1.6) } : { kind: 'sit', out: any(0.44, 0.62) }),
        })),
      )
      .filter(q => {
        const p = desk.spot(q),
          room = seen(desk.screen, desk.screen, 0.3);
        return p && holds(room, p);
      });

  Object.assign(STAY, {
    /** Sews along an edge: every stitch goes out past it, and the next one comes back on the other side of the glass. */
    stitch(desk) {
      const w = desk.perch.kind === 'sit' && own(desk),
        l = w && ledge(desk);
      if (!l || l.room < 3.4 || !holds(desk.screen, l.put(0, 1.05))) return null;
      const pitch = any(1.45, 1.8),
        turns = Math.min(Math.floor((l.room - 0.4) / pitch), 5),
        wide = any(0.72, 0.9),
        life = 0.5 + turns * 0.8,
        at = s => l.put(s * pitch, wide * Math.cos(TAU * s) + 0.06),
        way = t => turns * mix(clamp(t / life), ease(t / life), 0.4),
        long = t => 0.06 + 0.62 * Math.sin(Math.PI * clamp(t / life)) ** 0.5,
        place = (f, t) => clamp(way(t) + (f - 0.5) * long(t), 0, turns);
      return {
        life,
        id: w.id,
        then: l.perchAt(l.at + l.dir * turns * pitch * R, { low: false }),
        veil: (t, k) => Math.floor(place((k + 0.5) / N, t)) % 2 === 0 && t < life - 0.2,
        shape: t => {
          const thick = fat(long(t) * 3.4);
          return rope(
            f => at(place(f, t)),
            f => thick * (0.72 + 0.36 * Math.sin(Math.PI * f)),
            t,
          );
        },
      };
    },
    /** Gets its teeth into a window: one jaw lies on the glass, the other goes under it, and it chews its way along the edge. */
    bite(desk) {
      const w = desk.perch.kind === 'sit' && own(desk),
        l = w && ledge(desk);
      if (!l || l.room < 1.6) return null;
      const beat = any(0.55, 0.72),
        bites = pick([3, 4, 5]),
        begin = 0.62,
        life = begin + beat * bites + 0.4,
        go = Math.min(any(1, 2.6), l.room - 0.4),
        a = Math.atan2(l.n[1], l.n[0]);
      return {
        life,
        id: w.id,
        then: l.perchAt(l.at + l.dir * go * R, { low: false }),
        beats: Array.from({ length: bites }, (_, i) => [begin + beat * (i + 0.55), 0.16]),
        veil: (t, k) => k >= 8 && k < 16 && t < life - 0.3,
        shape: t => {
          const on = ease((t - 0.28) / 0.34) * (1 - ease((t - life + 0.4) / 0.34)),
            u = clamp((t - begin) / beat, 0, bites - 0.001),
            p = u % 1,
            shut = hump(p - 0.55, 0.15) * on,
            s = (go * (Math.floor(u) + ease((p - 0.7) / 0.3))) / bites,
            seat = 0.5 + 0.26 * hump(t - 0.22, 0.14),
            gap = mix(0.95, 0.3, shut),
            deep = 0.82 + 0.1 * shut;
          const jaw = side =>
            rope(
              f =>
                l.put(
                  s + side * (0.16 + gap * Math.sin(Math.PI * (0.08 + 0.74 * f)) * 0.62) * mix(0.6, 1, on),
                  mix(seat, mix(seat - 0.3, -deep, on), f),
                ),
              f => mix(0.33, 0.17, f * on) * (1 + 0.12 * shut),
              t,
              8,
            );
          return [...jaw(-1), ...jaw(1), ...lump(l.put(s, seat - 0.06), 6, t, { size: 1.34, a: a + Math.PI / 2, long: 1 + 0.22 * on })];
        },
      };
    },
    /** Digs about under a window like a mole. If your pointer is up there it goes for that; hit it and it runs. In the end it comes out at some other edge. */
    mole(desk) {
      const { perch } = desk,
        w = own(desk),
        deep = perch.kind === 'face';
      if (!w || (deep ? !perch.low : !ledge(desk))) return null;
      const room = seen(w.box, desk.screen, 0.7),
        ways = exits(desk, w.id, perch.side);
      if (room[2] - room[0] < R * 2 || room[3] - room[1] < R * 1.4 || !ways.length) return null;
      const then = pick(ways),
        life = any(5, 8),
        up = life - OUT,
        n = deep ? null : desk.edgeOf(perch).n,
        track = [[...desk.x]],
        spot = () => [any(room[0], room[2]), any(room[1], room[3])];
      let a = n ? Math.atan2(-n[1], -n[0]) : any(0, TAU),
        aim = spot(),
        aimAt = any(1, 2),
        last = 0,
        from = null,
        long = 0.6;
      const behind = back => {
        let left = back * R,
          p = track.at(-1);
        for (let i = track.length - 2; i >= 0; i--) {
          const q = track[i],
            d = Math.hypot(p[0] - q[0], p[1] - q[1]);
          if (d >= left) return between(p, q, left / (d || 1));
          left -= d;
          p = q;
        }
        return p;
      };
      return {
        life,
        then,
        id: w.id,
        veil: t => t < up + OUT * 0.55,
        beats: [[up + OUT * 0.8, 0.4]],
        shape: t => {
          const dt = Math.min(t - last, 0.05);
          last = t;
          const at = track.at(-1),
            hit = desk.t - (desk.hitAt ?? -9) < DASH[1],
            { hand } = desk;
          if (t < up) {
            if (t > aimAt || far(at, aim) < 0.5) {
              aim = spot();
              aimAt = t + any(0.9, 2.2);
            }
            const prey = !hit && hand && holds(room, hand),
              goal = prey ? off(hand, Math.cos(t * 2.4) * CHASE, Math.sin(t * 2.4) * CHASE) : aim,
              want =
                hit && hand
                  ? Math.atan2(at[1] - hand[1], at[0] - hand[0])
                  : Math.atan2(goal[1] - at[1], goal[0] - at[0]) + 0.55 * Math.sin(t * 3.7),
              turn = Math.atan2(Math.sin(want - a), Math.cos(want - a));
            a += clamp(turn, -TURN * dt, TURN * dt);
            const pace = (hit ? DASH[0] : 2.1 + 2.2 * Math.sin(t * 1.9) ** 2) * R * dt;
            track.push([
              clamp(at[0] + Math.cos(a) * pace, room[0] - R * 0.4, room[2] + R * 0.4),
              clamp(at[1] + Math.sin(a) * pace, room[1] - R * 0.4, room[3] + R * 0.4),
            ]);
            long = mix(long, hit ? 2.1 : 1.5, 1 - Math.exp(-dt * 3));
          } else {
            from ??= [...at];
            const to = desk.spot(then) ?? from;
            track.push(between(from, to, ease((t - up) / (OUT * 0.8))));
            long = 1.5 * (1 - ease((t - up - OUT * 0.35) / (OUT * 0.5))) + 0.1;
          }
          if (track.length > 260) track.shift();
          const w_ = fat(Math.max(long, 0.9));
          return long < 0.5
            ? lump(behind(long / 2), N, t, { long: 1.05 })
            : rope(
                f => behind((1 - f) * long),
                f => w_ * (0.58 + 0.52 * f + 0.07 * Math.sin(f * 10 - t * 9)),
                t,
              );
        },
      };
    },
    /** Pounds on the glass from below, here and there: let me out. */
    knock(desk) {
      const { perch } = desk;
      if (perch.kind !== 'face' || !perch.low) return null;
      const beat = any(0.34, 0.46),
        blows = pick([3, 4, 6]),
        at = Array.from({ length: blows }, () => [any(-0.45, 0.45), any(-0.35, 0.35)]),
        x = [...desk.x],
        life = 0.3 + beat * blows + 0.4;
      return {
        life,
        id: perch.id,
        veil: () => true,
        beats: at.map((_, i) => [0.3 + beat * (i + 0.3), 0.45]),
        shape: t => {
          const u = clamp((t - 0.3) / beat, 0, blows - 0.001),
            i = Math.floor(u),
            p = u - i,
            on = +(t > 0.3 && t < 0.3 + beat * blows),
            [a, b] = [at[i], at[Math.max(i - 1, 0)]],
            c = between(b, a, ease(p / 0.3)),
            up = on * hump(p - 0.38, 0.16);
          return lump(off(x, c[0] * on, c[1] * on), N, t, { size: 0.86 + 0.42 * up, a: i * 1.7, long: 1.05 + 0.18 * (1 - up) });
        },
      };
    },
  });
})();
