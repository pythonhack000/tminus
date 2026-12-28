import { describe, expect, it } from 'vitest';
import { canEnter, deadlineScore, pickToday, heapOf, pileOf, type Candidate } from './today';

const now = new Date('2026-12-22T04:00:00Z');
const inDays = (d: number) => new Date(now.getTime() + d * 24 * 3600 * 1000).toISOString();

const opp = (over: Partial<Candidate> & { id: string }): Candidate => ({
  kind: 'hackathon', title: over.id, prize_usd: 20000, participants: null, verdict: 'yes',
  apply_deadline: inDays(14), themes: [], funding: 'free', track_status: 'new', status: 'open', ...over,
});

describe('deadlineScore', () => {
  it('prefers two to thirty days over a panic or a far horizon', () => {
    expect(deadlineScore(inDays(10), now)).toBeGreaterThan(deadlineScore(inDays(0.2), now));
    expect(deadlineScore(inDays(10), now)).toBeGreaterThan(deadlineScore(inDays(200), now));
    expect(deadlineScore(null, now)).toBe(1);
  });
});

describe('canEnter', () => {
  it('drops what he swiped away, what is closed, paid, ruled out or past the deadline', () => {
    expect(canEnter(opp({ id: 'a' }), now)).toBe(true);
    expect(canEnter(opp({ id: 'b', track_status: 'skip' }), now)).toBe(false);
    expect(canEnter(opp({ id: 'c', status: 'closed' }), now)).toBe(false);
    expect(canEnter(opp({ id: 'd', funding: 'paid' }), now)).toBe(false);
    expect(canEnter(opp({ id: 'e', verdict: 'no' }), now)).toBe(false);
    expect(canEnter(opp({ id: 'f', apply_deadline: inDays(-1) }), now)).toBe(false);
  });
});

