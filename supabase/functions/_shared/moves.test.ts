import { answers, dayPlan, dayScore, dueSlot, episode, episodeOf, firstAfterBreak, idleGoal, isClaudes, minutesLeft, nextMove, openMoves, posted, sceneRow, season, share, spanOf, tally, type Board } from './moves';
import { rhythmOf, type Part } from './rhythm';
import { PRAYERS, setMark } from './sets';

const D = 864e5, H = 36e5;
const at = (day: string, time = '10:00') => Date.parse(`${day}T${time}:00+05:00`);
const THU = at('2026-12-24');
const scene = (kind: Board['scenes'][number]['kind'], when: number, title: string | null = null, cat: string | null = null) => ({ kind, at: when, title, cat, item: null });
const track = (id: string, kind: string, left: number | null, step: string | null = 'Demo video') =>
  ({ id, opp: `o-${id}`, kind, title: `T ${id}`, prize: false, took: null as number | null, deadline: left === null ? null : THU + left, step: step ? { id: `s-${id}`, title: step } : null, due: [] as Board['tracks'][number]['due'] });
const board = (over: Partial<Board> = {}): Board => ({ tracks: [], scenes: [scene('idea', THU - 5 * H)], skips: [], prayed: 0, marks: [], drills: [], items: [], goals: [], plan: null, voice: 'loud', filmed: true, cash: [], goal: null, ...over });

describe('nextMove', () => {
  it('puts a deadline inside two days above everything', () => {
    const b = board({ tracks: [track('a', 'hackathon', 30 * H), track('b', 'internship', 9 * D)] });
    expect(nextMove(b, THU)).toMatchObject({ key: 'step:s-a', why: 'deadline', of: 'T a', what: 'Demo video' });
  });
  it('offers one search for every kind the week is short of, taken or not', () => {
    expect(nextMove(board(), THU)).toMatchObject({ kind: 'pick', cat: null, cats: ['hack', 'intern', 'job', 'grant'] });
    const plan = { hack: 3, intern: 0, job: 1, grant: 0, body: 0, film: 0, biz: 0, money: 0 };
    const b = board({ plan, tracks: [track('a', 'hackathon', null, 'Wait for the review')], scenes: [scene('sent', THU - D, 'T z', 'job')] });
    expect(nextMove(b, THU)).toMatchObject({ kind: 'pick', cats: ['hack'] });
  });
  it('turns to the body and the camera in the evening', () => {
    expect(['body', 'film']).toContain(nextMove(board(), at('2026-12-24', '18:30'))?.kind);
  });
  it('does not ask twice a day for what is already done', () => {
    const b = board({ scenes: [scene('body', at('2026-12-24', '08:00')), scene('film', at('2026-12-24', '09:00'))] });
    expect(['body', 'film']).not.toContain(nextMove(b, at('2026-12-24', '18:30'))?.kind);
  });
  it('starts small after two empty days, unless something burns', () => {
    const quiet = { scenes: [scene('step', THU - 3 * D, 'T a: x')] };
    expect(nextMove(board(quiet), THU)).toMatchObject({ kind: 'body', why: 'back' });
    expect(nextMove(board({ ...quiet, tracks: [track('a', 'hackathon', 5 * H)] }), THU)?.why).toBe('deadline');
  });
  it('drops what he waved away, and stops offering big things after three refusals', () => {
    expect(nextMove(board({ skips: ['pick'] }), THU)?.key).not.toBe('pick');
    expect(nextMove(board({ skips: ['pick', 'money', 'biz'] }), THU)?.kind).toBe('body');
  });
  it('asks for a sitting over a step too big for one move, and never to wait', () => {
    expect(nextMove(board({ tracks: [track('a', 'hackathon', 30 * H, 'Working MVP')] }), THU)).toMatchObject({ kind: 'work', key: 'work:s-a' });
    expect(nextMove(board({ tracks: [track('a', 'hackathon', 30 * H, 'Results announced')] }), THU)?.of).toBeNull();
  });
  it('ignores a track whose deadline has passed', () => {
    expect(nextMove(board({ tracks: [track('a', 'hackathon', -H)] }), THU)?.of).toBeNull();
  });
  it('has nothing left when the week is closed and today has its note', () => {
    const plan = { hack: 0, intern: 0, job: 0, grant: 0, body: 0, film: 0, biz: 0, money: 0 };
    expect(nextMove(board({ plan }), THU)).toBeNull();
  });
  it('gives the camera the last thing that really happened', () => {
    const b = board({ scenes: [scene('step', THU - 3 * H, 'T a: CV')], skips: ['pick'] });
    expect(nextMove(b, at('2026-12-24', '21:30'))).toMatchObject({ kind: 'film', what: 'T a: CV' });
  });
});

