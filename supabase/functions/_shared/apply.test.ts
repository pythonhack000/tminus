import { describe, expect, it } from 'vitest';
import { awaiting, awaitingMessage, funnelMessage, type AppTrack, type FunnelRow } from './apply';
import { parseUpdate } from './bot';
import { applicationNote } from './progress';
import { heardAs, LILITH } from './voice';

const NOW = new Date('2026-11-29T12:00:00Z');

describe('awaiting', () => {
  const app = (id: string, days: number, extra: Partial<AppTrack> = {}): AppTrack => ({
    id, title: id, kind: 'job', status: 'submitted', applied_via: 'hh.ru', response: null,
    applied_at: new Date(NOW.getTime() - days * 86_400_000).toISOString(), ...extra,
  });

  it('asks only about applications a week old or more', () => {
    const list = [app('old', 8), app('fresh', 2), app('hack', 9, { kind: 'hackathon' }), app('notsent', 9, { applied_at: null })];
    expect(awaiting(list, NOW).map((t) => t.id)).toEqual(['old']);
  });

  it('gives one button per answer, carrying its index', () => {
    const { keyboard } = awaitingMessage(app('t1', 8));
    expect(keyboard[0].map((b) => b.text)).toEqual(['Ответили', 'Интервью', 'Оффер', 'Отказ', 'Тишина']);
    expect(keyboard[0][3].callback_data).toBe('resp:t1:3');
  });
});

describe('response buttons', () => {
  it('parse back into the track and the answer index', () => {
    const cb = { callback_query: { id: 'c', data: 'resp:10000000-0000-0000-0000-000000000001:1', message: { chat: { id: 5 }, message_id: 1 } } };
    expect(parseUpdate(cb, 5)).toMatchObject({ op: 'resp', id: '10000000-0000-0000-0000-000000000001', index: 1 });
  });
});

describe('funnelMessage', () => {
  const row = (dim: string, key: string, sent: number, answered: number, interviews = 0): FunnelRow =>
    ({ dim, key, sent, answered, interviews, offers: 0, rejected: 0 });

  it('shows the totals and the splits', () => {
    const text = funnelMessage([row('all', 'all', 4, 2, 1), row('kind', 'job', 3, 1), row('via', 'hh.ru', 4, 2), row('cv', 'unknown', 4, 2)]);
    expect(text).toContain('Отправлено 4, ответили 2 (50%)');
    expect(text).toContain('Работа: 3 → ответили 1 (33%)');
    expect(text).toContain('не указано: 4');
    expect(text).toContain('Выборка мелкая');
  });

  it('is honest when nothing was sent', () => {
    expect(funnelMessage([])).toMatch(heardAs(LILITH.bot.noAnswers));
  });
});

describe('applicationNote', () => {
  it('names the site on send and the answer on reply', () => {
    expect(applicationNote('Ozon', { via: 'hh.ru' })).toContain('через hh.ru');
    expect(applicationNote('Ozon', { response: 'offer' })).toContain('ОФФЕР');
  });
});
