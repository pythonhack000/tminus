import { LINES } from '../voice.ts';
import { stripEmoji } from './text.ts';

/**
 * Idea scout: turns public launches into product ideas scored for the owner's context
 * (Dushanbe and the CIS, a Telegram Mini App, a solo build in 2 to 4 weeks on Next.js, Expo and Supabase).
 * Pure functions only; fetching lives in the source adapters, writing in the edge function.
 */

export type SourceName = 'hn' | 'github' | 'producthunt';

export type Candidate = {
  title: string;
  pitch: string;
  url: string;
  source_name: SourceName;
  /** Points, stars or votes; 0 when the source has none. */
  popularity: number;
  signal: string;
  donor_url: string | null;
};

export type FoundIdea = {
  title: string;
  pitch: string;
  niche: string;
  source_name: SourceName;
  source_url: string;
  signal: string;
  score: number;
  fit: string;
  title_key: string | null;
  donor_url: string | null;
};

export const MIN_SCORE = 50;

/**
 * Each feed gets its own bar and its own cap. GitHub repos earn points for stars and open code that a Product Hunt
 * launch or a Show HN post never can, and twenty starred repos must not push every other source out of a run.
 */
export const SOURCE_RULES: Record<SourceName, { minScore: number; cap: number }> = {
  github: { minScore: MIN_SCORE, cap: 8 },
  hn: { minScore: 40, cap: 8 },
  producthunt: { minScore: 40, cap: 8 },
};
const MAX_POPULARITY_BONUS = 15;
const NICHE_SCORE = 40;
const EXTRA_NICHE_SCORE = 10;
const MAX_EXTRA_NICHES = 2;
const MESSENGER_SCORE = 15;
const LOCAL_BUSINESS_SCORE = 10;
const DONOR_SCORE = 5;
const MIN_TITLE_KEY = 3;

/** Offline service niches where a booking or ordering app is the product. First match names the niche. */
const NICHES: { niche: string; words: RegExp }[] = [
  { niche: 'car service', words: /\b(car ?wash|garage|mechanic|auto ?service|tyre|tire shop|vehicle maintenance)\b/i },
  { niche: 'beauty', words: /\b(salon|barber|barbershop|nail|manicure|spa|beauty)\b/i },
  { niche: 'health', words: /\b(clinic|dental|dentist|doctor|patient|therap(y|ist)|vet(erinary)?)\b/i },
  { niche: 'sport', words: /\b(gym|fitness|padel|tennis court|football pitch|stadium|sports? (field|court|venue))\b/i },
  { niche: 'food', words: /\b(restaurant|cafe|café|menu(?! ?bar)|food (delivery|order)|takeaway|table reservation)\b/i },
  { niche: 'rental', words: /\b(rental|rent (a|out)|hostel|apartment|coworking|equipment hire)\b/i },
  { niche: 'education', words: /\b(tutor(ing)?|lessons?|driving school|language school)\b/i },
  { niche: 'queue', words: /\b(queue|waitlist|wait ?list|walk-?ins?)\b/i },
  { niche: 'booking', words: /\b(bookings?|book (a|an|your|online)|appointments?|reservations?|scheduling|time ?slots?|seat ?map)\b/i },
  { niche: 'small business', words: /\b(invoic(e|ing)|loyalty|point of sale|pos system|inventory|crm for)\b/i },
  // Consumer products that live well inside Telegram as a Mini App.
  { niche: 'language learning', words: /\b(language learning|learn(ing)? (a )?languages?|pronunciation|vocabulary|flash ?cards?)\b/i },
  { niche: 'cooking', words: /\b(recipes?|meal plan(s|ning)?|cooking|grocer(y|ies))\b/i },
  // Tickets to a show or a match, never a support ticket or a ticket in a dev tracker.
  { niche: 'events', words: /\b(concerts?|meetups?|festivals?|ticket resale|sell tickets|your tickets|(event|concert|match|show|movie|cinema) tickets?)\b/i },
  { niche: 'travel', words: /\b(travel(l?ers?)?|trips?|itinerar(y|ies)|tourists?)\b/i },
  { niche: 'personal finance', words: /\b(budgeting|budget (app|tracker|planner)|expense tracker|track (your )?(expenses|spending)|personal finance|split (the )?bills?|subscriptions? tracker)\b/i },
  { niche: 'marketplace', words: /\b(marketplace|classifieds|second-?hand|resale|resell)\b/i },
  { niche: 'delivery', words: /\b(food delivery|grocery delivery|delivery (app|service|drivers?)|couriers?|parcels?|last[- ]mile)\b/i },
];

const MESSENGER = /\b(telegram|mini ?app|whatsapp|chat ?bot)\b/i;
const LOCAL_BUSINESS = /\b(small business(es)?|local business(es)?|shop owners?|merchants?|customers book|walk-in)\b/i;
const OPEN_SOURCE = /\b(open[- ]source|self[- ]hosted|mit licen[cs]e)\b/i;