describe('dayPlan', () => {
  const kinds = (b: Board, now: number) => dayPlan(b, now).map((t) => t.kind);
  const every = { hack: 0, intern: 0, job: 0, grant: 0, body: 3, film: 2, biz: 2, money: 1 };
  const MON = at('2026-12-28');
  it('spreads the week: three workouts are Monday, Wednesday and Friday, the money is Sunday', () => {
    const b = board({ plan: every, scenes: [] }), week: string[][] = [];
    for (let d = 0; d < 7; d++) {
      const today = kinds(b, MON + d * D);
      week.push(today);
      today.forEach((k) => b.scenes.push(scene(k as 'body', MON + d * D)));
    }
    expect(week).toEqual([['body'], ['biz'], ['body', 'film'], [], ['biz', 'body'], [], ['film', 'money']]);
  });
  it('keeps what he missed on the list until it is done', () => {
    expect(kinds(board({ plan: every, scenes: [] }), MON + 5 * D)).toEqual(['biz', 'body', 'film']);
  });
  it('ticks what is done and stops asking for it', () => {
    const b = board({ plan: every, scenes: [scene('body', MON)] }), [body] = dayPlan(b, MON + H);
    expect(body).toMatchObject({ kind: 'body', at: MON, week: { done: 1, of: 3 } });
    expect(dayScore(dayPlan(b, MON + H), 2)).toEqual({ done: 3, of: 6 });
    expect(nextMove(b, MON + H)).toBeNull();
  });
  it('leaves the money for his own hand: a sum that came in closes nothing, and a clip in the chat cannot be unticked', () => {
    const SUN = MON + 6 * D, came = scene('money', SUN, 'Приз за воду', 'income'), b = board({ plan: { ...every, body: 0, film: 0, biz: 0 }, scenes: [came] });
    expect(dayPlan(b, SUN + H)).toMatchObject([{ kind: 'money', at: null, week: { done: 0, of: 1 } }]);
    expect(dayPlan(board({ ...b, scenes: [came, scene('money', SUN + H)] }), SUN + 2 * H)).toMatchObject([{ at: SUN + H, kept: false }]);
    expect(tally([came], b.plan, '2026-12-28', '2027-01-04').find((t) => t.id === 'money')).toEqual({ id: 'money', done: 0, of: 1 });
    expect(dayPlan(board({ plan: every, scenes: [scene('body', MON, null, 'file')] }), MON + H)[0]).toMatchObject({ kind: 'body', kept: true });
  });
  it('has one project a day, two when both are due within a week, and every one that burns', () => {
    const far = [track('a', 'hackathon', 12 * D), track('b', 'hackathon', 14 * D)], near = [track('a', 'hackathon', 5 * D), track('b', 'hackathon', 6 * D), track('c', 'hackathon', 20 * D)];
    const desk = (tracks: Board['tracks']) => kinds(board({ tracks }), THU).filter((k) => k === 'step').length;
    expect([desk(far), desk(near), desk([track('a', 'hackathon', 5 * H), track('b', 'hackathon', 9 * H), track('c', 'hackathon', 30 * H)])]).toEqual([1, 2, 3]);
  });
  it('shows the project he worked on as done, with the step apart from the name', () => {
    const b = board({ tracks: [track('a', 'hackathon', 12 * D)], scenes: [scene('step', THU - H, 'T a: Repo: public')] });
    expect(dayPlan(b, THU)[0]).toMatchObject({ kind: 'step', of: 'T a', what: 'Repo: public', opp: 'o-a', at: THU - H });
  });
  it('counts a card taken today as the search being done', () => {
    const job = { ...track('j', 'job', null, null), took: THU - H };
    expect(dayPlan(board({ tracks: [job] }), THU).find((t) => t.kind === 'pick')).toMatchObject({ of: 'T j', at: THU - H });
  });
  it('has his own things on their days, and a late one until it is done', () => {
    const items = [{ id: 'w', title: 'Компания', days: [0, 3], on: null, time: null }, { id: 'o', title: 'Врач', days: null, on: '2026-12-22', time: null }, { id: 'n', title: 'Не сегодня', days: [1], on: null, time: null }];
    const b = board({ items, scenes: [{ ...scene('own', THU - H, 'Компания'), item: 'w' }] }), own = dayPlan(b, THU).filter((t) => t.kind === 'own');
    expect(own.map((t) => [t.of, t.at !== null])).toEqual([['Компания', true], ['Врач', false]]);
    expect(openMoves(b, THU).find((m) => m.kind === 'own')).toMatchObject({ key: 'own:o', what: 'Врач' });
  });
  it('puts his own things by the hour, and his own workout in place of the usual one', () => {
    const items = [{ id: 'a', title: 'Почитать', days: [3], on: null, time: null }, { id: 'b', title: 'Тренировка с Алишером', days: [3], on: null, time: '18:00' }, { id: 'c', title: 'Позвонить', days: [3], on: null, time: '09:00' }];
    const plan = dayPlan(board({ items }), THU);
    expect(plan.filter((t) => t.kind === 'own').map((t) => [t.item, t.time])).toEqual([['c', '09:00'], ['a', null], ['b', '18:00']]);
    expect(plan.some((t) => t.kind === 'body')).toBe(false);
    expect(sceneRow.parse({ kind: 'own', at: '2026-12-24T13:00:00Z', title: 'Тренировка с Алишером', cat: null, item: 'b' })).toMatchObject({ kind: 'body', item: 'b' });
  });
  it('takes his own words for clients and filming as the weekly number, and as pressing as it is', () => {
    const items = [{ id: 'c', title: 'Написать клиентам', days: [3], on: null, time: null }, { id: 'f', title: 'Снять ролик про блог', days: [3], on: null, time: null }, { id: 'r', title: 'Почитать', days: [3], on: null, time: null }];
    const b = board({ items }), plan = dayPlan(b, THU);
    expect(plan.some((t) => t.kind === 'biz' || t.kind === 'film')).toBe(false);
    const own = openMoves(b, THU).filter((m) => m.kind === 'own').map((m) => m.what);
    expect(own[0]).toBe('Написать клиентам');
    expect(own.at(-1)).toBe('Почитать');
    const kindOf = (title: string) => sceneRow.parse({ kind: 'own', at: '2026-12-24T13:00:00Z', title, cat: null }).kind;
    expect(['Позвонить клиенту', 'Съёмка', 'Написать маме', 'Почитать про клиентов'].map(kindOf)).toEqual(['biz', 'film', 'own', 'own']);
  });
  it('leaves what he waved away out of the score and puts nothing in its place', () => {
    const b = board({ skips: ['pick'] }), picks = dayPlan(b, THU).filter((t) => t.kind === 'pick');
    expect(picks).toMatchObject([{ key: 'pick', skipped: true }]);
    expect(dayScore(dayPlan(b, THU), 0).of).toBe(dayPlan(b, THU).length - 1 + 5);
  });
});

