import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
for (const part of ['kit', 'size', 'goo', 'ink', 'grasp', 'twin', 'bud', 'tendril', 'whim', 'flow', 'wound', 'crumbs', 'seal', 'being', 'hands', 'letters', 'tricks', 'cheek', 'below', 'feats', 'rude', 'odd', 'helix', 'chores', 'lure', 'roam', 'scrawl', 'glue', 'dive', 'depth', 'meet', 'fetch', 'pass', 'ferry', 'desk', 'door']) {
  await import(`../goo/${part}.js`);
}
const { Being } = window.LilitBeing, { Desk, U } = window.LilitDesk, { SIZE } = window.LilitGoo;

const FRAME = 1 / 60;
const PHONE = [390, 780];
const CARD = [1, 20, 210, 350, 300];

function wake(windows = [CARD]) {
  const body = new Being(), desk = new Desk(body), voice = [0, 11, 0.12, 0];
  desk.feed({ s: PHONE, top: 0, w: windows, full: false, finger: true, b: 0, p: null, i: 0, k: 99 });
  const step = () => body.step(FRAME, { ...desk.step(FRAME), flow: desk.t, voice, still: false, view: [0, 0, 1, 1] });
  return { body, desk, voice, step };
}
const painted = body => body.cones.subarray(0, body.count * SIZE);

test('a creature that is spoken through from its first frame still has a place on the screen', () => {
  const { body, voice, step } = wake();
  for (let frame = 0; frame < 300; frame += 1) {
    voice[0] = 1;
    step();
    assert.ok(body.count > 0, `nothing to paint in frame ${frame}`);
    assert.ok(painted(body).every(Number.isFinite), `a number is lost in frame ${frame}`);
  }
});

test('it survives everything it sits on disappearing', () => {
  const { body, desk, step } = wake();
  for (let frame = 0; frame < 900; frame += 1) {
    if (frame % 150 === 149) desk.feed({ w: frame % 300 === 149 ? [] : [[frame, 20, 90 + frame / 3, 350, 120]] });
    step();
    assert.ok(painted(body).every(Number.isFinite), `a number is lost in frame ${frame}`);
  }
  const [x, y] = desk.x.map(v => v / U);
  assert.ok(x > -80 && x < PHONE[0] + 80 && y > -80 && y < PHONE[1] + 80, `it ended up at ${x}, ${y}`);
});

test('three minutes of cards that come and go under a restless finger do not stop it', t => {
  let seed = 7;
  t.mock.method(Math, 'random', () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; });
  const { body, desk, voice, step } = wake(), any = (a, b) => a + Math.random() * (b - a);
  for (let frame = 0; frame < 10800; frame += 1) {
    const rest = frame % 400 > 250;
    if (Math.random() < 0.006) desk.feed({ w: Array.from({ length: Math.round(any(0, 4)) }, () => [frame + Math.random(), any(-20, 200), any(0, 700), any(60, 390), any(30, 300)]) });
    if (Math.random() < 0.002) body.act('tear');
    if (Math.random() < 0.02) voice[0] = 1;
    voice[0] *= 0.9;
    const finger = [195 + 180 * Math.sin(frame / 40), 390 + 300 * Math.cos(frame / 57)];
    desk.feed({ p: rest ? null : finger, i: rest ? (frame % 400 - 250) * FRAME : 0, b: +(frame % 700 > 660) });
    step();
  }
  assert.ok(painted(body).every(Number.isFinite));
});

test('called for by a window it does not lie down over its words', () => {
  const { desk, step } = wake();
  for (let frame = 0; frame < 120; frame += 1) step();
  for (let n = 0; n < 40; n += 1) {
    const { kind, side } = desk.choose({ only: 1 });
    assert.ok(kind === 'sit' || (kind === 'hang' && side === 'bottom'), `it chose ${kind} ${side ?? ''}`);
  }
});

