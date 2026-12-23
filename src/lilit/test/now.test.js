import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nowOf } from '../now.js';

const NOW = Date.parse('2026-12-23T10:00:00+05:00'), HOUR = 36e5, DAY = 24 * HOUR;
const dl = hours => new Date(NOW + hours * HOUR).toISOString();
const track = (id, more) => ({ id, t: `Заявка ${id}`, stage: 1, dl: null, steps: [['Репозиторий', true], ['Видео', false]], log: [], ...more });
const EMPTY = { tracks: [], opps: [], decided: [], later: {}, ideas: [], finds: [], notes: [], play: [], incomes: [], drafts: [], week: [], stats: { waiting: 0 } };
const see = st => nowOf({ ...EMPTY, ...st }, NOW);
const corner = (st, k) => see(st).corners.find(c => c.k === k);

test('the hottest thing leads and the rest that burns follows', () => {
  const { hot } = see({ tracks: [track('b', { dl: dl(50) }), track('a', { dl: dl(5) })] });
  assert.deepEqual(hot.map(h => h.id), ['a', 'b']);
  assert.equal(hot[0].left, '5 ч 00 м');
  assert.ok(hot[0].rest > 0 && hot[0].rest < hot[1].rest && hot[1].rest < 1);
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
  assert.deepEqual(doing.map(d => [d.id, d.live, d.done, d.all]), [['live', true, 1, 2], ['old', false, 1, 2]]);
});

test('applications wait for their results by date, and those with no date are only counted', () => {
  const { waiting, silent } = see({ tracks: [
    track('later', { stage: 3, resultsAt: NOW + 3 * DAY }), track('none', { stage: 3 }), track('late', { stage: 3, resultsAt: NOW - DAY }),
    track('today', { stage: 3, resultsAt: NOW + 6 * HOUR }), track('open', { stage: 1, resultsAt: NOW }),
  ] });
  assert.deepEqual(waiting.map(w => [w.id, w.late]), [['late', true], ['today', false], ['later', false]]);
  assert.equal(silent, 1);
});

test('the stack counts what is undecided and names the closest to closing', () => {
  const opps = [{ id: 'far', t: 'Далеко', dl: dl(200) }, { id: 'near', t: 'Близко', dl: dl(30) }, { id: 'no', t: 'x', dl: dl(1) }, { id: 'put', t: 'x', dl: dl(1) }];
  const c = corner({ opps, decided: ['no'], later: { put: NOW + DAY } }, 'stack');
  assert.equal(c.big, '2');
  assert.match(c.sub, /Близко/);
  assert.deepEqual(c.to, { tab: 'opps', seg: 'stack', id: 'near' });
});

test('money shows this month, and what is owed before the cushion', () => {
  const incomes = [{ id: '1', stream: 'Swarm', tjs: 1500, date: '2026-12-08' }, { id: '2', stream: 'Swarm', tjs: 900, date: '2026-11-08' }];
  assert.equal(corner({ incomes }, 'money').big.replace(/\s/g, ' '), '1 500');
  assert.match(corner({ incomes }, 'money').sub, /12%/);
  const owed = corner({ incomes, play: [{ id: 'p', n: 'Джем', usd: 300, due: NOW - DAY }] }, 'money');
  assert.match(owed.sub, /\$300/);
  assert.equal(owed.late, true);
});

test('ideas lead to the step that is due, then to what was found, then to loose notes', () => {
  const ideas = [{ id: 'i', t: 'Торты', st: 'строю', next: 'Спросить пекарню', due: NOW + DAY }, { id: 's', t: 'x', st: 'на полке' }];
  const step = corner({ ideas, finds: [{ id: 'f' }] }, 'ideas');
  assert.deepEqual([step.big, step.to], ['1', { tab: 'ideas', seg: 'atlas', id: 'i', open: true }]);
  assert.deepEqual(corner({ finds: [{ id: 'f' }] }, 'ideas').to, { tab: 'ideas', seg: 'finds' });
  assert.deepEqual(corner({ notes: [{ id: 'n' }] }, 'ideas').to, { tab: 'ideas', seg: 'notes' });
});

test('content leads to the draft that waits, else to what is worth a post', () => {
  assert.deepEqual(corner({ drafts: [{ id: 'd', st: 'Черновик', t: 'Готовый текст' }, { id: 'e', st: 'Опубликовано', t: 'x' }] }, 'content').to, { tab: 'content', id: 'd', open: true });
  const c = corner({ week: [{ d: '2026-12-23', e: [['SafeWay', 'Защита']] }] }, 'content');
  assert.match(c.sub, /SafeWay/);
});