describe('pickToday', () => {
  it('gives each pile at most three, best first', () => {
    const prizes = [0, 12000, 20000, 50000];
    const items = ['h1', 'h2', 'h3', 'h4'].map((id, i) => opp({ id, prize_usd: prizes[i] }));
    const picks = pickToday(items, now);
    expect(picks.map((p) => p.opportunity_id)).toEqual(['h4', 'h3', 'h2']);
    expect(picks.map((p) => p.rank)).toEqual([1, 2, 3]);
  });

  it('does not take the host of a page for the company behind it', () => {
    expect(pickToday([opp({ id: 'fest', title: '305 CodeFest 305Hackathons.vercel.app', prize_usd: null }), opp({ id: 'ship', title: 'Vercel Ship', prize_usd: null })], now).map((p) => p.opportunity_id)).toEqual(['ship']);
  });

  it('deals one programme once, and never one he has decided on under another address', () => {
    const gsoc = (id: string, track_status = 'new') => opp({ id, kind: 'fellowship', title: 'Google Summer of Code 2027', org: 'Google', track_status });
    expect(pickToday([gsoc('timeline'), gsoc('faq')], now)).toHaveLength(1);
    expect(pickToday([gsoc('timeline', 'want'), gsoc('faq')], now)).toEqual([]);
  });

  it('knows a hackathon he has when another site spells its name in its own way', () => {
    const web = (id: string, title: string, org: string, track_status = 'new') => opp({ id, title, org, track_status });
    const mine = web('devpost', 'Open Agentic Web Challenge', 'Cognizant', 'in_progress'), copy = web('listing', 'Open Agentic Web Challenge 2026-27', 'Cognizant and partners');
    expect(pickToday([mine, copy], now)).toEqual([]);
    expect(pickToday([{ ...mine, track_status: 'new' }, copy], now)).toHaveLength(1);
  });

  it('puts the huge ones first and leaves school clubs out, unless the name is big', () => {
    const items = [opp({ id: 'fair', prize_usd: 15000 }), opp({ id: 'club', prize_usd: 1000, participants: 14 }), opp({ id: 'huge', prize_usd: 400000, apply_deadline: inDays(80) }), opp({ id: 'named', prize_usd: null, org: 'SANS' })];
    expect(pickToday(items, now).map((p) => p.opportunity_id).sort()).toEqual(['fair', 'huge', 'named']);
    expect(pickToday(items, now).at(-1)?.opportunity_id).toBe('fair');
  });

  it('keeps a job that closes in two days', () => {
    const job = opp({ id: 'j', kind: 'job', prize_usd: null, themes: ['typescript'], apply_deadline: inDays(2) });
    expect(pickToday([job], now).map((p) => p.opportunity_id)).toEqual(['j']);
  });

  it('keeps a pile short rather than padding it with filler', () => {
    const items = [opp({ id: 'job-good', kind: 'job', prize_usd: null }), opp({ id: 'job-filler', kind: 'job', prize_usd: null, verdict: 'maybe' })];
    expect(pickToday(items, now).map((p) => p.opportunity_id)).toEqual(['job-good']);
  });

  it('sorts kinds into the bot piles', () => {
    const items = [
      opp({ id: 'i', kind: 'internship', prize_usd: null }),
      opp({ id: 's', kind: 'summer_school', prize_usd: null, funding: 'fully_funded' }),
      opp({ id: 'g', kind: 'fellowship', prize_usd: null, funding: 'fully_funded' }),
    ];
    expect(Object.fromEntries(pickToday(items, now).map((p) => [p.opportunity_id, p.pile]))).toEqual({ i: 'intern', s: 'school', g: 'grant' });
  });

  it('puts what takes him abroad for free into a pile of its own', () => {
    const paid = { kind: 'conference', funding: 'fully_funded', mode: 'onsite', location_country: 'DE' };
    expect(pileOf(paid)).toBe('trip');
    expect(['hackathon', 'summer_school', 'fellowship', 'course', 'other'].map((kind) => pileOf({ ...paid, kind }))).toEqual(['trip', 'trip', 'trip', 'trip', 'trip']);
    expect(pileOf({ ...paid, kind: 'internship' })).toBe('intern');
    expect([{ funding: 'partial' }, { mode: 'online' }, { mode: null }, { location_country: 'TJ' }].map((o) => pileOf({ ...paid, ...o }))).toEqual(['grant', 'grant', 'grant', 'grant']);
    const trip = opp({ id: 't', prize_usd: null, ...paid });
    expect(pickToday([trip], now)).toMatchObject([{ opportunity_id: 't', pile: 'trip' }]);
  });

  it('sorts all of it into four heaps, and a hackathon stays one when the organiser flies him in', () => {
    const paid = { funding: 'fully_funded', mode: 'onsite', location_country: 'US' };
    const heap = (kind: string) => heapOf({ ...paid, kind });
    expect(['hackathon', 'fellowship', 'internship', 'summer_school', 'job', 'credits'].map(heap)).toEqual(['hack', 'chance', 'chance', 'chance', 'job', 'free']);
  });

  it('puts a hackathon that flies him in among the first trips even when its page names no deadline', () => {
    const trip = (over: Partial<Candidate> & { id: string }) => opp({ kind: 'fellowship', verdict: 'maybe', prize_usd: null, funding: 'fully_funded', mode: 'onsite', location_country: 'US', ...over });
    const items = [trip({ id: 'a' }), trip({ id: 'b' }), trip({ id: 'c' }), trip({ id: 'stanford', kind: 'hackathon', org: 'Stanford University', apply_deadline: null, prize_usd: 1000000 })];
    expect(pickToday(items, now).map((p) => p.opportunity_id)).toContain('stanford');
  });

  it('puts a free thing he can take at once before credits that are given to companies', () => {
    const given = (over: Partial<Candidate> & { id: string }) => opp({ kind: 'credits', verdict: 'maybe', apply_deadline: null, prize_usd: null, ...over });
    const items = [given({ id: 'startups', org: 'Microsoft', prize_usd: 150000 }), given({ id: 'server', org: 'Oracle', themes: ['instant'] }), given({ id: 'gpu', org: 'Modal', themes: ['instant'] })];
    expect(pickToday(items, now).map((p) => p.opportunity_id)).toEqual(['server', 'startups', 'gpu']);
  });

  it('lifts what looks like what he took before', () => {
    const items = [
      opp({ id: 'taken', themes: ['Security'], track_status: 'submitted' }),
      opp({ id: 'plain', themes: ['Health'] }),
      opp({ id: 'alike', themes: ['security'] }),
    ];
    const picks = pickToday(items, now);
    expect(picks[0].opportunity_id).toBe('alike');
    expect(picks[0].why).toContain('похоже на то, что ты брал');
  });

  it('lets an item swiped away never come back, while an undecided one competes again', () => {
    const items = [opp({ id: 'gone', track_status: 'skip' }), opp({ id: 'waiting' })];
    expect(pickToday(items, now).map((p) => p.opportunity_id)).toEqual(['waiting']);
  });
});

describe('a hackathon in his own city', () => {
  it('is shown with a small prize, while the same one online is not', () => {
    const small = { prize_usd: 1500, themes: ['AI'] };
    const picks = pickToday([opp({ id: 'here', ...small, mode: 'onsite', location_country: 'TJ' }), opp({ id: 'online', ...small, mode: 'online' })], now);
    expect(picks.map((p) => p.opportunity_id)).toEqual(['here']);
    expect(pickToday([opp({ id: 'unread', prize_usd: null, verdict: 'maybe', location_country: 'TJ' })], now)).toHaveLength(1);
  });
});
