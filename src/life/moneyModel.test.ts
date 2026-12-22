import { describe, expect, it } from 'vitest';
import { buildMoney, type LinkedIncome, type PlayTrack } from './moneyModel';
import { LINES } from './voice';

const now = new Date('2026-12-22T06:00:00Z');
const income = (id: string, over: Partial<LinkedIncome>): LinkedIncome => ({
  id, kind: 'swarm', title: id, amount: 100, currency: 'TJS', received_on: '2026-12-01', track_id: null, arrived: true, paid: 0, due_on: null, trackTitle: null, ideaTitle: null, ...over,
});
const play = (id: string, over: Partial<PlayTrack>): PlayTrack => ({
  id, response: null, results_at: null, opportunity_id: `o-${id}`, title: id, kind: 'hackathon', prize_usd: null, ...over,
});

describe('buildMoney', () => {
  it('counts a won prize only once the money has arrived', () => {
    const incomes = [
      income('cash', { amount: 1000 }),
      income('Hack prize', { amount: 500, currency: 'USD', kind: 'prize', track_id: 't', arrived: false }),
    ];
    const money = buildMoney(incomes, { usd_rate: 10, goal_title: 'Ноутбук', goal_amount: 10000, goal_currency: 'TJS' }, [], new Map(), now);
    expect(money).toMatchObject({ inTjs: 1000, totals: [{ currency: 'TJS', amount: 1000 }], goal: { reached: 0.1 } });
    expect(money.waiting).toEqual([{ id: 'Hack prize', title: 'Hack prize', amount: 500, total: 500, currency: 'USD', days: 21, dueOn: null, lateDays: null }]);
    expect(money.waitingLine).toBe(LINES.money.waiting('Hack prize', 21));
    expect(money.incomes).toHaveLength(2);
  });

  it('counts the part of a prize that came in and waits for the rest by the promised date', () => {
    const prize = income('Hack prize', { amount: 500, currency: 'USD', kind: 'prize', track_id: 't', arrived: false, paid: 200, due_on: '2026-12-15' });
    const money = buildMoney([prize], { usd_rate: 10, goal_title: null, goal_amount: null, goal_currency: null }, [], new Map(), now);
    expect(money.totals).toEqual([{ currency: 'USD', amount: 200 }]);
    expect(money.waiting).toEqual([{ id: 'Hack prize', title: 'Hack prize', amount: 300, total: 500, currency: 'USD', days: 21, dueOn: '2026-12-15', lateDays: 7 }]);
    expect(money.waitingLine).toBe(LINES.money.late('Hack prize', 7));
  });

  it('waits quietly for a payout promised for later', () => {
    const prize = income('Hack prize', { amount: 500, currency: 'USD', kind: 'prize', track_id: 't', arrived: false, due_on: '2027-01-10' });
    const money = buildMoney([prize], null, [], new Map(), now);
    expect(money.waiting[0]).toMatchObject({ dueOn: '2027-01-10', lateDays: null });
    expect(money.waitingLine).toBe(LINES.money.promised('Hack prize', '2027-01-10'));
  });

  it('adds dollars into somoni only when the rate is known', () => {
    const incomes = [income('a', { amount: 1000 }), income('b', { amount: 100, currency: 'USD', kind: 'prize' })];
    expect(buildMoney(incomes, null, [], new Map(), now)).toMatchObject({ inTjs: null, line: LINES.money.noRate });
    const withRate = buildMoney(incomes, { usd_rate: 10, goal_title: null, goal_amount: null, goal_currency: null }, [], new Map(), now);
    expect(withRate).toMatchObject({ inTjs: 2000, inUsd: 200, line: LINES.money.noGoal });
    expect(withRate.streams.map((s) => [s.stream, s.share])).toEqual([['swarm', 0.5], ['prize', 0.5]]);
  });

  it('keeps roubles out of the somoni total without erasing it', () => {
    const incomes = [income('a', { amount: 1000 }), income('r', { amount: 5000, currency: 'RUB', kind: 'job' })];
    const money = buildMoney(incomes, { usd_rate: 10, goal_title: null, goal_amount: null, goal_currency: null }, [], new Map(), now);
    expect(money).toMatchObject({ inTjs: 1000, line: LINES.money.noGoal });
    expect(money.streams.map((s) => [s.stream, s.share])).toEqual([['swarm', 1], ['job', null]]);
  });

  it('counts this year toward the goal', () => {
    const incomes = [income('now', { amount: 2500 }), income('old', { amount: 9000, received_on: '2025-06-01' })];
    const money = buildMoney(incomes, { usd_rate: null, goal_title: 'Ноутбук', goal_amount: 10000, goal_currency: 'TJS' }, [], new Map(), now);
    expect(money.goal).toMatchObject({ reached: 0.25 });
    expect(money.line).toBe(LINES.money.goal(25));
  });

  it('keeps rejected applications out of play and warns when results are close', () => {
    const tracks = [
      play('won-soon', { prize_usd: 5000, results_at: '2026-12-25T00:00:00Z' }),
      play('job', { kind: 'job', response: 'interview' }),
      play('gone', { response: 'rejected' }),
    ];
    const money = buildMoney([], null, tracks, new Map([['o-job', 'idea-1']]), now);
    expect(money.inPlay.map((p) => [p.title, p.stage, p.amountUsd, p.ideaId])).toEqual([
      ['won-soon', 'submitted', 5000, null],
      ['job', 'interview', null, 'idea-1'],
    ]);
    expect(money.inPlayLine).toBe(LINES.money.resultsSoon('won-soon', 3));
    expect(money.line).toBe(LINES.money.empty);
  });
});
