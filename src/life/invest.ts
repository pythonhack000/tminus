import { CURRENCIES, todayInDushanbe, type Currency } from './model';
import { inSomoni } from './moneyModel';
import { LINES } from './voice';

export const INVEST_KINDS = ['crypto', 'gold', 'stock', 'deposit', 'business', 'stuck'] as const;
export type InvestKind = (typeof INVEST_KINDS)[number];
/** Kinds counted in pieces: coins, grams, shares. Their price is per piece. */
export const BY_UNIT: readonly InvestKind[] = ['crypto', 'gold', 'stock'];
export type Mark = { at: string; price: number };

export type Investment = {
  id: string;
  title: string;
  kind: InvestKind;
  /** What he paid, in total. */
  amount: number;
  currency: 'TJS' | 'USD';
  invested_on: string;
  qty: number | null;
  /** Per piece for coins, grams and shares; the whole value for a business. */
  price: number | null;
  marks: Mark[];
  /** Yearly percent, deposits only. */
  rate: number | null;
  till: string | null;
  note: string | null;
};

/** One investment with what it is worth now; null worth when nobody priced it, and always for stuck money. */
export type Holding = Investment & {
  worth: number | null;
  gain: number | null;
  gainPct: number | null;
  /** Days since he last typed a price, for what has one. */
  staleDays: number | null;
  age: number;
};
type Totals = { currency: Currency; amount: number }[];

export type Portfolio = {
  holdings: Holding[];
  invested: Totals;
  worth: Totals;
  gain: Totals;
  /** Money that is his but not in his hands; not part of invested or worth. */
  stuck: Totals;
  inTjs: { invested: number; worth: number } | null;
  line: string;
};

const DAY = 24 * 3600 * 1000;
const STALE_DAYS = 30;
const STUCK_DAYS = 14;
const cents = (n: number) => Math.round(n * 100) / 100;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/** Per currency in a fixed order, negatives kept: a loss is a number too. Summed in cents. */
function sumBy(rows: { currency: Currency; amount: number }[]): Totals {
  return CURRENCIES.flatMap((currency) => {
    const own = rows.filter((r) => r.currency === currency);
    return own.length ? [{ currency, amount: own.reduce((s, r) => s + Math.round(r.amount * 100), 0) / 100 }] : [];
  });
}

/** Simple interest up to today or the end of the deposit, whichever comes first. */
function depositWorth(i: Investment, today: string): number {
  if (i.rate === null) return i.amount;
  const end = i.till && i.till < today ? i.till : today;
  return cents(i.amount * (1 + (i.rate / 100) * (Math.max(0, daysBetween(i.invested_on, end)) / 365)));
}

function worthOf(i: Investment, today: string): number | null {
  if (i.kind === 'stuck') return null;
  if (i.kind === 'deposit') return depositWorth(i, today);
  if (i.price === null) return null;
  return BY_UNIT.includes(i.kind) ? cents((i.qty ?? 0) * i.price) : i.price;
}

function holdingOf(i: Investment, today: string): Holding {
  const worth = worthOf(i, today);
  const priced = i.kind !== 'stuck' && i.kind !== 'deposit';
  const lastMark = i.marks.at(-1)?.at;
  return {
    ...i,
    worth,
    gain: worth === null ? null : cents(worth - i.amount),
    gainPct: worth === null ? null : Math.round(((worth - i.amount) / i.amount) * 10000) / 10000,
    staleDays: priced && lastMark ? daysBetween(lastMark, today) : null,
    age: daysBetween(i.invested_on, today),
  };
}

function lineOf(holdings: Holding[], rate: number | null): string {
  if (!holdings.length) return LINES.screens.invest.empty;
  const working = holdings.filter((h) => h.kind !== 'stuck');
  const stuck = holdings.filter((h) => h.kind === 'stuck').sort((a, b) => b.age - a.age)[0];
  if (stuck && (stuck.age > STUCK_DAYS || !working.length)) return LINES.invest.stuck(stuck.title, stuck.age);
  const stale = working.filter((h) => (h.staleDays ?? 0) > STALE_DAYS).sort((a, b) => (b.staleDays ?? 0) - (a.staleDays ?? 0))[0];
  if (stale) return LINES.invest.stale(stale.title, stale.staleDays ?? 0);
  const valued = working.flatMap((h) => (h.worth === null ? [] : [{ ...h, worth: h.worth }]));
  if (!valued.length) return LINES.invest.noValue;
  const oneCurrency = valued.every((h) => h.currency === valued[0].currency);
  const cost = oneCurrency ? valued.reduce((s, h) => s + h.amount, 0) : inSomoni(valued, rate);
  const now = oneCurrency ? valued.reduce((s, h) => s + h.worth, 0) : inSomoni(valued.map((h) => ({ amount: h.worth, currency: h.currency })), rate);
  if (cost === null || now === null) return LINES.money.noRate;
  const pct = Math.round(((now - cost) / cost) * 100);
  return pct > 0 ? LINES.invest.up(pct) : pct < 0 ? LINES.invest.down(-pct) : LINES.invest.flat;
}

/** His investments: what went in, what it is worth by his last price, and what is stuck on the way to him. */
export function buildPortfolio(investments: Investment[], rate: number | null, now: Date): Portfolio {
  const today = todayInDushanbe(now);
  const holdings = [...investments].sort((a, b) => b.invested_on.localeCompare(a.invested_on)).map((i) => holdingOf(i, today));
  const working = holdings.filter((h) => h.kind !== 'stuck');
  // Nobody priced it yet: count it at cost, so the total does not drop.
  const worthRows = working.map((h) => ({ currency: h.currency, amount: h.worth ?? h.amount }));
  const invested = inSomoni(working, rate);
  const worth = inSomoni(worthRows, rate);
  return {
    holdings,
    invested: sumBy(working),
    worth: sumBy(worthRows),
    gain: sumBy(working.flatMap((h) => (h.gain === null ? [] : [{ currency: h.currency, amount: h.gain }]))),
    stuck: sumBy(holdings.filter((h) => h.kind === 'stuck')),
    inTjs: invested !== null && worth !== null ? { invested, worth } : null,
    line: lineOf(holdings, rate),
  };
}