describe('whose work a step is', () => {
  const step = (what: string, say: string | null = null, cat: 'hack' | 'intern' = 'hack') => isClaudes({ kind: 'step', cat, what, say });
  it('gives the building of a hackathon to Claude and leaves him what only he can do', () => {
    expect(step('Working MVP')).toBe(true);
    expect(step('PLE kit running on the dev set', 'Запусти PLE kit на dev-наборе')).toBe(true);
    for (const his of ['Demo video', 'Joined and rules accepted', 'Twilio promo code requested', 'Idea picked', 'Submitted']) expect(step(his)).toBe(false);
    expect(step('Documents', 'Собери документы', 'intern')).toBe(false);
  });
});

describe('steps with a day of their own', () => {
  const step = (id: string, title: string, on: string, min: number | null = null) => ({ id, title, on, min });
  const held = (b: Board) => dayPlan(b, THU).filter((t) => t.kind === 'step' || t.kind === 'work').map((t) => [t.what, t.min]);

  it('stand in the day they were given, all of them, each with its own length', () => {
    const due = [step('a', 'Ask recommenders', '2026-12-24', 10), step('b', 'Demo video', '2026-12-23', 45)];
    expect(held(board({ tracks: [{ ...track('x', 'internship', 9 * D), step: due[0], due }, { ...track('y', 'fellowship', 20 * D, 'Documents') }] })))
      .toEqual([['Ask recommenders', 10], ['Demo video', 45]]);
  });
  it('do not come before their day, unless the deadline is two days away', () => {
    const later = step('a', 'Ask recommenders', '2026-12-28', 10);
    expect(held(board({ tracks: [{ ...track('x', 'internship', 9 * D), step: later }] }))).toEqual([]);
    expect(held(board({ tracks: [{ ...track('x', 'internship', D), step: later }] }))).toEqual([['Ask recommenders', 10]]);
  });
  it('leave out what Claude does', () => {
    const due = [step('a', 'Working MVP', '2026-12-24')];
    expect(held(board({ tracks: [{ ...track('x', 'hackathon', 9 * D), step: due[0], due }] }))).toEqual([]);
    expect(held(board({ tracks: [{ ...track('x', 'hackathon', D), step: due[0], due }] }))).toEqual([['Working MVP', 10]]);
  });
});

