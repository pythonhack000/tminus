import { describe, expect, it } from 'vitest';
import { buildPortfolio, type Investment } from './invest';
import { LINES } from './voice';

const now = new Date('2026-12-22T06:00:00Z');
const inv = (id: string, over: Partial<Investment> = {}): Investment => ({
  id, title: id, amount: 100, currency: 'USD', invested_on: '2026-12-01', value_now: null, valued_on: null, note: null, ...over,
});

describe('buildPortfolio', () => {
  it('shows gain on what he valued and keeps unvalued money at cost', () => {
    const p = buildPortfolio([
      inv('fund', { amount: 200, value_now: 230, valued_on: '2026-12-20' }),
      inv('coin', { amount: 50, invested_on: '2026-12-10' }),
    ], null, now);
    expect(p.holdings.map((h) => [h.id, h.gain, h.gainPct])).toEqual([['coin', null, null], ['fund', 30, 0.15]]);
    expect(p.invested).toEqual([{ currency: 'USD', amount: 250 }]);
    expect(p.worth).toEqual([{ currency: 'USD', amount: 280 }]);
    expect(p.gain).toEqual([{ currency: 'USD', amount: 30 }]);
    expect(p.line).toBe(LINES.invest.up(15));
  });

  it('reports a loss as a loss, not a missing total', () => {
    const p = buildPortfolio([inv('a', { amount: 1000, currency: 'TJS', value_now: 900, valued_on: '2026-12-21' })], null, now);
    expect(p.gain).toEqual([{ currency: 'TJS', amount: -100 }]);
    expect(p.inTjs).toEqual({ invested: 1000, worth: 900 });
    expect(p.line).toBe(LINES.invest.down(10));
  });

  it('needs the rate to add dollars and somoni together', () => {
    const rows = [inv('usd', { value_now: 110, valued_on: '2026-12-21' }), inv('tjs', { amount: 1000, currency: 'TJS', value_now: 1000, valued_on: '2026-12-21' })];
    expect(buildPortfolio(rows, null, now)).toMatchObject({ inTjs: null, line: LINES.money.noRate });
    expect(buildPortfolio(rows, 10, now)).toMatchObject({ inTjs: { invested: 2000, worth: 2100 }, line: LINES.invest.up(5) });
  });

  it('does not ask for a rate that would not help', () => {
    const rows = [
      inv('rub', { amount: 5000, currency: 'RUB', value_now: 5500, valued_on: '2026-12-21' }),
      inv('usd', { value_now: 110, valued_on: '2026-12-21' }),
    ];
    expect(buildPortfolio(rows, 10, now).line).toBe(LINES.invest.mixed);
  });

  it('nags about a price nobody checked for a month', () => {
    const p = buildPortfolio([inv('old', { value_now: 120, valued_on: '2026-11-01' })], null, now);
    expect(p.holdings[0].staleDays).toBe(51);
    expect(p.line).toBe(LINES.invest.stale('old', 51));
  });

  it('asks for a value when none is typed and says so when empty', () => {
    expect(buildPortfolio([inv('a')], null, now).line).toBe(LINES.invest.noValue);
    expect(buildPortfolio([], null, now)).toMatchObject({ holdings: [], inTjs: null, line: LINES.screens.invest.empty });
  });
});
