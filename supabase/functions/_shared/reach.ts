import { z } from 'zod';

/** Rows of his that a word can change or take out, besides the things of the day and the goals. The database allows the same columns. */
export type RowKind = 'income' | 'invest' | 'post' | 'step' | 'idea' | 'drill' | 'scene';
export type Row = {
  id: string; what: RowKind; title: string;
  /** What tells it from the others, for the model to read. */
  note?: string;
  /** A step that is ticked, or money that came. */
  done?: boolean;
  /** Money: how much of it there is, and how much of that came in parts. */
  sum?: number; paid?: number;
  /** Counted in coins, grams or shares, so it has a number and a price of its own. */
  counted?: boolean;
};
export type Asked = {
  title?: string | null; day?: string | null; text?: string | null; amount?: number | null; currency?: string | null; qty?: number | null; price?: number | null; min?: number | null;
};
type Value = string | number | boolean | null | { t: string };
export type Cols = Record<string, Value>;

export const ROW_NAMES: Record<RowKind, string> = { income: 'доход', invest: 'вложение', post: 'пост', step: 'сделанный шаг', idea: 'проект', drill: 'спорт', scene: 'сделано сегодня' };
export const IDEA_STAGES = ['spark', 'research', 'building', 'launched', 'shelved'] as const;

const PITCH = 300, POST = 4000, WORDS = 160, NOTE = 300; // no longer than the columns hold
const INCOME_CURRENCIES = ['TJS', 'USD', 'RUB', 'EUR'], INVEST_CURRENCIES = ['TJS', 'USD'];

const given = (cols: Record<string, Value | undefined>): Cols =>
  Object.fromEntries(Object.entries(cols).filter((c): c is [string, Value] => c[1] !== null && c[1] !== undefined && c[1] !== false));

/** The columns his words change in this row; null when they change nothing there. */
export function colsOf(row: Row, d: Asked, today: string): Cols | null {
  const said = d.text?.trim() || null, one = d.title ?? said;
  const cols = ((): Cols => {
    switch (row.what) {
      case 'income':
        return given({ title: d.title, amount: d.amount, paid: d.amount && row.paid ? Math.min(row.paid, d.amount) : null, currency: INCOME_CURRENCIES.includes(d.currency ?? '') && d.currency, received_on: Boolean(d.day && d.day <= today) && d.day });
      case 'invest':
        return given({ title: d.title, amount: d.amount, currency: INVEST_CURRENCIES.includes(d.currency ?? '') && d.currency, ...(row.counted ? { qty: d.qty, price: d.price } : {}) });
      case 'post': return given({ body: said?.slice(0, POST), on_day: d.day });
      // The name in the database stays: the app finds its own steps by it.
      case 'step': return given({ ru: d.title ? { t: d.title } : null, due_at: d.day ? `${d.day}T23:59:00+05:00` : null, minutes: d.min });
      case 'idea': return given({ title: d.title, pitch: said?.slice(0, PITCH) });
      case 'drill': return given({ words: one?.slice(0, WORDS) });
      case 'scene': return given({ note: one?.slice(0, NOTE) });
    }
  })();
  return Object.keys(cols).length ? cols : null;
}

/** «Убери» about what is not thrown away: a project goes on the shelf, a ticked step is open again. */
export const putAside = (row: Row): Cols | null => (row.what === 'idea' ? { status: 'shelved' } : row.what === 'step' && row.done ? { done_at: null } : null);
/** «Готово» about a row: the promised money came, the draft is published. */
export const closed = (row: Row, today: string): Cols | null =>
  (row.what === 'income' && !row.done ? { arrived: true, paid: row.sum ?? 0, received_on: today } : row.what === 'post' && !row.done ? { status: 'posted' } : null);

const rate = z.coerce.number().positive().lt(1000);
const SETTINGS = {
  theme: z.enum(['auto', 'light', 'dark']), voice: z.enum(['loud', 'quiet', 'mute']), usd_rate: rate, rub_rate: rate, eur_rate: rate,
} as const;
export type Setting = keyof typeof SETTINGS;
export const SETTING_NAMES: Record<Setting, string> = { theme: 'Тема', voice: 'Мой голос', usd_rate: 'Курс доллара', rub_rate: 'Курс рубля', eur_rate: 'Курс евро' };
export const settingKey = z.enum(['theme', 'voice', 'usd_rate', 'rub_rate', 'eur_rate']);
/** The value as the settings hold it; null when it is not one of theirs. */
export function settingOf(what: Setting, to: unknown): string | number | null {
  const read = SETTINGS[what].safeParse(to);
  return read.success ? read.data : null;
}