describe('tally', () => {
  const plan = { hack: 1, intern: 2, job: 3, grant: 1, body: 3, film: 0, biz: 2, money: 1 };
  it('asks a month for as many weeks as it has', () => {
    const december = spanOf('month', '2026-12-24'), january = spanOf('month', '2027-01-09');
    expect([december, january]).toEqual([{ from: '2026-12-01', until: '2027-01-01' }, { from: '2027-01-01', until: '2027-02-01' }]);
    const body = (s: typeof december) => tally([scene('body', THU)], plan, s.from, s.until).find((t) => t.id === 'body');
    expect([body(december), body(january)]).toEqual([{ id: 'body', done: 1, of: 13 }, { id: 'body', done: 0, of: 13 }]);
  });
  it('only counts when there was no plan yet', () => {
    expect(tally([scene('body', THU), scene('body', THU - D)], null, '2026-12-01', '2027-01-01')).toEqual([{ id: 'body', done: 2, of: 0 }]);
  });
  it('leaves out what he does not plan and did not do', () => {
    const week = spanOf('week', '2026-12-24');
    expect(week).toEqual({ from: '2026-12-21', until: '2026-12-28' });
    expect(tally([], plan, week.from, week.until).map((t) => t.id)).toEqual(['pray', 'work', 'send', 'biz', 'body', 'money']);
    expect(tally([scene('own', THU, 'x')], plan, week.from, week.until).at(-1)).toEqual({ id: 'own', done: 1, of: 0 });
  });
  it('does not let three workouts pay for a missed client', () => {
    expect(share([{ id: 'body', done: 6, of: 3 }, { id: 'biz', done: 0, of: 2 }, { id: 'own', done: 4, of: 0 }])).toEqual({ done: 3, of: 5 });
  });
  it('asks for all five prayers every day, and a day of them weighs as one thing', () => {
    const [pray] = tally([], plan, '2026-12-21', '2026-12-28', 10);
    expect(pray).toEqual({ id: 'pray', done: 10, of: 35 });
    expect(share([pray!, { id: 'body', done: 1, of: 3 }])).toEqual({ done: 3, of: 10 });
  });
  it('holds a year from January to January', () => {
    expect(spanOf('year', '2026-12-24')).toEqual({ from: '2026-01-01', until: '2027-01-01' });
  });
});

describe('a week that is not only projects', () => {
  it('finds room for the body, people and the camera beside a pile of taken work', () => {
    const b = board({ filmed: false, tracks: [track('a', 'internship', 6 * D), track('b', 'hackathon', 12 * D, 'Working MVP'), track('c', 'hackathon', 20 * D, 'Working MVP')] });
    const monday = at('2026-12-28', '00:00'), kinds = new Set<string>();
    for (let d = 0; d < 7; d++) for (const h of [8, 13, 18, 21]) {
      const now = monday + d * D + h * H, m = nextMove(b, now);
      if (!m) continue;
      kinds.add(m.kind);
      if (m.kind === 'pick') b.scenes.push(scene('sent', now, `sent ${now}`, { hack: 'hackathon', intern: 'internship', job: 'job', grant: 'other' }[m.cats?.[0] ?? 'job']));
      else if (m.kind !== 'track') b.scenes.push(scene(m.kind, now, m.of && `${m.of}: ${m.what}`));
      if (m.kind === 'step') b.tracks = b.tracks.filter((t) => t.opp !== m.opp);
      if (m.kind === 'film') b.filmed = true;
    }
    for (const k of ['work', 'body', 'film', 'biz', 'money', 'pick']) expect([...kinds]).toContain(k);
  });
  it('still offers new jobs while an old application only waits', () => {
    expect(nextMove(board({ tracks: [track('a', 'job', null, 'Wait for the review')] }), THU)).toMatchObject({ kind: 'pick' });
  });
});

