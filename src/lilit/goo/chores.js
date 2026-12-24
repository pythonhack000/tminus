/* What you asked it for, played with its own body before the thing is put away: it lifts the workout, turns to the hour, eats the money, grows the investment, climbs the step and hatches the idea. */
(() => {
  const { STAY, tools } = window.LilitTricks,
    { TAU, clamp, mix, any, sign, ease, hump, span } = window.LilitKit,
    { N, soar, off, between, lump, rope, rise, gone, arc, drop } = tools,
    R = 430;
  const DOWN = TAU / 4, // the way things fall
    FEET = 0.55; // R from its middle down to what it stands on

  /** Where it has room to do it, as near as can be to where it is: so far to both sides, up and down, in R. */
  const stand = ({ screen: [x0, y0, x1, y1], x }, wide, high, low = 0.75) =>
    x1 - x0 < 2 * wide * R || y1 - y0 < (high + low) * R ? null : [clamp(x[0], x0 + wide * R, x1 - wide * R), clamp(x[1], y0 + high * R, y1 - low * R)];
  const PACE = 1.25; // these are played one after another while you look on
  const brisk = act => ({
    ...act,
    life: act.life / PACE,
    beats: act.beats.map(([at, power]) => [at / PACE, power]),
    shape: t => act.shape(t * PACE),
    cords: act.cords && ((t, real) => act.cords(t * PACE, real)),
  });
  /** Swings past what it was after and comes to rest there. */
  const spring = v => (v <= 0 ? 0 : 1 - Math.exp(-6 * v) * Math.cos(9 * v));

  const CHORES = {
    /** Two plates on a bar: up to the chest, a breath, over its head, and there it trembles until it lets go. */
    lift(desk) {
      const c = stand(desk, 1.95, 2.5);
      if (!c) return null;
      const CHEST = 0.75,
        PRESS = 1.2,
        TOP = 1.62,
        LETS = 2.5,
        LANDS = 2.76,
        life = 3.3,
        floor = FEET - 0.36;
      const high = t => {
          if (t < CHEST) return mix(floor, -0.38, soar((t - 0.4) / (CHEST - 0.4)));
          if (t < LETS) return mix(-0.38, -1.85, ease((t - PRESS) / (TOP - PRESS))) + 0.03 * Math.sin(t * 46) * rise(t, TOP, LETS);
          return mix(-1.85, floor, clamp((t - LETS) / (LANDS - LETS)) ** 2) - 0.3 * arc(clamp((t - LANDS) / 0.26));
        },
        apart = t => 1.32 * rise(t, 0.05, 0.42) * gone(t, life - 0.38, life - 0.04),
        plate = (k, t) => off(c, k * apart(t), high(t) + 0.05 * k * Math.sin(t * 7) * rise(t, TOP, LETS));
      return {
        life,
        clean: true,
        slow: 0.4,
        firm: 7,
        beats: [
          [CHEST, 0.16],
          [TOP, 0.14],
          [LANDS, 0.5],
        ],
        shape: t => {
          const crouch = hump(t - 0.42, 0.14) + hump(t - PRESS + 0.04, 0.13) + 0.7 * hump(t - LANDS, 0.1),
            reach = rise(t, PRESS, TOP) * gone(t, LETS, LETS + 0.15);
          return [
            ...lump(off(c, 0.02 * Math.sin(t * 41) * reach, 0.16 * crouch - 0.12 * reach), 12, t, { size: 1.1, a: DOWN, long: 1 - 0.24 * crouch + 0.3 * reach }),
            ...[-1, 1].flatMap(k => lump(plate(k, t), 5, t * 0.3, { size: 1.06, a: DOWN, long: 1.34 })),
          ];
        },
        cords: (t, real) => {
          if (apart(t) < 0.5) return [];
          const [l, r] = [real(12, 5), real(17, 5)],
            holds = gone(t, LETS, LETS + 0.08) * rise(t, 0.3, 0.45),
            sag = 0.16 * (hump(t - CHEST, 0.12) + hump(t - TOP, 0.14) + 0.5 * hump(t - LANDS, 0.1));
          return [
            { a: l, b: r, w: 0.075, web: 0.13, bow: sag, both: true },
            ...(holds > 0.1 ? [0.34, 0.66].map((f, i) => ({ a: off(c, (i - 0.5) * 0.5, -0.2), b: between(l, r, f), w: 0.11, web: 0.2, bow: (i - 0.5) * 0.3, both: true })) : []),
          ];
        },
      };
    },
    /** Its lumps stand round it like the hours, and the hands run on to the hour you named and stop. Then it rings. */
    clock(desk, to, goal, about) {
      const c = stand(desk, 1.65, 1.65, 1.5);
      if (!c) return null;
      const now = new Date(),
        [h, m] = /^\d{1,2}:\d{2}$/.test(about ?? '') ? about.split(':').map(Number) : [now.getHours(), now.getMinutes()],
        STOPS = 1.75,
        RINGS = 1.95,
        life = 3.05,
        aim = h * 60 + m,
        runs = 165; // minutes the hands run through before they stop
      const minute = t => aim - runs * (1 - ease((t - 0.3) / (STOPS - 0.3))),
        ringing = t => rise(t, RINGS, RINGS + 0.1) * gone(t, life - 0.55, life - 0.4),
        out = t => rise(t, 0.02, 0.45) * gone(t, life - 0.36, life - 0.04),
        middle = t => off(c, 0.07 * Math.sin(t * 58) * ringing(t), -0.05 * Math.abs(Math.sin(t * 29)) * ringing(t)),
        hand = (turn, long, t) => {
          const a = turn * TAU - DOWN,
            p = middle(t);
          return off(p, Math.cos(a) * long * out(t), Math.sin(a) * long * out(t));
        };
      return {
        life,
        clean: true,
        slow: 0.4,
        firm: 7,
        beats: [
          [STOPS, 0.14],
          ...span(5, (_, k) => [RINGS + k * 0.1, 0.16]),
        ],
        shape: t => {
          const p = middle(t),
            o = out(t);
          return [
            ...span(11, (_, k) => {
              const a = (k / 12) * TAU - DOWN,
                far = 1.24 * o * (1 + 0.07 * ringing(t) * Math.sin(t * 58 + k * 2)),
                told = k === Math.round(h + m / 60) % 12 ? rise(t, STOPS - 0.1, STOPS + 0.1) : 0;
              return drop(off(p, Math.cos(a) * far, Math.sin(a) * far), R * mix(0.3, (k % 3 ? 0.105 : 0.155) + 0.08 * told, o), a, 1.2);
            }),
            ...lump(p, N - 12, t, { size: mix(1, 0.52, o), a: t }),
          ];
        },
        cords: t =>
          out(t) < 0.3
            ? []
            : [
                { a: middle(t), b: hand(minute(t) / 60, 0.98, t), w: 0.062, web: 0.14, both: true, taut: true },
                { a: middle(t), b: hand(minute(t) / 720, 0.64, t), w: 0.095, web: 0.16, both: true, taut: true },
              ],
      };
    },
    /** Throws its coins up, stands under them with its mouth open and gets fatter with every one. */
    feast(desk) {
      const c = stand(desk, 1.5, 2.7);
      if (!c) return null;
      const COINS = 6,
        AIR = 1.05,
        up = k => 0.3 + k * 0.17,
        eaten = k => up(k) + AIR,
        FULL = eaten(COINS - 1),
        life = FULL + 0.95,
        own = span(COINS - 1, (_, k) => ({ x: (k % 2 ? 1 : -1) * any(0.45, 1.05), y: any(1.7, 2.3), turn: any(9, 14), s: any(0, TAU) }));
      const coin = (k, t) => {
        const q = own[k],
          v = clamp((t - up(k)) / AIR);
        return off(c, q.x * Math.sin(Math.PI * v ** 0.8), -0.42 - q.y * arc(v));
      };
      return {
        life,
        clean: true,
        slow: 0.3,
        firm: 8,
        beats: [...own.map((_, k) => [eaten(k), 0.12]), [FULL + 0.42, 0.45]],
        shape: t => {
          const got = own.filter((_, k) => t > eaten(k)).length,
            bite = own.reduce((sum, _, k) => sum + hump(t - eaten(k) - 0.05, 0.07), 0),
            burp = hump(t - FULL - 0.42, 0.13),
            fatter = 1 + 0.045 * got * gone(t, life - 0.35, life);
          return [
            ...lump(off(c, 0, 0.1 * bite - 0.08 * burp), N - COINS, t, {
              size: 1.04 * fatter * (1 + 0.07 * bite),
              a: DOWN,
              long: 1 + 0.12 * rise(t, 0.1, 0.4) * gone(t, FULL, FULL + 0.2) - 0.26 * bite + 0.3 * burp,
            }),
            ...own.map((q, k) => {
              const inside = t < up(k) || t > eaten(k),
                face = Math.abs(Math.cos(t * q.turn + q.s)); // a coin turns over in the air
              return inside ? drop(off(c, Math.cos(q.s) * 0.25, Math.sin(q.s) * 0.2), R * 0.3) : drop(coin(k, t), R * mix(0.1, 0.2, face), t * 2 + q.s, 1.5);
            }),
          ];
        },
      };
    },
    /** Stands up as five columns, each one after the last. The fourth thinks better of it, the fifth goes through the roof. */
    bars(desk) {
      const c = stand(desk, 1.7, 2.3);
      if (!c) return null;
      const tall = [0.5, 0.85, 1.25, 0.95, 2.35],
        lots = [3, 4, 5, 4, 6],
        up = i => 0.3 + i * 0.24 + (i === 4 ? 0.16 : 0),
        FALLS = 2.65,
        life = 3.05;
      const high = (i, t) => 0.24 + (tall[i] - 0.24) * spring(t - up(i)) * gone(t, FALLS + (4 - i) * 0.03, life - 0.06) * rise(t, 0.05, 0.3),
        at = (i, t) => (i - 2) * 0.62 * rise(t, 0, 0.35) * gone(t, FALLS + 0.05, life);
      return {
        life,
        clean: true,
        slow: 0.35,
        firm: 7,
        beats: [...tall.map((_, i) => [up(i) + 0.17, i === 4 ? 0.34 : 0.07]), [life - 0.1, 0.3]],
        shape: t =>
          lots.flatMap((n, i) => {
            const h = high(i, t),
              x = at(i, t),
              sway = i === 4 ? 0.05 * Math.sin(t * 13) * rise(t, up(4), up(4) + 0.3) : 0;
            return rope(
              f => off(c, x + sway * f * f, FEET - 0.2 - h * f),
              f => 0.215 * (1 + 0.16 * hump(f - 1, 0.25)),
              t,
              n,
            );
          }),
        cords: t => (rise(t, 0, 0.35) < 0.6 || t > FALLS + 0.2 ? [] : [{ a: off(c, at(0, t), FEET - 0.1), b: off(c, at(4, t), FEET - 0.1), w: 0.07, web: 0.1, both: true }]),
      };
    },
    /** Builds four stairs out of itself and hops up them, and on the last one it hops for joy. */
    climb(desk) {
      const c = stand(desk, 1.85, 2.5);
      if (!c) return null;
      const way = sign(),
        lots = [3, 4, 5, 6],
        HOP = 0.32,
        begin = 0.5,
        UP = begin + 4 * HOP,
        joys = 2,
        life = UP + joys * 0.3 + 0.55,
        out = t => rise(t, 0, 0.4) * gone(t, life - 0.4, life - 0.04),
        x = i => (i - 1.3) * 0.66 * way,
        tall = i => 0.3 + i * 0.4;
      const hopper = t => {
        const v = (t - begin) / HOP,
          i = clamp(Math.floor(v), 0, 3),
          f = clamp(v - i),
          from = i === 0 ? [x(-1), 0] : [x(i - 1), tall(i - 1)],
          joy = t > UP ? Math.abs(Math.sin((Math.PI * Math.min(t - UP, joys * 0.3)) / 0.3)) * 0.55 : 0;
        return [mix(from[0], x(i), ease(f)), mix(from[1], tall(i), ease(f)) + 0.42 * arc(f) + joy, f];
      };
      return {
        life,
        clean: true,
        slow: 0.35,
        firm: 8,
        beats: [...lots.map((_, i) => [begin + (i + 1) * HOP, 0.1]), [life - 0.12, 0.25]],
        shape: t => {
          const o = out(t),
            [hx, hy, f] = hopper(t),
            press = lots.map((_, i) => hump(t - begin - (i + 1) * HOP - 0.05, 0.07));
          return [
            ...lots.flatMap((n, i) => {
              const h = Math.max(tall(i) * o * (1 - 0.16 * press[i]), 0.2);
              return rope(g => off(c, x(i) * o, FEET - 0.12 - h * g), () => mix(0.42, 0.29, o), t, n);
            }),
            ...lump(off(c, hx * o, (FEET - 0.42 - hy) * o), 4, t, { size: 1, a: DOWN, long: 1 + 0.3 * arc(f) - 0.2 * hump(f - 1, 0.12) }),
          ];
        },
      };
    },
    /** Goes quiet and round like an egg. Something in there knocks, the top flies off, and a small one stands up and looks about. */
    hatch(desk) {
      const c = stand(desk, 1.6, 2.4);
      if (!c) return null;
      const way = sign(),
        CRACK = 1.35,
        life = 3.35,
        top = 5,
        chick = 8,
        shell = N - top - chick;
      const shut = t => rise(t, 0, 0.4),
        knocks = t => [0.55, 0.85, 1.05, 1.2].reduce((sum, at, k) => sum + (k % 2 ? -1 : 1) * hump(t - at, 0.07), 0),
        home = t => rise(t, life - 0.6, life - 0.08);
      return {
        life,
        clean: true,
        slow: 0.4,
        firm: 7,
        beats: [
          [0.55, 0.05],
          [0.85, 0.07],
          [1.05, 0.09],
          [1.2, 0.1],
          [CRACK, 0.4],
          [life - 0.5, 0.15],
        ],
        shape: t => {
          const lean = 0.2 * knocks(t),
            egg = off(c, 0.12 * knocks(t), -0.2 * shut(t)),
            u = t - CRACK;
          if (u < 0) return lump(egg, N, t, { a: DOWN + lean, long: 1 + 0.26 * shut(t) });
          const v = clamp(u / 0.62),
            back = home(t),
            looks = Math.sin(clamp((u - 0.55) / 0.95) * TAU) * 0.3,
            tall = 0.95 * spring(u * 0.8);
          const lid = off(c, way * mix(1.15 * v, 0.1, back), mix(-0.6 - 1.25 * arc(v * 0.72) + 1.0 * v * v, 0, back)),
            head = off(c, mix(looks, 0, back), mix(-0.12 - tall, 0, back));
          return [
            ...lump(lid, top, t, { size: 1.02, a: way * v * 5, long: mix(1.3, 1, back) }),
            ...lump(head, chick, t, { size: 0.94, a: DOWN + looks * 0.8, long: 1.18 + 0.14 * Math.sin(t * 9) }),
            ...lump(off(c, 0, 0.22 * (1 - back)), shell, t, { size: 1.12, a: 0, long: mix(1.3, 1, back) }),
          ];
        },
        cords: (t, real) => {
          const u = t - CRACK;
          return u < 0.08 || home(t) > 0.7 ? [] : [{ a: real(top + chick, shell), b: real(top, chick), w: 0.13, web: 0.24, both: true }];
        },
      };
    },
  };
  for (const [name, play] of Object.entries(CHORES))
    STAY[name] = (...asked) => {
      const act = play(...asked);
      return act && brisk(act);
    };
})();
