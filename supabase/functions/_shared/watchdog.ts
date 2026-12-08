import { DUSHANBE_TZ } from './time.ts';

/** Days the scout routine runs (0 = Sunday), matching its cron `0 4 * * 0,3` in docs/routines.md. */
export const SCOUT_DAYS = [0, 3] as const;
/** By this Dushanbe hour the scout has sent its summary; it starts at 09:01. */
export const SCOUT_DEADLINE_HOUR = 10;

const dayParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: DUSHANBE_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  weekday: 'short',
  hourCycle: 'h23',
});
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dushanbe(now: Date) {
  const p = Object.fromEntries(dayParts.formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), weekday: WEEKDAYS.indexOf(String(p.weekday)) };
}

export const dushanbeDate = (now: Date) => dushanbe(now).date;

/** Ledger key the notify endpoint writes when the scout reports. */
export const scoutMark = (now: Date) => `scout:${dushanbeDate(now)}`;

/** The alert to send when today is a scout day, it is past the deadline and the scout sent nothing; else null. */
export function scoutMissed(now: Date, sent: ReadonlySet<string>): { key: string; text: string } | null {
  const { date, hour, weekday } = dushanbe(now);
  if (!(SCOUT_DAYS as readonly number[]).includes(weekday) || hour < SCOUT_DEADLINE_HOUR) return null;
  const key = `scout-missed:${date}`;
  if (sent.has(`scout:${date}`) || sent.has(key)) return null;
  return {
    key,
    text: 'T-minus\nСкаут сегодня не отработал: к 10:00 сводки нет. Открой рутину T-minus scout и посмотри лог последнего прогона.',
  };
}
