/* More ways to use the whole place: the glass has an underside, the screen has corners, and there is air between two windows. */
(() => {
  const { STAY, TRAVEL, tools } = window.LilitTricks,
    { TAU, clamp, mix, any, pick, sign, ease, hump, span, bend } = window.LilitKit,
    { N, soar, far, between, off, lump, rope, fat, ledge, onTop, clearOf, rise, gone, arc, within, around, drop, curled } = tools,
    R = 430;
  const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]),
    blend = (a, b, g) => a.map((q, k) => q.map((v, i) => mix(v, b[k][i] ?? 0, g))),
    here = ({ id, box: [a, b, c, d] }, p) => ({
      kind: 'face',
      id,
      f: clamp((p[0] - a) / (c - a), 0.08, 0.92),
      g: clamp((p[1] - b) / (d - b), 0.08, 0.92),
    });
  const seen = ([x0, y0, x1, y1], [a, b, c, d], pad) => [
    Math.max(x0, a) + pad * R,
    Math.max(y0, b) + pad * R,
    Math.min(x1, c) - pad * R,
    Math.min(y1, d) - pad * R,
  ];
  const FIN = [
    [0.44, -0.3, 0.86, 0.085],
    [0.16, -0.26, 0.6, 0.12],
    [-0.12, -0.24, 0.34, 0.13],
    [-0.38, -0.34, 0.14, 0.1],
  ]; // each strip of the fin: where it stands, where it leans to, how high, how thick there
  /** The corner of the screen it is in, and which way out of it leads. */
  const nook = ({ screen: [x0, y0, x1, y1], x, perch }) => {
    const K = [x[0] - x0 < x1 - x[0] ? x0 : x1, x[1] - y0 < y1 - x[1] ? y0 : y1];
    return perch.id === undefined && far(K, x) < 2 ? { K, u: K[0] === x0 ? 1 : -1, v: K[1] === y0 ? 1 : -1 } : null;
  };

  Object.assign(STAY, {
    /** Circles below a window with one fin out of it, draws nearer to your pointer, and comes up under it with everything it has. */
    shark(desk) {
      const { x } = desk,
        w = desk.topAt(x) ?? desk.windows.find(q => q.id === desk.perch.id);
      if (!w || w.id < 0 || !clearOf(desk, w)) return null;
      const room = seen(w.box, desk.screen, 1.0);
      if (room[2] - room[0] < R * 2.6 || room[3] - room[1] < R * 1.8) return null;
      const start = [...x],
        m = 4,
        dives = 0.55,
        hunts = any(4, 6),
        strike = dives + hunts,
        life = strike + 1.25,
        turn = sign(),
        track = [],
        hold = p => [clamp(p[0], room[0], room[2]), clamp(p[1], room[1], room[3])];
      let aim =
          desk.ptr && w === desk.topAt(desk.ptr)
            ? [...desk.ptr]
            : [mix(room[0], room[2], any(0.3, 0.7)), mix(room[1], room[3], any(0.3, 0.7))],
        a = angle(aim, x),
        head = angle(x, hold(aim)),
        pos = [...x],
        last = 0,
        from = null;
      const act = {
        life,
        id: w.id,
        clean: true,
        pierce: true,
        open: true,
        firm: 6,
        beats: [[strike + 0.16, 0.5]],
        waves: [
          [dives - 0.1, hold(start), 0.5, w.id],
          [strike + 0.08, hold(aim), 1.4, w.id],
          [strike + 0.55, hold(aim), 0.6, w.id],
        ],
        then: { ...here(w, hold(aim)), low: false },
        veil: (t, k) => t > 0.22 + k * 0.008 && t < strike + 0.06 && (k >= m || t < dives),
        glass: t => ({ push: 0.55 * hump(t - strike, 0.1), dents: [[...pos, 0.9, 0.55 * hump(t - strike + 0.04, 0.12)]] }),
        shape: t => {
          const dt = Math.min(t - last, 0.05);
          last = t;
          const p = desk.hand;
          if (p && t < strike - 0.25 && desk.topAt(p) === desk.windows.find(q => q.id === w.id)) aim = between(aim, p, clamp(dt * 2.4));
          const near = mix(1.9, 0.85, ease((t - dives) / hunts));
          a += turn * dt * mix(1.1, 2.4, ease((t - dives) / hunts));
          const want = t < strike - 0.12 ? hold(off(aim, Math.cos(a) * near, Math.sin(a) * near * 0.62)) : hold(aim),
            go = clamp(dt * (t < strike - 0.12 ? 3.4 : 13));
          const was = pos;
          pos = between(pos, want, go * rise(t, 0.1, 0.5));
          if (far(pos, was) > 0.002) {
            const to = angle(was, pos);
            head += Math.atan2(Math.sin(to - head), Math.cos(to - head)) * clamp(dt * 9);
          }
          track.push([...pos]);
          if (track.length > 90) track.shift();
          act.waves[1][1] = act.waves[2][1] = pos;
          act.then = { ...here(w, pos) };
          const under = rise(t, 0.25, dives) * gone(t, strike - 0.05, strike + 0.05),
            back = f => track[Math.max(track.length - 1 - Math.round(f * 24), 0)],
            way = Math.cos(head) >= 0 ? 1 : -1;
          from ??= way;
          from += (way - from) * clamp(dt * 7);
          const c = back(0.3),
            sway = 0.05 * Math.sin(t * 6),
            fin = FIN.map(([u, a, h, r]) => [...off(c, from * u, 0.04), R * 0.16, ...off(c, from * (a - sway), -h), R * r, 0.12 * R]);
          const swim = [
              ...fin,
              ...rope(
                f => back((1 - f) * 0.95),
                f => 0.4 * (0.62 + 0.5 * Math.sin(Math.PI * clamp(f * 0.8 + 0.12))),
                t,
                N - m,
              ),
            ],
            burst = rise(t, strike, strike + 0.12) * gone(t, strike + 0.45, strike + 0.9),
            whole = lump(off(pos, 0, -0.1 * burst), N, t, { size: 1 + 0.34 * burst, a: Math.PI / 2, long: 1 + 0.12 * burst });
          return blend(whole, swim, under);
        },
      };
      return act;
    },
    /** From below it puts one long neck up through the glass, bends it over and turns the end this way and that. If you come near it is gone. */
    periscope(desk) {
      const { perch } = desk,
        w = perch.kind === 'face' && perch.low && desk.windows.find(q => q.id === perch.id),
        x = [...desk.x];
      if (!w || !clearOf(desk, w) || !within(seen(w.box, desk.screen, 0.3), around(x, 1.1, 1.9, 1.1, 0.4))) return null;
      const life = any(4.2, 6),
        looks = span(4, () => any(-1, 1));
      let away = 9;
      return {
        life,
        id: w.id,
        pierce: true,
        open: true,
        then: { ...here(w, x), low: true },
        waves: [
          [0.3, x, 0.4],
          [0.55, x, 0.6],
          [life - 0.35, x, 0.5],
        ],
        veil: () => true,
        glass: t => ({
          push: 0.6 * hump(t - 0.3, 0.14) + 0.4 * rise(t, 0.4, 0.6) * gone(t, life - 0.35, life - 0.15),
          dents: [[...x, 0.8, 0.8 * (hump(t - 0.3, 0.14) + rise(t, 0.4, 0.6) * gone(t, life - 0.35, life - 0.15))]],
        }),
        shape: t => lump(x, N, t, { size: 1 - 0.1 * rise(t, 0.4, 0.7) * gone(t, life - 0.3, life), long: 1 + 0.1 * Math.sin(t * 2.7) }),
        cords: t => {
          const p = desk.ptr;
          if (p && far(p, off(x, 0, -1.2)) < 1.1 && t > 0.8) away = Math.min(away, t);
          const hid = away < 9 ? rise(t, away, away + 0.13) * gone(t, away + 0.9, away + 1.4) : 0;
          if (hid >= 1 && t > away + 1.4) away = 9;
          const up = 1.95 * soar((t - 0.52) / 0.4) * gone(t, life - 0.55, life - 0.25) * (1 - hid),
            u = clamp((t - 0.9) / (life - 1.7), 0, 0.999) * 4,
            i = Math.floor(u),
            look = mix(looks[i], looks[i + 1], ease((u - i) / 0.45));
          return up < 0.08
            ? []
            : [
                {
                  a: x,
                  b: off(x, 0, -0.5),
                  both: true,
                  w: 0.13,
                  web: 0.26,
                  line: () =>
                    curled(x, -Math.PI / 2 - 0.12 * look, up, f =>
                      f < 0.52 ? 0.16 * Math.sin(t * 1.7) * f : (look * 3.0 * (f - 0.52)) / 0.48,
                    ),
                },
              ];
        },
      };
    },
    /** Slings itself across a corner of the screen and swings there. */
    hammock(desk) {
      const q = nook(desk);
      if (!q || q.v < 0) return null;
      const { K, u } = q,
        side = [K[0] + u * 0.02 * R, K[1] + any(2.1, 2.7) * R],
        top = [K[0] + u * any(2.2, 2.9) * R, K[1] + 0.02 * R],
        life = any(5.5, 8),
        pace = any(1.7, 2.2),
        push = sign();
      if (desk.windows.some(w => w.id === desk.topAt(top)?.id && desk.perch.low)) return null;
      return {
        life,
        slow: 0.6,
        clean: true,
        firm: 5,
        then: desk.perch,
        shape: t => {
          const on = rise(t, 0, 0.9) * gone(t, life - 0.7, life),
            swing = push * 0.3 * Math.sin(t * pace) * Math.exp(-t * 0.1) * on,
            mid = off(between(side, top, 0.5), u * (-0.05 + swing), 0.95 + 0.12 * Math.cos(t * pace * 2));
          return blend(
            lump(desk.x, N, t),
            rope(
              f => bend(side, off(mid, u * 0.1, 0.35), top, f),
              f => 0.105 + 0.33 * Math.sin(Math.PI * f) ** 3 + 0.16 * (hump(f, 0.05) + hump(f - 1, 0.05)),
              t,
            ),
            on,
          );
        },
      };
    },
    /** Runs out of its corner both ways along the edges, stands up at the ends to look round, and runs back in. */
    prowl(desk) {
      const q = nook(desk);
      if (!q) return null;
      const { K, u, v } = q,
        long = [any(2.4, 3.6), any(1.9, 2.8)],
        life = any(3.6, 4.8),
        half = N / 2,
        ends = [
          [u, 0],
          [0, v],
        ],
        inward = [
          [0, v],
          [u, 0],
        ];
      if (Math.abs(desk.screen[2] - desk.screen[0]) < 6 * R) return null;
      return {
        life,
        slow: 0.5,
        firm: 6,
        clean: true,
        then: desk.perch,
        beats: [[life - 0.3, 0.2]],
        shape: t => {
          const go = [0, 0.25].map(late => soar((t - 0.15 - late) / 0.85) * gone(t, life - 1.0 + late, life - 0.25)),
            look = i => rise(t, 0.9 + i * 0.3, 1.4 + i * 0.3) * gone(t, life - 1.35, life - 0.95);
          return [0, 1].flatMap(i => {
            const d = ends[i],
              n = inward[i],
              s = i ? -1 : 1;
            return rope(
              f => {
                const l = 0.35 + go[i] * long[i] * f,
                  up = look(i) * ease((f - 0.62) / 0.38),
                  sway = 0.22 * Math.sin(t * 3.1 + i * 2) * up;
                return off(
                  K,
                  d[0] * (l - 0.45 * up * f) + n[0] * (0.3 + 0.95 * up) + d[0] * sway,
                  d[1] * (l - 0.45 * up * f) + n[1] * (0.3 + 0.95 * up) + d[1] * sway,
                );
              },
              f => mix(0.52, mix(0.4, 0.17, f) + 0.07 * hump(f - 0.95, 0.07), go[i]),
              t + s,
              half,
            );
          });
        },
      };
    },
    /** Hides behind a window and puts out a head here and there over its edge. The one you come near to ducks. */
    whack(desk) {
      const l = onTop(desk) && ledge(desk),
        w = l && desk.windows.find(q => q.id === desk.perch.id),
        lots = [6, 6, 5, 5],
        span_ = l ? (l.b - l.a) / R : 0;
      if (!w || !clearOf(desk, w) || span_ < 4.4 || w.box[3] - w.box[1] < 2 * R) return null;
      const wide = Math.min(span_ + 0.4, 6.6),
        x0 = clamp(desk.x[0], l.a + (wide / 2) * R - 0.2 * R, l.b - (wide / 2) * R + 0.2 * R),
        spots = lots.map((_, i) => x0 + ((i + 0.5) / 4 - 0.5) * wide * R),
        life = any(6, 8.5),
        up = [0, 0, 0, 0],
        own = lots.map((_, i) => ({ s: any(1.5, 2.4), p: i * 1.7 + any(0, 1) }));
      let last = 0;
      return {
        life,
        id: w.id,
        clean: true,
        firm: 7,
        then: l.perchAt(spots[1]),
        veil: t => t > 0.35 && t < life - 0.45,
        shape: t => {
          const dt = Math.min(t - last, 0.05);
          last = t;
          const on = rise(t, 0.1, 0.6) * gone(t, life - 0.55, life - 0.05);
          lots.forEach((_, i) => {
            const p = desk.hand,
              close = p && Math.abs(p[0] - spots[i]) < 0.85 * R && Math.abs(p[1] - l.y) < 1.5 * R,
              want = close ? 0 : clamp(1.7 * Math.sin(t * own[i].s + own[i].p) - 0.1);
            up[i] += (want - up[i]) * clamp(dt * (close ? 22 : 7));
          });
          return lots.flatMap((n, i) =>
            lump(
              [
                mix(desk.x[0] + (i - 1.5) * 0.3 * R, spots[i] + 0.1 * Math.sin(t * 3 + i) * up[i] * R, on),
                mix(l.y - 0.55 * R, l.y + mix(0.55, -0.52, up[i]) * R, on),
              ],
              n,
              t,
              { size: 1.05, a: Math.PI / 2, long: 1 + 0.3 * up[i] },
            ),
          );
        },
      };
    },
  });

  Object.assign(TRAVEL, {
    /** Goes over a window the way a dolphin does: out of the glass in an arc, under it, out again. */
    dolphin(desk, to, B) {
      const A = [...desk.x],
        d = far(A, B),
        w = desk.topAt(B);
      if (d < 3.4 || d > 11 || !w || w.id < 0 || to.low || !clearOf(desk, w)) return null;
      const u = [(B[0] - A[0]) / d / R, (B[1] - A[1]) / d / R],
        inside = p => p[0] > w.box[0] + R * 0.3 && p[0] < w.box[2] - R * 0.3 && p[1] > w.box[1] + R * 0.3 && p[1] < w.box[3] - R * 0.3,
        first = span(40, f => f).find(f => inside(between(A, B, f))) ?? 1,
        last = 1 - (span(40, f => f).find(f => inside(between(B, A, f))) ?? 1);
      if ((last - first) * d < 2.4) return null;
      const dips = Math.max(1, Math.min(3, Math.round(((last - first) * d) / 2.8))),
        begin = first + 0.1 * (last - first),
        end = last - 0.06 * (last - first),
        leg = (end - begin) / (dips * 2 - 1),
        life = 0.45 + d / 4.6,
        long = 1.5,
        place = (t, f) => clamp(clamp((t - 0.12) / (life - 0.25)) * (d + long) - long * (1 - f), 0, d) / d,
        phase = g => (g < begin || g > end ? -1 : Math.floor((g - begin) / leg)),
        low = g => {
          const p = phase(g);
          return p >= 0 && p % 2 === 0;
        },
        high = g => {
          if (g < begin) return 0.75 * arc(g / begin) * Math.min((begin * d) / 1.6, 1);
          if (g > end) return 0.75 * arc((g - end) / (1 - end || 1)) * Math.min(((1 - end) * d) / 1.6, 1);
          const v = ((g - begin) / leg) % 1;
          return low(g) ? -0.1 : 1.0 * arc(v);
        };
      const gates = span(dips * 2 - 1, (_, i) => begin + i * leg),
        when = g => 0.12 + ((g * d + long * 0.5) / (d + long)) * (life - 0.25);
      return {
        life,
        id: w.id,
        clean: true,
        pierce: true,
        firm: 7,
        veil: (t, k) => low(place(t, (k + 0.5) / N)),
        beats: [[life - 0.1, 0.2]],
        waves: gates.map((g, i) => [when(g), between(A, B, g), i % 2 ? 0.7 : 0.55, w.id]),
        shape: t => {
          const l = (place(t, 1) - place(t, 0)) * d;
          const thick = fat(l),
            whole = lump(between(A, B, place(t, 0.5)), N, t),
            swim = rise(l, 0.1, 1.1);
          return blend(
            whole,
            rope(
              f => {
                const g = place(t, f);
                return off(between(A, B, g), 0, -high(g));
              },
              f => thick * (0.62 + 0.62 * Math.sin(Math.PI * clamp(f * 0.82 + 0.16))),
              t,
            ),
            swim,
          );
        },
      };
    },
    /** Blows itself up, lets go, and the air drives it all over the place until it is spent. */
    balloon(desk, to, B) {
      const A = [...desk.x],
        d = far(A, B),
        [x0, y0, x1, y1] = desk.screen;
      if (d < 2.6 || d > 12) return null;
      const puffs = [0.3, 0.68, 1.06],
        off_ = 1.45,
        flight = 1.5 + d * 0.07,
        life = off_ + flight + 0.2,
        p1 = any(0, TAU),
        w1 = any(7.5, 9),
        w2 = any(9.5, 12),
        keep = p => [clamp(p[0], x0 + R * 0.75, x1 - R * 0.75), clamp(p[1], y0 + R * 0.75, y1 - R * 0.75)],
        at = t => {
          const f = clamp((t - off_) / flight),
            wild = Math.sin(Math.PI * f) ** 0.6 * (1.35 - 0.75 * f);
          return keep(off(between(A, B, ease(f)), wild * Math.sin(w1 * f + p1) - 0, wild * Math.cos(w2 * f + p1)));
        };
      return {
        life,
        clean: true,
        firm: 9,
        beats: [...puffs.map(s => [s + 0.12, 0.06]), [off_, 0.25], [life - 0.15, 0.2]],
        shape: t => {
          const air = puffs.reduce((s, p) => s + rise(t, p, p + 0.22) / 3, 0) * gone(t, off_, off_ + flight * 0.92),
            c = at(t),
            n = at(t + 0.025),
            v = [n[0] - c[0], n[1] - c[1]],
            quick = Math.hypot(...v) / R / 0.025,
            fly = rise(t, off_, off_ + 0.1) * gone(t, life - 0.4, life - 0.1),
            a = fly > 0.02 ? Math.atan2(v[1], v[0]) : Math.PI / 2;
          return lump(off(c, 0.02 * Math.sin(t * 70) * fly, 0.02 * Math.cos(t * 63) * fly), N, t, {
            size: 1 + 0.5 * air,
            a,
            spin: -a,
            long: 1 + Math.min(quick * 0.045, 0.45) * fly + 0.06 * Math.sin(t * 17) * air * (1 - fly),
          });
        },
        cords: t => {
          const fly = rise(t, off_, off_ + 0.08) * gone(t, life - 0.6, life - 0.3);
          if (fly < 0.2) return [];
          const c = at(t),
            n = at(t + 0.025),
            a = angle(n, c);
          return [
            {
              b: off(c, Math.cos(a) * 1.4, Math.sin(a) * 1.4),
              w: 0.07,
              web: 0.22,
              line: from => curled(from, a, 0.75 * fly, f => 0.9 * Math.sin(t * 47 - f * 5) * f),
            },
          ];
        },
      };
    },
    /** Steps off the edge, opens out over its own head and sails down. */
    parachute(desk, to, B) {
      const A = [...desk.x],
        d = (B[1] - A[1]) / R,
        aside = Math.abs(B[0] - A[0]) / R;
      if (d < 3 || aside > d * 1.3 || aside > 6) return null;
      const opens = 0.62,
        lands = opens + 0.3 + d / 2.0,
        life = lands + 0.75,
        m = 13,
        top = A[1] - 0.5 * R,
        sway = t => 0.3 * Math.sin((t - opens) * 2.3) * rise(t, opens, opens + 0.5) * gone(t, lands - 0.5, lands),
        path = t => {
          const v = clamp((t - 0.3) / (opens - 0.3)),
            f = clamp((t - opens) / (lands - opens)),
            y = t < 0.3 ? mix(A[1], top, ease(t / 0.3)) : t < opens ? top + (A[1] + 0.9 * R - top) * v * v : mix(A[1] + 0.9 * R, B[1], f);
          return [mix(A[0], B[0], ease(clamp((t - 0.2) / (lands - 0.2)))) + sway(t) * R, y];
        };
      return {
        life,
        clean: true,
        firm: 7,
        beats: [
          [opens + 0.12, 0.16],
          [lands, 0.2],
          [lands + 0.45, 0.12],
        ],
        shape: t => {
          const p = path(t),
            open = soar((t - opens + 0.08) / 0.3),
            fall = rise(t, lands, lands + 0.5),
            tilt = sway(t) * -0.7,
            C = off(p, Math.sin(tilt) * 1.35 * open, -1.35 * open * (1 - fall)),
            breath = 1 + 0.05 * Math.sin(t * 9);
          return [
            ...lump(p, N - m, t, { size: 1.05, a: Math.PI / 2 + tilt, long: 1.1 }),
            ...span(m - 1, (_, k) => {
              const f = k / (m - 1),
                h = Math.PI * mix(1.04, 1.96, f) + tilt,
                wide = mix(0.25, 1.18, open) * (1 - 0.45 * fall) * breath,
                q = off(C, Math.cos(h) * wide, Math.sin(h) * wide * 0.72 * (1 - 0.8 * fall) + 0.15),
                t_ = h + Math.PI / 2,
                r = mix(0.36, 0.185 + 0.05 * Math.sin(Math.PI * f), open);
              return drop(q, r * R, t_, 1 + 0.55 * open);
            }),
          ];
        },
        cords: t => {
          const open = soar((t - opens + 0.08) / 0.3) * gone(t, lands - 0.05, lands + 0.2);
          if (open < 0.5) return [];
          const p = path(t),
            tilt = sway(t) * -0.7,
            C = off(p, Math.sin(tilt) * 1.35, -1.35);
          return [1.06, 1.35, 1.65, 1.94].map(h => ({
            a: off(p, 0.1 * Math.cos(Math.PI * h), -0.35),
            b: off(C, Math.cos(Math.PI * h + tilt) * 1.1, Math.sin(Math.PI * h + tilt) * 0.72 + 0.28),
            w: 0.034,
            web: 0.09,
            both: true,
            taut: true,
          }));
        },
      };
    },
    /** Squats, shakes, and goes straight up on a jet of itself. */
    rocket(desk, to, B) {
      const A = [...desk.x],
        d = (A[1] - B[1]) / R,
        aside = Math.abs(B[0] - A[0]) / R;
      if (d < 3 || aside > d * 0.9) return null;
      const fire = 0.95,
        took = 0.45 + d * 0.075,
        life = fire + took + 0.4,
        m = 6,
        a = angle(A, B),
        u = [Math.cos(a), Math.sin(a)];
      return {
        life,
        clean: true,
        firm: 8,
        beats: [
          [fire, 0.4],
          [fire + took, 0.22],
        ],
        shape: t => {
          const f = clamp((t - fire) / took),
            c = between(A, B, f * f * (1.9 - 0.9 * f)),
            ready = rise(t, 0.1, 0.7) * gone(t, fire - 0.02, fire + 0.06),
            fly = rise(t, fire, fire + 0.12) * gone(t, fire + took - 0.06, fire + took + 0.1),
            back = rise(t, fire + took, life),
            tail = off(c, -u[0] * 0.95 * fly, -u[1] * 0.95 * fly);
          return [
            ...lump(off(c, 0.035 * Math.sin(t * 71) * ready, 0.22 * ready), N - m, t, {
              size: 1.05,
              a: mix((Math.PI / 2) * Math.sign(a), a, clamp(fly * 2)),
              long: 1 - 0.26 * ready + 0.85 * fly,
            }),
            ...span(m - 1, (_, k) => {
              const j = Math.abs(Math.sin(t * 11 + k * 1.31)),
                l = (0.1 + 1.25 * j) * fly,
                s = (k / (m - 1) - 0.5) * (0.42 + 0.35 * j) * fly,
                q = off(tail, -u[0] * l - u[1] * s, -u[1] * l + u[0] * s);
              return drop(
                between(q, off(c, 0.2 * Math.cos(k * 2), 0.2 * Math.sin(k * 2)), Math.max(back, 1 - clamp(fly * 6))),
                R * mix(0.34, 0.19 - 0.06 * j, fly),
                a,
                1 + 0.7 * fly,
              );
            }),
          ];
        },
      };
    },
    /** Puts out five thick paws and rolls over on them, one after the other. */
    cartwheel(desk, to, B) {
      const A = [...desk.x],
        d = far(A, B);
      if (d < 3 || d > 12 || Math.abs(B[1] - A[1]) > Math.abs(B[0] - A[0]) * 1.1) return null;
      const way = Math.sign(B[0] - A[0]) || 1,
        arms = 5,
        m = 2,
        core = N - arms * m,
        reach = 1.16,
        life = 0.55 + d / 3.9,
        a0 = any(0, TAU);
      return {
        life,
        clean: true,
        firm: 7,
        burst: 0.2,
        shape: t => {
          const p = clamp((t - 0.18) / (life - 0.36)),
            f = mix(p, ease(p), 0.6),
            on = rise(t, 0, 0.35) * gone(t, life - 0.35, life),
            h = a0 + (way * f * d) / 1.02,
            step = Math.abs(Math.sin(((h - a0) * arms) / 2)),
            c = off(between(A, B, f), 0, -0.12 * step * on);
          return [
            ...lump(c, core, t, { size: mix(1, 1.16, on), spin: h }),
            ...span(arms - 1, (_, i) => {
              const a = h + (i * TAU) / arms + 0.1 * Math.sin(t * 5 + i * 2),
                l = reach * (1 + 0.1 * Math.sin(t * 7 + i * 1.7)),
                s = (r, w, side) => [...off(c, Math.cos(a) * r, Math.sin(a) * r), R * w];
              const seat = [...off(c, 0.3 * Math.cos(a), 0.3 * Math.sin(a)), 0.38 * R];
              return [
                [...s(0.38, 0.31), ...s(0.7, 0.26), 0],
                [...s(0.72, 0.25), ...s(l, 0.19), 0.05 * R],
              ].map(q => q.map((v, k) => mix(k < 6 ? seat[k % 3] : 0, v, on)));
            }).flat(),
          ];
        },
      };
    },
  });
})();