describe('season', () => {
  it('is ten episodes to the first of March with the sum the app starts with', () => {
    expect(season(board(), THU)).toMatchObject({ n: 1, total: 10, tjs: 20000, got: 0, rest: 20000, over: false });
    expect(season(board(), at('2027-02-28')).n).toBe(10);
    expect(season(board(), at('2027-03-01')).over).toBe(true);
  });
  it('counts what came in by his own rates and leaves out money without one', () => {
    const goal = { sum: 1000, currency: 'USD', by: '2027-04-05', usd: 10, rub: null, eur: null };
    const cash = [{ sum: 100, currency: 'USD', day: '2026-12-22' }, { sum: 300, currency: 'TJS', day: '2026-12-01' }, { sum: 5000, currency: 'RUB', day: '2026-12-22' }];
    expect(season(board({ goal, cash }), THU)).toMatchObject({ tjs: 10000, got: 1300, week: 1000, rest: 8700, total: 15 });
  });
});

describe('posting the episode', () => {
  const MON = at('2026-12-28'), last = [scene('body', THU)];
  it('is a move from Monday to Wednesday until it is out', () => {
    expect(nextMove(board({ scenes: last }), at('2026-12-27', '12:00'))?.kind).not.toBe('post');
    expect(posted(board({ scenes: last }), MON)).toBe(false);
    expect(posted(board({ scenes: [...last, scene('post', at('2026-12-27', '21:00'))] }), MON)).toBe(true);
    expect(posted(board({ scenes: [scene('post', at('2026-12-27', '21:00'))] }), at('2026-12-27', '22:00'))).toBe(true);
    expect(posted(board({ scenes: [scene('post', at('2026-12-28', '09:00'))] }), at('2027-01-03', '20:30'))).toBe(false);
  });
});

describe('the first film of a season', () => {
  it('is a promise, and only the first', () => {
    const evening = at('2026-12-24', '18:30');
    expect(nextMove(board({ filmed: false }), evening)).toMatchObject({ key: 'film', promise: true });
    expect(nextMove(board({ skips: ['body'] }), evening)?.promise).toBeUndefined();
  });
});

describe('episode', () => {
  it('counts weeks from the pilot', () => {
    expect([episodeOf('2026-12-21'), episodeOf('2026-12-27'), episodeOf('2026-12-28')]).toEqual([1, 1, 2]);
  });
  it('counts one catalogue entry listed twice once, as the hackathon', () => {
    const e = episode(board({ scenes: [scene('sent', THU - H, 'X', 'other'), scene('sent', THU - H + 1, 'X', 'hackathon')] }), THU);
    expect(e.scenes).toHaveLength(1);
    expect(e.left.map((l) => l.id)).not.toContain('hack');
    expect(e.left.find((l) => l.id === 'grant')?.n).toBe(1);
  });
  it('keeps last week apart and marks the scene he came back with', () => {
    const e = episode(board({ scenes: [scene('body', at('2026-12-18')), scene('body', at('2026-12-23'))] }), THU);
    expect(e).toMatchObject({ n: 1, before: 1 });
    expect(e.scenes.map((s) => [s.day, s.back])).toEqual([[2, true]]);
  });
});

