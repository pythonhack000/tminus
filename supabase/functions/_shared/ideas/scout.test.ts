import phFixture from './fixtures/producthunt.xml?raw';
import { describe, expect, it } from 'vitest';
import githubFixture from './fixtures/github.json';
import hnFixture from './fixtures/hn.json';
import { SOURCE_RULES, normalizeUrl, pickIdeas, scoreCandidate, titleKey, weekNote, type Candidate } from './scout';
import { cleanDescription, parseGithub, parseHn, parseProductHunt, type HnHit } from './sources';

const candidate = (over: Partial<Candidate> = {}): Candidate => ({
  title: 'Slotly', pitch: '', url: 'https://slotly.app', source_name: 'hn', popularity: 0, signal: 'Show HN, 0 points', donor_url: null, ...over,
});

describe('normalizeUrl', () => {
  it('drops scheme, www, query, fragment and trailing slash', () => {
    expect(normalizeUrl('http://www.Slotly.app/Pricing/?utm_source=hn#top')).toBe('https://slotly.app/pricing');
  });
  it('refuses links that are not http', () => {
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeUrl('not a url')).toBeNull();
  });
});

describe('titleKey', () => {
  it('reads the product name out of a Show HN title', () => {
    expect(titleKey('Show HN: Slotly – booking for barbers')).toBe('slotly');
    expect(titleKey('Slotly: booking for barbers')).toBe('slotly');
  });
  it('gives no key for names too short to dedupe on', () => {
    expect(titleKey('Go')).toBeNull();
  });
});

describe('scoreCandidate', () => {
  it('ranks a Telegram booking app for barbers high', () => {
    const { score, niche, fit } = scoreCandidate(candidate({ pitch: 'Telegram mini app where barbershop customers book a time slot', popularity: 120 }));
    expect(niche).toBe('beauty');
    expect(score).toBeGreaterThanOrEqual(70);
    expect(fit).toContain('fits a Telegram Mini App');
  });

  it('sinks crypto and deep tech even when they mention booking', () => {
    expect(scoreCandidate(candidate({ pitch: 'On-chain booking with NFT tickets on Solana' })).score).toBeLessThan(50);
    expect(scoreCandidate(candidate({ pitch: 'A GPU compiler that schedules kernels' })).score).toBeLessThan(50);
  });

  it('does not read picture books or a scraper library as a booking product', () => {
    expect(scoreCandidate(candidate({ pitch: 'turn family photos into picture books' })).niche).toBeNull();
    expect(scoreCandidate(candidate({ pitch: 'restaurant reviews scraper library' })).score).toBeLessThan(50);
    expect(scoreCandidate(candidate({ pitch: 'Mac menu bar app' })).niche).toBeNull();
    expect(scoreCandidate(candidate({ pitch: 'an attention queue TUI for Claude Code' })).score).toBeLessThan(50);
  });

  it('reads consumer niches that work as a Mini App: languages, recipes, tickets, money', () => {
    expect(scoreCandidate(candidate({ pitch: 'See where your pronunciation goes wrong' })).niche).toBe('language learning');
    expect(scoreCandidate(candidate({ pitch: 'Turn TikTok and Instagram recipes into real recipes' })).niche).toBe('cooking');
    expect(scoreCandidate(candidate({ pitch: 'Know what your tickets are worth and when to sell' })).niche).toBe('events');
    expect(scoreCandidate(candidate({ pitch: 'Split bills and track expenses with friends' })).niche).toBe('personal finance');
    expect(scoreCandidate(candidate({ pitch: 'Open-source software factory: from ticket to reviewed PR' })).niche).toBeNull();
    expect(scoreCandidate(candidate({ pitch: 'Radiotherapy delivery demo, indexed on a 9 GB budget' })).niche).toBeNull();
    expect(scoreCandidate(candidate({ pitch: 'Couriers pick up parcels across the city' })).niche).toBe('delivery');
  });

  it('sinks desktop-only Mac utilities and AI infrastructure', () => {
    const mac = scoreCandidate(candidate({ pitch: 'A menu bar app for macOS to book an appointment' }));
    const agents = scoreCandidate(candidate({ pitch: 'AI agents gateway to book an appointment' }));
    const plain = scoreCandidate(candidate({ pitch: 'Book an appointment online' }));
    expect(plain.score).toBeGreaterThan(0);
    expect(mac.score).toBeLessThan(plain.score);
    expect(agents.score).toBeLessThan(plain.score);
  });

  it('gives nothing to products outside any service niche', () => {
    const { score, niche } = scoreCandidate(candidate({ title: 'Weavon', pitch: 'Pandoc in Rust, 15x faster', popularity: 348 }));
    expect(niche).toBeNull();
    expect(score).toBeLessThan(50);
  });

  it('caps the popularity bonus so stars cannot carry a weak fit', () => {
    const weak = scoreCandidate(candidate({ pitch: 'a calendar', popularity: 1_000_000 }));
    expect(weak.score).toBeLessThanOrEqual(40 + 15);
  });
});

