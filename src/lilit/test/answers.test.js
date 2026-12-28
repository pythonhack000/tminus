import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GROUPS, stepsOf, wallOf } from '../answers.js';

const NOW = Date.parse('2026-12-28T07:00:00Z'), DAY = 864e5;
const sent = (id, over) => ({ id, t: id, works: [], stage: 3, submittedAt: NOW - 27 * DAY, ...over });
const plain = s => s.replace(/\s/g, ' ');
const ALL = [
  sent('lost', { stage: 4, result: { won: false, why: 'Молча' } }),
  sent('silent'),
  sent('february', { resultsAt: NOW + 40 * DAY }),
  sent('thursday', { resultsAt: NOW + 2 * DAY }),
  sent('late', { resultsAt: NOW - 5 * DAY }),
  sent('water', { stage: 4, result: { won: true, award: '1 место, ноутбук' } }),
  sent('draft', { stage: 2 }),
];

test('читается от взятых через ближние ответы к отказам, а неотправленного в стене нет', () => {
  assert.deepEqual(wallOf(ALL, NOW).map(w => w.id), ['water', 'thursday', 'february', 'late', 'silent', 'lost']);
});

test('чем ближе ответ, тем тяжелее слово, а взятое тяжелее всех', () => {
  const heft = Object.fromEntries(wallOf(ALL, NOW).map(w => [w.id, w.wght]));
  assert.ok(heft.water > heft.thursday && heft.thursday > heft.february && heft.february > heft.silent);
});

test('рядом со словом стоит то, что известно: награда, день ответа или сколько молчат', () => {
  const mark = Object.fromEntries(wallOf(ALL, NOW).map(w => [w.id, plain(w.mark)]));
  assert.deepEqual([mark.water, mark.thursday, mark.late, mark.silent, mark.lost], ['1 место, ноутбук', '30 дек', 'молчат с 23 дек', '27 дн', '']);
});

test('отправленное зовётся именем работы, если она была', () => {
  const [w] = wallOf([sent('x', { t: 'Global FinTech Challenge', works: [{ name: 'Signal Check: trading guard' }] })], NOW);
  assert.equal(w.name, 'Signal Check');
});

test('работа зовётся компанией, а должность стоит рядом мелко', () => {
  const [w] = wallOf([sent('j', { t: 'SDK Engineer', o: 'Arc (client)', heap: 'job' })], NOW);
  assert.deepEqual([w.name, plain(w.mark)], ['Arc', 'SDK Engineer, 27 дн']);
});

test('группы делят стену без остатка', () => {
  const wall = wallOf(ALL, NOW), size = id => wall.filter(GROUPS.find(g => g.id === id).has).length;
  assert.equal(size('won') + size('wait') + size('lost'), size('all'));
});

test('ступени: последняя взятая и следующая, а с нуля только следующая', () => {
  assert.deepEqual(stepsOf({ submitted: 22, won: 2, prizesUsd: 0 }).map(a => [plain(a.t), a.got]), [
    ['10 подач', true], ['25 подач', false], ['Первая победа', true], ['3 победы', false], ['$1 000 призами', false],
  ]);
});
