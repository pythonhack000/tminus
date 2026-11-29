import { describe, expect, it } from 'vitest';
import { opportunityInput } from '../opportunity';
import devfolioFixture from './fixtures/devfolio.json';
import devpostFixture from './fixtures/devpost.json';
import { parseDevfolio } from './devfolio';
import { devpostEndDate, parseDevpost, parsePrize } from './devpost';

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
