import type { Pile } from './voice';
import { LINES } from './voice';
import { categoryOf } from '../lib/category';
import { todayInDushanbe, totalsByCurrency, type Currency, type Income, type IncomeKind } from './model';

export type Settings = { usd_rate: number | null; goal_title: string | null; goal_amount: number | null; goal_currency: 'TJS' | 'USD' | null };

/** A submitted track waiting for its answer, with what it could bring. */
export type PlayTrack = {
  id: string;
  response: string | null;
  results_at: string | null;
  opportunity_id: string;
  title: string;
  kind: string;
  prize_usd: number | null;
};

export type LinkedIncome = Income & { trackTitle: string | null; ideaTitle: string | null };
type Totals = { currency: Currency; amount: number }[];

export type InPlay = {
  trackId: string;
  title: string;
  pile: Pile;
  stage: 'submitted' | 'replied' | 'interview' | 'offer';
  amountUsd: number | null;
  resultsAt: string | null;
  ideaId: string | null;
};

/** A prize that was won and has not fully come in, oldest first. Amount is what is still owed. */
export type Waiting = {
  id: string; title: string; amount: number; total: number; currency: Currency; days: number; dueOn: string | null; lateDays: number | null;
};

export type Money = {
  totals: Totals;
  rate: number | null;
  inTjs: number | null;
  inUsd: number | null;
  streams: { stream: IncomeKind; totals: Totals; share: number | null }[];
  goal: { title: string; amount: number; currency: 'TJS' | 'USD'; reached: number | null } | null;
  inPlay: InPlay[];
  incomes: LinkedIncome[];
  waiting: Waiting[];
  line: string;
  inPlayLine: string;
  waitingLine: string | null;
};

const DAY = 24 * 3600 * 1000;
const SOON_DAYS = 7;
const STREAMS: IncomeKind[] = ['swarm', 'prize', 'job', 'investment', 'other'];
const STAGES = new Set(['replied', 'interview', 'offer']);

const totals = (incomes: Income[]): Totals =>
  totalsByCurrency(incomes).map(({ currency, total }) => ({ currency, amount: total }));

/** Somoni and dollars in somoni; null when dollars have no rate. Roubles and euros stay in their own totals. */
export function inSomoni(rows: Pick<Income, 'amount' | 'currency'>[], rate: number | null): number | null {
  const counted = rows.filter((i) => i.currency === 'TJS' || i.currency === 'USD');
  if (!counted.length || (!rate && counted.some((i) => i.currency === 'USD'))) return null;
  const sum = counted.reduce((s, i) => s + (i.currency === 'TJS' ? i.amount : i.amount * (rate ?? 0)), 0);
  return Math.round(sum * 100) / 100;
}

function inDollars(incomes: Income[], rate: number | null): number | null {
  if (incomes.every((i) => i.currency === 'USD')) return incomes.reduce((s, i) => s + i.amount, 0);
  const tjs = inSomoni(incomes, rate);
  return tjs !== null && rate ? Math.round((tjs / rate) * 100) / 100 : null;
}

function inPlayOf(play: PlayTrack[], ideaByOpp: Map<string, string>): InPlay[] {
  return play
    .filter((t) => t.response !== 'rejected')
    .map((t) => ({
      trackId: t.id,
      title: t.title,
      pile: categoryOf(t.kind),
      stage: (t.response && STAGES.has(t.response) ? t.response : 'submitted') as InPlay['stage'],
      amountUsd: t.kind === 'hackathon' ? t.prize_usd : null,
      resultsAt: t.results_at,
      ideaId: ideaByOpp.get(t.opportunity_id) ?? null,
    }))
    .sort((a, b) => (a.resultsAt ? Date.parse(a.resultsAt) : Infinity) - (b.resultsAt ? Date.parse(b.resultsAt) : Infinity));
}

