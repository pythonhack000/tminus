import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = globalThis;
globalThis.document = { addEventListener() {} };
for (const part of ['kit', 'size', 'goo', 'ink', 'grasp', 'twin', 'bud', 'tendril', 'whim', 'flow', 'wound', 'crumbs', 'seal', 'being', 'hands', 'letters', 'tricks', 'cheek', 'below', 'feats', 'rude', 'odd', 'helix', 'lure', 'roam', 'scrawl']) {
  await import(`../goo/${part}.js`);
}
const { DEEDS, deedOf } = await import('../goo/deeds.js');
const { BACK, BORED, POKED, SHAKEN, TWICE } = await import('../chatter.js');

test('every deed names numbers that exist and words it can write', () => {
  const { STAY } = window.LilitTricks, { WORDS } = window.LilitLetters;
  for (const [what, { acts = [], says }] of Object.entries(DEEDS)) {
    for (const name of acts) assert.ok(STAY[name], `${what}: there is no ${name}`);
    if (says) assert.ok(WORDS[says], `${what}: no words about ${says}`);
  }
});

const button = (looks, deed) => {
  const el = { dataset: { deed }, matches: list => list.split(',').some(one => looks.includes(one)) };
  return { closest: () => el };
};

test('a button is known by what it says it is, then by its looks', () => {
  assert.equal(deedOf(button([], 'copy')).what, 'copy');
  assert.equal(deedOf(button(['.vundo'])).what, 'undo');
  assert.equal(deedOf(button([])).what, undefined);
  assert.equal(deedOf(button(['.vword'])), null);
  assert.equal(deedOf({ closest: () => null }), null);
});

test('no line of hers is written twice', () => {
  const all = [POKED, TWICE, SHAKEN, BACK, ...Object.values(BORED)].flat();
  assert.equal(new Set(all).size, all.length);
});
