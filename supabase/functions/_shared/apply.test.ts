import { describe, expect, it } from 'vitest';
import { awaiting, awaitingMessage, batchMessage, funnelMessage, isRemote, weeklyPicks, type AppTrack, type FunnelRow } from './apply';
import { parseUpdate, type Ranked, type RadarItem } from './bot';
import { applicationNote } from './progress';

const NOW = new Date('2026-11-29T12:00:00Z');
const item = (id: string, kind: string, extra: Partial<RadarItem> = {}): RadarItem => ({
  id, kind, title: `T ${id}`, url: `https://x.test/${id}`, summary: null, apply_deadline: null, prize_usd: null, funding: null,
  participants: null, themes: null, requirements: null, verdict: 'yes', reason: null, mode: 'online', ...extra,
});
const ranked = (i: RadarItem, tier: 'S' | 'A' | 'B' | 'C' = 'A'): Ranked => ({ item: i, tier: { tier, score: 0, reasons: [] } });

describe('weeklyPicks', () => {
  it('leaves hackathons out and never repeats an earlier offer', () => {
    const picks = weeklyPicks([ranked(item('h', 'hackathon')), ranked(item('j1', 'job')), ranked(item('j2', 'job'))], new Set(['j1']));
    expect(picks.map((p) => p.item.id)).toEqual(['j2']);
  });

  it('mixes kinds before repeating one', () => {
    const pool = ['j1', 'j2', 'j3'].map((id) => ranked(item(id, 'job'))).concat(
      ranked(item('i1', 'internship')), ranked(item('s1', 'summer_school')), ranked(item('f1', 'fellowship')));
    expect(weeklyPicks(pool, new Set()).map((p) => p.item.id)).toEqual(['j1', 'i1', 's1', 'f1', 'j2']);
  });

  it('puts remote ahead of onsite in the same tier', () => {
    const pool = [ranked(item('onsite', 'job', { mode: 'onsite' })), ranked(item('remote', 'job'))];
    expect(weeklyPicks(pool, new Set(), 1)[0].item.id).toBe('remote');
  });

  it('keeps a better tier ahead of remote', () => {
    const pool = [ranked(item('b', 'job'), 'B'), ranked(item('s', 'job', { mode: 'onsite' }), 'S')];
    expect(weeklyPicks(pool, new Set(), 1)[0].item.id).toBe('s');
  });
});

describe('isRemote', () => {
  it('trusts the mode or a Remote theme', () => {
    expect(isRemote({ mode: 'onsite', themes: ['Remote'] })).toBe(true);
    expect(isRemote({ mode: 'onsite', themes: null })).toBe(false);
  });
});

describe('batchMessage', () => {
  it('offers a take button and the page for each pick', () => {
    const msg = batchMessage([ranked(item('j1', 'job', { summary: 'React <b> dev' }))]);
    expect(msg.text).toContain('удалённо');
    expect(msg.text).toContain('React &lt;b&gt; dev');
    expect(msg.keyboard[0]).toEqual([{ text: 'Беру 1', callback_data: 'pick:j1' }, { text: 'Открыть 1', url: 'https://x.test/j1' }]);
  });

  it('groups picks by kind: jobs, internships, schools, then grants, numbered in that order', () => {
    const msg = batchMessage([ranked(item('f1', 'fellowship')), ranked(item('s1', 'summer_school')), ranked(item('j1', 'job')), ranked(item('i1', 'internship'))]);
    const at = (t: string) => msg.text.indexOf(t);
    expect(at('== Работа ==')).toBeLessThan(at('== Стажировки =='));
    expect(at('== Стажировки ==')).toBeLessThan(at('== Школы и курсы =='));
    expect(at('== Школы и курсы ==')).toBeLessThan(at('== Гранты и стипендии =='));
    expect(msg.keyboard.map((row) => row[0].callback_data)).toEqual(['pick:j1', 'pick:i1', 'pick:s1', 'pick:f1']);
    expect(msg.text).toContain('<b>1.</b> [A] <b>T j1</b>');
  });

  it('skips headings for kinds that are not in the batch', () => {
    expect(batchMessage([ranked(item('j1', 'job'))]).text).not.toContain('Стажировки');
  });

  it('says so when there is nothing new', () => {
    expect(batchMessage([]).keyboard).toEqual([]);
  });
});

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
    expect(parseUpdate(cb, 5)).toMatchObject({ op: 'resp', id: '10000000-0000-0000-0000-000000000001', page: 1 });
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
    expect(funnelMessage([])).toContain('пока ни одного');
  });
});

describe('applicationNote', () => {
  it('names the site on send and the answer on reply', () => {
    expect(applicationNote('Ozon', { via: 'hh.ru' })).toContain('через hh.ru');
    expect(applicationNote('Ozon', { response: 'offer' })).toContain('ОФФЕР');
  });
});
