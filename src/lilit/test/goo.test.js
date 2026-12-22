import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
for (const part of ['kit', 'size', 'goo', 'ink', 'grasp', 'twin', 'bud', 'tendril', 'whim', 'flow', 'being', 'hands', 'tricks', 'cheek', 'glue', 'desk']) {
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
