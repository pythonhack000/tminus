import type { Milestone, MyOpportunity } from '../lib/types';
import type { TodayCard } from '../life/today';
import {
  thisMonth, toDraft, toHolding, toIdea, toIncomes, toNote, toOpp, toPlay, toTrack, toWeek, weekStart,
  type IncomeRow, type PipeRow,
} from './live';

const RATE = 10;
// Russian digit groups use a no-break space.
const n = (x: number) => x.toLocaleString('ru-RU');
const opp = (over: Partial<MyOpportunity> = {}): MyOpportunity => ({
  id: 'o1', kind: 'hackathon', title: 'Codegeist', org: 'Atlassian', url: 'https://codegeist.devpost.com', summary: null,
  location_country: null, mode: 'online', apply_deadline: '2026-12-30T20:00:00Z', starts_at: null, ends_at: null, funding: null,
  cost_estimate_usd: null, prize_usd: 15000, requirements: {}, status: 'open', discovered_at: '2026-12-01T00:00:00Z',
  verdict: null, reason: null, track_id: null, track_status: 'new', ...over,
});
const card = (over: Partial<TodayCard> = {}): TodayCard => ({
  id: 'o1', pile: 'hack', kind: 'hackathon', title: 'Codegeist', org: 'Atlassian', url: 'https://codegeist.devpost.com',
  deadline: '2026-12-30T20:00:00Z', headline: '$15 000', facts: [{ label: 'Формат', value: 'Онлайн' }, { label: 'Темы', value: 'AI' }],
  tier: 'go', why: ['горит дедлайн'], hot: false, decision: 'new', route: 'plan', ...over,
} as TodayCard);
const step = (id: string, title: string, sort: number, done = false): Milestone =>
  ({ id, track_id: 't1', title, sort, due_at: null, done_at: done ? '2026-12-20T00:00:00Z' : null, evidence: null, source: 'manual' } as Milestone);
const row = (over: Partial<PipeRow> = {}): PipeRow => ({ id: 't1', draft: null, loss_reason: null, prize_won_usd: null, applied_at: null, ...over });
const income = (over: Partial<IncomeRow> = {}): IncomeRow => ({
  id: 'i1', kind: 'swarm', title: 'сайт', amount: 100, currency: 'TJS', received_on: '2026-12-20', arrived: true, paid: 0, due_on: null, tracks: null, ...over,
});
const TEMPLATES = { hack: ['Правила', 'Отправить'], job: ['Резюме'], intern: ['Письмо'], grant: ['Эссе'] };

describe('toOpp', () => {
  it('leads a hackathon with its prize in dollars and somoni under it', () => {
    expect(toOpp(card(), opp(), RATE)).toMatchObject({
      id: 'o1', cat: 'hack', kind: 'Хакатон', lead: `$${n(15000)}`, sub: `≈ ${n(150000)} сомони`, f: ['Онлайн', 'AI'], s: 'Горит дедлайн.',
    });
  });

  it('files a school under grants and leads with its main fact', () => {
    const school = toOpp(card({ pile: 'school', kind: 'summer_school', headline: 'Всё оплачено', facts: [{ label: 'Когда', value: 'лето' }] }),
      opp({ kind: 'summer_school', prize_usd: null }), RATE);
    expect(school).toMatchObject({ cat: 'grant', kind: 'Школа', usd: null, lead: 'Всё оплачено', sub: 'лето', f: [] });
  });

  it('keeps a missing deadline missing', () => {
    expect(toOpp(card({ deadline: null }), opp({ apply_deadline: null }), RATE).dl).toBeNull();
  });
});

describe('toTrack', () => {
  const taken = opp({ track_id: 't1', track_status: 'in_progress' });

  it('puts a track on its stage with its steps', () => {
    const t = toTrack(taken, row({ draft: 'черновик' }), [step('m2', 'Отправить', 1), step('m1', 'Правила', 0, true)], TEMPLATES);
    expect(t).toMatchObject({ id: 'o1', trackId: 't1', stage: 1, cat: 'hack', draft: 'черновик', stepIds: ['m1', 'm2'] });
    expect(t?.steps).toEqual([['Правила', true], ['Отправить', false]]);
  });

  it('gives hour estimates only to steps from the app template', () => {
    expect(toTrack(taken, row(), [step('m1', 'Application sent', 0)], TEMPLATES)?.cat).toBeUndefined();
  });

  it('reads a win with its prize and a loss with its reason', () => {
    expect(toTrack(opp({ track_id: 't1', track_status: 'accepted' }), row({ prize_won_usd: 500 }), [], TEMPLATES))
      .toMatchObject({ stage: 4, result: { won: true, usd: 500 }, next: 'Приз $500' });
    expect(toTrack(opp({ track_id: 't1', track_status: 'rejected' }), row({ loss_reason: 'Сырое демо' }), [], TEMPLATES))
      .toMatchObject({ stage: 4, result: { won: false, why: 'Сырое демо' }, next: 'Мимо: сырое демо' });
  });

  it('leaves out what is not a submission', () => {
    expect(toTrack(opp({ track_id: 't1', track_status: 'skip' }), row(), [], TEMPLATES)).toBeNull();
  });
});

