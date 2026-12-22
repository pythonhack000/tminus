// Idea atlas types and pure helpers; no database access here, so components and tests can import it.
import { stripEmoji, stripEmojiOrNull } from '../../supabase/functions/_shared/ideas/text';

/** Owners who must say yes before an idea may go to Building; the database enforces the same number. */
export const DEMAND_YES = 3;
/** The owner's track for an idea he keeps. */
export const IDEA_STATUSES = ['spark', 'research', 'building', 'launched', 'shelved'] as const;
/** Plus the scout's states: found and not triaged yet, or dismissed for good. */
export type IdeaStatus = (typeof IDEA_STATUSES)[number] | 'new' | 'dismissed';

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
  /** Russian copy of the text fields; a missing key shows the English one. */
  ru?: IdeaRu;
  /** When the next step is due, for the life app's week. */
  next_due?: string | null;
  /** Stems of the notes filed under it: what the bot catches it by. */
  words?: string[];
};

export const IDEA_TEXT_FIELDS = ['title', 'pitch', 'niche', 'edge', 'next_step', 'signal', 'adaptation', 'fit'] as const;
export type IdeaTextField = (typeof IDEA_TEXT_FIELDS)[number];
export type IdeaRu = Partial<Record<IdeaTextField, string>>;
export type IdeaText = { [K in IdeaTextField]: Idea[K] };

/** The words a card shows in the chosen language; logic keeps reading the English fields. */
export function ideaText(idea: Idea, lang: 'en' | 'ru'): IdeaText {
  const ru = lang === 'ru' ? idea.ru ?? {} : {};
  return Object.fromEntries(IDEA_TEXT_FIELDS.map((k) => [k, ru[k] || idea[k]])) as IdeaText;
}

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
export function priceLine(prices: readonly number[], pays: (span: string, median: string) => string = (span, median) => `pays ${span} somoni a month, median ${median}`): string | null {
  const s = priceSummary(prices);
  if (!s) return null;
  const span = s.min === s.max ? somoni(s.min) : `${somoni(s.min)}-${somoni(s.max)}`;
  return pays(span, somoni(s.median));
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

/** Shelves the atlas groups starters on, read from the free-text niche; first match wins, so the order matters. */
export const IDEA_CATEGORIES = ['Booking & local', 'Compliance', 'Creators & marketing', 'Health & fitness', 'Learning', 'Events', 'Other'] as const;
export type IdeaCategory = (typeof IDEA_CATEGORIES)[number];

const CATEGORY_RULES: readonly [IdeaCategory, RegExp][] = [
  ['Compliance', /complian|\bepr\b|\bact\b|\beaa\b|regulat|\bhr\b|legal|gdpr|\btax/],
  ['Learning', /learn|language|tutor|school|course|educat/],
  ['Health & fitness', /fitness|sport|sleep|wellness|health|dent|clinic|medic/],
  ['Events', /wedding|event|ceremon|party/],
  ['Creators & marketing', /creator|marketing|video|content|\bseo\b|brand|social/],
  ['Booking & local', /book|salon|beauty|wash|garage|stadium|pitch|rental|bakery|platform|service|repair/],
];

export function ideaCategory(idea: Pick<Idea, 'niche' | 'title'>): IdeaCategory {
  const text = `${idea.niche ?? ''} ${idea.title}`.toLowerCase();
  return CATEGORY_RULES.find(([, rule]) => rule.test(text))?.[0] ?? 'Other';
}

export const IDEA_LEVELS = ['Simple', 'Medium', 'Hard'] as const;
export type IdeaLevel = (typeof IDEA_LEVELS)[number];

/** 'Medium: one person, 2 to 3 months' reads as Medium; a signal without a level reads as null. */
export function ideaLevel(signal: string | null): IdeaLevel | null {
  const head = (signal ?? '').split(':')[0].trim().toLowerCase();
  return IDEA_LEVELS.find((l) => l.toLowerCase() === head) ?? null;
}

const IMPROVEMENT = /^improvement:\s*/i;

/** The fix a starter proposes over the incumbents' complaints, or null when its next step is an ordinary step. */
export function improvement(nextStep: string | null): string | null {
  return nextStep && IMPROVEMENT.test(nextStep) ? nextStep.replace(IMPROVEMENT, '') : null;
}
