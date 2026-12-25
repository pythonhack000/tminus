import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prayersOf, shortDay } from '../day.js';
import { fmtTime } from '../data.js';

const NOON = Date.parse('2026-12-24T14:00:00+05:00');

test('the five prayers come in order, at Dushanbe hours', () => {
  const { day, prayers } = prayersOf(['fajr'], NOON);
  assert.equal(day, '2026-12-24');
  assert.deepEqual(prayers.map(p => p.id), ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']);
  assert.ok(prayers.every((p, i) => !i || p.at > prayers[i - 1].at));
  assert.match(fmtTime(prayers[0].at), /^06:/);
  assert.match(fmtTime(prayers[1].at), /^12:/);
  assert.deepEqual(prayers.filter(p => p.done).map(p => p.id), ['fajr']);
});

const at = clock => Date.parse(`2026-12-24T${clock}:00+05:00`);
const states = (marks, clock) => prayersOf(marks, at(clock)).prayers.map(p => p.state).join(' ');

test('the one whose time goes on stays current until its time is over, marked or not', () => {
  assert.equal(states(['fajr'], '16:00'), 'done missed now ahead ahead');
  assert.equal(prayersOf(['fajr'], at('16:00')).current.id, 'asr');
  assert.equal(states(['fajr', 'asr'], '16:00'), 'done missed done ahead ahead');
});

test('between sunrise and noon nothing goes on, and the next one is named', () => {
  const { current, next } = prayersOf([], at('10:00'));
  assert.equal(current, null);
  assert.equal(next.id, 'dhuhr');
});

test('late in the evening the next one is tomorrow morning', () => {
  const { current, next } = prayersOf([], at('22:00'));
  assert.equal(current.id, 'isha');
  assert.equal(next.id, 'fajr');
  assert.ok(next.at > at('23:59'));
});

test('a folded day keeps the three nearest things and those being crossed out', () => {
  const t = (id, at = null, skipped = false) => ({ id, at, skipped });
  const tasks = [t('old', 100), t('a'), t('waved', null, true), t('b'), t('held', 900), t('c'), t('d')];
  assert.deepEqual(shortDay(tasks, ['held']).map(x => x.id), ['a', 'b', 'held', 'c']);
});
