import type { Milestone, MyOpportunity } from '../lib/types';
import { WEEK_PLAN } from '../../supabase/functions/_shared/moves';
import type { TodayCard } from '../life/today';
import {
  mergeSettings, rowOfPatch, settingsPatch, toDraft, toHolding, toIdea, toIncomes, toNote, toOpp, toPlay, toSettings,
  toFind, toStats, toTrack, toWeek, weekStart, type IdeaRow, type IncomeRow, type PipeRow, type SettingsRow,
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
const row = (over: Partial<PipeRow> = {}): PipeRow =>
  ({ id: 't1', status: 'in_progress', draft: null, loss_reason: null, stalled_step: null, prize_won_usd: null, applied_at: null, results_at: null,
    applied_via: null, project_path: null, award: null, award_ru: null, projects: [], ...over });
const income = (over: Partial<IncomeRow> = {}): IncomeRow => ({
  id: 'i1', kind: 'swarm', title: 'сайт', amount: 100, currency: 'TJS', received_on: '2026-12-20', arrived: true, paid: 0, due_on: null, tracks: null, ...over,
});
const idea = (over: Partial<IdeaRow> = {}) => ({
  id: 'i1', title: 'Cakes', status: 'building' as const, words: [], next_step: null, next_due: null, opportunity_id: null, owners_asked: 0, owners_yes: 0,
  pitch: '', fit: null, adaptation: null, source_url: null, ru: {},
  project: null, state: null, blocker: null, live_url: null, touched_at: null, ...over,
});
const TEMPLATES = { hack: ['Правила', 'Отправить'], job: ['Резюме'], intern: ['Письмо'], school: ['Эссе'], trip: ['Виза'], grant: ['Эссе'], credit: ['Проект'] };

describe('toOpp', () => {
  it('leads a hackathon with its prize in dollars and somoni under it', () => {
    expect(toOpp(card(), opp(), RATE)).toMatchObject({
      id: 'o1', cat: 'hack', kind: 'Хакатон', lead: `$${n(15000)}`, sub: `≈ ${n(150000)} сомони, Онлайн`, facts: [{ label: 'Темы', value: 'AI' }], s: 'Горит дедлайн.',
    });
  });

  it('counts the prize he is after in somoni once it is known, and drops the pot divided by the crowd', () => {
    const brief = { about: 'Собрать агента', prizes: ['1 место: $12 000'], aim: 'Второе место', win_usd: 3000 };
    const crowd = card({ why: ['$220 на участника', '68 участников'] });
    expect(toOpp(crowd, opp(), RATE).odds).toEqual([['$220', 'на брата'], ['68', 'участников']]);
    expect(toOpp(crowd, opp({ brief }), RATE)).toMatchObject({ brief, sub: 'Atlassian, Онлайн', odds: [[n(30000), 'сомони нам'], ['68', 'участников']] });
    expect(toOpp(crowd, opp({ brief: { ...brief, win_usd: null } }), RATE).odds[0]).toEqual(['$220', 'на брата']);
  });

  it('files a school under schools and leads with its main fact', () => {
    const school = toOpp(card({ pile: 'school', kind: 'summer_school', headline: 'Всё оплачено', facts: [{ label: 'Когда', value: 'лето' }] }),
      opp({ kind: 'summer_school', prize_usd: null }), RATE);
    expect(school).toMatchObject({ cat: 'school', kind: 'Школа', usd: null, lead: 'Всё оплачено', sub: 'Atlassian', facts: [{ label: 'Когда', value: 'лето' }] });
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
    expect(t?.steps).toEqual([['Правила', true, { at: Date.parse('2026-12-20T00:00:00Z'), by: 'hand' }], ['Отправить', false]]);
  });

  it('shows what the AI reported last and who closed each step', () => {
    const ai = (id: string, title: string, sort: number, at: string, evidence: string): Milestone =>
      ({ ...step(id, title, sort), done_at: at, evidence, source: 'check' });
    const t = toTrack(taken, row(), [
      ai('m1', 'Rules read', 0, '2026-12-18T10:00:00Z', 'rules: 3 min video'),
      ai('m2', 'Working MVP', 1, '2026-12-21T09:00:00Z', 'commit 83cf243'),
      { ...step('m3', 'Demo video', 2, true), done_at: '2026-12-22T08:00:00Z' },
      { ...step('m4', 'Submitted', 3), source: 'check', evidence: 'Devpost form, video link' },
    ], TEMPLATES);
    const mvp = Date.parse('2026-12-21T09:00:00Z');
    const rules = Date.parse('2026-12-18T10:00:00Z');
    expect(t).toMatchObject({ now: 'Сядь за проект', nowAt: mvp });
    expect(t?.log).toEqual([{ at: mvp, t: 'Сядь за проект', note: 'commit 83cf243' }, { at: rules, t: 'Rules read', note: 'rules: 3 min video' }]);
    expect(t?.steps).toEqual([
      ['Rules read', true, { at: rules, by: 'ai', note: 'rules: 3 min video' }],
      ['Сядь за проект', true, { at: mvp, by: 'ai', note: 'commit 83cf243' }],
      ['Сними демо', true, { at: Date.parse('2026-12-22T08:00:00Z'), by: 'hand' }],
      ['Нажми Submit', false, { note: 'Devpost form, video link' }],
    ]);
  });

  it('keeps the five latest AI lines and claims nothing without them', () => {
    const many = Array.from({ length: 7 }, (_, i): Milestone =>
      ({ ...step(`m${i}`, `Step ${i}`, i), done_at: `2026-12-1${i}T00:00:00Z`, source: 'check' }));
    expect(toTrack(taken, row(), many, TEMPLATES)?.log.map((l) => l.t)).toEqual(['Step 6', 'Step 5', 'Step 4', 'Step 3', 'Step 2']);
    const quiet = toTrack(taken, row(), [step('m1', 'Правила', 0, true)], TEMPLATES);
    expect(quiet).toMatchObject({ log: [] });
    expect(quiet).not.toHaveProperty('now');
    expect(quiet).not.toHaveProperty('nowAt');
  });

  it('asks first for the step due first, in the words the server gave it', () => {
    const at = (day: string) => `2027-01-${day}T12:00:00Z`;
    const t = toTrack(taken, row(), [
      { ...step('m1', 'Working MVP', 0), due_at: at('06') },
      { ...step('m2', 'Rules accepted', 1), due_at: at('02'), evidence: 'On the Rules tab', ru: { t: 'Прими правила', n: 'На вкладке Rules' } },
      step('m3', 'Someday', 2),
    ], TEMPLATES);
    expect(t?.stepIds).toEqual(['m2', 'm1', 'm3']);
    expect(t?.steps[0]).toEqual(['Прими правила', false, { note: 'На вкладке Rules', due: Date.parse(at('02')) }]);
  });

  it('carries what he sent, through whom and from which folder', () => {
    const works = [{ name: 'Crumple', url: 'https://devpost.com/software/crumple' }];
    expect(toTrack(taken, row({ projects: works, applied_via: 'Arc', project_path: '/Users/me/Projects/reddit-daily' }), [], TEMPLATES))
      .toMatchObject({ works, via: 'Arc', folder: 'reddit-daily', kind: 'hack' });
  });

  it('gives hour estimates only to steps from the app template', () => {
    expect(toTrack(taken, row(), [step('m1', 'Application sent', 0)], TEMPLATES)?.cat).toBeUndefined();
  });

  it('reads a win with its prize and a loss with its reason', () => {
    expect(toTrack(opp({ track_id: 't1', track_status: 'accepted' }), row({ prize_won_usd: 500 }), [], TEMPLATES))
      .toMatchObject({ stage: 4, result: { won: true, usd: 500 }, next: 'Приз $500' });
    expect(toTrack(opp({ track_id: 't1', track_status: 'accepted' }), row({ award: '1st place, laptop', award_ru: '1 место, ноутбук' }), [], TEMPLATES))
      .toMatchObject({ result: { won: true, usd: 0, award: '1 место, ноутбук' }, next: '1 место, ноутбук' });
    expect(toTrack(opp({ track_id: 't1', track_status: 'rejected' }), row({ loss_reason: 'Сырое демо' }), [], TEMPLATES))
      .toMatchObject({ stage: 4, result: { won: false, why: 'Сырое демо' }, next: 'Мимо: сырое демо' });
  });

  it('leaves out what is not a submission', () => {
    expect(toTrack(opp({ track_id: 't1', track_status: 'skip' }), row(), [], TEMPLATES)).toBeNull();
  });
});

describe('results', () => {
  it('counts the record from the tracks the way the bot does', () => {
    const rows = [
      row({ id: 'a', status: 'want' }), row({ id: 'b', status: 'new' }), row({ id: 'c', status: 'skip' }),
      row({ id: 'd', status: 'submitted' }), row({ id: 'e', status: 'accepted', prize_won_usd: 500 }),
      row({ id: 'f', status: 'rejected', loss_reason: 'Сырое демо' }), row({ id: 'g', status: 'rejected', loss_reason: 'Сырое демо' }),
      row({ id: 'h', status: 'dropped', loss_reason: 'Не успел', stalled_step: 'Demo video' }),
      row({ id: 'i', status: 'dropped', stalled_step: 'Demo video' }),
    ];
    const prizes = [
      income({ id: 'p1', kind: 'prize', amount: 500, currency: 'USD', arrived: false, paid: 200 }),
      income({ id: 'p2', kind: 'prize', amount: 930, currency: 'TJS' }),
      income({ id: 'p3', kind: 'prize', amount: 50, currency: 'EUR' }),
    ];
    expect(toStats(rows, [...prizes, income()], { USD: RATE })).toEqual({
      taken: 7, submitted: 4, waiting: 1, won: 1, lost: 2, dropped: 2, prizesUsd: 500, paidUsd: 293,
      misses: [['Сырое демо', 2], ['Не успел', 1]], stalls: [['Сними демо', 2]],
    });
  });
});

describe('settings', () => {
  const BASE = { rate: RATE, goal: { tjs: 20000, by: '2027-03-01T00:00:00+05:00' } };
  const saved: SettingsRow = {
    theme: 'dark', accent: 'nude', voice: 'quiet', usd_rate: 9.25, rub_rate: null, eur_rate: 11,
    goal_amount: 100, goal_currency: 'USD', goal_by: '2027-04-01', week_plan: { ...WEEK_PLAN, hack: 2, intern: 0, job: 5 },
  };

  it('reads his row, a dollar goal in somoni, and the app defaults where he set nothing', () => {
    expect(toSettings(saved, BASE)).toEqual({
      theme: 'dark', accent: 'nude', voice: 'quiet', goalTjs: 925, goalBy: '2027-04-01', rates: { usd: 9.25, rub: null, eur: 11 },
      weekPlan: { ...WEEK_PLAN, hack: 2, intern: 0, job: 5 },
    });
    expect(toSettings(null, BASE)).toEqual({
      theme: 'auto', accent: 'none', voice: 'loud', goalTjs: 20000, goalBy: '2027-03-01', rates: { usd: RATE, rub: null, eur: null },
      weekPlan: WEEK_PLAN,
    });
  });

  it('writes only the columns a change names and merges rates on their own', () => {
    const change = settingsPatch.parse({ goalTjs: 30000, rates: { rub: 0.12 } });
    expect(rowOfPatch(change)).toEqual({ goal_amount: 30000, goal_currency: 'TJS', rub_rate: 0.12 });
    expect(mergeSettings(toSettings(saved, BASE), change)).toEqual({
      theme: 'dark', accent: 'nude', voice: 'quiet', goalTjs: 30000, goalBy: '2027-04-01', rates: { usd: 9.25, rub: 0.12, eur: 11 },
      weekPlan: saved.week_plan,
    });
    expect(rowOfPatch(settingsPatch.parse({ goalBy: '2027-05-15', accent: 'none', rates: { eur: null } })))
      .toEqual({ accent: 'none', goal_by: '2027-05-15', eur_rate: null });
    expect(rowOfPatch(settingsPatch.parse({}))).toEqual({});
    const plan = { ...WEEK_PLAN, hack: 3, body: 0 };
    expect(rowOfPatch(settingsPatch.parse({ weekPlan: plan }))).toEqual({ week_plan: plan });
    expect(settingsPatch.safeParse({ weekPlan: { ...plan, hack: -1 } }).success).toBe(false);
  });

  it('refuses what the database would refuse, a day that does not exist, and a number that is not one', () => {
    const bad = [
      { rates: { usd: Number.NaN } }, { rates: { rub: 0 } }, { rates: { usd: 999.99996 } }, { rates: { usd: null } }, { theme: 'blue' },
      { voice: 'loud', extra: 1 }, { goalTjs: -5 }, { goalBy: '2027-02-30' }, { goalBy: '1 марта' }, { goalBy: '2027-03-01T10:00:00' },
    ];
    for (const b of bad) expect(settingsPatch.safeParse(b).success, JSON.stringify(b)).toBe(false);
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
    const prize = income({ kind: 'prize', amount: 300, paid: 100, currency: 'USD', arrived: false, due_on: '2027-01-10', tracks: { opportunity_id: 'o1', opportunities: { title: 'Jam' } } });
    expect(toIncomes([prize], { USD: RATE })).toEqual([{ id: 'i1', stream: 'Призы', tjs: 1000, date: '2026-12-20', note: 'сайт', track: 'o1' }]);
    expect(toPlay([prize], RATE)).toEqual([{
      id: 'i1', n: 'Jam', usd: 200, left: 200, currency: 'USD', what: 'Пришло $100, ждём ещё $200', due: Date.parse('2027-01-10T00:00:00+05:00'),
      track: 'o1',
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

  it('reads an investment in the shape of its kind', () => {
    expect(toHolding({
      id: 'h1', title: 'BTC', kind: 'crypto', amount: 900, currency: 'USD', invested_on: '2026-12-01', qty: 0.01, price: 95000,
      marks: [{ at: '2026-12-01', price: 90000 }, { at: '2026-12-20', price: 95000 }], rate: null, till: null, source: 'income',
    })).toMatchObject({ kind: 'Крипта', name: 'BTC', cur: 'usd', cost: 900, qty: 0.01, price: 95000, checked: '2026-12-20' });
  });
});

describe('notes, ideas and posts', () => {
  it('marks a voice note still being transcribed', () => {
    expect(toNote({
      id: 'n1', kind: 'voice', body: '', project: '', transcribed: false, duration_s: 12, idea_id: null, routed_by: null, routed_word: null,
      created_at: '2026-12-22T05:00:00Z', photo_path: null, sorted_at: null, note_deeds: [],
    })).toMatchObject({ type: 'voice', dur: 12, pending: true, t: 'Расшифрую…' });
  });

  it('does not promise words for a voice note that was closed without them', () => {
    expect(toNote({
      id: 'n1', kind: 'voice', body: 'Голосовое 4 с, ещё не расшифровано', project: '', transcribed: false, duration_s: 4, idea_id: null, routed_by: null, routed_word: null,
      created_at: '2026-12-24T19:36:38Z', photo_path: null, sorted_at: '2026-12-24T19:36:43Z', note_deeds: [],
    })).toMatchObject({ pending: true, deaf: true, t: 'Слов не разобрала.' });
  });

  it('carries why a note landed in its idea', () => {
    expect(toNote({
      id: 'n1', kind: 'text', body: 'барберы', project: 'Барберы', transcribed: true, duration_s: null, idea_id: 'i1', routed_by: 'word',
      routed_word: 'барберы', created_at: '2026-12-22T05:00:00Z', photo_path: null, sorted_at: '2026-12-22T05:00:05Z',
      note_deeds: [{ id: 'd1', title: 'Тренировка', undone_at: null }, { id: 'd2', title: 'Хлеб', undone_at: '2026-12-22T06:00:00Z' }],
    })).toMatchObject({ idea: 'i1', by: 'word', word: 'барберы', pending: false, made: ['Тренировка'] });
  });

  it('speaks idea status in Russian', () => {
    expect(toIdea({ ...idea({ title: 'Лилит' }), status: 'building' })).toEqual({ id: 'i1', t: 'Лилит', st: 'строю', words: [], asked: 0, yes: 0 });
  });

  it('tells how the last session left a project', () => {
    expect(toIdea({
      ...idea({ project: 'kiosk', state: 'Касса считает', blocker: 'нет принтера', live_url: 'https://example.org', touched_at: '2026-12-24T05:00:00Z', pitch: 'Касса' }),
      status: 'building',
    })).toMatchObject({ project: 'kiosk', state: 'Касса считает', blocker: 'нет принтера', live: 'https://example.org', at: Date.parse('2026-12-24T05:00:00Z'), pitch: 'Касса' });
  });

  it('names an idea in Russian and ties it to the application it became', () => {
    expect(toIdea({ ...idea({ ru: { title: 'Торты' }, opportunity_id: 'o1', owners_asked: 5, owners_yes: 3 }), status: 'building' }))
      .toMatchObject({ t: 'Торты', track: 'o1', asked: 5, yes: 3 });
  });

  it('reads the five lines the scout writes, with the price out of the fourth', () => {
    const adaptation = '1. Mini App\n2. Пекарня\n3. Боль\n4. Подписка 100–200 сомони в месяц с кондитера или 2%.\n5. За 3 недели';
    const found = toFind(idea({ status: 'new', ru: { title: 'Торты', adaptation }, source_url: 'javascript:alert(1)' }));
    expect(found).toMatchObject({ t: 'Торты', pay: '100–200 сомони в месяц', plan: ['Mini App', 'Пекарня', 'Боль', expect.any(String), 'За 3 недели'] });
    expect(found.u).toBeUndefined();
    expect(toFind(idea({ status: 'new', title: 'Cake board', pitch: 'Orders', adaptation }))).toMatchObject({ t: 'Mini App', pitch: '' });
    expect(toFind(idea({ status: 'new', adaptation: 'Одной строкой за 300 сомони' }))).not.toHaveProperty('pay');
  });

  it('names a post track by its opportunity', () => {
    expect(toDraft({ id: 'p1', body: '', kind: 'review', status: 'idea', idea_id: null, track_id: 't1', on_day: '2026-12-27' }, new Map([['t1', 'o1']])))
      .toEqual({ id: 'p1', kind: 'Разбор', st: 'Идея', t: '', track: 'o1', day: '2026-12-27' });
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
