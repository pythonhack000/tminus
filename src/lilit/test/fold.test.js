import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WHOLE, foldOf } from '../fold.js';

const SHEET = { left: 0, top: 100, width: 390, height: 744 };
const numbers = clip => clip.match(/-?[\d.]+/g).map(Number);
/** The part of the box the clip leaves, on the screen. */
const left = (box, { clip, x, y }) => {
  const [t, r, b, l] = numbers(clip);
  return { left: box.left + l + x, top: box.top + t + y, width: box.width - l - r, height: box.height - t - b };
};

test('a window folds exactly into the row it came from', () => {
  const row = { left: 16, top: 300, width: 358, height: 72 };
  const fold = foldOf(SHEET, row);
  assert.deepEqual(left(SHEET, fold), row);
  assert.deepEqual([fold.x, fold.y], [0, 0], 'the row lies inside, so nothing has to move');
});

test('it goes up to a button that lies above it', () => {
  const gear = { left: 334, top: 20, width: 40, height: 40 };
  const fold = foldOf(SHEET, gear);
  assert.deepEqual(left(SHEET, fold), gear);
  assert.equal(fold.y, -80);
});

test('a row wider than the window gives as much as fits, in its middle', () => {
  const fold = foldOf({ left: 300, top: 100, width: 560, height: 600 }, { left: 260, top: 200, width: 900, height: 80 });
  assert.deepEqual(left({ left: 300, top: 100, width: 560, height: 600 }, fold), { left: 430, top: 200, width: 560, height: 80 });
});

test('both ends have as many numbers, so that one turns into the other', () => {
  assert.equal(numbers(WHOLE).length, numbers(foldOf(SHEET, SHEET).clip).length);
});
