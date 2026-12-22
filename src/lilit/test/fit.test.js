import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backAt, verdict } from '../fit.js';

const NOW = Date.UTC(2026, 11, 22, 10, 0);
const DAY = 864e5;

test('an opportunity with no deadline gets no pick and no hours', () => {
  const v = verdict({ cat: 'hack', dl: null }, NOW);
  assert.equal(v.v, null);
  assert.match(v.why, /^Срока нет/);
  assert.doesNotMatch(v.why, /\d/);
  assert.equal(backAt({ cat: 'hack', dl: null }, NOW), NOW + 3 * DAY);
});

test('a deadline that has passed is a no, a far one comes back later', () => {
  assert.equal(verdict({ cat: 'hack', dl: new Date(NOW - DAY).toISOString() }, NOW).v, 'no');
  assert.equal(verdict({ cat: 'hack', dl: new Date(NOW + 60 * DAY).toISOString() }, NOW).v, 'later');
});
