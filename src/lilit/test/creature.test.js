import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { hush, mouth, settle, tease } from '../creature.js';

afterEach(() => settle(null));

test('before the creature is loaded nobody has to check for it', () => {
  assert.doesNotThrow(() => { hush(true); tease('right'); mouth('Подал.', 3); });
});

test('what happens in the app reaches the creature', () => {
  const heard = [];
  settle({ mute: on => heard.push(['mute', on]), tease: what => heard.push(['tease', what]), say: (...line) => heard.push(['say', ...line]) });
  hush(false);
  tease('money');
  mouth('Подал.', 3);
  assert.deepEqual(heard, [['mute', false], ['tease', 'money'], ['say', 'Подал.', 3]]);
});
