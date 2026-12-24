/* Its whole body turns into words. How they come out, what they do while they stand there and how they go is thrown anew every time. */
(() => {
  const { STAY, tools } = window.LilitTricks,
    { TALL: POINTS = 78, TAU, clamp, mix, any, pick, ease, hump, span } = window.LilitKit,
    { written, choose, cut, LETTERS, TALL } = window.LilitLetters,
    HALF = TALL / 2,
    { N, soar, far, between, off, lump, rise, gone, arc } = tools,
    R = 430;
  const [BIG, BROAD] = POINTS < 50 ? [2.5, 10.4] : [1.7, 8.2],
    STRAY = 7,
    SHY = 1.15,
    WRITES = 0.6,
    STARTS = 0.12,
    PACE = 19; // the size of a word against that of its letters and how wide it gets at the most, more on a phone where it is small itself; how far off its middle can be; how near the pointer has to be for a letter to lean away, in R; the fastest a letter goes, in R a second
  const back = x => {
    const v = clamp(x) - 1;
    return 1 + 2.7 * v ** 3 + 1.7 * v ** 2;
  }; // goes a little too far and comes back

  /* How the letters get out of the lump: for letter i of n at the time t, how far it is out (0 to 1), and by how much it is off its place, in R. */
  const COMES = {
    /* The body is the pen: it goes along the word and leaves itself behind in it, stroke after stroke, until there is nothing left of it but the word. */
    writes: { took: n => 0.5 + 0.17 * n, at: () => ({ g: 1, y: 0 }), pen: true },
    punch: {
      took: n => 0.2 + n * 0.13 + 0.62,
      hits: n => span(n - 1, (_, i) => 0.2 + i * 0.13 + 0.3),
      at: (t, i) => {
        const v = clamp((t - 0.2 - i * 0.13) / 0.68);
        return { g: back(v * mix(v, 1, v)), y: 0 };
      },
    },
    rain: {
      took: n => 0.25 + n * 0.09 + 0.65,
      hits: n => span(n - 1, (_, i) => 0.25 + i * 0.09 + 0.5),
      at: (t, i) => {
        const v = clamp((t - 0.25 - i * 0.09) / 0.5),
          late = clamp((t - 0.75 - i * 0.09) / 0.22);
        return { g: ease(v * 1.15), y: -1.1 * arc(v) - 0.22 * arc(late), flat: hump(t - 0.78 - i * 0.09, 0.06) };
      },
    },
    row: { took: () => 1.25, at: t => ({ g: rise(t, 0, 0.58), low: 1 - back((t - 0.6) / 0.62) }) },
  };
  const DOES = {
    wave: (t, { x }) => ({ y: -0.12 * hump(((((t * 1.1 - x / 5) % 1.6) + 1.6) % 1.6) - 0.5, 0.16) }),
    stomp: (t, l, i, n) => {
      const beat = 0.17,
        u = (t / beat - i) % (n + 3),
        v = u >= 0 && u < 1.6 ? u / 1.6 : 0;
      return { y: -0.42 * arc(v), flat: hump(u - 1.75, 0.22) * +(u > 1) };
    },
    rage: (t, l, i) => ({ x: 0.045 * Math.sin(t * 61 + i * 2), y: 0.045 * Math.cos(t * 53 + i * 3), a: 0.05 * Math.sin(t * 47 + i) }),
    heart: t => ({ size: 0.11 * (hump((t % 0.95) - 0.16, 0.06) + 0.7 * hump((t % 0.95) - 0.4, 0.07)) }),
    drunk: (t, l, i) => ({ x: 0.1 * Math.sin(t * 2.1 + i), a: 0.2 * Math.sin(t * 2.6 + i * 1.3), y: 0.06 * Math.sin(t * 3.2 + i * 2) }),
  };
  const GOES = {
    slurps: () => ({}), // it takes the word back the way it wrote it
    domino: (g, l, i, n) => ({ a: 1.45 * ease(g * 2.2 - i / n) ** 2, foot: true }),
    gulp: (g, l, i, n, first) => {
      const v = ease(g * 1.9 - (i ? (i - 1) / n : 0));
      return i ? { x: (first.x - l.x) * v, y: (first.y - l.y) * v, size: -0.35 * v } : { size: 0.22 * ease(g * 1.5) };
    },
    runs: (g, l, i) => ({ y: (0.35 + 0.5 * Math.abs(Math.sin(i * 2.7))) * g ** 2, thin: 0.3 * g, long: 0.9 * g ** 2 }),
  };

  STAY.word = (desk, to, goal, about = 'idle') => {
    const {
        x,
        tricks: { said },
      } = desk,
      word = choose(about, said),
      { strokes, rest, letters, wide, tall, top, links } = written(word, N),
      [x0, y0, x1, y1] = desk.screen,
      n = letters.length,
      size = Math.min(BIG, BROAD / wide, ((x1 - x0) / R - 1) / wide, (((y1 - y0) / R) * 0.5) / tall),
      half = [((wide * size) / 2 + 0.4) * R, ((tall * size) / 2 + 0.85) * R],
      c = [clamp(x[0], x0 + half[0], x1 - half[0]), clamp(x[1], y0 + (0.55 - top * size) * R, y1 - half[1])];
    if (far(c, x) > STRAY) return null;
    const comes = Math.random() < WRITES ? COMES.writes : COMES[pick(Object.keys(COMES))],
      ways = about === 'anger' ? ['rage'] : about === 'music' ? ['stomp', 'heart'] : Object.keys(DOES),
      does = DOES[pick(ways)],
      goes = pick(Object.keys(GOES).filter(k => comes.pen || k !== 'slurps')),
      leaves = GOES[goes],
      begin = comes.took(n),
      stays = (desk.haste < 1 ? 1.7 : 2.4) + 0.07 * n,
      end = begin + stays,
      life = end + 0.95,
      thick = size * R,
      rim = thick * 0.2,
      lean = letters.map(() => [0, 0]);
    let last = 0;
    const drops = [...strokes]
        .sort((a, b) => Math.max(b[1], b[3]) - Math.max(a[1], a[3]))
        .slice(0, 7)
        .filter(() => Math.random() < 0.5)
        .map(([a, b, p, q, i]) => ({ i, from: b > q ? [a, b] : [p, q], long: any(0.16, 0.42), late: begin + any(0, 0.7) })),
      heavy = strokes.map(() => any(0.94, 1.08)),
      seats = lump(x, N, 0);
    /** Where a point of a letter is, and how much of it is out. The edge of the screen is hard: a letter that jumps against it is squashed. */
    const put = (u, v, i, t) => {
      const l = letters[i],
        inn = comes.at(t, i, n),
        on = rise(t, begin - 0.1, begin + 0.25) * gone(t, end, end + 0.2),
        g = clamp((t - end) / 0.74),
        d = does(t, l, i, n),
        o = g > 0 ? leaves(g, l, i, n, letters[0]) : {},
        a = (d.a ?? 0) * on + (o.a ?? 0),
        s = 1 + (d.size ?? 0) * on + (o.size ?? 0),
        flat = (inn.flat ?? 0) + (d.flat ?? 0) * on;
      let X = (u - l.x) * s * (1 + 0.16 * flat),
        Y = (v - l.y) * s;
      if (o.foot) Y -= HALF;
      Y *= 1 + (o.long ?? 0) * (Y > 0 ? 1 : 0.3);
      if (flat) Y = mix(Y, HALF - (HALF - Y) * 0.72, flat);
      if (inn.low) Y = mix(Y, HALF, clamp(inn.low)) - 0.25 * Math.min(inn.low, 0) * (HALF - Y);
      [X, Y] = [X * Math.cos(a) - Y * Math.sin(a), X * Math.sin(a) + Y * Math.cos(a)];
      if (o.foot) Y += HALF;
      const p = off(
        c,
        (l.x + X + (d.x ?? 0) * on + (o.x ?? 0)) * size + lean[i][0] + 0.025 * Math.sin(t * 5 + v * 3),
        (l.y + Y + (d.y ?? 0) * on + (o.y ?? 0) + (inn.y ?? 0)) * size + lean[i][1] + 0.03 * Math.sin(t * 3.4 + u * 2.2),
      );
      return { p: [clamp(p[0], x0 + rim, x1 - rim), clamp(p[1], y0 + rim, y1 - rim)], g: inn.g, s: s * (1 - (o.thin ?? 0)) };
    };
    const stroke = ([a, b, p, q, i, from, to], k, t) => {
      const A = put(a, b, i, t),
        B = put(p, q, i, t),
        w = v => thick * heavy[k % N] * v * Math.max(A.s, 0.4);
      return { g: A.g, i, at: [...A.p, w(from), ...B.p, w(to), 0.04 * R] };
    };
    /* The clock of the pen: it stands still while the word does, and runs back faster than it came. */
    const inked = t => (goes === 'slurps' && t > end ? begin * (1 - (t - end) / (life - end)) : t),
      each = (begin - STARTS - 0.12) / N,
      drawn = (k, t) => clamp((inked(t) - STARTS - k * each) / (each * 2.2)),
      ready = letters.map((_, i) => STARTS + (strokes.findLastIndex(s => s[4] === i) + 2) * each);
    const nib = [...x];
    const writes = (t, dt) => {
      const left = strokes.findIndex((_, k) => drawn(k, t) < 1),
        all = strokes.map((s, k) => stroke(s, k, t).at);
      if (left < 0) return all;
      const now = all[left],
        p = ease(drawn(left, t));
      for (const j of [0, 1]) nib[j] += (mix(now[j], now[j + 3], p) - nib[j]) * clamp(dt * 26);
      const body = lump(nib, N - left, t, { size: 1.12 });
      return all.map((at, k) => {
        const f = ease(drawn(k, t));
        if (f === 1) return at;
        const rest = body[Math.max(k - left, 0)];
        if (!f) return rest;
        const wet = [at[0], at[1], at[2] * 1.15, mix(at[0], at[3], f), mix(at[1], at[4], f), mix(at[2], at[5], f) * 1.15, at[6]];
        return wet.map((v, j) => mix(rest[j], v, clamp(f * 2.5)));
      });
    };
    return {
      life,
      said: word,
      firm: 7,
      slow: 0.25,
      quick: PACE,
      clean: true,
      beats: (comes.hits?.(n) ?? [0.34]).map(s => [s, 0.06]),
      shape: t => {
        const dt = Math.min(t - last, 0.05),
          { ptr } = desk;
        last = t;
        letters.forEach((l, i) => {
          const m = off(c, l.x * size, l.y * size),
            d = ptr ? far(ptr, m) : 9,
            reach = SHY * Math.max(size, 0.8),
            push = d < reach ? 0.55 * (1 - d / reach) : 0;
          for (const j of [0, 1]) lean[i][j] += ((push && d ? ((m[j] - ptr[j]) / R / d) * push : 0) - lean[i][j]) * clamp(dt * 11);
        });
        if (comes.pen) return writes(t, dt);
        return strokes.map((s, k) => {
          const { g, at } = stroke(s, k, t);
          return at.map((v, j) => mix(seats[k][j] ?? 0, v, g));
        });
      },
      cords: t => {
        const out = rise(t, begin - 0.1, begin + 0.15) * gone(t, end + 0.1, end + 0.5);
        return [
          ...rest
            .map((s, k) => stroke(s, k, t))
            .filter(q => q.g > 0.85 && t < end + 0.5 && (!comes.pen || inked(t) > ready[q.i]))
            .map(({ at: [a, b, r, p, q, z] }) => ({ a: [a, b], b: [p, q], w: ((r + z) / 2 / R) * 0.98, web: 0.01, both: true, taut: true })),
          ...(out < 0.06
            ? []
            : [
                ...links.map(({ from, to: end_, w, i }) => {
                  const a = put(...from, i, t).p,
                    b = between(a, put(...end_, i + 1, t).p, out);
                  return { a, b, w, web: 0.05, bow: (b[0] > a[0] ? 1 : -1) * (0.3 + 0.06 * Math.sin(t * 2.6 + w * 90)), both: true };
                }),
                ...drops.map(({ from, long, late, i }) => {
                  const a = put(...from, i, t).p;
                  return { a, b: off(a, 0.01, 0.06 + long * out * ease((t - late) / 1.6)), w: 0.022, web: 0.05, both: true };
                }),
              ]),
        ];
      },
    };
  };

  /** Three, two, one: it counts you down, and every figure is squeezed out of the one before. */
  STAY.count = desk => {
    const [x0, y0, x1, y1] = desk.screen,
      size = POINTS < 50 ? 2.6 : 1.7,
      c = [clamp(desk.x[0], x0 + size * R, x1 - size * R), clamp(desk.x[1], y0 + (size * 0.7 + 0.5) * R, y1 - (size * 0.7 + 0.5) * R)];
    if (far(c, desk.x) > STRAY) return null;
    const figures = ['3', '2', '1'].map(f => cut(LETTERS[f][1], N)),
      beat = 0.95,
      begin = 0.35,
      life = begin + beat * 3 + 0.45;
    return {
      life,
      firm: 8,
      clean: true,
      slow: 0.3,
      over: true,
      beats: [...figures.map((_, i) => [begin + i * beat, 0.14]), [life - 0.3, 0.5]],
      shape: t => {
        const u = clamp((t - begin) / beat, 0, 2.999),
          i = Math.floor(u),
          p = u - i,
          g = i ? ease(p / 0.22) : 1,
          boom = rise(t, begin + beat * 3 - 0.05, begin + beat * 3 + 0.1),
          k = size * (1 + 0.24 * hump(p - 0.1, 0.1) - 0.1 * p) * (1 - 0.45 * boom),
          rest = lump(c, N, t, { size: 1 + 0.3 * boom }),
          put = (q, a, b, w) => [...off(c, (q[a] - 0.5) * 0.8 * k, (q[b] - 0.5) * TALL * k), w * k * R];
        return figures[i].map((q, n) => {
          const was = figures[Math.max(i - 1, 0)][n],
            s = q.map((v, j) => mix(was[j], v, g));
          return [...put(s, 0, 1, 0.15), ...put(s, 2, 3, 0.15), 0.04 * R].map((v, j) => mix(v, rest[n][j], boom));
        });
      },
    };
  };
})();
