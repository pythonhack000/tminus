import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nowOf } from '../now.js';

const NOW = Date.parse('2026-12-23T10:00:00+05:00'), HOUR = 36e5, DAY = 24 * HOUR;
const dl = hours => new Date(NOW + hours * HOUR).toISOString();
const track = (id, more) => ({ id, t: `Заявка ${id}`, stage: 1, dl: null, steps: [['Репозиторий', true], ['Видео', false]], log: [], ...more });
const EMPTY = { tracks: [], opps: [], decided: [], later: {}, ideas: [], finds: [], notes: [], play: [], incomes: [], drafts: [], week: [], stats: { waiting: 0 } };
const see = st => nowOf({ ...EMPTY, ...st }, NOW);

test('the hottest thing leads and the rest that burns follows', () => {
  const { hot } = see({ tracks: [track('b', { dl: dl(50) }), track('a', { dl: dl(5) })] });
  assert.deepEqual(hot.map(h => h.id), ['a', 'b']);
  assert.equal(hot[0].left, '5 ч 00 м');
  assert.deepEqual(hot.map(h => h.big), ['5 часов', '2 дня']);
});

test('what can still be saved leads, what is already missed goes under it', () => {
  const ideas = [{ id: 'i', t: 'Торты', st: 'строю', next: 'Спросить пекарню', due: NOW - DAY }];
  assert.deepEqual(see({ ideas, tracks: [track('b', { dl: dl(50) }), track('a', { dl: dl(5) })] }).hot.map(h => h.id), ['a', 'i', 'b']);
  assert.deepEqual(see({ ideas }).hot.map(h => h.id), ['i']);
});

test('when nothing burns the nearest deadline still leads, and with no deadlines there is nothing to lead with', () => {
  assert.deepEqual(see({ tracks: [track('far', { dl: dl(60 * 24) }), track('farther', { dl: dl(90 * 24) })] }).hot.map(h => h.id), ['far']);
  assert.deepEqual(see({ tracks: [track('x')] }).hot, []);
});

test('what sessions did shows newest first, with who is at it right now', () => {
  const { doing } = see({ tracks: [
    track('old', { now: 'Демо', nowAt: NOW - 5 * HOUR }), track('live', { now: 'Режу видео', nowAt: NOW - 6e4 }),
    track('stale', { now: 'Начал', nowAt: NOW - 9 * DAY }), track('over', { now: 'Сдал', nowAt: NOW - 6e4, result: { won: false } }),
  ] });
  assert.deepEqual(doing.map(d => [d.id, d.live]), [['live', true], ['old', false]]);
});

test('applications wait for their results by date, and those with no date are only counted', () => {
  const { waiting, silent } = see({ tracks: [
    track('later', { stage: 3, resultsAt: NOW + 3 * DAY }), track('none', { stage: 3 }), track('late', { stage: 3, resultsAt: NOW - DAY }),
    track('today', { stage: 3, resultsAt: NOW + 6 * HOUR }), track('open', { stage: 1, resultsAt: NOW }),
  ] });
  assert.deepEqual(waiting.map(w => [w.id, w.late]), [['late', true], ['today', false], ['later', false]]);
  assert.equal(silent, 1);
});

test('a card he has not decided on does not burn, it lies in the stack', () => {
  assert.deepEqual(see({ opps: [{ id: 'ctf', t: 'CTF', dl: dl(60) }] }).hot, []);
});
