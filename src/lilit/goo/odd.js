/* What its flesh can do that yours cannot: it ties itself in a knot, falls in eight and is one again, stands on three legs as high as a house, runs through itself like sand. */
(() => {
  const { STAY, tools } = window.LilitTricks,
    { TAU, clamp, mix, any, pick, sign, ease, hump, span } = window.LilitKit,
    { N, GOLD, soar, far, between, off, lump, rope, ledge, onTop, clearOf, rise, gone, arc, within, around, drop } = tools,
    R = 430;
  const over = (list, t, w) => list.reduce((sum, s) => sum + hump(t - s, w), 0),
    blend = (a, b, g) => a.map((q, k) => q.map((v, i) => mix(v, b[k][i] ?? 0, g)));
  /** Matter along a line that ends where it began. at(f) gives a point and how high it lies there. */
  const loop = (at, w) =>
    span(N - 1, (_, k) => {
      const f = (k + 0.5) / N,
        p = at(f - 0.8 / N),
        q = at(f + 0.8 / N),
        r = w(f) * R;
      return [p[0], p[1], r, q[0], q[1], r * 0.97, ((p[2] + q[2]) / 2) * R];
    });
  const TREFOIL = f => {
    const s = f * TAU;
    return [(Math.sin(s) + 2 * Math.sin(2 * s)) / 3, (Math.cos(s) - 2 * Math.cos(2 * s)) / 3, -Math.sin(3 * s)];
  };

  Object.assign(STAY, {
    /** Ties itself in a knot, crawls round in it, pulls it tight and comes undone with a jerk. */
    knot(desk) {
      const c = off(desk.x, 0, onTop(desk) ? -0.7 : 0),
        size = 1.38;
      if (!within(desk.screen, around(c, 1.75, 1.7, 1.75, 1.6))) return null;
      const way = sign(),
        life = any(4.6, 6.2),
        tight = life - 0.75,
        tilt = any(-0.3, 0.3);
      return {
        life,
        clean: true,
        slow: 0.5,
        firm: 5,
        beats: [[tight + 0.32, 0.4]],
        shape: t => {
          const on = rise(t, 0, 0.85),
            pull = rise(t, tight, tight + 0.3),
            free = rise(t, tight + 0.3, tight + 0.48),
            s = size * mix(0.55, 1, on) * (1 - 0.24 * pull) * (1 + 0.035 * Math.sin(t * 3)),
            a = tilt + 0.1 * Math.sin(t * 1.3),
            co = Math.cos(a),
            si = Math.sin(a),
            run = way * 0.1 * t,
            shut = loop(
              f => {
                const [u, v, z] = TREFOIL(f + run);
                return [...off(c, (u * co - v * si) * s, (u * si + v * co) * s), z * 0.22];
              },
              f => 0.175 * (1 + 0.3 * Math.sin((f + run) * TAU * 3 + t * 5) * on) * (1 + 0.3 * pull),
            );
          return free > 0 ? blend(shut, lump(desk.x, N, t), free) : shut;
        },
      };
    },
    /** Two strands of it wound about each other turn on the spot, with threads from one to the other. */
    helix(desk) {
      const c = off(desk.x, 0, onTop(desk) ? -0.95 : 0),
        tall = 2.9,
        wide = 0.56;
      if (!within(desk.screen, around(c, 0.95, tall / 2 + 0.3, 0.95, tall / 2 + 0.1))) return null;
      const life = any(4, 5.4),
        turn = any(2.0, 2.8) * sign(),
        wind = (1.25 * TAU) / tall,
        n = N / 2,
        at = (m, y, t, on) => {
          const a = wind * y + turn * t + m * Math.PI;
          return [...off(c, Math.cos(a) * wide * on + 0.05 * Math.sin(t * 2 + y), y * mix(0.35, 1, on)), Math.sin(a) * on];
        },
        open = t => rise(t, 0, 0.8) * gone(t, life - 0.6, life);
      return {
        life,
        clean: true,
        slow: 0.4,
        firm: 5,
        shape: t => {
          const on = open(t);
          return [0, 1].flatMap(m =>
            span(n - 1, (_, k) => {
              const y = ((k + 0.5) / n - 0.5) * tall,
                p = at(m, y - (tall / n) * 0.42, t, on),
                q = at(m, y + (tall / n) * 0.42, t, on),
                r = R * mix(0.3, 0.15, on) * (1 + 0.22 * p[2]) * (1 - 0.25 * Math.abs((y / tall) * 2) ** 3);
              return [p[0], p[1], r, q[0], q[1], r * 0.97, 0.17 * R * p[2]];
            }),
          );
        },
        cords: t => {
          const on = open(t);
          return on < 0.7
            ? []
            : span(5, (_, i) => {
                const y = ((i + 0.5) / 6 - 0.5) * tall * 0.86,
                  a = at(0, y, t, on),
                  b = at(1, y, t, on);
                return { a, b, w: 0.04, web: 0.1, both: true, taut: true };
              }).filter(q => far(q.a, q.b) > 0.52);
        },
      };
    },
    /** Leaps up and falls flat into itself: a crown of it stands up round the place, and out of the middle comes one last drop. */
    crown(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || !within(desk.screen, around([desk.x[0], l.y], 1.9, 3.0, 1.9, 0))) return null;
      const x0 = clamp(desk.x[0], l.a + R * 0.8, l.b - R * 0.8),
        up = 1.45,
        falls = 0.86,
        m = 17,
        jet = falls + 0.42,
        life = 3.3,
        own = span(m - 1, () => ({ h: any(0.7, 1.18), r: any(0.1, 0.15) }));
      return {
        life,
        id: desk.perch.id,
        clean: true,
        firm: 8,
        then: l.perchAt(x0),
        beats: [
          [falls, 0.35],
          [jet + 1.05, 0.14],
        ],
        shape: t => {
          if (t < falls) {
            const v = clamp(t / falls),
              crouch = hump(t - 0.12, 0.1),
              y = 0.6 + up * arc(clamp((v - 0.2) / 0.8));
            return lump([x0, l.y - y * R], N, t, { a: Math.PI / 2, long: 1 - 0.24 * crouch + 0.28 * rise(t, falls - 0.22, falls) });
          }
          const u = t - falls,
            wide = 0.35 + 0.78 * soar(u / 0.5) * gone(t, falls + 0.95, falls + 1.6),
            high = 1.02 * Math.sin(Math.PI * clamp(u / 0.95)) ** 0.8,
            back = rise(t, falls + 1.0, falls + 1.6),
            j = clamp((t - jet) / 1.05),
            top = 2.15 * arc(j),
            rest = lump([x0, l.y - 0.58 * R], N, t);
          const ring = own.map((q, k) => {
            const a = (k * TAU) / m,
              cx = Math.cos(a),
              sz = Math.sin(a),
              base = [x0 + cx * wide * R, l.y - R * (0.16 - 0.1 * sz)],
              h = high * q.h;
            return [
              base[0],
              base[1],
              R * mix(0.27, 0.32, back),
              base[0] + cx * 0.34 * h * R,
              base[1] - h * R,
              R * (q.r - 0.04 * high) * mix(1, 1.6, back),
              0.07 * R * sz,
            ];
          });
          const core = span(N - m - 1, (_, k) => {
            const f = (k + 0.5) / (N - m),
              tip = k === N - m - 1,
              y = tip ? 0.22 + top : mix(0.16, 0.16 + top * 0.62 * gone(t, jet + 0.55, jet + 0.95), f),
              r = tip ? 0.2 : mix(0.36, 0.15, f * clamp(top));
            return drop(
              [x0 + ((k % 2) - 0.5) * 0.22 * (1 - clamp(top)) * R, l.y - y * R],
              r * R,
              Math.PI / 2,
              tip ? 1.12 + 0.3 * Math.abs(1 - 2 * j) * +(j > 0 && j < 1) : 1.2,
            );
          });
          return blend(
            blend(lump([x0, l.y - 0.6 * R], N, falls, { a: Math.PI / 2, long: 1.28 }), [...ring, ...core], ease(u / 0.16)),
            rest,
            rise(t, life - 0.65, life - 0.1),
          );
        },
        cords: t => {
          const j = clamp((t - jet) / 1.05),
            top = 2.15 * arc(j);
          return j > 0.06 && j < 0.52
            ? [{ a: [x0, l.y - 0.2 * R], b: [x0, l.y - (0.1 + top) * R], w: mix(0.13, 0.04, j * 2), web: 0.24, both: true, taut: true }]
            : [];
        },
      };
    },
    /** Falls in two, in four, in eight. The eight go round for a while as if they had never met, and then they are one again. */
    mitosis(desk) {
      const c = off(desk.x, 0, onTop(desk) ? -0.75 : 0);
      if (!within(desk.screen, around(c, 2.0, 1.6, 2.0, 1.5))) return null;
      const EIGHT = [3, 3, 3, 3, 3, 3, 2, 2],
        starts = EIGHT.map((_, i) => EIGHT.slice(0, i).reduce((a, b) => a + b, 0)),
        cuts = [0.45, 1.25, 2.0],
        meet = 4.5,
        life = 5.6,
        a0 = any(-0.3, 0.3),
        turn = any(0.5, 0.9) * sign(),
        took = 0.55;
      const g = (i, t) => rise(t, cuts[i], cuts[i] + took) * gone(t, meet + (2 - i) * 0.22, meet + (2 - i) * 0.22 + 0.3),
        way = (i, l) => {
          const s = i % 2 ? 1 : -1,
            a = a0 + [0, TAU / 4, TAU / 8][l];
          return [Math.cos(a) * s, Math.sin(a) * s];
        };
      const centre = (i, l, t) => {
        const p = [
            [i >> 2, 0.82],
            [i >> 1, 0.62],
            [i, 0.4],
          ]
            .slice(0, l)
            .reduce(
              ([x, y], [k, d], q) => {
                const [u, v] = way(k, q),
                  s = d * g(q, t);
                return [x + u * s, y + v * s];
              },
              [0, 0],
            ),
          a = turn * rise(t, cuts[2], cuts[2] + 1) * Math.max(t - cuts[2] - 0.3, 0),
          hop = l === 3 ? 0.1 * g(2, t) * Math.sin(t * 6 + i * 1.9) : 0;
        return off(c, p[0] * Math.cos(a) - p[1] * Math.sin(a), (p[0] * Math.sin(a) + p[1] * Math.cos(a)) * 0.9 + hop);
      };
      const groups = l => {
          const all = [];
          EIGHT.forEach((n, i) => {
            const k = i >> (3 - l);
            (all[k] ??= { i: k, from: starts[i], n: 0 }).n += n;
          });
          return all;
        },
        LEVELS = [0, 1, 2, 3].map(groups),
        layer = (l, t) => LEVELS[l].flatMap(({ i, n }) => lump(centre(i, l, t), n, t, { size: n < 5 ? 1.06 : 1.03, a: a0 + l, spin: i }));
      return {
        life,
        clean: true,
        firm: 7,
        beats: [...cuts.map((s, i) => [s + 0.3, 0.1 - 0.02 * i]), [meet + 0.55, 0.35]],
        shape: t =>
          [1, 2, 3].reduce(
            (low, l) => {
              const p = g(l - 1, t);
              return p > 0 ? blend(low, layer(l, t), p) : low;
            },
            layer(0, t),
          ),
        cords: t =>
          [2, 3]
            .flatMap(l => {
              const p = g(l - 1, t);
              return p < 0.35 || (p > 0.96 && t < meet)
                ? []
                : span(LEVELS[l].length / 2 - 1, (_, k) => ({
                    a: centre(k * 2, l, t),
                    b: centre(k * 2 + 1, l, t),
                    w: 0.1 * (1 - p) + 0.012,
                    web: 0.13,
                    both: true,
                  }));
            })
            .filter(q => far(q.a, q.b) > 0.3),
      };
    },
    /** Goes up on three thin legs and stalks along the edge like something from another war. */
    tripod(desk) {
      const l = onTop(desk) && ledge(desk),
        high = any(1.8, 2.3);
      if (!l || l.room < 1.6 || l.y - (high + 0.9) * R < desk.screen[1]) return null;
      const stride = 0.85,
        steps = Math.min(Math.floor(((l.room - 0.2) / stride) * 3), pick([6, 9])),
        took = 0.42,
        begin = 0.6,
        walk = steps * took,
        life = begin + walk + 1.0,
        x0 = desk.x[0],
        { dir } = l,
        seats = [-0.95, 0.05, 1.0];
      const foot = (i, t) => {
          const u = clamp((t - begin) / took, 0, steps),
            done = Math.floor((u + 2 - i) / 3),
            now = Math.floor(u) % 3 === i && u < steps ? u % 1 : 0;
          return { s: seats[i] + (done + ease(now)) * stride, lift: 0.42 * Math.sin(Math.PI * now) };
        },
        go = (steps / 3) * stride,
        stands = t => rise(t, 0, 0.55) * gone(t, life - 0.5, life - 0.05),
        body_ = t => {
          const on = stands(t),
            p = clamp((t - begin) / walk);
          return [
            x0 + dir * (go * p + 0.1 * Math.sin((TAU * p * steps) / 3) * on) * R,
            l.y - R * (mix(0.58, high, on) + 0.06 * Math.sin(t * 7) * on),
          ];
        };
      return {
        life,
        id: desk.perch.id,
        clean: true,
        firm: 6,
        then: l.perchAt(x0 + dir * go * R),
        beats: span(steps - 1, (_, i) => [begin + (i + 1) * took, 0.05]),
        shape: t => {
          const on = stands(t);
          return lump(body_(t), N, t, { size: 1 - 0.06 * on, a: 0.12 * Math.sin(t * 3.1) * on, long: 1 + 0.24 * on });
        },
        cords: t => {
          const on = stands(t);
          if (on < 0.25) return [];
          const b = body_(t);
          return seats.map((_, i) => {
            const { s, lift } = foot(i, t),
              end = [x0 + dir * s * R, l.y - (0.04 + lift) * R],
              hip = off(b, dir * (i - 1) * 0.38, 0.2);
            return { a: hip, b: end, w: 0.085, web: 0.24, both: true, bow: dir * (i - 1 || 0.3) * -0.3 };
          });
        },
      };
    },
    /** Lies down along the edge and runs off on a great many legs. */
    centipede(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || l.room < 3) return null;
      const go = Math.min(any(3, 8), l.room),
        long = 3.1,
        speed = 2.3,
        life = 0.9 + go / speed + 0.5,
        x0 = desk.x[0],
        { dir } = l,
        legs = 9,
        on = t => rise(t, 0.05, 0.6) * gone(t, life - 0.55, life - 0.05),
        s = t => go * clamp((t - 0.35) / (life - 0.9)),
        back = (f, t) => 0.66 + 0.09 * Math.sin(f * 9 - t * 12) + 0.2 * f ** 6,
        at = (f, t) => {
          const u = s(t) + (f - 0.5) * mix(0.7, long, on(t));
          return [x0 + dir * clamp(u, -0.8, go + 0.6) * R, l.y - R * mix(0.55, back(f, t), on(t))];
        };
      return {
        life,
        id: desk.perch.id,
        clean: true,
        firm: 6,
        then: l.perchAt(x0 + dir * go * R),
        shape: t =>
          rope(
            f => at(f, t),
            f => mix(0.5, 0.205 * (0.72 + 0.42 * Math.sin(Math.PI * Math.min(f + 0.22, 1)) + 0.1 * Math.sin(f * 40)), on(t)),
            t,
          ),
        cords: t => {
          const g = on(t);
          return g < 0.5
            ? []
            : span(legs - 1, (f, i) => {
                const u = t * 2.9 - i * 0.17,
                  p = ((u % 1) + 1) % 1,
                  plant = p < 0.55,
                  v = plant ? p / 0.55 : (p - 0.55) / 0.45,
                  step = plant ? mix(0.32, -0.32, v) : mix(-0.32, 0.32, ease(v)),
                  root = at(0.06 + 0.88 * f, t),
                  foot = [root[0] + dir * step * R, l.y - R * (0.03 + (plant ? 0 : 0.17 * Math.sin(Math.PI * v)))];
                return { a: off(root, 0, 0.12), b: foot, w: 0.06, web: 0.1, both: true, taut: true, bow: dir * -0.26 };
              });
        },
      };
    },
    /** Runs through a narrow neck from its upper half into the lower one, grain by grain, and turns over. That is how it waits. */
    hourglass(desk) {
      const c = off(desk.x, 0, onTop(desk) ? -0.95 : 0);
      if (!within(desk.screen, around(c, 1.4, 1.6, 1.4, 1.5))) return null;
      const turns = pick([2, 3]),
        runs = 2.3,
        flip = 0.55,
        begin = 0.6,
        cycle = runs + flip,
        life = begin + turns * cycle + 0.2,
        seat = j => {
          const g = Math.sqrt(clamp(j / (N - 1)));
          return [Math.sin(j * GOLD) * 0.4 * g, -(0.28 + 0.72 * g)];
        };
      const grain = (j, n) => {
        const left = j - n;
        if (left >= 0) return seat(left);
        const v = clamp(-left / 3.2),
          [u, y] = seat(N - 1 - j);
        return [-u * ease((v - 0.35) / 0.65), mix(-0.3, -y, v ** 1.7)];
      };
      const at = t => {
        const u = clamp((t - begin) / cycle, 0, turns - 0.001),
          i = Math.floor(u),
          s = (u - i) * cycle;
        return { odd: i % 2, a: Math.PI * ease((s - runs) / flip), n: (N + 3.2) * clamp(s / runs) };
      };
      return {
        life,
        clean: true,
        slow: 0.5,
        firm: 6,
        beats: span(turns - 1, (_, i) => [begin + i * cycle + runs + flip * 0.9, 0.12]),
        shape: t => {
          const on = rise(t, 0, 0.55) * gone(t, life - 0.5, life),
            { odd, a, n } = at(t),
            co = Math.cos(a),
            si = Math.sin(a);
          return blend(
            lump(desk.x, N, t),
            span(N - 1, (_, k) => {
              const j = odd ? N - 1 - k : k,
                [x, y] = grain(j, n),
                falls = hump(j - n + 1.6, 1.4);
              return drop(off(c, x * co - y * si, x * si + y * co), R * 0.31 * (1 - 0.42 * falls), Math.PI / 2 + a, 1 + 0.5 * falls);
            }),
            on,
          );
        },
        cords: t => {
          const on = rise(t, 0.3, 0.7) * gone(t, life - 0.5, life - 0.2),
            { a } = at(t),
            v = [-Math.sin(a) * 0.42, Math.cos(a) * 0.42];
          return on < 0.8 ? [] : [{ a: off(c, -v[0], -v[1]), b: off(c, ...v), w: 0.075, web: 0.16, both: true, taut: true }];
        },
      };
    },
    /** Four lumps stand on each other's heads. The lowest has had enough, crawls out and gets up on top. */
    totem(desk) {
      const l = onTop(desk) && ledge(desk),
        lots = [6, 6, 5, 5],
        step = 0.6;
      if (!l || l.y - (lots.length * step + 0.9) * R < desk.screen[1]) return null;
      const x0 = clamp(desk.x[0], l.a + R * 0.8, l.b - R * 0.8),
        begin = 0.7,
        beat = 0.85,
        moves = pick([4, 5, 7]),
        fall = begin + moves * beat + 0.2,
        life = fall + 0.9,
        side = sign(),
        lean = (h, t) => 0.11 * h * Math.sin(t * 2.6 + h * 0.5);
      const put = (i, t) => {
        const u = clamp((t - begin) / beat, 0, moves),
          whole = Math.floor(u),
          p = u - whole,
          slot = (((i - whole) % 4) + 4) % 4,
          up = ease(p),
          way = (whole % 2 ? 1 : -1) * side;
        if (slot === 0 && p > 0) {
          const g = ease(p);
          return {
            u: way * 1.02 * Math.sin(Math.PI * g) ** 0.8,
            h: mix(0, 3, g) + 0.35 * Math.sin(Math.PI * g),
            slim: Math.sin(Math.PI * p),
          };
        }
        return { u: 0, h: slot - (p > 0 ? up : 0), slim: 0 };
      };
      return {
        life,
        id: desk.perch.id,
        clean: true,
        firm: 8,
        then: l.perchAt(x0),
        beats: [...span(moves - 1, (_, i) => [begin + (i + 1) * beat, 0.1]), [fall + 0.32, 0.4]],
        shape: t => {
          const on = rise(t, 0, 0.55),
            down = clamp((t - fall) / 0.32) ** 2,
            back = rise(t, fall + 0.38, life - 0.05),
            tall = lots.flatMap((n, i) => {
              const q = put(i, t),
                press = q.slim ? 0 : hump(((((t - begin) / beat) % 1) + 1) % 1, 0.12) * +(t > begin);
              return lump(
                [
                  x0 + (q.u + lean(q.h, t)) * mix(1, 0, down) * R + (i - 1.5) * 0.42 * down * R,
                  l.y - R * (0.4 + q.h * step * on * (1 - down)),
                ],
                n,
                t,
                {
                  size: mix(1, 1.05, on),
                  a: q.slim ? Math.PI / 2 : 0,
                  long: mix(1, 1.2, on) + 0.1 * press + 0.2 * q.slim + 0.3 * down,
                  spin: i,
                },
              );
            });
          return blend(tall, lump([x0, l.y - 0.58 * R], N, t), back);
        },
      };
    },
    /** Goes after its own tail, faster and faster, gets hold of it, and then the room goes round. */
    tail(desk) {
      const c = off(desk.x, 0, onTop(desk) ? -0.55 : 0);
      if (!within(desk.screen, around(c, 1.6, 1.4, 1.6, 1.3))) return null;
      const way = sign(),
        got = any(2.6, 3.4),
        life = got + 1.9,
        turned = t => {
          const s = Math.min(t, got);
          return way * (2.2 * s + 1.55 * s * s) + way * Math.max(t - got, 0) * 1.2;
        };
      return {
        life,
        clean: true,
        slow: 0.4,
        firm: 6,
        beats: [[got, 0.35]],
        shape: t => {
          const on = rise(t, 0, 0.6),
            a = turned(t),
            cover = mix(0.72, 0.97, rise(t, got - 0.3, got)),
            lie = rise(t, got + 0.25, got + 0.7),
            dizzy = 0.24 * Math.sin((t - got) * 5) * lie * gone(t, life - 0.5, life),
            ring = rope(
              f => {
                const h = a - way * (1 - f) * cover * TAU,
                  r = mix(0.4, 1, on) * (1 + 0.07 * Math.sin(h * 3 + t * 4));
                return off(c, Math.cos(h) * 1.0 * r, Math.sin(h) * 0.8 * r);
              },
              f => mix(0.42, 0.235, on) * (0.42 + 0.78 * Math.sin(Math.PI * clamp(f * 0.62 + 0.1)) + 0.34 * hump(f - 0.95, 0.08)),
              t,
            );
          return lie > 0 ? blend(ring, lump(off(desk.x, dizzy, 0.05), N, t, { a: Math.PI / 2 + dizzy * 1.6, long: 1.06 }), lie) : ring;
        },
      };
    },
    /** Lies down flat and sleeps. A snore goes through it from end to end; then something makes it jump. */
    nap(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || desk.world.i < 6 || (l.b - l.a) / R < 1.4) return null;
      const x0 = clamp(desk.x[0], l.a + R * 0.7, l.b - R * 0.7),
        life = any(8, 13),
        wake = life - 1.1,
        breath = 2.6;
      return {
        life,
        id: desk.perch.id,
        slow: 0.9,
        clean: true,
        then: l.perchAt(x0),
        beats: [[wake, 0.55]],
        shape: t => {
          const flat = rise(t, 0.2, 1.8) * gone(t, wake, wake + 0.1),
            up = arc(clamp((t - wake) / 0.5)) * 0.65,
            p = (t % breath) / breath,
            air = Math.sin(Math.PI * clamp(p / 0.55)) ** 2 - 0.4 * Math.sin(Math.PI * clamp((p - 0.55) / 0.45)),
            snore = clamp((p - 0.5) / 0.5),
            q = lump([x0, l.y - R * (mix(0.6, 0.33 + 0.05 * air, flat) + up)], N, t * mix(1, 0.3, flat), {
              size: 1 + 0.035 * air * flat,
              a: 0,
              long: mix(1, 1.95, flat) + 0.3 * hump(t - wake - 0.55, 0.1),
            });
          return q.map(s => {
            const u = (s[0] - x0) / R,
              k = 1 + 0.36 * hump(u - mix(-1.6, 1.6, snore), 0.3) * flat * +(snore > 0);
            return s.map((v, i) => (i === 2 || i === 5 ? v * k : v));
          });
        },
      };
    },
    /** Dances: bounces, throws its hip, falls in two that hop in turn, spins. Never the same order twice. */
    dance(desk) {
      const c = [...desk.x];
      if (desk.perch.kind === 'hang' || !within(desk.screen, around(c, 1.6, 1.8, 1.6, 0.5))) return null;
      const beat = any(0.4, 0.48),
        order = ['bounce', 'hip', 'pair', 'spin', 'wave'].sort(() => any(-1, 1)).slice(0, 4),
        part = 4 * beat,
        life = order.length * part + 0.35,
        half = N / 2,
        steps = {
          bounce: (p, e) => {
            const u = Math.abs(Math.sin(Math.PI * p));
            return lump(off(c, 0, -0.62 * u * e), N, p, { a: Math.PI / 2, long: 1 + e * (0.26 * u - 0.26 * (1 - u) ** 3) });
          },
          hip: (p, e) => {
            const s = Math.sin(Math.PI * p) * e;
            return [
              ...lump(off(c, 0.52 * s, 0.22), half, p, { size: 1.08, a: -0.3 * s, long: 1.14 }),
              ...lump(off(c, -0.26 * s, -0.46 - 0.06 * Math.abs(s)), half, p, { size: 1.0, a: Math.PI / 2 + 0.5 * s, long: 1.14 }),
            ];
          },
          pair: (p, e) =>
            [-1, 1].flatMap((s, i) => {
              const u = Math.max(Math.sin(Math.PI * (p + i)), 0);
              return lump(off(c, s * mix(0.2, 0.66, e), 0.06 - 0.85 * u * e), half, p, {
                size: 1.02,
                a: Math.PI / 2,
                long: 1 + 0.24 * u * e,
              });
            }),
          spin: (p, e) =>
            lump(off(c, 0.34 * Math.sin((TAU * p) / 2) * e, -0.12 * e), N, p, { a: ((TAU * p) / 2) * e, long: 1 + 0.48 * e, spin: p }),
          wave: (p, e) =>
            rope(
              f => off(c, 0.34 * Math.sin(TAU * (p / 2 - f * 0.8)) * e * (0.3 + f), mix(0.4, -1.1, f) * mix(0.45, 1, e)),
              f => mix(0.52, 0.33, e) * (1 + 0.2 * hump(f - 0.15, 0.2)),
              p,
            ),
        };
      return {
        life,
        clean: true,
        firm: 8,
        beats: span(order.length * 4 - 1, (_, i) => [(i + 1) * beat, 0.045]),
        shape: t => {
          const u = clamp(t / part, 0, order.length - 0.001),
            i = Math.floor(u),
            f = u - i,
            e = ease(f / 0.14) * (1 - ease((f - 0.86) / 0.14)),
            rest = lump(c, N, t);
          return blend(rest, steps[order[i]](f * 4, e), clamp(e * 1.6));
        },
      };
    },
    /** Beats a rhythm on the window with two tendrils, and the glass answers. */
    drum(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || (l.b - l.a) / R < 2.4) return null;
      const w = desk.windows.find(q => q.id === desk.perch.id),
        x0 = clamp(desk.x[0], l.a + R * 0.8, l.b - R * 0.8),
        eighth = any(0.145, 0.175),
        PATTERNS = ['L..R..L.L.R.R.L.', 'L.RLR.L.RL.RLRLR', 'LL.R.L.RLL.R.RRR'],
        bar = pick(PATTERNS),
        begin = 0.55,
        hits = [bar, bar, pick(PATTERNS)]
          .join('')
          .split('')
          .flatMap((h, i) => (h === '.' ? [] : [[begin + i * eighth, h === 'R' ? 1 : -1]])),
        life = begin + 48 * eighth + 0.5,
        spot = s => [x0 + s * 1.02 * R, l.y + R * 0.1];
      const lift = (s, t) => {
        const own = hits.filter(q => q[1] === s),
          next = own.find(q => q[0] >= t)?.[0] ?? 99,
          was = own.findLast(q => q[0] < t)?.[0] ?? 0,
          v = clamp((t - was) / Math.max(next - was, 0.01));
        return next > 90 ? 0.55 * gone(t, was + 0.1, life - 0.1) : 0.85 * Math.min((next - was) * 2.4, 1) * Math.sin(Math.PI * v ** 1.35);
      };
      return {
        life,
        id: w.id,
        clean: true,
        firm: 9,
        then: l.perchAt(x0),
        beats: hits.map(q => [q[0], 0.035]),
        waves: hits.filter((_, i) => i % 2 === 0).map(q => [q[0], spot(q[1]), 0.2, w.id]),
        shape: t => {
          const on = rise(t, 0.1, 0.5) * gone(t, life - 0.4, life),
            hit = hits.reduce((s, q) => s + q[1] * hump(t - q[0], 0.06), 0),
            c = [x0 - 0.1 * hit * on * R, l.y - R * (0.66 + 0.05 * Math.abs(hit))];
          return [
            ...lump(c, 14, t, { size: 1.1, a: Math.PI / 2 + 0.2 * hit * on, long: 1 + 0.14 * on - 0.08 * Math.abs(hit) }),
            ...[-1, 1].flatMap(s => {
              const up = lift(s, t);
              return lump(between(off(c, s * 0.3, 0), off(spot(s), 0, -0.24 - up), on), 4, t, {
                size: 1.05,
                a: s * 0.5 * up,
                long: mix(1, 1.3 - 0.35 * clamp(up * 2), on),
              });
            }),
          ];
        },
        cords: (t, real) =>
          [14, 18]
            .map((k, i) => ({ a: real(0, 14), b: real(k, 4), w: 0.12, web: 0.2, both: true, bow: (i ? -1 : 1) * 0.3 }))
            .filter(q => far(q.a, q.b) > 0.75),
      };
    },
    /** Two halves of it pull at one rope. It snaps, and both sit down hard. */
    tug(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || (l.b - l.a) / R < 4.2) return null;
      const x0 = clamp(desk.x[0], l.a + R * 1.9, l.b - R * 1.9),
        snap = any(2.6, 3.6),
        life = snap + 1.7,
        wide = 1.45,
        heave = t => 0.3 * Math.sin(t * 2.1) + 0.13 * Math.sin(t * 5.3);
      return {
        life,
        id: desk.perch.id,
        clean: true,
        firm: 7,
        then: l.perchAt(x0),
        beats: [
          [snap, 0.4],
          [life - 0.55, 0.2],
        ],
        shape: t => {
          const open = rise(t, 0, 0.7),
            gap = mix(0.35, wide, open),
            flung = soar((t - snap) / 0.22) * gone(t, snap + 0.7, life - 0.5),
            back = rise(t, snap + 0.7, life - 0.5),
            pull = heave(t) * open * +(t < snap) + heave(snap) * +(t >= snap) * (1 - back);
          return [-1, 1].flatMap(s => {
            const strain = open * +(t < snap) * (0.5 + 0.5 * Math.sin(t * 2.1 + (s > 0 ? 0 : Math.PI)));
            return lump(
              [x0 + (s * mix(gap, 0.36, back) + pull + s * 0.55 * flung) * R, l.y - R * (0.46 + 0.03 * Math.sin(t * 37) * strain)],
              N / 2,
              t,
              {
                size: 1.06,
                a: Math.PI / 2 + s * (0.48 * strain + 0.55 * open * +(t < snap)) - s * 0.9 * flung,
                long: 1.22 - 0.12 * back + 0.16 * strain,
              },
            );
          });
        },
        cords: (t, real) => {
          const a = real(0, N / 2),
            b = real(N / 2, N / 2),
            d = far(a, b);
          if (t < snap)
            return d < 0.9
              ? []
              : [{ a, b, w: mix(0.17, 0.045, clamp(t / snap) ** 1.5), web: 0.26, both: true, bow: 0.03 * Math.sin(t * 40) }];
          const left = 1 - soar((t - snap) / 0.3);
          return left < 0.06
            ? []
            : [
                [a, b],
                [b, a],
              ].map(([p, q]) => ({
                a: p,
                b: off(between(p, q, 0.46 * left), 0, 0.35 * (1 - left)),
                w: 0.05,
                web: 0.24,
                both: true,
                bow: 0.5 * (1 - left),
              }));
        },
      };
    },
    /** Sits on the edge and fishes in your window. Something bites, and it is not clear who has caught whom. */
    fish(desk) {
      const l = onTop(desk) && ledge(desk),
        w = l && desk.windows.find(q => q.id === desk.perch.id);
      if (!w || !clearOf(desk, w)) return null;
      const deep = Math.min(any(1.7, 2.6), (Math.min(w.box[3], desk.screen[3]) - l.y) / R - 1.0),
        x0 = clamp(desk.x[0], l.a + R, l.b - R),
        side = l.b - x0 > x0 - l.a ? 1 : -1;
      if (deep < 1.2 || (l.b - l.a) / R < 3) return null;
      const m = 3,
        cast = 0.75,
        bite = cast + any(1.8, 3.2),
        nips = [bite - 0.75, bite - 0.38],
        fight = 1.25,
        free = bite + fight,
        lands = free + 0.55,
        life = lands + 0.55,
        still = [x0 + side * 1.15 * R, l.y + deep * R],
        rod = t => [
          x0 + side * (0.62 + 0.1 * Math.sin(t * 2)) * R,
          l.y - (0.98 - 0.45 * rise(t, bite, bite + 0.12) * gone(t, free, free + 0.1)) * R,
        ];
      const bait = t => {
        if (t < cast) return between(rod(t), still, ease((t - 0.3) / (cast - 0.3)) ** 1.3);
        const nip = over(nips, t, 0.06),
          pull = rise(t, bite, bite + 0.1) * gone(t, free - 0.06, free + 0.02),
          p = off(
            still,
            0.05 * Math.sin(t * 2.2) + pull * 0.55 * Math.sin((t - bite) * 7.5),
            0.05 * Math.sin(t * 3.1) + 0.2 * nip + 0.55 * pull,
          );
        if (t < free) return p;
        const v = clamp((t - free) / (lands - free)),
          top = [x0, l.y - 1.15 * R];
        return off(between(p, top, v), 0, -0.9 * arc(v));
      };
      return {
        life,
        id: w.id,
        clean: true,
        firm: 7,
        then: l.perchAt(x0),
        beats: [
          [bite, 0.22],
          [free, 0.2],
          [lands, 0.3],
        ],
        waves: [
          [cast, still, 0.5, w.id],
          [bite, off(still, 0, 0.3), 0.8, w.id],
          [bite + 0.5, off(still, 0.2, 0.4), 0.4, w.id],
          [free, still, 1.0, w.id],
        ],
        shape: t => {
          const pull = rise(t, bite, bite + 0.1) * gone(t, free, free + 0.06),
            sit = rise(t, 0.1, 0.5) * gone(t, life - 0.4, life),
            done = rise(t, lands, lands + 0.25),
            jerk = 0.05 * Math.sin(t * 34) * pull;
          return [
            ...lump([x0 + side * (0.34 * pull - 0.12 * sit + jerk) * R, l.y - R * (0.58 - 0.06 * pull)], N - m, t, {
              size: 1.04,
              a: Math.PI / 2 + side * (0.18 * sit - 0.75 * pull),
              long: 1.06 + 0.24 * pull,
            }),
            ...lump(between(bait(t), [x0, l.y - 0.7 * R], done), m, t, { size: 1.05, a: Math.PI / 2, long: 1.12 }),
          ];
        },
        cords: (t, real) => {
          if (t < 0.2 || t > lands - 0.1) return [];
          const p = rod(t),
            b = real(N - m, m),
            o = off(real(0, N - m), side * 0.15, -0.2);
          return [
            { a: o, b: p, w: 0.1, web: 0.22, both: true, bow: -side * 0.18 },
            { a: p, b, w: 0.028, web: 0.06, both: true, taut: t < bite, bow: 0.05 * Math.sin(t * 3) },
          ].filter(q => far(q.a, q.b) > 0.2);
        },
      };
    },
    /** Jumps off its edge on a cord, goes up and down on it and winds itself in again. */
    bungee(desk) {
      const l = onTop(desk) && ledge(desk);
      if (!l || l.y + 4.3 * R > desk.screen[3]) return null;
      const x0 = desk.x[0],
        side = x0 - l.a > l.b - x0 ? 1 : -1,
        rest = any(2.0, 2.5),
        leap = 0.55,
        wind = leap + any(3.0, 3.8),
        life = wind + 0.95,
        foot = [x0 + side * 0.1 * R, l.y - R * 0.1],
        y = t =>
          t < leap
            ? -0.6 - 0.85 * arc(clamp((t - 0.15) / (leap - 0.15))) * +(t > 0.15)
            : (() => {
                const u = t - leap,
                  drop_ = rest - (rest + 0.6) * Math.exp(-u * 0.62) * Math.cos(u * 4.3),
                  up = ease((t - wind) / 0.8);
                return mix(drop_, -0.6, up);
              })(),
        x = t => 0.16 * Math.sin((t - leap) * 1.9) * +(t > leap) * gone(t, wind, life);
      return {
        life,
        id: desk.perch.id,
        clean: true,
        firm: 8,
        beats: [
          [0.12, 0.08],
          [leap + 0.72, 0.18],
        ],
        shape: t => {
          const v = (y(t + 0.02) - y(t)) / 0.02;
          return lump([x0 + x(t) * R, l.y + y(t) * R], N, t, {
            a: Math.PI / 2,
            long: 1 + clamp(Math.abs(v) * 0.055, 0, 0.5) - 0.2 * hump(t - 0.1, 0.06),
          });
        },
        cords: (t, real) => {
          const p = real(0, N);
          return t < 0.3 || far(foot, p) < 0.75
            ? []
            : [{ a: foot, b: off(p, 0, -0.25), w: 0.062, web: 0.26, both: true, bow: 0.1 * Math.sin(t * 6) }];
        },
      };
    },
  });
})();
