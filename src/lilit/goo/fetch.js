/* It opens things for you, and they come out of it. It leaps to the middle and swells; something with corners pushes from inside, harder every time, and it braces itself on the glass.
   When the window is there the body tears open over it, is flung out to its frame, and runs along that until it is one again. */
window.LilitFetch = (() => {
  const { any, pick, sign, clamp, mix, ease, hump, span } = window.LilitKit,
    {
      round,
      tools: { N, lump, rope, off, far, between, soar, fat },
    } = window.LilitTricks,
    R = 430;
  const PUSH = [0.34, 0.6],
    HARD = [0.5, 0.22, 1.2],
    LEAST = 1.45,
    PATIENCE = 8,
    LATE = 7,
    SOON = 1.6,
    BRACES = 4; // when the first push comes and the time between two of them; how hard the first is, how much harder each next, and the hardest; seconds it labours at the least and at the most; seconds after which there is no show, and after which the thing is opened even if it is still busy; what it holds on by
  const STRAIN = 0.2,
    GAPE = 0.16,
    HANG = [0.22, 0.42],
    ALONG = 15,
    EDGE = 0.3,
    INNER = 0.44,
    READY = ['sit', 'crawl', 'stalk']; // seconds of the last push; of the tear, before the halves fly; how long it hangs on the frame; R a second along it; how far outside a window the frame is that it runs along, and how far from the edge of the screen at the least, in R; what it can be called away from at once
  const turn = (p, c, a) => {
    const x = p[0] - c[0],
      y = p[1] - c[1],
      k = Math.cos(a),
      s = Math.sin(a);
    return [c[0] + x * k - y * s, c[1] + x * s + y * k];
  };
  /** Pushes a lump out from inside into something with four corners. wide, high: half its sides; much: how far that has got. */
  const boxed = (seats, c, { wide, high, tilt, much }) =>
    seats.map(q => {
      const out = q.slice();
      for (const j of [0, 3]) {
        const [x, y] = turn([q[j], q[j + 1]], c, -tilt).map((v, k) => v - c[k]),
          d = Math.hypot(x, y) || 1,
          reach = 1 / Math.max(Math.abs(x) / d / wide, Math.abs(y) / d / high),
          k = mix(1, reach, much);
        [out[j], out[j + 1]] = turn([c[0] + x * k, c[1] + y * k], c, tilt);
        out[j + 2] = q[j + 2] * mix(1, 0.86, clamp(much * (reach - 0.9)));
      }
      return out;
    });
  const sides = ratio => {
    const k = Math.sqrt(clamp(ratio, 0.7, 1.9));
    return { wide: 1.08 * k, high: 1.08 / k };
  };

  /** The leap to the middle and the pushes. got: opens the thing. */
  const labour = (desk, C, ratio, got) => {
    const A = [...desk.x],
      d = far(A, C),
      there = d < 0.6 ? 0.05 : 0.3 + d / 24,
      bow = any(0.1, 0.22) * sign(),
      first = there + PUSH[0],
      all = span(Math.ceil(PATIENCE / PUSH[1]), (_, k) => ({
        at: first + k * PUSH[1],
        hard: Math.min(HARD[0] + k * HARD[1], HARD[2]),
        tilt: any(-0.32, 0.32),
      })),
      last = t => all.findLast(q => q.at <= t);
    const arms = span(BRACES - 1, k => {
        const a = (k / BRACES) * Math.PI * 2 + any(0.3, 1.1),
          l = any(1.75, 2.35);
        return { p: off(C, Math.cos(a) * l, Math.sin(a) * l * 0.8), late: any(0, 0.22), bow: any(-0.22, 0.22) };
      }),
      strain = t => {
        const q = last(t);
        if (!q) return 0;
        const f = (t - q.at) / PUSH[1];
        return q.hard * (f < 0.34 ? ease(f / 0.34) : 1 - ease((f - 0.34) / 0.56));
      };
    const at = f => {
      const p = between(A, C, f),
        k = Math.sin(Math.PI * clamp(f)) * bow;
      return [p[0] - (C[1] - A[1]) * k, p[1] + (C[0] - A[0]) * k - Math.sin(Math.PI * clamp(f)) * Math.min(d * 0.1, 0.7) * R];
    };
    return {
      life: there + PATIENCE,
      over: true,
      clean: true,
      firm: 7,
      slow: 0.12,
      ready: there + LEAST,
      deed: [there + 0.12, got],
      beats: [[there, 0.3], ...all.map(q => [q.at + 0.12, 0.1 + 0.16 * q.hard])],
      shape: t => {
        if (t < there) {
          const p = t / there,
            head = soar(p * 1.2),
            tail = clamp((p - 0.22) / 0.78) ** 1.8,
            long = Math.max((head - tail) * d, 0.05),
            mid = (head + tail) / 2;
          return long < 0.8
            ? lump(at(mid), N, t, { a: Math.atan2(C[1] - A[1], C[0] - A[0]), long: 1 + long * 0.4 })
            : rope(
                f => at(mix(tail, head, f)),
                f => fat(long) * (0.55 + 0.75 * f),
                t,
              );
        }
        const u = t - there,
          s = strain(t),
          q = last(t),
          shake = 0.035 * s * Math.sin(t * 47),
          c = off(C, shake, 0.03 * s * Math.cos(t * 39) + 0.22 * hump(u, 0.1));
        return boxed(lump(c, N, t, { size: 1 + 0.1 * ease(u / 1.2) + 0.16 * s }), c, { ...sides(ratio), tilt: q ? q.tilt : 0, much: s });
      },
      cords: t =>
        arms.flatMap(({ p, late, bow }) => {
          const g = ease((t - there - late) / 0.18);
          return g < 0.06
            ? []
            : [{ b: [mix(C[0], p[0], g), mix(C[1], p[1], g)], w: 0.07, web: 0.32, bow: bow * (1 - 0.8 * clamp(strain(t))) }];
        }),
    };
  };

  /** How it comes apart: the lumps, and the places on the frame they are flung to, as parts of the way round it from the middle of its top. */
  const TEARS = {
    halves: () => {
      const up = any(-0.05, 0.05);
      return {
        lots: [
          [11, 0.75 + up],
          [11, 0.25 + up],
        ],
        long: 1.5,
        strings: { strands: 7, most: [0.8, 7], shreds: 8 },
      };
    },
    corners: ([w, h]) => {
      const c = w / 4 / (w + h);
      return {
        lots: [
          [6, c],
          [5, 0.5 - c],
          [5, 0.5 + c],
          [6, 1 - c],
        ],
        long: 0.55,
        frame: true,
        strings: { strands: 3, most: [0.3, 2.4], shreds: 4 },
      };
    },
    splash: () => {
      const from = any(0, 1);
      return {
        lots: [4, 4, 4, 4, 3, 3].map((n, k) => [n, (from + (k + any(-0.22, 0.22)) / 6) % 1]),
        long: 0.35,
        strings: { strands: 2, most: [0.2, 1.4], shreds: 5 },
      };
    },
  };
  /** The tear itself. C: where it lies now; box: the window that has come; end: the place it gathers at. */
  const birth = (desk, C, box, end, how) => {
    const [x0, y0, x1, y1] = desk.screen,
      pad = EDGE * R,
      rim = INNER * R,
      F = [
        Math.max(box[0] - pad, x0 + rim),
        Math.max(box[1] - pad, y0 + rim),
        Math.min(box[2] + pad, x1 - rim),
        Math.min(box[3] + pad, y1 - rim),
      ],
      line = round(F, 0),
      size = [F[2] - F[0], F[3] - F[1]],
      top = line.where([(F[0] + F[2]) / 2, F[1]]),
      goal = line.where(end),
      { lots, long, frame, strings } = TEARS[how](size),
      split = STRAIN + GAPE;
    let k = 0;
    const parts = lots.map(([n, s], i) => {
      const at0 = top + s * line.all,
        gap = ((((goal - at0) % line.all) + line.all * 1.5) % line.all) - line.all / 2,
        P = line.at(at0),
        d = far(C, P),
        a = Math.atan2(P[1] - C[1], P[0] - C[0]),
        land = split + 0.14 + d / 34,
        leave = land + any(...HANG) + (frame ? 0.15 : 0),
        run = 0.25 + Math.abs(gap) / R / ALONG,
        q = { n, k, at0, gap, P, a, land, leave, run, d, late: i * 0.02, seed: any(0, 9) };
      k += n;
      return q;
    });
    const life = Math.max(...parts.map(q => q.leave + q.run)) + 0.22,
      ratio = size[0] / size[1];
    return {
      life,
      over: true,
      clean: true,
      firm: 9,
      slow: 0.02,
      apart: parts.flatMap((q, i) =>
        parts.length === 2 && i ? [] : [[q.k, q.n, parts[(i + 1) % parts.length].k, parts[(i + 1) % parts.length].n, strings]],
      ),
      beats: [[0.04, 0.25], [STRAIN, 0.55], ...parts.map(q => [q.land, 0.16]), [life - 0.25, 0.3]].sort((a, b) => a[0] - b[0]),
      shape: t =>
        parts.flatMap(q => {
          const give = ease((t - STRAIN) / GAPE),
            near = mix(parts.length === 2 ? 0.4 : 0.3, 0.86, give);
          if (t < split) {
            const c = off(C, Math.cos(q.a) * near, Math.sin(q.a) * near);
            return boxed(lump(c, q.n, t, { size: mix(parts.length === 2 ? 1.12 : 1.45, 1.08, give) }), C, {
              ...sides(ratio),
              tilt: 0,
              much: 0.55 * ease(t / STRAIN),
            });
          }
          const u = soar((t - split) / (q.land - split)),
            S = off(C, Math.cos(q.a) * near, Math.sin(q.a) * near),
            g = ease((t - q.leave) / q.run),
            s = q.at0 + q.gap * g,
            home = ease((t - q.leave - q.run + 0.06) / 0.26);
          if (u < 1) return lump(between(S, q.P, u), q.n, t, { a: q.a, long: 1 + 0.9 * Math.sin(Math.PI * u), size: 1.05 }); // flung
          const wet = ease((t - q.land) / 0.12) * (1 - ease((g - 0.72) / 0.28)),
            l = Math.max(long * wet * (1 + 0.8 * Math.sin(Math.PI * g)), 0.02),
            c = line.at(s);
          if (home > 0 || l < 0.3) {
            const own = lump(c, q.n, t, { size: 1 + 0.12 * hump(t - q.land, 0.1) });
            if (!home) return own;
            const one = lump(end, N, t);
            return own.map((v, i) => v.map((x, j) => mix(x, one[q.k + i][j], home)));
          } // they run together into one
          const run = f => {
              const v = s + (f - 0.5) * 2 * l * R,
                p = line.at(v),
                w = 0.05 * Math.sin(f * 9 + t * 8 + q.seed);
              return off(p, w, w);
            },
            thick = Math.max((0.88 * q.n) / N / l, 0.13);
          return rope(run, f => thick * (0.72 + 0.5 * Math.sin(Math.PI * f) + 0.12 * Math.sin(f * 14 - t * 6)), t, q.n); // it lies along the frame and crawls round it
        }),
      cords: (t, real) => {
        if (!frame || t < split) return [];
        const hold = 1 - ease((t - Math.min(...parts.map(q => q.leave))) / 0.12);
        return hold < 0.1
          ? []
          : parts.map((q, i) => {
              const r = parts[(i + 1) % parts.length];
              return { a: real(q.k, q.n), b: real(r.k, r.n), w: 0.1 * hold, web: 0.3, both: true, bow: 0.06 * Math.sin(t * 5 + i) };
            });
      },
    };
  };

  class Errand {
    /** got: called once, when it is time to open the thing. where: the window that is going to come, in points, if it is known already. */
    constructor(desk, got, where) {
      Object.assign(this, {
        desk,
        got: () => {
          this.got = () => {};
          got();
        },
        till: desk.t + LATE,
        where,
      });
    }
    /** The window is there. */
    born(id, box) {
      Object.assign(this, { id, box });
    }
    /** Where it gathers afterwards: on the edge of the window if there is room, or else just inside of it. */
    end([a, b, c, d]) {
      const { desk, id } = this,
        [x0, y0, x1] = desk.screen,
        f = any(0.22, 0.78),
        out = any(0.52, 0.66),
        sit =
          b - y0 > R * 1.15
            ? { kind: 'sit', id, side: 'top', f, out }
            : a - x0 > R * 1.2
              ? { kind: 'sit', id, side: 'left', f, out }
              : x1 - c > R * 1.2
                ? { kind: 'sit', id, side: 'right', f, out }
                : null,
        p = sit && desk.spot(sit);
      return p ? { then: sit, p } : { p: [mix(a, c, f), Math.max(b, y0) + R * 0.9] };
    }
    /** Every moment; false once it is done with. */
    mind() {
      const { desk } = this,
        { body, tricks } = desk,
        going = desk.stage === 'trick' && tricks.name === 'labour' && !tricks.off;
      if (this.set) {
        if (!going) {
          this.got();
          return false;
        }
        if (!this.box || tricks.age < tricks.act.ready) return true;
        const C = [...desk.x],
          { then, p } = this.end(this.box),
          how = desk.fond?.birth ?? pick(Object.keys(TEARS));
        tricks.start('birth', { ...birth(desk, C, this.box, p, how), then });
        return false;
      }
      if (desk.t > this.till) {
        this.got();
        return false;
      }
      if (desk.t > this.till - LATE + SOON) this.got();
      if (body.pieces.length) {
        if (!this.called) {
          this.called = true;
          body.end(body.t);
        }
        return true;
      }
      if (!READY.includes(desk.stage) || desk.grabbed || (desk.stage === 'sit' && body.flowing)) return true;
      const [x0, y0, x1, y1] = desk.screen,
        [a, b, c, d] = this.where ?? [mix(x0, x1, 0.2), mix(y0, y1, 0.1), mix(x0, x1, 0.8), mix(y0, y1, 0.82)],
        C = [clamp((a + c) / 2, x0 + R * 2, x1 - R * 2), clamp((b + d) / 2, y0 + R * 1.8, y1 - R * 1.8)];
      this.set = true;
      desk.hands.drop();
      body.s.lean.to = 0;
      body.doing = body.whim = null;
      desk.way = [];
      desk.flow.stop();
      tricks.start('labour', labour(desk, C, (c - a) / (d - b), this.got));
      desk.turn('trick');
      return true;
    }
  }
  return { Errand };
})();
