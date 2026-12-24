import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arms, flowOf, monthsOf } from '../river.js';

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
  assert.deepEqual(f.outlets, [{ id: 'invest', v: 800 }, { id: 'left', v: 1200 }]);
});

test('an income of a kind the form does not offer still flows in', () => {
  const { sources, total } = flowOf([...IN, { date: '2026-12-01', stream: 'Прочее', tjs: 50 }], '2026-12', ['Swarm', 'Призы'], 0);
  assert.equal(sources.reduce((a, s) => a + s.v, 0), total);
});

test('more put away than came in leaves nothing in hand', () => {
  assert.deepEqual(flowOf(IN, '2026-12', ['Swarm', 'Призы'], 9000).outlets, [{ id: 'invest', v: 2000 }]);
  assert.deepEqual(flowOf(IN, '2026-11', ['Swarm'], 0).outlets, []);
});

test('at the river bed the arms touch and fill it whole', () => {
  const [a, b] = arms([{ id: 'a', v: 3 }, { id: 'b', v: 1 }], 60, true).map(p => p.d.match(/ (\S+) 60L(\S+) 60/).slice(1).map(Number));
  assert.deepEqual([a[0], a[1], b[0], b[1]], [30, 240, 240, 310]);
});
