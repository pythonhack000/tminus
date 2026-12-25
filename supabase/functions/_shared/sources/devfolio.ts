import { BROWSER_UA, type ScannedItem, type Source } from './types.ts';

const PAGE_SIZE = 50;
const MAX_PAGES = 6;

type DevfolioHit = {
  _source: {
    name: string;
    slug: string;
    tagline?: string | null;
    participants_count?: number | null;
    themes?: { name?: string }[] | null;
    is_online?: boolean;
    private?: boolean;
    country?: string | null;
    cover_img?: string | null;
    starts_at?: string | null;
    ends_at?: string | null;
    hackathon_setting?: { reg_ends_at?: string | null; subdomain?: string | null } | null;
  };
};

export function parseDevfolio(body: { hits?: { hits?: DevfolioHit[] } }, now: Date): ScannedItem[] {
  return (body.hits?.hits ?? []).flatMap(({ _source: h }) => {
    const deadline = h.hackathon_setting?.reg_ends_at ?? null;
    if (!h.is_online || h.private) return [];
    if (deadline && Date.parse(deadline) < now.getTime()) return [];
    const sub = h.hackathon_setting?.subdomain || h.slug;
    return [{
      kind: 'hackathon' as const,
      title: h.name.trim(),
      url: `https://${sub}.devfolio.co`,
      org: null,
      summary: h.tagline?.trim() || null,
      location_country: null,
      mode: 'online' as const,
      apply_deadline: deadline,
      starts_at: h.starts_at ?? null,
      ends_at: h.ends_at ?? null,
      prize_usd: null,
      participants: typeof h.participants_count === 'number' ? h.participants_count : null,
      themes: (h.themes ?? []).map((t) => t.name ?? '').filter(Boolean),
      cover: h.cover_img?.startsWith('https://') ? h.cover_img : null,
      source: 'devfolio',
    }];
  });
}

export const devfolio: Source = {
  name: 'devfolio',
  async fetch(now) {
    const items: ScannedItem[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const res = await fetch('https://api.devfolio.co/api/search/hackathons', {
        method: 'POST',
        headers: { 'user-agent': BROWSER_UA, 'content-type': 'application/json' },
        body: JSON.stringify({ type: 'application_open', from: page * PAGE_SIZE, size: PAGE_SIZE }),
      });
      if (!res.ok) throw new Error(`devfolio page ${page}: HTTP ${res.status}`);
      const body = await res.json();
      const hits = body.hits?.hits ?? [];
      items.push(...parseDevfolio(body, now));
      if (hits.length < PAGE_SIZE) break;
    }
    return items;
  },
};
