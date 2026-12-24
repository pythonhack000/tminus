import { DUSHANBE_TZ, tMinus } from '../lib/countdown';

export const CURRENCIES = ['TJS', 'USD', 'RUB', 'EUR'] as const;
export type Currency = (typeof CURRENCIES)[number];
export const INCOME_KINDS = ['swarm', 'prize', 'job', 'investment', 'other'] as const;
export type IncomeKind = (typeof INCOME_KINDS)[number];
export type EventKind = 'took' | 'submitted' | 'replied' | 'interview' | 'offer' | 'won' | 'lost' | 'money' | 'idea' | 'invested' | 'project';

export type Income = {
  id: string;
  kind: IncomeKind;
  title: string;
  amount: number;
  currency: Currency;
  received_on: string;
  track_id: string | null;
  /** False for a won prize that has not fully come in; only its paid part counts in totals. */
  arrived: boolean;
  /** What came in so far of a prize still on its way. */
  paid: number;
  /** When the organisers promised to pay. */
  due_on: string | null;
};

export type LifeEvent = { id: number; kind: EventKind; at: string; title: string; amount: number | null; currency: Currency | null };

export type Note = {
  id: string;
  kind: 'voice' | 'photo' | 'text';
  body: string;
  project: string;
  transcribed: boolean;
  duration_s: number | null;
  idea_id: string | null;
  /** What she said to his question. */
  answer?: string | null;
  /** How it got its idea: a shared word, the note before it, his own move, the Sunday sort, or what it says. */
  routed_by: 'word' | 'thread' | 'manual' | 'week' | 'sense' | null;
  routed_word: string | null;
  created_at: string;
  photo_path: string | null;
  /** Null while nobody has sorted it yet. */
  sorted_at: string | null;
  /** What came of it. */
  note_deeds: { id: string; title: string; undone_at: string | null }[];
};

export const CURRENCY_SIGN: Record<Currency, string> = { TJS: 'смн', USD: '$', RUB: '₽', EUR: '€' };
export const INCOME_LABEL: Record<IncomeKind, string> = {
  swarm: 'Swarm', prize: 'приз', job: 'работа', investment: 'инвестиции', other: 'другое',
};

const whole = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatMoney = (amount: number, currency: Currency) =>
  `${(Number.isInteger(amount) ? whole : cents).format(amount)} ${CURRENCY_SIGN[currency]}`;

/** Sums per currency, in a fixed order; there is no honest rate to convert them into one number. */
export function totalsByCurrency(incomes: Pick<Income, 'amount' | 'currency'>[]): { currency: Currency; total: number }[] {
  return CURRENCIES
    .map((currency) => ({
      currency,
      // Cents, so 0.1 + 0.2 stays 0.3.
      total: incomes.filter((i) => i.currency === currency).reduce((sum, i) => sum + Math.round(i.amount * 100), 0) / 100,
    }))
    .filter((t) => t.total > 0);
}

const dayFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: DUSHANBE_TZ, day: '2-digit', month: '2-digit' });
const timeFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: DUSHANBE_TZ, hour: '2-digit', minute: '2-digit' });
export const formatDay = (iso: string) => dayFormat.format(new Date(iso));
export const formatDayTime = (iso: string) => `${formatDay(iso)} ${timeFormat.format(new Date(iso))}`;

/** Today in Dushanbe as YYYY-MM-DD, the default date of a new income. */
export const todayInDushanbe = (now: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: DUSHANBE_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

const WEEK_MS = 7 * 24 * 3600 * 1000;
export const weekAgo = (now: Date) => new Date(now.getTime() - WEEK_MS).toISOString();

/** The time left to apply, short enough for the bottom of a card. */
export function countdown(deadline: string | null, now: Date): { text: string; urgent: boolean } {
  const left = tMinus(deadline, now);
  if (left.state === 'rolling') return { text: 'без даты', urgent: false };
  if (left.state === 'closed') return { text: 'закрыто', urgent: false };
  const text = left.days > 0 ? `${left.days} д ${left.hours} ч` : `${left.hours} ч ${String(left.minutes).padStart(2, '0')} м`;
  return { text, urgent: left.urgent };
}

/** What a row of the week says, as a stamp: real results in ink red, decisions and misses faded. */
export const EVENT_STAMP: Record<EventKind, { stamp: string; line: string; red: boolean }> = {
  took: { stamp: 'ВЗЯЛ', line: 'Взял в работу', red: false },
  submitted: { stamp: 'ПОДАЛ', line: 'Подал', red: true },
  replied: { stamp: 'ОТВЕТ', line: 'Ответили', red: true },
  interview: { stamp: 'СОБЕС', line: 'Собеседование', red: true },
  offer: { stamp: 'ОФФЕР', line: 'Оффер', red: true },
  won: { stamp: 'ПОБЕДА', line: 'Победа', red: true },
  lost: { stamp: 'МИМО', line: 'Не прошёл', red: false },
  money: { stamp: 'ДЕНЬГИ', line: 'Деньги', red: true },
  idea: { stamp: 'ИДЕЯ', line: 'Идея', red: false },
  invested: { stamp: 'ВЛОЖИЛ', line: 'Вложил', red: true },
  project: { stamp: 'ПРОЕКТ', line: 'Проект в атласе', red: false },
};

/** The week as plain text for a Telegram post, oldest first, the way a week is told. */
export function weekPost(events: LifeEvent[], voiceNotes: number): string {
  const lines = [...events]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .map((e) => {
      const money = e.amount && e.currency ? `, ${formatMoney(e.amount, e.currency)}` : '';
      return `${formatDay(e.at)} ${EVENT_STAMP[e.kind].line}: ${e.title}${money}`;
    });
  if (voiceNotes > 0) lines.push(`Голосовых заметок за неделю: ${voiceNotes}`);
  return lines.join('\n');
}
