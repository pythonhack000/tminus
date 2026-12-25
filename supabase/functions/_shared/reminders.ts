import type { Keyboard } from './bot.ts';
import { isClaudes, sendOf } from './moves.ts';
import { sayDushanbe } from './time.ts';
import { LINES, plural } from './voice.ts';

/** Hours before a deadline at which one reminder is sent: 7d, 3d, 1d, 6h. */
export const THRESHOLDS_H = [168, 72, 24, 6] as const;

/** News he can only wait for gets one word, the day before. */
const CALM_H = [24] as const;

const HOUR = 3600 * 1000;

type Step = { id: string; title: string };
/** calm: nothing for him to do there, the day itself is the news. */
export type RemindItem = { key: string; title: string; dueAt: string | null; step?: Step; calm?: boolean };
export type Reminder = { key: string; threshold: number; text: string; step?: Step; calm?: boolean };

const RESULTS = 'Results announced', OPTIONAL = /^optional\b/i;
type Open = { id: string; title: string; due_at: string | null; minutes: number | null; ru: { t?: string } | null };

/**
 * The steps of a track that are worth a reminder. Once it is sent in, what is left is optional or a matter of waiting.
 * A step with minutes already stands in his day, and Claude's steps are not his to hear about.
 */
export function stepItems(track: string, kind: string, submitted: boolean, open: Open[]): RemindItem[] {
  return open.flatMap((m): RemindItem[] => {
    // The due date is in the key, so moving a step's deadline starts its reminders over.
    const key = `milestone:${m.id}:${m.due_at}`;
    if (m.title === RESULTS) return [{ key, title: track, dueAt: m.due_at, calm: true }];
    if (submitted && OPTIONAL.test(m.title)) return [];
    if (m.minutes !== null || isClaudes({ kind: 'step', cat: sendOf(kind), what: m.title, say: m.ru?.t ?? null })) return [];
    const title = m.ru?.t ?? m.title;
    return [{ key, title: `${track}: ${title}`, dueAt: m.due_at, step: { id: m.id, title } }];
  });
}

function phrase(hoursLeft: number): string {
  const days = Math.floor(hoursLeft / 24);
  const hours = Math.floor(hoursLeft);
  if (hoursLeft >= 48) return `осталось ${days} ${plural(days, 'день', 'дня', 'дней')}`;
  if (hoursLeft >= 2) return `${plural(hours, 'остался', 'осталось', 'осталось')} ${hours} ${plural(hours, 'час', 'часа', 'часов')}`;
  return 'меньше двух часов';
}

/**
 * For each item, the smallest threshold already crossed and not yet sent.
 * At most one message per item per run, so a sleeping cron never sends a burst.
 */
export function dueReminders(items: RemindItem[], now: Date, sent: ReadonlySet<string>): Reminder[] {
  return items.flatMap((item): Reminder[] => {
    if (!item.dueAt) return [];
    const hoursLeft = (Date.parse(item.dueAt) - now.getTime()) / HOUR;
    if (!(hoursLeft > 0)) return [];
    const crossed = (item.calm ? CALM_H : THRESHOLDS_H).filter((t) => hoursLeft <= t);
    if (!crossed.length) return [];
    const threshold = Math.min(...crossed);
    const key = `${item.key}:${threshold}`;
    if (sent.has(key)) return [];
    if (item.calm) return [{ key, threshold, calm: true, text: LINES.bot.results(item.title, sayDushanbe(item.dueAt)) }];
    const text = `${item.title}: ${phrase(hoursLeft)}, до ${sayDushanbe(item.dueAt)}`;
    return [{ key, threshold, text, ...(item.step ? { step: item.step } : {}) }];
  });
}

const tightestFirst = (reminders: Reminder[]) => [...reminders].sort((a, b) => a.threshold - b.threshold);

/** A done button under the digest for every step reminder, in the digest's order. */
export function digestKeyboard(reminders: Reminder[]): Keyboard {
  return tightestFirst(reminders).flatMap((r) => (r.step ? [[{ text: `Готово: ${r.step.title}`, callback_data: `tick:${r.step.id}` }]] : []));
}

/** One Telegram message for a whole run, most urgent line first. */
export function digest(reminders: Reminder[]): string | null {
  if (!reminders.length) return null;
  const burning = tightestFirst(reminders.filter((r) => !r.calm)), waiting = reminders.filter((r) => r.calm);
  return [...(burning.length ? [LINES.bot.burns, ...burning.map((r) => r.text)] : []), ...waiting.map((r) => r.text)].join('\n');
}
