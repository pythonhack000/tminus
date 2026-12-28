import type { MyOpportunity } from '../lib/types';
import { requirementLines, tierOf, reasonLabel, type Tier } from '../lib/tier';
import { pickToday, PILES, type Pile } from '../../supabase/functions/_shared/today';
import { LINES, pickBy, type Score } from './voice';
import { safeHref } from '../lib/ideaModel';
import { todayInDushanbe } from './model';

export type StoredPick = { opportunity_id: string; pile: Pile; rank: number };
/** Cards he put off: opportunity id to the day it comes back. */
export type Snoozes = ReadonlyMap<string, string>;

const NO_SNOOZES: Snoozes = new Map();
const asleep = (snoozes: Snoozes, id: string, day: string) => (snoozes.get(id) ?? '') > day;

export type TodayCard = {
  id: string;
  pile: Pile;
  kind: MyOpportunity['kind'];
  title: string;
  org: string | null;
  url: string | null;
  deadline: string | null;
  headline: string | null;
  facts: { label: string; value: string }[];
  tier: Tier;
  why: string[];
  hot: boolean;
  decision: 'new' | 'want' | 'skip';
  route: 'plan' | 'queue';
};

export type TodayPile = { pile: Pile; cards: TodayCard[]; left: number; line: string };
export type Today = { day: string; piles: TodayPile[]; done: boolean; line: string; score: Score };

const HOUR = 3600 * 1000;
const HOT_HOURS = 72;
const c = LINES.card;

const usd = (n: number) => `$${Math.round(n).toLocaleString('ru-RU')}`;
const mode = (o: MyOpportunity) => (o.mode ? c[o.mode] : null);
const COUNTRIES = new Intl.DisplayNames('ru', { type: 'region' });
const country = (o: MyOpportunity) => (/^[A-Z]{2}$/.test(o.location_country ?? '') ? COUNTRIES.of(o.location_country!) : o.location_country) ?? null;
const where = (o: MyOpportunity) => [mode(o), country(o)].filter(Boolean).join(', ') || null;
const funding = (o: MyOpportunity) =>
  o.funding === 'fully_funded' ? c.fullyFunded : o.funding === 'partial' ? c.partFunded : o.funding === 'free' ? c.free : null;
const span = (o: MyOpportunity) => {
  const day = (iso: string) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', timeZone: 'Asia/Dushanbe' });
  return o.starts_at ? [o.starts_at, o.ends_at].filter((d): d is string => Boolean(d)).map(day).join(' – ') : null;
};
const themes = (o: MyOpportunity) => (o.themes?.length ? o.themes.slice(0, 3).join(', ') : null);
/** Who runs it, unless the title already says so. */
const host = (o: MyOpportunity) => (o.org && !o.title.toLowerCase().includes(o.org.split(/[\s/]/)[0].toLowerCase()) ? o.org : null);
const needs = (o: MyOpportunity) =>
  Object.keys(o.requirements ?? {}).length ? requirementLines(o.requirements, 'ru').join(', ') : null;

/** The face of a card: one main figure and the few lines that matter for this kind of thing. */
export function cardFace(o: MyOpportunity, pile: Pile): { headline: string | null; facts: TodayCard['facts'] } {
  const rows: [string, string | null][] =
    pile === 'hack' ? [[c.format, where(o)], [c.host, host(o)], [c.themes, themes(o)], [c.crowd, o.participants ? String(o.participants) : null]]
    : pile === 'job' ? [[c.company, o.org], [c.stack, themes(o)], [c.needs, needs(o)]]
    : pile === 'intern' ? [[c.where, where(o)], [c.when, span(o)], [c.needs, needs(o)]]
    : pile === 'credit' ? [[c.themes, themes(o)], [c.needs, needs(o)]]
    : pile === 'trip' ? [[c.where, where(o)], [c.when, span(o)], [c.needs, needs(o)]]
    : pile === 'school' ? [[c.when, span(o)], [c.where, where(o)], [c.needs, needs(o)]]
    : [[c.who, needs(o)], [c.where, where(o)], [c.when, span(o)]];
  const headline =
    pile === 'hack' ? (o.prize_usd ? usd(o.prize_usd) : c.noPrize)
    : pile === 'credit' && o.prize_usd ? `${c.upTo} ${usd(o.prize_usd)}`
    : pile === 'trip' ? (country(o) ?? c.fullyFunded)
    : pile === 'job' ? (o.mode === 'online' ? c.remote : where(o))
    : funding(o) ?? (o.prize_usd ? usd(o.prize_usd) : null);
  return { headline, facts: rows.filter((r): r is [string, string] => Boolean(r[1])).map(([label, value]) => ({ label, value })) };
}

