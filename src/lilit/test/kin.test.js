import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kinOf, likeness } from '../kin.js';

const barber = { id: 'mine', t: 'Бот, который пишет клиентов к барберу', pitch: 'Для барберов без админа. Болит: им звонят, пока руки в волосах.' };
const booking = { id: 'found', t: 'Запись к барберу голосом', pitch: 'Клиент наговаривает время, бот ставит его в расписание барбера, и руки мастера остаются в волосах.' };
const canteen = { id: 'food', t: 'Приложение столовой', pitch: 'Меню, заказы и касса на телефоне.' };
const water = { id: 'water', t: 'Где нет воды', pitch: 'Жалобы жителей на карте и ответ каждому, кто написал.' };

test('one idea said twice is recognised through different words and endings', () => {
  assert.equal(kinOf(barber, [canteen, booking, water]).id, 'found');
  assert.equal(kinOf(booking, [canteen, barber]).id, 'mine');
});

test('words every idea has prove nothing', () => {
  assert.equal(likeness({ t: 'Бот для бизнеса', pitch: 'Приложение помогает людям' }, { t: 'Сервис для бизнеса', pitch: 'Приложение, которое помогает людям' }), 0);
  assert.equal(kinOf(canteen, [barber, water, canteen]), null);
});

test('a single shared word is not kinship', () => {
  assert.equal(likeness({ t: 'Торты на заказ' }, { t: 'Торты и налоги', pitch: 'Учёт для кондитера' }), 0);
});
