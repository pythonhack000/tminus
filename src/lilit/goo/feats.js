/* Things no creature here can do with its body: it gallops, juggles with itself, runs down the glass like wax, goes off as a flock and comes back as one. All of it with its own lumps. */
(() => {
  const { STAY, TRAVEL, tools } = window.LilitTricks,
    { TAU, clamp, mix, any, pick, sign, ease, hump, span, bend } = window.LilitKit,
    { N, GOLD, soar, far, between, off, lump, rope, fat, ledge, onTop } = tools,
    R = 430;
  const rise = (t, a, b) => ease((t - a) / (b - a)),
    gone = (t, a, b) => 1 - rise(t, a, b),
    arc = v => 4 * v * (1 - v);
  const within = ([x0, y0, x1, y1], [a, b, c, d]) => a > x0 && b > y0 && c < x1 && d < y1,
    box = (p, l, t, r, b) => [p[0] - l * R, p[1] - t * R, p[0] + r * R, p[1] + b * R];
  const drop = ([x, y], r, a = Math.PI / 2, long = 1) => {
    const d = r * 0.5 * (long - 1),
      c = Math.cos(a) * d,
      s = Math.sin(a) * d;
    return [x - c, y - s, r, x + c, y + s, r * 0.94, 0.04 * R];
  }; // a single lump

  Object.assign(STAY, {
    /** Gets up on four legs and gallops along the edge; at the end it digs its heels in and slides. */
    gallop(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || l.room < 3.4) return null;
      const pace = any(1.9, 2.4),
        speed = 2 * pace,
        go = Math.min(any(4, 9), l.room - 0.3),
        up = 0.45,
        run = go / speed,
        skid = 0.5,
        life = up + run + skid + 0.15,
        x0 = desk.x[0],
        { dir } = l,
        tall = 0.92;
      const where = t => {
          const v = Math.max(t - up, 0);
          return v < run ? ((go * v) / run) * mix(ease(v / 0.4), 1, clamp(v / 0.4)) : go + 0.3 * soar((v - run) / skid);
        },
        stands = t => rise(t, 0.1, up) * gone(t, life - 0.28, life),
        stops = t => rise(t, up + run - 0.06, up + run + 0.08);
      const torso = t => {
        const on = stands(t),
          s = stops(t),
          beat = TAU * pace * t,
          tilt = on * (0.2 * Math.sin(beat) * (1 - s) - 0.3 * s),
          y = mix(0.58, tall + 0.13 * Math.cos(beat + 0.6) * (1 - s) - 0.16 * s, on),
          c = [x0 + dir * where(t) * R, l.y - y * R];
        return { c, u: [dir * Math.cos(tilt), Math.sin(tilt)], on };
      };
      return {
        life,
        id: desk.perch.id,
        clean: true,
        firm: 5,
        then: l.perchAt(x0 + dir * (go + 0.3) * R),
        beats: [[up + run + 0.02, 0.16]],
        shape: t => {
          const { c, u, on } = torso(t),
            bow = 0.1 * Math.sin(TAU * pace * t + 1.8) * on,
            long = mix(0.45, 0.8, on);
          return rope(
            f => {
              const s = mix(-1, 1, f) * long,
                v = bow * (1 - (s / long) ** 2);
              return off(c, u[0] * s, u[1] * s - v);
            },
            f => mix(0.52, 0.3, on) * (1 + on * (0.3 * hump(f - 0.84, 0.17) + 0.16 * hump(f - 0.18, 0.16) - 0.16 * hump(f - 0.5, 0.16))),
            t,
          );
        },
        cords: t => {
          const { c, u, on } = torso(t),
            s = stops(t);
          return on < 0.15
            ? []
            : [
                [0.62, 0.02],
                [0.56, 0.16],
                [-0.6, 0.52],
                [-0.52, 0.66],
              ].map(([at, late], i) => {
                const hip = off(c, u[0] * at, u[1] * at + 0.12),
                  p = (t * pace + late) % 1,
                  plant = p < 0.42,
                  v = plant ? p / 0.42 : (p - 0.42) / 0.58,
                  step = plant ? mix(0.42, -0.42, v) : mix(-0.42, 0.42, ease(v)),
                  lift = plant ? 0 : 0.36 * Math.sin(Math.PI * v),
                  foot = [hip[0] + dir * mix(step, 0.42 + (i % 2) * 0.1, s) * R, l.y - (0.05 + lift * (1 - s)) * R];
                return { a: hip, b: between(hip, foot, on), w: 0.125, web: 0.2, bow: (i < 2 ? 0.16 : -0.22) * dir * (plant ? 0.7 : 1.5) };
              });
        },
      };
    },
    /** Five lumps of it hang in a row on cords. The one at the end swings in, and the one at the other end flies out. */
    cradle(desk) {
      const [x0, y0, x1, y1] = desk.screen,
        long = any(1.35, 1.75),
        beams = [
          { y: y0, a: x0, b: x1 },
          ...desk.windows
            .filter((w, i) =>
              desk.windows.slice(0, i).every(({ box: [a, b, c, d] }) => a > w.box[2] || c < w.box[0] || b > w.box[3] || d < w.box[3]),
            )
            .map(({ id, box: [a, , c, d] }) => ({ id, y: d, a: Math.max(a, x0), b: Math.min(c, x1) })),
        ]
          .filter(q => q.y >= y0 && q.y + (long + 0.9) * R < y1 && q.b - q.a > 3.2 * R)
          .map(q => ({ ...q, x: clamp(desk.x[0], q.a + 1.7 * R, q.b - 1.7 * R) }))
          .filter(q => q.x - R * (1.4 + long * 0.8) > x0 && q.x + R * (1.4 + long * 0.8) < x1 && far([q.x, q.y + long * R], desk.x) < 2.6);
      if (!beams.length) return null;
      const { id, x, y } = beams.reduce((a, b) => (far([b.x, b.y + long * R], desk.x) < far([a.x, a.y + long * R], desk.x) ? b : a)),
        lots = [5, 4, 4, 4, 5],
        starts = [0, 5, 9, 13, 17],
        gap = 0.66,
        beat = 0.56 * Math.sqrt(long),
        begin = 0.75,
        clacks = pick([7, 9, 11]),
        life = begin + clacks * beat + 0.55,
        wide = any(0.8, 1.05),
        side = sign();
      const lean = (i, t) => {
          const v = (t - begin) / beat + 0.5,
            n = Math.floor(v),
            out = Math.sin(Math.PI * (v - n)) * wide * 0.93 ** Math.max(n, 0) * rise(t, 0.35, begin) * gone(t, life - 0.6, life - 0.1),
            k = (n % 2 ? 1 : -1) * side;
          return i === (k < 0 ? 0 : 4) ? k * out : 0;
        },
        top = i => [x + (i - 2) * gap * R, y],
        at = (i, t) => {
          const a = lean(i, t) + 0.012 * Math.sin(t * 31 + i);
          return off(top(i), Math.sin(a) * long, Math.cos(a) * long);
        };
      return {
        life,
        id,
        clean: true,
        slow: 0.5,
        firm: 5,
        beats: span(clacks - 1, (_, n) => [begin + (n + 0.5) * beat, 0.045]),
        shape: t =>
          lots.flatMap((n, i) => {
            const a = lean(i, t);
            return lump(at(i, t), n, t * 0.3, { size: 1.06, a: Math.PI / 2 - a, long: 1 + 0.12 * Math.abs(a) });
          }),
        cords: (t, real) => {
          const shot = soar(t / 0.4),
            loose = rise(t, life - 0.28, life - 0.05);
          return lots
            .map((n, i) => {
              const c = real(starts[i], n);
              return { a: c, b: between(c, top(i), shot * (1 - loose)), w: 0.052, web: 0.11, both: true };
            })
            .filter(q => far(q.a, q.b) > 0.4);
        },
      };
    },
    /** Pours itself out over the bottom of a window and slops about in it. Come near and the water stands up under your pointer. */
    flood(desk) {
      const w = desk.windows.find(q => q.id === desk.perch.id),
        [x0, y0, x1, y1] = desk.screen;
      if (!w || desk.perch.low || desk.windows.indexOf(w) > 0) return null;
      const a = Math.max(w.box[0], x0) + R * 0.1,
        b = Math.min(w.box[2], x1) - R * 0.1,
        bed = Math.min(w.box[3], y1) - R * 0.05;
      if (b - a < 3.4 * R || w.box[3] > y1 + R || bed - w.box[1] < 2.5 * R) return null;
      const wide = Math.min((b - a) / R, any(4.8, 5.8)),
        m = clamp(desk.x[0], a + (wide * R) / 2, b - (wide * R) / 2),
        x = [...desk.x],
        well = [m, bed - R * 0.5],
        d = far(x, well);
      if (d > 9) return null;
      const falls = 0.35 + d * 0.055,
        begin = falls + 0.1,
        spread = 0.55,
        stay = any(3.2, 4.6),
        end = begin + stay,
        life = end + 0.75,
        deep = 2.5 / wide,
        k0 = Math.PI,
        side = sign(),
        at = clamp(m + side * wide * 0.32 * R, a + R, b - R);
      let near = 0,
        px = m,
        last = 0;
      const surface = (f, t) => {
        const s = t - begin,
          out = clamp(s / spread),
          calm = Math.exp(-s * 0.3),
          g =
            side * 0.95 * Math.sin(s * 4.1) * Math.cos(k0 * f) * calm +
            0.45 * Math.sin(s * 7.6 + 1) * Math.cos(2 * k0 * f) * calm +
            0.1 * Math.sin(s * 11 - f * 13) * calm;
        return (
          deep * (1 + 0.72 * g) +
          near * 0.62 * hump((m + (f - 0.5) * wide * R - px) / R, 0.55) +
          0.5 * Math.exp(-((Math.abs(f - 0.5) - 0.5 * soar(out)) ** 2) / 0.003) * (1 - out)
        );
      };
      return {
        life,
        id: w.id,
        clean: true,
        firm: 5,
        then: { kind: 'hang', id: w.id, side: 'bottom', f: clamp((at - w.box[0]) / (w.box[2] - w.box[0])), rope: any(1.1, 1.6) },
        beats: [[begin, 0.12]],
        shape: t => {
          if (t < begin) {
            const head = clamp(t / falls) ** 1.9,
              tail = clamp((t - 0.18) / falls) ** 1.9,
              l = Math.max(head - tail, 0.02) * d;
            return l < 0.6
              ? lump(between(x, well, (head + tail) / 2), N, t, { a: Math.PI / 2, long: 1 + l * 0.4 })
              : rope(
                  f => between(x, well, mix(tail, head, f)),
                  f => fat(l) * mix(0.8, 1.15, f),
                  t,
                );
          }
          const dt = t - last;
          last = t;
          const p = desk.ptr,
            close = p && Math.abs(p[0] - m) < wide * R * 0.55 && Math.abs(p[1] - bed) < R * 2.4;
          near += ((close ? 1 : 0) - near) * clamp(dt * 5);
          if (close) px += (p[0] - px) * clamp(dt * 9);
          const out = soar((t - begin) / spread),
            back = rise(t, end, life - 0.1),
            half = (wide / 2) * mix(0.16, 1, out) * mix(1, 0.12, back),
            c = mix(m, at, back);
          return span(N - 1, (_, i) => {
            const pole = f => {
                const h = clamp(surface(clamp(f), t) * mix(1, wide / 2 / half, 0.72 * Math.max(1 - out, back)), 0.12, 1.5);
                const thin = h * mix(1, 1 - 0.72 * Math.abs(clamp(f) * 2 - 1) ** 5, out * (1 - back));
                return [c + (f - 0.5) * 2 * half * R, bed - thin * R * 0.5, thin * R * 0.52];
              },
              f = (i + 0.5) / N;
            return [...pole(f - 1.3 / N), ...pole(f + 1.3 / N), 0.02 * R];
          });
        },
      };
    },
    /** While you type it types along: a row of lumps, and every key of yours throws one of them up. */
    typist(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || (l.b - l.a) / R < 4 || desk.world.k > 1.2) return null;
      const lots = [4, 3, 3, 3, 3, 3, 3],
        wide = 0.54,
        x0 = clamp(desk.x[0], l.a + R * 1.3, l.b - R * 1.3),
        life = any(6, 9),
        hits = lots.map(() => -9);
      let was = desk.world.k,
        next = 0;
      return {
        life,
        id: desk.perch.id,
        clean: true,
        firm: 7,
        then: l.perchAt(x0),
        shape: t => {
          const { k } = desk.world;
          if (k < was - 0.02 && t > 0.3 && t < life - 0.5) {
            next = (next + pick([2, 3, 4, 5])) % 7;
            hits[next] = t;
          }
          was = k;
          const on = rise(t, 0, 0.4) * gone(t, life - 0.4, life);
          return lots.flatMap((n, i) => {
            const v = clamp((t - hits[i]) / 0.34),
              land = hump(t - hits[i] - 0.39, 0.05),
              up = arc(v) * 1.05;
            return lump([x0 + (i - 3) * wide * on * R, l.y - R * (0.34 + up)], n, t * 0.4, {
              size: 1.0,
              a: Math.PI / 2,
              long: 1.12 + 0.35 * hump(v - 0.2, 0.16) - 0.32 * land + 0.05 * Math.sin(t * 4 + i),
            });
          });
        },
      };
    },
    /** A piece of it goes down on a cord and comes up again. It lets it sleep down there, and sends it once round the world. */
    yoyo(desk) {
      const x = [...desk.x],
        down = any(1.9, 2.5),
        hand = off(x, 0.1 * sign(), 0);
      if (!within(desk.screen, box(x, 1.2, 0.6, 1.2, down + 0.5))) return null;
      const free = within(desk.screen, box(x, down + 0.5, down + 0.5, down + 0.5, 0.5)),
        way = sign(),
        throws = [
          { s: 0.3, l: down * 0.7, took: 0.95 },
          { s: 1.3, l: down, took: 1.0 },
          { s: 2.35, l: down, took: 1.7, sleeps: true },
          ...(free ? [{ s: 4.15, l: down * 0.92, took: 1.55, round: true }] : []),
        ],
        last = throws.at(-1),
        life = last.s + last.took + 0.3;
      const ball = t => {
        const q = throws.findLast(p => t >= p.s) ?? throws[0],
          u = clamp((t - q.s) / q.took),
          f = q.sleeps
            ? Math.min(soar(u / 0.22), 1 - ease((u - 0.8) / 0.2))
            : q.round
              ? Math.min(soar(u / 0.18), 1 - ease((u - 0.84) / 0.16))
              : Math.sin(Math.PI * u) ** 0.7,
          a = Math.PI / 2 + (q.round ? way * TAU * clamp((u - 0.1) / 0.8) ** 1.2 : q.sleeps ? 0.16 * Math.sin(t * 6) * f : 0),
          l = 0.3 + (q.l - 0.3) * f;
        return { p: off(hand, Math.cos(a) * l, Math.sin(a) * l), f, a };
      };
      return {
        life,
        clean: true,
        firm: 8,
        beats: throws.map(q => [q.s + q.took * 0.97, 0.1]),
        shape: t => {
          const { p, f, a } = ball(t),
            tug = f * 0.1;
          return [
            ...lump(off(x, -Math.cos(a) * tug, -Math.sin(a) * tug - 0.06 * hump(f - 0.5, 0.3)), 17, t, {
              size: 1.05,
              a,
              long: 1 + 0.14 * f,
            }),
            ...lump(p, 5, t, { size: 1.02, a: t * 13 * way, long: 1.13, spin: 0 }),
          ];
        },
        cords: (t, real) => {
          const c = real(0, 17),
            b = real(17, 5);
          return far(c, b) > 0.62 ? [{ a: c, b, w: 0.062, web: 0.2, both: true }] : [];
        },
      };
    },
    /** Juggles with three pieces of itself. */
    juggle(desk) {
      const x = [...desk.x],
        c = off(x, 0, onTop(desk) ? 0.1 : 0.35),
        high = any(1.5, 1.95);
      if (desk.perch.kind === 'hang' || !within(desk.screen, box(c, 1.3, high + 1.1, 1.3, 0.5))) return null;
      const beat = any(0.5, 0.58),
        life = any(4.2, 5.8),
        hold = 0.34,
        lift = 0.62,
        hands = 2 * beat; // a piece is in a hand for a third of the time and in the air for the rest
      const piece = (i, t) => {
        const v = t / hands + (i / 3) * 2,
          n = Math.floor(v),
          u = v - n,
          side = n % 2 ? 1 : -1,
          home = rise(t, life - 0.55, life - 0.1),
          on = rise(t, 0.1, 0.55);
        const p =
          u < hold
            ? [side * mix(0.86, 0.46, ease(u / hold)), -lift + 0.16 * Math.sin((Math.PI * u) / hold)]
            : [mix(side * 0.46, -side * 0.86, (u - hold) / (1 - hold)), -lift - high * arc((u - hold) / (1 - hold))];
        const s = (i * TAU) / 3;
        return off(
          c,
          mix(mix(Math.cos(s) * 0.3, p[0], on), Math.cos(s) * 0.3, home),
          mix(mix(Math.sin(s) * 0.2, p[1], on), Math.sin(s) * 0.2, home),
        );
      };
      const hand = (k, t) => {
        const v = t / hands,
          on = rise(t, 0.1, 0.5) * gone(t, life - 0.5, life - 0.15),
          a = Math.PI * v * 3;
        return off(c, k * mix(0.4, 0.66 + 0.2 * Math.cos(a + (k < 0 ? 0 : Math.PI)), on), mix(0, -lift + 0.16 + 0.1 * Math.sin(a), on));
      };
      return {
        life,
        clean: true,
        firm: 9,
        shape: t => [
          ...lump(off(c, 0.05 * Math.sin(t * 5.6), 0.03 * Math.sin(t * 11)), 10, t, {
            size: 1.12,
            a: 0.08 * Math.sin(t * 5.6),
            long: 1.12,
          }),
          ...[0, 1, 2].flatMap(i => lump(piece(i, t), 4, t, { size: 0.98, a: t * 5 + i, long: 1.12 })),
        ],
        cords: t =>
          t > 0.3 && t < life - 0.3
            ? [-1, 1].map(k => ({ a: off(c, k * 0.34, -0.12), b: hand(k, t), w: 0.125, web: 0.2, bow: -k * 0.3 }))
            : [],
      };
    },
    /** Goes for your pointer as a swarm, flies round it from all sides and is one again. */
    mob(desk) {
      const { ptr } = desk,
        x = [...desk.x];
      if (!ptr || desk.world.i > 15) return null;
      const d = far(ptr, x);
      if (d < 2.2 || d > 7) return null;
      let c = [...ptr];
      const go = 0.35 + d * 0.07,
        turn = sign(),
        life = go + any(2.6, 3.6) + go,
        back = life - go,
        own = span(N - 1, (_, k) => ({
          a: any(0, TAU),
          r: any(0.55, 1.25),
          w: any(2.6, 4.6),
          late: any(0, 0.22),
          s: any(0, TAU),
          tilt: any(0, Math.PI),
          flat: any(0.55, 0.95),
        })),
        side = any(-0.5, 0.5);
      const at = (k, t) => {
        const q = own[k],
          out = ease((t - q.late) / go),
          home = ease((t - back + 0.1 - q.late * 0.5) / (go * 0.85)),
          a = q.a + turn * q.w * t,
          r = q.r * (1 + 0.18 * Math.sin(t * 5 + q.s)),
          u = Math.cos(a) * r,
          v = Math.sin(a) * r * q.flat,
          ring = off(c, u * Math.cos(q.tilt) - v * Math.sin(q.tilt), u * Math.sin(q.tilt) + v * Math.cos(q.tilt)),
          f = Math.sqrt((k + 0.5) / N) * 0.55,
          seat = off(x, Math.cos(k * GOLD) * f, Math.sin(k * GOLD) * f),
          g = out * (1 - home),
          p = between(seat, ring, g),
          bow = side * Math.sin(Math.PI * g) * d * 0.35;
        return off(p, (-(ring[1] - x[1]) / d / R) * bow, ((ring[0] - x[0]) / d / R) * bow);
      };
      return {
        life,
        clean: true,
        firm: 9,
        beats: [[life - 0.05, 0.25]],
        shape: t => {
          if (desk.ptr) c = between(c, desk.ptr, 0.07);
          const g = rise(t, 0, go * 0.7) * gone(t, life - go * 0.5, life);
          return own.map((q, k) => {
            const p = at(k, t),
              n = at(k, t + 0.02),
              v = [n[0] - p[0], n[1] - p[1]],
              quick = Math.hypot(...v) / R / 0.02;
            return drop(p, R * mix(0.36, 0.165 + 0.03 * Math.sin(k * 2.4), g), Math.atan2(v[1], v[0]), 1 + Math.min(quick * 0.22, 1.6) * g);
          });
        },
      };
    },
    /** Goes soft like wax: it hangs over the edge and runs down the glass in drops, some fast and some slow. Then it draws them up again one by one. */
    melt(desk) {
      const l = onTop(desk) && ledge(desk),
        w = l && desk.windows.find(q => q.id === desk.perch.id);
      if (!w || desk.windows.indexOf(w) > 0) return null;
      const room = (Math.min(w.box[3], desk.screen[3]) - l.y) / R - 0.4;
      if (room < 1.6 || (l.b - l.a) / R < 2.2) return null;
      const x0 = clamp(desk.x[0], l.a + R * 0.7, l.b - R * 0.7),
        many = 6,
        life = any(5.4, 7),
        runs = span(many - 1, (_, i) => ({
          u: (i - 2.5) * 0.37 + any(-0.08, 0.08),
          l: Math.min(any(0.8, 3.1), room),
          s: any(0.55, 1.2),
          slow: any(1.3, 2.6),
          back: life - 1.05 + any(0, 0.45),
          snag: any(0.3, 0.7),
        }));
      const at = (q, t) => {
        const v = clamp((t - q.s) / q.slow),
          f = v < q.snag ? 0.62 * ease(v / q.snag) ** 1.5 : 0.62 + 0.38 * ease((v - q.snag) / (1 - q.snag)) ** 2;
        return [x0 + (q.u + 0.03 * Math.sin(q.l * f * 5)) * R, l.y + (-0.18 + (q.l + 0.18) * f * (1 - ease((t - q.back) / 0.28))) * R];
      };
      return {
        life,
        id: w.id,
        clean: true,
        then: l.perchAt(x0),
        beats: runs.map(q => [q.back + 0.27, 0.05]).sort((a, b) => a[0] - b[0]),
        shape: t => {
          const on = rise(t, 0.1, 1.1) * gone(t, life - 0.7, life);
          return [
            ...rope(
              f => [x0 + mix(-1, 1, f) * mix(0.42, 0.98, on) * R, l.y - mix(0.55, 0.13, on) * R],
              f => mix(0.55, 0.3, on) * (1 + 0.1 * Math.sin(f * 11 + t * 2)),
              t,
              N - many,
            ),
            ...runs.map(q => {
              const p = at(q, t),
                g = clamp(((p[1] - l.y) / R) * 2);
              return drop(p, R * mix(0.24, 0.155, g), Math.PI / 2, 1.35);
            }),
          ];
        },
        cords: (t, real) =>
          runs
            .map((q, i) => {
              const p = real(N - many + i, 1),
                a = [x0 + q.u * R, l.y - R * 0.12];
              return { a, b: p, w: 0.1, web: 0.17, both: true };
            })
            .filter(q => q.b[1] - q.a[1] > 0.32 * R),
      };
    },
  });

  Object.assign(TRAVEL, {
    /** Bursts into a flock, and the flock wheels over and settles there as one body. */
    swarm(desk, to, B) {
      const A = [...desk.x],
        d = far(A, B);
      if (d < 2.6 || d > 13) return null;
      const top = off(between(A, B, 0.5), 0, 0),
        aside = Math.min(d * 0.28, 1.9) * sign(),
        m = [
          clamp(top[0] - ((B[1] - A[1]) / d) * aside, desk.screen[0] + R, desk.screen[2] - R),
          clamp(top[1] + ((B[0] - A[0]) / d) * aside, desk.screen[1] + R, desk.screen[3] - R),
        ],
        life = 1.1 + d * 0.13,
        wheel = any(2.2, 3.4) * sign(),
        flat = any(0.35, 0.6),
        own = span(N - 1, (_, k) => ({
          a: k * GOLD,
          r: Math.sqrt((k + 0.5) / N),
          late: any(-0.07, 0.07) + 0.09 * Math.cos(k * GOLD),
          s: any(0, TAU),
        }));
      const at = (k, t) => {
        const q = own[k],
          p = clamp((t - 0.12) / (life - 0.3)),
          f = clamp(ease(p) + q.late * Math.sin(Math.PI * p)),
          open = Math.sin(Math.PI * p) ** 0.55,
          r = q.r * mix(0.55, 1.35, open),
          a = q.a + wheel * t,
          u = Math.cos(a) * r,
          v = Math.sin(a) * r * mix(1, flat, open),
          tilt = wheel * 0.35 * t;
        return off(
          bend(A, m, B, f),
          u * Math.cos(tilt) - v * Math.sin(tilt) + 0.1 * open * Math.sin(t * 7 + q.s),
          u * Math.sin(tilt) + v * Math.cos(tilt) + 0.1 * open * Math.cos(t * 6 + q.s),
        );
      };
      return {
        life,
        clean: true,
        firm: 8,
        beats: [[life - 0.12, 0.2]],
        shape: t => {
          const open = Math.sin(Math.PI * clamp((t - 0.12) / (life - 0.3))) ** 0.55;
          return own.map((q, k) => {
            const p = at(k, t),
              n = at(k, t + 0.02),
              v = [n[0] - p[0], n[1] - p[1]],
              quick = Math.hypot(...v) / R / 0.02;
            return drop(
              p,
              R * mix(0.37, 0.175 + 0.03 * Math.sin(k * 2.4), open),
              Math.atan2(v[1], v[0]),
              1 + Math.min(quick * 0.18, 1.5) * open,
            );
          });
        },
      };
    },
    /** Goes over the screen like a flat stone over water. Whatever window it touches gives way in rings. */
    skim(desk, to, B) {
      const A = [...desk.x],
        d = far(A, B);
      if (d < 4 || d > 14 || Math.abs(B[1] - A[1]) > Math.abs(B[0] - A[0]) * 1.2) return null;
      const n = pick([3, 4]),
        steps = span(n, (_, i) => 0.82 ** i),
        all = steps.reduce((a, b) => a + b, 0),
        legs = [];
      let f = 0,
        s = 0.34;
      for (const w of steps) {
        const g = f + w / all,
          took = 0.15 + (w / all) * d * 0.085;
        legs.push({ f, g, s, took, up: 0.34 + 1.0 * w * Math.min(d / 8, 1) });
        f = g;
        s += took;
      }
      const life = s + 0.2,
        way = Math.sign(B[0] - A[0]) || 1,
        spots = legs.slice(0, -1).map(q => {
          const p = between(A, B, q.g);
          return { p, t: q.s + q.took, id: desk.topAt(p)?.id };
        });
      return {
        life,
        firm: 8,
        clean: true,
        beats: legs.map((q, i) => [q.s + q.took, i === n ? 0.3 : 0.1]),
        waves: spots.filter(q => q.id !== undefined).map((q, i) => [q.t, q.p, 0.9 * 0.85 ** i, q.id]),
        shape: t => {
          if (t < 0.34)
            return lump(off(A, -way * 0.3 * ease(t / 0.3), -0.1 * ease(t / 0.3)), N, t, {
              a: way * 0.3 * ease(t / 0.3),
              long: 1 + 0.35 * ease(t / 0.3),
            });
          const q = legs.findLast(p => t >= p.s) ?? legs[0],
            v = clamp((t - q.s) / q.took),
            flat = Math.max(hump(v, 0.14) * +(q !== legs[0]), hump(v - 1, 0.14));
          return lump(off(between(A, B, mix(q.f, q.g, v)), 0, -q.up * arc(v)), N, t * 2, {
            a: Math.atan2(B[1] - A[1] - q.up * R * 4 * (1 - 2 * v) * 0.35, B[0] - A[0]) * (t > life - 0.2 ? 0 : 1),
            long: mix(1.55, 2.0, flat) * gone(t, life - 0.2, life) + rise(t, life - 0.2, life),
          });
        },
      };
    },
    /** Cracks itself like a whip: the end of it is there already, the weight runs along the line and arrives with a bang. */
    crack(desk, to, B) {
      const A = [...desk.x],
        d = far(A, B);
      if (d < 2.8 || d > 10) return null;
      const u = [(B[0] - A[0]) / d / R, (B[1] - A[1]) / d / R],
        shoot = 0.3,
        run = 0.34 + d * 0.045,
        bang = shoot + 0.12 + run,
        life = bang + 0.28,
        up = sign() * (Math.abs(u[0]) > 0.5 ? -Math.sign(u[0]) : 1),
        high = any(0.8, 1.2);
      return {
        life,
        firm: 8,
        clean: true,
        beats: [[bang, 0.5]],
        shape: t => {
          const head = soar(t / shoot),
            s = clamp((t - shoot - 0.06) / (run + 0.06)) ** 1.35,
            tail = clamp((t - shoot - run * 0.35) / (run * 0.65 + 0.06)) ** 1.6,
            long = Math.max((head - tail) * d, 0.02);
          if (long < 0.7)
            return lump(between(A, B, (head + tail) / 2), N, t, { a: Math.atan2(u[1], u[0]), long: 1 + 0.5 * hump(t - bang, 0.05) });
          const w = mix(0.16, 0.07, s),
            thick = fat(long);
          return rope(
            f => {
              const g = mix(tail, head, f),
                v = up * high * (1 - s * 0.35) * Math.exp(-(((g - s) / w) ** 2)) * rise(t, shoot - 0.05, shoot + 0.1);
              return off(between(A, B, g), -u[1] * v, u[0] * v);
            },
            f => {
              const g = mix(tail, head, f);
              return thick * (0.42 + 1.9 * Math.exp(-(((g - s) / 0.17) ** 2))) * mix(1, 0.8, f);
            },
            t,
          );
        },
      };
    },
  });
})();