const dice = (t, seed) => { let now = seed; t.mock.method(Math, 'random', () => { now = (now * 16807) % 2147483647; return now / 2147483647; }); };
const heart = own => [0, 1].map(j => own.reduce((sum, l) => sum + l.x[j], 0) / own.length);
const settled = seed => { const all = wake(); for (let frame = 0; frame < 60 + seed; frame += 1) all.step(); return all; };

test('torn in two while it is still settling, each half leaves to the side it belongs to', t => {
  dice(t, 5);
  const { body, desk, step } = settled(60), until = done => { for (let frame = 0; frame < 900 && !done(); frame += 1) step(); };
  for (let torn = 1; torn <= 30; torn += 1) {
    until(() => desk.stage === 'sit' && !body.pieces.length);
    desk.go(undefined, 'crawl');
    until(() => desk.stage === 'sit');
    body.act('halves', { hold: 0.3 });
    const [from, to] = [0, 1].map(i => heart(body.lobes.filter(l => l.piece === i).map(l => ({ x: [l.X, l.Y] })))), [, { dir }] = body.pieces;
    assert.ok((to[0] - from[0]) * dir[0] + (to[1] - from[1]) * dir[1] > 0, `tear ${torn}: the halves have to pass through each other`);
  }
});

test('meat shows only where there is a gap', t => {
  dice(t, 11);
  const { body, desk, step } = settled(40);
  desk.trickAt = desk.next = Infinity;
  body.act('halves', { hold: 3 });
  step();
  assert.equal(body.wounds[0].opened, null, 'a wound before anything has given');
  let opened = false;
  for (let frame = 0; frame < 150; frame += 1) { step(); opened ||= body.wounds[0]?.opened > 0; }
  assert.ok(opened, 'it never opened');
});

test('a word has room on the phone, a letter for every sign, and does not come twice in a row', t => {
  dice(t, 3);
  const { desk, step } = wake(), { WORDS, LETTERS } = window.LilitLetters, [x1, y1] = PHONE.map(v => v * U);
  for (let frame = 0; frame < 60; frame += 1) step();
  for (const [about, words] of Object.entries(WORDS)) {
    for (const sign of words.join('').replaceAll(' ', '')) assert.ok(LETTERS[sign], `${about}: nobody can write ${sign}`);
    const act = window.LilitTricks.STAY.word(desk, undefined, undefined, about);
    for (const [a, b, r, c, d, q] of act.shape(2.5)) {
      assert.ok(Math.min(a - r, c - q, b - r, d - q) > 0 && Math.max(a + r, c + q) < x1 && Math.max(b + r, d + q) < y1, `${act.said} runs over the edge`);
    }
    assert.ok(act.paint, `${act.said} has no letters`);
  }
  const said = Array.from({ length: 30 }, () => { const act = window.LilitTricks.STAY.word(desk, undefined, undefined, 'idle'); desk.tricks.start('word', act); desk.tricks.said = [...desk.tricks.said, act.said].slice(-9); return act.said; });
  assert.ok(said.every((word, i) => word !== said[i - 1]));
});

test('a strand that comes out too late for what it was after goes back in, however the body is thrown about', t => {
  dice(t, 7);
  const near = { p: [900, 0], n: [-1, 0], long: 3 }, away = { ...near, p: [7000, 0] }, FRAMES = 1200;
  const lobe = { i: 0, x: [0, 0, 150, 60, 0, 150], code: 1 };
  for (let late = 0; late < 40; late += 1) {
    const place = { x: 0, y: 0, R: 430, px: 5, ptr: null };
    const body = { t: 0, e: place, lobes: [lobe], kin: () => [lobe], frameOf: () => [1, 0, 0, 1], kick() {}, grip: {} };
    let asked = 0;
    const [strand] = new window.LilitTendrils.Tendrils(body).reach('hold', near.p, () => (asked++ < late ? near : away));
    const speed = Math.random() * 12, swing = Math.random() * 500;
    for (let frame = 0; frame < FRAMES && !strand.done; frame += 1) {
      body.t += FRAME;
      const x = Math.sin(body.t * speed) * swing, y = Math.cos(body.t * speed) * swing;
      [lobe.x[0], lobe.x[1], lobe.x[3], lobe.x[4]] = [x, y, x + 60, y];
      strand.step(FRAME);
    }
    assert.ok(strand.done, `still out after ${FRAMES} frames, ${strand.len} long`);
  }
});

