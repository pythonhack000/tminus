import { describe, expect, it } from 'vitest';
import { opportunityInput } from '../opportunity';
import devfolioFixture from './fixtures/devfolio.json';
import devpostFixture from './fixtures/devpost.json';
import { parseDevfolio } from './devfolio';
import { devpostCover, devpostEndDate, parseDevpost, parsePrize } from './devpost';

const NOW = new Date('2026-11-29T12:00:00Z');

describe('devpostEndDate', () => {
  it('reads the end of a cross-month range', () => {
    expect(devpostEndDate('Oct 30 - Dec 04, 2026')).toBe('2026-12-04T05:00:00.000Z');
  });
  it('reads a same-month range', () => {
    expect(devpostEndDate('Nov 11 - 30, 2026')).toBe('2026-11-30T05:00:00.000Z');
  });
  it('reads a cross-year range', () => {
    expect(devpostEndDate('Nov 11, 2026 - Jan 11, 2027')).toBe('2027-01-11T05:00:00.000Z');
  });
  it('returns null for text it cannot read', () => {
    expect(devpostEndDate('Ongoing')).toBeNull();
  });
});

describe('parsePrize', () => {
  it('reads dollars out of the html', () => {
    expect(parsePrize('$<span data-currency-value>100,000</span>')).toBe(100000);
  });
  it('ignores other currencies and empty prizes', () => {
    expect(parsePrize('€<span data-currency-value>5,000</span>')).toBeNull();
    expect(parsePrize('$<span data-currency-value>0</span>')).toBeNull();
  });
});

describe('devpostCover', () => {
  it('asks for the full picture instead of the small square', () => {
    expect(devpostCover('//cdn.example/photos/production/challenge_thumbnails/1/datas/medium_square.jpg'))
      .toBe('https://cdn.example/photos/production/challenge_thumbnails/1/datas/original.jpg');
  });
  it('has no cover for the stock placeholder or for nothing', () => {
    expect(devpostCover('https://assets.devpost.com/assets/defaults/thumbnail-placeholder.gif')).toBeNull();
    expect(devpostCover(undefined)).toBeNull();
  });
});

describe('parseDevpost', () => {
  const items = parseDevpost(devpostFixture, NOW);

  it('maps online hackathons to valid inputs', () => {
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) expect(opportunityInput.safeParse(item).success).toBe(true);
  });

  it('keeps the fields T-minus needs', () => {
    expect(items.find((i) => i.title === 'Kiroween 2026')).toMatchObject({
      kind: 'hackathon',
      url: 'https://kiroween.devpost.com/',
      org: 'Kiro',
      mode: 'online',
      prize_usd: 100000,
      apply_deadline: '2026-12-04T05:00:00.000Z',
      source: 'devpost',
      participants: 20288,
      themes: ['Beginner Friendly', 'Machine Learning/AI', 'Open Ended'],
    });
  });

  it('marks the deadline as approximate in the summary', () => {
    expect(items[0].summary).toContain('deadline date only');
  });

  it('drops invite-only, in-person and finished hackathons', () => {
    const doctored = {
      hackathons: [
        { ...devpostFixture.hackathons[0], invite_only: true },
        { ...devpostFixture.hackathons[0], displayed_location: { icon: 'map', location: 'Berlin, Germany' } },
        { ...devpostFixture.hackathons[0], submission_period_dates: 'Oct 01 - Nov 02, 2026' },
      ],
    };
    expect(parseDevpost(doctored, NOW)).toEqual([]);
  });
});

describe('parseDevfolio', () => {
  const items = parseDevfolio(devfolioFixture, NOW);

  it('keeps only online hackathons with open registration', () => {
    expect(items.length).toBe(2);
    expect(items.every((i) => i.mode === 'online')).toBe(true);
  });

  it('uses the exact registration deadline and the hackathon subdomain', () => {
    expect(items[0]).toMatchObject({ kind: 'hackathon', source: 'devfolio', apply_deadline: '2026-12-08T18:29:00+00:00' });
    expect(items[0].url).toMatch(/^https:\/\/[a-z0-9-]+\.devfolio\.co$/);
    expect(typeof items[0].participants === 'number' || items[0].participants === null).toBe(true);
    for (const item of items) expect(opportunityInput.safeParse(item).success).toBe(true);
  });
});

