import { tMinus } from './countdown';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Dushanbe is UTC+5 all year. */
const DUSHANBE_OFFSET_MS = 5 * 60 * 60 * 1000;
const SHORT_DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Dushanbe' });

/** Calendar day number in Dushanbe, so "today" flips at local midnight. */
export const dushanbeDay = (d: Date): number => Math.floor((d.getTime() + DUSHANBE_OFFSET_MS) / DAY_MS);

export type Due = { text: string; isLate: boolean; isSoon: boolean };

/** How a due date reads next to a step: overdue and today stand out, the rest is a plain date. */
export function dueText(iso: string, now: Date): Due {
  const days = dushanbeDay(new Date(iso)) - dushanbeDay(now);
  if (days < 0) return { text: days === -1 ? 'overdue since yesterday' : `overdue ${-days} days`, isLate: true, isSoon: false };
  if (days === 0) return { text: 'due today', isLate: false, isSoon: true };
  if (days === 1) return { text: 'due tomorrow', isLate: false, isSoon: true };
  return { text: `due ${SHORT_DATE.format(new Date(iso))}`, isLate: false, isSoon: false };
}

/** A short countdown for dense rows: "5d 23h", "7h 12m", "Closed", "No date". */
export function shortLeft(deadline: string | null, now: Date): string {
  const t = tMinus(deadline, now);
  if (t.state === 'rolling') return 'No date';
  if (t.state === 'closed') return 'Closed';
  return t.days > 0 ? `${t.days}d ${t.hours}h` : `${t.hours}h ${t.minutes}m`;
}

export const shortDate = (iso: string): string => SHORT_DATE.format(new Date(iso));