test('a hole that skin closes round is covered with a fold, one in torn flesh is left alone', () => {
  const { Seal } = window.LilitSeal, { Cones } = window.LilitGoo, R = 430, WALL = 40, WIDE = 80, SIDES = 16;
  const ring = raw => {
    const lobe = { code: 1 }, body = Object.assign(new Cones(), { t: 0, e: { R, ptr: null }, whole: [0, 0, 0, 0], cover: 1, frameOf: () => [0, 0, 0, 0], lobeAt: () => lobe }), seal = new Seal(body);
    for (let frame = 0; frame < 60; frame += 1) {
      body.t += FRAME;
      body.count = 0;
      const at = k => [Math.cos((k / SIDES) * Math.PI * 2) * WIDE, Math.sin((k / SIDES) * Math.PI * 2) * WIDE, WALL, 0, raw];
      body.flesh(Array.from({ length: SIDES + 1 }, (_, k) => at(k)));
      seal.step(FRAME);
    }
    return seal.folds;
  };
  const [fold, ...more] = ring(0);
  assert.equal(more.length, 0);
  assert.ok(Math.hypot(fold.x, fold.y) < WIDE / 4 && fold.g === 1, 'it does not lie over the hole');
  assert.equal(ring(1).length, 0);
});

const calm = desk => { desk.next = desk.trickAt = desk.huntAt = desk.lookAt = Infinity; desk.body.next = Infinity; };
const UNDER = 200; // frames: long enough to get under a card, too short to want out again
function settle(desk, step, frames = 900) {
  for (let frame = 0; frame < frames; frame += 1) { calm(desk); step(); }
}

test('sent under a card it ends up under it with every lump, and a finger there does not touch it', t => {
  dice(t, 5);
  const { body, desk, step } = wake();
  settle(desk, step, 120);
  desk.go({ kind: 'face', low: true, id: CARD[0], f: 0.5, g: 0.5 }, 'crawl');
  settle(desk, step, UNDER);
  assert.ok(body.lobes.every(l => l.low.has(CARD[0]) && l.sunk === 1), 'a lump is left on top of the card');
  const at = desk.x.map(v => v / U);
  desk.feed({ p: at, b: 1, i: 0 });
  step();
  assert.ok(desk.depth.hides(desk.x));
  assert.equal(desk.ptr, null);
});

test('a card that comes to the front covers it at once', t => {
  dice(t, 11);
  const back = [2, 20, 420, 350, 300], { body, desk, step } = wake([CARD, back]);
  settle(desk, step, 120);
  desk.go({ kind: 'face', id: CARD[0], f: 0.5, g: 0.6 }, 'crawl');
  settle(desk, step);
  assert.ok(body.lobes.every(l => !l.low.size), 'it is under something already');
  desk.feed({ w: [back, CARD] });
  step();
  assert.ok(body.lobes.every(l => l.low.has(back[0])));
});

test('a word is on top of every card, wherever it was said from', t => {
  dice(t, 5);
  const { body, desk, step } = wake();
  settle(desk, step, 120);
  desk.go({ kind: 'face', low: true, id: CARD[0], f: 0.5, g: 0.5 }, 'crawl');
  settle(desk, step);
  desk.tricks.start('word', window.LilitTricks.STAY.word(desk, undefined, undefined, 'yes'));
  desk.stage = 'trick';
  for (let frame = 0; frame < 60; frame += 1) { calm(desk); step(); }
  assert.ok(body.lobes.every(l => !l.low.size));
});

