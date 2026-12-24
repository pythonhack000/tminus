import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
for (const part of ['kit', 'size', 'goo', 'ink', 'grasp', 'twin', 'bud', 'tendril', 'whim', 'flow', 'wound', 'crumbs', 'seal', 'being', 'hands', 'letters', 'tricks', 'cheek', 'below', 'feats', 'rude', 'odd', 'helix', 'chores', 'lure', 'roam', 'scrawl', 'glue', 'dive', 'depth', 'meet', 'fetch', 'pass', 'ferry', 'desk', 'door', 'tongue', 'stage']) {
  await import(`../goo/${part}.js`);
}
const { Pocket } = await import('../goo/pocket.js');
const { DEEDS } = await import('../goo/deeds.js');
const { Being } = window.LilitBeing, { Desk } = window.LilitDesk;

const FRAME = 1 / 60;
const PLATE = [1, 13, 80, 394, 70], CARD = [2, 13, 260, 394, 300], VERBS = [3, 13, 640, 394, 56];
const RIGHT = [...DEEDS.right.acts, 'word'];

/** Seconds from a swipe to the right until its answer begins, with a line of hers up; null when there is none. */
function answered(before) {
  const body = new Being(), desk = new Desk(body), voice = [0, 11, 0.12, 0];
  const pocket = Object.assign(Object.create(Pocket.prototype), { desk, stage: { voice }, speech: [], next: 0, wish: null, muted: false, door: { shut: false }, lined: true, plate: PLATE[0] });
  desk.feed({ s: [420, 715], top: 0, w: [PLATE, CARD, VERBS], full: false, finger: true, b: 0, p: null, i: 9, k: 99 });
  const step = () => { body.step(FRAME, { ...desk.step(FRAME), flow: desk.t, voice, still: false, view: [0, 0, 1, 1] }); };
  for (let n = 0; n < 300; n += 1) step();
  before(desk, body, step);
  const born = desk.t;
  pocket.tease('right');
  pocket.say('Взял. Теперь не забудь, что оно существует, гений.', 2);
  pocket.plate = PLATE[0];
  for (let n = 0; n < 8 / FRAME; n += 1) {
    pocket.talk();
    pocket.act();
    if (desk.stage === 'trick' && RIGHT.includes(desk.tricks.name) && desk.t - born < 7) return desk.t - born;
    step();
  }
  return null;
}
const most = (times, seconds) => times.filter(at => at !== null && at <= seconds).length / times.length;
const runs = (n, before) => Array.from({ length: n }, () => answered(before));

test('it answers a swipe before it goes to listen to her line', () => {
  const times = runs(12, () => {});
  assert.ok(most(times, 2) > 0.9, `answers after ${times}`);
});

test('it breaks off a number for the answer', () => {
  const times = runs(12, (desk, body, step) => {
    while (!desk.tricks.play({ name: 'knead' })) step();
    desk.turn('trick');
  });
  assert.ok(most(times, 2) > 0.9, `answers after ${times}`);
});

test('in pieces it comes together first and then answers', () => {
  const times = runs(12, (desk, body) => body.act('tear'));
  assert.ok(most(times, 4) > 0.9, `answers after ${times}`);
});
