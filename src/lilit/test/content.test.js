import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aloud, hookOf, linesOf, wordAt } from '../content.js';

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
