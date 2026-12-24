import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
for (const part of ['kit', 'size', 'goo', 'ink', 'grasp', 'twin', 'bud', 'tendril', 'whim', 'flow', 'wound', 'crumbs', 'seal', 'being', 'hands', 'letters', 'tricks', 'cheek', 'below', 'feats', 'rude', 'odd', 'helix', 'chores', 'lure', 'roam', 'scrawl', 'glue', 'dive', 'depth', 'meet', 'fetch', 'pass', 'ferry', 'desk', 'door']) {
  await import(`../goo/${part}.js`);
}
const { cross, struck } = await import('../goo/cross.js');
const { pulled, tug } = await import('../goo/tug.js');

const BODY = { x: [900, 120] };
const STEP = 1 / 60;
const frames = act => Array.from({ length: Math.ceil(act.life / STEP) + 1 }, (_, i) => i * STEP);

test('the stroke only grows, from the first letter to the last, and is whole when it counts as done', () => {
  const drawn = [], act = cross(BODY, { at: part => [20 + 200 * part, 300], put: part => drawn.push(part), landed() {} });
  for (const t of frames(act)) act.cords(t);
  assert.equal(drawn[0], 0);
  assert.ok(drawn.every((part, i) => !i || part >= drawn[i - 1]));
  assert.equal(struck(act.deed[0]), 1);
  assert.equal(act.cords(act.life).length, 0, 'the arm is home at the end');
});

test('the headline is let go of at once and never pulled further than it can go', () => {
  let last = null;
  const act = tug(BODY, { at: pull => [40, 160 - 28 * pull], put: pull => { last = pull; }, landed() {} });
  for (const t of frames(act)) {
    assert.ok(pulled(t) >= 0 && pulled(t) <= 1, `at ${t}`);
    act.cords(t);
  }
  assert.equal(last, 1, 'it is at its furthest when it slips');
  assert.equal(pulled(act.deed[0]), 0);
});

test('a hand has a lobe for every joint and stays on the screen', () => {
  const [x0, y0, x1, y1] = [0, 0, 390, 844].map(v => v * window.LilitDesk.U);
  for (const x of [[200, 400], [15000, 400], [2000, 30000]]) {
    const desk = { x, screen: [x0, y0, x1, y1], perch: { kind: 'sit', side: 'top' } };
    for (const name of ['bird', 'crank']) {
      const act = window.LilitTricks.STAY[name](desk);
      if (!act) continue;
      for (const t of frames(act)) {
        const lobes = act.shape(t);
        assert.equal(lobes.length, 22);
        for (const [a, b, , p, q] of lobes) assert.ok(Math.min(a, p) > x0 && Math.max(a, p) < x1 && Math.min(b, q) > y0 && Math.max(b, q) < y1, `${name} at ${t.toFixed(2)}`);
      }
    }
  }
});
