import { parseUpdate } from './bot';
import { episodeMessage, moveMessage } from './moveBot';
import { season, type Board, type Move } from './moves';

const APP = 'https://app.test/';
const move = (over: Partial<Move> = {}): Move => ({ key: 'body', kind: 'body', why: 'next', what: null, of: null, opp: null, cat: null, left: null, ...over });
const SEASON = { n: 1, total: 10, by: '2027-03-01', tjs: 20000, got: 0, week: 0, rest: 20000, over: false };
const OWNER = 5;
const press = (data: string) => parseUpdate({ callback_query: { id: 'c', data, message: { chat: { id: OWNER }, message_id: 7 } } }, OWNER);

describe('moveMessage', () => {
  it('has buttons that fit Telegram and come back as the same move', () => {
    const key = 'step:11111111-2222-4333-8444-555555555555';
    const { text, keyboard } = moveMessage(move({ key, kind: 'step', what: 'Write the intro', of: 'Hack', left: 30 }), SEASON, 'Ход.', APP);
    expect(text).toContain('Write the intro');
    expect(text).toContain('30 ч');
    const [did, nah] = keyboard[0].map((b) => b.callback_data ?? '');
    expect(new TextEncoder().encode(did).length).toBeLessThanOrEqual(64);
    expect(press(did)).toEqual({ kind: 'move', op: 'did', key, callbackId: 'c', messageId: 7 });
    expect(press(nah)).toMatchObject({ op: 'nah', key });
    expect(press('mv:more:')).toMatchObject({ op: 'more', key: '' });
    expect(press('mv:drop:body')).toEqual({ kind: 'ignore' });
  });
  it('offers no «done» for what only the app can finish', () => {
    expect(moveMessage(move({ key: 'pick:job', kind: 'pick', cat: 'job' }), SEASON, '', APP).keyboard[0]).toHaveLength(1);
  });
  it('leaves no slot of a line unfilled', () => {
    const kinds = ['step', 'work', 'track', 'pick', 'body', 'film', 'biz', 'money', 'post', 'idea', 'own'] as const;
    for (const kind of kinds) for (const why of ['next', 'back'] as const) {
      const { text } = moveMessage(move({ kind, why, what: 'x', of: 'y' }), SEASON, '', APP);
      expect(text).not.toMatch(/[{}]|undefined|null/);
    }
  });
});

describe('clips', () => {
  const clip = (extra: object, chat = OWNER) => parseUpdate({ message: { message_id: 3, chat: { id: chat }, ...extra } }, OWNER);
  it('reads a round video and a plain one, from the owner only', () => {
    expect(clip({ video_note: { file_id: 'r' } })).toEqual({ kind: 'clip', messageId: 3, fileId: 'r', media: 'round', caption: '' });
    expect(clip({ video: { file_id: 'v' }, caption: ' зал ' })).toMatchObject({ media: 'video', caption: 'зал' });
    expect(clip({ video_note: { file_id: 'r' } }, 6)).toEqual({ kind: 'ignore' });
  });
});

describe('the Sunday episode', () => {
  const now = Date.parse('2026-12-27T20:30:00+05:00');
  const board = (scenes: Board['scenes']): Board => ({ tracks: [], scenes, skips: [], prayed: 0, items: [], goals: [], plan: null, voice: 'loud', filmed: true, cash: [], goal: null });
  it('leads with the biggest thing that happened', () => {
    const at = Date.parse('2026-12-23T18:00:00+05:00');
    const { text, keyboard } = episodeMessage(board([
      { kind: 'body', at, title: null, cat: null, item: null }, { kind: 'won', at: at + 1, title: 'SafeWay', cat: 'hackathon', item: null },
    ]), now);
    expect(text).toContain('Серия 1. 2 сцены');
    expect(text).toContain('Ср: тело; SafeWay');
    expect(text).toContain('Главное: SafeWay.');
    expect(text).toContain('До финала 9 серий');
    expect(press(keyboard[0][0].callback_data ?? '')).toMatchObject({ op: 'did', key: 'post' });
  });
  it('forgives an empty week', () => {
    expect(episodeMessage(board([]), now)).toMatchObject({ text: expect.stringContaining('Долгов нет'), keyboard: [] });
  });
  it('settles the promise in the last one, whichever way it went', () => {
    const last = Date.parse('2027-02-28T20:30:00+05:00');
    const said = (sum: number) => {
      const b = { ...board([{ kind: 'body', at: last - 1000, title: null, cat: null, item: null }]), cash: [{ sum, currency: 'TJS', day: '2027-02-20' }] };
      expect(season(b, last)).toMatchObject({ n: 10, total: 10 });
      return episodeMessage(b, last).text;
    };
    expect(said(500)).toContain('Не дотянул');
    expect(said(21000)).toContain('сдержал слово');
  });
});
