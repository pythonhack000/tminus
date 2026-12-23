/* Through the glass, the ways that need its whole body: see depth.js for the sides of a window and dive.js for the simpler ones.
   An act here says for every lump whether it is through already (`pass`), and what the glass does meanwhile (`glass`): how high the body is over it, how hard it presses from below, where it bends. */
window.LilitPass = (() => {
  const { STAY, tools } = window.LilitTricks,
    { TAU, clamp, mix, any, pick, sign, ease, hump, span } = window.LilitKit,
    { N, GOLD, soar, far, between, off, lump, rope, fat } = tools,
    R = 430;
  const rise = (t, a, b) => ease((t - a) / (b - a)),
    gone = (t, a, b) => 1 - rise(t, a, b),
    OUT = 0.38; // how often it gets out when it tries from below

  /** One lump after the other through a hole that is far too small: from the heap a to the heap b. u: how far each has got, 0 to 1; the hole is passed at a half. */
  const strain = (a, hole, b, u, t, { spread = 1 } = {}) => {
    const left = u.filter(v => v < 0.5).length,
      heaps = [lump(a, Math.max(left, 1), t, { size: 1.06, long: spread }), lump(b, Math.max(N - left, 1), t, { size: 1.06 })];
    let i = 0,
      j = 0;
    const seat = u.map(v => (v < 0.5 ? heaps[0][i++] : heaps[1][j++]));
    return u.map((v, k) => {
      const s = seat[k],
        f = v < 0.5 ? ease(v * 2) : 1 - ease(v * 2 - 1),
        slim = mix(1, 0.34, f),
        at = q => [0, 1].map(m => mix(s[q + m], hole[m] + 0.05 * R * Math.sin(k * 2.4 + m), f)),
        p = at(0),
        q = at(3);
      return [...p, s[2] * slim, ...q, s[5] * slim, s[6]];
    });
  };
  const arms = (n, from) =>
    span(n - 1, (_, k) => ({
      a: from + (TAU * k) / n + any(-0.3, 0.3),
      long: any(1.15, 2.0),
      late: k * any(0.06, 0.11),
      bow: any(0.16, 0.34) * sign(),
      w: any(0.055, 0.08),
    }));
  /** An arm out of the hole: thick where it comes through, thin and curled where it lies on the glass. out: how far it is out, 0 to 1. */
  const reach = (hole, { a, long, bow, w }, out) => {
    const l = long * Math.max(out, 0.02),
      at = f => {
        const g = a + bow * 2.4 * f * f,
          u = l * f,
          v = bow * l * 0.7 * Math.sin(Math.PI * f);
        return off(hole, Math.cos(g) * u - Math.sin(a) * v, Math.sin(g) * u + Math.cos(a) * v);
      };
    return { a: hole, b: at(1), w, web: 0.2, line: () => ({ at, long: l }) };
  };

  const DOWN = {
    /** It pours away through a hole no wider than a finger; under the glass it fills up again beside it. The last drop stands there, and is pulled in after all. */
    drain(x, hole) {
      const a = any(0, TAU),
        pool = off(hole, Math.cos(a) * 0.95, Math.sin(a) * 0.7),
        order = span(N - 1, (_, k) => 0.42 + k * 0.042 + (k === N - 1 ? 0.34 : 0)),
        life = 2.15,
        u = (t, k) => clamp((t - order[k]) / 0.3);
      return {
        life,
        pass: (t, k) => u(t, k) > 0.5,
        waves: [
          [0.44, hole, 0.4],
          [1.88, hole, 0.75],
        ],
        beats: [[1.9, 0.12]],
        shape: t =>
          strain(
            between(x, hole, rise(t, 0, 0.34)),
            hole,
            pool,
            order.map((_, k) => u(t, k)),
            t,
          ),
        glass: t => ({ lift: 0.16 * hump(t - 0.18, 0.12), dents: [[...hole, 0.85, -1.1 * rise(t, 0.2, 0.5) * gone(t, 1.7, 1.95)]] }),
      };
    },
    /** Jumps on the glass until it gives: it bends deeper every time, and the third time it is through. */
    stomp(x, hole) {
      const lands = [0.46, 0.98, 1.56],
        high = [0.45, 0.75, 1.15],
        life = 2.1,
        up = t => {
          const i = lands.findIndex(l => t < l);
          if (i < 0) return 0;
          const a = i ? lands[i - 1] + 0.08 : 0.1;
          return t < a ? 0 : high[i] * Math.sin(Math.PI * clamp((t - a) / (lands[i] - a)));
        },
        hit = t => Math.max(...lands.map((l, i) => (0.5 + 0.25 * i) * hump(t - l - 0.05, 0.09)));
      return {
        life,
        pass: (t, k) => t > lands[2] - 0.03 + 0.01 * k,
        waves: [
          [lands[0], hole, 0.55],
          [lands[1], hole, 0.8],
          [lands[2], hole, 1.3],
          [lands[2] + 0.16, hole, 0.6],
        ],
        beats: lands.map((l, i) => [l, 0.3 + 0.15 * i]),
        shape: t =>
          lump(between(x, hole, rise(t, 0.08, 0.46)), N, t, {
            size: 1 - 0.16 * hump(t - 0.06, 0.07) + 0.22 * hit(t) * +(t < lands[2]) - 0.24 * hump(t - lands[2] + 0.1, 0.1),
            long: 1 + 0.1 * Math.sin(t * 9),
          }),
        glass: t => ({
          lift: up(t),
          dents: [
            [...hole, 1.25, -(0.35 * +(t > lands[0]) + 0.3 * +(t > lands[1]) + 1.2 * hit(t)) * gone(t, lands[2] + 0.02, lands[2] + 0.28)],
          ],
        }),
      };
    },
    /** Plants its arms round the place, bends the glass open with them and goes in head first; the arms let go last and slip in after it. */
    prise(x, hole) {
      const hold = arms(pick([4, 5]), any(0, TAU)),
        life = 1.95;
      return {
        life,
        open: true,
        pass: (t, k) => t > 0.82 + 0.022 * k,
        waves: [
          [0.86, hole, 0.9],
          [1.62, hole, 0.45],
        ],
        beats: [
          [0.84, 0.3],
          [1.64, 0.12],
        ],
        shape: t =>
          lump(between(x, hole, rise(t, 0, 0.3)), N, t, {
            size: 1 + 0.1 * hump(t - 0.55, 0.12) - 0.3 * rise(t, 0.72, 0.86) * gone(t, 1.05, 1.4),
            long: 1 + 0.2 * hump(t - 0.84, 0.1),
            spin: 1.2 * rise(t, 0.3, 0.9),
          }),
        glass: t => ({ lift: 0.55 * hump(t - 0.6, 0.13), dents: [[...hole, 1.05, -1.35 * rise(t, 0.15, 0.7) * gone(t, 1.35, 1.65)]] }),
        cords: t =>
          hold
            .map(q => reach(hole, q, soar((t - 0.06 - q.late) / 0.2) * (1 - rise(t, 1.18 + q.late * 1.6, 1.48 + q.late * 1.6))))
            .filter(q => far(q.a, q.b) > 0.12),
      };
    },
  };
  const UP = {
    /** The glass rises over it, twice for nothing; then its arms come through, take hold round the hole and haul the rest out after them. */
    haul(x, hole) {
      const hold = arms(pick([4, 5]), any(0, TAU)),
        life = 2.35,
        shove = t => 0.7 * hump(t - 0.22, 0.12) + 1.0 * hump(t - 0.62, 0.14) + 1.15 * rise(t, 0.82, 1.0) * gone(t, 1.38, 1.62);
      return {
        life,
        open: true,
        pass: (t, k) => t > 1.3 + 0.02 * k,
        waves: [
          [0.24, hole, 0.35],
          [0.64, hole, 0.5],
          [0.98, hole, 0.9],
          [1.78, hole, 0.5],
        ],
        beats: [
          [0.98, 0.25],
          [1.8, 0.35],
        ],
        shape: t =>
          lump(between(x, hole, rise(t, 0, 0.4)), N, t, {
            size: 1 - 0.12 * hump(t - 0.42, 0.1) - 0.26 * rise(t, 1.0, 1.3) * gone(t, 1.42, 1.66) + 0.14 * hump(t - 1.86, 0.08),
            long: 1 + 0.1 * Math.sin(t * 7),
          }),
        glass: t => ({ lift: 0.75 * rise(t, 1.34, 1.52) * gone(t, 1.58, 1.8), push: shove(t), dents: [[...hole, 1.15, 1.2 * shove(t)]] }),
        cords: t =>
          hold
            .map(q => reach(hole, q, soar((t - 0.96 - q.late) / 0.17) * (1 - rise(t, 1.74 + q.late, 2.1 + q.late))))
            .filter(q => far(q.a, q.b) > 0.12),
      };
    },
    /** Squeezed out through a hole like paste, it piles up on top while the bulge below runs dry. */
    squirt(x, hole) {
      const a = any(0, TAU),
        heap = off(hole, Math.cos(a) * 0.7, Math.sin(a) * 0.55),
        order = span(N - 1, (_, k) => 0.55 + k * 0.044 + 0.05 * Math.sin(k * 1.3)),
        life = 2.0,
        u = (t, k) => clamp((t - order[k]) / 0.3);
      return {
        life,
        pass: (t, k) => u(t, k) > 0.5,
        waves: [
          [0.3, hole, 0.4],
          [0.62, hole, 0.7],
          [1.72, hole, 0.3],
        ],
        beats: [
          [0.64, 0.1],
          [1.74, 0.2],
        ],
        shape: t =>
          strain(
            between(x, off(hole, -0.3 * Math.cos(a), -0.3 * Math.sin(a)), rise(t, 0, 0.4)),
            hole,
            heap,
            order.map((_, k) => u(t, k)),
            t,
          ),
        glass: t => ({
          push: 0.8 * hump(t - 0.3, 0.14) + 0.35 * rise(t, 0.4, 0.6) * gone(t, 1.3, 1.6),
          dents: [[...hole, 0.8, 1.15 * Math.max(hump(t - 0.3, 0.15), rise(t, 0.42, 0.6) * gone(t, 1.25, 1.6))]],
        }),
      };
    },
    /** It blows the glass up from below, shaking with the strain, until it bursts: out it flies, comes down like a splash and runs together. */
    burst(x, hole) {
      let a = any(0, TAU);
      const rim = span(13, () => {
          a += (TAU / 14) * any(0.7, 1.3);
          return { a, long: 0.6 + 0.5 * any(0, 1) ** 1.5, w: any(0.24, 0.34) };
        }),
        whips = span(6, k => ({
          a: a + (TAU * k) / 7 + any(-0.3, 0.3),
          long: any(1.1, 2.1),
          bow: any(0.08, 0.26) * sign(),
          w: any(0.05, 0.075),
          late: any(0, 0.05),
        })),
        bang = 1.18,
        life = 2.45,
        swell = t =>
          (0.45 * rise(t, 0.05, 0.35) + 0.35 * rise(t, 0.5, 0.72) + 0.55 * rise(t, 0.86, bang)) *
          (1 + 0.07 * Math.sin(t * 52) * rise(t, 0.3, 1)) *
          +(t < bang + 0.02),
        fly = t => soar((t - bang) / 0.15) * (1 - ease((t - bang - 0.4) / 0.6)),
        at = t => off(between(x, hole, rise(t, 0, 0.4)), 0.012 * Math.sin(t * 61) * swell(t), 0);
      return {
        life,
        firm: 5,
        open: true,
        pass: t => t > bang,
        waves: [
          [0.12, hole, 0.3],
          [0.55, hole, 0.4],
          [bang, hole, 1.5],
          [bang + 0.34, hole, 0.7],
        ],
        beats: [
          [bang, 0.5],
          [bang + 0.36, 0.3],
        ],
        glass: t => ({ push: swell(t), lift: 1.0 * hump(t - bang - 0.13, 0.1), dents: [[...hole, 1.25, 1.35 * swell(t)]] }),
        shape: t => {
          const c = at(t),
            f = fly(t);
          return [
            ...lump(c, 8, t, { size: 1.32 * (1 - 0.22 * hump(t - bang + 0.1, 0.09)) }),
            ...rim.map(q => {
              const r = mix(0.46, q.long, f),
                u = Math.cos(q.a),
                v = Math.sin(q.a);
              return [...off(c, u * r * 0.55, v * r * 0.55), R * 0.27, ...off(c, u * r, v * r), R * mix(0.27, q.w * 0.9, f), 0.03 * R];
            }),
          ];
        },
        cords: t => {
          const c = at(t),
            f = fly(t);
          return t < bang ? [] : whips.map(q => reach(c, q, clamp(f * 1.1 - q.late))).filter(q => far(q.a, q.b) > 0.5);
        },
      };
    },
  };

  /** The place on its window it is under now, or nothing when it is not where it can be seen through the glass. */
  const under = desk => {
    const { perch } = desk,
      w = perch.kind === 'face' && perch.low && desk.windows.find(q => q.id === perch.id);
    return w && desk.depth.dive.fits(w.box, desk.x) ? w : null;
  };
  const here = (w, [x, y]) => ({
    kind: 'face',
    id: w.id,
    f: (x - w.box[0]) / (w.box[2] - w.box[0]),
    g: (y - w.box[1]) / (w.box[3] - w.box[1]),
  });

  Object.assign(STAY, {
    /** It is stuck down there: throws its shoulder against the glass, here and there, and slumps back. Sometimes a bit of it is through already and is dragged in again; sometimes it gets out. */
    shove(desk) {
      const w = under(desk);
      if (!w) return null;
      const n = pick([2, 3, 3, 4]),
        x = [...desk.x],
        out = Math.random() < OUT,
        almost = Math.random() < 0.55 ? n - 1 : -1;
      let at = x,
        s = 0.1;
      const tries = span(n - 1, (_, i) => {
          const p = i ? off(x, any(-0.95, 0.95), any(-0.7, 0.7)) : x,
            from = at,
            took = any(0.85, 1.15),
            hard = mix(0.7, 1.25, (i + 1) / n) * any(0.9, 1.1);
          if (desk.depth.dive.fits(w.box, p)) at = p;
          const q = { from, p: at, s, took, hard };
          s += took + any(0.25, 0.5);
          return q;
        }),
        last = tries.at(-1),
        end = last.s + last.took,
        life = end + (out ? 0.75 : 0.45);
      const of = t => tries.findLast(q => t >= q.s) ?? tries[0],
        press = t => {
          const q = of(t),
            u = (t - q.s) / q.took;
          return q === last && out
            ? q.hard * rise(u, 0.25, 0.95) * gone(t, end, end + 0.14)
            : q.hard * rise(u, 0.25, 0.72) * gone(u, 0.82, 0.98);
        };
      return {
        life,
        id: w.id,
        pierce: true,
        then: out ? { ...here(w, last.p) } : { ...here(w, last.p), low: true },
        beats: tries.map((q, i) => [q.s + q.took * (q === last && out ? 1 : 0.86), q === last && out ? 0.5 : 0.22 + 0.06 * i]),
        waves: tries.map((q, i) => [q.s + q.took * (q === last && out ? 1 : 0.8), q.p, q === last && out ? 1.3 : 0.35 + 0.1 * i]),
        veil: (t, k) => {
          if (out && t > end + k * 0.009) return false;
          const q = of(t),
            u = (t - q.s) / q.took;
          return (
            !(k < 4 && almost >= 0 && q === tries[almost] && q !== last && u > 0.6 && u < 0.92) &&
            !(k < 4 && !out && almost === n - 1 && q === last && u > 0.6 && u < 0.92)
          );
        },
        glass: t => {
          const g = press(t),
            q = of(t),
            shiver = 1 + 0.09 * Math.sin(t * 47) * g;
          return { push: g * shiver, lift: out ? 0.8 * hump(t - end - 0.12, 0.09) : 0, dents: [[...q.p, 1.15, 1.25 * g * shiver]] };
        },
        shape: t => {
          const q = of(t),
            u = (t - q.s) / q.took,
            c = between(q.from, q.p, rise(u, 0, 0.26)),
            g = press(t),
            slump = q === last && out ? 0 : hump(u - 1.02, 0.1),
            free = out ? rise(t, end, end + 0.12) : 0;
          return lump(off(c, 0.02 * Math.sin(t * 53) * g, 0.16 * slump), N, t, {
            size: 1 - 0.2 * Math.min(g, 1) * (1 - free) + 0.16 * slump + 0.1 * hump(t - end - 0.28, 0.08) * +out,
            long: 1 + 0.28 * slump,
            spin: t * 0.5,
          });
        },
      };
    },
    /** One arm comes up through the glass, feels about on top like in the dark, pats here and there, and is pulled in again; or it has found a hold, and the rest comes after it. */
    grope(desk) {
      const w = under(desk);
      if (!w) return null;
      const x = [...desk.x],
        out = Math.random() < OUT,
        turn = any(0.5, 0.9) * sign(),
        a0 = any(0, TAU),
        pats = pick([3, 4, 5]),
        beat = any(0.42, 0.56),
        long = span(pats, () => any(0.75, 1.45)),
        begin = 0.62,
        end = begin + pats * beat,
        life = end + (out ? 1.15 : 0.75),
        more = arms(3, a0 + turn * pats + 1.2),
        push = t => 0.7 * hump(t - 0.3, 0.14) + 0.55 * rise(t, 0.45, 0.62) * gone(t, end + (out ? 0.45 : 0.1), end + (out ? 0.6 : 0.4));
      return {
        life,
        id: w.id,
        pierce: true,
        open: true,
        then: { ...here(w, x), low: !out },
        waves: [[0.32, x, 0.35], [0.6, x, 0.8], ...(out ? [[end + 0.62, x, 0.8]] : [[end + 0.42, x, 0.5]])],
        beats: [...span(pats - 1, (_, i) => [begin + beat * (i + 0.8), 0.05]), [end + 0.5, out ? 0.4 : 0.15]],
        veil: (t, k) => !out || t < end + 0.45 + k * 0.012,
        glass: t => ({ push: push(t), lift: out ? 0.6 * hump(t - end - 0.68, 0.1) : 0, dents: [[...x, 1.0, 1.1 * push(t)]] }),
        shape: t => {
          const g = out ? rise(t, end + 0.3, end + 0.5) * gone(t, end + 0.6, end + 0.8) : 0;
          return lump(x, N, t, { size: 1 - 0.24 * g - 0.06 * Math.sin(t * 5) ** 2, long: 1 + 0.12 * Math.sin(t * 3.1) });
        },
        cords: t => {
          const u = clamp((t - begin) / beat, 0, pats - 0.001),
            i = Math.floor(u),
            p = u - i,
            a = a0 + turn * (i + ease(p / 0.55)),
            lift = 1 - 0.3 * Math.sin(Math.PI * clamp(p / 0.7)),
            l =
              mix(long[i], long[i + 1], ease(p / 0.55)) *
              lift *
              soar((t - 0.56) / 0.18) *
              (1 - rise(t, end + (out ? 0.7 : 0.12), end + (out ? 1.0 : 0.42)));
          return [
            ...(l > 0.1
              ? [{ ...reach(x, { a, long: 1, w: 0.078, bow: turn * (0.22 + 0.22 * Math.sin(Math.PI * clamp(p / 0.7))) }, l) }]
              : []),
            ...(out
              ? more
                  .map(q => reach(x, q, soar((t - end - 0.05 - q.late) / 0.17) * (1 - rise(t, end + 0.7 + q.late, end + 1.0 + q.late))))
                  .filter(q => far(q.a, q.b) > 0.12)
              : []),
          ];
        },
      };
    },
    /** Goes for a run below everything that is open, from one window on to the next, and bumps its back on the way. Between two of them it can be seen for a moment. */
    burrow(desk) {
      const w = under(desk);
      if (!w || desk.haste < 1) return null;
      const all = desk.windows.filter(q => desk.depth.roomy(q.id)),
        [a, b, c, d] = desk.screen,
        spots = all
          .flatMap(q => span(4, () => ({ q, p: [any(q.box[0], q.box[2]), any(q.box[1], q.box[3])] })))
          .filter(
            ({ q, p }) =>
              p[0] > a + R &&
              p[0] < c - R &&
              p[1] > b + R &&
              p[1] < d - R * 1.2 &&
              desk.depth.dive.fits(q.box, p) &&
              desk.topAt(p)?.id === q.id &&
              far(p, desk.x) > 2.4,
          );
      if (!spots.length) return null;
      const stops = [];
      let at = desk.x;
      for (let k = 0; k < pick([2, 3, 4]); k++) {
        const next = [...spots]
          .filter(s => far(s.p, at) > 2.2)
          .sort((s, r) => stops.some(v => v.q === s.q) - stops.some(v => v.q === r.q) || any(-1, 1))[0];
        if (!next) break;
        stops.push(next);
        at = next.p;
      }
      if (!stops.length) return null;
      const last = stops.at(-1),
        ids = all.map(q => q.id),
        legs = [];
      let from = [...desk.x],
        s = 0.1;
      for (const { p, q } of stops) {
        const long = far(from, p),
          took = 0.35 + long / any(3.6, 5.2),
          side = any(-0.28, 0.28),
          m = [(from[0] + p[0]) / 2 - (p[1] - from[1]) * side, (from[1] + p[1]) / 2 + (p[0] - from[0]) * side];
        legs.push({ from, m, p, s, took, long, id: q.id, rest: any(0.45, 0.85), hard: any(0.5, 1.1) });
        s += took + legs.at(-1).rest;
        from = p;
      }
      const of = t => legs.findLast(q => t >= q.s) ?? legs[0],
        bump = t => {
          const q = of(t),
            v = t - q.s - q.took;
          return v < 0 ? 0 : q.hard * hump(v - q.rest * 0.45, q.rest * 0.22);
        };
      return {
        life: s,
        ids,
        then: { ...here(last.q, last.p), low: true },
        waves: legs.map(q => [q.s + q.took + q.rest * 0.5, q.p, 0.3 + 0.4 * q.hard, q.id]),
        beats: legs.map(q => [q.s + q.took + q.rest * 0.5, 0.2]),
        glass: t => ({ push: bump(t), dents: [[...of(t).p, 1.1, 1.1 * bump(t)]], id: of(t).id }),
        shape: t => {
          const q = of(t),
            u = clamp((t - q.s) / q.took),
            e = mix(u, ease(u), 0.75),
            long = Math.min(2.1 * Math.sin(Math.PI * clamp(u * 1.02)) ** 0.6, q.long * 0.8) / q.long,
            at = f => {
              const g = clamp(f);
              const p = [0, 1].map(k => (1 - g) ** 2 * q.from[k] + 2 * g * (1 - g) * q.m[k] + g * g * q.p[k]);
              return p;
            };
          return long * q.long < 0.7
            ? lump(at(e), N, t, { size: 1 - 0.14 * Math.min(bump(t), 1), long: 1.08, spin: t })
            : rope(
                f => at(e + (f - 0.5) * long),
                f => fat(long * q.long) * (0.62 + 0.5 * f + 0.08 * Math.sin(f * 10 - t * 11)),
                t,
              );
        },
      };
    },
    /** Tries to get out past the edge and does not fit: half of it hangs out, it writhes, is sucked back, and tries again with more of a run. */
    wedge(desk) {
      const { perch } = desk,
        e = perch.kind === 'sit' && perch.low && perch.id !== undefined && desk.edgeOf(perch),
        w = e && desk.windows.find(q => q.id === perch.id);
      if (!w || !desk.depth.roomy(w.id)) return null;
      const { n, p } = e,
        j = +!n[0],
        room = [0, 1].map(k => desk.screen[k + 2] - desk.screen[k]),
        way = [-n[1], n[0]],
        put = (o, s = 0) => [p[0] + n[0] * o * R + way[0] * s * R, p[1] + n[1] * o * R + way[1] * s * R],
        [x0, y0, x1, y1] = desk.screen,
        tip = put(1.25);
      if (tip[0] < x0 || tip[0] > x1 || tip[1] < y0 || tip[1] > y1 || room[j] < R * 4) return null;
      const out = Math.random() < OUT + 0.15,
        tries = pick([2, 2, 3]),
        beat = any(1.15, 1.45),
        life = 0.3 + tries * beat + (out ? 0.5 : 0.2),
        reachOut = span(tries - 1, (_, i) => mix(0.35, 0.85, (i + 1) / tries) * any(0.9, 1.1)),
        end = 0.3 + (tries - 1) * beat;
      const head = t => {
        const u = (t - 0.3) / beat,
          i = clamp(Math.floor(u), 0, tries - 1),
          v = u - i;
        if (u < 0) return mix(0.2, -0.8, ease(t / 0.3));
        if (out && i === tries - 1)
          return v < 0.55
            ? mix(-0.95, reachOut[i], ease((v - 0.12) / 0.34)) + 0.04 * Math.sin(t * 40) * rise(v, 0.3, 0.5)
            : mix(reachOut[i], 1.0, soar((v - 0.55) / 0.16));
        return (
          mix(-0.95, reachOut[i], ease((v - 0.12) / 0.34)) * 1 +
          0.05 * Math.sin(t * 31) * rise(v, 0.35, 0.5) * gone(v, 0.74, 0.8) +
          (-0.95 - reachOut[i]) * ease((v - 0.76) / 0.12) * +(v > 0.12)
        );
      };
      const tail = t => {
          const u = (t - end) / beat;
          return out ? mix(-0.75, 0.55, soar((u - 0.62) / 0.16)) : -0.75;
        },
        side = t => 0.22 * Math.sin(t * 6.3) * gone(t, life - 0.5, life);
      return {
        life,
        id: w.id,
        then: { ...perch, low: !out, out: out ? any(0.5, 0.7) : any(0.3, 0.5) },
        veil: t => !out || t < end + beat * 0.74,
        waves: [...span(tries - 1, (_, i) => [0.3 + beat * (i + (out && i === tries - 1 ? 0.57 : 0.84)), put(-0.35), 0.5 + 0.12 * i])],
        beats: span(tries - 1, (_, i) => [0.3 + beat * (i + (out && i === tries - 1 ? 0.58 : 0.86)), 0.25]),
        glass: t => {
          const g = clamp((head(t) + 0.5) * 0.8) * gone(t, end + beat * 0.5, life);
          return { push: 0.5 * g, dents: [[...put(-0.45, side(t)), 0.95, 0.9 * g]] };
        },
        shape: t => {
          const h = head(t),
            l = tail(t),
            long = Math.max(h - l, 0.1);
          if (long < 0.75) return lump(put((h + l) / 2, side(t) * 0.4), N, t, { long: 1.05, spin: t });
          return rope(
            f => put(mix(l, h, f), side(t) * Math.sin(Math.PI * f) + 0.1 * Math.sin(f * 7 + t * 8) * f),
            f => {
              const o = mix(l, h, f),
                neck = Math.exp(-(((o + 0.05) / 0.24) ** 2));
              return 0.46 * (1 - 0.58 * neck) * mix(1, 0.78, f);
            },
            t,
          );
        },
      };
    },
  });
  /** An act that takes it through a hole and on to a perch. Now and then none, and the plain ways of dive.js have their turn. */
  let was = [];
  const choose = (desk, { at, under, down, id }, on) => {
    const list = down ? DOWN : UP,
      name = pick([...Object.keys(list), null].filter(n => !was.includes(n)));
    was = [...was, name].slice(-2);
    return name && [name, { ...list[name]([...desk.x], at), id, under, on, then: on }];
  };
  return { DOWN, UP, choose };
})();