function waitingOf(incomes: LinkedIncome[], now: Date): Waiting[] {
  const day = todayInDushanbe(now);
  const today = Date.parse(day);
  return incomes
    .filter((i) => !i.arrived)
    .map((i) => ({
      id: i.id, title: i.title, amount: Math.round((i.amount - i.paid) * 100) / 100, total: i.amount, currency: i.currency,
      days: Math.round((today - Date.parse(i.received_on)) / DAY),
      dueOn: i.due_on,
      lateDays: i.due_on && i.due_on < day ? Math.round((today - Date.parse(i.due_on)) / DAY) : null,
    }))
    .sort((a, b) => b.days - a.days);
}

/** A broken promise first, then the next promised date, then the prize that waits longest. */
function waitingLineOf(waiting: Waiting[]): string | null {
  const late = [...waiting].sort((a, b) => (b.lateDays ?? -1) - (a.lateDays ?? -1))[0];
  if (late?.lateDays) return LINES.money.late(late.title, late.lateDays);
  const promised = waiting.filter((w) => w.dueOn).sort((a, b) => (a.dueOn ?? '').localeCompare(b.dueOn ?? ''))[0];
  if (promised?.dueOn) return LINES.money.promised(promised.title, promised.dueOn);
  return waiting.length ? LINES.money.waiting(waiting[0].title, waiting[0].days) : null;
}

/** What counts as money he has: whatever arrived, plus the part of a prize that came in. */
const counted = (all: LinkedIncome[]): LinkedIncome[] =>
  all.flatMap((i) => (i.arrived ? [i] : i.paid > 0 ? [{ ...i, amount: i.paid }] : []));

/** The money tab: what came in, from where, toward which goal, what was won and not paid, and what is in play. */
export function buildMoney(all: LinkedIncome[], settings: Settings | null, play: PlayTrack[], ideaByOpp: Map<string, string>, now: Date): Money {
  const incomes = counted(all);
  const rate = settings?.usd_rate ?? null;
  const inTjs = incomes.length ? inSomoni(incomes, rate) : null;
  const year = todayInDushanbe(now).slice(0, 4);
  const thisYear = incomes.filter((i) => i.received_on.startsWith(year));

  const goal = settings?.goal_title && settings.goal_amount && settings.goal_currency
    ? (() => {
        const got = settings.goal_currency === 'TJS' ? inSomoni(thisYear, rate) : inDollars(thisYear, rate);
        return { title: settings.goal_title, amount: settings.goal_amount, currency: settings.goal_currency, reached: got === null ? null : got / settings.goal_amount };
      })()
    : null;

  const streams = STREAMS.flatMap((stream) => {
    const own = incomes.filter((i) => i.kind === stream);
    if (!own.length) return [];
    const ownTjs = inSomoni(own, rate);
    return [{ stream, totals: totals(own), share: inTjs && ownTjs !== null ? ownTjs / inTjs : null }];
  });

  const inPlay = inPlayOf(play, ideaByOpp);
  const soon = inPlay.find((p) => p.resultsAt && Date.parse(p.resultsAt) > now.getTime() && Date.parse(p.resultsAt) - now.getTime() < SOON_DAYS * DAY);
  const needsRate = incomes.some((i) => i.currency === 'USD') && incomes.some((i) => i.currency !== 'USD');
  const line = !incomes.length ? LINES.money.empty
    : needsRate && !rate ? LINES.money.noRate
    : !goal ? LINES.money.noGoal
    : goal.reached === null ? LINES.money.noRate
    : LINES.money.goal(Math.floor(goal.reached * 100));
  const atStake = inPlay.reduce((s, p) => s + (p.amountUsd ?? 0), 0);
  const inPlayLine = soon
    ? LINES.money.resultsSoon(soon.title, Math.max(1, Math.ceil((Date.parse(soon.resultsAt ?? '') - now.getTime()) / DAY)))
    : inPlay.length ? LINES.money.inPlay(inPlay.length, atStake) : LINES.money.inPlayNone;

  const waiting = waitingOf(all, now);
  return {
    totals: totals(incomes), rate, inTjs, inUsd: incomes.length ? inDollars(incomes, rate) : null, streams, goal, inPlay,
    incomes: all, waiting, line, inPlayLine, waitingLine: waitingLineOf(waiting),
  };
}
