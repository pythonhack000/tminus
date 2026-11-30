import { formatDushanbe } from './time.ts';

/** Hours before a deadline at which one reminder is sent: 7d, 3d, 1d, 6h. */
export const THRESHOLDS_H = [168, 72, 24, 6] as const;

const HOUR = 3600 * 1000;

type Step = { id: string; title: string };
export type RemindItem = { key: string; title: string; dueAt: string | null; step?: Step };
export type Reminder = { key: string; threshold: number; text: string; step?: Step };

function phrase(hoursLeft: number): string {
  if (hoursLeft >= 48) return `${Math.floor(hoursLeft / 24)} days left`;
  if (hoursLeft >= 2) return `${Math.floor(hoursLeft)} hours left`;
  return 'under 2 hours left';
}

/**
 * For each item, the smallest threshold already crossed and not yet sent.
 * At most one message per item per run, so a sleeping cron never sends a burst.
 */
export function dueReminders(items: RemindItem[], now: Date, sent: ReadonlySet<string>): Reminder[] {
  return items.flatMap((item) => {
    if (!item.dueAt) return [];
    const hoursLeft = (Date.parse(item.dueAt) - now.getTime()) / HOUR;
    if (!(hoursLeft > 0)) return [];
    const crossed = THRESHOLDS_H.filter((t) => hoursLeft <= t);
    if (!crossed.length) return [];
    const threshold = Math.min(...crossed);
    const key = `${item.key}:${threshold}`;
    if (sent.has(key)) return [];
    const text = `T-minus: ${item.title}, ${phrase(hoursLeft)}. Due ${formatDushanbe(item.dueAt)} Dushanbe.`;
    return [{ key, threshold, text, ...(item.step ? { step: item.step } : {}) }];
  });
}

const tightestFirst = (reminders: Reminder[]) => [...reminders].sort((a, b) => a.threshold - b.threshold);

/** A done button under the digest for every step reminder, in the digest's order. */
export function digestKeyboard(reminders: Reminder[]): { text: string; callback_data: string }[][] {
  return tightestFirst(reminders).flatMap((r) => (r.step ? [[{ text: `Готово: ${r.step.title}`, callback_data: `tick:${r.step.id}` }]] : []));
}

/** One Telegram message for a whole run, most urgent line first. */
export function digest(reminders: Reminder[]): string | null {
  if (!reminders.length) return null;
  const lines = tightestFirst(reminders)
    .map((r) => r.text.replace(/^T-minus: /, ''));
  return ['T-minus', ...lines].join('\n');
}
