// Idea sources: official APIs and public feeds only, nothing behind a login.
// Reddit is left out: its feeds now refuse requests without an OAuth app. Indie Hackers has no API.
import type { Candidate } from './scout.ts';
import { stripEmoji } from './text.ts';

const UA = 'tminus-idea-scout/1.0';
const HN_WINDOW_DAYS = 30;
const HN_MIN_POINTS = 5;
const HN_PER_QUERY = 30;
const GH_WINDOW_DAYS = 90;
const GH_MIN_STARS = 20;
const GH_PER_QUERY = 30;
const PITCH_CHARS = 400;

/** Search words for Hacker News "Show HN" launches. */
export const HN_QUERIES = [
  'booking', 'appointment', 'telegram', 'small business', 'salon', 'restaurant', 'queue', 'reservation',
  'language learning', 'recipes', 'travel', 'budget', 'marketplace', 'delivery', 'tickets',
];
/** GitHub topics with open booking and service apps (donor repos). */
export const GH_TOPICS = ['booking', 'appointment-booking', 'booking-system', 'telegram-mini-app', 'reservation-system'];

export type HnHit = { objectID: string; title: string; url: string | null; points: number | null; story_text: string | null };
export type GhRepo = {
  full_name: string; name: string; html_url: string; description: string | null; stargazers_count: number;
  archived?: boolean; fork?: boolean;
};

/** GitHub descriptions: no :shortcode: emoji or pictographs. */
export const cleanDescription = (text: string) => stripEmoji(text.replace(/:[a-z0-9_+-]+:/gi, '')).replace(/\s+/g, ' ').trim();

const stripHtml = (html: string) =>
  html.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

async function getJson(url: string, headers: Record<string, string> = {}): Promise<unknown> {
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json', ...headers } });
  if (!res.ok) throw new Error(`${new URL(url).hostname}: HTTP ${res.status}`);
  return res.json();
}

export function parseHn(hits: HnHit[]): Candidate[] {
  return hits.flatMap((h) => {
    const [name, ...rest] = h.title.replace(/^show hn:\s*/i, '').split(/\s[–—-]\s/);
    if (!name?.trim()) return [];
    const discussion = `https://news.ycombinator.com/item?id=${h.objectID}`;
    const pitch = [rest.join(' - '), stripHtml(h.story_text ?? '')].filter(Boolean).join('. ').slice(0, PITCH_CHARS);
    return [{
      title: name.trim(), pitch, url: h.url || discussion, source_name: 'hn' as const, popularity: h.points ?? 0,
      signal: `Show HN, ${h.points ?? 0} points`, donor_url: h.url?.startsWith('https://github.com/') ? h.url : null,
    }];
  });
}

export function parseGithub(repos: GhRepo[]): Candidate[] {
  return repos.flatMap((r) => (r.archived || r.fork ? [] : [{
    title: r.name.replace(/[-_]+/g, ' '), pitch: cleanDescription(r.description ?? '').slice(0, PITCH_CHARS), url: r.html_url,
    source_name: 'github' as const, popularity: r.stargazers_count,
    signal: `GitHub, ${r.stargazers_count.toLocaleString('en-US')} stars`, donor_url: r.html_url,
  }]));
}

/** Product Hunt's Atom feed: title, product link and the tagline from the first paragraph. */
export function parseProductHunt(xml: string): Candidate[] {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].flatMap(([, entry]) => {
    const title = entry.match(/<title>([\s\S]*?)<\/title>/)?.[1];
    const url = entry.match(/<link rel="alternate" type="text\/html" href="([^"]+)"/)?.[1];
    const content = entry.match(/<content type="html">([\s\S]*?)<\/content>/)?.[1] ?? '';
    const tagline = stripHtml(content.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')).replace(/\s*Discussion \| Link\s*$/, '');
    if (!title || !url) return [];
    return [{ title: stripHtml(title), pitch: tagline.slice(0, PITCH_CHARS), url, source_name: 'producthunt' as const, popularity: 0, signal: 'Product Hunt launch', donor_url: null }];
  });
}

export async function fetchHn(now: Date): Promise<Candidate[]> {
  const since = Math.floor(now.getTime() / 1000) - HN_WINDOW_DAYS * 86400;
  const lists = await Promise.all(HN_QUERIES.map(async (q) => {
    const params = new URLSearchParams({
      query: q, tags: 'show_hn', restrictSearchableAttributes: 'title,story_text,url',
      numericFilters: `created_at_i>${since},points>${HN_MIN_POINTS}`, hitsPerPage: String(HN_PER_QUERY),
    });
    const body = (await getJson(`https://hn.algolia.com/api/v1/search?${params}`)) as { hits: HnHit[] };
    return parseHn(body.hits);
  }));
  return lists.flat();
}

export async function fetchGithub(now: Date, token?: string): Promise<Candidate[]> {
  const since = new Date(now.getTime() - GH_WINDOW_DAYS * 86400_000).toISOString().slice(0, 10);
  const headers: Record<string, string> = { accept: 'application/vnd.github+json', ...(token ? { authorization: `Bearer ${token}` } : {}) };
  const lists = await Promise.all(GH_TOPICS.map(async (topic) => {
    const q = encodeURIComponent(`topic:${topic} pushed:>${since} stars:>${GH_MIN_STARS}`);
    const body = (await getJson(`https://api.github.com/search/repositories?q=${q}&sort=stars&per_page=${GH_PER_QUERY}`, headers)) as { items: GhRepo[] };
    return parseGithub(body.items);
  }));
  return lists.flat();
}

export async function fetchProductHunt(): Promise<Candidate[]> {
  const res = await fetch('https://www.producthunt.com/feed', { headers: { 'user-agent': UA, accept: 'application/atom+xml' } });
  if (!res.ok) throw new Error(`producthunt: HTTP ${res.status}`);
  return parseProductHunt(await res.text());
}
