import { describe, expect, it } from 'vitest';
import { brokenSources, prepareItems, scanMessage } from './scan';
import type { ScannedItem } from './sources/types';

const item = (url: string, extra: Partial<ScannedItem> = {}): ScannedItem => ({
  kind: 'hackathon', title: 'Hack', url, org: null, summary: null, location_country: null, mode: 'online',
  apply_deadline: '2026-12-20T00:00:00Z', starts_at: null, ends_at: null, prize_usd: null, participants: null, themes: [], source: 'devpost', ...extra,
});

describe('prepareItems', () => {
  it('normalizes urls and keeps one item per url', () => {
    const out = prepareItems([item('https://a.devpost.com/'), item('http://www.a.devpost.com?utm_source=x')]);
    expect(out.map((i) => i.url)).toEqual(['https://a.devpost.com']);
  });

  it('drops items that fail validation', () => {
    expect(prepareItems([item('https://ok.dev'), item('not a url'), item('https://empty.dev', { title: '  ' })]).map((i) => i.url))
      .toEqual(['https://ok.dev']);
  });
});

describe('brokenSources', () => {
  it('flags a source with three empty or failed runs in a row', () => {
    const runs = [
      { source: 'devpost', found: 0, error: null },
      { source: 'devpost', found: 0, error: 'HTTP 403' },
      { source: 'devpost', found: 0, error: null },
      { source: 'devfolio', found: 0, error: null },
      { source: 'devfolio', found: 12, error: null },
      { source: 'devfolio', found: 9, error: null },
    ];
    expect(brokenSources(runs)).toEqual(['devpost']);
  });

  it('needs three runs before judging', () => {
    expect(brokenSources([{ source: 'devpost', found: 0, error: null }])).toEqual([]);
  });
});

describe('scanMessage', () => {
  it('says how many new finds landed on Radar', () => {
    expect(scanMessage(6, [])).toBe('T-minus\nRadar: 6 new since the last scan.');
  });
  it('mentions a broken source', () => {
    expect(scanMessage(0, ['devpost'])).toBe('T-minus\ndevpost returned nothing for 3 runs. The adapter may need a fix.');
  });
  it('stays quiet when nothing happened', () => {
    expect(scanMessage(0, [])).toBeNull();
  });
});
