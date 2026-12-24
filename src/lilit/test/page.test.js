import { test } from 'node:test';
import assert from 'node:assert/strict';
import { covered, filled } from '../goo/page.js';

const line = (left, top, right, bottom) => ({ left, top, right, bottom });

test('a place with nothing written on it is free, one in the middle of the text is not', () => {
  const text = [line(0, 100, 300, 140)];
  assert.equal(covered(text, [150, 300], 30), 0);
  assert.equal(covered(text, [150, 120], 15), 1);
  const half = covered(text, [150, 140], 30);
  assert.ok(half > 0.3 && half < 0.7, `${half}`);
});

test('the part of a box that is written over is counted by area, and only inside of the box', () => {
  assert.equal(filled([line(0, 0, 50, 100)], [0, 0, 100, 100]), 0.5);
  assert.equal(filled([line(-100, 0, 0, 100), line(0, 120, 100, 200)], [0, 0, 100, 100]), 0);
});
