import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digest, phrase } from '../route.js';

test('digest takes only his own first phrases and skips untranscribed voice', () => {
  const s = digest([
    { t: 'Папки для идей. Чтоб всё в одну стопку' },
    { t: 'Расшифровку пришлёт бот', pending: true },
    { t: 'Мат каждый день разный' },
  ]);
  assert.equal(s, 'папки для идей; мат каждый день разный');
});

test('phrase drops leading filler and cuts a long first thought at the comma', () => {
  assert.equal(phrase('И ещё в приложухе папки для идей, чтоб всё в одну стопку'), 'в приложухе папки для идей');
  assert.equal(phrase('Короче, ну типа бот на трёх языках'), 'бот на трёх языках');
});
