/* What it thinks of you, said with its body. */
(() => {
  const { STAY, tools } = window.LilitTricks,
    { TAU, clamp, mix, any, pick, sign, ease, hump, span } = window.LilitKit,
    { N, soar, far, between, off, lump, rope, ledge, onTop, rise, gone, arc, within, around, drop, curled } = tools,
    R = 430;
  const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]),
    hits = (list, power) => list.map(s => [s, power]),
    over = (list, t, w) => list.reduce((sum, s) => sum + hump(t - s, w), 0);

  /* A small fist with one finger up, and one with the thumb stuck out between two fingers. x and y of both ends of a stroke, then how thick it is. */
  const FINGER = [
    [-0.27, 0.62, 0.27, 0.62, 0.2],
    [-0.2, 0.86, 0.2, 0.86, 0.19],
    [-0.31, 0.4, -0.29, 0.54, 0.135],
    [0.16, 0.4, 0.17, 0.54, 0.135],
    [0.37, 0.48, 0.36, 0.6, 0.115],
    [-0.08, 0.46, -0.08, 0.02, 0.165],
    [-0.08, 0.02, -0.07, -0.32, 0.15],
    [-0.5, 0.74, -0.26, 0.6, 0.12],
  ];
  const FIG = tools.cut([
    [-0.45, 0.2, -0.44, 0.56, 0.15],
    [-0.13, 0.14, -0.13, 0.56, 0.152],
    [0.16, 0.16, 0.15, 0.56, 0.15],
    [0.42, 0.25, 0.41, 0.58, 0.138],
    [-0.36, 0.76, 0.32, 0.78, 0.195],
    [-0.12, 1.02, 0.12, 1.02, 0.2],
    [-0.3, 0.36, -0.16, -0.24, 0.122],
  ]);

  Object.assign(STAY, {
    /** Two of them at once, one for each eye of yours, and it dances to it. */
    double(desk) {
      const c = off(desk.x, 0, onTop(desk) ? -0.05 : 0.25),
        wide = 1.4,
        tall = 1.22;
      if (!within(desk.screen, around(c, wide + 0.85, 2.0, wide + 0.85, 0.6))) return null;
      const beat = any(0.36, 0.44),
        pumps = pick([6, 8]),
        begin = 0.72,
        end = begin + pumps * beat,
        life = end + 0.5,
        ups = [0.42, 0.6];
      return {
        life,
        clean: true,
        firm: 6,
        beats: hits(
          ups.map(s => s + 0.12),
          0.07,
        ),
        shape: t => {
          const out = rise(t, 0.06, 0.38) * gone(t, end + 0.05, life),
            p = clamp((t - begin) / beat, 0, pumps),
            groove = Math.sin(Math.PI * p) * out;
          return [
            ...lump(off(c, 0.13 * groove, 0.05 * Math.cos(TAU * p)), 6, t, { size: 1.14, a: 0.25 * groove, long: 1.1 }),
            ...[-1, 1].flatMap((side, i) => {
              const up = soar((t - ups[i]) / 0.16) * gone(t, end - 0.05, end + 0.15),
                jab = 0.2 * Math.max(Math.sin(Math.PI * p + i * Math.PI), 0) ** 2 * rise(t, begin, begin + 0.2),
                lean = side * (0.2 - 0.1 * groove),
                m = off(c, side * mix(0.3, wide, out) + 0.1 * groove, mix(0, -0.62, out) - jab),
                co = Math.cos(lean),
                si = Math.sin(lean);
              return FINGER.map(([a, b, x, y, w]) => {
                const s = (u, v) => {
                  const X = -side * u * tall,
                    Y = ((v < 0.42 && Math.abs(u + 0.09) < 0.05 ? mix(0.42, v, up) : v) - 0.5) * tall;
                  return off(m, X * co - Y * si, X * si + Y * co);
                };
                return [...s(a, b), R * w * tall, ...s(x, y), R * w * tall, (w < 0.13 ? 0.09 : 0.02) * R];
              });
            }),
          ];
        },
        cords: t => {
          const out = rise(t, 0.06, 0.38) * gone(t, end + 0.05, life);
          return out < 0.35
            ? []
            : [-1, 1].map(side => ({
                a: off(c, side * 0.35, 0.02),
                b: off(c, side * mix(0.3, wide - 0.1, out), mix(0, -0.1, out)),
                w: 0.15,
                web: 0.15,
                bow: side * 0.34,
                both: true,
              }));
        },
      };
    },
    /** A fig for you: the thumb sticks out between two fingers and wriggles. */
    fig(desk) {
      const c = off(desk.x, 0, onTop(desk) ? -0.3 : 0),
        tall = 1.42;
      if (!within(desk.screen, around(c, 1.1, 1.3, 1.1, 1.0))) return null;
      const life = any(2.6, 3.2),
        shove = [1.15, 1.75];
      return {
        life,
        clean: true,
        firm: 6,
        beats: hits(shove, 0.1),
        shape: t => {
          const out = soar((t - 0.42) / 0.18) * gone(t, life - 0.3, life - 0.1),
            near = 1 + 0.13 * over(shove, t, 0.1),
            lean = 0.07 * Math.sin(t * 2.3),
            co = Math.cos(lean),
            si = Math.sin(lean),
            nod = 0.09 * Math.sin(t * 13) * rise(t, 0.6, 0.9);
          return FIG.map(([a, b, x, y, w]) => {
            const s = (u, v) => {
              const thumb = w === 0.122 && v < 0.3,
                V = thumb ? mix(0.34, v, out) : v,
                X = (u + (thumb ? nod : 0)) * tall * near,
                Y = (V - 0.5) * tall * near;
              return off(c, X * co - Y * si, X * si + Y * co);
            };
            return [...s(a, b), R * w * tall * near, ...s(x, y), R * w * tall * near * 0.97, (w === 0.122 ? 0.22 : 0.02) * R];
          });
        },
      };
    },
    /** No, no, no: one tendril up, and it wags. */
    wag(desk) {
      const c = [...desk.x],
        up = onTop(desk) || desk.perch.kind === 'face',
        a0 = up ? -TAU / 4 : angle(c, [(desk.screen[0] + desk.screen[2]) / 2, (desk.screen[1] + desk.screen[3]) / 2]),
        tip = off(c, Math.cos(a0) * 2.1, Math.sin(a0) * 2.1);
      if (!within(desk.screen, around(tip, 0.6, 0.1, 0.6, 0.1))) return null;
      const wags = pick([4, 5, 6]),
        beat = 0.4,
        life = 0.55 + wags * beat + 0.4,
        swing = t => Math.sin((((TAU / 2) * (t - 0.5)) / beat) * 1.0) * rise(t, 0.4, 0.6) * gone(t, life - 0.5, life - 0.3);
      const m = 6;
      return {
        life,
        clean: true,
        firm: 6,
        shape: t => {
          const out = rise(t, 0.05, 0.45) * gone(t, life - 0.4, life),
            s = swing(t),
            u = [Math.cos(a0), Math.sin(a0)],
            arm = curled(off(c, u[0] * 0.3, u[1] * 0.3), a0 - 0.25 * s, 1.65 * out + 0.05, f => 1.25 * s * f);
          return [
            ...lump(off(c, -u[1] * 0.07 * s, u[0] * 0.07 * s), N - m, t, { size: 1.06, a: a0, long: 1.06 }),
            ...rope(
              f => arm.at(f),
              f => mix(0.34, mix(0.23, 0.155, f) + 0.045 * hump(f - 0.93, 0.09), out),
              t,
              m,
            ),
          ];
        },
      };
    },
    /** Claps for you, slowly. */
    clap(desk) {
      const c = [...desk.x];
      if (!within(desk.screen, around(c, 1.6, 1.75, 1.6, 0.5)) || desk.perch.kind === 'hang') return null;
      const claps = [0.75, 1.55, 2.35, 3.0, 3.22],
        life = 3.95,
        at = off(c, 0, -1.12);
      return {
        life,
        clean: true,
        firm: 7,
        beats: hits(claps, 0.09),
        shape: t => {
          const on = rise(t, 0.05, 0.4) * gone(t, life - 0.45, life - 0.05),
            next = claps.find(s => s > t - 0.001) ?? 9,
            was = claps.findLast(s => s <= t) ?? 0.2,
            v = clamp((t - was) / Math.max(next - was, 0.01)),
            wide = (next > 8 ? 1 - gone(t, was, was + 0.3) : Math.sin(Math.PI * v ** 1.6) ** 0.8) * 0.92 + 0.15,
            hit = over(claps, t, 0.05);
          return [
            ...lump(off(c, 0, 0.05 * hit), 12, t, { size: 1.12, a: Math.PI / 2, long: 1 - 0.1 * hit }),
            ...[-1, 1].flatMap(side => {
              const p = between(off(c, side * 0.3, -0.1), off(at, side * wide, 0.26 * wide), on);
              return lump(p, 5, t, { size: 1.12, a: Math.PI / 2 + side * 0.55 * wide, long: mix(1, 1.45 + 0.15 * hit, on), spin: side });
            }),
          ];
        },
        cords: (t, real) => {
          const on = rise(t, 0.1, 0.4) * gone(t, life - 0.4, life - 0.1);
          return on < 0.3
            ? []
            : [-1, 1].map((side, i) => ({
                a: off(c, side * 0.42, -0.18),
                b: real(12 + i * 5, 5),
                w: 0.12,
                web: 0.19,
                bow: -side * 0.42,
                both: true,
              }));
        },
      };
    },
    /** Slaps the glass with a great wet paw, lets it slide and peels it off again. */
    slap(desk) {
      const x = [...desk.x],
        w = desk.topAt(x) ?? desk.windows.find(q => q.id === desk.perch.id);
      if (!w || desk.perch.low || desk.windows.indexOf(w) > 0) return null;
      const [a, b, c, d] = w.box,
        [x0, y0, x1, y1] = desk.screen,
        places = span(11, () => {
          const h = any(0, TAU),
            l = any(1.5, 2.3);
          return off(x, Math.cos(h) * l, Math.sin(h) * l);
        }).filter(p => within([Math.max(a, x0), Math.max(b, y0), Math.min(c, x1), Math.min(d, y1)], around(p, 0.8, 0.8, 0.8, 1.5)));
      if (places.length < 3) return null;
      const blows = places.slice(0, pick([2, 3])).map((p, i) => ({ p, s: 0.55 + i * 1.12 })),
        last = blows.at(-1),
        life = last.s + 1.35;
      return {
        life,
        id: w.id,
        clean: true,
        firm: 8,
        beats: hits(
          blows.map(q => q.s),
          0.16,
        ),
        waves: blows.map(q => [q.s, q.p, 0.75, w.id]),
        shape: t => {
          const i = blows.findIndex(q => t < q.s + 0.72),
            q = blows[i < 0 ? blows.length - 1 : i],
            from = i > 0 ? off(blows[i - 1].p, 0, 0.55) : x,
            down = clamp((t - q.s) / 0.72),
            fly = clamp((t - q.s + 0.42) / 0.42),
            home = i < 0 || q === last ? rise(t, last.s + 0.8, life - 0.1) : 0,
            high = arc(fly) * +(t < q.s),
            p = between(t < q.s ? between(from, q.p, ease(fly)) : off(q.p, 0, 0.55 * ease((down - 0.15) / 0.85)), x, home),
            hit = hump(t - q.s - 0.03, 0.06);
          return [
            ...lump(off(x, ((p[0] - x[0]) / R) * 0.1, ((p[1] - x[1]) / R) * 0.1), 11, t, { size: 1.1, a: angle(x, p), long: 1.08 }),
            ...lump(off(p, 0, -0.22 * high), 11, t, {
              size: mix(1.02 + 0.26 * high + 0.2 * hit, 1, home),
              a: Math.PI / 2,
              long: 1 + 0.22 * ease(down) * (1 - home),
            }),
          ];
        },
        cords: (t, real) => {
          const p = real(11, 11),
            o = real(0, 11);
          return far(p, o) < 0.8
            ? []
            : [
                { a: o, b: p, w: 0.17, web: 0.26, both: true, bow: 0.16 },
                ...blows
                  .filter(q => t > q.s + 0.1 && t < q.s + 0.95)
                  .flatMap(q =>
                    [-0.34, 0.02, 0.36].map((u, k) => ({
                      a: off(q.p, u, -0.3 + 0.06 * k),
                      b: off(p, u * 0.8, -0.12),
                      w: 0.028,
                      web: 0.07,
                      both: true,
                    })),
                  )
                  .filter(q => far(q.a, q.b) > 0.12 && far(q.a, q.b) < 0.9),
              ];
        },
      };
    },
    /** Draws back, hawks and spits a piece of itself at the glass. It runs down a little, then the thread fetches it home. */
    spit(desk) {
      const x = [...desk.x],
        [x0, y0, x1, y1] = desk.screen,
        goals = span(15, () => {
          const h = any(0, TAU),
            l = any(2.6, 4.6);
          return off(x, Math.cos(h) * l, Math.sin(h) * l * 0.7);
        }).filter(
          p =>
            within([x0, y0, x1, y1], around(p, 0.8, 0.8, 0.8, 1.6)) && desk.topAt(p) && desk.topAt(off(p, 0, 1))?.id === desk.topAt(p).id,
        );
      if (!goals.length || desk.perch.low) return null;
      const g = pick(goals),
        id = desk.topAt(g).id,
        d = far(g, x),
        a = angle(x, g),
        u = [Math.cos(a), Math.sin(a)],
        shot = 0.95,
        lands = shot + 0.1 + d * 0.045,
        runs = any(1.1, 1.7),
        back = lands + runs,
        life = back + 0.95,
        long = any(0.5, 0.95),
        m = 6;
      return {
        life,
        id,
        clean: true,
        firm: 9,
        beats: [
          [shot, 0.18],
          [back + 0.45, 0.16],
        ],
        waves: [[lands, g, 0.7, id]],
        shape: t => {
          const coil = rise(t, 0.1, 0.8) * gone(t, shot - 0.06, shot),
            hawk = 0.06 * Math.sin(t * 38) * hump(t - 0.62, 0.16),
            kick = hump(t - shot - 0.05, 0.1),
            home = ease((t - back) / 0.45) ** 1.6,
            f = clamp((t - shot) / (lands - shot)),
            wet = rise(t, lands, lands + 0.1) * (1 - home),
            slide = long * ease((t - lands - 0.15) / runs) ** 1.4,
            p =
              t < shot
                ? off(x, u[0] * 0.15 - u[0] * 0.25 * coil, u[1] * 0.15 - u[1] * 0.25 * coil)
                : between(off(between(x, g, f), 0, -0.45 * arc(f) + slide), x, home);
          return [
            ...lump(off(x, -u[0] * (0.3 * coil + 0.22 * kick) + hawk, -u[1] * (0.3 * coil + 0.22 * kick)), N - m, t, {
              size: 1.03 + 0.1 * coil,
              a,
              long: 1 - 0.16 * coil + 0.24 * kick,
            }),
            ...span(m - 1, (_, k) => {
              const h = (k * TAU) / m + 0.4,
                r = wet * (0.21 + 0.13 * Math.sin(k * 2.6)),
                q = off(p, Math.cos(h) * r, Math.sin(h) * r * 0.9),
                fly = t > shot && t < lands;
              return drop(q, R * mix(0.21, 0.2 + 0.05 * Math.sin(k * 1.9), wet), wet > 0.5 ? h : a, 1 + (fly ? 1.1 : 0.75 * wet));
            }),
          ];
        },
        cords: (t, real) => {
          if (t < shot + 0.06) return [];
          const p = real(N - m, m),
            o = real(0, N - m);
          return far(o, p) < 0.75 ? [] : [{ a: o, b: p, w: 0.04, web: 0.15, both: true, bow: 0.22 * gone(t, back, back + 0.15) }];
        },
      };
    },
    /** Backs off, puts its head down and runs into the side of a window. The third time it sees stars. */
    ram(desk) {
      const { perch } = desk,
        w = desk.windows.find(q => q.id === perch.id);
      if (perch.kind !== 'sit' || perch.low || !w || w.id < 0) return null;
      const { n, p: e } = desk.edgeOf(perch),
        x = [...desk.x],
        s0 = [e[0] + n[0] * R * 0.62, e[1] + n[1] * R * 0.62],
        far_ = off(s0, n[0] * 2.1, n[1] * 2.1);
      if (!within(desk.screen, around(far_, 0.9, 0.9, 0.9, 0.9))) return null;
      const bangs = [0.95, 1.95, 2.95],
        life = 5.1,
        a = Math.atan2(n[1], n[0]),
        at = t => {
          const i = bangs.findIndex(b => t < b),
            b = bangs[i] ?? 9,
            was = i > 0 ? bangs[i - 1] : 0;
          return i < 0
            ? 0.75 * soar((t - bangs[2]) / 0.35) * gone(t, life - 0.6, life - 0.1)
            : 2.1 * ease((t - was) / (b - was - 0.22)) * (1 - clamp((t - b + 0.2) / 0.2) ** 2);
        };
      return {
        life,
        id: w.id,
        clean: true,
        firm: 8,
        beats: bangs.map((s, i) => [s, 0.25 + 0.1 * i]),
        waves: bangs.map((s, i) => [s, off(e, -n[0] * 0.1, -n[1] * 0.1), 0.6 + 0.25 * i, w.id]),
        glass: t => ({
          push: 0.3 * over(bangs, t, 0.06),
          dents: [[...off(e, -n[0] * 0.35, -n[1] * 0.35), 0.8, -1.0 * over(bangs, t, 0.1)]],
        }),
        shape: t => {
          const l = at(t),
            hit = over(bangs, t - 0.02, 0.07),
            giddy = rise(t, bangs[2] + 0.15, bangs[2] + 0.5) * gone(t, life - 0.7, life - 0.3),
            run = t < bangs[2] ? clamp(Math.abs(at(t + 0.02) - l) * 6) : 0,
            c = off(
              between(x, s0, rise(t, 0, 0.3)),
              n[0] * l - n[1] * 0.16 * Math.sin(t * 4.2) * giddy,
              n[1] * l + n[0] * 0.16 * Math.sin(t * 4.2) * giddy,
            ),
            m = 3;
          return [
            ...lump(c, N - m, t, { size: 1.02, a: a + 0.22 * Math.sin(t * 4.2) * giddy, long: 1 + 0.28 * run - 0.42 * hit }),
            ...span(m - 1, (_, k) => {
              const h = t * 5.2 + (k * TAU) / m,
                q = between(
                  off(c, Math.cos(k * 2) * 0.2, Math.sin(k * 2) * 0.2),
                  off(c, Math.cos(h) * 0.82, -1.02 + Math.sin(h) * 0.24),
                  giddy,
                );
              return [...drop(q, R * mix(0.32, 0.15, giddy)).slice(0, 6), R * 0.12 * Math.sin(h) * giddy];
            }),
          ];
        },
      };
    },
    /** Puts up its fists and boxes at your pointer: weaves, jabs, and swings one from the floor. */
    box(desk) {
      const { ptr, x: at } = desk;
      if (!ptr || desk.world.i > 15 || desk.perch.kind === 'hang') return null;
      const d = far(ptr, at);
      if (d < 1.5 || d > 8) return null;
      const x = [...at];
      let aim = angle(x, ptr);
      const blows = [0.8, 1.04, 1.62, 1.84, 2.06, 2.85],
        life = 3.65,
        last = blows.length - 1;
      const fist = (i, t) => {
        const side = i ? 1 : -1,
          own = blows.map((s, k) => [s, k]).filter(([, k]) => k % 2 === i),
          hit = own.reduce((m, [s, k]) => Math.max(m, (k === last ? 1.25 : 1) * hump(t - s, t < s ? 0.06 : 0.11)), 0),
          up = rise(t, 0.1, 0.5) * gone(t, life - 0.45, life - 0.1),
          back = i === last % 2 ? hump(t - blows[last] + 0.34, 0.16) : 0,
          u = [Math.cos(aim), Math.sin(aim)],
          l = mix(0.35, 0.78 + 0.95 * hit - 0.75 * back, up),
          s = side * mix(0.25, 0.46 - 0.34 * hit, up);
        return off(x, u[0] * l - u[1] * s, u[1] * l + u[0] * s + 0.1 * Math.sin(t * 9 + i * 2) * up * (1 - hit) + 0.45 * back);
      };
      return {
        life,
        clean: true,
        firm: 9,
        beats: blows.map((s, k) => [s, k === last ? 0.28 : 0.09]),
        shape: t => {
          if (desk.ptr) {
            const to = angle(x, desk.ptr),
              turn = Math.atan2(Math.sin(to - aim), Math.cos(to - aim));
            aim += turn * 0.1;
          }
          const up = rise(t, 0.1, 0.5) * gone(t, life - 0.4, life),
            duck = 0.14 * Math.sin(t * 5.4) * up,
            u = [Math.cos(aim), Math.sin(aim)];
          return [
            ...lump(
              off(x, -u[1] * duck - u[0] * 0.12 * up, u[0] * duck - u[1] * 0.12 * up + 0.05 * Math.abs(Math.sin(t * 10.8)) * up),
              12,
              t,
              { size: 1.12, a: aim + Math.PI / 2, long: 1.08 },
            ),
            ...lump(fist(0, t), 5, t, { size: 1.06 }),
            ...lump(fist(1, t), 5, t, { size: 1.06 }),
          ];
        },
        cords: (t, real) =>
          [12, 17]
            .map(k => ({ a: real(0, 12), b: real(k, 5), w: 0.15, web: 0.2, both: true, bow: (k === 12 ? -1 : 1) * 0.14 }))
            .filter(q => far(q.a, q.b) > 0.72),
      };
    },
    /** Throws itself down and drums on the window with both fists. Then it lies there and sulks. */
    tantrum(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || (l.b - l.a) / R < 1.6) return null;
      const x0 = clamp(desk.x[0], l.a + R * 0.5, l.b - R * 0.5),
        begin = 0.5,
        beat = 0.15,
        blows = pick([10, 13]),
        end = begin + blows * beat,
        sulk = any(0.9, 1.6),
        life = end + sulk + 0.5,
        all = span(blows - 1, (_, i) => begin + (i + 0.8) * beat);
      return {
        life,
        id: desk.perch.id,
        clean: true,
        firm: 9,
        then: l.perchAt(x0),
        beats: hits(all, 0.07),
        waves: all.map((s, i) => [s, [x0 + (i % 2 ? 1 : -1) * R * 0.82, l.y + R * 0.15], 0.22, desk.perch.id]),
        shape: t => {
          const flat = rise(t, 0.15, 0.45) * gone(t, life - 0.4, life),
            p = clamp((t - begin) / beat, 0, blows),
            mad = flat * gone(t, end, end + 0.15),
            sigh = rise(t, end + 0.3, end + 0.7) * gone(t, life - 0.4, life) * Math.sin((t - end) * 4.4);
          return [
            ...lump([x0 + 0.05 * Math.sin(t * 41) * mad * R, l.y - R * (mix(0.6, 0.4, flat) + 0.05 * sigh)], 12, t, {
              size: 1.12 + 0.03 * sigh,
              a: 0,
              long: mix(1, 1.42, flat),
            }),
            ...[-1, 1].flatMap((side, i) => {
              const h = Math.max(Math.sin(Math.PI * (p + i)), 0) ** 0.7 * mad;
              return lump([x0 + side * mix(0.3, 0.92, flat) * R, l.y - R * (mix(0.55, 0.24, flat) + 0.8 * h)], 5, t, {
                size: 1.0 + 0.06 * h,
                a: 0,
                long: mix(1, 1.18 - 0.22 * h, flat),
              });
            }),
          ];
        },
        cords: (t, real) =>
          [12, 17]
            .map(k => ({ a: real(0, 12), b: real(k, 5), w: 0.13, web: 0.19, both: true, bow: (k === 12 ? 1 : -1) * 0.3 }))
            .filter(q => far(q.a, q.b) > 0.74),
      };
    },
    /** A-a-a... and it sneezes itself all over the place. The drops look sheepish and crawl back. */
    sneeze(desk) {
      const x = [...desk.x],
        side = x[0] - desk.screen[0] > desk.screen[2] - x[0] ? -1 : 1;
      if (!within(desk.screen, around(x, side < 0 ? 4 : 1, 1.4, side < 0 ? 1 : 4, 1))) return null;
      const gasps = [0.45, 0.95, 1.5],
        blow = 2.0,
        m = 8,
        life = blow + 2.4,
        parts = span(m - 1, (_, k) => ({
          a: any(-0.42, 0.26),
          l: any(1.6, 3.5),
          late: any(0, 0.09),
          back: blow + 0.75 + any(0, 0.5),
          took: any(0.7, 1.0),
          sag: any(0.2, 0.6),
          r: any(0.15, 0.24),
          s: any(0, TAU),
        }));
      return {
        life,
        clean: true,
        firm: 8,
        beats: [[blow, 0.5]],
        shape: t => {
          const air = clamp(gasps.reduce((sum, s) => sum + 0.34 * rise(t, s, s + 0.28), 0)) * gone(t, blow - 0.05, blow + 0.03),
            kick = hump(t - blow - 0.06, 0.12),
            sag = rise(t, blow + 0.4, blow + 0.8) * gone(t, life - 0.6, life - 0.1),
            c = off(x, -side * (0.24 * air + 0.34 * kick), -0.16 * air + 0.1 * sag);
          return [
            ...lump(c, N - m, t, {
              size: 1.12 + 0.13 * air,
              a: Math.PI / 2 + side * (-0.45 * air + 0.7 * kick),
              long: 1 + 0.2 * air - 0.25 * kick - 0.1 * sag,
            }),
            ...parts.map((q, k) => {
              const seat = off(c, side * 0.3 * Math.cos(q.s), 0.3 * Math.sin(q.s)),
                f = soar((t - blow - q.late) / 0.42),
                fall = q.sag * ease((t - blow - 0.25) / 0.5),
                land = [x[0] + side * Math.cos(q.a) * q.l * f * R, x[1] + (Math.sin(q.a) * q.l * f + fall) * R],
                home = ease((t - q.back) / q.took),
                p = between(t < blow ? seat : land, c, home);
              return drop(
                [p[0], p[1] - 0.1 * R * Math.abs(Math.sin((t - q.back) * 11)) * Math.sin(Math.PI * home)],
                R * mix(0.34, q.r, clamp(f * 1.6) * (1 - home)),
                t < blow + 0.4 ? (side > 0 ? q.a : Math.PI - q.a) : angle(p, c),
                1 + 1.1 * hump(t - blow - 0.12, 0.12) + 0.4 * Math.sin(Math.PI * home),
              );
            }),
          ];
        },
      };
    },
    /** Taps your pointer on the shoulder, first on one side, then on the other. */
    pester(desk) {
      const { ptr, x } = desk;
      if (!ptr || desk.world.i > 25 || desk.world.i < 0.4) return null;
      const d = far(ptr, x);
      if (d < 1.35 || d > 3.6) return null;
      const taps = [0.62, 0.84, 1.5, 1.72, 1.94],
        life = 2.5,
        home = [...x];
      let to = [...ptr];
      return {
        life,
        beats: hits(taps, 0.03),
        shape: t => {
          to = desk.ptr ?? to;
          const a = angle(home, to);
          return lump(off(home, Math.cos(a) * 0.1, Math.sin(a) * 0.1), N, t, { a, long: 1.08 });
        },
        cords: t => {
          const out = rise(t, 0, 0.45) * gone(t, life - 0.4, life),
            way = mix(-1, 1, rise(t, 1.02, 1.36)),
            touch = over(taps, t, 0.055),
            a = angle(home, to),
            nib = off(to, 0.06, 0.1),
            gap = 0.42 - 0.33 * touch,
            b = off(nib, -Math.sin(a) * way * gap - Math.cos(a) * 0.1, Math.cos(a) * way * gap - Math.sin(a) * 0.1);
          return out < 0.08 ? [] : [{ b: between(home, b, out), w: 0.11, web: 0.3, bow: -way * 0.34 }];
        },
      };
    },
    /** Flops against the inside of your screen, sticks, slides down by jerks and lets go with a smack. */
    press(desk) {
      const x = [...desk.x],
        room = (desk.screen[3] - x[1]) / R - 1.9;
      if (room < 0.5 || !within(desk.screen, around(x, 1.9, 1.6, 1.9, 1.5))) return null;
      const slips = [1.0, 1.55, 1.8, 2.5],
        deep = Math.min(room, any(0.8, 1.5)),
        life = 3.6,
        off_ = life - 0.55;
      return {
        life,
        over: true,
        clean: true,
        firm: 8,
        beats: [
          [0.34, 0.35],
          [off_, 0.3],
        ],
        shape: t => {
          const near = soar((t - 0.2) / 0.14) * gone(t, off_, off_ + 0.16),
            slide = deep * slips.reduce((sum, s) => sum + rise(t, s, s + 0.16) / slips.length, 0) * gone(t, off_ + 0.1, life),
            c = off(x, 0.02 * Math.sin(t * 30) * hump(t - 0.4, 0.1), slide - 0.14 * hump(t - 0.14, 0.08));
          return [
            ...lump(c, 12, t, { size: mix(1.1, 1.62, near), a: Math.PI / 2, long: 1 - 0.1 * hump(t - 0.38, 0.1) + 0.1 * slide * near }),
            ...[-1, 1].flatMap(s =>
              lump(off(c, s * mix(0.3, 1.22, near), mix(0, -0.8, near) - 0.34 * slide * near), 5, t, {
                size: mix(1, 1.42, near),
                a: Math.PI / 2 + s * 0.4,
                long: 1.1 + 0.22 * slide * near,
              }),
            ),
          ];
        },
        cords: (t, real) => {
          const near = soar((t - 0.2) / 0.14) * gone(t, off_, off_ + 0.16);
          return near < 0.4
            ? []
            : [12, 17].map((k, i) => ({
                a: real(0, 12),
                b: real(k, 5),
                w: 0.24,
                web: 0.16,
                both: true,
                taut: true,
                bow: i ? -0.12 : 0.12,
              }));
        },
      };
    },
    /** Makes itself small and pitiful, and then it is all over you. */
    boo(desk) {
      const x = [...desk.x];
      if (!within(desk.screen, around(x, 2.1, 2.1, 2.1, 1.7))) return null;
      const wait = any(1.0, 1.7),
        life = wait + 2.0,
        turn = any(0, TAU),
        arms = 6;
      return {
        life,
        over: true,
        clean: true,
        firm: 9,
        beats: [[wait + 0.1, 0.6]],
        shape: t => {
          const small = rise(t, 0, 0.4) * gone(t, wait, wait + 0.06),
            big = soar((t - wait) / 0.12) * gone(t, wait + 0.75, wait + 1.2),
            ha = rise(t, wait + 1.2, wait + 1.3) * gone(t, life - 0.3, life),
            q = Math.sin(t * 24) * ha;
          return lump(off(x, 0.025 * Math.sin(t * 57) * small, 0.28 * small - 0.06 * Math.abs(q)), N, t, {
            size: 1 - 0.3 * small + 0.3 * big + 0.02 * Math.sin(t * 60) * big,
            a: Math.PI / 2,
            long: 1 - 0.12 * small + 0.12 * q,
          });
        },
        cords: t => {
          const big = soar((t - wait) / 0.13) * gone(t, wait + 0.75, wait + 1.15);
          return big < 0.1
            ? []
            : span(arms - 1, (_, i) => {
                const a = turn + (i * TAU) / arms,
                  l = (0.95 + 1.05 * big) * (1 + 0.06 * Math.sin(i * 2.6));
                return { b: off(x, Math.cos(a) * l, Math.sin(a) * l), w: 0.2, web: 0.36, bow: 0.16 * Math.sin(t * 19 + i * 2) };
              });
        },
      };
    },
  });
})();
