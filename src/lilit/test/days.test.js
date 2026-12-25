import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysPlan } from '../days.js';

const NOW = Date.UTC(2026, 11, 25, 6), DAY = 864e5;
const at = days => new Date(NOW + days * DAY).toISOString();

test('work comes first, then waiting for people, then what is spare', () => {
  const p = daysPlan({ hours: 9.5, wait: 3, dl: at(8) }, NOW);
  assert.deepEqual([p.have, p.work, p.wait, p.spare, p.short], [8, 2, 3, 3, 0]);
});

test('when the days run out it says how many are missing', () => {
  const p = daysPlan({ hours: 26, dl: at(2) }, NOW);
  assert.deepEqual([p.have, p.work, p.short], [2, 6, 4]);
});

test('a closed one has no days, one without a deadline has only its work', () => {
  assert.equal(daysPlan({ hours: 5, dl: at(-1) }, NOW).have, 0);
  const p = daysPlan({ hours: 11 }, NOW);
  assert.deepEqual([p.have, p.work, p.short], [3, 3, 0]);
});

test('steps with a day of their own are marked, the ones past the deadline are not', () => {
  assert.deepEqual(daysPlan({ dl: at(40), marks: [NOW + 2.5 * DAY, NOW + 2.7 * DAY, NOW - DAY, NOW + 50 * DAY] }, NOW).due, [2, 0]);
});
