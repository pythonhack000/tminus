export const URGENT_HOURS = 72;
export const DUSHANBE_TZ = 'Asia/Dushanbe';

const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: DUSHANBE_TZ });
export const dayAt = (ms: number): string => dayFmt.format(ms);

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export type TMinus = {
  state: 'open' | 'closed' | 'rolling';
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  urgent: boolean;
};

const ZERO = { days: 0, hours: 0, minutes: 0, seconds: 0, urgent: false } as const;

export function tMinus(deadline: string | null, now: Date): TMinus {
  if (!deadline) return { state: 'rolling', ...ZERO };
  const left = Date.parse(deadline) - now.getTime();
  if (Number.isNaN(left)) return { state: 'rolling', ...ZERO };
  if (left <= 0) return { state: 'closed', ...ZERO };
  return {
    state: 'open',
    days: Math.floor(left / DAY),
    hours: Math.floor((left % DAY) / HOUR),
    minutes: Math.floor((left % HOUR) / MINUTE),
    seconds: Math.floor((left % MINUTE) / SECOND),
    urgent: left < URGENT_HOURS * HOUR,
  };
}

const formatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: DUSHANBE_TZ,
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function formatDushanbe(iso: string): string {
  const parts = Object.fromEntries(formatter.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${parts.day} ${String(parts.month).toUpperCase()} ${parts.hour}:${parts.minute}`;
}

const spoken = new Intl.DateTimeFormat('ru-RU', { timeZone: DUSHANBE_TZ, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** The same moment the way the bot says it: «5 декабря, 03:00». */
export function sayDushanbe(iso: string): string {
  const parts = Object.fromEntries(spoken.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${parts.day} ${parts.month}, ${parts.hour}:${parts.minute}`;
}
