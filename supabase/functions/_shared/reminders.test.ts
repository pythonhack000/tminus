import { describe, expect, it } from 'vitest';
import { digestKeyboard, dueReminders } from './reminders';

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
    expect(r.text).toContain('Kiroween 2026');
    expect(r.text).toContain('05 DEC 03:00');
    expect(r.key).toBe('track:1:6');
  });
});

describe('digest', () => {
  it('joins all due reminders into one message, tightest first', async () => {
    const { digest } = await import('./reminders');
    const text = digest([
      { key: 'a:168', threshold: 168, text: 'T-minus: Cloud9, 6 days left. Due 13 JAN 00:00 Dushanbe.' },
      { key: 'b:6', threshold: 6, text: 'T-minus: Kiroween, 5 hours left. Due 05 DEC 03:00 Dushanbe.' },
    ]);
    expect(text).toBe('T-minus\nKiroween, 5 hours left. Due 05 DEC 03:00 Dushanbe.\nCloud9, 6 days left. Due 13 JAN 00:00 Dushanbe.');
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
