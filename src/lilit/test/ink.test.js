import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inkOf } from '../ink.js';

const rows = [{ x: 0, y: 10, w: 300 }, { x: 0, y: 30, w: 100 }];

test('each line gets its own share of the stroke, one after another', () => {
  const ink = inkOf(rows, 'Тренировка');
  assert.deepEqual([...new Set(ink.map(i => `${i.from}-${i.to}`))], ['0-0.75', '0.75-1']);
  assert.equal(ink.length, 6);
});

test('a line is crossed the same way every time, and two lines differently', () => {
  assert.deepEqual(inkOf(rows, 'Съёмка'), inkOf(rows, 'Съёмка'));
  assert.notEqual(inkOf(rows, 'Съёмка')[0].d, inkOf(rows, 'Бизнес')[0].d);
});

test('the stroke starts before the word and runs past it', () => {
  const [first] = inkOf([{ x: 20, y: 10, w: 200 }], 'x'), xs = first.d.match(/[ML](-?[\d.]+)/g).map(s => Number(s.slice(1)));
  assert.ok(xs[0] < 20 && xs.at(-1) > 220);
});

test('on big letters the hairs lie further apart, as with a thicker brush', () => {
  const apart = big => {
    const [top, , low] = inkOf([{ x: 0, y: 0, w: 300 }], 'x', big).map(i => i.d.match(/-?[\d.]+/g).map(Number)[1]);
    return low - top;
  };
  assert.ok(apart(2) > apart(1));
});
