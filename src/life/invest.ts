import { CURRENCIES, todayInDushanbe, type Currency } from './model';
import { inSomoni } from './moneyModel';
import { LINES } from './voice';

export type Investment = {
  id: string;
  title: string;
  amount: number;
  currency: Currency;
  invested_on: string;
  value_now: number | null;
  valued_on: string | null;
  note: string | null;
};

/** One investment with what it did: null gain until he types a value. */
export type Holding = Investment & { gain: number | null; gainPct: number | null; staleDays: number | null };
type Totals = { currency: Currency; amount: number }[];

export type Portfolio = {
  holdings: Holding[];
  invested: Totals;
  worth: Totals;
  gain: Totals;
  inTjs: { invested: number; worth: number } | null;
  line: string;
};

const DAY = 24 * 3600 * 1000;
const STALE_DAYS = 30;

/** Per currency in a fixed order, negatives kept: a loss is a number too. Summed in cents. */
function sumBy(rows: { currency: Currency; amount: number }[]): Totals {
  return CURRENCIES.flatMap((currency) => {
    const own = rows.filter((r) => r.currency === currency);
    return own.length ? [{ currency, amount: own.reduce((s, r) => s + Math.round(r.amount * 100), 0) / 100 }] : [];
  });
}

const worthOf = (i: Investment) => i.value_now ?? i.amount;

function lineOf(holdings: Holding[], rate: number | null): string {
  if (!holdings.length) return LINES.screens.invest.empty;
  const stale = holdings.filter((h) => (h.staleDays ?? 0) > STALE_DAYS).sort((a, b) => (b.staleDays ?? 0) - (a.staleDays ?? 0))[0];
  if (stale) return LINES.invest.stale(stale.title, stale.staleDays ?? 0);
  const valued = holdings.filter((h) => h.value_now !== null);
  if (!valued.length) return LINES.invest.noValue;
  const oneCurrency = valued.every((h) => h.currency === valued[0].currency);
  // A rate turns dollars into somoni; roubles and euros have none, so a mix with them has no single percent.
  if (!oneCurrency && valued.some((h) => h.currency === 'RUB' || h.currency === 'EUR')) return LINES.invest.mixed;
  const cost = oneCurrency ? valued.reduce((s, h) => s + h.amount, 0) : inSomoni(valued, rate);
  const now = oneCurrency ? valued.reduce((s, h) => s + worthOf(h), 0) : inSomoni(valued.map((h) => ({ amount: worthOf(h), currency: h.currency })), rate);
  if (cost === null || now === null) return LINES.money.noRate;
  const pct = Math.round(((now - cost) / cost) * 100);
  return pct > 0 ? LINES.invest.up(pct) : pct < 0 ? LINES.invest.down(-pct) : LINES.invest.flat;
}

/** His investments: what went in, what it is worth by his last check, and the gain in each currency. */
export function buildPortfolio(investments: Investment[], rate: number | null, now: Date): Portfolio {
  const today = Date.parse(todayInDushanbe(now));
  const holdings = [...investments]
    .sort((a, b) => b.invested_on.localeCompare(a.invested_on))
    .map((i): Holding => ({
      ...i,
      gain: i.value_now === null ? null : Math.round((i.value_now - i.amount) * 100) / 100,
      gainPct: i.value_now === null ? null : Math.round(((i.value_now - i.amount) / i.amount) * 10000) / 10000,
      staleDays: i.valued_on ? Math.round((today - Date.parse(i.valued_on)) / DAY) : null,
    }));
  const invested = inSomoni(holdings, rate);
  const worth = inSomoni(holdings.map((h) => ({ amount: worthOf(h), currency: h.currency })), rate);
  return {
    holdings,
    invested: sumBy(holdings),
    worth: sumBy(holdings.map((h) => ({ currency: h.currency, amount: worthOf(h) }))),
    gain: sumBy(holdings.flatMap((h) => (h.gain === null ? [] : [{ currency: h.currency, amount: h.gain }]))),
    inTjs: invested !== null && worth !== null ? { invested, worth } : null,
    line: lineOf(holdings, rate),
  };
}