/** Things a solo student cannot ship in a month, or that do not fit the market. */
const PENALTIES: { why: string; words: RegExp; points: number }[] = [
  { why: 'crypto', words: /\b(crypto|web3|blockchain|nft|defi|token sale|solana|ethereum)\b/i, points: 40 },
  { why: 'hardware', words: /\b(hardware|firmware|fpga|chip|robot(ics)?|pcb|arduino)\b/i, points: 30 },
  { why: 'deep tech', words: /\b(compiler|kernel|decompression|database engine|gpu|inference engine|model training)\b/i, points: 25 },
  { why: 'a developer library, not a product', words: /\b(library|sdk|scraper|npm package|react component|gantt)\b/i, points: 15 },
  { why: 'a developer tool', words: /\b(tui|cli|command[- ]line|coding agents?|claude code|vs ?code|devtools?|pull requests?|reviewed pr|software factory|process mining)\b/i, points: 20 },
  { why: 'enterprise', words: /\b(enterprise|kubernetes|soc ?2|data warehouse)\b/i, points: 15 },
  { why: 'a desktop-only utility', words: /\b(for mac|macos|mac app|menu bar|finder|windows apps?|notch)\b/i, points: 25 },
  { why: 'AI infrastructure', words: /\b(ai agents?|agentic|llms?|mcp|foundation models?|open-weight|ai gateway|reasoning model)\b/i, points: 20 },
];

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

/** Link without scheme, www, query, fragment or trailing slash: the same page from two feeds matches. */
export function normalizeUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const path = u.pathname.replace(/\/+$/, '').toLowerCase();
    return `https://${u.hostname.toLowerCase().replace(/^www\./, '')}${path}`;
  } catch {
    return null;
  }
}

/** The product name, lowercased: "Show HN: Slotly – booking for barbers" and "slotly" match. */
export function titleKey(title: string): string | null {
  const name = title.replace(/^show hn:\s*/i, '').split(/\s[–—|-]\s|[:,(]/)[0];
  const key = name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return key.length >= MIN_TITLE_KEY ? key : null;
}

export function scoreCandidate(c: Candidate): { score: number; niche: string | null; fit: string } {
  const text = `${c.title} ${c.pitch}`;
  const niches = NICHES.filter((n) => n.words.test(text)).map((n) => n.niche);
  const notes: string[] = [];
  let score = 0;

  if (niches.length) {
    score += NICHE_SCORE + Math.min(niches.length - 1, MAX_EXTRA_NICHES) * EXTRA_NICHE_SCORE;
    notes.push(`${niches[0]} niche`);
  }
  if (MESSENGER.test(text)) {
    score += MESSENGER_SCORE;
    notes.push('fits a Telegram Mini App');
  }
  if (LOCAL_BUSINESS.test(text)) {
    score += LOCAL_BUSINESS_SCORE;
    notes.push('sold to local businesses');
  }
  if (c.donor_url || OPEN_SOURCE.test(text)) {
    score += DONOR_SCORE;
    notes.push('open code to learn from');
  }
  for (const p of PENALTIES) {
    if (p.words.test(text)) {
      score -= p.points;
      notes.push(`minus ${p.why}`);
    }
  }
  score += Math.min(MAX_POPULARITY_BONUS, Math.log10(1 + Math.max(0, c.popularity)) * 5);
  notes.push(c.signal);

  return { score: clamp(score), niche: niches[0] ?? null, fit: notes.join(', ') };
}

/** Scores, drops what does not fit, keeps the best of any duplicates. Highest score first. */
export function pickIdeas(candidates: Candidate[], rules = SOURCE_RULES): FoundIdea[] {
  const scored = candidates.flatMap((c): FoundIdea[] => {
    const url = normalizeUrl(c.url);
    const { score, niche, fit } = scoreCandidate(c);
    if (!url || !niche || score < rules[c.source_name].minScore || !stripEmoji(c.title)) return [];
    return [{
      title: stripEmoji(c.title).slice(0, 120), pitch: stripEmoji(c.pitch).slice(0, 2000), niche, source_name: c.source_name,
      source_url: url, signal: c.signal.slice(0, 120), score, fit: fit.slice(0, 600), title_key: titleKey(c.title), donor_url: c.donor_url,
    }];
  });
  const seenUrl = new Set<string>();
  const seenTitle = new Set<string>();
  const perSource = new Map<SourceName, number>();
  return scored
    .sort((a, b) => b.score - a.score)
    .filter((i) => {
      if (seenUrl.has(i.source_url) || (i.title_key && seenTitle.has(i.title_key))) return false;
      seenUrl.add(i.source_url);
      if (i.title_key) seenTitle.add(i.title_key);
      const taken = perSource.get(i.source_name) ?? 0;
      if (taken >= rules[i.source_name].cap) return false;
      perSource.set(i.source_name, taken + 1);
      return true;
    });
}

/** Monday Telegram note: the week's three best finds. Null when there is nothing to say. */
export function weekNote(ideas: { title: string; score: number | null; fit: string | null; source_url: string | null }[]): string | null {
  if (!ideas.length) return null;
  const lines = ideas.slice(0, 3).map((i, n) => `${n + 1}. ${i.title} (${i.score ?? '?'})\n${i.fit ?? ''}\n${i.source_url ?? ''}`.trim());
  return `${LINES.bot.scoutWeek}\n\n${lines.join('\n\n')}`;
}
