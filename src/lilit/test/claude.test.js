import assert from 'node:assert/strict';
import { test } from 'node:test';
import { byDay, didOf, namesOf } from '../claude.js';

const NOW = Date.parse('2026-12-25T12:00:00+05:00'), H = 36e5, D = 24 * H;
const track = { id: 'o1', t: 'RC Trust', log: [{ at: NOW - 2 * H, t: 'Собрал CV' }, { at: NOW - 40 * D, t: 'Старое' }] };
const project = { id: 'i1', t: 'Касса', project: 'pos', state: 'Приём оплаты работает', at: NOW - D };

test('steps he closed and the state of projects stand in one list, the latest first', () => {
  const did = didOf({ tracks: [track], ideas: [project, { id: 'i2', t: 'Мысль', at: NOW }] }, NOW);
  assert.deepEqual(did.map(d => [d.of, d.what]), [['RC Trust', 'Собрал CV'], ['Касса', 'Приём оплаты работает']]);
  assert.equal(did[1].to.id, 'i1');
});

test('days are called by name while they are near', () => {
  const days = byDay(didOf({ tracks: [track], ideas: [project, { ...project, id: 'i3', at: NOW - 3 * D }] }, NOW), NOW);
  assert.deepEqual(days.map(d => d.name), ['Сегодня', 'Вчера', '22 дек']);
});

test('a study names ideas, finds and one that is gone', () => {
  assert.deepEqual(namesOf({ ideas: ['a', 'b', 'c'] }, { ideas: [{ id: 'a', t: 'Мойка' }], finds: [{ id: 'b', t: 'Торты' }] }), ['Мойка', 'Торты', 'убранная идея']);
});
