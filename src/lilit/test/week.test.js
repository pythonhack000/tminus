import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDays, buildWeek, postOf, postsOn } from '../week.js';

const at = '2026-12-23T10:00:00+05:00', now = Date.parse(at);
const base = { tracks: [], play: [], ideas: [], drafts: [], week: [{ d: '2026-12-22', e: [] }, { d: '2026-12-23', e: [] }, { d: '2026-12-24', e: [] }] };

test('a deadline, a payout and an idea step land on their days and remember whose they are', () => {
  const week = buildWeek({
    ...base,
    tracks: [{ id: 'a', t: 'Codegeist', stage: 1, dl: '2026-12-24T12:00:00Z' }, { id: 'b', t: 'CERN', stage: 3, submittedAt: now }],
    play: [{ id: 'p', n: 'Джем', usd: 300, due: now, track: 'b' }],
    ideas: [{ id: 'i', t: 'Торты', next: 'Спросить пекарню', due: now }],
  });
  assert.deepEqual(week[1].e.map(e => [e[0], e[2]]), [['CERN', { track: 'b' }], ['Джем', { track: 'b' }], ['Торты', { idea: 'i' }]]);
  assert.deepEqual(week[2].e.map(e => [e[0], e[2]]), [['Codegeist', { track: 'a' }]]);
});

test('an event from the server finds its application or idea by the row it came from', () => {
  const week = buildWeek({
    ...base, tracks: [{ id: 'a', trackId: 'row-a', t: 'Codegeist', stage: 1 }], ideas: [{ id: 'i', t: 'Торты' }],
    week: [{ d: '2026-12-23', e: [['Codegeist', 'Подал заявку', 'row-a'], ['Торты', 'Новая идея', 'i'], ['сайт', 'Пришло 100 сомони', 'row-x']] }],
  });
  assert.deepEqual(week[0].e.map(e => e[2]), [{ track: 'a' }, { idea: 'i' }, undefined]);
});

test('the same event from the server and from the phone shows once', () => {
  const week = buildWeek({ ...base, tracks: [{ id: 'b', trackId: 'row-b', t: 'CERN', stage: 3, submittedAt: now }], week: [{ d: '2026-12-23', e: [['CERN', 'Подал заявку', 'row-b']] }] });
  assert.equal(week[0].e.length, 1);
});

test('what he did that day stands next to what happened to him', () => {
  const week = [{ d: '2026-12-22', e: [] }, { d: '2026-12-23', e: [['CERN', 'Подал заявку']] }];
  assert.deepEqual(buildDays(base, week, [{ at: now, title: 'Снял демо', what: 'Шаг' }]).map(d => d.e.map(e => e[0])), [[], ['CERN', 'Снял демо']]);
});

test('a day already told leads to its post', () => {
  const st = { ...base, drafts: [{ id: 'd', t: '', track: 'b' }, { id: 'e', t: '', idea: 'i' }, { id: 'f', t: 'Мойка: первый клиент.' }] };
  assert.deepEqual([postOf(st, 'CERN', { track: 'b' })?.id, postOf(st, 'Торты', { idea: 'i' })?.id, postOf(st, 'Мойка')?.id, postOf(st, 'Мойка', { track: 'a' }), postOf(st, 'Зал')], ['d', 'e', 'f', undefined, undefined]);
});

test('a post stands on its day, one that was promised and is not out moves to today', () => {
  const st = { ...base, drafts: [{ id: 'out', st: 'Опубликовано', day: '2026-12-22' }, { id: 'late', st: 'Черновик', day: '2026-12-22' }, { id: 'next', st: 'Готово', day: '2026-12-24' }, { id: 'free', st: 'Идея' }] };
  assert.deepEqual(['2026-12-22', '2026-12-23', '2026-12-24'].map(d => postsOn(st, d, '2026-12-23').map(p => p.id)), [['out'], ['late'], ['next']]);
});