test('a strip too low to hide it never lies over it', t => {
  dice(t, 21);
  const strip = [3, 20, 150, 350, 40], { body, desk, step } = wake([strip, CARD]);
  for (let frame = 0; frame < 60 * 60; frame += 1) {
    step();
    assert.ok(body.lobes.every(l => !l.low?.has(strip[0])), `under the strip at frame ${frame}`);
  }
});

const gapTo = ([x, y], [ax, ay, ar, , bx, by, br]) => {
  const along = Math.min(Math.max(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1), 0), 1);
  return Math.hypot(ax + (bx - ax) * along - x, ay + (by - ay) * along - y) - Math.max(ar, br);
};
test('a scrap starts from something that was lying there in full view and ends inside of the body', t => {
  dice(t, 4);
  const { body, desk } = wake([[2, 20, 104, 350, 40], CARD]), { crumbs } = body, drop = crumbs.drop.bind(crumbs), left = [];
  let before = [];
  crumbs.drop = (at, ...rest) => {
    assert.ok(before.some(cone => gapTo(at, cone) <= 0), 'it came from nowhere');
    assert.ok(body.depth(at) > 0, 'it was still a part of the body');
    left.push(at);
    drop(at, ...rest);
  };
  for (let frame = 0; frame < 300 * 60 || (!left.length && frame < 900 * 60); frame += 1) {
    const e = { ...desk.step(FRAME), flow: desk.t, voice: [0, 11, 0.12, 0], still: false, view: [0, 0, 1, 1] };
    before = Array.from({ length: body.count }, (_, k) => body.cones.slice(k * SIZE, k * SIZE + 7));
    body.step(FRAME, e);
    assert.ok(crumbs.all.every(scrap => desk.t - scrap.born < 12), 'a scrap never got home');
  }
  assert.ok(left.length > 0 && left.length < 7, `${left.length} were left in five minutes`);
});

test('the pattern runs in a ring with no seam: every speed fits it a whole number of times', () => {
  const ink = readFileSync(new URL('../goo/ink.js', import.meta.url), 'utf8');
  const loop = +ink.match(/LOOP = (\d+)/)[1], cells = +ink.match(/mod\(p,\s*(\d+)\.\)/)[1];
  const speeds = [...ink.matchAll(/uFlow\s*\*\s*([\d.]+)/g)].map(m => +m[1]);
  assert.ok(speeds.length > 5);
  const [wave] = speeds.filter(v => v > 1);
  for (const v of speeds.filter(v => v < 1)) assert.ok(Math.abs(((v * loop) / cells) % 1) < 1e-6, `${v}`);
  const turns = (wave * loop) / (2 * Math.PI);
  assert.ok(Math.abs(turns - Math.round(turns)) < 0.01, `${turns}`);
});

test('the snake, the spiral and the one that falls in from above keep all their lumps on the phone', t => {
  dice(t, 5);
  const { desk, step } = wake(), { STAY } = window.LilitTricks, LOBES = 22;
  for (let frame = 0; frame < 60; frame += 1) step();
  desk.windows = [{ id: 7, box: [0.05 * PHONE[0] * U, 0.6 * PHONE[1] * U, 0.95 * PHONE[0] * U, 0.8 * PHONE[1] * U] }];
  desk.perch = { id: 7, kind: 'sit', side: 'top', f: 0.5, out: 0.6 };
  desk.x = [PHONE[0] * U * 0.5, 0.6 * PHONE[1] * U - 250];
  for (const name of ['kiss', 'helix', 'visit', 'lift', 'clock', 'feast', 'bars', 'climb', 'hatch']) {
    const act = STAY[name](desk);
    assert.ok(act, `${name} finds no room`);
    for (let at = 0; at < act.life; at += 0.1) {
      const lumps = act.shape(at);
      assert.equal(lumps.length, LOBES, `${name} at ${at.toFixed(1)}`);
      assert.ok(lumps.flat().every(Number.isFinite) && lumps.every(q => q[2] > 0 && q[5] > 0), `${name} breaks at ${at.toFixed(1)}`);
    }
  }
});

