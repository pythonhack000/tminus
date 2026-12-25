import assert from 'node:assert/strict';
import { test } from 'node:test';
import { namesOf, offersOf, ownOf, tallyOf, twinsOf } from '../forge.js';

test('a study names ideas, finds and one that is gone', () => {
  assert.deepEqual(namesOf({ ideas: ['a', 'b', 'c'] }, { ideas: [{ id: 'a', t: 'Мойка' }], finds: [{ id: 'b', t: 'Торты' }] }), ['Мойка', 'Торты', 'убранная идея']);
});

test('offers with a plan go first, and what has been in the forge is not offered again', () => {
  const finds = [{ id: 'raw', plan: [] }, { id: 'a', plan: ['что'] }, { id: 'b', plan: ['что'] }];
  assert.deepEqual(offersOf({ finds, studies: [{ ideas: ['a'] }, { ideas: [] }] }).map(f => f.id), ['b', 'raw']);
});

test('his own come with thoughts before projects, without what is launched or already melted into another', () => {
  const ideas = [{ id: 'old', st: 'строю', at: 1 }, { id: 'new', st: 'строю', at: 2 }, { id: 'done', st: 'запущено' }, { id: 'a', st: 'искра' }, { id: 'b', st: 'проверка' }, { id: 'app', st: 'строю', project: 'app', at: 0 }];
  const melted = { ideas: ['a', 'app'], made: 'mix' };
  assert.deepEqual(ownOf({ ideas, studies: [] }).map(i => i.id), ['a', 'b', 'new', 'old', 'app']);
  assert.deepEqual(ownOf({ ideas, studies: [melted] }).map(i => i.id), ['b', 'new', 'old', 'app']);
  assert.deepEqual(ownOf({ ideas, studies: [{ ideas: ['b'], made: 'again' }] }).map(i => i.id), ['a', 'b', 'new', 'old', 'app']);
});

test('two of one thought are offered to be joined until they have been in the forge together', () => {
  const mine = { id: 'mine', st: 'искра', t: 'Очередь в барбершоп по QR' }, found = { id: 'found', t: 'Живая очередь в барбершоп', plan: [] }, cakes = { id: 'cakes', st: 'искра', t: 'Торты на заказ' };
  assert.deepEqual(twinsOf([cakes, mine], [found], []), [mine, found]);
  assert.equal(twinsOf([cakes, mine], [found], [{ ideas: ['found', 'mine'] }]), null);
  assert.equal(twinsOf([{ ...mine, st: 'строю' }], [found], []), null);
});

test('the tally keeps quiet about what there was none of', () => {
  const [yes, no] = [{ yes: true }, { yes: false }];
  assert.equal(tallyOf({ voices: [yes, no, yes], dead: [{}, {}] }), 'за 2, против 1, умерло 2');
  assert.equal(tallyOf({ voices: [yes], dead: [] }), 'за 1');
  assert.equal(tallyOf({ voices: [], dead: [] }), '');
});
