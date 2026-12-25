/* Its life in the app: the cards are its windows, your finger is its pointer, the phone is the world it hangs in. */
import { ANYWHERE, DEEDS, deedOf } from './deeds.js';
import { Show } from './show.js';
import { carry } from './carry.js';
import { cross } from './cross.js';
import { tug } from './tug.js';
import { covered, filled, linesOf } from './page.js';

const { Stage } = window.LilitStage,
  { U, R } = window.LilitDesk,
  { sound } = window.LilitTongue;
const { TALL, TEMPO, any, clamp } = window.LilitKit,
  { Door } = window.LilitDoor;

// What it can sit on, by layer from the front. An open sheet takes the place of everything under it.
const SHELVES = [
  ['.told,.tabs,.rec', '.slab', '.card.top,.seg,.search,.cluster,.track,.idea,.day,.mix,.playrow,.empty,.hot,.corners .row'],
  ['.slab', '.box2', '.sheet'],
];
const CONTROLS = 'button,a,input,textarea,select,label,[role=slider],.slide';
const LEAST = [56, 26]; // points; a smaller thing is no place to sit on
const PALM = 1.5; // the part of it you can take hold of, in its own size
const LESS = 0.72,
  TAP = 350, // milliseconds; a longer press is a hold
  CARD = 64; // over a card that part is smaller, and a button with a side under so many points it leaves alone: a tap there is meant for the button
const small = button => !!button && Math.min(button.offsetWidth, button.offsetHeight) < CARD;
const DEAR = 3.2, // what it costs to lie on words and buttons with all of it
  BODY = 0.85, // how much of it hides what is under it, in its own size
  READ = 0.3, // seconds for which it remembers where the words are
  FREE = 0.12,
  CROWDED = 0.45, // with no more than this part of it on words a place is a good one, and with more than that it is in the way
  TUCKED = 0.3, // how far from the side of the screen its middle is when it squeezes itself against it, in R
  SIDES = Array.from({ length: 12 }, (_, k) => 0.06 + 0.08 * k),
  TRIES = 24,
  WALK = 0.008,
  FULL = 0.3, // so many heights it tries for a word it writes, what every R on the way there costs, and with more than this part of its place written over it keeps the word to itself
  GRID = 0.5, // how close together the places are that it looks at on a card, in its own size
  MAKES_ROOM = 0.7; // seconds it takes to notice, once your finger is off the screen
const HASTE = 0.5, // you look in for a minute, so it does not sit about as long as on the desk
  LAZY = 0.14; // and there are words between two places here, so it would rather not go far
const DEEP = 2.6; // there is one card and little else, so it goes through that more often than through a window
const STIR = 0.7,
  LOOK = 3,
  CHECK = 0.2; // seconds things keep moving after a touch; otherwise it looks at them every third frame; seconds between two checks of what is under it
const CALL = 0.45,
  STILL = 12; // a finger held still that long, in seconds and within so many points, calls it over; a mouse is always lying still somewhere
const LOUD = 0.22; // how hard his voice shakes it
const GONE = 2.5; // seconds it needs to slip out over the side
const LATE = 1 / 40,
  SMOOTH = 0.04,
  PATIENCE = 2.5,
  SHARP = [6, 4, 3, 2, 1.5], // dots painted for one point: whatever the screen has no room for goes into smoother edges
  CALM = 6; // a frame longer than this is late; after so many seconds of late frames the picture gets coarser, and after so many smooth ones it is tried finer again
const SENSE = 60,
  FLAT = 3,
  SETTLE = 0.12,
  JOLT = 9,
  SHAKES = 4,
  SPAN = 1.2; // ms between two readings of the sensor; a phone lying on a table has no down on its screen; m/s² that count as a shake, and so many of them within so many seconds tear it apart

const WISH = 6,
  ARRIVES = 0.4,
  SPEAKS = 0.6,
  MUM = 3, // seconds a deed is worth doing; seconds it is given to get where it is going first; how often the answer is a word; seconds it writes nothing after a line of hers was on the screen
  REACH = 2.6,
  CURIOUS = [2, 6]; // how far off a button can be for it to poke at that one too, in R; seconds between two such pokes

const DESKTOPS = ['macos', 'tdesktop']; // where Telegram runs next to the one that lives on the desk
const CORNER = 140; // points; with less room than this on the left of the pane they meet on the right

