import test from 'node:test';
import assert from 'node:assert/strict';
import { TALL, byKind, pressed } from '../pile.js';

const heightOf = ({ gap, rows }) => rows.reduce((a, h) => a + h, gap * (rows.length - 1));

test('a few things of the day all stand at full height', () => {
  for (const n of [1, 3, 5]) assert.ok(pressed(n).rows.every(h => h === TALL));
});

test('a big day fits the same room, every thing is seen, the fresh one is whole', () => {
  const room = heightOf(pressed(5)) + 6;
  for (const n of [6, 9, 16, 24, 60]) {
    const { rows } = pressed(n);
    assert.equal(rows.length, n);
    assert.equal(rows[0], TALL);
    assert.ok(rows.every((h, i) => h > 1 && h <= (rows[i - 1] ?? TALL)), `${n}: ${rows}`);
    assert.ok(Math.abs(heightOf(pressed(n)) - room) < 0.1, `${n}: ${heightOf(pressed(n))}`);
  }
});

test('the day is told by kinds, the same words once', () => {
  const s = (kind, title = null) => ({ kind, title });
  assert.deepEqual(byKind([s('own', 'Умыться'), s('body'), s('own', 'Книга'), s('body'), s('own', 'Умыться')], k => (k === 'body' ? 'Тело' : k)),
    [{ kind: 'own', words: ['Умыться, 2', 'Книга'] }, { kind: 'body', words: ['Тело, 2'] }]);
});