describe('pickIdeas', () => {
  it('keeps only fitting ideas, best first', () => {
    const picked = pickIdeas([
      candidate({ title: 'Weavon', pitch: 'Pandoc in Rust', url: 'https://github.com/weavon/weavon', popularity: 348 }),
      candidate({ title: 'Washly', pitch: 'car wash booking for small businesses', url: 'https://washly.app' }),
      candidate({ title: 'Slotly', pitch: 'telegram bot for salon appointments', url: 'https://slotly.app', popularity: 50 }),
    ]);
    expect(picked.map((i) => i.title)).toEqual(['Slotly', 'Washly']);
  });

  it('drops the same product found twice by link or by name', () => {
    const picked = pickIdeas([
      candidate({ title: 'Slotly', pitch: 'salon booking', url: 'https://slotly.app/?ref=ph', source_name: 'producthunt' }),
      candidate({ title: 'Show HN: Slotly – salon booking in Telegram', pitch: 'salon booking telegram', url: 'https://www.slotly.app/' }),
      candidate({ title: 'Slotly', pitch: 'salon booking', url: 'https://github.com/x/slotly', source_name: 'github' }),
    ]);
    expect(picked).toHaveLength(1);
    expect(picked[0].fit).toContain('Telegram');
  });

  it('lets a Product Hunt launch in at a lower bar than a starred GitHub repo', () => {
    const picked = pickIdeas([
      candidate({ title: 'Verduni', pitch: 'Language learning with a tap-to-translate reader', url: 'https://verduni.app', source_name: 'producthunt' }),
      candidate({ title: 'langrepo', pitch: 'Language learning with a tap-to-translate reader', url: 'https://github.com/x/langrepo', source_name: 'github' }),
    ]);
    expect(picked.map((i) => i.source_name)).toEqual(['producthunt']);
  });

  it('keeps no more than the cap from one source, so GitHub cannot fill the atlas', () => {
    const repos = Array.from({ length: 20 }, (_, n) =>
      candidate({ title: `Repo${n}x`, pitch: 'car wash booking in telegram for small businesses', url: `https://github.com/x/repo${n}`, source_name: 'github', popularity: 500 }));
    const picked = pickIdeas([...repos, candidate({ title: 'Miga', pitch: 'Turn TikTok recipes into real recipes', url: 'https://miga.app', source_name: 'producthunt' })]);
    expect(picked.filter((i) => i.source_name === 'github')).toHaveLength(SOURCE_RULES.github.cap);
    expect(picked.some((i) => i.source_name === 'producthunt')).toBe(true);
  });

  it('never keeps an unsafe link', () => {
    expect(pickIdeas([candidate({ pitch: 'salon booking telegram', url: 'javascript:alert(1)' })])).toEqual([]);
  });
});

describe('source parsers on real responses', () => {
  it('reads Show HN hits into candidates with the product name as title', () => {
    const items = parseHn(hnFixture.hits as HnHit[]);
    expect(items.length).toBe(hnFixture.hits.length);
    expect(items[0].title).not.toMatch(/^Show HN/i);
    expect(items.every((i) => i.url.startsWith('http'))).toBe(true);
  });

  it('strips emoji shortcodes and pictographs from GitHub descriptions', () => {
    expect(cleanDescription(':fire: Powerful \u{1F4E6} ordering system')).toBe('Powerful ordering system');
  });

  it('reads GitHub repos as donors', () => {
    const items = parseGithub(githubFixture.items);
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((i) => i.donor_url === i.url && i.source_name === 'github')).toBe(true);
    expect(items[0].signal).toMatch(/stars$/);
  });

  it('reads Product Hunt entries with a tagline', () => {
    const items = parseProductHunt(phFixture);
    expect(items).toHaveLength(6);
    expect(items[0]).toMatchObject({ title: 'Ante', url: 'https://www.producthunt.com/products/ante-3' });
    expect(items[0].pitch).toBe('The knowledge base for the AI era');
  });

  it('finds booking donors in the real GitHub sample and skips generic HN tools', () => {
    const picked = pickIdeas([...parseHn(hnFixture.hits as HnHit[]), ...parseGithub(githubFixture.items)]);
    expect(picked.some((i) => i.source_name === 'github')).toBe(true);
    expect(picked.some((i) => /pandoc/i.test(i.pitch))).toBe(false);
  });
});

describe('weekNote', () => {
  it('lists at most three finds', () => {
    const idea = { title: 'Slotly', score: 80, fit: 'beauty niche', source_url: 'https://slotly.app' };
    const note = weekNote([idea, idea, idea, idea]);
    expect(note?.match(/^\d\. /gm)).toHaveLength(3);
  });
  it('stays quiet with nothing found', () => {
    expect(weekNote([])).toBeNull();
  });
});
