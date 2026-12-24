import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bestDay, groupOf, monthsIn, weeksIn, weights } from '../heap.js';

const on = (day, kind = 'step') => ({ day, kind });

test('the weeks of a month are cut at its edges and lose no day', () => {
  const weeks = weeksIn('2026-12-01', '2027-01-01', [on('2026-12-01'), on('2026-12-06'), on('2026-12-07'), on('2026-12-31')]);
  assert.deepEqual(weeks.map(w => [w.from.slice(8), w.until.slice(8), w.scenes.length]), [['01', '07', 2], ['07', '14', 1], ['14', '21', 0], ['21', '28', 0], ['28', '01', 1]]);
});

test('a year has twelve towers', () => {
  const year = monthsIn('2026', [on('2026-11-30'), on('2026-12-01'), on('2025-12-01')]);
  assert.equal(year.length, 12);
  assert.deepEqual(year.slice(10).map(m => m.scenes.length), [1, 1]);
});

test('the best day has more than one thing done, and of two equal ones it is the later', () => {
  assert.equal(bestDay([on('2026-12-01')]), null);
  assert.deepEqual(bestDay(['2026-12-01', '2026-12-01', '2026-12-03', '2026-12-03', '2026-12-04'].map(d => on(d))), { day: '2026-12-03', n: 2 });
});

test('five prayers weigh as much as one thing done', () => {
  const all = weights([on('2026-12-01'), on('2026-12-01', 'work'), on('2026-12-02', 'body')], 20);
  assert.deepEqual(all.map(g => [g.id, g.n]), [['pray', 20], ['work', 2], ['body', 1]]);
  assert.equal(all[0].size, 1);
});

test('every kind of scene has a group', () => {
  for (const kind of ['step', 'work', 'post', 'sent', 'won', 'idea', 'body', 'film', 'biz', 'money', 'own', 'pray']) assert.ok(groupOf(kind), kind);
});
