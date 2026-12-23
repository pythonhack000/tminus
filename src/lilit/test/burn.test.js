import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BURN, burning } from '../burn.js';
import { rot, swear } from '../lines.js';

const NOW = Date.UTC(2026, 11, 23, 10, 0), HOUR = 36e5;
const at = hours => new Date(NOW + hours * HOUR).toISOString();
const track = (id, hours, more) => ({ id, t: `Заявка ${id}`, stage: 1, dl: at(hours), steps: [['Репозиторий', true], ['Видео', false]], ...more });

test('the submission with the least time left comes first, with its next step', () => {
  const [first, second] = burning({ tracks: [track('b', 50), track('a', 5)] }, NOW);
  assert.deepEqual([first.id, second.id], ['a', 'b']);
  assert.deepEqual([first.tab, first.seg, first.next, first.left], ['opps', 'pipe', 'видео', '5 ч 00 м']);
});

test('what is submitted, decided, closed, put off or months away does not burn', () => {
  const tracks = [track('sent', 5, { stage: 3 }), track('lost', 5, { result: { won: false } }), track('closed', -1), track('far', 24 * 60)];
  const opps = [{ id: 'no', t: 'x', dl: at(5) }, { id: 'later', t: 'x', dl: at(5) }];
  assert.deepEqual(burning({ tracks, opps, decided: ['no'], later: { later: NOW + HOUR } }, NOW), []);
});

test('last hours go before what is overdue, and that goes before a card nobody has decided on', () => {
  const list = burning({
    tracks: [track('hours', 6)],
    ideas: [{ id: 'idea', t: 'Swarm', st: 'строю', due: NOW - HOUR, next: 'Снять видео' }, { id: 'done', t: 'Старое', st: 'на полке', due: NOW - HOUR }],
    play: [{ id: 'prize', n: 'Джем', usd: 300, due: NOW - HOUR }],
    opps: [{ id: 'card', t: 'Codegeist', dl: at(20) }],
  }, NOW);
  assert.deepEqual(list.map(h => h.id), ['hours', 'idea', 'prize', 'card']);
});

test('what Claude is doing right now comes second, so that a poke tells about it too', () => {
  const list = burning({ tracks: [track('hot', 5), track('worked', 90, { now: 'Собрал демо', nowAt: NOW - 6e4 })] }, NOW);
  assert.deepEqual(list.map(h => h.kind), ['track', 'busy', 'track']);
});

test('every line reads whole, with a next step and without one', () => {
  const facts = { t: 'SafeWay', left: '5 ч 00 м', usd: '300', doing: 'Собрал демо' };
  for (const [kind, lines] of Object.entries(BURN)) for (const next of ['видео', undefined]) for (const _ of lines) {
    const line = swear(rot(`test.${kind}`, lines, { ...facts, next }));
    assert.doesNotMatch(line, /undefined|\{|\s{2}|: *$/, line);
  }
});
