/* A small hole inside its outline looks like an eye. So where skin closes round a gap, a fold from the thick side slides over it, before it has quite closed. Among torn flesh a hole is a hole. */
window.LilitSeal = (() => {
  const { TAU, clamp, mix, ease } = window.LilitKit,
    { SIZE } = window.LilitGoo;
  const EVERY = 3,
    CELL = 0.03,
    SKIN = 0.012,
    LIP = 0.04,
    SMALL = 0.13,
    ROOM = 60000; // it looks about once in so many steps; how fine the grid is, how far the skin stands off the cones, half as wide as this a mouth counts as closed, the largest hole that is one, in R; the most cells it looks through
  const SLIDE = 0.12,
    LATE = 0.22,
    NEAR = 0.16,
    WAYS = 12; // seconds the fold takes to come and to go; how long it stays after the hole was last seen; how far a hole may have moved between two looks, in R; directions it can come from
  const [FREE, CLOSE, MATTER, MEAT] = [0, 1, 2, 0.05]; // what a cell of the grid can be; from here on a cone is bare flesh

  class Seal {
    constructor(body) {
      Object.assign(this, {
        body,
        folds: [],
        wait: 0,
        cells: new Uint8Array(ROOM),
        out: new Uint8Array(ROOM),
        sore: new Uint8Array(ROOM),
        line: new Int32Array(ROOM),
      });
    }
    /** A letter is meant to have its hole. */
    get calm() {
      return !this.body.flowing?.act;
    }
    step(dt) {
      const { body } = this,
        { R } = body.e;
      if (--this.wait <= 0) {
        this.wait = EVERY;
        if (this.calm) this.look();
      }
      for (const q of this.folds) {
        q.g = clamp(q.g + (this.calm && body.t < q.seen + LATE ? dt : -dt) / SLIDE);
        for (const k of ['x', 'y', 'ax', 'ay', 'r']) q[k] += (q.to[k] - q[k]) * clamp(dt * 16);
      }
      this.folds = this.folds.filter(q => q.g > 0);
      for (const q of this.folds) {
        const g = ease(q.g),
          far = (1 - g) * (q.r * 2.1 + R * 0.04),
          [x, y] = [q.x + q.way[0] * far, q.y + q.way[1] * far],
          r = q.r * mix(0.7, 1, g);
        body.frame = body.frameOf(q.l);
        body.free = q.l.code ?? 1;
        body.add(x - q.ax, y - q.ay, r, x + q.ax, y + q.ay, r);
      }
      body.frame = body.whole;
      body.free = body.cover ?? 1;
    }
    /** Lays a grid over the body, lets the outside run in as far as it can get, and what stays dry is a hole. */
    look() {
      const { body, cells, out, sore, line } = this,
        { R } = body.e,
        G = CELL * R,
        lip = LIP * R,
        [x0, y0, x1, y1] = body.box(lip + G * 2),
        w = Math.ceil((x1 - x0) / G) + 1,
        h = Math.ceil((y1 - y0) / G) + 1,
        n = w * h;
      if (n > ROOM) return;
      cells.fill(FREE, 0, n);
      out.fill(0, 0, n);
      sore.fill(0, 0, n);
      this.fill(x0, y0, w, h, G, lip);
      let end = 0;
      const wet = (e, most) => {
          if (e >= 0 && e < n && !out[e] && cells[e] <= most) {
            out[e] = 1;
            line[end++] = e;
          }
        },
        run = (most, waves) => {
          for (let a = 0, wave = 0; a < end && wave < waves; wave++)
            for (const stop = end; a < stop; a++) {
              const q = line[a];
              wet(q - 1, most);
              wet(q + 1, most);
              wet(q - w, most);
              wet(q + w, most);
            }
        };
      wet(0, FREE);
      run(FREE, n);
      run(CLOSE, Math.ceil(lip / G) + 1); // everywhere the outside gets by a wide enough way, and then as far in as a narrow one is short
      for (let q = 0; q < n; q++)
        if (!out[q] && cells[q] === FREE) {
          const all = [q];
          out[q] = 1;
          for (let a = 0; a < all.length; a++)
            for (const e of [all[a] - 1, all[a] + 1, all[a] - w, all[a] + w])
              if (!out[e] && cells[e] < MATTER) {
                out[e] = 1;
                all.push(e);
              }
          if (all.length * CELL * CELL < SMALL && !all.some(c => sore[c]))
            this.found(
              all.map(c => [x0 + (c % w) * G, y0 + Math.floor(c / w) * G]),
              G,
              p => cells[clamp(Math.round((p[1] - y0) / G), 0, h - 1) * w + clamp(Math.round((p[0] - x0) / G), 0, w - 1)] === MATTER,
            );
        }
    }
    fill(x0, y0, w, h, G, lip) {
      const {
          cells,
          sore,
          body: {
            cones,
            count,
            e: { R },
          },
        } = this,
        skin = SKIN * R;
      for (let k = 0; k < count; k++) {
        const o = k * SIZE,
          raw = cones[o + 10],
          bare = Math.max(Math.floor(raw / 8) / 200 - 1, (raw % 8) - 2) > MEAT,
          ax = cones[o],
          ay = cones[o + 1],
          ar = cones[o + 2],
          dx = cones[o + 4] - ax,
          dy = cones[o + 5] - ay,
          dr = cones[o + 6] - ar,
          L = dx * dx + dy * dy || 1,
          m = Math.max(ar, ar + dr) + lip,
          i0 = Math.max(Math.floor((ax + Math.min(dx, 0) - m - x0) / G), 0),
          i1 = Math.min(Math.ceil((ax + Math.max(dx, 0) + m - x0) / G), w - 1),
          j1 = Math.min(Math.ceil((ay + Math.max(dy, 0) + m - y0) / G), h - 1);
        for (let j = Math.max(Math.floor((ay + Math.min(dy, 0) - m - y0) / G), 0); j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const q = j * w + i;
            if (cells[q] === MATTER && !bare) continue;
            const x = x0 + i * G - ax,
              y = y0 + j * G - ay,
              u = clamp((x * dx + y * dy) / L),
              ex = x - dx * u,
              ey = y - dy * u,
              d = Math.sqrt(ex * ex + ey * ey) - ar - dr * u;
            if (d > lip) continue;
            if (bare) sore[q] = 1;
            cells[q] = d <= skin ? MATTER : Math.max(cells[q], CLOSE);
          }
      }
    }
    /** The fold is as long and as wide as the hole and lies the way it lies. The hole the pointer has made is the pointer's own. */
    found(all, G, solid) {
      const { body } = this,
        { R } = body.e,
        n = all.length,
        x = all.reduce((a, p) => a + p[0], 0) / n,
        y = all.reduce((a, p) => a + p[1], 0) / n;
      let xx = 0,
        yy = 0,
        xy = 0;
      for (const p of all) {
        xx += (p[0] - x) ** 2 / n;
        yy += (p[1] - y) ** 2 / n;
        xy += ((p[0] - x) * (p[1] - y)) / n;
      }
      const turn = Math.atan2(2 * xy, xx - yy) / 2,
        mid = (xx + yy) / 2,
        off = Math.hypot((xx - yy) / 2, xy),
        long = 2 * Math.sqrt(mid + off),
        wide = 2 * Math.sqrt(Math.max(mid - off, 0)),
        r = wide * 1.1 + G * 0.7,
        half = Math.max(long - wide, 0),
        { ptr } = body.e;
      if (ptr && Math.hypot(ptr[0] - x, ptr[1] - y) < long + NEAR * R) return;
      const to = { x, y, ax: Math.cos(turn) * half, ay: Math.sin(turn) * half, r };
      const gap = q => Math.hypot(q.to.x - x, q.to.y - y),
        old = this.folds.filter(q => q.seen < body.t && gap(q) < Math.min(q.to.r, r) + NEAR * R).sort((a, b) => gap(a) - gap(b))[0];
      if (old) {
        if (to.ax * old.ax + to.ay * old.ay < 0) {
          to.ax *= -1;
          to.ay *= -1;
        }
        old.to = to;
        old.seen = body.t;
        return;
      }
      const deep = a => {
          let sum = 0;
          for (let d = r; d < r * 3.4 + R * 0.1; d += G) sum += +solid([x + Math.cos(a) * d, y + Math.sin(a) * d]);
          return sum;
        },
        ways = Array.from({ length: WAYS }, (_, k) => (k * TAU) / WAYS),
        best = ways.reduce((a, b) => (deep(b) > deep(a) ? b : a));
      this.folds.push({ ...to, to, g: 0, seen: body.t, way: [Math.cos(best), Math.sin(best)], l: body.lobeAt([x, y]) });
    }
  }
  return { Seal };
})();
