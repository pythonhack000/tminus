/* The rude half of its numbers. They answer to you: it calls you over, strikes and stops short, mocks your pointer, walks as if the screen were its own. The rest is about its flesh, which nothing on this planet has. */
(() => {
  const { STAY, TRAVEL, tools } = window.LilitTricks,
    { TAU, clamp, mix, any, pick, sign, ease, hump, span } = window.LilitKit,
    { N, GOLD, soar, far, between, off, lump, rope, fat, inside, ledge, onTop, curled, cut } = tools,
    R = 430,
    BIRD = window.LilitKit.TALL < 50 ? 1.75 : 1.4; // how tall the hand is, in R: more on a phone, where the body is small itself
  const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]),
    kept = ([x0, y0, x1, y1], p, pad) => [clamp(p[0], x0 + pad * R, x1 - pad * R), clamp(p[1], y0 + pad * R, y1 - pad * R)];

  /* A pointer one high with its tip in the corner, and a fist with one finger up. x and y of both ends of a stroke, then how thick it is. */
  const ARROW = cut([
    [0.1, 0.16, 0.1, 0.76, 0.12],
    [0.24, 0.34, 0.24, 0.66, 0.125],
    [0.38, 0.46, 0.38, 0.6, 0.125],
    [0.5, 0.56, 0.52, 0.57, 0.105],
    [0.27, 0.62, 0.4, 0.92, 0.125],
  ]);
  /* A woman's fist with one finger out of it: palm, wrist, three folded fingers, the finger joint by joint with a long nail, the thumb across. The last two numbers are how thick it is at both ends. */
  const HAND = cut([
    [-0.27, 0.6, 0.29, 0.6, 0.165, 0.16],
    [-0.25, 0.8, 0.25, 0.8, 0.16, 0.155],
    [-0.16, 0.99, 0.16, 0.99, 0.15, 0.145],
    [-0.08, 1.2, 0.1, 1.2, 0.13, 0.13],
    [-0.35, 0.34, -0.34, 0.58, 0.118, 0.112],
    [0.15, 0.33, 0.15, 0.58, 0.12, 0.112],
    [0.38, 0.41, 0.37, 0.62, 0.102, 0.095],
    [-0.1, 0.46, -0.1, 0.1, 0.138, 0.118],
    [-0.1, 0.1, -0.09, -0.24, 0.13, 0.108],
    [-0.09, -0.24, -0.075, -0.5, 0.118, 0.092],
    [-0.075, -0.5, -0.05, -0.86, 0.078, 0.014],
    [-0.5, 0.86, -0.4, 0.66, 0.115, 0.11],
    [-0.4, 0.66, -0.06, 0.6, 0.108, 0.088],
    [-0.06, 0.6, 0.2, 0.54, 0.07, 0.014],
  ]);
  const ROOT = 0.44; // where the finger leaves the fist
  /** Where a hand so tall has room for its nail above and its wrist below, and `wide` of its height to the right. */
  const raised = ([x0, y0, x1, y1], [x, y], tall, wide = 0.6) => [clamp(x, x0 + 0.62 * tall * R, x1 - wide * tall * R), clamp(y, y0 + 1.64 * tall * R, y1 - 0.85 * tall * R)];
  /** The hand about c, so tall and leaning so far, its finger out by `up`, from 0 to 1. */
  const hand = (c, { tall, lean = 0, up, lift = 0 }) => {
    const co = Math.cos(lean),
      si = Math.sin(lean),
      at = (u, v) => {
        const y = v < ROOT && Math.abs(u + 0.075) < 0.035 ? mix(ROOT, v, up) : v,
          X = u * tall,
          Y = (y - 0.55 - lift) * tall;
        return off(c, X * co - Y * si, X * si + Y * co);
      };
    return HAND.map(([a, b, p, q, from, to]) => [...at(a, b), R * from * tall, ...at(p, q), R * to * tall, 0.02 * R]);
  };

  Object.assign(STAY, {
    /** Calls you over: puts out one tendril and crooks the end of it, three times. */
    beckon(desk) {
      const { ptr, x } = desk;
      if (!ptr || desk.world.i > 20) return null;
      const d = far(ptr, x);
      if (d < 1.8 || d > 9) return null;
      const beats = 3,
        beat = any(0.62, 0.78),
        life = 0.7 + beats * beat + 0.45,
        way = Math.cos(angle(x, ptr)) > 0 ? -1 : 1,
        home = [...x];
      let to = [...ptr];
      return {
        life,
        shape: t => {
          to = desk.ptr ?? to;
          const a = angle(home, to),
            on = ease(t / 0.5) * (1 - ease((t - life + 0.4) / 0.4)),
            nod = Math.sin((TAU * (t - 0.7)) / beat) * on;
          return lump(off(home, Math.cos(a) * 0.14 * on, Math.sin(a) * 0.14 * on - 0.04 * nod), N, t, {
            a,
            long: 1 + 0.15 * on + 0.03 * nod,
          });
        },
        cords: t => {
          const out = ease(t / 0.55) * (1 - ease((t - life + 0.5) / 0.45)),
            a = angle(home, to),
            p = clamp(t - 0.7, 0, beats * beat) / beat,
            crook = 0.35 + 2.1 * (0.5 - 0.5 * Math.cos(TAU * p)) ** 1.3;
          return out > 0.06
            ? [
                {
                  b: to,
                  w: 0.115,
                  web: 0.3,
                  line: from => curled(from, a - way * 0.3 * out, 1.75 * out, f => way * (crook * out * ease((f - 0.3) / 0.7) - 0.25 * f)),
                },
              ]
            : [];
        },
      };
    },
    /** Walks along the edge the way a woman does who knows she is being looked at; stops, looks back over what would be a shoulder and bumps her hip twice. */
    swagger(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || l.room < 2.2) return null;
      const step = 0.56,
        steps = Math.min(Math.floor((l.room - 0.3) / step), 7),
        beat = any(0.4, 0.48),
        walk = steps * beat,
        life = walk + 1.55,
        x0 = desk.x[0],
        bumps = [walk + 0.62, walk + 0.92];
      return {
        life,
        id: desk.perch.id,
        then: l.perchAt(x0 + l.dir * steps * step * R),
        beats: bumps.map(s => [s, 0.1]),
        shape: t => {
          const p = clamp(t / walk),
            on = ease(t / 0.3) * (1 - ease((t - life + 0.3) / 0.3)),
            stop = ease((t - walk + 0.05) / 0.28),
            s = steps * step * (p + (0.1 / steps) * Math.sin(TAU * p * steps)),
            sway = Math.sin((Math.PI * t) / beat) * on * (1 - stop),
            bump = Math.max(...bumps.map(b => hump(t - b, 0.085))),
            dip = Math.abs(Math.cos((Math.PI * t) / beat)) * on * (1 - stop);
          const hip = [x0 + l.dir * (s + 0.2 * sway + 0.26 * bump) * R, l.y - R * (0.56 - 0.05 * dip)],
            top = [
              x0 + l.dir * (s - 0.24 * sway - 0.34 * stop * on - 0.1 * bump) * R,
              l.y - R * (1.24 + 0.05 * sway - 0.06 * dip - 0.1 * bump),
            ];
          return [
            ...lump(hip, 13, t, { size: 1.12, a: -0.2 * sway, long: 1.12 + 0.06 * bump }),
            ...lump(top, 9, t, { size: 1.06, a: Math.PI / 2 + l.dir * (0.3 * sway - 0.45 * stop * on), long: 1.18 }),
          ];
        },
      };
    },
    /** Coils up, flies at your pointer and stops dead a hair short of it. Then it laughs. */
    feint(desk) {
      const { ptr, x } = desk;
      if (!ptr || desk.world.i > 12) return null;
      const d = far(ptr, x);
      if (d < 2.9 || d > 7) return null;
      const home = [...x],
        a = angle(x, ptr),
        u = [Math.cos(a), Math.sin(a)],
        spear = 1.75,
        goal = off(ptr, -u[0] * (spear * 0.9 + 0.22), -u[1] * (spear * 0.9 + 0.22)),
        coil = 0.62,
        hit = coil + 0.15 + d * 0.024,
        back = hit + 0.75,
        life = back + 1.35;
      return {
        life,
        firm: 7,
        beats: [[hit, 0.1]],
        shape: t => {
          const draw = ease(t / coil),
            fly = ease((t - coil) / (hit - coil)),
            home_ = ease((t - back) / 0.55),
            c =
              t < coil
                ? off(home, -u[0] * 0.42 * draw, -u[1] * 0.42 * draw)
                : between(between(off(home, -u[0] * 0.42, -u[1] * 0.42), goal, fly), home, home_),
            shiver = t > hit && t < back ? 0.035 * Math.sin(t * 74) * (1 - (t - hit) / (back - hit)) : 0,
            ha = ease((t - back - 0.4) / 0.1) * (1 - ease((t - life + 0.2) / 0.2)),
            q = Math.sin(t * 24) * ha;
          return lump(off(c, -u[1] * shiver, u[0] * shiver - 0.07 * Math.abs(q)), N, t, {
            a: ha ? Math.PI / 2 : a,
            long: t < coil ? 1 - 0.24 * draw : mix(mix(0.76, spear, fly), 1, home_) + 0.13 * q,
          });
        },
      };
    },
    /** Swallows, and it goes down slowly. */
    gulp(desk) {
      const c = [...desk.x],
        life = 0.95;
      return {
        life,
        firm: 5,
        beats: [[0.55, 0.1]],
        shape: t => {
          const open = hump(t - 0.2, 0.11),
            down = clamp((t - 0.3) / 0.5);
          return lump(c, N, t, { a: Math.PI / 2, long: 1 + 0.26 * open - 0.16 * hump(t - 0.6, 0.12) }).map(q => {
            const y = (q[1] - c[1]) / R,
              k = 1 + 0.42 * hump(y - mix(-0.8, 0.8, down), 0.28) * Math.sin(Math.PI * down);
            return q.map((v, i) => (i === 2 || i === 5 ? v * k : v));
          });
        },
      };
    },
    /** Laughs with all of itself. */
    laugh(desk) {
      const c = [...desk.x],
        life = any(1.3, 1.9),
        side = sign();
      return {
        life,
        firm: 5,
        shape: t => {
          const on = ease(t / 0.12) * (1 - ease((t - life + 0.5) / 0.5)),
            q = Math.sin(t * 23) * on;
          return lump(off(c, side * 0.12 * on * Math.sin(t * 3.4), -0.08 * Math.abs(q)), N, t, {
            a: Math.PI / 2 + side * 0.35 * on,
            long: 1 + 0.15 * q,
            size: 1 + 0.03 * on,
          });
        },
      };
    },
    /** Falls in two and picks a fight with itself. The one that wins eats the other. */
    duel(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || (l.b - l.a) / R < 3) return null;
      const x0 = clamp(desk.x[0], l.a + R * 0.9, l.b - R * 0.9),
        hits = [0.85, 1.32, 1.66, 1.92],
        won = sign(),
        leap = 2.12,
        land = leap + 0.34,
        life = land + 0.65;
      return {
        life,
        id: desk.perch.id,
        then: l.perchAt(x0 - won * 0.5 * R),
        burst: 0.5,
        apart: [[0, 11, 11, 11]],
        beats: [...hits.map(s => [s, 0.14]), [land, 0.3]],
        shape: t => {
          const open = ease(t / 0.4),
            clash = Math.max(...hits.map(h => hump(t - h, 0.075))),
            shove = 0.16 * Math.sin(t * 5.1) * open,
            gap = mix(mix(0.42, 1.12, open), 0.6, clash) + 0.05 * Math.sin(t * 9),
            jump = clamp((t - leap) / (land - leap)),
            eat = ease((t - land) / 0.35);
          return [-1, 1].flatMap(k => {
            const wins = k === won,
              at = k * gap + shove,
              own = [x0 + at * R, l.y - R * (0.6 + 0.16 * clash * +wins)],
              lost = [x0 + (-won * gap + shove) * R, l.y - R * 0.42];
            const c = wins
              ? off(between(own, off(lost, 0, -0.25), jump), 0, -1.05 * Math.sin(Math.PI * jump) + 0.12 * eat)
              : between(own, lost, jump);
            return lump(c, 11, t, {
              size: 1.08 + 0.1 * eat,
              a: wins
                ? Math.PI / 2 - k * (0.55 * clash + 0.7 * jump * (1 - eat))
                : Math.PI / 2 + k * (0.35 - 0.55 * clash) * -1 * (1 - jump),
              long: wins ? 1.16 + 0.16 * Math.sin(Math.PI * jump) - 0.3 * eat : mix(1.14, 0.66, jump),
            });
          });
        },
      };
    },
    /** Sits back on the edge as if it had paid for it and swings what hangs over. */
    dangle(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l) return null;
      const { dir } = l,
        x0 = desk.x[0],
        life = any(4, 6.5),
        slow = any(3.2, 4.4),
        ends = [
          [-0.18, any(1.05, 1.35)],
          [0.16, any(0.9, 1.2)],
        ];
      return {
        life,
        id: desk.perch.id,
        shape: t => {
          const on = ease(t / 0.7) * (1 - ease((t - life + 0.6) / 0.6));
          return lump([x0 - dir * 0.1 * on * R, l.y - R * (mix(0.6, 0.44, on) + 0.03 * Math.sin(t * 2.4))], N, t, {
            a: dir * 0.16 * on,
            long: 1 + 0.34 * on,
          });
        },
        cords: t => {
          const out = ease((t - 0.35) / 0.7) * (1 - ease((t - life + 0.75) / 0.5));
          return out < 0.06
            ? []
            : ends.map(([u, long], i) => {
                const swing = Math.sin(t * slow - i * 1.15),
                  root = [x0 + dir * u * R, l.y - R * 0.1];
                return {
                  b: root,
                  w: 0.13,
                  web: 0.22,
                  line: () =>
                    curled(
                      root,
                      Math.PI / 2 - 0.34 * swing,
                      long * out,
                      f => -0.75 * Math.cos(t * slow - i * 1.15 - 0.8) * f - dir * 0.35 * f * f,
                    ),
                };
              });
        },
      };
    },
    /** Takes the shape of your pointer, only bigger, and does whatever it does. */
    mimic(desk) {
      const { ptr, x } = desk;
      if (!ptr || desk.world.i > 6) return null;
      const life = any(3.6, 4.8),
        tall = 2.35,
        c = kept(desk.screen, x, 1.5),
        at0 = [...ptr],
        click = any(1.7, 2.4);
      if (far(c, x) > 1.2) return null;
      let now = [...ptr];
      const at = t => {
          now = desk.ptr ?? now;
          const go = [now[0] - at0[0], now[1] - at0[1]],
            long = Math.hypot(...go) / R || 1,
            k = Math.min(long * 0.5, 1.1) / long,
            h = 1 - 0.13 * Math.max(hump(t - click, 0.07), hump(t - click - 0.26, 0.07));
          return { m: kept(desk.screen, [c[0] + go[0] * k, c[1] + go[1] * k], 1.25), h: tall * h, lean: 0.1 * Math.sin(t * 3.1) };
        },
        set = ({ m, h, lean }, u, v) => {
          const X = (u - 0.24) * h,
            Y = (v - 0.5) * h;
          return off(m, X * Math.cos(lean) - Y * Math.sin(lean), X * Math.sin(lean) + Y * Math.cos(lean));
        };
      return {
        life,
        firm: 5,
        clean: true,
        beats: [[click + 0.06, 0.06]],
        outline: t => {
          const q = at(t),
            open = Math.max(1 - soar(t / 0.42), ease((t - life + 0.3) / 0.3)),
            h = q.h * (1 + 5 * open),
            e = [q.m[0] - set({ ...q, h, m: [0, 0] }, 0.24, 0.5)[0], q.m[1]];
          return [
            ...off(e, (-0.24 * Math.cos(q.lean) + 0.5 * Math.sin(q.lean)) * h, (-0.24 * Math.sin(q.lean) - 0.5 * Math.cos(q.lean)) * h),
            h * R,
            q.lean,
          ];
        },
        shape: t => {
          const q = at(t);
          return ARROW.map(([a, b, p, z, w]) => [...set(q, a, b), R * w * q.h, ...set(q, p, z), R * w * q.h * 0.96, 0]);
        },
      };
    },
    /** Shows you the finger. */
    bird(desk) {
      const { x } = desk,
        tall = BIRD,
        c = raised(desk.screen, x, tall),
        life = 2.6;
      if (far(c, x) > 2.4) return null;
      return {
        life,
        firm: 6,
        clean: true,
        beats: [[0.7, 0.06]],
        shape: t => {
          const up = soar((t - 0.45) / 0.26) * (1 - ease((t - life + 0.35) / 0.25)),
            jab = 0.09 * Math.max(Math.sin((t - 0.9) * 9), 0) * hump(t - 1.35, 0.45);
          return hand(c, { tall, lean: 0.1 * Math.sin(t * 2.7), up, lift: jab + 0.1 * hump(t - 0.7, 0.12) });
        },
      };
    },
    /** Winds the finger up: puts a crank into its own fist and turns it, and the finger comes out click by click. */
    crank(desk) {
      const { x } = desk,
        tall = BIRD * 1.25,
        c = raised(desk.screen, off(x, -0.3 * tall, 0), tall, 1.1),
        clicks = 7,
        click = 0.26,
        begin = 0.55,
        out = begin + clicks * click,
        life = out + 1.75;
      if (far(c, x) > 3.4) return null;
      const axle = off(c, 0.62 * tall, 0.16 * tall),
        turn = t => {
          const p = clamp((t - begin) / click, 0, clicks),
            i = Math.floor(p);
          return i + ease((p - i) * 1.35);
        };
      return {
        life,
        firm: 7,
        clean: true,
        beats: [...span(clicks - 1, (_, i) => [begin + i * click, 0.03]), [out, 0.2]],
        shape: t => {
          const up = (turn(t) / clicks) ** 1.2 * (1 - ease((t - life + 0.35) / 0.25)),
            shake = 0.035 * Math.sin(t * 40) * +(t > begin && t < out);
          return hand(c, { tall, lean: 0.03 * Math.sin(t * 2.7) + shake, up, lift: 0.14 * hump(t - out, 0.08) + 0.07 * Math.max(Math.sin((t - out) * 11), 0) * hump(t - out - 0.6, 0.35) });
        },
        cords: t => {
          const on = ease((t - 0.2) / 0.25) * (1 - ease((t - out - 0.1) / 0.25));
          if (on < 0.1) return [];
          const a = -Math.PI / 2 + (TAU * turn(t)) / 2,
            knob = off(axle, Math.cos(a) * 0.3 * tall * on, Math.sin(a) * 0.3 * tall * on);
          return [
            { a: off(c, 0.3 * tall, 0.1 * tall), b: axle, w: 0.07, web: 0.12, both: true, taut: true },
            { a: axle, b: knob, w: 0.07, web: 0.1, both: true, taut: true },
            { a: knob, b: off(knob, 0.2 * tall * on, 0), w: 0.1, web: 0.12, both: true, taut: true },
          ];
        },
      };
    },
    /** Rears up as a breaker, rolls along the edge and breaks. */
    surf(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || l.room < 4) return null;
      const go = Math.min(any(4, 8), l.room),
        run = 0.5 + go / 3.4,
        life = run + 0.85,
        x0 = desk.x[0],
        { dir } = l;
      return {
        life,
        id: desk.perch.id,
        then: l.perchAt(x0 + dir * go * R),
        burst: 0.3,
        beats: [[run + 0.1, 0.35]],
        shape: t => {
          const p = clamp(t / run),
            x = x0 + dir * go * (0.35 * ease(p) + 0.65 * p) * R,
            on = ease(t / 0.5),
            broke = ease((t - run) / 0.22),
            back = ease((t - run - 0.35) / 0.5),
            high = on * (1 - broke),
            put = (u, v) => [x + dir * u * R, l.y - v * R],
            wave = [],
            flat = [],
            heap = lump(put(0, 0.6), N, t);
          let u = -0.3,
            v = 0.42,
            h = 0;
          for (let k = 0; k < 11; k++) {
            const f = k / 10,
              a = put(u, v);
            h = mix(0.05, 2.55 + 0.22 * Math.sin(t * 5), f ** 1.25);
            const s = mix(0.13, 0.175, f);
            u += Math.sin(h) * s;
            v += Math.cos(h) * s;
            wave.push([...a, R * mix(0.46, 0.1, f ** 0.8), ...put(u, v), R * mix(0.44, 0.09, f ** 0.8), 0.1 * R * (1 - f)]);
          }
          for (let k = 0; k < 11; k++) {
            const f = k / 10,
              r = mix(0.12, 0.44, f ** 1.2);
            wave.push([
              ...put(mix(-1.75, -0.42, f), r * 0.9 + 0.3 * f * f),
              R * r,
              ...put(mix(-1.6, -0.3, f), r * 0.9 + 0.34 * f * f),
              R * r,
              0,
            ]);
          }
          for (let k = 0; k < N; k++) {
            const f = k / (N - 1),
              w = mix(-1.2, 1.7, f),
              r = 0.26 * (1 - 0.55 * Math.abs(f - 0.5));
            flat.push([...put(w, r * 0.9), R * r, ...put(w + 0.14, r * 0.9), R * r, 0]);
          }
          return heap.map((q, k) => q.map((c, i) => mix(mix(mix(c, wave[k][i], on), flat[k][i], broke), c, back)));
        },
      };
    },
  });

  Object.assign(TRAVEL, {
    /** Splits lengthwise and goes over as two ropes wound round one another. */
    braid(desk, to, B) {
      const A = [...desk.x],
        d = far(A, B);
      if (d < 2.6 || d > 11) return null;
      const u = [(B[0] - A[0]) / d / R, (B[1] - A[1]) / d / R],
        life = 0.55 + d / any(3, 3.7),
        pitch = any(1.15, 1.5),
        bow = any(-0.5, 0.5),
        way = sign();
      return {
        life,
        shape: t => {
          const p = clamp(t / life);
          if (p < 0.05 || p > 0.9) return lump(between(A, B, clamp(p * 1.08)), N, t, { a: Math.atan2(u[1], u[0]), long: 1.08 });
          const on = Math.sin(Math.PI * p) ** 0.6,
            long = mix(0.55, 3.0, on),
            head = p * (d + long) - long / 2;
          return [0, 1].flatMap(m =>
            span(10, (_, k) => {
              const at = f => {
                  const s = clamp(head + (f - 0.5) * long, 0, d),
                    v =
                      way * 0.28 * on * Math.sin((TAU * f * long) / pitch / 1.6 + m * Math.PI - t * 4.2) +
                      bow * Math.sin((Math.PI * s) / d);
                  return [A[0] + (u[0] * s - u[1] * v) * R, A[1] + (u[1] * s + u[0] * v) * R];
                },
                f = (k + 0.5) / 11,
                w = fat(long) * mix(1, 0.74, on) * (0.72 + 0.34 * Math.sin(Math.PI * Math.min(f * 0.8 + 0.14, 1))) * R;
              return [
                ...at(clamp(f - 0.062)),
                w,
                ...at(clamp(f + 0.062)),
                w * 0.97,
                0.16 * R * on * Math.cos((TAU * f * long) / pitch / 1.6 + m * Math.PI - t * 4.2),
              ];
            }),
          );
        },
      };
    },
    /** Hurls itself at the edge of the screen, sticks for a blink and is off again from there. */
    ricochet(desk, to, B) {
      const A = [...desk.x],
        [x0, y0, x1, y1] = desk.screen,
        walls = [
          [[mix(A[0], B[0], any(0.35, 0.65)), y0 + R * 0.55], Math.PI / 2],
          [[x0 + R * 0.55, mix(A[1], B[1], any(0.3, 0.7)) - R * 0.4], 0],
          [[x1 - R * 0.55, mix(A[1], B[1], any(0.3, 0.7)) - R * 0.4], 0],
        ].filter(([p]) => far(p, A) > 2.4 && far(p, B) > 2.4 && far(p, A) + far(p, B) < 19 && p[1] > y0 + R * 0.4);
      if (!walls.length) return null;
      const legs = [];
      let from = A,
        t0 = 0.34;
      for (const [p, n] of [pick(walls), [B, null]]) {
        const took = 0.1 + far(from, p) / 15;
        legs.push({ from, to: p, n, t0, took });
        t0 += took + (n === null ? 0 : 0.2);
        from = p;
      }
      const life = t0 + 0.22;
      return {
        life,
        firm: 7,
        burst: 0.35,
        beats: legs.map((q, i) => [q.t0 + q.took, i ? 0.3 : 0.16]),
        shape: t => {
          const i = t < legs[1].t0 ? 0 : 1,
            q = legs[i],
            p = clamp((t - q.t0) / q.took),
            a = angle(q.from, q.to),
            c = off(between(q.from, q.to, p), 0, -0.35 * Math.sin(Math.PI * p));
          if (t < legs[0].t0) {
            const s = ease(t / 0.3);
            return lump(off(A, -Math.cos(a) * 0.3 * s, -Math.sin(a) * 0.3 * s), N, t, { a, long: 1 - 0.25 * s });
          }
          if (p >= 1)
            return i
              ? lump(B, N, t, { a: Math.PI / 2, long: 1 - 0.26 * hump(t - q.t0 - q.took - 0.05, 0.08) })
              : lump(c, N, t, { a: q.n, long: 1 - 0.4 * hump(t - q.t0 - q.took - 0.07, 0.08) });
          return lump(c, N, t, { a, long: mix(1, 1.8, Math.sin(Math.PI * Math.min(p + 0.15, 1)) ** 0.5) });
        },
      };
    },
  });
})();