const PANE = -2, // the whole page as one sheet of glass: it goes down through that and comes up through it
  STAYS = 4, // seconds it stays where you are looking on
  PATIENCE_OUT = 1.6; // seconds it may take to finish what it is at before it has to go

export class Pocket {
  /** onPoke(twice), onHold(), onShake() and onDeed(what) are told what you did to it or with the app; onThrown() whether there is another screen to go to when you throw it over the edge.
      onAway(what): for a page that it only visits. It is not here until it is told to enter, and what it would have done here is done where it is. */
  constructor({ glass, palm, root, onPoke, onHold, onShake, onDeed, onThrown, onAway }) {
    this.stage = new Stage(glass);
    this.desk = this.stage.desk;
    Object.assign(this, { glass, palm, root, onPoke, onHold, onShake, onDeed, onAway });
    Object.assign(this, {
      ids: new WeakMap(),
      rounds: new WeakMap(),
      count: 0,
      touch: null,
      down: false,
      finger: true,
      held: null,
      stirred: -9,
      typed: -99,
      seen: performance.now(),
      beat: 0,
      checked: 0,
      speech: [],
      next: 0,
      wish: null,
      muted: false,
      slow: 0,
      calm: 0,
      patience: CALM,
      gap: 1 / 60,
      jolts: [],
      force: null,
      nosy: 0,
    });
    this.desk.haste = HASTE;
    this.desk.lazy = LAZY;
    this.desk.clear = (...where) => this.clearing(...where);
    this.desk.deep = DEEP;
    this.desk.dear = at => DEAR * this.covers(at);
    this.desk.nooks = () => this.nooks();
    this.desk.beyond = onThrown;
    this.door = new Door(this.desk, glass);
    palm.style.width = palm.style.height = `${PALM * TALL}px`;
    this.desk.indoors = !!onAway;
    glass.hidden = !!onAway;
    if (onAway) this.sharpen(SHARP.indexOf(2));
    this.stage.also = dt => this.live(dt);
    this.off = new AbortController();
    this.listen();
    this.weigh();
    this.look();
    this.greet();
    this.stage.run();
  }

