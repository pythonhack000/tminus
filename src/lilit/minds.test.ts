import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Pull } from '../life/wire';

const sent: Pull[] = [];
let phone = true;
const eyes: (() => void)[] = [];
const invoke = vi.hoisted(() => vi.fn());
vi.mock('../lib/supabase', () => ({ supabase: { functions: { invoke } } }));
vi.mock('../life/wire', async (original) => ({
  ...(await original<typeof import('../life/wire')>()),
  pull: (what: Pull) => { if (phone) sent.push(what); },
  reaches: () => phone,
  onSides: (seen: () => void) => { eyes.push(seen); return () => {}; },
}));

const { hear, pullSchema } = await import('../life/wire');
const { ask, isThinking, relay, sayInBot } = await import('./minds');
const talkOf = (about: string) => JSON.parse(localStorage.getItem('lilit.talks') ?? '{}')[about];
const answer = (id: string, who: string, text: string, over = true): Pull => pullSchema.parse({ kind: 'answer', id, who, text, over, lost: false });

beforeEach(() => { sent.length = 0; phone = true; });

describe('a question from a card', () => {
  it('goes to the Mac with the facts of the card and passes the wire', () => {
    ask('idea-1', 'Проект «Касса»', 'all', 'С чего начать?');
    expect(pullSchema.safeParse(sent[0]).success).toBe(true);
    expect(sent[0]).toMatchObject({ kind: 'ask', to: 'all', id: talkOf('idea-1').id });
    expect(sent[0]).toHaveProperty('text', expect.stringMatching(/Касса[\s\S]*С чего начать\?/));
  });

  it('is short enough for the wire however much the card holds', () => {
    ask('idea-2', 'ы'.repeat(9000), 'lilit', 'Ну?');
    expect(pullSchema.safeParse(sent[0]).success).toBe(true);
    expect(sent[0]).toHaveProperty('text', expect.stringContaining('Ну?'));
  });

  it('fills up as they answer and is over once she has spoken', () => {
    ask('idea-3', 'Проект', 'all', 'Ну?');
    const { id, at } = talkOf('idea-3');
    hear(answer(id, 'grok', '## План\n**Позвони** `Акмалу`'));
    expect(talkOf('idea-3').words.grok.text).toBe('План\nПозвони Акмалу');
    hear(answer(id, 'lilit', 'Слу', false));
    expect(isThinking(talkOf('idea-3'), at)).toBe(true);
    hear(answer(id, 'lilit', '[laugh] Слушай Grok.'));
    hear(answer(id, 'lilit', 'Второй раз'));
    expect(talkOf('idea-3').words.lilit.text).toBe('Слушай Grok.');
    expect(isThinking(talkOf('idea-3'), at)).toBe(false);
  });

  it('goes to Gemini on the server while the Mac sleeps', async () => {
    phone = false;
    invoke.mockResolvedValue({ data: { data: { text: '**Два** шага' } }, error: null });
    ask('idea-9', 'Проект «Касса»', 'all', 'Ну?');
    expect(isThinking(talkOf('idea-9'), Date.now())).toBe(true);
    await vi.waitFor(() => expect(talkOf('idea-9').words.gemini).toEqual({ text: 'Два шага', over: true, lost: false }));
    expect(invoke).toHaveBeenCalledWith('life-note', { body: { ask: expect.stringContaining('Касса') } });
    expect(isThinking(talkOf('idea-9'), Date.now())).toBe(false);
  });

  it('is given up in seconds when the Mac did not hear it, and in minutes when nobody answers', () => {
    ask('idea-4', 'Проект', 'lilit', 'Ну?');
    const { id, at } = talkOf('idea-4');
    expect(isThinking(talkOf('idea-4'), at + 5_000)).toBe(true);
    expect(isThinking(talkOf('idea-4'), at + 9_000)).toBe(false);
    hear(answer(id, 'lilit', '', false));
    expect(isThinking(talkOf('idea-4'), at + 9_000)).toBe(true);
    expect(isThinking(talkOf('idea-4'), at + 11 * 60_000)).toBe(false);
  });

  it('ignores an answer to a question this screen never asked', () => {
    const before = localStorage.getItem('lilit.talks');
    hear(answer('00000000-0000-4000-8000-000000000001', 'gemini', 'Привет'));
    expect(localStorage.getItem('lilit.talks')).toBe(before);
  });
});

describe('the Mac', () => {
  it('says whole answers again when the phone is back', () => {
    vi.stubGlobal('webkit', { messageHandlers: { ebatoria: { postMessage: () => {} } } });
    phone = false;
    const id = '00000000-0000-4000-8000-000000000002';
    relay(answer(id, 'lilit', 'Нач', false));
    relay(answer(id, 'lilit', 'Начни с кассы'));
    expect(sent).toEqual([]);
    phone = true;
    eyes.forEach((seen) => seen());
    expect(sent).toEqual([answer(id, 'lilit', 'Начни с кассы')]);
    vi.unstubAllGlobals();
  });
});

describe('a word from the bot', () => {
  const shell = window as unknown as { webkit?: object };
  const posted: object[] = [];
  beforeEach(() => {
    posted.length = 0;
    shell.webkit = { messageHandlers: { ebatoria: { postMessage: (what: object) => posted.push(what) } } };
  });
  afterEach(() => { delete shell.webkit; });

  it('reaches her on the Mac, and so do his yes and no', () => {
    hear({ kind: 'word', text: 'лили привет' });
    hear({ kind: 'verdict', wish: 'req-1', yes: true });
    expect(posted).toEqual([{ word: 'лили привет' }, { verdict: { wish: 'req-1', yes: true } }]);
  });

  it('is not heard by the phone', () => {
    delete shell.webkit;
    hear({ kind: 'word', text: 'лили привет' });
    expect(posted).toEqual([]);
  });

  it('is answered through the server, which has the bot', async () => {
    invoke.mockResolvedValue({ data: null, error: null });
    await sayInBot({ text: 'Открыла.', wish: 'req-1' });
    expect(invoke).toHaveBeenLastCalledWith('life-note', { body: { say: { text: 'Открыла.', wish: 'req-1' } } });
  });
});
