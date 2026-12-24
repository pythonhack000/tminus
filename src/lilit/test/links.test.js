import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linksOf, looseWorks, tracksOf } from '../links.js';

const st = {
  tracks: [{ id: 'hack', t: 'Codegeist', stage: 3 }, { id: 'lone', t: 'CERN', stage: 0 }],
  ideas: [{ id: 'cake', t: 'Торты', st: 'строю', track: 'hack' }, { id: 'raw', t: 'Без дела', st: 'искра' }],
  play: [{ id: 'prize', n: 'Codegeist', usd: 300, track: 'hack' }],
  incomes: [{ id: 'part', stream: 'Призы', tjs: 1858, track: 'hack' }, { id: 'site', stream: 'Swarm', tjs: 1500 }, { id: 'rub', stream: 'Призы', tjs: null, raw: '900 ₽', track: 'hack' }],
  drafts: [{ id: 'post', kind: 'Разбор', st: 'Черновик', t: 'Что вышло. И что нет', track: 'hack' }, { id: 'note', kind: 'Пост', st: 'Идея', t: '', idea: 'cake' }],
};
const ids = list => list.map(l => l.to.id);

test('an application leads to its idea, its money and what is written about it', () => {
  assert.deepEqual(ids(linksOf(st, 'track', 'hack')), ['cake', 'prize', 'part', 'rub', 'post']);
});

test('an idea leads to the application it became, to the money that came of it and to its posts', () => {
  assert.deepEqual(ids(linksOf(st, 'idea', 'cake')), ['hack', 'prize', 'part', 'rub', 'note']);
});

test('money and posts lead back to where they came from', () => {
  assert.deepEqual(ids(linksOf(st, 'owed', 'prize')), ['hack', 'cake']);
  assert.deepEqual(ids(linksOf(st, 'income', 'part')), ['hack', 'cake']);
  assert.deepEqual(ids(linksOf(st, 'draft', 'post')), ['hack', 'cake']);
  assert.deepEqual(ids(linksOf(st, 'draft', 'note')), ['cake']);
});

test('a project on the Mac is tied to everything sent from its folder', () => {
  const jam = {
    ...st,
    tracks: [{ id: 'reddit', t: 'Reddit', stage: 3, folder: 'jam', works: [{ name: 'Kiosk: a shop' }, { name: 'Quiz' }] }, { id: 'lone', t: 'CERN', stage: 0 }],
    ideas: [{ id: 'a', t: 'Kiosk', st: 'запущено', project: 'jam.kiosk' }, { id: 'b', t: 'Другое', st: 'строю', project: 'other' }],
  };
  assert.deepEqual(ids(linksOf(jam, 'track', 'reddit')), ['a']);
  assert.deepEqual(ids(linksOf(jam, 'idea', 'a')), ['reddit']);
  assert.deepEqual(linksOf(jam, 'idea', 'b'), []);
  assert.deepEqual(tracksOf(jam, jam.ideas[0]).map(t => t.id), ['reddit']);
  assert.deepEqual(looseWorks(jam, 'reddit').map(w => w.name), ['Quiz']);
});

test('what stands alone has no links, and neither does what is already gone', () => {
  for (const [kind, id] of [['track', 'lone'], ['idea', 'raw'], ['income', 'site'], ['draft', 'nope'], ['owed', 'nope']]) assert.deepEqual(linksOf(st, kind, id), []);
});

test('a link says what it is in words and opens the thing itself', () => {
  const [idea, owed, part, rub, post] = linksOf(st, 'track', 'hack');
  assert.deepEqual([idea.t, idea.sub, idea.to], ['Торты', 'идея, строю', { tab: 'ideas', seg: 'atlas', id: 'cake', open: true }]);
  assert.deepEqual([owed.t, owed.sub], ['$300', 'должны']);
  assert.deepEqual([part.t.replace(/\s/g, ' '), rub.t], ['1 858 сомони', '900 ₽']);
  assert.deepEqual([post.t, post.sub], ['Что вышло', 'разбор, черновик']);
});
