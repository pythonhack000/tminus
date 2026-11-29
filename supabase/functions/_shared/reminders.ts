import { formatDushanbe } from './time.ts';

/** Hours before a deadline at which one reminder is sent: 7d, 3d, 1d, 6h. */
export const THRESHOLDS_H = [168, 72, 24, 6] as const;

const HOUR = 3600 * 1000;

export type RemindItem = { key: string; title: string; dueAt: string | null };
export type Reminder = { key: string; threshold: number; text: string };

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
    return [{ key, threshold, text: `T-minus: ${item.title}, ${phrase(hoursLeft)}. Due ${formatDushanbe(item.dueAt)} Dushanbe.` }];
  });
}

/** One Telegram message for a whole run, most urgent line first. */
export function digest(reminders: Reminder[]): string | null {
  if (!reminders.length) return null;
  const lines = [...reminders]
    .sort((a, b) => a.threshold - b.threshold)
    .map((r) => r.text.replace(/^T-minus: /, ''));
  return ['T-minus', ...lines].join('\n');
}
