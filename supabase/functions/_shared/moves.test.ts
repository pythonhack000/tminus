import { answers, dueSlot, episode, episodeOf, firstAfterBreak, nextMove, posted, season, type Board } from './moves';
import { hoursOf } from './prayer';

const D = 864e5, H = 36e5;
const at = (day: string, time = '10:00') => Date.parse(`${day}T${time}:00+05:00`);
const THU = at('2026-12-24');
const scene = (kind: Board['scenes'][number]['kind'], when: number, title: string | null = null, cat: string | null = null) => ({ kind, at: when, title, cat });
const track = (id: string, kind: string, left: number | null, step: string | null = 'Demo video') =>
  ({ id, opp: `o-${id}`, kind, title: `T ${id}`, prize: false, deadline: left === null ? null : THU + left, step: step ? { id: `s-${id}`, title: step } : null });
const board = (over: Partial<Board> = {}): Board => ({ tracks: [], scenes: [scene('idea', THU - 5 * H)], skips: [], plan: null, voice: 'loud', filmed: true, cash: [], goal: null, ...over });

describe('nextMove', () => {
  it('puts a deadline inside two days above everything', () => {
    const b = board({ tracks: [track('a', 'hackathon', 30 * H), track('b', 'internship', 9 * D)] });
    expect(nextMove(b, THU)).toMatchObject({ key: 'step:s-a', why: 'deadline', of: 'T a', what: 'Demo video' });
  });
  it('offers to pick when nothing of a kind is taken and the week is short of it', () => {
    expect(nextMove(board(), THU)).toMatchObject({ kind: 'pick', cat: 'job' });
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
    expect(nextMove(board({ skips: ['pick:job'] }), THU)?.key).not.toBe('pick:job');
    expect(nextMove(board({ skips: ['pick:job', 'pick:intern', 'biz'] }), THU)?.kind).toBe('body');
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
    const b = board({ scenes: [scene('step', THU - 3 * H, 'T a: CV')], skips: ['pick:job', 'pick:intern'] });
    expect(nextMove(b, at('2026-12-24', '21:30'))).toMatchObject({ kind: 'film', what: 'T a: CV' });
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
      if (m.kind === 'pick') b.scenes.push(scene('sent', now, `sent ${now}`, { hack: 'hackathon', intern: 'internship', job: 'job', grant: 'other' }[m.cat ?? 'job']));
      else if (m.kind !== 'track') b.scenes.push(scene(m.kind, now, m.of && `${m.of}: ${m.what}`));
      if (m.kind === 'step') b.tracks = b.tracks.filter((t) => t.opp !== m.opp);
      if (m.kind === 'film') b.filmed = true;
    }
    for (const k of ['work', 'body', 'film', 'biz', 'money', 'pick']) expect([...kinds]).toContain(k);
  });
  it('still offers new jobs while an old application only waits', () => {
    expect(nextMove(board({ tracks: [track('a', 'job', null, 'Wait for the review')] }), THU)).toMatchObject({ kind: 'pick', cat: 'job' });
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
  const hours = hoursOf(THU);
  const none = new Set<string>();
  it('writes after midday, at dusk and at night, once each', () => {
    expect(dueSlot(board(), hours, none, hours.noon + 1)).toBe('noon');
    expect(dueSlot(board(), hours, new Set(['noon']), hours.noon + 1)).toBeNull();
    expect(dueSlot(board(), hours, none, hours.noon - 1)).toBeNull();
  });
  it('keeps to one message a day when whispering and to none when silent', () => {
    expect(dueSlot(board({ voice: 'quiet' }), hours, none, hours.dusk + 1)).toBeNull();
    expect(dueSlot(board({ voice: 'quiet' }), hours, none, hours.night + 1)).toBe('night');
    expect(dueSlot(board({ voice: 'mute' }), hours, none, hours.night + 1)).toBeNull();
  });
  it('leaves him alone while he is moving and after a good day', () => {
    expect(dueSlot(board({ scenes: [scene('step', hours.dusk - 1000, 'x')] }), hours, none, hours.dusk + 1)).toBeNull();
    const four = [8, 9, 10, 11].map((h) => scene('step', at('2026-12-24', `${String(h).padStart(2, '0')}:00`), `T ${h}`));
    expect(dueSlot(board({ scenes: four }), hours, none, hours.dusk + 1)).toBeNull();
  });
  it('moves with the sun but never past half past ten', () => {
    expect(hoursOf(at('2027-06-21')).dusk).toBeGreaterThan(at('2027-06-21', '20:30'));
    expect(hoursOf(at('2027-06-21')).night).toBe(at('2027-06-21', '22:30'));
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
    const calls = [{ key: 'pick:job', at: THU - 5 * H }, { key: 'body', at: THU - H }];
    expect(answers(calls, board(), THU)).toBe('body');
    expect(answers(calls, board({ scenes: [scene('body', THU - 1000)] }), THU)).toBeNull();
    expect(answers(calls, board(), THU + D)).toBeNull();
    expect(answers([{ key: 'step:1', at: THU - H }], board(), THU)).toBeNull();
  });
});
