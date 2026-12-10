import { describe, expect, it } from 'vitest';
import { dueText, shortLeft } from './due';

// 17:00 in Dushanbe.
const now = new Date('2026-12-10T12:00:00Z');

describe('dueText', () => {
  it('flags a past date as overdue with the number of days', () => {
    expect(dueText('2026-12-07T06:00:00Z', now)).toEqual({ text: 'overdue 3 days', isLate: true, isSoon: false });
    expect(dueText('2026-12-09T06:00:00Z', now).text).toBe('overdue since yesterday');
  });

  it('counts days by the Dushanbe calendar', () => {
    // 23:30 Dushanbe today, even though it is past noon UTC.
    expect(dueText('2026-12-10T18:30:00Z', now)).toEqual({ text: 'due today', isLate: false, isSoon: true });
    // 00:30 Dushanbe tomorrow.
    expect(dueText('2026-12-10T19:30:00Z', now).text).toBe('due tomorrow');
  });

  it('gives a plain date further out', () => {
    expect(dueText('2026-12-14T06:00:00Z', now)).toEqual({ text: 'due 14 Dec', isLate: false, isSoon: false });
  });
});

describe('shortLeft', () => {
  it('shows days and hours, then hours and minutes on the last day', () => {
    expect(shortLeft('2026-12-16T12:00:00Z', now)).toBe('6d 0h');
    expect(shortLeft('2026-12-10T19:30:00Z', now)).toBe('7h 30m');
  });

  it('names closed and undated deadlines', () => {
    expect(shortLeft('2026-12-01T00:00:00Z', now)).toBe('Closed');
    expect(shortLeft(null, now)).toBe('No date');
  });
});

describe('Russian', () => {
  it('declines days and uses Russian dates and units', () => {
    expect(dueText('2026-12-07T06:00:00Z', now, 'ru').text).toBe('просрочено на 3 дня');
    expect(dueText('2026-12-05T06:00:00Z', now, 'ru').text).toBe('просрочено на 5 дней');
    expect(dueText('2026-11-09T06:00:00Z', now, 'ru').text).toBe('просрочено на 31 день');
    expect(dueText('2026-12-14T06:00:00Z', now, 'ru').text).toBe('до 14 дек');
    expect(dueText('2026-12-10T18:30:00Z', now, 'ru').text).toBe('сегодня');
    expect(shortLeft('2026-12-16T12:00:00Z', now, 'ru')).toBe('6д 0ч');
    expect(shortLeft(null, now, 'ru')).toBe('Без срока');
  });
});
