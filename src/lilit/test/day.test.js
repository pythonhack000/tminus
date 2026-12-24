import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prayersOf } from '../day.js';
import { fmtTime } from '../data.js';

const NOON = Date.parse('2026-12-24T14:00:00+05:00');

test('the five prayers come in order, at Dushanbe hours, with the next one marked', () => {
  const { day, prayers } = prayersOf(['fajr'], NOON);
  assert.equal(day, '2026-12-24');
  assert.deepEqual(prayers.map(p => p.id), ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
  assert.ok(prayers.every((p, i) => !i || p.at > prayers[i - 1].at));
  assert.match(fmtTime(prayers[0].at), /^06:/);
  assert.match(fmtTime(prayers[1].at), /^12:/);
  assert.deepEqual(prayers.filter(p => p.next).map(p => p.id), ['asr']);
  assert.deepEqual(prayers.filter(p => p.done).map(p => p.id), ['fajr']);
});

test('after the last prayer nothing is next', () => {
  assert.equal(prayersOf([], Date.parse('2026-12-24T22:30:00+05:00')).prayers.some(p => p.next), false);
});
