import { describe, expect, it } from 'vitest';
import { buildPortfolio, type Investment } from './invest';
import { heardAs, LILITH, LINES } from './voice';

const now = new Date('2026-12-22T06:00:00Z');
const inv = (id: string, over: Partial<Investment> = {}): Investment => ({
  id, title: id, kind: 'business', amount: 100, currency: 'USD', invested_on: '2026-12-01',
  qty: null, price: null, marks: [], rate: null, till: null, note: null, ...over,
});
const coin = (over: Partial<Investment> = {}) =>
  inv('btc', { kind: 'crypto', amount: 900, qty: 0.01, price: 97000, marks: [{ at: '2026-12-20', price: 97000 }], ...over });

describe('buildPortfolio', () => {
  it('prices coins, grams and shares by quantity and keeps an unpriced business at cost', () => {
    const p = buildPortfolio([coin(), inv('cafe', { amount: 50, invested_on: '2026-12-10' })], null, now);
    expect(p.holdings.map((h) => [h.id, h.worth, h.gain])).toEqual([['cafe', null, null], ['btc', 970, 70]]);
    expect(p.invested).toEqual([{ currency: 'USD', amount: 950 }]);
    expect(p.worth).toEqual([{ currency: 'USD', amount: 1020 }]);
    expect(p.gain).toEqual([{ currency: 'USD', amount: 70 }]);
    expect(p.line).toBe(LINES.invest.up(8));
  });

  it('takes the price of a business as what the whole thing is worth', () => {
    const p = buildPortfolio([inv('cafe', { amount: 1000, price: 1500, marks: [{ at: '2026-12-21', price: 1500 }] })], null, now);
    expect(p.holdings[0]).toMatchObject({ worth: 1500, gain: 500, gainPct: 0.5 });
  });

  it('grows a deposit by its rate and stops at its end', () => {
    const deposit = inv('bank', { kind: 'deposit', amount: 10000, currency: 'TJS', invested_on: '2026-06-22', rate: 12 });
    expect(buildPortfolio([deposit], null, now).holdings[0].worth).toBe(10601.64);
    expect(buildPortfolio([{ ...deposit, till: '2026-09-22' }], null, now).holdings[0].worth).toBe(10302.47);
  });

  it('keeps stuck money out of what the portfolio is worth and nags when it hangs', () => {
    const stuck = inv('payoneer', { kind: 'stuck', amount: 750, invested_on: '2026-11-12' });
    const p = buildPortfolio([coin(), stuck], null, now);
    expect(p.invested).toEqual([{ currency: 'USD', amount: 900 }]);
    expect(p.worth).toEqual([{ currency: 'USD', amount: 970 }]);
    expect(p.stuck).toEqual([{ currency: 'USD', amount: 750 }]);
    expect(p.holdings.find((h) => h.id === 'payoneer')).toMatchObject({ worth: null, age: 40 });
    expect(p.line).toBe(LINES.invest.stuck('payoneer', 40));
  });

  it('talks about stuck money when that is all there is', () => {
    const p = buildPortfolio([inv('card', { kind: 'stuck', amount: 200, invested_on: '2026-12-22' })], null, now);
    expect(p).toMatchObject({ invested: [], worth: [], inTjs: null, line: LINES.invest.stuck('card', 0) });
  });

  it('reports a loss as a loss, not a missing total', () => {
    const gold = inv('gold', { kind: 'gold', amount: 1000, currency: 'TJS', qty: 2, price: 450, marks: [{ at: '2026-12-21', price: 450 }] });
    const p = buildPortfolio([gold], null, now);
    expect(p.gain).toEqual([{ currency: 'TJS', amount: -100 }]);
    expect(p.inTjs).toEqual({ invested: 1000, worth: 900 });
    expect(p.line).toMatch(heardAs(LILITH.invest.down(10)));
  });

  it('needs the rate to add dollars and somoni together', () => {
    const tjs = inv('cafe', { amount: 1000, currency: 'TJS', price: 1000, marks: [{ at: '2026-12-21', price: 1000 }] });
    const rows = [coin({ amount: 950, price: 104500 }), tjs];
    expect(buildPortfolio(rows, null, now)).toMatchObject({ inTjs: null, line: LINES.money.noRate });
    expect(buildPortfolio(rows, 10, now)).toMatchObject({ inTjs: { invested: 10500, worth: 11450 }, line: LINES.invest.up(9) });
  });

  it('nags about a price nobody checked for a month', () => {
    const p = buildPortfolio([coin({ marks: [{ at: '2026-11-01', price: 97000 }] })], null, now);
    expect(p.holdings[0].staleDays).toBe(51);
    expect(p.line).toBe(LINES.invest.stale('btc', 51));
  });

  it('asks for a price when none is typed and says so when empty', () => {
    expect(buildPortfolio([coin({ price: null, marks: [] })], null, now).line).toBe(LINES.invest.noValue);
    expect(buildPortfolio([], null, now)).toMatchObject({ holdings: [], inTjs: null, line: LINES.screens.invest.empty });
  });
});
