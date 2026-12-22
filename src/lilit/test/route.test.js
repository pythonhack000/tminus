import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bounced, digest, phrase, route, THREAD_MS } from '../route.js';
import { IDEAS } from '../data.js';

const T0 = Date.UTC(2026, 11, 22, 10, 0);
const feed = steps => steps.reduce((notes, { t, dt, pending }) => {
  const r = route(pending ? '' : t, IDEAS, notes, T0 + dt);
  return [{ id: String(notes.length), t, at: T0 + dt, pending, idea: r?.idea, by: r?.by }, ...notes];
}, []);

test('A, B, then back to A lands in two folders, not three', () => {
  const notes = feed([
    { t: 'Лилит должна материться по-разному каждый день', dt: 0 },
    { t: 'Снять видео для блога про Swarm', dt: 60e3 },
    { t: 'И ещё в приложухе папки для идей', dt: 120e3 },
  ]);
  assert.deepEqual(notes.map(n => n.idea).reverse(), ['lilit', 'swarm', 'lilit']);
});

test('a voice note without words follows the previous note inside the thread window', () => {
  const notes = feed([
    { t: 'Снять видео для блога про Swarm', dt: 0 },
    { t: '', dt: 60e3, pending: true },
  ]);
  assert.equal(notes[0].idea, 'swarm');
  assert.equal(notes[0].by, 'thread');
});

test('after a long pause a note with no shared words stays unsorted', () => {
  const notes = feed([
    { t: 'Снять видео для блога про Swarm', dt: 0 },
    { t: 'купить хлеб и молоко', dt: THREAD_MS + 60e3 },
  ]);
  assert.equal(notes[0].idea, undefined);
});

test('bounced spots a return to the folder before last', () => {
  const notes = feed([
    { t: 'Лилит должна материться', dt: 0 },
    { t: 'Снять видео про Swarm', dt: 60e3 },
  ]);
  assert.equal(bounced(notes, 'lilit'), true);
  assert.equal(bounced(notes, 'swarm'), false);
});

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
