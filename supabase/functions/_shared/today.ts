import { categoryOf } from './bot.ts';
import { isGrand, reasonLabel, scaleOf, tierOf, type TierInput } from './tier.ts';

export const PILES = ['hack', 'job', 'intern', 'school', 'grant', 'credit'] as const;
export type Pile = (typeof PILES)[number];

/** The whole ranking in one place. Change these and nothing else. */
export const RANK = {
  perPile: 3,
  weights: { deadline: 2, value: 1, likeness: 1, scale: 4 },
  // Below this tier score an item is filler, and a pile stays short rather than padded with it.
  minValue: 2,
  likenessCap: 2,
} as const;

export type Candidate = TierInput & {
  id: string;
  track_status: string | null;
  status?: string | null;
};

export type DayPick = { opportunity_id: string; pile: Pile; rank: number; score: number; why: string[] };

const DAY = 24 * 3600 * 1000;
const TAKEN = new Set(['want', 'drafting', 'in_progress', 'submitted', 'accepted', 'rejected']);

/** Not tomorrow-morning panic, not half a year away: two to thirty days is the sweet spot. */
export function deadlineScore(deadline: string | null, now: Date): number {
  if (!deadline) return 1;
  const days = (Date.parse(deadline) - now.getTime()) / DAY;
  if (days <= 1) return 1;
  if (days <= 3) return 2;
  if (days <= 30) return 3;
  if (days <= 60) return 2;
  if (days <= 180) return 1;
  return 0;
}

/** Can he enter at all: open, undecided, not ruled out, not paid, deadline still ahead. */
export function canEnter(o: Candidate, now: Date): boolean {
  if (o.kind === 'product' || o.status === 'closed') return false;
  if (o.track_status && o.track_status !== 'new') return false;
  if (o.verdict === 'no' || o.funding === 'paid') return false;
  return !o.apply_deadline || Date.parse(o.apply_deadline) > now.getTime();
}

/** Themes of everything he took before, counted, so a theme he keeps picking weighs more. */
export function takenThemes(items: Pick<Candidate, 'track_status' | 'themes'>[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const o of items) {
    if (!o.track_status || !TAKEN.has(o.track_status)) continue;
    for (const theme of o.themes ?? []) {
      const key = theme.toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return counts;
}

function likeness(o: Candidate, taken: Map<string, number>): number {
  const shared = (o.themes ?? []).filter((t) => taken.has(t.toLowerCase())).length;
  return Math.min(shared, RANK.likenessCap);
}

/** The scout finds one programme at several addresses: that is one card, and none once he has decided on it. */
export const nameOf = (o: Pick<Candidate, 'title' | 'org'>): string => `${o.title} ${o.org ?? ''}`.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const decidedNames = (items: Candidate[]) => new Set(items.filter((o) => o.track_status && o.track_status !== 'new').map(nameOf));

/** Today's portion: up to three per pile, best first. A pile with nothing worth it stays empty. */
export function pickToday(items: Candidate[], now: Date, taken: Map<string, number> = takenThemes(items), decided: Set<string> = decidedNames(items)): DayPick[] {
  const scored = items
    .filter((o) => canEnter(o, now) && !decided.has(nameOf(o)))
    .map((o) => {
      // Worth without the time penalty: urgency is the deadline term's job, not a reason to drop a card.
      const tier = tierOf({ ...o, apply_deadline: null }, now);
      const like = likeness(o, taken);
      const { weights } = RANK, pile = categoryOf(o.kind) as Pile, scale = pile === 'hack' ? scaleOf(o) : Number(isGrand(o));
      const score = weights.scale * scale + weights.deadline * deadlineScore(o.apply_deadline, now) + weights.value * tier.score + weights.likeness * like;
      const why = tier.reasons.filter((r) => r.code !== 'crowded').map((r) => reasonLabel(r, 'ru'));
      return { o, pile, score, value: tier.score, small: pile === 'hack' && scale === 0, why: like ? [...why, 'похоже на то, что ты брал'] : why };
    })
    .filter((s) => s.value >= RANK.minValue && !s.small);

  const byDeadline = (d: string | null) => (d ? Date.parse(d) : Number.POSITIVE_INFINITY);
  return PILES.flatMap((pile) =>
    scored
      .filter((s) => s.pile === pile)
      .sort((a, b) => b.score - a.score || (b.o.prize_usd ?? 0) - (a.o.prize_usd ?? 0) || byDeadline(a.o.apply_deadline) - byDeadline(b.o.apply_deadline) || a.o.id.localeCompare(b.o.id))
      .filter((s, i, all) => all.findIndex((x) => nameOf(x.o) === nameOf(s.o)) === i)
      .slice(0, RANK.perPile)
      .map((s, i) => ({ opportunity_id: s.o.id, pile, rank: i + 1, score: s.score, why: s.why })),
  );
}
