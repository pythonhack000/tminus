import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
for (const part of ['kit', 'size', 'goo', 'ink', 'grasp', 'twin', 'bud', 'tendril', 'whim', 'flow', 'wound', 'crumbs', 'seal', 'being', 'hands', 'letters', 'tricks', 'cheek', 'below', 'feats', 'rude', 'odd', 'helix', 'chores', 'lure', 'roam', 'scrawl', 'glue', 'dive', 'depth', 'meet', 'fetch', 'pass', 'ferry', 'desk', 'door']) {
  await import(`../goo/${part}.js`);
}
const { Show } = await import('../goo/show.js');
const { Being } = window.LilitBeing, { Desk } = window.LilitDesk, { SIZE } = window.LilitGoo, { N, lump } = window.LilitTricks.tools;

const FRAME = 1 / 60;
const OTHER = [1, 13, 120, 394, 80], CARD = [2, 13, 380, 394, 120];
const rect = (left, top, width, height) => ({ left, top, width, height });

/** Its life in the app without a page: the card turns up in the frame after the place has been opened. */
function live(seconds, { torn = false, busy = false, turnsUp = true } = {}) {
  const body = new Being(), desk = new Desk(body), said = { opened: 0, openedAt: 0, squeezed: 0 }, voice = [0, 11, 0.12, 0];
  desk.feed({ s: [420, 715], top: 0, w: [OTHER], full: false, finger: true, b: 0, p: null, i: 9, k: 99 });
  const step = () => {
    body.step(FRAME, { ...desk.step(FRAME), flow: desk.t, voice, still: false, view: [0, 0, 1, 1] });
    assert.ok(body.cones.subarray(0, body.count * SIZE).every(Number.isFinite), 'a number is lost');
  };
  for (let n = 0; n < 240; n += 1) step();
  if (torn) body.act('tear');
  if (busy) {
    const at = [...desk.x];
    desk.tricks.start('endless', { life: 60, shape: t => lump(at, N, t) });
    desk.turn('trick');
  }
  const card = { isConnected: true, scrollIntoView() {}, animate() { said.squeezed += 1; } }, born = desk.t;
  const show = new Show(
    { desk, root: { getBoundingClientRect: () => rect(0, 0, 420, 715) }, id: () => CARD[0], look() {} },
    {
      tab: { getBoundingClientRect: () => rect(130, 640, 60, 60) },
      find: () => (said.opened && turnsUp ? card : null),
      open: () => { said.opened += 1; said.openedAt = desk.t - born; if (turnsUp) desk.feed({ w: [OTHER, CARD] }); },
    },
  );
  let going = true;
  for (let n = 0; n < seconds / FRAME; n += 1) { if (going) going = show.mind(); desk.rush = going; step(); }
  return { ...said, going };
}

test('a poke opens the place once, and the card that lies there is squeezed once', () => {
  for (let n = 0; n < 6; n += 1) {
    const { opened, openedAt, squeezed, going } = live(10);
    assert.deepEqual([opened, squeezed, going], [1, 1, false]);
    assert.ok(openedAt < 2.6, `it took ${openedAt} s to open`);
  }
});

test('in pieces it cannot pull at anything, and the place opens all the same', () => {
  const { opened, openedAt } = live(10, { torn: true });
  assert.equal(opened, 1);
  assert.ok(openedAt < 2.6, `it took ${openedAt} s to open`);
});

test('caught in the middle of a long number, it breaks off and squeezes the card', () => {
  const { opened, squeezed, going } = live(10, { busy: true });
  assert.deepEqual([opened, squeezed, going], [1, 1, false]);
});

test('a card that never turns up is not waited for', () => {
  const { opened, squeezed, going } = live(5, { turnsUp: false });
  assert.deepEqual([opened, squeezed, going], [1, 0, false]);
});