test('held under a still finger it takes that for a wish, and not when it is poked or carried off', () => {
  const press = (frames, move) => {
    const { desk, step } = wake();
    for (let frame = 0; frame < 240 && (frame < 100 || desk.stage !== 'sit'); frame += 1) step();
    const at = desk.x.map(v => v / U);
    for (let frame = 0; frame < frames; frame += 1) {
      desk.feed({ p: [at[0] + move * frame, at[1]], b: 1, i: 0 });
      step();
    }
    desk.feed({ b: 0 });
    step();
    return desk;
  };
  const poked = press(6, 0), held = press(40, 0), carried = press(40, 4);
  assert.ok(!poked.kept && poked.touched);
  assert.ok(held.kept && !held.touched);
  assert.ok(!carried.kept);
});

test('what you asked for is played on the screen, wherever on the phone it sits', t => {
  dice(t, 13);
  const { desk, step } = wake(), { STAY } = window.LilitTricks, [w, h] = PHONE.map(v => v * U), EDGE = 60;
  for (let frame = 0; frame < 60; frame += 1) step();
  for (const place of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) {
    desk.x = place;
    for (const name of ['lift', 'clock', 'feast', 'bars', 'climb', 'hatch']) {
      const act = STAY[name](desk, undefined, undefined, '18:00');
      for (let at = 0.4; at < act.life; at += 0.05) {
        for (const [x, y, r] of act.shape(at)) assert.ok(x > -EDGE && x < w + EDGE && y > -EDGE && y < h + EDGE && Number.isFinite(r), `${name} leaves the screen at ${at.toFixed(2)}: ${x / U}, ${y / U}`);
        assert.ok((act.cords?.(at, () => [...desk.x]) ?? []).flatMap(q => [...q.a, ...q.b]).every(Number.isFinite), `${name} loses a cord at ${at.toFixed(2)}`);
      }
    }
  }
});

test('the clock stops at the hour he named', () => {
  const { desk, step } = wake(), R = 430;
  for (let frame = 0; frame < 60; frame += 1) step();
  desk.x = PHONE.map(v => (v * U) / 2);
  const act = window.LilitTricks.STAY.clock(desk, undefined, undefined, '18:00'), [minute, hour] = act.cords(1.5, () => desk.x);
  assert.ok(Math.abs(minute.b[0] - minute.a[0]) < R * 0.05 && minute.b[1] < minute.a[1], 'the long hand points up');
  assert.ok(Math.abs(hour.b[0] - hour.a[0]) < R * 0.05 && hour.b[1] > hour.a[1], 'the short one down');
});

test('thrown at the edge it goes over to the other screen when there is one, and comes back when it is called', t => {
  dice(t, 9);
  const { desk, step } = wake();
  for (let frame = 0; frame < 60; frame += 1) step();
  const thrown = () => { desk.stage = 'fly'; desk.since = desk.t; desk.x = [600, 900]; desk.v = [-9000, -2000]; for (let frame = 0; frame < 30; frame += 1) step(); };
  thrown();
  assert.ok(!desk.gone, 'with no other screen it bounces off the edge');
  desk.beyond = () => true;
  thrown();
  assert.ok(desk.gone);
  desk.out = desk.t;
  for (let frame = 0; frame < 120; frame += 1) step();
  assert.ok(!desk.gone);
});

test('it goes down through the window of the app, is gone from the desk, and comes up where it is let out', t => {
  let seed = 11;
  t.mock.method(Math, 'random', () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; });
  const { body, desk, step } = wake(), HOUSE = CARD[0];
  let at = null;
  for (let frame = 0; frame < 1200 && !at; frame += 1) { desk.sink(HOUSE, place => { at = place; }); step(); }
  assert.ok(at, 'it never got through');
  assert.equal(desk.topAt(at).id, HOUSE);
  desk.indoors = true;
  for (let frame = 0; frame < 30; frame += 1) step();
  assert.ok(body.box(0)[0] > PHONE[0] * U, 'a part of it is still on the desk');
  desk.rise(at);
  for (let frame = 0; frame < 240; frame += 1) step();
  assert.ok(desk.x[0] / U < PHONE[0] && desk.x[1] / U < PHONE[1], 'it did not come back');
  assert.ok(painted(body).every(Number.isFinite));
});

