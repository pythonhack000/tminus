import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aloud, hookOf, linesOf, storiesOf, wordAt } from '../content.js';

test('reading aloud takes as long as the words do', () => {
  assert.equal(aloud(''), 0);
  assert.equal(aloud(Array(138).fill('слово').join(' ')), 60);
  assert.equal(wordAt(60), 138);
});

test('paragraphs know where their words start', () => {
  assert.deepEqual(linesOf('раз два\n\n три'), [{ from: 0, words: ['раз', 'два'] }, { from: 2, words: ['три'] }]);
});

test('the first line is the hook', () => {
  assert.deepEqual(hookOf('Я проспал дедлайн\n\nИ вот что вышло'), { hook: 'Я проспал дедлайн', body: 'И вот что вышло' });
  assert.deepEqual(hookOf(''), { hook: '', body: '' });
});

test('what has happened goes to a post, what is ahead to an announcement', () => {
  const st = {
    tracks: [], play: [], ideas: [], drafts: [],
    week: [{ d: '2026-12-23', e: [['SafeWay', 'Взял место']] }, { d: '2026-12-25', e: [] }, { d: '2026-12-27', e: [['Джем', 'Финал']] }],
  };
  const { past, ahead } = storiesOf(st, Date.parse('2026-12-25T10:00:00+05:00'));
  assert.deepEqual([past.map(e => e.who), ahead.map(e => e.who)], [['SafeWay'], ['Джем']]);
});
