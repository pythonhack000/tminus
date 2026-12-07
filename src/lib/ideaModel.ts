// Idea atlas types and pure helpers; no database access here, so components and tests can import it.
import { stripEmoji, stripEmojiOrNull } from '../../supabase/functions/_shared/ideas/text';

/** Owners who must say yes before an idea may go to Building; the database enforces the same number. */
export const DEMAND_YES = 3;
/** The owner's track for an idea he keeps. */
export const IDEA_STATUSES = ['spark', 'research', 'building', 'launched', 'shelved'] as const;
/** Plus the scout's states: found and not triaged yet, or dismissed for good. */
export type IdeaStatus = (typeof IDEA_STATUSES)[number] | 'new' | 'dismissed';

export const SOURCE_KINDS = ['design', 'generator', 'components', 'template', 'engine', 'platform'] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

export type Idea = {
  id: string;
  user_id: string | null;
  title: string;
  pitch: string;
  niche: string | null;
  edge: string | null;
  next_step: string | null;
  status: IdeaStatus;
  from_starter: string | null;
  sort: number;
  updated_at: string;
  origin: 'owner' | 'starter' | 'auto';
  source_name: string | null;
  source_url: string | null;
  signal: string | null;
  score: number | null;
  fit: string | null;
  adaptation: string | null;
  donor_url: string | null;
  design_url: string | null;
  reviewed_at: string | null;
  owners_asked: number;
  owners_yes: number;
  /** Monthly price in somoni named by owners who said yes; at most one per yes. */
  yes_prices: number[];
  opportunity_id: string | null;
};

export type IdeaSource = { id: string; kind: SourceKind; name: string; url: string; note: string; sort: number };

/** Fields the owner writes; the rest is set by the database. */
export type IdeaDraft = Pick<Idea, 'title' | 'pitch' | 'niche' | 'edge' | 'next_step' | 'owners_asked' | 'owners_yes' | 'yes_prices'>;

/** The database refuses prices above this; a typo, not a price. */
export const MAX_PRICE = 1_000_000;

export type PriceSummary = { min: number; max: number; median: number; count: number };

/** Median and range of what owners would pay; null when nobody named a price. */
export function priceSummary(prices: readonly number[]): PriceSummary | null {
  if (prices.length === 0) return null;
  const sorted = [...prices].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return { min: sorted[0], max: sorted[sorted.length - 1], median, count: sorted.length };
}

const somoni = (n: number) => String(Math.round(n * 100) / 100);

/** 'pays 120-200 somoni a month, median 150', or null. */
export function priceLine(prices: readonly number[]): string | null {
  const s = priceSummary(prices);
  if (!s) return null;
  const span = s.min === s.max ? somoni(s.min) : `${somoni(s.min)}-${somoni(s.max)}`;
  return `pays ${span} somoni a month, median ${somoni(s.median)}`;
}

/** A price he typed, or null when it is empty or not a price the database would keep. */
export function parsePrice(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 && n <= MAX_PRICE ? n : null;
}

/** '120, 150 200' into [120, 150, 200]; commas separate, a dot is the decimal point; non-prices are dropped. */
export function parsePrices(text: string): number[] {
  return text.split(/[\s,;]+/).map(parsePrice).filter((n): n is number => n !== null);
}

/** The database's refusal, said before he hits it. Null when Building is allowed. */
export function demandGate(ownersYes: number): string | null {
  return ownersYes >= DEMAND_YES ? null : `Talk to at least ${DEMAND_YES} owners first: ${ownersYes} of ${DEMAND_YES} said yes`;
}

export const isStarter = (idea: Idea) => idea.user_id === null;
export const isFound = (idea: Idea) => idea.status === 'new';
/** His own list: everything he wrote or took, never untriaged or dismissed finds. */
export const isKept = (idea: Idea) => !isStarter(idea) && idea.status !== 'new' && idea.status !== 'dismissed';

/** Reviewed finds first (they carry the adaptation), then by score. */
export function sortFound(ideas: Idea[]): Idea[] {
  return [...ideas].sort((a, b) => Number(Boolean(b.reviewed_at)) - Number(Boolean(a.reviewed_at)) || (b.score ?? 0) - (a.score ?? 0));
}

/** Only http(s) links reach an href, whatever the database holds. */
export function safeHref(url: string | null): string | undefined {
  if (!url) return undefined;
  try {
    const { protocol } = new URL(url);
    return protocol === 'http:' || protocol === 'https:' ? url : undefined;
  } catch {
    return undefined;
  }
}

const count = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);

const isPrice = (n: number) => Number.isFinite(n) && n >= 0 && n <= MAX_PRICE;

/** Empty strings become null so cleared fields stay cleared; no emoji; yes never above asked, prices never above yes. */
export function cleanDraft(draft: IdeaDraft): IdeaDraft {
  const asked = count(draft.owners_asked);
  const yes = Math.min(count(draft.owners_yes), asked);
  return {
    title: stripEmoji(draft.title), pitch: stripEmoji(draft.pitch), niche: stripEmojiOrNull(draft.niche), edge: stripEmojiOrNull(draft.edge),
    next_step: stripEmojiOrNull(draft.next_step), owners_asked: asked, owners_yes: yes,
    yes_prices: (draft.yes_prices ?? []).filter(isPrice).slice(0, yes),
  };
}
