import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flowOf, monthsOf } from '../flow.js';

const IN = [
  { date: '2026-12-08', stream: 'Swarm', tjs: 1500 }, { date: '2026-12-14', stream: 'Призы', tjs: 500 },
  { date: '2026-12-20', stream: 'Призы', tjs: null, raw: '10 EUR' }, { date: '2026-10-02', stream: 'Работа', tjs: 700 },
];

test('the months run from the first income to now, empty ones included', () => {
  assert.deepEqual(monthsOf(IN, '2026-12-25').map(m => [m.id, m.total]), [['2026-10', 700], ['2026-11', 0], ['2026-12', 2000]]);
  assert.deepEqual(monthsOf([], '2027-01-05').map(m => m.id), ['2027-01']);
  assert.deepEqual(monthsOf([{ date: '2025-01-01', tjs: 1 }], '2027-01-05').length, 6);
});

test('what came in equals what was put away and what is left', () => {
  const f = flowOf(IN, '2026-12', ['Swarm', 'Призы', 'Работа'], 800);
  assert.deepEqual([f.total, f.unrated.length, f.sources.map(s => s.id)], [2000, 1, ['Swarm', 'Призы']]);
  assert.deepEqual([f.invested, f.left], [800, 1200]);
});

test('an income of a kind the form does not offer is still counted', () => {
  const { sources, total } = flowOf([...IN, { date: '2026-12-01', stream: 'Прочее', tjs: 50 }], '2026-12', ['Swarm', 'Призы'], 0);
  assert.equal(sources.reduce((a, s) => a + s.v, 0), total);
});

test('more put away than came in leaves nothing in hand', () => {
  const { invested, left } = flowOf(IN, '2026-12', ['Swarm', 'Призы'], 9000);
  assert.deepEqual([invested, left], [2000, 0]);
});
