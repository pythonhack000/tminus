import { largestUsd } from './prize.ts';
import type { ScannedItem, Source } from './types.ts';

declare const Deno: { env: { get(name: string): string | undefined } };

// Kaggle answers anonymous requests with 401 (API) or a reCAPTCHA page (site), so this source needs a token:
// KAGGLE_API_TOKEN from kaggle.com/settings, or the legacy KAGGLE_USERNAME + KAGGLE_KEY pair.
const ENDPOINT = 'https://api.kaggle.com/v1/competitions.CompetitionApiService/ListCompetitions';
const MAX_PAGES = 3;

type KaggleCompetition = {
  ref: string;
  title?: string | null;
  url?: string | null;
  description?: string | null;
  organizationName?: string | null;
  category?: string | null;
  reward?: string | null;
  tags?: { name?: string }[];
  deadline?: string | null;
  enabledDate?: string | null;
  teamCount?: number;
  submissionsDisabled?: boolean;
};

function competitionUrl(c: KaggleCompetition): string {
  if (c.url) return c.url;
  return c.ref.startsWith('http') ? c.ref : `https://www.kaggle.com/competitions/${c.ref}`;
}

/** Open competitions that pay real money; Knowledge, Kudos and Swag rewards are dropped. */
export function parseKaggle(body: { competitions?: KaggleCompetition[] }, now: Date): ScannedItem[] {
  return (body.competitions ?? []).flatMap((c) => {
    const prize = largestUsd(c.reward);
    if (!prize || !c.title || !c.deadline || c.submissionsDisabled) return [];
    if (Date.parse(c.deadline) < now.getTime()) return [];
    return [{
      kind: 'hackathon' as const,
      title: c.title.trim(),
      url: competitionUrl(c),
      org: c.organizationName ?? null,
      summary: c.description?.trim() || null,
      location_country: null,
      mode: 'online' as const,
      apply_deadline: c.deadline,
      starts_at: c.enabledDate ?? null,
      ends_at: c.deadline,
      prize_usd: prize,
      participants: c.teamCount && c.teamCount > 0 ? c.teamCount : null,
      themes: ['Kaggle', ...(c.category ? [c.category] : []), ...(c.tags ?? []).map((t) => t.name ?? '').filter(Boolean)].slice(0, 20),
      source: 'kaggle',
    }];
  });
}

function authHeader(): string {
  const token = Deno.env.get('KAGGLE_API_TOKEN');
  if (token) return `Bearer ${token}`;
  const user = Deno.env.get('KAGGLE_USERNAME');
  const key = Deno.env.get('KAGGLE_KEY');
  if (user && key) return `Basic ${btoa(`${user}:${key}`)}`;
  throw new Error('kaggle: no credentials; set the KAGGLE_API_TOKEN function secret (kaggle.com/settings, API tokens)');
}

export const kaggle: Source = {
  name: 'kaggle',
  async fetch(now) {
    const authorization = authHeader();
    const items: ScannedItem[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { authorization, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sortBy: 'COMPETITION_SORT_BY_PRIZE', page }),
      });
      if (!res.ok) throw new Error(`kaggle page ${page}: HTTP ${res.status}`);
      const body = await res.json();
      if (!body.competitions?.length) break;
      items.push(...parseKaggle(body, now));
    }
    return items;
  },
};