describe('ctftime', async () => {
  const { parseCtftime, parseCtfPrize } = await import('./ctftime');
  const fixture = (await import('./fixtures/ctftime.json')).default;

  it('reads the biggest dollar amount from the prize text', () => {
    expect(parseCtfPrize('1st place: USD 512\r\n2nd place: USD 256')).toBe(512);
    expect(parseCtfPrize('Top prize $1,000, then $500')).toBe(1000);
    expect(parseCtfPrize('Total Prize Pool: SAR 790,000 (Approx. USD 210,000)')).toBe(210000);
    expect(parseCtfPrize('TBA but they will be cute')).toBeNull();
  });

  it('keeps online CTFs anyone can join and drops on-site or invite-only ones', () => {
    const items = parseCtftime(fixture, NOW);
    expect(items.map((i) => i.title)).toEqual(['TUCTF 2026', 'x3CTF 2026', "Leo's 20th Birthday Bash"]);
    for (const item of items) expect(opportunityInput.safeParse(item).success).toBe(true);
  });

  it('maps a CTF onto the opportunity fields', () => {
    const leo = parseCtftime(fixture, NOW).find((i) => i.title.startsWith('Leo'))!;
    expect(leo).toMatchObject({ kind: 'hackathon', source: 'ctftime', mode: 'online', prize_usd: 512 });
    expect(leo.url).toMatch(/^https:\/\/ctftime\.org\/event\/\d+\/$/);
    expect(leo.apply_deadline).toBe(leo.starts_at);
    expect(leo.themes).toEqual(expect.arrayContaining(['CTF', 'Security', 'Hack quest']));
    expect(leo.summary).toContain('Casual');
  });
});

describe('largestUsd', async () => {
  const { largestUsd } = await import('./prize');

  it('reads plain, K and M amounts and keeps the largest', () => {
    expect(largestUsd('$3,500')).toBe(3500);
    expect(largestUsd('Up to $100K in prizes will be awarded.')).toBe(100000);
    expect(largestUsd('$1.5M pool, $500 per track')).toBe(1500000);
    expect(largestUsd('1st place: USD 512')).toBe(512);
  });

  it('returns null for rewards that are not dollars', () => {
    expect(largestUsd('Knowledge')).toBeNull();
    expect(largestUsd('PS5 Pro + GTA VI')).toBeNull();
    expect(largestUsd(null)).toBeNull();
  });
});

describe('kaggle', async () => {
  const { parseKaggle } = await import('./kaggle');
  // Shaped by hand after ApiListCompetitionsResponse in Kaggle/kagglesdk: the API needs a token, so no live capture.
  const fixture = (await import('./fixtures/kaggle.json')).default;
  const items = parseKaggle(fixture, NOW);

  it('keeps open competitions with a cash prize only', () => {
    expect(items.map((i) => i.title)).toEqual(['ARC Prize 2026', 'Drug Response Prediction']);
    for (const item of items) expect(opportunityInput.safeParse(item).success).toBe(true);
  });

  it('maps prize, deadline, url and org', () => {
    expect(items[0]).toMatchObject({
      kind: 'hackathon',
      source: 'kaggle',
      mode: 'online',
      url: 'https://www.kaggle.com/competitions/arc-prize-2026',
      org: 'ARC Prize',
      prize_usd: 1000000,
      apply_deadline: '2027-01-28T23:59:00Z',
      participants: 1654,
    });
    expect(items[0].themes).toEqual(['Kaggle', 'Featured', 'reasoning', 'artificial intelligence']);
  });

  it('builds the url from a bare ref and leaves zero teams empty', () => {
    expect(items[1]).toMatchObject({ url: 'https://www.kaggle.com/competitions/drug-response-prediction', participants: null, org: null });
  });
});