  listen() {
    const { signal } = this.off,
      passive = { signal, passive: true },
      { stage, glass, palm } = this;
    const onTouch = e => {
      const [t] = e.touches;
      this.finger = true;
      this.at(t ? [t.clientX, t.clientY] : null);
      if (e.type === 'touchstart') this.press(e.target);
      if (e.type === 'touchcancel') this.meant = null; // the system took the finger away: nobody tapped
      if (!t) this.release([e.changedTouches[0].clientX, e.changedTouches[0].clientY]);
    };
    const onMouse = e => {
      if (e.pointerType !== 'mouse') return;
      this.finger = false;
      this.at([e.clientX, e.clientY]);
      if (e.type === 'pointerdown') this.press(e.target);
      if (e.type === 'pointerup') this.release([e.clientX, e.clientY]);
    };
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) window.addEventListener(type, onTouch, passive);
    for (const type of ['pointerdown', 'pointermove', 'pointerup']) window.addEventListener(type, onMouse, passive);
    window.addEventListener(
      'scroll',
      () => {
        this.stirred = this.desk.t;
      },
      { ...passive, capture: true },
    );
    window.addEventListener(
      'input',
      () => {
        this.typed = this.desk.t;
      },
      passive,
    );
    this.root.addEventListener('click', e => this.pressed(e.target), { ...passive, capture: true });
    for (const type of ['contextmenu', 'mousedown']) palm.addEventListener(type, e => e.preventDefault(), { signal }); // no menu, and no text gets marked while you drag it
    glass.addEventListener(
      'webglcontextlost',
      e => {
        e.preventDefault();
        stage.hold = true;
      },
      { signal },
    );
    glass.addEventListener(
      'webglcontextrestored',
      () => {
        stage.painter = new window.LilitInk.Painter(stage.gl, window.LilitGoo);
        stage.hold = false;
      },
      { signal },
    );
  }

  at(point) {
    const { t } = this.desk;
    this.touch = point;
    this.stirred = t;
    this.seen = performance.now();
    if (this.grip && (!point || Math.hypot(point[0] - this.grip.at[0], point[1] - this.grip.at[1]) > STILL)) this.grip = null;
    if (!point || !this.finger) this.held = null;
    else if (!this.held || Math.hypot(point[0] - this.held.from[0], point[1] - this.held.from[1]) > STILL)
      this.held = { from: point, since: t };
  }

  /** A press on it takes hold of it: you can drag it off a button, but a tap there still presses the button. A press beside that place, on a button it happens to lie on, makes it pull itself out of the way. */
  press(target) {
    this.down = target === this.palm;
    if (this.down) {
      const button = this.under(this.touch);
      this.meant = small(button) ? { button, at: this.touch, t: performance.now() } : null;
      this.passed = false;
      this.grip = { at: this.touch, t: this.desk.t };
      return;
    }
    const { desk } = this,
      { left, top } = this.root.getBoundingClientRect(),
      at = [(this.touch[0] - left) * U, (this.touch[1] - top) * U];
    if (desk.body.depth(at) >= 0) return;
    if (desk.depth.hides(at)) {
      desk.hand = at;
      desk.flinch();
    } else if (desk.stage === 'sit') {
      desk.body.kick(0.5, at);
      desk.next = 0;
    }
  }

  release(at) {
    this.down = false;
    this.grip = null;
    const { meant } = this;
    this.meant = null;
    if (!meant || performance.now() - meant.t > TAP || Math.hypot(at[0] - meant.at[0], at[1] - meant.at[1]) > STILL) return;
    this.passed = true;
    meant.button.click();
  }

  /** A button has done its work. It has an opinion on some of them; at any other it looks, and pokes it too when it is near. */
  pressed(target) {
    const deed = deedOf(target);
    if (!deed || this.muted || this.showing) return;
    if (deed.what) {
      this.tease(deed.what, deed.about);
      this.onDeed(deed.what);
      return;
    }
    if (this.door.shut) return;
    const { desk } = this,
      { left, top } = this.root.getBoundingClientRect(),
      r = deed.el.getBoundingClientRect(),
      at = [(r.left + r.width / 2 - left) * U, (r.top + r.height / 2 - top) * U],
      far = Math.hypot(at[0] - desk.x[0], at[1] - desk.x[1]) / R;
    desk.body.kick(0.3 / (1 + far), at);
    if (desk.stage !== 'sit' || desk.busy || desk.body.pieces.length || this.wish || desk.t < this.nosy) return;
    this.nosy = desk.t + any(...CURIOUS);
    if (far < REACH) desk.study(() => deed.el.isConnected && { p: at });
    else {
      desk.feels('interest');
      desk.body.leanTo = Math.atan2(at[1] - desk.x[1], at[0] - desk.x[0]);
    }
  }

  /** Telegram lends its accelerometer without asking: tilt the phone and what hangs swings, shake it and it comes apart. */
  weigh() {
    const tg = window.Telegram?.WebApp,
      sensor = tg?.isVersionAtLeast?.('8.0') && tg.Accelerometer;
    if (!sensor) return;
    const feel = () => this.feel([sensor.x, sensor.y, sensor.z]);
    tg.onEvent('accelerometerChanged', feel);
    sensor.start({ refresh_rate: SENSE });
    this.off.signal.addEventListener('abort', () => {
      tg.offEvent('accelerometerChanged', feel);
      sensor.stop();
    });
  }
  feel(now) {
    const { desk } = this,
      { t } = desk,
      was = this.force ?? now;
    this.force = was.map((v, i) => v + (now[i] - v) * SETTLE);
    // Which sign means "down" differs between iOS and Android; held upright, down is whichever way y pulls.
    const [x, y] = this.force,
      flat = Math.hypot(x, y) < FLAT;
    desk.tilt = flat ? 0 : clamp(Math.atan2(-x * Math.sign(y || 1), Math.abs(y)), -1.1, 1.1);
    if (Math.hypot(...now.map((v, i) => v - was[i])) < JOLT || this.muted) return;
    desk.body.kick(0.4);
    this.jolts = [...this.jolts.filter(at => t - at < SPAN), t];
    if (this.jolts.length < SHAKES || desk.body.pieces.length) return;
    this.jolts = [];
    desk.feels('anger');
    desk.body.act('tear');
    this.onShake();
  }

  /** On a computer there is another one of it outside, and it has just seen this window open. */
  greet() {
    if (!DESKTOPS.includes(window.Telegram?.WebApp?.platform)) return;
    const side = window.screenX > 0 && window.screenX < CORNER ? 'right' : 'left';
    this.desk.meets({ opened: performance.timeOrigin, ago: performance.now() / 1000, side });
  }

  shelves() {
    const over = this.root.querySelector('.overlay .sheet, .overlay .detail');
    return SHELVES[+!!over].flatMap(layer => [...(over?.parentElement ?? this.root).querySelectorAll(layer)]).filter(el => !el.closest('.leaving'));
  }
  id(el) {
    if (!this.ids.has(el)) this.ids.set(el, (this.count += 1));
    return this.ids.get(el);
  }
  /** How round its corners are, in points: it slips under exactly there. */
  round(el) {
    if (!this.rounds.has(el)) this.rounds.set(el, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0);
    return this.rounds.get(el);
  }
  look() {
    const { desk } = this,
      { left, top, width, height } = this.root.getBoundingClientRect(),
      w = [];
    this.lined = false;
    if (this.pane) w.push([PANE, 0, 0, width, height, '', 0]);
    for (const el of this.shelves()) {
      const r = el.getBoundingClientRect(),
        y = r.top - top;
      if (r.width < LEAST[0] || r.height < LEAST[1] || y > height || y + r.height < 0) continue;
      w.push([this.id(el), r.left - left, y, r.width, r.height, '', this.round(el)]);
      if (el.matches('.slab')) {
        this.plate = this.id(el);
        this.lined = true;
      }
    }
    desk.feed({
      s: [Math.round(width), Math.round(height)],
      top: 0,
      w,
      full: this.muted,
      finger: this.finger,
      b: +this.down,
      p: this.touch && [this.touch[0] - left, this.touch[1] - top],
      i: (performance.now() - this.seen) / 1000,
      k: desk.t - this.typed,
    });
  }

  /** Words can be read and buttons pressed only where it is not: how much of it would lie on them there. */
  covers([x, y]) {
    return covered(this.words, [x / U, y / U], TALL * BODY);
  }
  get words() {
    const { t } = this.desk;
    if (!this.lines || t - this.read > READ) Object.assign(this, { read: t, lines: linesOf(this.root, CONTROLS) });
    return this.lines;
  }
  /** The place for a word of its own where it hides the least of what is written here; null when it would hide too much anywhere. */
  clearing([x, y], [w, h], [top, bottom]) {
    const box = v => [x - w, v - h, x + w, v + h].map(q => q / U),
      cost = v => filled(this.words, box(v)) + (WALK * Math.abs(v - y)) / R;
    const best = Array.from({ length: TRIES + 1 }, (_, k) => top + ((bottom - top) * k) / TRIES).reduce((a, b) => (cost(b) < cost(a) ? b : a), y);
    return filled(this.words, box(best)) < FULL ? [x, best] : null;
  }
  /** The places on this page where nothing is written: along the sides, where it can squeeze in, and the empty parts of the cards. */
  nooks() {
    const { desk } = this,
      on = desk.windows[0]?.id,
      step = TALL * GRID * U,
      bare = desk.windows.flatMap(({ id, box: [a, b, c, d] }) => {
        const spots = [];
        for (let x = a + step; x < c - step / 2; x += step)
          for (let y = b + step; y < d - step / 2; y += step)
            if (desk.topAt([x, y])?.id === id && this.covers([x, y]) < FREE) spots.push({ kind: 'face', id, f: (x - a) / (c - a), g: (y - b) / (d - b) });
        return spots;
      });
    return [...SIDES.flatMap(f => ['left', 'right'].map(side => ({ kind: 'sit', side, f, on, out: TUCKED }))), ...bare];
  }

  live(dt) {
    const { desk, stage, held } = this,
      { t } = desk;
    this.beat += 1;
    if (this.beat % LOOK === 0 || t - this.stirred < STIR) this.look();
    if (desk.gone) {
      this.palm.hidden = true;
      if ((this.muted && t - this.left > GONE) || desk.indoors) {
        stage.hold = true;
        this.glass.hidden = true;
      }
      return;
    }
    if (this.pane && desk.stage !== 'dive' && !this.door.shut) this.settle();
    if (this.going) this.sink();
    if (
      held &&
      !held.heard &&
      !this.down &&
      !this.muted &&
      t - held.since > CALL &&
      ['sit', 'crawl'].includes(desk.stage) &&
      !desk.body.pieces.length
    ) {
      held.heard = true;
      desk.hunt();
    }
    if (this.grip && t - this.grip.t > CALL) {
      this.grip = this.meant = null;
      this.passed = true;
      if (!this.muted) this.onHold();
    }
    if (desk.called || desk.touched) {
      if (!this.passed) this.onPoke(desk.called);
      desk.called = desk.touched = false;
    }
    if (this.lined) desk.tricks.speakAt = Math.max(desk.tricks.speakAt, t + MUM); // letters that big would hide what it says there
    this.offer();
    if (this.showing && !this.showing.mind()) this.showing = null;
    desk.rush = !!this.showing;
    this.talk();
    this.act();
    if (this.ending && desk.stage !== 'trick') this.finished();
    this.pace(dt);
  }
  under(at) {
    return document
      .elementsFromPoint(...at)
      .find(el => el !== this.palm)
      ?.closest(CONTROLS);
  }
  /** The place you can take hold of it by goes with it, except where a button lies under it or it lies under a card. */
  offer() {
    const { desk, palm } = this,
      [x, y] = desk.x.map(v => v / U),
      half = (PALM * TALL) / 2;
    palm.style.transform = `translate(${(x - half).toFixed(1)}px,${(y - half).toFixed(1)}px) scale(${this.over ? LESS : 1})`;
    if (desk.t < this.checked) return;
    this.checked = desk.t + CHECK;
    this.makeRoom();
    const { left, top } = this.root.getBoundingClientRect();
    this.over = this.under([x + left, y + top]);
    palm.hidden = !this.down && (desk.depth.hides(desk.x) || small(this.over));
  }

  /** What you are looking at has come to lie under it: it gets off. */
  makeRoom() {
    const { desk } = this,
      { t } = desk,
      idle = desk.stage === 'sit' && !desk.busy && !desk.meeting && !desk.body.pieces.length && !this.touch && !this.wish && !this.showing;
    if (!idle || desk.depth.hides(desk.x) || this.covers(desk.x) < CROWDED) this.crowded = null;
    else if (t - (this.crowded ??= t) > MAKES_ROOM) {
      this.crowded = null;
      desk.next = t;
    }
  }

  /** A line of hers has come up: it goes to the plate the line stands on, and every word runs through it. */
  say(text, level) {
    if (this.muted) return;
    this.speech = text.split(/\s+/);
    this.next = this.desk.t + 0.3;
    this.plate = undefined;
    if (level > 2) this.desk.feels('anger');
  }
  talk() {
    const { desk, stage, plate } = this;
    if (desk.meeting) this.speech = [];
    if (!this.speech.length) {
      if (this.speaking) this.speaking = desk.busy = false;
      return;
    }
    this.speaking = desk.busy = true;
    if (plate !== undefined && !this.showing && !this.wish && desk.stage === 'sit' && desk.perch.id !== plate && !desk.body.pieces.length)
      desk.go(desk.choose({ only: plate }));
    if (desk.t > this.next) this.next = desk.t + sound(this.speech.shift(), stage.voice, desk.body);
  }

  /** It takes you to a card. False if it cannot now: the place then has to be opened without it. */
  show(what) {
    const { desk } = this;
    if (this.muted || desk.gone || this.stage.hold) return false;
    desk.meeting = null;
    this.wish = null;
    this.speech = [];
    this.showing = new Show(this, what);
    return true;
  }

  /** Where it is, in points of the page; null when there is nothing of it to be seen. */
  where() {
    const { desk } = this;
    return this.muted || desk.gone || this.door.shut || this.stage.hold || desk.stage === 'born' ? null : this.place();
  }
  /** He talks into the app, this loud (0 to 1): it trembles with his voice and now and then reaches for the place he talks into. */
  hear(level, at) {
    const { desk } = this;
    if (!this.where()) return;
    desk.body.kick(level * LOUD);
    if (!at || desk.stage !== 'sit' || desk.busy || desk.t < this.nosy) return;
    this.nosy = desk.t + any(...CURIOUS);
    const { left, top } = this.root.getBoundingClientRect();
    desk.study(() => ({ p: [(at[0] - left) * U, (at[1] - top) * U] }));
  }
  get handy() {
    const { desk } = this;
    return !!this.where() && ['sit', 'trick', 'crawl'].includes(desk.stage) && !desk.body.pieces.length && !desk.grabbed && !desk.meeting && !this.showing;
  }
  /** It throws a thing for you. False if its hands are full: the thing then has to fly by itself. */
  carry({ from, to, put, landed }) {
    return this.lend('carry', own => carry(this.desk, { from: own(from), to: own(to), put: at => put(own(at, -1)), landed }));
  }
  /** It strikes a line out. False again if it cannot: the stroke then has to run by itself. */
  cross({ at, put, landed }) {
    return this.lend('cross', own => cross(this.desk, { at: part => own(at(part)), put, landed }));
  }
  /** It pulls at a thing, unless it is in the middle of an act of its own. False if it cannot: then nothing happens at all. */
  tug({ at, put, landed }) {
    if (this.desk.stage === 'trick' || this.wish?.over) return false;
    return this.lend('yank', own => tug(this.desk, { at: pull => own(at(pull)), put, landed }));
  }
  lend(name, act) {
    if (!this.handy) return false;
    const { desk } = this,
      { left, top } = this.root.getBoundingClientRect();
    this.wish = null;
    this.speech = [];
    desk.hands.drop();
    desk.tricks.start(name, act(([x, y], way = 1) => [x - left * way, y - top * way]));
    desk.turn('trick');
    return true;
  }
  /** Something has landed under it. */
  nudge(el) {
    const { desk } = this;
    if (this.where() && desk.perch?.id === this.id(el)) desk.body.kick(0.4);
  }
  /** It climbs onto that card, so what it does next is done there. */
  mount(el) {
    const { desk } = this;
    if (!this.handy) return;
    this.wish = null;
    this.look();
    desk.go(desk.choose({ only: this.id(el) }));
    this.stay();
  }
  /** Plays a deed through and says when it is over. False if it cannot now, and there is nothing to wait for. */
  enact(what, about, over) {
    this.onDeed(what);
    if (this.door.shut) this.onAway?.(what);
    if (!this.where() || this.desk.meeting || this.desk.grabbed || this.showing) return false;
    this.tease(what, about);
    Object.assign(this.wish, { word: false, over });
    return true;
  }
  swallow() {
    const { desk } = this;
    if (!this.handy || !desk.tricks.play({ name: 'gulp', now: desk.stage === 'trick' })) {
      desk.body.kick(0.5);
      return;
    }
    this.wish = null;
    desk.hands.drop();
    desk.turn('trick');
  }

  /** In from the desk, up through the glass. at: a place of this page, in points. */
  enter(at) {
    const { left, top } = this.root.getBoundingClientRect();
    Object.assign(this, { pane: true, going: null, wish: null, speech: [] });
    this.stage.hold = this.glass.hidden = false;
    this.look();
    this.door.rise([at[0] - left, at[1] - top].map(v => v * U));
  }
  /** It has come up: the sheet of glass is taken away, and it looks for a place among the cards. */
  settle() {
    const { desk } = this;
    this.pane = false;
    this.look();
    if (desk.perch?.id === PANE) desk.go(desk.choose({ near: 1 }));
  }
  /** Out to the desk. gone(at) is told where it went down. now: the page is being shut, there is no time to do it nicely. */
  exit(gone, now) {
    if (this.door.shut) return;
    if (now || !this.where()) {
      const at = this.place();
      this.door.close();
      this.going = null;
      this.pane = false;
      gone(at);
      return;
    }
    this.going ??= { gone, since: this.desk.t };
  }
  sink() {
    const { desk, going } = this,
      { t } = desk,
      late = t - going.since > PATIENCE_OUT;
    if (late && desk.stage === 'trick') desk.turn('sit');
    if (desk.stage !== 'sit' || desk.grabbed) return;
    if (late) Object.assign(desk, { busy: false, meeting: null, errand: null });
    Object.assign(this, { wish: null, speech: [], showing: null });
    const was = desk.perch,
      [x0, y0, x1, y1] = desk.screen;
    desk.perch = { kind: 'face', id: PANE, f: (desk.x[0] - x0) / (x1 - x0), g: (desk.x[1] - y0) / (y1 - y0) };
    this.pane = true;
    this.look();
    if (this.door.sink(PANE, () => {
      this.pane = false;
      going.gone(this.place());
    })) {
      this.going = null;
      return;
    }
    desk.perch = was;
    this.pane = false;
    this.look();
  }
  /** Flung over the side of the window: from here on it flies outside. v: points a second. */
  flung() {
    const { desk } = this,
      v = desk.v.map(q => (q / U) * TEMPO),
      place = this.place();
    this.door.close();
    this.glass.hidden = true;
    return { place, v };
  }
  /** Where it is on the page, in points, whether it can be seen or not. */
  place() {
    const { left, top } = this.root.getBoundingClientRect(),
      { x } = this.desk;
    return [x[0] / U + left, x[1] / U + top];
  }
  /** One of its numbers, asked for from outside; about: what the word is about, when it is to be one. */
  perform(acts, about) {
    this.wish = { acts: acts.filter(name => name !== 'word'), says: about, word: acts.includes('word'), till: this.desk.t + WISH, next: 0 };
  }
  /** Back from your other screen, down from the top. */
  home() {
    this.desk.out = Math.min(this.desk.out, this.desk.t);
  }
  /** You did something, and it has an opinion on that: it breaks off whatever else it is doing. Only on its way somewhere it gets there first, unless that takes too long. */
  tease(what, about) {
    const { desk } = this,
      deed = DEEDS[what];
    if (this.muted) return;
    if (this.door.shut) {
      this.onAway?.(what);
      return;
    }
    this.stirred = desk.t;
    desk.body.kick(deed.kick);
    if (deed.mood) desk.feels(deed.mood);
    this.wish = { ...deed, says: about ?? deed.says, word: deed.says && (desk.stage === 'trick' || Math.random() < SPEAKS), till: desk.t + WISH, next: 0 };
  }
  /** You are looking on: it does not wander off between two things. */
  stay() {
    const { desk } = this;
    desk.next = Math.max(desk.next, desk.t + STAYS);
    desk.trickAt = Math.max(desk.trickAt, desk.t + STAYS);
  }
  finished(next) {
    const { ending } = this;
    this.ending = next;
    if (!ending) return;
    this.stay();
    ending();
  }
  act() {
    const { desk, wish } = this,
      { t } = desk;
    if (!wish || desk.meeting || this.showing) return;
    if (t > wish.till) {
      this.wish = null;
      wish.over?.();
      return;
    }
    if (this.lined) wish.word = false;
    const now = !wish.go && desk.stage === 'trick';
    if (desk.body.pieces.length) desk.body.until = Math.min(desk.body.until, desk.body.t);
    const free = now || desk.stage === 'sit' || (desk.stage === 'crawl' && (!!wish.over || t > wish.till - WISH + ARRIVES)); // what you wait for is played on the way, too, and anything else when the way is long
    if (!free || desk.body.pieces.length || desk.grabbed || t < wish.next) return;
    wish.next = t + CHECK;
    if (desk.stage === 'crawl' && desk.body.flowing === desk.flow) {
      desk.flow.snapOff();
      desk.body.flowing = null;
    } // it breaks off its way there
    if (wish.go) desk.go();
    else {
      const names = wish.word ? ['word'] : [...[...wish.acts].sort(() => any(-1, 1)), ...ANYWHERE];
      if (!names.some(name => desk.tricks.play({ name, about: wish.says, now }))) return;
      desk.hands.drop();
      desk.turn('trick');
      this.finished(wish.over);
    }
    this.wish = null;
    desk.trickAt = Math.max(desk.trickAt, t + any(3, 6));
  }

  /** Muted it takes offence and leaves over the side; nothing is painted until it is called back. */
  mute(on) {
    if (on === this.muted) return;
    Object.assign(this, { muted: on, left: this.desk.t, speech: [], wish: null });
    this.stage.hold = this.glass.hidden = false;
    this.look();
  }
  /** A weak phone gets a coarser picture before it gets a jerky one. A stutter while the app loads is not a weak phone, so it tries the finer one again, each time after a longer calm. */
  pace(dt) {
    const { stage } = this,
      at = SHARP.indexOf(stage.sharp);
    this.gap += (dt / TEMPO - this.gap) * SMOOTH;
    const late = this.gap > LATE;
    this.slow = late ? this.slow + dt : 0;
    this.calm = late ? 0 : this.calm + dt;
    if (this.slow >= PATIENCE && at < SHARP.length - 1) {
      this.sharpen(at + 1);
      this.patience *= 2;
    } else if (this.calm >= this.patience && at > 0) this.sharpen(at - 1);
  }
  sharpen(at) {
    Object.assign(this, { slow: 0, calm: 0, gap: 1 / 60 });
    this.stage.sharp = SHARP[at];
  }
  leave() {
    this.off.abort();
    this.stage.over = true;
  }
}
