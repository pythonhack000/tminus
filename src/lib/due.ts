import { dictFor, type Lang } from '../i18n';
import { formatDushanbe, tMinus } from './countdown';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Dushanbe is UTC+5 all year. */
const DUSHANBE_OFFSET_MS = 5 * 60 * 60 * 1000;
const LOCALE: Record<Lang, string> = { en: 'en-GB', ru: 'ru-RU' };

const shortFmt = (lang: Lang) => new Intl.DateTimeFormat(LOCALE[lang], { day: 'numeric', month: 'short', timeZone: 'Asia/Dushanbe' });
const fullRu = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Dushanbe' });

/** Calendar day number in Dushanbe, so "today" flips at local midnight. */
export const dushanbeDay = (d: Date): number => Math.floor((d.getTime() + DUSHANBE_OFFSET_MS) / DAY_MS);

export type Due = { text: string; isLate: boolean; isSoon: boolean };

/** "14 Dec" or "14 дек." in Dushanbe time. */
export const shortDate = (iso: string, lang: Lang = 'en'): string => shortFmt(lang).format(new Date(iso)).replace(/\.$/, '');

/** Date and time: "16 DEC 17:00" or "16 дек., 17:00". */
export const formatDate = (iso: string, lang: Lang = 'en'): string => (lang === 'ru' ? fullRu.format(new Date(iso)) : formatDushanbe(iso));

/** How a due date reads next to a step: overdue and today stand out, the rest is a plain date. */
export function dueText(iso: string, now: Date, lang: Lang = 'en'): Due {
  const t = dictFor(lang);
  const days = dushanbeDay(new Date(iso)) - dushanbeDay(now);
  if (days < 0) return { text: days === -1 ? t.overdueYesterday : t.overdueDays(-days), isLate: true, isSoon: false };
  if (days === 0) return { text: t.dueToday, isLate: false, isSoon: true };
  if (days === 1) return { text: t.dueTomorrow, isLate: false, isSoon: true };
  return { text: t.dueOn(shortDate(iso, lang)), isLate: false, isSoon: false };
}

/** A short countdown for dense rows: "5d 23h", "7h 12m", "Closed", "No date". */
export function shortLeft(deadline: string | null, now: Date, lang: Lang = 'en'): string {
  const t = dictFor(lang);
  const left = tMinus(deadline, now);
  if (left.state === 'rolling') return t.noDate;
  if (left.state === 'closed') return t.closed;
  return left.days > 0 ? `${left.days}${t.unitD} ${left.hours}${t.unitH}` : `${left.hours}${t.unitH} ${left.minutes}${t.unitM}`;
}
