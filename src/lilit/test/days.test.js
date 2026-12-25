import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysPlan } from '../days.js';

const NOW = Date.UTC(2026, 11, 25, 6), DAY = 864e5;
const at = days => new Date(NOW + days * DAY).toISOString();
const row = p => p.cells.map(c => c[0]).join('');

test('work comes first, then waiting for people, then what is spare', () => {
  const p = daysPlan({ hours: 9.5, wait: 3, dl: at(8) }, NOW);
  assert.deepEqual(p.cells, ['work', 'work', 'wait', 'wait', 'wait', 'free', 'free', 'free']);
  assert.deepEqual([p.work, p.wait, p.spare, p.short], [2, 3, 3, 0]);
});

test('when the days run out it says how many are missing', () => {
  const p = daysPlan({ hours: 26, dl: at(2) }, NOW);
  assert.deepEqual([p.cells.length, p.work, p.short], [2, 6, 4]);
});

test('a closed one has no days, one without a deadline has only its work', () => {
  assert.equal(daysPlan({ hours: 5, dl: at(-1) }, NOW).cells.length, 0);
  assert.deepEqual([row(daysPlan({ hours: 11 }, NOW)), daysPlan({ hours: 11 }, NOW).short], ['www', 0]);
});

test('a far deadline folds its tail into a number, and steps with a day of their own are marked', () => {
  const p = daysPlan({ dl: at(40), marks: [NOW + 2.5 * DAY, NOW - DAY] }, NOW);
  assert.deepEqual([p.cells.length, p.more, row(p).slice(0, 4)], [28, 12, 'dfdf']);
});
