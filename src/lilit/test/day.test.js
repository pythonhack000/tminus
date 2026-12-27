import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byParts, gather, prayersOf, shortDay } from '../day.js';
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
const short = (held, tasks = DAY) => shortDay(tasks, held).map(x => x.id);

test('a folded day starts from the first thing not done since dawn, whatever the hour', () => {
  assert.deepEqual(short([]), ['wash', 'essay', 'gym']);
  assert.deepEqual(short([], DAY.map(t => (t.id === 'wash' ? { ...t, at: 100 } : t))), ['essay', 'gym', 'book']);
});

test('what is being crossed out stays in its place', () => {
  assert.deepEqual(short(['held']), ['wash', 'essay', 'gym', 'held']);
});

test('every part of the day is named once, before its things', () => {
  assert.deepEqual(byParts(DAY).map(x => x.id), ['part:p1', 'wash', 'old', 'part:p5', 'essay', 'part:p8', 'gym', 'waved', 'held', 'part:p9', 'book']);
});

const DESK = [
  thing('wash', 1), { ...thing('letter', 5), kind: 'step' }, { ...thing('referee', 5, 700), kind: 'step' }, { ...thing('search', 5), kind: 'pick' },
  { ...thing('client', 5), kind: 'biz' }, { ...thing('gym', 8), kind: 'own' },
];

test('applications he has begun and the search for a new one are one thing of the day', () => {
  const day = gather(DESK), send = day.find(x => x.lines);
  assert.deepEqual(day.map(x => x.id), ['wash', 'send', 'client', 'gym']);
  assert.deepEqual(send.lines.map(x => x.id), ['letter', 'referee', 'search']);
  assert.equal(send.at, null);
  assert.equal(send.place, 'p5');
});

test('it is closed by its last line, and waved away only as a whole', () => {
  const send = lines => gather(DESK.map(x => (x.kind === 'step' || x.kind === 'pick' ? { ...x, ...lines(x) } : x))).find(x => x.lines);
  assert.equal(send(x => ({ at: x.at ?? 900 })).at, 900);
  assert.equal(send(x => (x.at === null ? { skipped: true } : {})).at, 700);
  assert.deepEqual([send(() => ({ at: null, skipped: true })).at, send(() => ({ at: null, skipped: true })).skipped], [null, true]);
});

test('one application alone stands as it is', () => {
  const alone = DESK.filter(x => x.id !== 'referee' && x.id !== 'search');
  assert.deepEqual(gather(alone), alone);
});

test('a folded day counts it once and keeps it while a line inside is being crossed out', () => {
  assert.deepEqual(short([], gather(DESK)), ['wash', 'send', 'client']);
  const over = gather(DESK.map(x => (x.kind === 'step' || x.kind === 'pick' ? { ...x, at: 900 } : x)));
  assert.deepEqual(short(['search'], over), ['wash', 'send', 'client', 'gym']);
});
