import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clashOf, linesOf, oddsOf } from '../cardfacts.js';

const NOW = Date.parse('2026-12-25T12:00:00+05:00');
const item = { id: 'o1', cat: 'hack', dl: '2027-01-04T12:00:00+05:00', odds: [['$220', 'на участника']], facts: [{ label: 'Темы', value: 'AI' }], s: 'Громкое имя.' };
const track = (id, dl, over = {}) => ({ id, t: id, dl, stage: 1, ...over });

test('the work is told as hours a day while there is a day to divide it by', () => {
  assert.deepEqual(oddsOf(item, NOW).at(-1), ['2,7 ч', 'в день до срока']);
  assert.deepEqual(oddsOf({ ...item, dl: null }, NOW).at(-1), ['27 ч', 'работы']);
  assert.deepEqual(oddsOf({ ...item, dl: '2026-12-25T20:00:00+05:00' }, NOW).at(-1), ['27 ч', 'работы сегодня']);
});

test('the nearest unsent deadline within five days gets in the way, and nothing else does', () => {
  const tracks = [track('sent', '2027-01-04T10:00:00+05:00', { stage: 3 }), track('far', '2027-02-01T10:00:00+05:00'), track('near', '2027-01-02T10:00:00+05:00'), track('past', '2026-12-24T10:00:00+05:00')];
  assert.equal(clashOf(item, tracks, NOW).t, 'near');
  assert.equal(clashOf(item, tracks.slice(0, 2), NOW), null);
});

test('a card that knows its prizes says them first, then the one he is after', () => {
  const told = { ...item, brief: { about: 'Собрать агента', prizes: ['1 место: $12 000', '2 место: $8 000'], aim: 'Второе место', win_usd: 8000 } };
  assert.deepEqual(linesOf(told, [], NOW, 3), [['Призы', '1 место: $12 000,\n2 место: $8 000'], ['Целимся', 'Второе место'], linesOf(item, [], NOW)[0]]);
  assert.deepEqual(linesOf({ ...item, brief: { about: 'x', prizes: [], aim: null, win_usd: null } }, [], NOW), linesOf(item, [], NOW));
});

test('the deadline comes first and what gets in the way last', () => {
  assert.deepEqual(linesOf(item, [track('RC Trust', '2027-01-02T10:00:00+05:00')], NOW).map(([k]) => k), ['Сдать до', 'Темы', 'Почему', 'Мешает']);
  assert.deepEqual(linesOf(item, [track('RC Trust', '2027-01-02T10:00:00+05:00')], NOW, 2).map(([k]) => k), ['Сдать до', 'Мешает']);
});
