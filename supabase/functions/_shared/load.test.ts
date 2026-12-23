import { describe, expect, it } from 'vitest';
import { dropLine, statsLine, weekLoad, type LoadTrack } from './load';

const now = new Date('2026-11-30T04:00:00Z'); // Monday 09:00 Dushanbe
const step = (title: string, due: string | null, done = false) => ({ id: title, title, due_at: due, done_at: done ? '2026-11-29T00:00:00Z' : null });

const kiro: LoadTrack = {
  title: 'Kiroween 2026', status: 'in_progress', apply_deadline: '2026-12-04T22:00:00Z',
  milestones: [
    step('Demo videos', '2026-12-04T07:00:00Z'),
    step('Blog posts', '2026-12-04T13:00:00Z'),
    step('Owner deck', '2026-12-03T07:00:00Z', true),
    step('Agent', '2026-11-29T07:00:00Z'),
  ],
};
const cloud: LoadTrack = {
  title: 'Cloud9', status: 'in_progress', apply_deadline: '2027-01-12T19:00:00Z',
  milestones: [step('Rules', '2026-12-08T07:00:00Z'), step('MVP', '2026-12-28T15:00:00Z')],
};

describe('weekLoad', () => {
  it('counts open steps due this week and overdue ones, per track, soonest first', () => {
    const text = weekLoad([kiro, cloud], now);
    expect(text).toContain('Неделя: 3 шага в 1 треке, просрочено 1');
    expect(text).toContain('Kiroween 2026, дедлайн 5 декабря, 03:00');
    expect(text).toContain('- просрочено: Agent (29 ноября, 12:00)');
    expect(text.indexOf('Demo videos')).toBeLessThan(text.indexOf('Blog posts'));
    expect(text).not.toContain('Owner deck');
    expect(text).not.toContain('MVP');
  });

  it('says the week is calm when nothing is due', () => {
    const calm = { ...cloud, milestones: [step('Rules', '2026-12-08T07:00:00Z', true), step('MVP', '2026-12-28T15:00:00Z')] };
    expect(weekLoad([calm], new Date('2026-12-10T00:00:00Z'))).toBe('Неделя: ничего не горит. Следующий шаг: Cloud9: MVP, 28 декабря, 20:00');
  });

  it('warns when the week holds more than he can do', () => {
    const many: LoadTrack[] = ['A', 'B', 'C'].map((t) => ({
      title: t, status: 'in_progress', apply_deadline: '2026-12-05T00:00:00Z',
      milestones: [step(`${t}1`, '2026-12-02T00:00:00Z'), step(`${t}2`, '2026-12-03T00:00:00Z'), step(`${t}3`, '2026-12-04T00:00:00Z')],
    }));
    const text = weekLoad(many, now);
    expect(text).toContain('Перегруз');
    expect(text).toContain('3 дедлайна');
  });

  it('ignores submitted tracks', () => {
    expect(weekLoad([{ ...kiro, status: 'submitted' }], now)).toContain('ничего не горит');
  });
});

describe('dropLine', () => {
  it('groups stalled steps by kind of work and names the usual one', () => {
    expect(dropLine(['Demo video', 'Demo videos for both entries', 'Working MVP'])).toBe('Брошено 3, чаще всего на видео (2), потом MVP (1)');
  });
  it('is silent with no drops', () => {
    expect(dropLine([])).toBeNull();
  });
  it('ends the week summary when there are drops', () => {
    expect(weekLoad([], now, ['Blog posts on dev.to'])).toContain('Брошено 1, чаще всего на тексте и блоге (1)');
  });
});

describe('statsLine', () => {
  it('gives the honest record with the money', () => {
    expect(statsLine({ submitted: 4, won: 1, lost: 2, dropped: 1, prize_usd: 1500 })).toBe('Счёт: подал 4, выиграл 1, не прошёл 2, ждёт 1, брошено 1. Призы $1,500');
  });
  it('is silent before anything was sent or dropped', () => {
    expect(statsLine({ submitted: 0, won: 0, lost: 0, dropped: 0, prize_usd: 0 })).toBeNull();
  });
  it('ends the week summary', () => {
    expect(weekLoad([], now, [], { submitted: 2, won: 0, lost: 0, dropped: 0, prize_usd: 0 })).toContain('Счёт: подал 2, выиграл 0, не прошёл 0, ждёт 2, брошено 0. Призы $0');
  });
});
