import { describe, expect, it } from 'vitest';
import { digest, digestKeyboard, dueReminders, stepItems } from './reminders';
import { heardAs, LILITH } from './voice';

const H = 3600 * 1000;
const item = (dueAt: string | null) => ({ key: 'track:1', title: 'Kiroween 2026', dueAt });

describe('dueReminders', () => {
  it('skips items without a due date', () => {
    expect(dueReminders([item(null)], new Date('2026-11-29T00:00:00Z'), new Set())).toEqual([]);
  });

  it('fires the 7 day reminder when 5 days are left', () => {
    const now = new Date('2026-11-29T00:00:00Z');
    const due = new Date(now.getTime() + 5 * 24 * H).toISOString();
    expect(dueReminders([item(due)], now, new Set()).map((r) => r.threshold)).toEqual([168]);
  });

  it('stays quiet when that reminder was already sent', () => {
    const now = new Date('2026-11-29T00:00:00Z');
    const due = new Date(now.getTime() + 5 * 24 * H).toISOString();
    expect(dueReminders([item(due)], now, new Set(['track:1:168']))).toEqual([]);
  });

  it('sends only the tightest reminder after a long sleep', () => {
    const now = new Date('2026-11-29T00:00:00Z');
    const due = new Date(now.getTime() + 2 * H).toISOString();
    const out = dueReminders([item(due)], now, new Set());
    expect(out).toHaveLength(1);
    expect(out[0].threshold).toBe(6);
  });

  it('fires the 6 hour reminder at 21:00 Dushanbe before a 03:00 deadline', () => {
    const out = dueReminders([item('2026-12-05T03:00:00+05:00')], new Date('2026-12-04T21:00:00+05:00'), new Set(['track:1:168', 'track:1:72', 'track:1:24']));
    expect(out.map((r) => r.threshold)).toEqual([6]);
  });

  it('ignores deadlines that already passed', () => {
    expect(dueReminders([item('2026-11-01T00:00:00Z')], new Date('2026-11-29T00:00:00Z'), new Set())).toEqual([]);
  });

  it('names the item and the Dushanbe deadline in the text', () => {
    const [r] = dueReminders([item('2026-12-05T03:00:00+05:00')], new Date('2026-12-04T21:00:00+05:00'), new Set());
    expect(r.text).toBe('Kiroween 2026: осталось 6 часов, до 5 декабря, 03:00');
    expect(r.key).toBe('track:1:6');
  });
});

describe('digest', () => {
  it('joins all due reminders into one message, tightest first', async () => {
    const { digest } = await import('./reminders');
    const text = digest([
      { key: 'a:168', threshold: 168, text: 'Cloud9: осталось 6 дней, до 13 января, 00:00' },
      { key: 'b:6', threshold: 6, text: 'Kiroween: осталось 5 часов, до 5 декабря, 03:00' },
    ]);
    const [head, ...lines] = (text ?? '').split('\n');
    expect(head).toMatch(heardAs(LILITH.bot.burns));
    expect(lines).toEqual(['Kiroween: осталось 5 часов, до 5 декабря, 03:00', 'Cloud9: осталось 6 дней, до 13 января, 00:00']);
  });

  it('returns null when nothing is due', async () => {
    const { digest } = await import('./reminders');
    expect(digest([])).toBeNull();
  });
});

describe('digestKeyboard', () => {
  it('offers a done button for each step reminder, tightest first, none for application deadlines', () => {
    const now = new Date('2026-12-04T00:00:00Z');
    const out = dueReminders([
      { key: 'track:1', title: 'Kiroween', dueAt: '2026-12-04T22:00:00Z' },
      { key: 'milestone:a:x', title: 'Kiroween: Blog posts', dueAt: '2026-12-04T13:00:00Z', step: { id: 'a', title: 'Blog posts' } },
      { key: 'milestone:b:x', title: 'Kiroween: Demo video', dueAt: '2026-12-04T05:00:00Z', step: { id: 'b', title: 'Demo video' } },
    ], now, new Set());
    expect(digestKeyboard(out)).toEqual([
      [{ text: 'Готово: Demo video', callback_data: 'tick:b' }],
      [{ text: 'Готово: Blog posts', callback_data: 'tick:a' }],
    ]);
  });
});

describe('stepItems', () => {
  const open = [
    { id: 'a', title: 'Results announced', due_at: '2026-12-30T20:00:00Z' },
    { id: 'b', title: 'Optional: edit submission before deadline', due_at: '2026-12-27T07:45:00Z' },
    { id: 'c', title: 'Send the receipt', due_at: '2026-12-27T07:45:00Z' },
  ];

  it('drops optional steps once it is sent in', () => {
    expect(stepItems('FinTech', true, open).map((i) => i.title)).toEqual(['FinTech', 'FinTech: Send the receipt']);
    expect(stepItems('FinTech', false, open)).toHaveLength(3);
  });

  it('tells of results once, the day before, with no alarm and no button', () => {
    const items = stepItems('FinTech', true, open.slice(0, 1));
    expect(dueReminders(items, new Date('2026-12-28T00:00:00Z'), new Set())).toEqual([]);
    const due = dueReminders(items, new Date('2026-12-30T00:00:00Z'), new Set());
    expect(digest(due)).not.toMatch(heardAs(LILITH.bot.burns));
    expect(digest(due)).toContain('FinTech');
    expect(digestKeyboard(due)).toEqual([]);
  });
});