describe('starfield', async () => {
  const { parseStarfieldEvent, parseStarfieldList, starfieldItem } = await import('./starfield');
  const list = (await import('./fixtures/starfield-list.html?raw')).default;
  const darkFactory = (await import('./fixtures/starfield-event.html?raw')).default;
  const game = (await import('./fixtures/starfield-event-game.html?raw')).default;
  const cards = parseStarfieldList(list);

  it('keeps only cards that still take sign-ups', () => {
    expect(cards.map((c) => c.title)).toEqual(['Dark Factory Hackathon', 'Ultimate AI Game Hackathon', 'NYSE Wired Physical AI Hackathon']);
  });

  it('reads the dollar prize and ignores prizes in kind', () => {
    expect(cards[0]).toMatchObject({ url: 'https://starfieldlabs.ai/ai-hackathons/dark-factory-hackathon', prize_usd: 3500 });
    expect(cards[0].summary).toContain("check each other's work");
    expect(cards[1].prize_usd).toBeNull();
    expect(cards[2].prize_usd).toBeNull();
  });

  it('takes exact dates from the event page', () => {
    const event = parseStarfieldEvent(darkFactory)!;
    expect(event).toEqual({ starts_at: '2026-12-14T18:00:00+01:00', ends_at: '2026-12-21T18:00:00+01:00', online: true });
    const item = starfieldItem(cards[0], event, NOW)!;
    expect(item).toMatchObject({ source: 'starfield', apply_deadline: '2026-12-21T18:00:00+01:00', prize_usd: 3500 });
    expect(opportunityInput.safeParse(item).success).toBe(true);
    expect(parseStarfieldEvent(game)?.ends_at).toMatch(/^2027-01-31/);
  });

  it('drops in-person and finished events, and pages without an Event block', () => {
    const event = parseStarfieldEvent(darkFactory)!;
    expect(starfieldItem(cards[0], { ...event, online: false }, NOW)).toBeNull();
    expect(starfieldItem(cards[0], event, new Date('2026-12-22T00:00:00Z'))).toBeNull();
    expect(parseStarfieldEvent('<html></html>')).toBeNull();
  });
});

describe('cerebralvalley', async () => {
  const { cvUtc, parseCerebralValley } = await import('./cerebralvalley');
  const fixture = (await import('./fixtures/cerebralvalley.json')).default;
  const items = parseCerebralValley(fixture, new Date('2026-12-20T12:00:00Z'));

  it('keeps remote hackathons that are still running and longer than a talk', () => {
    expect(items.map((i) => i.title)).toEqual(['Fireworks Ultra-fast Buildathon', 'GoodWork Hackathon']);
    for (const item of items) expect(opportunityInput.safeParse(item).success).toBe(true);
  });

  it('reads the prize from the summary and uses the end as the deadline', () => {
    expect(items[0]).toMatchObject({
      source: 'cerebralvalley',
      mode: 'online',
      prize_usd: 100000,
      starts_at: '2026-12-14T17:00:00.000Z',
      apply_deadline: '2026-12-21T07:59:00.000Z',
    });
  });

  it('reads zone-less API times as UTC', () => {
    expect(cvUtc('2026-12-21 07:59:00')).toBe('2026-12-21T07:59:00.000Z');
    expect(cvUtc('2026-12-21T07:59:00+01:00')).toBe('2026-12-21T06:59:00.000Z');
    expect(cvUtc('soon')).toBeNull();
  });

  it('finds Meta-style global hackathons while they run', () => {
    const meta = parseCerebralValley(fixture, new Date('2026-11-02T00:00:00Z')).map((i) => i.title);
    expect(meta).toContain('Meta Global AI Developer Hackathon');
    expect(meta).not.toContain('The Big Hack Game Demo Day · Stanford vs Berkeley');
  });
});