const asCandidate = (o: MyOpportunity) => ({ ...o, participants: o.participants ?? null, themes: o.themes ?? null });

const decisionOf = (status: string | null): TodayCard['decision'] =>
  !status || status === 'new' ? 'new' : status === 'skip' ? 'skip' : 'want';

export function toCard(o: MyOpportunity, pile: Pile, now: Date): TodayCard {
  const left = o.apply_deadline ? (Date.parse(o.apply_deadline) - now.getTime()) / HOUR : null;
  const tier = tierOf(asCandidate(o), now);
  return {
    id: o.id, pile, kind: o.kind, title: o.title, org: o.org, url: safeHref(o.url) ?? null, deadline: o.apply_deadline,
    ...cardFace(o, pile),
    tier: tier.tier,
    why: tier.reasons.filter((r) => r.code !== 'crowded').map((r) => reasonLabel(r, 'ru')),
    hot: left !== null && left > 0 && left < HOT_HOURS,
    decision: decisionOf(o.track_status),
    route: o.kind === 'hackathon' ? 'plan' : 'queue',
  };
}

const burningLine = (card: TodayCard, now: Date) =>
  LINES.today.burning(card.title, Math.max(1, Math.floor((Date.parse(card.deadline ?? '') - now.getTime()) / HOUR)));

/** What to propose when the day has no stored portion yet. */
export function proposePicks(items: MyOpportunity[], now: Date, snoozes: Snoozes = NO_SNOOZES): StoredPick[] {
  const day = todayInDushanbe(now);
  return pickToday(items.filter((o) => !asleep(snoozes, o.id, day)).map(asCandidate), now).map(({ opportunity_id, pile, rank }) => ({ opportunity_id, pile, rank }));
}

/** Today's five piles from the stored portion, with Lilith's line for each and for the day. */
export function buildToday(
  day: string, picks: StoredPick[], items: MyOpportunity[], score: Score, now: Date, snoozes: Snoozes = NO_SNOOZES,
): Today {
  const byId = new Map(items.filter((o) => !asleep(snoozes, o.id, day)).map((o) => [o.id, o]));
  const piles = PILES.map((pile): TodayPile => {
    const cards = picks
      .filter((p) => p.pile === pile)
      .sort((a, b) => a.rank - b.rank)
      .flatMap((p) => {
        const o = byId.get(p.opportunity_id);
        return o ? [toCard(o, pile, now)] : [];
      });
    const left = cards.filter((k) => k.decision === 'new').length;
    const hot = cards.find((k) => k.hot && k.decision === 'new');
    const line = !cards.length ? LINES.piles.empty[pile]
      : !left ? pickBy(day + pile, LINES.piles.done)
      : hot ? burningLine(hot, now)
      : LINES.today.count(left);
    return { pile, cards, left, line };
  });
  const total = piles.reduce((n, p) => n + p.cards.length, 0);
  const left = piles.reduce((n, p) => n + p.left, 0);
  const burning = piles.flatMap((p) => p.cards).find((k) => k.hot && k.decision === 'new');
  const line = !total ? LINES.today.nothing
    : !left ? LINES.today.done
    : burning ? burningLine(burning, now)
    : LINES.today.count(left);
  return { day, piles, done: total > 0 && left === 0, line, score };
}