describe('money', () => {
  it('counts arrived incomes whole, dollars in somoni', () => {
    expect(toIncomes([income(), income({ id: 'i2', kind: 'prize', amount: 50, currency: 'USD' })], { USD: RATE }))
      .toEqual([
        { id: 'i1', stream: 'Swarm', tjs: 100, date: '2026-12-20', note: 'сайт' },
        { id: 'i2', stream: 'Призы', tjs: 500, date: '2026-12-20', note: 'сайт' },
      ]);
  });

  it('counts a prize paid in part by the part, and keeps the rest in play', () => {
    const prize = income({ kind: 'prize', amount: 300, paid: 100, currency: 'USD', arrived: false, due_on: '2027-01-10', tracks: { opportunities: { title: 'Jam' } } });
    expect(toIncomes([prize], { USD: RATE })).toEqual([{ id: 'i1', stream: 'Призы', tjs: 1000, date: '2026-12-20', note: 'сайт' }]);
    expect(toPlay([prize], RATE)).toEqual([{
      id: 'i1', n: 'Jam', usd: 200, left: 200, currency: 'USD', what: 'Пришло $100, ждём ещё $200', due: Date.parse('2027-01-10T00:00:00+05:00'),
    }]);
  });

  it('shows nothing for a prize not paid at all, only in play', () => {
    expect(toIncomes([income({ kind: 'prize', arrived: false })], { USD: RATE })).toEqual([]);
  });

  it('converts roubles and euros at their rate, and keeps a currency with no rate out of somoni', () => {
    const [rub, eur] = toIncomes([income({ id: 'r', amount: 1000, currency: 'RUB' }), income({ id: 'e', amount: 100, currency: 'EUR' })], { USD: RATE, RUB: 0.12 });
    expect(rub.tjs).toBeCloseTo(120);
    expect(eur).toMatchObject({ tjs: null, raw: '100 €' });
  });

  it('counts this month by the Dushanbe calendar and keeps unrated money apart', () => {
    const rows = toIncomes([
      income({ id: 'dec', received_on: '2026-12-01' }), income({ id: 'nov', received_on: '2026-11-30' }),
      income({ id: 'eur', received_on: '2026-12-05', currency: 'EUR' }),
    ], { USD: RATE });
    const month = thisMonth(rows, Date.parse('2026-12-31T22:00:00+05:00'));
    expect(month.rated.map((i) => i.id)).toEqual(['dec']);
    expect(month.unrated.map((i) => i.id)).toEqual(['eur']);
    expect(thisMonth(rows, Date.parse('2026-12-31T20:00:00Z')).rated).toEqual([]);
  });

    it('reads an investment in the shape of its kind', () => {
    expect(toHolding({
      id: 'h1', title: 'BTC', kind: 'crypto', amount: 900, currency: 'USD', invested_on: '2026-12-01', qty: 0.01, price: 95000,
      marks: [{ at: '2026-12-01', price: 90000 }, { at: '2026-12-20', price: 95000 }], rate: null, till: null,
    })).toMatchObject({ kind: 'Крипта', name: 'BTC', cur: 'usd', cost: 900, qty: 0.01, price: 95000, checked: '2026-12-20' });
  });
});

describe('notes, ideas and posts', () => {
  it('marks a voice note still being transcribed', () => {
    expect(toNote({
      id: 'n1', kind: 'voice', body: '', project: '', transcribed: false, duration_s: 12, idea_id: null, routed_by: null, routed_word: null,
      created_at: '2026-12-22T05:00:00Z',
    })).toMatchObject({ type: 'voice', dur: 12, pending: true, t: 'Расшифрую…' });
  });

  it('carries why a note landed in its idea', () => {
    expect(toNote({
      id: 'n1', kind: 'text', body: 'барберы', project: 'Барберы', transcribed: true, duration_s: null, idea_id: 'i1', routed_by: 'word',
      routed_word: 'барберы', created_at: '2026-12-22T05:00:00Z',
    })).toMatchObject({ idea: 'i1', by: 'word', word: 'барберы', pending: false });
  });

  it('speaks idea status in Russian', () => {
    expect(toIdea({ id: 'i1', title: 'Лилит', status: 'building', words: [], next_step: null, next_due: null }))
      .toEqual({ id: 'i1', t: 'Лилит', st: 'строю', words: [] });
  });

  it('names a post track by its opportunity', () => {
    expect(toDraft({ id: 'p1', body: '', kind: 'review', status: 'idea', idea_id: null, track_id: 't1' }, new Map([['t1', 'o1']])))
      .toEqual({ id: 'p1', kind: 'Разбор', st: 'Идея', t: '', track: 'o1' });
  });
});

describe('week', () => {
  const tuesday = Date.parse('2026-12-22T10:00:00+05:00');

  it('starts on Monday in Dushanbe', () => {
    expect(weekStart(tuesday)).toBe('2026-12-21');
    expect(weekStart(Date.parse('2026-12-27T23:30:00+05:00'))).toBe('2026-12-21');
    expect(weekStart(Date.parse('2026-12-28T00:30:00+05:00'))).toBe('2026-12-28');
  });

  it('lays real events on their days', () => {
    const week = toWeek([
      { kind: 'submitted', at: '2026-12-21T15:00:00Z', title: 'Codegeist', amount: null, currency: null },
      { kind: 'money', at: '2026-12-23T00:00:00Z', title: 'сайт', amount: 1500, currency: 'TJS' },
    ], tuesday);
    expect(week.map((d) => d.d)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
    expect(week[0].e).toEqual([['Codegeist', 'Подал заявку']]);
    expect(week[2].e).toEqual([['сайт', `Пришло ${n(1500)} сомони`]]);
  });
});
