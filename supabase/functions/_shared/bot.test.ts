import { describe, expect, it } from 'vitest';
import { parseUpdate, radarCards, statusMessage, stepsMessage, type BotTrack } from './bot';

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

describe('radarCards', () => {
  const item = (id: string, extra = {}) => ({
    id, title: `Hack ${id}`, url: `https://h.dev/${id}`, apply_deadline: '2026-12-10T00:00:00Z', prize_usd: 5000,
    verdict: 'maybe', reason: 'requirements not verified', ...extra,
  });

  it('makes one card per find with join, skip and open buttons, at most five', () => {
    const cards = radarCards(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => item(id)), NOW);
    expect(cards).toHaveLength(5);
    expect(cards[0].text).toContain('Hack a');
    expect(cards[0].text).toContain('10д');
    expect(cards[0].keyboard[0].map((b) => b.text)).toEqual(['Участвую', 'Скип']);
    expect(cards[0].keyboard[0][0].callback_data).toBe('in:a');
    expect(cards[0].keyboard[1][0].url).toBe('https://h.dev/a');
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
