import assert from 'node:assert/strict';
import { test } from 'node:test';
import { namesOf, offersOf, tallyOf } from '../forge.js';

test('a study names ideas, finds and one that is gone', () => {
  assert.deepEqual(namesOf({ ideas: ['a', 'b', 'c'] }, { ideas: [{ id: 'a', t: 'Мойка' }], finds: [{ id: 'b', t: 'Торты' }] }), ['Мойка', 'Торты', 'убранная идея']);
});

test('offers with a plan go first, and what has been in the forge is not offered again', () => {
  const finds = [{ id: 'raw', plan: [] }, { id: 'a', plan: ['что'] }, { id: 'b', plan: ['что'] }];
  assert.deepEqual(offersOf({ finds, studies: [{ ideas: ['a'] }, { ideas: [] }] }).map(f => f.id), ['b', 'raw']);
});

test('the tally keeps quiet about what there was none of', () => {
  const [yes, no] = [{ yes: true }, { yes: false }];
  assert.equal(tallyOf({ voices: [yes, no, yes], dead: [{}, {}] }), 'за 2, против 1, умерло 2');
  assert.equal(tallyOf({ voices: [yes], dead: [] }), 'за 1');
  assert.equal(tallyOf({ voices: [], dead: [] }), '');
});