describe('dueSlot', () => {
  const none = new Set<string>(), MON = '2026-12-28';
  const daily = (id: string, part: Part) => ({ id, title: id, days: [0, 1, 2, 3, 4, 5, 6], on: null, time: null, part, min: 20 });
  const quietWeek = { hack: 0, intern: 0, job: 0, grant: 0, body: 0, film: 0, biz: 0, money: 0 };
  const items = [daily('Умыться', 'fajr'), daily('Тренировка', 'sport'), daily('Книга', 'bed')];
  const prayed = PRAYERS.flatMap((p) => [p, setMark(p)]);
  const b = (over: Partial<Board> = {}) => board({ plan: quietWeek, items, scenes: [], marks: prayed, ...over });
  const did = (item: string, when: number) => ({ ...scene('own', when, item), item });
  it('writes when a part of the day with something in it begins, once', () => {
    expect(dueSlot(b(), none, at(MON, '06:30'))).toBe('fajr');
    expect(dueSlot(b(), new Set(['fajr']), at(MON, '06:45'))).toBeNull();
    expect(dueSlot(b(), none, at(MON, '15:00'))).toBeNull();
    expect(dueSlot(b(), none, at(MON, '17:40'))).toBe('maghrib');
    expect(dueSlot(b(), none, at(MON, '21:30'))).toBe('bed');
  });
  it('waits after a prayer and does not wait before class ends', () => {
    expect(dueSlot(b(), none, rhythmOf(MON).maghrib + 5 * 6e4)).toBeNull();
    expect(dueSlot(b({ items: [daily('Проект', 'desk')] }), none, at(MON, '14:50'))).toBe('desk');
  });
  it('comes back once when an hour later nothing of it is done', () => {
    const later = rhythmOf(MON).maghrib + 100 * 6e4, sent = new Set(['maghrib']);
    expect(dueSlot(b(), sent, later)).toBe('maghrib+');
    expect(dueSlot(b(), new Set(['maghrib', 'maghrib+']), later)).toBeNull();
    const two = { items: [...items, daily('Пробежаться', 'sport')], scenes: [did('Тренировка', later - H)] };
    expect(dueSlot(b(two), sent, later)).toBeNull();
  });
  it('writes after a prayer that is not marked, or whose set is not done, and never pokes about it', () => {
    const asr = rhythmOf(MON).asr, marks = prayed.filter((m) => m !== 'asr+');
    expect(dueSlot(b({ marks }), none, asr + 25 * 6e4)).toBe('asr');
    expect(dueSlot(b({ marks }), new Set(['asr']), asr + 80 * 6e4)).toBeNull();
  });
  it('says nothing about a part that is done, whispers only at night and is silent when muted', () => {
    expect(dueSlot(b({ scenes: [did('Тренировка', at(MON, '16:00'))] }), none, at(MON, '17:40'))).toBeNull();
    expect([dueSlot(b({ voice: 'quiet' }), none, at(MON, '17:40')), dueSlot(b({ voice: 'quiet' }), none, at(MON, '21:30'))]).toEqual([null, 'bed']);
    expect(dueSlot(b({ voice: 'mute' }), none, at(MON, '21:30'))).toBeNull();
  });
});

