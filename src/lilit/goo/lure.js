/* What it does to get you to look: it rises into a slow snake, sways, and blows a drop of itself at you. And how it takes in the one that comes over from your other screen. */
(() => {
  const { STAY, tools } = window.LilitTricks,
    { TAU, clamp, mix, any, sign, ease, hump, span } = window.LilitKit,
    { N, between, far, off, lump, ledge, onTop, rise, gone, within, around } = tools,
    R = 430;
  const SPINE = 15,
    TALL = 2.75,
    WAVES = 0.62,
    PACE = 2.1,
    REACH = 5.2,
    PUFFS = N - SPINE - 1; // lumps of the snake; how tall it stands, in R; waves along it, and how fast they climb, in radians a second; how far its drop flies, in R; what the drop bursts into

  Object.assign(STAY, {
    kiss(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || !within(desk.screen, around([desk.x[0], l.y], 1.5, TALL + 0.9, 1.5, 0))) return null;
      const x0 = clamp(desk.x[0], l.a + R * 0.9, l.b - R * 0.9),
        foot = [x0, l.y - 0.1 * R],
        way = sign(),
        blows = 5.1,
        flies = 1.9,
        sinks = blows + 1.5,
        life = sinks + 1.7,
        side = desk.ptr ? Math.sign(desk.ptr[0] - x0) || way : way;
      let aim = null;
      const height = t => TALL * ease(t / 1.7) * gone(t, sinks, life - 0.2);
      /** The line of its back. The wave grows toward the head, and before the kiss the head draws back and then goes for you. */
      const back = (f, t) => {
        const sway = Math.sin(TAU * WAVES * f - t * PACE) * 0.46 * f * (1 - 0.6 * rise(t, blows - 1, blows)),
          lunge = (rise(t, blows - 0.25, blows + 0.15) * 1.25 - rise(t, blows - 1, blows - 0.3) * 0.5) * gone(t, blows + 0.5, sinks + 0.4);
        return off(foot, sway + side * lunge * f ** 2.2 * 0.75, -(0.2 + height(t) * f));
      };
      const girth = (f, t) => {
        const up = height(t) / TALL,
          thin = mix(0.62, 0.17 + 0.42 * (1 - f) ** 2.4 + 0.12 * hump(f - 0.94, 0.13) + 0.07 * hump(f - 0.52, 0.12), up);
        return thin * (1 + 0.06 * Math.sin(f * 9 - t * 3)) * (1 + 0.35 * hump(t - blows + 0.35, 0.2) * hump(f - 0.95, 0.12));
      };
      return {
        life,
        id: desk.perch.id,
        clean: true,
        slow: 0.7,
        firm: 6,
        sleek: 0.7,
        then: l.perchAt(x0),
        beats: [[blows, 0.16]],
        shape: t => {
          const spine = span(SPINE - 1, (_, k) => {
              const a = k / SPINE,
                b = (k + 1) / SPINE;
              return [...back(a, t), girth(a, t) * R, ...back(b, t), girth(b, t) * R, 0.05 * a * R];
            }),
            head = back(1, t),
            u = clamp((t - blows) / flies);
          if (t < blows) return [...spine, ...lump(off(head, 0, 0.12), N - SPINE, t, { size: 0.5 })];
          aim ??= desk.ptr && far(desk.ptr, head) < REACH ? [...desk.ptr] : off(head, side * any(1.6, 2.4), -any(0.2, 0.6));
          const at = off(between(head, aim, ease(u)), 0.12 * Math.sin(u * 9) * (1 - u), -0.5 * Math.sin(Math.PI * u)),
            bursts = rise(t, blows + flies, blows + flies + 0.5),
            fades = gone(t, blows + flies + 0.1, blows + flies + 0.7);
          const puffs = span(PUFFS, (_, k) => {
            const a = (k / (PUFFS + 1)) * TAU + 0.4,
              p = off(at, Math.cos(a) * 0.55 * bursts, Math.sin(a) * 0.55 * bursts + 0.2 * bursts ** 2),
              r = mix(0.15 + 0.03 * Math.sin(t * 7), 0.075, bursts) * Math.min(u * 6 + 0.4, 1) * fades;
            return [p[0], p[1], Math.max(r, 0.01) * R, p[0] + 0.02 * R, p[1], Math.max(r, 0.01) * R, 0.1 * R];
          });
          return [...spine, ...puffs];
        },
      };
    },
    /** Another one of it falls in from above and the two are one again: so it looks when you throw it over here from the other screen. */
    visit(desk) {
      const [x, y] = desk.x,
        top = desk.screen[1],
        way = sign(),
        comes = 9,
        leaves = 0.32,
        falls = 1.2,
        life = 3.85,
        from = [clamp(x + way * any(1, 2.4) * R, desk.screen[0] + R, desk.screen[2] - R), top - 1.6 * R],
        path = f => off(between(from, [x, y], f), 0.5 * way * Math.sin(Math.PI * f), 0);
      return {
        life,
        clean: true,
        firm: 7,
        beats: [
          [falls, 0.85],
          [falls + 0.5, 0.25],
        ],
        shape: t => {
          const stays = N - comes,
            u = t - falls,
            flat = u > 0 ? 0.34 * Math.exp(-u * 2.4) * Math.cos(u * 8.5) : 0;
          const f0 = Math.max(t - leaves, 0) / (falls - leaves),
            head = f0 ** 1.9,
            long = 0.34 * clamp(f0),
            here = 1 - rise(t, 0, leaves), // it is made of the same matter: that part of the body dwindles first, and only then is up there
            comet = span(comes - 1, (_, k) => {
              const f = k / comes,
                a = path(clamp(head - long * f)),
                b = path(clamp(head - long * (f + 1 / comes))),
                r = mix(0.36, 0.05, f) * R * (here || rise(t, leaves, leaves + 0.2)) + 1;
              return here ? [x, y, r, x, y, r, 0] : [...a, r, ...b, r * 0.86, 0.05 * R];
            });
          if (u < 0) {
            return [
              ...lump([x, y + 0.1 * R * rise(t, falls - 0.3, falls)], stays, t, {
                size: mix(1.25, 1.1, rise(t, 0, 0.4)),
                a: 0,
                long: 1 + 0.1 * rise(t, falls - 0.35, falls),
              }),
              ...comet,
            ];
          }
          const whole = lump([x, y + 0.12 * R * flat], N - 6, t, { size: 1.15, a: 0, long: 1 + flat }),
            out = 1.5 * Math.sin(Math.PI * clamp(u / 1.5)) * gone(t, falls + 1.2, falls + 1.6);
          const after = [
            ...whole,
            ...span(5, (_, k) => {
              const a = -Math.PI * (0.12 + (0.76 * k) / 5),
                p = off([x, y], Math.cos(a) * out * 1.15, Math.sin(a) * out + 0.5 * clamp(u) ** 2 * (out > 0.02)),
                r = mix(0.3, 0.12, clamp(out)) * R;
              return [p[0], p[1], r, p[0], p[1] + 0.03 * R, r, 0.08 * R];
            }),
          ];
          // what is still on its way down gets there first
          return after.map((to, k) => (k < stays ? to : to.map((v, m) => mix(comet[k - stays][m], v, ease(u / 0.35)))));
        },
      };
    },
  });
})();
