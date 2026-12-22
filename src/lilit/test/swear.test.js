import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAT, swear } from '../lines.js';

test('every slot is filled and no braces leak into the line', () => {
  const line = swear('{Бля}, ты опять, {ты}. Иди работай, {бля}.');
  assert.doesNotMatch(line, /[{}]/);
  assert.match(line, /^[А-ЯЁ]/);
});

test('a swear word does not come back until the whole pool has been heard', () => {
  const heard = Array.from({ length: MAT.ты.length }, () => swear('{ты}'));
  assert.equal(new Set(heard).size, MAT.ты.length);
});

test('a line without slots comes back untouched', () => {
  assert.equal(swear('Подал. Теперь молись.'), 'Подал. Теперь молись.');
});