describe('a day in parts', () => {
  const MON = '2026-12-28', every = [0, 1, 2, 3, 4, 5, 6];
  const item = (title: string, part: Part, min: number | null = null) => ({ id: title, title, days: every, on: null, time: null, part, min });
  const items = [item('Книга', 'bed', 20), item('Трейдинг', 'eve', 40), item('Тренировка', 'sport', 60), item('Умыться', 'fajr', 5)];
  const b = (over: Partial<Board> = {}) => board({ items, tracks: [track('a', 'hackathon', 20 * D)], ...over });
  it('stands in the order of the day, winter and summer', () => {
    const own = (day: string) => dayPlan(b(), at(day)).filter((t) => t.kind === 'own').map((t) => [t.of, t.place]);
    expect(own(MON)).toEqual([['Умыться', 'fajr'], ['Тренировка', 'maghrib'], ['Трейдинг', 'isha'], ['Книга', 'bed']]);
    expect(own('2027-06-21')).toEqual([['Умыться', 'fajr'], ['Тренировка', 'asr'], ['Трейдинг', 'maghrib'], ['Книга', 'bed']]);
  });
  it('offers a thing in its own time and not before', () => {
    const first = (time: string, scenes: Board['scenes'] = []) => nextMove(b({ scenes: [scene('idea', at(MON, '05:00')), ...scenes] }), at(MON, time))?.what;
    expect(first('06:40')).toBe('Умыться');
    expect(first('17:40')).toBe('Тренировка');
    expect(first('19:30')).toBe('Трейдинг');
    expect(['Книга', 'Трейдинг', 'Тренировка']).not.toContain(first('07:30', [{ ...scene('own', at(MON, '07:00'), 'Умыться'), item: 'Умыться' }]));
  });
  it('lets a deadline inside two days cut in', () => {
    expect(nextMove(b({ tracks: [{ ...track('a', 'hackathon', null), deadline: at(MON, '23:59') }], scenes: [scene('idea', at(MON, '05:00'))] }), at(MON, '19:30'))?.why).toBe('deadline');
  });
  it('counts the minutes that are left', () => {
    const own = dayPlan(b({ tracks: [], scenes: [], plan: { hack: 0, intern: 0, job: 0, grant: 0, body: 0, film: 0, biz: 0, money: 0 } }), at(MON));
    expect(minutesLeft(own)).toBe(125);
    expect(minutesLeft(own.map((t) => (t.of === 'Тренировка' ? { ...t, at: 1 } : t)))).toBe(65);
  });
  it('does not carry a missed one-off over when the same thing is on his weekly list', () => {
    const once = (title: string, on: string): Board['items'][number] => ({ ...item(title, 'sport'), id: `once-${title}`, days: null, on });
    const lines = (extra: Board['items'][number], day: string) => dayPlan(b({ items: [...items, extra] }), at(day)).filter((t) => t.of === extra.title).map((t) => t.item);
    expect(lines(once('тренировка', '2026-12-27'), MON)).toEqual([]);
    expect(lines(once('тренировка', MON), MON)).toEqual(['once-тренировка']);
    expect(lines(once('Сходить в деканат', '2026-12-27'), MON)).toEqual(['once-Сходить в деканат']);
  });
  it('takes a clip of the workout from the chat for his own workout', () => {
    const clip = scene('body', at(MON, '18:00'), null, 'file');
    expect(dayPlan(b({ scenes: [clip] }), at(MON, '19:00')).find((t) => t.of === 'Тренировка')).toMatchObject({ at: clip.at, kept: true });
  });
});

describe('idleGoal', () => {
  const goal = (id: string, by: string | null = null, at: number | null = null) => ({ id, title: id, by, at, done: 0 });
  const item = (g: string) => ({ id: `i-${g}`, title: 'Час в день', days: [0], on: null, time: null, goal: g });

  it('names one that is over, or one nothing leads to, and leaves the rest alone', () => {
    expect(idleGoal(board({ goals: [goal('IELTS', '2027-06-01'), goal('Токио')], items: [item('IELTS')] }), THU)).toEqual({ title: 'Токио', late: false });
    expect(idleGoal(board({ goals: [goal('IELTS', '2026-12-01')], items: [item('IELTS')] }), THU)).toEqual({ title: 'IELTS', late: true });
    expect(idleGoal(board({ goals: [goal('IELTS'), goal('Взята', null, THU)], items: [item('IELTS')] }), THU)).toBeNull();
  });

  it('takes turns', () => {
    const b = board({ goals: [goal('Раз'), goal('Два')] });
    expect(new Set([0, 1].map((n) => idleGoal(b, THU + n * D)?.title))).toEqual(new Set(['Раз', 'Два']));
  });
});

describe('firstAfterBreak', () => {
  it('is true once per break', () => {
    const b = board({ scenes: [scene('body', THU - 3 * D)] });
    expect(firstAfterBreak(b, [{ at: THU - 2.5 * D }], THU)).toBe(true);
    expect(firstAfterBreak(b, [{ at: THU - 0.2 * D }], THU)).toBe(false);
    expect(firstAfterBreak(board(), [], THU)).toBe(false);
  });
});

describe('answers', () => {
  it('ties a clip to the camera move she asked for, once and not a day later', () => {
    const calls = [{ key: 'pick', at: THU - 5 * H }, { key: 'body', at: THU - H }];
    expect(answers(calls, board(), THU)).toBe('body');
    expect(answers(calls, board({ scenes: [scene('body', THU - 1000)] }), THU)).toBeNull();
    expect(answers(calls, board(), THU + D)).toBeNull();
    expect(answers([{ key: 'step:1', at: THU - H }], board(), THU)).toBeNull();
  });
});
