import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byParts, prayersOf, shortDay } from '../day.js';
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

test('after a prayer the set of that prayer waits, until it is done or the next one is due', () => {
  const set = (marks, clock) => prayersOf(marks, at(clock)).set;
  assert.equal(set([], '16:00'), null);
  assert.equal(set(['fajr', 'asr'], '16:00'), 'asr');
  assert.equal(set(['fajr', 'asr', 'asr+'], '16:00'), null);
  assert.equal(set(['fajr'], '10:00'), 'fajr');
  assert.equal(set(['fajr'], '13:00'), null);
  assert.equal(prayersOf(['asr+'], at('16:00')).prayers.find(p => p.id === 'asr').moved, true);
});

const thing = (id, from, at = null, skipped = false) => ({ id, from, place: `p${from}`, at, skipped });
const DAY = [thing('wash', 1), thing('old', 1, 100), thing('essay', 5), thing('gym', 8), thing('waved', 8, null, true), thing('held', 8, 900), thing('book', 9)];
const short = (held, start) => shortDay(DAY, held, start).map(x => x.id);

test('a folded day starts from the part that goes on, then what hangs from the nearest hours, then what is ahead', () => {
  assert.deepEqual(short([], 8), ['gym', 'essay', 'wash']);
  assert.deepEqual(short([], 5), ['essay', 'wash', 'gym']);
  assert.deepEqual(short([], 0), ['wash', 'essay', 'gym']);
});

test('a morning he slept through stands first until asr, and leaves a row to what goes on', () => {
  const day = [thing('wash', 1), thing('train', 1), thing('call', 1), thing('essay', 5), thing('letter', 5)].map(t => ({ ...t, place: t.from === 1 ? 'fajr' : 'desk' }));
  const ids = (dawn, tasks = day) => shortDay(tasks, [], 5, dawn).map(x => x.id);
  assert.deepEqual(ids(true), ['wash', 'train', 'essay']);
  assert.deepEqual(ids(false), ['essay', 'letter', 'wash']);
  assert.deepEqual(ids(true, day.map(t => (t.place === 'fajr' ? { ...t, at: 100 } : t))), ['essay', 'letter']);
});

test('what is being crossed out stays in its place', () => {
  assert.deepEqual(short(['held'], 8), ['gym', 'held', 'essay', 'wash']);
});

test('every part of the day is named once, before its things', () => {
  assert.deepEqual(byParts(DAY).map(x => x.id), ['part:p1', 'wash', 'old', 'part:p5', 'essay', 'part:p8', 'gym', 'waved', 'held', 'part:p9', 'book']);
});