test('flung out of the app it flies on from that place at that speed', () => {
  const { body, desk, step } = wake();
  for (let frame = 0; frame < 60; frame += 1) step();
  desk.indoors = true;
  for (let frame = 0; frame < 30; frame += 1) step();
  desk.burst([100 * U, 400 * U], [900 * U, 0]);
  step();
  assert.equal(desk.stage, 'fly');
  for (let frame = 0; frame < 6; frame += 1) step();
  assert.ok(desk.x[0] > 150 * U && desk.x[0] < PHONE[0] * U, `it is at ${desk.x[0] / U}`);
  assert.ok(painted(body).every(Number.isFinite));
});

test('it can be born in one place while it lives in the other, and come in later', () => {
  const { body, desk, step } = wake();
  desk.indoors = true;
  for (let frame = 0; frame < 120; frame += 1) step();
  assert.ok(desk.gone);
  desk.rise([195 * U, 300 * U]);
  for (let frame = 0; frame < 30; frame += 1) step();
  assert.equal(desk.stage, 'dive');
  assert.ok(painted(body).every(Number.isFinite));
});

test('it lets itself down into an empty screen without a fright', () => {
  const { desk, step } = wake();
  const been = new Set();
  for (let frame = 0; frame < 90; frame += 1) { step(); been.add(desk.stage); }
  assert.ok(!been.has('shock'), [...been].join(' '));
  assert.ok(desk.x[1] > 0);
});

test('what held it while it crawled is not there again the next time it sets out', () => {
  const { desk, step } = wake(), crawls = f => {
    desk.go({ kind: 'sit', side: f < 0.5 ? 'left' : 'right', f, out: 0.6 }, 'crawl');
    for (let frame = 0; frame < 120 && desk.flow.cords.length < 2; frame += 1) step();
    return desk.flow.cords;
  };
  for (let frame = 0; frame < 100; frame += 1) step();
  assert.ok(crawls(0.95).length > 1);
  const back = desk.t;
  desk.recover();
  for (let frame = 0; frame < 100; frame += 1) step();
  desk.turn('sit');
  assert.ok(crawls(0.05).every(q => q.born >= back));
});

test('the cords of an act that is cut short are drawn in, they do not blink out', () => {
  const { body, desk, step } = wake();
  for (let frame = 0; frame < 100; frame += 1) step();
  const act = () => ({ life: 9, shape: () => body.lobes.map(l => [...l.x]), cords: () => [{ a: [...desk.x], b: [desk.x[0] + 900, desk.x[1]], w: 0.05 }] });
  desk.tricks.start('test', act());
  desk.turn('trick');
  for (let frame = 0; frame < 30; frame += 1) step();
  desk.turn('sit');
  assert.equal(body.waning.length, 1);
  step();
  assert.equal(body.waning.length, 1);
  for (let frame = 0; frame < 60; frame += 1) step();
  assert.equal(body.waning.length, 0);
});

test('from under a card that is gone it shows little by little', () => {
  const { body, desk, step } = wake();
  for (let frame = 0; frame < 100; frame += 1) step();
  for (const l of body.lobes) { l.low = new Set([CARD[0]]); l.sunk = l.sink = 1; }
  desk.feed({ w: [] });
  step();
  assert.ok(body.lobes.every(l => l.sunk > 0.8), 'it was there at once');
  for (let frame = 0; frame < 40; frame += 1) step();
  assert.ok(body.lobes.every(l => !l.sunk && !l.low.size));
  assert.equal(desk.depth.left.size, 0);
});
