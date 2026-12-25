import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cutsOf, lagOf } from '../turn.js';

test('the wave starts at the finger and reaches the far end last', () => {
  const lags = [800, 600, 300, 0].map(y => lagOf(y, 800, 800));
  assert.deepEqual(lags, [0, 50, 125, 200]);
});

test('a finger nobody has put down yet counts as the bottom, where the tabs are', () => {
  assert.equal(lagOf(800, Infinity, 800), 0);
  assert.equal(lagOf(0, Infinity, 800), 200);
});

test('the edge uncovers the new row exactly where it covers the old one', () => {
  const row = { left: 100, right: 300 }, frame = { left: 0, right: 400 };
  const insets = cuts => cuts.map(c => c.clipPath.match(/-?\d+(?=px)/g).map(Number)).map(([, right, , left]) => [row.left + left, row.right - right]);
  assert.deepEqual(insets(cutsOf(row, frame, true, true)).map(([left]) => left), [0, 400]);
  assert.deepEqual(insets(cutsOf(row, frame, true, false)).map(([, right]) => right), [0, 400]);
  assert.deepEqual(insets(cutsOf(row, frame, false, true)).map(([, right]) => right), [400, 0]);
  assert.deepEqual(insets(cutsOf(row, frame, false, false)).map(([left]) => left), [400, 0]);
});
