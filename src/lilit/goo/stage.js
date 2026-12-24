/* The picture on the screen: one clear canvas over all of it, painted only where the creature is. What there is on the screen comes in through `feed`. */
window.LilitStage = (() => {
  const { Desk, U } = window.LilitDesk,
    { TEMPO, clamp, mix } = window.LilitKit,
    COLORS = { deep: [0.12, 0.035, 0.33], ink: [0.435, 0.2, 0.93], gloss: [0.835, 0.75, 1] },
    STEP = 48,
    ROOM = 14,
    SLOW = 1 / 60,
    LATE = 0.2,
    EVEN = 0.2,
    SPREAD = 14,
    CORNER = 18,
    FALLS = 20,
    REST = 0.1,
    FINE = 2,
    SHADE = 48; // the painted part grows by steps, in points, and leaves some room round the body; the longest step of the motion, any longer one and it trembles, and the longest gap it makes up for; how much of a new frame's length counts at once, so that one late frame is not a jump; how far a window bulges round it, in points; how round the corners of a window are; how high it lies over the glass when it does nothing, how many times larger than the screen it may be painted, and how far its shadow falls from the top of a leap, in points

  class Stage {
    constructor(glass) {
      const gl = glass.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }),
        body = new window.LilitBeing.Being();
      Object.assign(this, {
        glass,
        gl,
        body,
        painter: new window.LilitInk.Painter(gl, window.LilitGoo),
        desk: new Desk(body),
        voice: [0, 3, 0, 0],
        size: [0, 0],
        t: 6,
        sharp: 6,
        hold: false,
        over: false,
        loop: this.loop.bind(this),
      });
    }
    feed(news) {
      this.desk.feed(news);
    }
    run() {
      requestAnimationFrame(now => {
        this.last = now;
        this.loop(now);
      });
    }
    /** What goes on beside it on each frame: the shell puts its own in here. */
    also() {}
    move(dt) {
      this.t += dt;
      const { desk, body, voice, t } = this;
      voice[0] *= Math.exp(-dt * 8);
      voice[3] += dt * (5 + 9 * voice[0]);
      const e = { ...desk.step(dt), flow: t, voice, still: false, view: [0, 0, 1, 1] };
      body.step(dt, e);
      return e;
    }
    /** So many seconds of its life, always in equal steps: at an uneven pace it shakes. */
    frame(gone) {
      const { desk, body, voice, gl, glass, painter } = this,
        steps = Math.max(Math.ceil(gone / SLOW - 0.15), 1);
      let e;
      for (let k = 0; k < steps; k++) e = this.move(gone / steps);
      this.also(gone);
      const { t } = this;
      const [w, h] = desk.world.s,
        k = Math.min(devicePixelRatio, this.sharp),
        fine = clamp(this.sharp / k, 1, FINE),
        [W, H] = [Math.round(w * k), Math.round(h * k)];
      if (glass.width !== W || glass.height !== H) {
        glass.width = W;
        glass.height = H;
        glass.style.width = w + 'px';
        glass.style.height = h + 'px';
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const { depth } = desk,
        { dive } = depth,
        rings = dive.waves,
        bends = dive.bends,
        room = ROOM + (depth.over.length ? SPREAD : 0) + SHADE * dive.lift,
        box = [
          ...[body, ...body.over].filter(q => q.count).map(q => q.box(0)),
          ...[...rings, ...bends.map(({ at: [x, y, r, h], box }) => ({ at: [x, y, r * 1.7], box }))].map(({ at: [x, y, r], box: b }) => [
            Math.max(x - r * 1.2, b[0]),
            Math.max(y - r * 1.2, b[1]),
            Math.min(x + r * 1.2, b[2]),
            Math.min(y + r * 1.2, b[3]),
          ]),
        ]
          .reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])])
          .map((v, i) => clamp(v / U + (i < 2 ? -room : room), 0, i % 2 ? h : w)),
        need = [box[2] - box[0], box[3] - box[1]];
      if (need[0] <= 0 || need[1] <= 0) return;
      const size = (this.size = this.size.map((s, i) =>
          Math.min(need[i] > s || need[i] < s - STEP * 3 ? Math.ceil(need[i] / STEP + 0.5) * STEP : s, desk.world.s[i]),
        )),
        [cw, ch] = size,
        x0 = Math.round(clamp(box[0], 0, w - cw)),
        y0 = Math.round(clamp(box[1], 0, h - ch)),
        view = [(x0 + cw / 2) * U, (y0 + ch / 2) * U, (cw / 2) * U, (ch / 2) * U];
      const ink = {
        view,
        W: Math.round(cw * k * fine),
        H: Math.round(ch * k * fine),
        ...(fine > 1 ? { at: [0, 0], target: this.sheet(Math.round(cw * k * fine), Math.round(ch * k * fine)) } : { at: [x0 * k, (h - y0 - ch) * k] }),
        R: 430,
        K: 11,
        colors: COLORS,
        t,
        flow: t,
        ...body.look(e),
        morph: desk.tricks.sleek,
        voice,
        rim: 0.85,
        windows: depth.over.flatMap(q => q.box),
        shares: depth.shares,
        rounds: depth.over.map(({ box: [a, b, c, d], round = CORNER }) => Math.min(round * U, (c - a) / 2, (d - b) / 2)),
        lift: REST + dive.lift,
        push: dive.push,
        rings,
        dents: bends,
        shape: desk.tricks.outline,
        amp: Math.max(body.loud * 0.7, e.glow),
      };
      painter.draw(body, ink);
      for (const lot of body.over)
        if (lot.count)
          painter.draw(lot, {
            ...ink,
            rings: [],
            dents: [],
            box: lot.box(40),
            rim: lot.rim,
            shape: lot.shape,
            drop: lot.drop,
            K: lot.K ?? ink.K,
            colors: lot.colors ?? COLORS,
          });
      if (fine > 1) {
        const at = [Math.round(x0 * k), Math.round((h - y0 - ch) * k)];
        gl.disable(gl.SCISSOR_TEST);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ink.target);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
        gl.blitFramebuffer(0, 0, ink.W, ink.H, ...at, at[0] + Math.round(cw * k), at[1] + Math.round(ch * k), gl.COLOR_BUFFER_BIT, gl.LINEAR);
      }
    }
    /** An empty sheet to paint on larger than life: brought down to the glass it loses the lone pixels along its torn edges. It only ever grows, like the painter's own. */
    sheet(w, h) {
      const { gl } = this,
        s = (this.big ??= { fbo: gl.createFramebuffer(), tex: gl.createTexture(), w: 0, h: 0 });
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbo);
      if (s.w < w || s.h < h) {
        Object.assign(s, { w: Math.max(s.w, w), h: Math.max(s.h, h) });
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, s.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, s.w, s.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.tex, 0);
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return s.fbo;
    }
    /** A mistake in one act must not leave it frozen on the screen: it drops what it was doing and crawls on. If it cannot even do that, there is nothing left to show. */
    stumble(e) {
      console.error('the goo stumbled in', this.desk.stage, this.desk.tricks.name, e);
      this.falls = (this.falls ?? 0) + 1;
      if (this.falls > FALLS) {
        this.over = true;
        this.glass.hidden = true;
      } else this.desk.recover();
    }
    loop(now) {
      if (this.over) return;
      requestAnimationFrame(this.loop);
      const { desk } = this;
      if (this.hold || !desk.world.w) {
        this.last = now;
        return;
      }
      const gone = now - this.last,
        began = performance.now();
      this.last = now;
      if (gone > 0)
        try {
          this.even = mix(this.even ?? SLOW, Math.min(gone / 1000, LATE), EVEN);
          this.frame(this.even * TEMPO);
          this.falls = 0;
        } catch (e) {
          this.stumble(e);
        }
      this.meter?.push([
        gone,
        performance.now() - began,
        this.size[0] * this.size[1],
        desk.stage + ' ' + (desk.tricks.act && desk.stage === 'trick' ? desk.tricks.name : ''),
      ]);
    }
  }
  return { Stage };
})();
