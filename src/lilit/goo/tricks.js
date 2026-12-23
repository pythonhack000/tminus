/* The numbers it does on the desk. An act is a shape that changes with time: the whole body takes it, lump by lump, and at the end pours itself back.
   Nothing is drawn beside the body: the lumps are its own, and the cords grow out of them. */
window.LilitTricks = (() => {
  const { TALL: POINTS = 78, TAU, clamp, mix, any, pick, sign, ease, hump, span, bend, joints } = window.LilitKit,
    { written, choose, cut, MEMORY: SAID } = window.LilitLetters,
    R = 430,
    N = 22,
    GOLD = 2.39996;
  const FIRM = 3.4,
    IN = 0.22,
    HOME = 0.45,
    SKIN = 0.22,
    MEMORY = 14,
    RARE = ['bird', 'gulp', 'laugh'],
    SPEAK = [35, 75],
    [BIG, BROAD] = POINTS < 50 ? [2.5, 10.4] : [1.7, 7.4],
    STRAY = 5,
    THIN = 2.3 / POINTS,
    HUM = 0.07; // how much harder the matter is held to a shape than at rest; seconds it takes to get into an act and out of it; tells the ink that a cord keeps its skin; that many acts go by before one comes again; what is kept for when it means something; seconds between two words it writes with its body; the size of such a word against that of its letters and how wide it gets at the most, more on a phone where it is small itself, how far off its middle can be, in R; the thinnest a cord gets, in points against the size of R; how far a tight one trembles
  const soar = x => 1 - (1 - clamp(x)) ** 3,
    far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) / R,
    between = (a, b, f) => [mix(a[0], b[0], f), mix(a[1], b[1], f)],
    off = (p, x, y) => [p[0] + x * R, p[1] + y * R];

  /** A lump made of n of its lobes. long: how far it is drawn out in the direction a, its area stays the same. */
  const lump = (c, n, t, { size = 1, a = 0, long = 1, spin = 0 } = {}) => {
    const s = size * Math.sqrt(n / N) * R,
      few = 1 - ease((n - 2) / 14),
      room = mix(0.62, 0.36, few),
      ca = Math.cos(a),
      sa = Math.sin(a);
    return span(n - 1, (_, k) => {
      const f = Math.sqrt((k + 0.5) / n),
        b = k * GOLD + spin,
        u = (Math.cos(b) * f * room + 0.06 * Math.sin(t * 2.3 + k * 1.7)) * long * s,
        v = ((Math.sin(b) * f * room + 0.06 * Math.cos(t * 1.9 + k * 2.3)) / long) * s,
        r = mix(0.46, mix(0.27, 0.5, few), f) * s * Math.min(long, 1 / long) ** 0.6,
        d = r * 0.5 * (long - 1 / long);
      return [
        c[0] + (u - d) * ca - v * sa,
        c[1] + (u - d) * sa + v * ca,
        r,
        c[0] + (u + d) * ca - v * sa,
        c[1] + (u + d) * sa + v * ca,
        r * 0.94,
        (1 - f) * 0.1 * R,
      ];
    });
  };
  /** Matter drawn out along a line: at(f) is a point of it, fat(f) half its thickness there, in R. */
  const rope = (at, fat, t, n = N) =>
    span(n - 1, (_, k) => {
      const f = (k + 0.5) / n,
        p = at(clamp(f - 0.9 / n)),
        q = at(clamp(f + 0.9 / n)),
        w = fat(f) * R,
        d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
        o = (((k % 3) - 1) * w * (0.32 + 0.1 * Math.sin(t * 2 + k))) / d,
        x = -(q[1] - p[1]) * o,
        y = (q[0] - p[0]) * o;
      return [p[0] + x, p[1] + y, w * 0.8, q[0] + x, q[1] + y, w * 0.76, 0.05 * R];
    });
  const fat = long => Math.max(1.05 / Math.max(long, 1.25), 0.13); // what is drawn out grows thin
  /** The line that runs round a window at some distance from it. */
  const round = ([x0, y0, x1, y1], out) => {
    const r = out + R * 0.12,
      [a, b, c, d] = [x0 - out, y0 - out, x1 + out, y1 + out],
      w = c - a - 2 * r,
      h = d - b - 2 * r,
      q_ = (r * TAU) / 4,
      all = 2 * (w + h) + 4 * q_,
      legs = [
        [w, a + r, b, 1, 0],
        [q_, c - r, b + r, -TAU / 4],
        [h, c, b + r, 0, 1],
        [q_, c - r, d - r, 0],
        [w, c - r, d, -1, 0],
        [q_, a + r, d - r, TAU / 4],
        [h, a, d - r, 0, -1],
        [q_, a + r, b + r, TAU / 2],
      ];
    return {
      all,
      at: s => {
        s = ((s % all) + all) % all;
        for (const [l, x, y, u, v] of legs) {
          if (s > l) {
            s -= l;
            continue;
          }
          return v === undefined ? [x + Math.cos(u + s / r) * r, y + Math.sin(u + s / r) * r] : [x + u * s, y + v * s];
        }
        return [a + r, b];
      },
      /** The place on it nearest to p, and its corners on the shorter way from p to q. */
      where(p) {
        return span(160, f => f * all).reduce((s, v) => (far(this.at(v), p) < far(this.at(s), p) ? v : s));
      },
      near(p) {
        return this.at(this.where(p));
      },
      turns(p, q) {
        const from = this.where(p),
          gap = (((this.where(q) - from) % all) + all) % all,
          dir = gap < all / 2 ? 1 : -1,
          long = dir > 0 ? gap : all - gap;
        return [w + q_ / 2, w + h + q_ * 1.5, 2 * w + h + q_ * 2.5, 2 * (w + h) + q_ * 3.5]
          .map(c => [((((c - from) * dir) % all) + all) % all, c])
          .filter(([d]) => d < long)
          .sort((a, b) => a[0] - b[0])
          .map(([, c]) => this.at(c));
      },
    };
  };
  const inside = ([x0, y0, x1, y1], p, pad) => p[0] > x0 + pad * R && p[0] < x1 - pad * R && p[1] > y0 + pad * R && p[1] < y1 - pad * R;
  /** The stretch of the edge it is on that can be seen, and how far it can go along it, in R. put: a point so far along from here and so far out. */
  const ledge = desk => {
    const e = desk.perch.kind !== 'face' && desk.edgeOf(desk.perch),
      all = desk.screen;
    if (!e) return null;
    const { n, p, box } = e,
      j = n[1] ? 0 : 1,
      a = Math.max(box[j], all[j]) + R * 0.7,
      b = Math.min(box[j + 2], all[j + 2]) - R * 0.7;
    if (b < a) return null;
    const at = clamp(desk.x[j], a, b),
      dir = b - at > at - a ? 1 : -1;
    return {
      n,
      a,
      b,
      at,
      dir,
      y: p[1],
      room: (dir > 0 ? b - at : at - a) / R,
      put: (s, out) => (j ? [p[0] + n[0] * out * R, at + dir * s * R] : [at + dir * s * R, p[1] + n[1] * out * R]),
      perchAt: (x, more) => ({ ...desk.perch, f: clamp((x - a + R * 0.1) / (b - a + R * 0.2)), ...more }),
    };
  };
  const clearOf = (desk, w) =>
    desk.windows
      .slice(0, desk.windows.indexOf(w))
      .every(({ box: [a, b, c, d] }) => a > w.box[2] || c < w.box[0] || b > w.box[3] || d < w.box[1]); // nothing stands in front of it
  const onTop = desk => desk.perch.kind === 'sit' && desk.perch.side === 'top';

  /* Where it stays or ends up close by. Each gives null when the place is not right for it. */
  const STAY = {
    /** Runs round the window along its very edge, corners and all. */
    rim(desk) {
      const { perch } = desk,
        w = desk.windows.find(q => q.id === perch.id);
      if (!w || perch.kind === 'face') return null;
      const path = round(w.box, R * 0.26),
        near = path.where(desk.x),
        seen = desk.screen;
      const run = dir => {
          let l = 0;
          while (l < 10 && inside(seen, path.at(near + dir * (l + 0.5) * R), 0.2)) l += 0.25;
          return l;
        },
        dirs = [1, -1].map(d => [d, run(d)]).filter(([, l]) => l > 3.5);
      if (!dirs.length) return null;
      const [dir, most] = pick(dirs),
        go = Math.min(any(5, 10), most),
        life = 0.5 + go / 3.6,
        end = path.at(near + dir * go * R),
        mid = [(w.box[0] + w.box[2]) / 2, (w.box[1] + w.box[3]) / 2];
      const [x0, y0, x1, y1] = w.box,
        side = end[1] < y0 ? 'top' : end[1] > y1 ? 'bottom' : end[0] < mid[0] ? 'left' : 'right',
        j = side === 'top' || side === 'bottom' ? 0 : 1,
        lo = Math.max(w.box[j], seen[j]) + R * 0.6,
        hi = Math.min(w.box[j + 2], seen[j + 2]) - R * 0.6,
        then = {
          ...(side === 'bottom' ? { kind: 'hang', rope: any(1.2, 1.7) } : { kind: 'sit', out: any(0.52, 0.66) }),
          id: perch.id,
          side,
          f: clamp((end[j] - lo) / (hi - lo)),
        };
      return {
        life,
        then,
        id: perch.id,
        shape: t => {
          const p = t / life,
            head = go * mix(p, ease(p), 0.7) + 0.12 * Math.sin(t * 7),
            long = 0.8 + 2.5 * Math.sin(Math.PI * clamp(p * 1.05)) ** 0.7,
            w = fat(long);
          return rope(
            f => path.at(near + dir * (head - (1 - f) * long) * R),
            f => w * (0.62 + 0.5 * f + 0.1 * Math.sin(f * 11 - t * 9)),
            t,
          );
        },
      };
    },
    /** Arches its back and lets it down again: the tail comes up to the head, the head goes on. Along any edge, up the side of a window too. */
    inch(desk) {
      const l = desk.perch.kind === 'sit' && ledge(desk);
      if (!l || l.room < 2.4) return null;
      const step = any(1.0, 1.35),
        steps = Math.min(Math.floor((l.room - 0.3) / step), 5),
        beat = any(0.62, 0.85);
      return {
        life: steps * beat + 0.1,
        id: desk.perch.id,
        then: l.perchAt(l.at + l.dir * steps * step * R),
        shape: t => {
          const i = Math.min(Math.floor(t / beat), steps - 1),
            p = clamp((t - i * beat) / beat),
            head = i * step + step * ease((p - 0.45) / 0.5) + 0.42,
            tail = i * step + step * ease(p / 0.5) - 0.42 - 0.35 * Math.sin(Math.PI * p),
            long = head - tail,
            up = 1.15 * Math.sqrt(Math.max(1.75 - long, 0.02));
          return rope(
            f => bend(l.put(tail, 0.26), l.put((head + tail) / 2, 0.26 + 1.25 * up), l.put(head, 0.26), f),
            f => 0.3 + 0.06 * Math.cos(TAU * f) + 0.05 * Math.sin(f * 9 - t * 6),
            t,
          );
        },
      };
    },
    /** Rolls along like a lump of dough, lopsided. */
    roll(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || l.room < 2.5) return null;
      const go = Math.min(any(2.5, 6), l.room),
        life = 0.6 + go / 3,
        x0 = desk.x[0];
      return {
        life,
        id: desk.perch.id,
        then: l.perchAt(x0 + l.dir * go * R),
        shape: t => {
          const p = clamp((t - 0.2) / (life - 0.4)),
            s = go * mix(p, ease(p), 0.8) - 0.25 * hump(t - 0.14, 0.1),
            a = (l.dir * s) / 0.62,
            long = 1.18 + 0.06 * Math.sin(t * 5);
          return lump([x0 + l.dir * s * R, l.y - R * (0.66 + 0.1 * Math.abs(Math.sin(a)))], N, t, { a, long, spin: 0 });
        },
      };
    },
    /** Falls into three, and the last one keeps jumping over the others. */
    leapfrog(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || l.room < 3.4) return null;
      const step = 0.82,
        beat = 0.3,
        hops = Math.min(Math.floor((l.room - 0.6) / step), 7),
        x0 = desk.x[0],
        sizes = [8, 7, 7];
      return {
        apart: [
          [0, 8, 8, 7],
          [8, 7, 15, 7],
        ],
        life: 0.35 + hops * beat + 0.1,
        id: desk.perch.id,
        then: l.perchAt(x0 + l.dir * (hops + 0.6) * step * R),
        shape: t => {
          const s = (t - 0.3) / beat;
          return sizes.flatMap((n, i) => {
            let at = i - 1,
              up = 0,
              long = 1,
              a = Math.PI / 2;
            for (let h = i; h < hops; h += 3) {
              const p = clamp(s - h);
              at += 3 * p;
              if (p > 0 && p < 1) {
                up = Math.sin(Math.PI * p) * 1.35;
                long = 1 + 0.45 * Math.sin(TAU * p) ** 2;
                a = Math.atan2(-Math.cos(Math.PI * p) * 1.6, l.dir);
              }
            }
            const open = ease(t / 0.3) * (1 - ease((s - hops) * 1.2)),
              press = 1 - 0.22 * hump(s - Math.round(s), 0.16) * +(up < 0.1);
            return lump(
              [
                x0 +
                  l.dir *
                    (Math.min(Math.max(s, 0), hops) * step * 0.62 +
                      (at - Math.min(Math.max(s, 0), hops)) * step * open +
                      Math.min(Math.max(s, 0), hops) * step * 0.38) *
                    R,
                l.y - R * (0.34 + up),
              ],
              n,
              t,
              { size: 1.04, a: up ? a : Math.PI / 2, long: up ? long : press },
            );
          });
        },
      };
    },
    /** Jumps on the spot, every time higher, and comes down flat. */
    pogo(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l) return null;
      const [, top] = desk.screen,
        high = Math.min((l.y - top) / R - 1, 3.4);
      if (high < 1.2) return null;
      const jumps = [0.45, 0.75, 1].map(k => k * high),
        times = jumps.map(h => 2 * Math.sqrt((2 * h) / 26)),
        rest = 0.13,
        x0 = desk.x[0],
        life = 0.3 + times.reduce((a, b) => a + b + rest, 0) + 0.35;
      let s = 0.3;
      const beats = times.map(d => {
        s += d + rest;
        return [s - rest, 0.3];
      });
      return {
        life,
        beats,
        id: desk.perch.id,
        shape: t => {
          let q = t - 0.3,
            y = 0,
            long = 1 - 0.28 * ease(t / 0.25) * +(q < 0);
          for (const [i, d] of times.entries()) {
            if (q < 0) break;
            if (q < d) {
              const p = q / d;
              y = jumps[i] * 4 * p * (1 - p);
              long = 1 + 0.42 * Math.abs(1 - 2 * p) * Math.min(1, jumps[i]);
              break;
            }
            q -= d;
            if (q < rest || i === times.length - 1) {
              long = 1 - (0.3 + 0.12 * i) * hump(q - 0.05, i === 2 ? 0.16 : 0.07);
              break;
            }
            q -= rest;
          }
          return lump([x0, l.y - R * (y + 0.6 * Math.min(long, 1.15))], N, t, { a: Math.PI / 2, long });
        },
      };
    },
    /** Spreads along the edge as a film; it runs down in drips, and they are drawn up again. */
    curtain(desk) {
      const { perch } = desk,
        l = perch.kind !== 'face' && ledge(desk);
      if (!l || (l.b - l.a) / R < 1.6) return null;
      const wide = Math.min((l.b - l.a) / R, any(2.6, 3.6)) / 2,
        x = clamp(desk.x[0], l.a + (wide - 0.5) * R, l.b - (wide - 0.5) * R),
        y = l.y + (perch.side === 'top' && perch.id !== undefined ? -0.05 : 0.16) * R,
        floor = (desk.screen[3] - y) / R - 0.4,
        life = any(3.6, 4.8),
        drips = span(5, (f, i) => ({
          x: mix(-0.92, 0.92, f) * wide + any(-0.12, 0.12),
          long: Math.min(any(0.7, 2.7), floor),
          at: 0.35 + any(0, 0.7),
          up: life - any(0.35, 0.95),
          w: any(0.1, 0.16),
          stick: any(2, 5),
        }));
      return {
        life,
        id: perch.id,
        then: l.perchAt(x),
        shape: t => {
          const e = ease(t / 0.5) * (1 - ease((t - life + 0.3) / 0.3));
          return [
            ...rope(
              f => [x + mix(-1, 1, f) * wide * R * mix(0.35, 1, e), y + 0.05 * R * Math.sin(f * 9 + t * 2)],
              () => mix(0.4, 0.2, e),
              t,
              10,
            ),
            ...drips.flatMap(d => {
              const p = clamp((t - d.at) / 2.3),
                run = p + 0.05 * Math.sin(p * TAU * d.stick),
                s = d.long * run * (1 - ease((t - d.up) / 0.22)),
                top = [x + d.x * R * mix(0.4, 1, e), y],
                sway = 0.04 * Math.sin(t * 3 + d.x * 5) * s,
                m = off(top, sway * 0.5, s * 0.5),
                end = off(top, sway, s);
              const lean = (d.w * R) / (1 + 0.55 * s);
              return [
                [...top, d.w * R * 1.7, ...m, lean * 0.62, 0.04 * R],
                [...m, lean * 0.62, ...end, d.w * R * 0.86, 0.06 * R],
              ];
            }),
          ];
        },
      };
    },
    /** Throws itself flat against the glass, a blot without a shape, and slides down it. */
    splat(desk) {
      const { x } = desk,
        down = Math.min(any(0.8, 1.8), (desk.screen[3] - x[1]) / R - 1.4);
      if (down < 0.3) return null;
      let a = any(0, TAU);
      const rim = span(13, () => {
          a += (TAU / 14) * any(0.7, 1.3);
          return { a, long: 0.62 + 0.62 * any(0, 1) ** 1.6, w: any(0.24, 0.34), slow: any(0.1, 0.8) };
        }),
        life = 3.1;
      return {
        life,
        beats: [[0.34, 0.25]],
        shape: t => {
          const small = 1 - 0.3 * ease(t / 0.28) * (1 - soar((t - 0.3) / 0.1)),
            hit = soar((t - 0.3) / 0.16),
            back = ease((t - life + 0.75) / 0.7),
            fall = down * (ease((t - 0.9) / 1.7) + 0.04 * Math.sin(t * 9) * hump(t - 1.6, 0.6)),
            c = off(x, 0, fall),
            flat = hit * (1 - back);
          return [
            ...lump(c, 8, t, { size: small * mix(1.3, 1.45, flat) }),
            ...rim.map(q => {
              const r = mix(0.48, q.long, flat) * small,
                up = Math.max(-Math.sin(q.a), 0),
                lag = fall * q.slow * up * (1 - back),
                root = off(c, Math.cos(q.a) * r * 0.55, Math.sin(q.a) * r * 0.55),
                tip = off(c, Math.cos(q.a) * r, Math.sin(q.a) * r - lag * 0.6);
              return [...root, R * 0.27 * small, ...tip, R * mix(0.27, q.w * (1 - 0.3 * lag), flat), 0.03 * R];
            }),
          ];
        },
      };
    },
    /** Holds on by one side and flaps. */
    flag(desk) {
      const e = desk.perch.kind !== 'face' && desk.edgeOf(desk.perch);
      if (!e || onTop(desk)) return null;
      const { n } = e,
        k = [-n[1], n[0]],
        from = desk.perch.kind === 'hang' ? 0.16 : 0.06,
        life = any(3, 4.2),
        gust = any(5, 8),
        base = desk.perch.kind === 'hang' ? [...e.p] : [e.p[0], desk.x[1]];
      if (!inside(desk.screen, off(base, n[0] * 2.4, n[1] * 2.4), 0.1)) return null;
      return {
        life,
        id: desk.perch.id,
        shape: t => {
          const on = ease(t / 0.55) * (1 - ease((t - life + 0.5) / 0.5)),
            wind = on * (0.75 + 0.25 * Math.sin(t * 1.7));
          return span(N - 1, (_, i) => {
            const c = i % 6,
              row = Math.floor(i / 6) - 1.35,
              u = from + c * mix(0.18, 0.44, on) + row * 0.12 * on * Math.sin(row * 3 + t) * (c / 5),
              w = i => wind * 0.34 * (0.15 + i / 6) * Math.sin(i * 1.05 - t * gust + row * 0.35),
              v = row * mix(0.27, 0.25, on) * (1 + 0.05 * c),
              p = (u, v) => off(base, n[0] * u + k[0] * v, n[1] * u + k[1] * v);
            return [
              ...p(u, v + w(c)),
              R * mix(0.34, 0.25, on),
              ...p(u + 0.3 * on, v + w(c + 0.7)),
              R * mix(0.32, 0.24, on),
              R * 0.1 * Math.cos(c * 1.05 - t * gust) * on,
            ];
          });
        },
      };
    },
    /** Its whole body is a word, as big as there is room for. about: what the word is about. */
    word(desk, to, goal, about = 'idle') {
      const {
          x,
          tricks: { said },
        } = desk,
        word = choose(about, said),
        { strokes, wide, tall, top, links } = written(word, N),
        [x0, y0, x1, y1] = desk.screen,
        size = Math.min(BIG, BROAD / wide, ((x1 - x0) / R - 1) / wide, (((y1 - y0) / R) * 0.5) / tall),
        half = [((wide * size) / 2 + 0.4) * R, ((tall * size) / 2 + 0.55) * R],
        c = [clamp(x[0], x0 + half[0], x1 - half[0]), clamp(x[1], y0 + (0.55 - top * size) * R, y1 - half[1])],
        life = desk.haste < 1 ? 2.7 : 3.6,
        thick = size ** 0.7 * R;
      if (far(c, x) > STRAY) return null;
      const drops = [...strokes]
          .sort((a, b) => Math.max(b[1], b[3]) - Math.max(a[1], a[3]))
          .slice(0, 6)
          .filter(() => Math.random() < 0.5)
          .map(([a, b, p, q]) => ({ from: b > q ? [a, b] : [p, q], long: any(0.16, 0.42), late: any(0.4, 1.1) })),
        heavy = strokes.map(() => any(0.88, 1.14)),
        sway = (u, v, t) => {
          const grow = size * (0.86 + 0.14 * ease(t / 0.5));
          return off(
            c,
            u * grow + 0.025 * Math.sin(t * 5 + v * 3),
            v * grow + 0.035 * Math.sin(t * 3.4 + u * 2.2) - 0.1 * hump(((((t * 1.1 - u / 5) % 1.6) + 1.6) % 1.6) - 0.5, 0.16),
          );
        },
        fat = (v, k) => thick * heavy[k] * (0.126 + (0.066 * v) / tall); // it runs down: every letter is heavier below
      return {
        life,
        said: word,
        firm: 6,
        clean: true,
        beats: [[0.34, 0.1]],
        shape: t => strokes.map(([a, b, p, q], k) => [...sway(a, b, t), fat(b, k), ...sway(p, q, t), fat(q, k), 0.04 * R]),
        cords: t => {
          const out = ease((t - 0.25) / 0.25) * (1 - ease((t - life + 0.4) / 0.35));
          return out < 0.06
            ? []
            : [
                ...links.map(({ from, to, w }) => {
                  const a = sway(...from, t),
                    b = between(a, sway(...to, t), out);
                  return { a, b, w, web: 0.05, bow: (b[0] > a[0] ? 1 : -1) * (0.3 + 0.06 * Math.sin(t * 2.6 + w * 90)), both: true };
                }),
                ...drops.map(({ from, long, late }) => {
                  const a = sway(...from, t);
                  return { a, b: off(a, 0.01, (thick / R) * 0.13 + long * out * ease((t - late) / 1.6)), w: 0.02, web: 0.075, both: true };
                }),
              ];
        },
      };
    },
    /** Pulls itself apart like taffy, twists and folds together, over and over. */
    knead(desk) {
      const c = [...desk.x],
        a0 = any(0, TAU),
        turn = any(1.1, 1.9) * sign(),
        life = any(4, 5.5),
        beat = any(1.25, 1.6),
        gap = t => 0.24 + 0.95 * Math.sin(Math.PI * ((t / beat) % 1)) ** 1.4 * ease(t / 0.5) * (1 - ease((t - life + 0.5) / 0.5));
      return {
        life,
        apart: [[0, 11, 11, 11, { strands: 8, most: [0.35, 1.5], jelly: 2 }]],
        shape: t => {
          const s = gap(t),
            a = a0 + turn * t,
            d = [Math.cos(a) * s, Math.sin(a) * s],
            how = { size: 1.02, a, long: 1 + 0.25 * s };
          return [...lump(off(c, -d[0], -d[1]), 11, t, { ...how, spin: t }), ...lump(off(c, d[0], d[1]), 11, t, { ...how, spin: -t })];
        },
      };
    },
    /** Shakes itself like a wet dog, and the slack in it flies about. */
    shake(desk) {
      const c = [...desk.x],
        whips = span(4, () => ({ a: any(0, TAU), long: any(1.0, 1.8), at: any(0.3, 0.75) })),
        life = 1.7;
      return {
        life,
        firm: 9,
        beats: [
          [0.4, 0.05],
          [0.75, 0.05],
        ],
        shape: t => {
          const on = ease((t - 0.15) / 0.2) * (1 - ease((t - 1.0) / 0.5)),
            q = Math.sin(t * 40) * on;
          return lump(c, N, t, { size: 1 + 0.06 * on, long: 1 + 0.16 * q, a: q * 0.7, spin: q * 0.6 });
        },
        cords: t =>
          whips.flatMap(d => {
            const p = clamp((t - d.at) / 0.6),
              s = Math.sin(Math.PI * p) ** 0.6 * d.long,
              a = d.a + 0.5 * Math.sin(t * 21 + d.long * 9);
            return s > 0.85
              ? [{ b: off(c, Math.cos(a) * s, Math.sin(a) * s), w: 0.06, web: 0.16, bow: 0.35 * Math.sin(t * 27 + d.a) }]
              : [];
          }),
      };
    },
    /** A long stretch after a nap, shivering at the end of it. */
    yawn(desk) {
      const c = [...desk.x],
        a = any(-0.5, 0.5) + (desk.perch.kind === 'hang' ? Math.PI / 2 : 0),
        life = 2.7,
        d = [Math.cos(a), Math.sin(a)],
        bow = any(0.25, 0.5) * sign();
      return {
        life,
        shape: t => {
          const on = ease(t / 1.1) * (1 - ease((t - 2.05) / 0.22)),
            s = mix(0.62, 1.95, on),
            q = 0.03 * Math.sin(t * 60) * hump(t - 1.6, 0.4);
          return rope(
            f => {
              const u = mix(-1, 1, f) * s,
                v = bow * on * (1 - (u / 1.95) ** 2) + q * Math.sin(f * 14) + 0.12 * Math.sin(f * 7 + t * 2);
              return off(c, d[0] * u - d[1] * v, d[1] * u + d[0] * v);
            },
            f => fat(s * 2) * (0.72 + 0.55 * Math.sin(Math.PI * f) + 0.16 * Math.sin(f * 9 - t * 3)),
            t,
          );
        },
      };
    },
    /** Does after you what you have just drawn with the pointer. */
    echo(desk) {
      if (desk.world.i > 6 || desk.trail.length < 12) return null;
      const trail = [...desk.trail];
      const s = [0];
      for (let k = 1; k < trail.length; k++) s.push(s[k - 1] + far(trail[k].p, trail[k - 1].p));
      const all = s.at(-1);
      if (all < 4) return null;
      const xs = trail.map(q => q.p[0]),
        ys = trail.map(q => q.p[1]),
        box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
        small = Math.min(1, (3.4 * R) / Math.max(box[2] - box[0], box[3] - box[1], 1)),
        [x0, y0, x1, y1] = desk.screen,
        half = [0, 1].map(k => ((box[k + 2] - box[k]) / 2) * small),
        c = [
          clamp(desk.x[0], x0 + half[0] + R * 0.5, x1 - half[0] - R * 0.5),
          clamp(desk.x[1], y0 + half[1] + R * 0.5, y1 - half[1] - R * 0.5),
        ],
        long = Math.min(all * small, 3.2);
      const at = f => {
          const g = clamp(f) * all;
          let k = s.findIndex(v => v >= g);
          k = Math.max(k, 1);
          const p = between(trail[k - 1].p, trail[k].p, clamp((g - s[k - 1]) / Math.max(s[k] - s[k - 1], 1e-4)));
          return [0, 1].map(j => c[j] + (p[j] - (box[j] + box[j + 2]) / 2) * small);
        },
        life = 2.9,
        part = long / (all * small);
      return {
        life,
        shape: t => {
          const head = mix(0.15, 1 + part * 0.5, ease(t / (life - 0.3))),
            l = part * ease(t / 0.5) * (1 - 0.6 * ease((t - life + 0.5) / 0.5));
          return rope(
            f => at(head - (1 - f) * l),
            f => fat(long) * (0.42 + 0.75 * Math.sin(Math.PI * Math.min(f * 0.8 + 0.12, 1)) + 0.1 * Math.sin(f * 12 - t * 7)),
            t,
          );
        },
      };
    },
    /** Comes at the pointer from two sides at once and claps together on it. */
    pincer(desk) {
      const { ptr } = desk;
      if (!ptr || desk.world.i < 1.2) return null;
      const d = far(ptr, desk.x);
      if (d < 1.4 || d > 5) return null;
      const from = [...desk.x],
        goal = [...ptr],
        a = Math.atan2(goal[1] - from[1], goal[0] - from[0]),
        d0 = [Math.cos(a), Math.sin(a)],
        life = 3;
      return {
        life,
        apart: [[0, 11, 11, 11]],
        beats: [
          [1.15, 0.25],
          [1.65, 0.18],
          [2.05, 0.3],
        ],
        shape: t => {
          const go = ease(t / 0.95),
            clap = Math.max(...[1.12, 1.62, 2.02].map(q => hump(t - q, 0.1))),
            gap =
              mix(0.25, 1.0, Math.sin(Math.PI * clamp(go * 0.72)) ** 0.8) *
              (t > 0.95 ? mix(1, 0.58, Math.max(clap, ease((t - 2) / 0.2))) : 1),
            c = between(from, goal, go);
          return [-1, 1].flatMap(k =>
            lump(off(c, -d0[1] * gap * k, d0[0] * gap * k), 11, t, {
              size: 1,
              a: a + k * 0.5 * (1 - go),
              long: 1 + 0.45 * Math.sin(Math.PI * go) + 0.22 * clap * -1 + 0.15 * ease((t - 0.9) / 0.2),
            }),
          );
        },
      };
    },
    /** Slips behind the window it sits on and comes out at another side of it. */
    under(desk) {
      const l = ledge(desk),
        w = l && desk.perch.kind === 'sit' && desk.windows.find(q => q.id === desk.perch.id);
      if (!w || !clearOf(desk, w)) return null;
      const [x0, y0, x1, y1] = desk.screen,
        ways = ['top', 'left', 'right', 'bottom']
          .filter(s => s !== desk.perch.side)
          .map(side => ({
            id: w.id,
            side,
            f: any(0.15, 0.85),
            ...(side === 'bottom' ? { kind: 'hang', rope: any(1.2, 1.6) } : { kind: 'sit', out: any(0.52, 0.64) }),
          }))
          .filter(q => {
            const e = desk.edgeOf(q),
              o = e && off(e.p, e.n[0] * 0.8, e.n[1] * 0.8);
            return o && o[0] > x0 + R * 0.3 && o[0] < x1 - R * 0.3 && o[1] > y0 + R * 0.4 && o[1] < y1 - R * 0.6;
          });
      if (!ways.length) return null;
      const then = pick(ways),
        e = desk.edgeOf(then),
        out = 0.8,
        A = l.put(0, out),
        B = off(e.p, e.n[0] * out, e.n[1] * out),
        x = [...desk.x],
        d = far(A, B),
        took = 0.55 + d / 5.5,
        life = 0.42 + took + 0.2;
      if (A[1] < y0 - R * 0.2) return null;
      return {
        life,
        id: w.id,
        then,
        veil: t => t > 0.34 && t < life - 0.05,
        shape: t => {
          if (t < 0.42)
            return lump(between(x, A, ease(t / 0.34)), N, t, { a: Math.atan2(l.n[1], l.n[0]), long: 1 + 0.15 * hump(t - 0.2, 0.12) });
          const p = clamp((t - 0.42) / took),
            s = mix(p, ease(p), 0.7),
            long = Math.min((1.9 * Math.sin(Math.PI * clamp(p * 1.02)) ** 0.6) / d, 0.9);
          return p < 0.06 || p > 0.95
            ? lump(between(A, B, s), N, t, { a: Math.atan2(B[1] - A[1], B[0] - A[0]), long: 1.05 })
            : rope(
                f => between(A, B, clamp(s + (f - 0.5) * long)),
                f => fat(long * d) * (0.7 + 0.4 * Math.sin(Math.PI * f)),
                t,
              );
        },
      };
    },
    /** Hides behind an edge and looks out over it, here and there along it. */
    peek(desk) {
      const l = ledge(desk),
        w = l && desk.perch.kind === 'sit' && desk.windows.find(q => q.id === desk.perch.id);
      if (!w || !clearOf(desk, w) || l.put(0, 1.2)[1] < desk.screen[1]) return null;
      const go = Math.min(any(1.5, 4), l.room),
        looks = [0.55, any(0.8, 1.1), any(0.25, 0.6)],
        beat = 1.15,
        life = 0.45 + beat * 3 + 0.35,
        x = [...desk.x],
        a = Math.atan2(l.n[0], -l.n[1]) * l.dir;
      return {
        life,
        id: w.id,
        then: l.perchAt(l.at + l.dir * go * R),
        veil: t => t > 0.34 && t < life - 0.08,
        shape: t => {
          if (t < 0.34) return lump(between(x, l.put(0, 1.2), ease(t / 0.34)), N, t, {});
          const u = clamp((t - 0.45) / beat, 0, 2.999),
            i = Math.floor(u),
            p = u - i,
            last = ease((t - life + 0.38) / 0.3),
            up = -0.75 + (looks[i] + 0.75) * Math.min(ease(p / 0.22), 1 - ease((p - 0.72) / 0.2)),
            rise = t < 0.45 ? mix(1.2, -0.75, ease((t - 0.34) / 0.22)) : mix(up, 1.2, last),
            s = go * clamp((i + ease((p - 0.8) / 0.2) * +(i < 2)) / 2);
          return lump(l.put(s + 0.05 * Math.sin(t * 3), rise), N, t, {
            a,
            long: 1.12 + 0.08 * Math.sin(t * 5),
            spin: 0.3 * Math.sin(t * 2),
          });
        },
      };
    },
    /** Crosses the top of the screen as a film with a lump running through it. */
    conveyor(desk) {
      const l = desk.perch.kind === 'hang' && desk.perch.id === undefined && ledge(desk);
      if (!l || l.room < 3) return null;
      const go = Math.min(any(3, 7), l.room),
        life = 0.8 + go / 1.9,
        x0 = desk.x[0],
        y = l.y + R * 0.13;
      return {
        life,
        then: l.perchAt(x0 + l.dir * go * R),
        shape: t => {
          const p = clamp(t / life),
            s = go * ease(p),
            on = Math.sin(Math.PI * p) ** 0.5,
            long = mix(0.6, 1.7, on);
          return rope(
            f => [x0 + l.dir * (s + mix(-1, 1, f) * long) * R, y + R * 0.32 * (1 - on)],
            f => mix(0.42, 0.15, on) + 0.24 * on * hump(f - (((t * 0.9) % 1.3) - 0.15), 0.13),
            t,
          );
        },
      };
    },
  };

  /* Ways of getting to another place. */
  const TRAVEL = {
    /** Swings across on one long cord. */
    swing(desk, to, B) {
      const A = [...desk.x],
        top = desk.screen[1],
        wide = Math.abs(B[0] - A[0]) / R;
      if (wide < 2.5 || wide > 11 || Math.min(A[1], B[1]) < top + R * 1.1) return null;
      const H = [mix(A[0], B[0], 0.5), top],
        arm = p => [Math.atan2(p[0] - H[0], p[1] - H[1]), Math.hypot(p[0] - H[0], p[1] - H[1])],
        [a0, l0] = arm(A),
        [a1, l1] = arm(B),
        last = 0.75 + 0.09 * wide,
        life = 0.38 + last + 0.12,
        low = Math.min(Math.max(l0, l1) * 1.12, desk.screen[3] - top - R);
      const at = t => {
        const p = (1 - Math.cos(Math.PI * clamp((t - 0.38) / last))) / 2,
          a = mix(a0, a1, p),
          l = mix(l0, l1, p) + (low - Math.max(l0, l1)) * Math.sin(Math.PI * p);
        return [H[0] + Math.sin(a) * l, H[1] + Math.cos(a) * l];
      };
      return {
        life,
        beats: [[0.38 + last, 0.2]],
        shape: t => {
          const p = at(t),
            q = at(t + 0.02),
            v = [q[0] - p[0], q[1] - p[1]],
            quick = Math.hypot(...v) / R / 0.02;
          return lump(p, N, t, { a: Math.atan2(v[1], v[0]), long: 1 + Math.min(quick / 34, 0.55) });
        },
        cords: t => {
          const p = at(t),
            g = soar(t / 0.3),
            cut = ease((t - 0.38 - last * 0.93) / 0.15);
          return [{ a: p, b: between(p, H, g * (1 - cut)), w: 0.085, web: 0.34, bow: cut * 0.2 }];
        },
      };
    },
    /** Stretches itself between two cords and lets go. */
    sling(desk, to, B) {
      const A = [...desk.x],
        d = far(A, B);
      if (d < 2.6) return null;
      const a = Math.atan2(B[1] - A[1], B[0] - A[0]),
        u = [Math.cos(a), Math.sin(a)],
        posts = [-1, 1].map(k => off(A, u[0] * 0.75 - u[1] * k * any(1.5, 1.9), u[1] * 0.75 + u[0] * k * any(1.5, 1.9))),
        back = off(A, -u[0] * 1.25, -u[1] * 1.25),
        fly = Math.max(d / 17, 0.22),
        go = 1.12,
        life = go + fly + 0.3;
      return {
        life,
        firm: 5,
        beats: [[go + fly, 0.5]],
        shape: t => {
          const draw = ease((t - 0.32) / 0.65),
            f = clamp((t - go) / fly),
            c = t < go ? between(A, back, draw) : between(back, B, f),
            hit = hump(t - go - fly - 0.05, 0.09);
          return lump(off(c, 0, t > go && f < 1 ? -0.5 * Math.sin(Math.PI * f) : 0), N, t, {
            a,
            long: t < go ? 1 + 0.38 * draw + 0.03 * draw * Math.sin(t * 70) : f < 1 ? 1.75 : 1 - 0.36 * hit,
          });
        },
        cords: t => {
          const draw = ease((t - 0.32) / 0.65),
            c = t < go ? between(A, back, draw) : between(back, B, clamp((t - go) / fly)),
            cut = clamp((t - go - 0.05) / 0.16);
          return cut >= 1
            ? []
            : posts.map((p, k) => ({ a: c, b: between(c, p, soar((t - k * 0.07) / 0.24) * (1 - cut)), w: 0.075, web: 0.4 }));
        },
      };
    },
    /** Goes over in lots, each with a jump of its own, and comes together there. */
    parcels(desk, to, B) {
      const A = [...desk.x],
        d = far(A, B);
      if (d < 2 || d > 10) return null;
      const lots = [6, 6, 5, 5],
        took = 0.42 + d * 0.045,
        gap = any(0.17, 0.26),
        jumps = lots.map(() => ({ up: any(0.9, 1.9), aside: any(-0.3, 0.3) })),
        life = 0.2 + gap * 3 + took + 0.15;
      return {
        life,
        apart: [
          [0, 6, 6, 6],
          [6, 6, 12, 5],
          [12, 5, 17, 5],
        ],
        beats: lots.map((_, i) => [0.15 + gap * i + took, 0.1]),
        shape: t => {
          const f = lots.map((_, i) => clamp((t - 0.15 - gap * i) / took)),
            gone = f.filter(v => v > 0).length,
            there = f.filter(v => v >= 1).length;
          return lots.flatMap((n, i) => {
            const g = f[i],
              s = i * GOLD * 1.7,
              home = i >= gone ? off(A, Math.cos(s) * 0.34, Math.sin(s) * 0.34) : A,
              land = off(B, Math.cos(s) * 0.34, Math.sin(s) * 0.34),
              p = off(between(home, land, g), jumps[i].aside * Math.sin(Math.PI * g), -jumps[i].up * Math.sin(Math.PI * g)),
              a = Math.atan2((B[1] - A[1]) / d / R - (Math.cos(Math.PI * g) * jumps[i].up * 1.5) / d, (B[0] - A[0]) / d / R);
            return lump(p, n, t, { size: g > 0 && g < 1 ? 1.02 : 1.2, a, long: 1 + 0.45 * Math.sin(Math.PI * g) });
          });
        },
      };
    },
    /** Runs over through the air in one stream, like water from a hose. */
    siphon(desk, to, B) {
      const A = [...desk.x],
        d = far(A, B);
      if (d < 1.8 || d > 8) return null;
      const top = [mix(A[0], B[0], 0.45), Math.max(Math.min(A[1], B[1]) - R * any(1.2, 2.4), desk.screen[1] - R * 0.6)],
        took = 0.55 + d * 0.06,
        gap = 0.055,
        life = 0.25 + gap * N + took;
      return {
        life,
        shape: t =>
          span(N - 1, (_, k) => {
            const at = s => ease(clamp((t - 0.15 - gap * k + s) / took)),
              p = at(-0.03),
              q = at(0.05),
              s = k * GOLD,
              seat = (f, c) => (f < 0.5 ? 1 - ease(f * 9) : ease((f - 0.89) * 9)) * c,
              u = seat(p, 0.42),
              v = seat(q, 0.42),
              c = Math.cos(s),
              h = Math.sin(s),
              ends = Math.min(k, N - 1 - k),
              r = R * mix(0.1 + 0.11 * ease(ends / 6), 0.33, Math.max(u, v) / 0.42);
            return [...off(bend(A, top, B, p), c * u, h * u), r, ...off(bend(A, top, B, q), c * v, h * v), r * 0.94, 0.05 * R];
          }),
      };
    },
    /** Strings a line across, and the whole weight of it runs along the line. */
    ropeway(desk, to, B) {
      const A = [...desk.x],
        d = far(A, B);
      if (d < 3 || d > 10) return null;
      const took = 0.7 + d * 0.16,
        life = 0.4 + took + 0.25,
        bow = t => (0.1 + 0.22 * Math.sin(Math.PI * clamp((t - 0.4) / took))) * d * 0.5,
        at = t => {
          const p = ease((t - 0.4) / took);
          return off(between(A, B, p), 0, bow(t) * 4 * p * (1 - p) + 0.04 * Math.sin(t * 19) * Math.sin(Math.PI * p));
        };
      return {
        life,
        beats: [
          [0.4, 0.12],
          [0.4 + took, 0.16],
        ],
        shape: t => {
          const p = at(t),
            q = at(t + 0.02),
            v = Math.hypot(q[0] - p[0], q[1] - p[1]) / R / 0.02;
          return lump(p, N, t, {
            a: Math.atan2(q[1] - p[1], q[0] - p[0] || 1e-6),
            long: 1 + Math.min(v / 20, 0.5),
            spin: Math.sign(B[0] - A[0]) * far(p, A) * 1.4,
          });
        },
        cords: t => {
          const c = at(t),
            shot = soar(t / 0.34),
            end = ease((t - 0.4 - took) / 0.2);
          return [
            { a: c, b: between(c, B, shot), w: 0.085, web: 0.3 },
            ...(t > 0.45 ? [{ a: c, b: between(c, A, 1 - end), w: 0.075, web: 0.26 }] : []),
          ].filter(q => far(q.a, q.b) > 0.3);
        },
      };
    },
    /** Swims there, winding, and every part of it goes where the one before it has gone. */
    swim(desk, to, B) {
      const A = [...desk.x],
        d = far(A, B);
      if (d < 2.6 || d > 11) return null;
      const u = [(B[0] - A[0]) / d / R, (B[1] - A[1]) / d / R],
        waves = Math.max(Math.round(d / any(1.9, 2.6)), 1),
        wide = any(0.42, 0.68) * sign(),
        life = 0.5 + d / any(3, 3.8),
        at = f => {
          const v = wide * Math.sin(f * TAU * waves) * Math.sin(Math.PI * clamp(f)) ** 0.5;
          return off(between(A, B, f), -u[1] * v, u[0] * v);
        };
      return {
        life,
        shape: t => {
          const p = clamp(t / life),
            long = mix(0.55, 2.7, Math.sin(Math.PI * p) ** 0.6) / d,
            s = p * (1 + long) - long / 2;
          return rope(
            f => at(clamp(s + (f - 0.5) * long)),
            f => fat(long * d) * (0.5 + 0.68 * Math.sin(Math.PI * Math.min(f * 0.75 + 0.16, 1))),
            t,
          );
        },
      };
    },
    /** Lets itself down like pitch: the drop goes first, the rest runs after it. */
    drip(desk, to, B) {
      const A = [...desk.x],
        d = far(A, B);
      if (B[1] - A[1] < R * 1.6 || Math.abs(B[0] - A[0]) > R * 2.2) return null;
      const reach = 0.55 + Math.sqrt(d) * 0.34,
        life = reach + 0.75;
      return {
        life,
        beats: [[reach, 0.14]],
        shape: t => {
          const head = clamp(t / reach) ** 2.1,
            tail = clamp((t - reach + 0.22) / 0.72) ** 1.7,
            long = Math.max((head - tail) * d, 0.05),
            at = f => off(between(A, B, mix(tail, head, f)), 0.1 * Math.sin(f * 5 + t * 3) * Math.min(long, 1), 0),
            thick = fat(long),
            run = clamp(t / reach);
          return long < 0.7
            ? lump(at(0.5), N, t, { a: Math.PI / 2, long: 1 + long * 0.4 })
            : rope(at, f => thick * mix(1.35 * (1 - f) + 0.35, 0.45 + 1.5 * f ** 2.5, run) * (1 + 0.12 * Math.sin(f * 13 - t * 8)), t);
        },
      };
    },
    /** Whirls a piece of itself on a cord, throws it, and hauls the rest after. */
    bolas(desk, to, B) {
      const A = [...desk.x],
        d = far(A, B);
      if (d < 2.4) return null;
      const way = sign(),
        turns = any(1.6, 2.4),
        spun = 1.15,
        a1 = Math.atan2(B[1] - A[1], B[0] - A[0]) - (way * Math.PI) / 2,
        thrown = spun + 0.1 + d / 24,
        haul = 0.28 + d * 0.05,
        life = thrown + haul + 0.15,
        stone = t => {
          if (t >= spun) return between(off(A, Math.cos(a1) * 1.35, Math.sin(a1) * 1.35), B, clamp((t - spun) / (thrown - spun)));
          const p = t / spun,
            a = a1 - way * TAU * turns * (1 - p ** 1.5),
            l = 1.35 * ease(p * 2.2);
          return off(A, Math.cos(a) * l, Math.sin(a) * l);
        },
        rest = t => between(A, B, clamp((t - thrown - 0.06) / haul) ** 1.8);
      return {
        life,
        firm: 9,
        apart: [[0, 17, 17, 5, { strands: 6, most: [0.12, 0.6], shreds: 6 }]],
        beats: [
          [thrown, 0.12],
          [thrown + haul, 0.35],
        ],
        shape: t => {
          const c = rest(t),
            s = stone(t),
            lean = Math.atan2(s[1] - c[1], s[0] - c[0]),
            pull = hump((t - thrown - haul * 0.7) / haul, 0.5);
          return [
            ...lump(off(c, Math.cos(lean) * -0.12, Math.sin(lean) * -0.12), 17, t, { size: 1.06, a: lean, long: 1 + 0.1 + 0.55 * pull }),
            ...lump(s, 5, t, { size: 1.0, a: lean + Math.PI / 2, long: 1.15 }),
          ];
        },
        cords: (t, real) => {
          const c = real(0, 17),
            s = real(17, 5);
          return far(c, s) > 0.55 ? [{ a: c, b: s, w: 0.085, web: 0.3, both: true }] : [];
        },
      };
    },
  };

  class Tricks {
    constructor(desk) {
      Object.assign(this, { desk, act: null, name: '', recent: [], said: [], speakAt: any(8, 20), born: 0, off: 0, seats: [], places: [] });
    }
    /** Does one of them, one it has not done for a while. to: the perch it is going to; without it the thing is done about where it sits. now: it goes over into it from whatever other number it is in. False when there is nothing that fits. */
    play({ to, name, about, now } = {}) {
      const { desk } = this,
        { body } = desk;
      if (body.flowing && !(now && body.flowing === this)) return false;
      const list = to ? TRAVEL : STAY,
        goal = to && desk.spot(to),
        names = name
          ? [name]
          : [
              ...(!to && desk.t > this.speakAt ? ['word'] : []),
              ...Object.keys(list)
                .filter(n => n !== 'word')
                .map(n => [
                  n,
                  any(0, 1) -
                    (RARE.includes(n) ? 0.45 : 0) +
                    this.recent.indexOf(n) * +this.recent.includes(n) * -0.1 -
                    2 * +this.recent.includes(n),
                ])
                .sort((a, b) => b[1] - a[1])
                .map(([n]) => n)
                .filter(n => !this.recent.includes(n)),
            ];
      if (to && !goal) return false;
      for (const n of names) {
        const act = list[n](desk, to, goal, about);
        if (!act || (act.apart && (desk.depth.hidden || to?.low)) || (act.veil && !desk.depth.roomy(act.id))) continue;
        this.recent = [...this.recent, n].slice(-MEMORY);
        if (act.said) {
          this.said = [...this.said, act.said].slice(-SAID);
          this.speakAt = desk.t + any(...SPEAK) * desk.haste;
        }
        this.start(n, { ...act, then: act.then ?? to });
        return true;
      }
      this.recent = this.recent.slice(2);
      return false;
    }
    start(name, act) {
      const { desk } = this,
        { body } = desk;
      Object.assign(this, { act, name, born: body.t, off: 0, beat: 0 });
      body.flowing = this;
      if (act.clean) {
        for (const q of body.strands.all) {
          q.home();
          q.back = 9;
        }
        body.glue.let();
      }
      this.places = act.shape(0);
      body.wounds = (act.apart ?? []).map(
        ([a, n, b, m, how]) => new window.LilitWound.Wound(body, [() => this.group(a, n), () => this.group(b, m)], { jolt: 0.2, ...how }),
      );
      const { lobes } = body,
        pairs = lobes
          .flatMap(l =>
            this.places.map((p, k) => [
              Math.hypot((p[0] + p[3]) / 2 - (l.x[0] + l.x[3]) / 2, (p[1] + p[4]) / 2 - (l.x[1] + l.x[4]) / 2),
              l.i,
              k,
            ]),
          )
          .sort((a, b) => a[0] - b[0]),
        taken = new Set();
      this.seats = [];
      for (const [, i, k] of pairs)
        if (this.seats[i] === undefined && !taken.has(k)) {
          this.seats[i] = k;
          taken.add(k);
        } // everyone goes to the nearest place
      this.box = act.id === undefined ? null : desk.windows.find(w => w.id === act.id)?.box;
      this.ends = lobes.map(() => any(0, 0.25));
    }
    /** The pointer it has taken the shape of: where its tip is, how tall it is, how far it leans. */
    get outline() {
      return this.act?.outline && !this.off ? this.act.outline(this.age) : undefined;
    }
    get age() {
      return this.desk.body.t - this.born;
    }
    /** True once the act is over, null when the window it was on has moved. */
    step() {
      const { act, desk } = this,
        t = this.age;
      if (this.box) {
        const now = desk.windows.find(w => w.id === act.id)?.box;
        if (!now || now.some((v, k) => Math.abs(v - this.box[k]) > R * 0.25)) return null;
      }
      while (act.beats?.[this.beat]?.[0] <= t) {
        desk.body.kick(act.beats[this.beat++][1]);
      }
      if (act.deed && t >= act.deed[0]) {
        const [, deed] = act.deed;
        this.act = { ...act, deed: null };
        deed();
      }
      this.places = act.shape(Math.min(t, act.life));
      return t >= act.life;
    }
    leave() {
      if (this.act && !this.off) this.off = this.desk.body.t;
    }
    lay(to, l) {
      const g = this.off ? 1 - ease((this.desk.body.t - this.off - this.ends[l.i]) / HOME) : ease(this.age / IN),
        p = this.places[this.seats[l.i]];
      l.grab = 1 + ((this.act.firm ?? FIRM) - 1) * g;
      if (g > 0) for (let k = 0; k < 7; k++) to[k] = mix(to[k], p[k] ?? 0, g);
    }
    /** The n lumps that have the places from k on. */
    group(k, n) {
      return this.desk.body.lobes.filter(l => this.seats[l.i] >= k && this.seats[l.i] < k + n);
    }
    /** Where they really are: the body lags behind the shape it is taking. */
    real(k, n) {
      const own = this.group(k, n);
      return [0, 1].map(j => own.reduce((sum, l) => sum + (l.x[j] + l.x[j + 3]) / 2, 0) / own.length);
    }
    draw() {
      const { body } = this.desk;
      if (this.off) {
        if (body.t > this.off + HOME + 0.25) {
          this.act = null;
          body.flowing = null;
          if (!body.pieces.length) body.wounds = [];
          for (const l of body.lobes) l.grab = 1;
        }
        return;
      }
      for (const { a, b, w, web = 0.28, bow = 0, both, line } of this.act.cords?.(this.age, (k, n) => this.real(k, n)) ?? []) {
        const from = both ? a : this.desk.flow.root({ p: b, aside: 0 });
        if (line) {
          const { at, long } = line(from);
          if (long > 0.05)
            body.chain(
              joints(long).map(s => [
                ...at(s / long),
                R * Math.max(web * Math.exp(-s / 0.26) + w * (1 - 0.62 * (s / long) ** 2), THIN),
                R * 0.05,
                -SKIN,
                body.whole,
              ]),
            );
          continue;
        }
        const L = far(from, b);
        if (L < 0.05) continue;
        const m = [(from[0] + b[0]) / 2 - (b[1] - from[1]) * bow, (from[1] + b[1]) / 2 + (b[0] - from[0]) * bow],
          thin = w / Math.sqrt(1 + 0.5 * Math.max(L - 1, 0));
        body.chain(
          joints(L).map(s => {
            const f = s / L;
            const hum = HUM * Math.sin(Math.PI * f) * Math.sin(s * 1.9 - body.t * 13) * R,
              [x, y] = bend(from, m, b, f);
            return [
              x - ((b[1] - from[1]) / L / R) * hum,
              y + ((b[0] - from[0]) / L / R) * hum,
              R *
                Math.max(
                  web * (Math.exp(-Math.max(s - 0.3, 0) / 0.24) + (both ? Math.exp(-(L - s) / 0.18) * 0.8 : 0)) +
                    thin * (both ? 1 : 1 - 0.6 * f ** 4) * (1 + 0.22 * Math.sin(s * 4 - body.t * 9)),
                  THIN,
                ),
              R * 0.04 * (1 - f),
              -SKIN,
              body.whole,
            ];
          }),
        );
        body.raw = 0;
      }
    }
  }
  return {
    Tricks,
    round,
    STAY,
    TRAVEL,
    tools: { N, GOLD, soar, far, between, off, lump, rope, fat, inside, ledge, onTop, cut: strokes => cut(strokes, N) },
  };
})();
