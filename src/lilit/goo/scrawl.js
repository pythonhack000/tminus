/* Its whole body turns into words. How they come out, what they do while they stand there and how they go is thrown anew every time.
   The lumps lie inside the letters; the skin over them is painted along the strokes, so a curve is a curve however few lumps there are. */
(() => {
  const { STAY, tools } = window.LilitTricks,
    { TALL: POINTS = 78, clamp, mix, any, pick, ease, hump } = window.LilitKit,
    { written, choose, brushed, spot, seats, LETTERS, TALL } = window.LilitLetters,
    { N, far, between, off, lump, rise, gone, arc } = tools,
    R = 430;
  const [BIG, BROAD] = POINTS < 50 ? [2.4, 10.6] : [1.75, 9.4],
    STRAY = 7,
    SHY = 1.15,
    WRITES = 0.7,
    STARTS = 0.5,
    AIR = 0.45,
    LEAVES = 1.35,
    CORE = 0.62,
    SLEEK = -0.22,
    WET = 0.3,
    DRIPS = 6; // the size of a word against that of its letters and how wide it gets at the most, more on a phone where it is small itself; how far off its middle can be; how near the pointer has to be for a letter to lean away, in R; how often it writes; when the pen touches down; what a hop of the pen costs against a stroke of that length; seconds it takes to go; how much of a stroke the lump in it fills; it keeps its skin however thin it is; how far behind the pen the ink is still swollen, in R; the most drops that hang from a word

  /* What the letters do while they stand: where one is pushed, turned or swollen to. */
  const DOES = {
    wave: (t, { x }) => ({ y: -0.13 * hump(((((t * 0.9 - x / 6) % 1.8) + 1.8) % 1.8) - 0.6, 0.24) }),
    stomp: (t, l, i, n) => {
      const u = (t / 0.24 - i) % (n + 3),
        v = u >= 0 && u < 1.8 ? u / 1.8 : 0;
      return { y: -0.36 * arc(v), flat: hump(u - 2, 0.3) * +(u > 1) };
    },
    rage: (t, l, i) => ({ x: 0.03 * Math.sin(t * 31 + i * 2), y: 0.03 * Math.cos(t * 27 + i * 3), size: 0.05 * Math.sin(t * 5) }),
    heart: t => ({ size: 0.1 * (hump((t % 1.1) - 0.2, 0.09) + 0.7 * hump((t % 1.1) - 0.5, 0.1)) }),
    drunk: (t, l, i) => ({ x: 0.08 * Math.sin(t * 1.7 + i), a: 0.13 * Math.sin(t * 2 + i * 1.3), y: 0.06 * Math.sin(t * 2.4 + i * 2) }),
    hips: (t, l, i) => ({ a: 0.12 * Math.sin(t * 2.6 - i * 0.55), y: -0.07 * Math.abs(Math.sin(t * 2.6 - i * 0.55)), x: 0.09 * Math.sin(t * 2.6 - i * 0.55) }),
  };

  STAY.word = (desk, to, goal, about = 'idle') => {
    const {
        x,
        tricks: { said },
      } = desk,
      word = choose(about, said),
      { strokes, letters, wide, tall, top } = written(word),
      [x0, y0, x1, y1] = desk.screen,
      n = letters.length,
      size = Math.min(BIG, BROAD / wide, ((x1 - x0) / R - 0.9) / wide, (((y1 - y0) / R) * 0.5) / tall),
      half = [((wide * size) / 2 + 0.3) * R, ((tall * size) / 2 + 0.7) * R],
      room = [y0 + (0.5 - top * size) * R, y1 - half[1]],
      c = desk.clear([clamp(x[0], x0 + half[0], x1 - half[0]), clamp(x[1], ...room)], half, room);
    if (!c || far(c, x) > STRAY) return null;
    const pen = Math.random() < WRITES,
      ways = about === 'anger' ? ['rage'] : about === 'music' ? ['stomp', 'heart', 'hips'] : Object.keys(DOES),
      does = DOES[pick(ways)],
      back = pen && Math.random() < 0.6,
      begin = pen ? 1 + 0.21 * n : 1.5 + 0.05 * n,
      end = begin + (desk.haste < 1 ? 1.9 : 2.6) + 0.07 * n,
      life = end + LEAVES,
      lean = letters.map(() => [0, 0]),
      body = lump(x, N, 0),
      places = seats(strokes, N);

    /* The way of the pen: along every stroke, and through the air to the next one. */
    let all = 0,
      was = null;
    const way = strokes.map(({ run, long }) => {
      const [a, b] = run[0],
        hop = was ? Math.hypot(a - was[0], b - was[1]) * AIR : 0,
        from = all + hop;
      was = run.at(-1);
      all = from + long;
      return { from, long, hop };
    });
    const done = t => {
        const f = back && t > end ? 1 - (t - end) / (LEAVES - 0.15) : (t - STARTS) / (begin - STARTS - 0.1);
        return all * mix(clamp(f), ease(f), 0.6);
      },
      drawn = (k, s) => clamp((s - way[k].from) / way[k].long);

    const drops = strokes
      .flatMap(({ run, i }) => [run[0], run.at(-1)].map(([u, v]) => ({ i, u, v })))
      .filter(({ i, v }) => v > letters[i].y + TALL * 0.42)
      .filter(() => Math.random() < 0.45)
      .slice(0, DRIPS)
      .map(q => ({ ...q, long: any(0.16, 0.5), late: begin + any(-0.2, 1) }));

    let last = 0;
    /** Where a point of letter i is, and how much of its thickness it keeps. */
    const pose = (i, t) => {
      const l = letters[i],
        on = rise(t, begin - 0.2, begin + 0.4) * gone(t, end - 0.1, end + 0.35),
        d = does(t, l, i, n),
        flat = (d.flat ?? 0) * on,
        a = (d.a ?? 0) * on,
        s = 1 + (d.size ?? 0) * on,
        low = pen ? 0 : 1 - ease((t - 0.45 - i * 0.05) / 0.85),
        g = back || t < end ? 0 : ease(((t - end) / (LEAVES - 0.2)) * 1.15 - (0.15 * Math.abs(l.x)) / (wide / 2)),
        [ca, sa] = [Math.cos(a), Math.sin(a)],
        lift = pen || t > begin ? 0 : 0.12 * Math.sin(Math.PI * clamp((t - 0.9 - i * 0.05) / 0.7));
      return (u, v) => {
        let X = (u - l.x) * s * (1 + 0.14 * flat),
          Y = (v - l.y) * s;
        if (flat) Y = mix(Y, TALL / 2 - (TALL / 2 - Y) * 0.76, flat);
        if (low || lift) Y = mix(Y, TALL / 2, low) - lift * (TALL / 2 - Y);
        const px = l.x + X * ca - Y * sa + (d.x ?? 0) * on,
          py = l.y + X * sa + Y * ca + (d.y ?? 0) * on;
        return [
          clamp(c[0] + (mix(px, 0, g) * size + lean[i][0] + 0.02 * Math.sin(t * 2.2 + v * 3)) * R, x0 + 0.12 * R, x1 - 0.12 * R),
          clamp(c[1] + (mix(py, 0, g) * size + lean[i][1] + 0.025 * Math.sin(t * 1.9 + u * 2.2)) * R, y0 + 0.12 * R, y1 - 0.12 * R),
          size * R * mix(s, 1, 0.5) * mix(1, 0.75, low) * (1 - 0.35 * g),
        ];
      };
    };
    const nib = s => {
      const k = Math.max(
          way.findIndex((w, j) => s <= w.from + w.long || j === way.length - 1),
          0,
        ),
        { from, hop } = way[k],
        run = strokes[k].run;
      if (s >= from) return [...spot(run, drawn(k, s)), strokes[k].i];
      const f = hop ? clamp(1 - (from - s) / hop) : 1,
        prev = strokes[Math.max(k - 1, 0)].run.at(-1);
      return [mix(prev[0], run[0][0], f), mix(prev[1], run[0][1], f) - 0.1 * arc(f), run[0][2], strokes[k].i];
    };

    const paint = (t, flesh, stays = 1) => {
      const s = done(t),
        out = pen ? 1 : ease(t / 0.55) * gone(t, life - 0.3, life),
        poses = letters.map((_, i) => pose(i, t));
      flesh.raw = SLEEK;
      strokes.forEach(({ run, i, long }, k) => {
        const f = pen ? drawn(k, s) : 1;
        if (f <= 0) return;
        const upto = f * (run.length - 1),
          own = run.slice(0, Math.floor(upto) + 1),
          wet = upto > own.length - 1 ? [...own, spot(run, f)] : own,
          tip = (f * long) / WET;
        flesh.flesh(
          wet.map(([u, v, r], j) => {
            const [px, py, scale] = poses[i](u, v),
              behind = f < 1 ? tip - (Math.min(j, upto) / (run.length - 1)) * (long / WET) : 9;
            return [
              px,
              py,
              r * scale * out * stays * (1 + 0.35 * Math.exp(-behind * behind)) * (1 + 0.05 * Math.sin(t * 1.6 + u * 1.7 + v * 2.3)),
              0.05 * R,
              SLEEK,
              flesh.whole,
            ];
          }),
        );
      });
      for (const { i, u, v, long, late } of drops) {
        const g = ease((t - late) / 1.9) * gone(t, end - 0.1, end + 0.5) * stays;
        if (g < 0.04) continue;
        const [px, py] = poses[i](u, v),
          l = long * g * R;
        flesh.flesh([
          [px, py, 0.075 * R, 0.03 * R, SLEEK, flesh.whole],
          [px, py + l * 0.45, mix(0.06, 0.03, g) * R],
          [px, py + l * 0.8, 0.026 * R],
          [px, py + l, mix(0.03, 0.055, g) * R],
        ]);
      }
      flesh.raw = 0;
    };

    return {
      life,
      said: word,
      firm: 7,
      slow: 0.4,
      clean: true,
      beats: [[begin, 0.06]],
      sleek: 1,
      paint,
      shape: t => {
        const dt = clamp(t - last, 0, 0.05),
          { ptr } = desk,
          s = done(t),
          left = pen ? places.filter(({ k, f }) => way[k].from + f * way[k].long > s).length : 0;
        last = t;
        letters.forEach((l, i) => {
          const m = off(c, l.x * size, l.y * size),
            d = ptr ? far(ptr, m) : 9,
            reach = SHY * Math.max(size, 0.8),
            push = d < reach ? 0.5 * (1 - d / reach) : 0;
          for (const j of [0, 1]) lean[i][j] += ((push && d ? ((m[j] - ptr[j]) / R / d) * push : 0) - lean[i][j]) * clamp(dt * 6);
        });
        const [u, v, , i] = nib(s),
          at = pose(i, t)(u, v),
          touch = pen ? rise(t, 0, STARTS) : 0,
          home = back && t > end ? rise(t, life - 0.55, life) : 0,
          drop = lump(between(between(x, at, touch), x, home), Math.max(left, 1), t, { size: 1.05 }),
          rest = pen || back ? null : lump(c, N, t),
          join = back ? 0 : rise(t, end + LEAVES * 0.35, life);
        let own = 0;
        return places.map(({ k, f }, j) => {
          const inside = pen ? clamp((s - way[k].from - f * way[k].long) / 0.45) : ease(t / 0.6),
            [a, b, r] = spot(strokes[k].run, f),
            [px, py, scale] = pose(strokes[k].i, t)(a, b),
            seat = [px, py, r * scale * CORE, px, py + 1, r * scale * CORE, 0],
            free = pen ? drop[inside > 0 ? 0 : Math.min(own++, drop.length - 1)] : body[j],
            now = inside >= 1 ? seat : free.map((q, m) => mix(q, seat[m] ?? 0, ease(inside)));
          return join ? now.map((q, m) => mix(q, (rest ?? lump(c, N, t))[j][m] ?? 0, join)) : now;
        });
      },
    };
  };

  /** Three, two, one: it counts you down, and every figure is squeezed out of the one before. */
  STAY.count = desk => {
    const [x0, y0, x1, y1] = desk.screen,
      size = POINTS < 50 ? 2.6 : 1.7,
      c = [clamp(desk.x[0], x0 + size * R, x1 - size * R), clamp(desk.x[1], y0 + (size * 0.7 + 0.5) * R, y1 - (size * 0.7 + 0.5) * R)];
    if (far(c, desk.x) > STRAY) return null;
    const beat = 1.05,
      begin = 0.4,
      life = begin + beat * 3 + 0.5,
      PIECES = 64,
      figures = ['3', '2', '1'].map(f => {
        const [wide, all] = LETTERS[f],
          strokes = all.map(brushed);
        return seats(strokes, PIECES).map(({ k, f: at }) => {
          const [u, v, r] = spot(strokes[k].run, at),
            [p, q] = spot(strokes[k].run, at + 0.02);
          return [u - wide / 2, v - 0.5, r, p - wide / 2, q - 0.5];
        });
      });
    /** A bead of the figure that stands at t: they run from their places in one figure to those in the next. */
    const bead = (j, t) => {
      const u = clamp((t - begin) / beat, 0, 2.999),
        i = Math.floor(u),
        p = u - i,
        g = i ? ease(p / 0.42) : 1,
        k = size * TALL * R * (1 + 0.12 * hump(p - 0.3, 0.16) - 0.06 * p) * ease(t / begin) * gone(t, life - 0.5, life - 0.1),
        [a, b] = [figures[Math.max(i - 1, 0)][j], figures[i][j]].map(q => q.map(v => v * k));
      return a.map((v, m) => mix(v, b[m], g));
    };
    return {
      life,
      firm: 8,
      clean: true,
      slow: 0.4,
      over: true,
      sleek: 1,
      beats: [...figures.map((_, i) => [begin + i * beat + 0.25, 0.1]), [life - 0.3, 0.4]],
      paint: (t, flesh, stays = 1) => {
        flesh.raw = SLEEK;
        for (let j = 0; j < PIECES; j++) {
          const [a, b, r, p, q] = bead(j, t);
          flesh.add(c[0] + a, c[1] + b, r * 1.02 * stays, c[0] + p, c[1] + q, r * stays, 0.05 * R);
        }
        flesh.raw = 0;
      },
      shape: t => {
        const boom = 1 - ease(t / begin) + rise(t, life - 0.5, life - 0.1),
          rest = lump(c, N, t);
        return rest.map((to, j) => {
          const [a, b, r] = bead(Math.floor(((j + 0.5) / N) * PIECES), t),
            seat = [c[0] + a, c[1] + b, r * CORE, c[0] + a, c[1] + b + 1, r * CORE, 0];
          return seat.map((v, m) => mix(v, to[m] ?? 0, clamp(boom)));
        });
      },
    };
  };
})();
