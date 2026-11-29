import { describe, expect, it } from 'vitest';
import { parseUpdate, radarCards, rankRadar, statusMessage, stepsMessage, tierListMessage, type BotTrack } from './bot';

const OWNER = 555;
const NOW = new Date('2026-11-29T12:00:00Z');

describe('parseUpdate', () => {
  it('reads commands from the owner', () => {
    expect(parseUpdate({ message: { chat: { id: OWNER }, text: '/radar' } }, OWNER)).toEqual({ kind: 'command', name: 'radar' });
    expect(parseUpdate({ message: { chat: { id: OWNER }, text: '/status@hackbekha_bot' } }, OWNER)).toEqual({ kind: 'command', name: 'status' });
  });

  it('treats unknown text as help', () => {
    expect(parseUpdate({ message: { chat: { id: OWNER }, text: 'привет' } }, OWNER)).toEqual({ kind: 'command', name: 'help' });
  });

  it('reads button presses', () => {
    const update = { callback_query: { id: 'cb1', data: 'in:10000000-0000-0000-0000-000000000001', message: { chat: { id: OWNER }, message_id: 7 } } };
    expect(parseUpdate(update, OWNER)).toEqual({
      kind: 'callback', op: 'in', id: '10000000-0000-0000-0000-000000000001', callbackId: 'cb1', messageId: 7,
    });
  });

  it('ignores everyone except the owner', () => {
    expect(parseUpdate({ message: { chat: { id: 999 }, text: '/radar' } }, OWNER)).toEqual({ kind: 'ignore' });
    expect(parseUpdate({ callback_query: { id: 'x', data: 'in:abc', message: { chat: { id: 999 }, message_id: 1 } } }, OWNER)).toEqual({ kind: 'ignore' });
  });

  it('ignores malformed button data', () => {
    expect(parseUpdate({ callback_query: { id: 'x', data: 'drop table', message: { chat: { id: OWNER }, message_id: 1 } } }, OWNER)).toEqual({ kind: 'ignore' });
  });
});

const find = (id: string, extra = {}) => ({
  id, kind: 'hackathon', title: `Hack ${id}`, url: `https://h.dev/${id}`, summary: null, apply_deadline: '2026-12-10T00:00:00Z',
  prize_usd: 5000, funding: null, participants: 900, themes: ['Web'], requirements: {}, verdict: 'maybe', reason: 'requirements not verified',
  ...extra,
});

describe('rankRadar', () => {
  it('orders by tier first, then by the nearest deadline', () => {
    const ranked = rankRadar([
      find('c', { prize_usd: null, participants: null, themes: [] }),
      find('s', { prize_usd: 60000, participants: 1000, verdict: 'yes', themes: ['Machine Learning/AI'] }),
      find('b2', { apply_deadline: '2026-12-20T00:00:00Z' }),
      find('b1', { apply_deadline: '2026-12-12T00:00:00Z' }),
    ], NOW);
    expect(ranked.map((r) => [r.item.id, r.tier.tier])).toEqual([['s', 'S'], ['b1', 'B'], ['b2', 'B'], ['c', 'C']]);
  });
});

describe('tierListMessage', () => {
  it('lists every find in one message, one line each, grouped by tier', () => {
    const text = tierListMessage(rankRadar([
      find('s', { prize_usd: 60000, participants: 1000, verdict: 'yes', themes: ['Machine Learning/AI'] }),
      find('c', { prize_usd: null, participants: null, themes: [] }),
    ], NOW), NOW);
    expect(text).toBe('Тир-лист Radar, 2 находки\n\nS\nHack s: $60k, 1k участников, 10д 12ч\n\nC\nHack c: 10д 12ч');
  });
});

describe('radarCards', () => {
  it('gives each card the full picture and join, skip and open buttons', () => {
    const [card] = radarCards(rankRadar([find('a', {
      prize_usd: 30000, participants: 1200, themes: ['Machine Learning/AI', 'Mobile'], summary: 'Build hybrid AI apps.',
      requirements: { citizenships_excluded: ['IR'] },
    })], NOW), NOW);
    expect(card.text).toBe([
      'A  Hack a',
      'Хакатон',
      'О чём: Build hybrid AI apps. Темы: Machine Learning/AI, Mobile',
      'Приз: $30k',
      'Участников: 1.2k',
      'Дедлайн: 10 DEC 05:00, осталось 10д 12ч',
      'Требования: Кроме: IR',
      'Допуск: maybe, requirements not verified',
      'Почему A: приз $30k, $25 на участника, твой стек: Machine Learning/AI, Mobile',
    ].join('\n'));
    expect(card.keyboard[0].map((b) => b.callback_data)).toEqual(['in:a', 'skip:a']);
    expect(card.keyboard[1][0].url).toBe('https://h.dev/a');
  });

  it('stops at five cards', () => {
    expect(radarCards(rankRadar(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => find(id)), NOW), NOW)).toHaveLength(5);
  });
});

describe('statusMessage', () => {
  const track: BotTrack = {
    id: 't1', title: 'Kiroween 2026', status: 'in_progress', apply_deadline: '2026-12-04T22:00:00Z', checked_at: '2026-11-29T06:00:00Z',
    milestones: [
      { id: 'm1', title: 'Page 100 hooks', done_at: '2026-11-28T00:00:00Z', evidence: '.kiro/hooks/*.json' },
      { id: 'm2', title: 'Demo video', done_at: null, evidence: 'no video in media/' },
      { id: 'm3', title: 'Devpost submission', done_at: null, evidence: null },
    ],
  };

  it('shows time left, progress and what is left for each track', () => {
    const { text, keyboard } = statusMessage([track], NOW);
    expect(text).toContain('Kiroween 2026');
    expect(text).toContain('5д 10ч');
    expect(text).toContain('1/3');
    expect(text).toContain('Осталось: Demo video, Devpost submission');
    expect(keyboard[0][0]).toEqual({ text: 'Шаги: Kiroween 2026', callback_data: 'steps:t1' });
  });

  it('says so when there is nothing on the board', () => {
    expect(statusMessage([], NOW).text).toBe('На табло пусто. /radar покажет новые находки.');
  });
});

describe('stepsMessage', () => {
  it('lists every step with its evidence and offers to tick the open ones', () => {
    const { text, keyboard } = stepsMessage({
      id: 't1', title: 'Kiroween 2026', status: 'in_progress', apply_deadline: null, checked_at: null,
      milestones: [
        { id: 'm1', title: 'Hooks', done_at: '2026-11-28T00:00:00Z', evidence: '.kiro/hooks' },
        { id: 'm2', title: 'Demo video', done_at: null, evidence: 'no video yet' },
      ],
    });
    expect(text).toContain('[x] Hooks');
    expect(text).toContain('[ ] Demo video — no video yet');
    expect(keyboard).toEqual([[{ text: 'Готово: Demo video', callback_data: 'tick:m2' }]]);
  });
});
