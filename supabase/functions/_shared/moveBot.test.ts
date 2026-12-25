import { parseUpdate } from './bot';
import { episodeMessage, moveMessage, slotMessage } from './moveBot';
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

describe('slotMessage', () => {
  const at = (time: string) => Date.parse(`2026-12-28T${time}:00+05:00`);
  const item = (id: string, title: string, part: 'fajr' | 'sport' | 'eve' | 'bed', min: number) => ({ id, title, days: [0, 1, 2, 3, 4, 5, 6], on: null, time: null, part, min });
  const ID = '11111111-2222-4333-8444-555555555555';
  const board: Board = {
    tracks: [], scenes: [], skips: [], prayed: 0, marks: [], drills: [], goals: [], voice: 'loud', filmed: true, cash: [], goal: null,
    plan: { hack: 0, intern: 0, job: 0, grant: 0, body: 0, film: 7, biz: 0, money: 0 },
    items: [item('w', 'Умыться', 'fajr', 5), item(ID, 'Тренировка: футбол, дом или MMA', 'sport', 60), item('t', 'Трейдинг', 'eve', 40), item('b', 'Книга', 'bed', 20)],
  };
  it('lists the part with its minutes and a button for each thing', () => {
    const { text, keyboard, key } = slotMessage(board, 'maghrib', at('17:30'), APP);
    expect(text).toMatch(/^После шома, на 1 ч\. /);
    expect(text).toContain('• Тренировка: футбол, дом или MMA, 60 мин');
    expect(text).toContain('Висит с дня: Умыться.');
    expect(keyboard.slice(0, 2).map((row) => row.map((b) => press(b.callback_data ?? '')))).toMatchObject([[{ key: 'pray:maghrib' }, { key: 'set:maghrib' }], [{ op: 'did', key: `own:${ID}` }, { key: 'own:w' }]]);
    expect(new TextEncoder().encode(keyboard[1][0].callback_data).length).toBeLessThanOrEqual(64);
    expect(key).toBe('body');
  });
  it('names three things left behind and counts the rest, but leaves him alone before sleep', () => {
    const items = ['Раз', 'Два', 'Три', 'Четыре', 'Пять'].map((title) => item(title, title, 'fajr', 5));
    expect(slotMessage({ ...board, items }, 'maghrib', at('17:30'), APP).text).toContain('Висит с дня: Раз, Два, Три и ещё 2.');
    expect(slotMessage({ ...board, items }, 'bed', at('22:00'), APP).text).not.toContain('Висит');
  });
  it('remembers that a clip may answer it', () => {
    expect(slotMessage(board, 'isha', at('19:00'), APP).key).toBe('film');
  });
  it('is short and clean when only the prayer is left', () => {
    const { text, keyboard, key } = slotMessage({ ...board, items: [], marks: ['asr'] }, 'asr', at('16:00'), APP);
    expect(text).toBe('После асра: подход.');
    expect(keyboard[0]).toHaveLength(1);
    expect(key).toBe('pray:asr');
  });
  it('is clean around the dawn prayer, and names the next one before sleep', () => {
    const dawn = slotMessage(board, 'fajr', at('06:30'), APP).text;
    expect(dawn).toMatch(/^Бомдод до 0\d:\d\d\. Помолился, и обратно не ложись:\n• Умыться, 5 мин$/);
    expect(slotMessage(board, 'bed', at('21:30'), APP).text).toMatch(/Бомдод завтра в 06:\d\d\./);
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
  const board = (scenes: Board['scenes']): Board => ({ tracks: [], scenes, skips: [], prayed: 0, marks: [], drills: [], items: [], goals: [], plan: null, voice: 'loud', filmed: true, cash: [], goal: null });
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
