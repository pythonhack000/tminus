import { test } from 'node:test';
import assert from 'node:assert/strict';
import { amountOf, isReady, nextSlot, press, spaced, typed } from '../phrase.js';

const type = keys => [...keys].reduce((t, k) => press(t, k), '');

test('a number is typed the way a person types it', () => {
  assert.equal(type('007'), '7');
  assert.equal(type(',5'), '0,5');
  assert.equal(type('0,,015'), '0,015');
  assert.equal(type('12⌫'), '1');
  assert.equal(press('1', '00'), '100');
  assert.equal(type('1234567890'), '123456789');
  assert.equal(type('1,1234567'), '1,123456');
  assert.equal(amountOf('1200,5'), 1200.5);
  assert.equal(amountOf(undefined), 0);
});

test('thousands are set apart, the part after the comma is not', () => {
  assert.equal(spaced('1234567,1234').replaceAll('\u00a0', ' '), '1 234 567,1234');
  assert.equal(typed(1500.456), '1500,46');
});

const SLOTS = [{ id: 'sum', kind: 'num' }, { id: 'from', kind: 'pick' }, { id: 'note', kind: 'word', optional: true }];

test('it asks for every word once and comes back only for the needed ones', () => {
  assert.equal(nextSlot(SLOTS, { sum: '5' }, ['sum'], 'sum').id, 'from');
  assert.equal(nextSlot(SLOTS, { sum: '5', from: 'Swarm' }, ['sum', 'from'], 'from').id, 'note');
  assert.equal(nextSlot(SLOTS, { from: 'Swarm' }, ['sum', 'from', 'note'], 'note').id, 'sum');
  assert.equal(nextSlot(SLOTS, { sum: '5', from: 'Swarm' }, ['sum', 'from', 'note'], 'from'), null);
});

test('it is ready when only the optional words are missing', () => {
  assert.equal(isReady(SLOTS, { sum: '0', from: 'Swarm' }), false);
  assert.equal(isReady(SLOTS, { sum: '5', from: 'Swarm' }), true);
});
