import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
for (const part of ['kit', 'size', 'goo', 'ink', 'grasp', 'twin', 'bud', 'tendril', 'whim', 'flow', 'wound', 'crumbs', 'seal', 'being', 'hands', 'letters', 'tricks', 'cheek', 'below', 'feats', 'rude', 'odd', 'helix', 'chores', 'lure', 'roam', 'scrawl', 'glue', 'dive', 'depth', 'meet', 'fetch', 'pass', 'ferry', 'desk', 'door']) {
  await import(`../goo/${part}.js`);
}
const { carry, frameAt } = await import('../goo/carry.js');

const FROM = [300, 420], TO = [190, 700], HOME = [320, 40];

test('the frame stays on the button until the arm is there', () => {
  assert.deepEqual(frameAt(FROM, TO, HOME, 0), FROM);
  assert.deepEqual(frameAt(FROM, TO, HOME, 0.19), FROM);
});

test('the frame ends exactly in its day and does not move after that', () => {
  for (const t of [0.68, 0.8, 2]) frameAt(FROM, TO, HOME, t).forEach((v, k) => assert.ok(Math.abs(v - TO[k]) < 1e-9));
});

test('the frame never jumps on the way', () => {
  const STEP = 1 / 120, FASTEST = 40;
  for (let t = STEP; t < 1; t += STEP) {
    const [a, b] = [frameAt(FROM, TO, HOME, t - STEP), frameAt(FROM, TO, HOME, t)];
    assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) < FASTEST, `at ${t}`);
  }
});

test('the arm lets go once the frame has landed and is home at the end', () => {
  const moved = [];
  const act = carry({ x: [900, 120] }, { from: FROM, to: TO, put: at => moved.push(at), landed: () => {} });
  assert.equal(act.deed[0], 0.68);
  assert.ok(act.cords(0.4).length > 0);
  assert.equal(act.cords(act.life).length, 0);
  assert.deepEqual(moved.at(-1).map(Math.round), TO);
});
