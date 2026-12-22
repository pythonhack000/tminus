import {
  audioMime, fileByReaction, fileNote, GENERAL, incomingFrom, moveByReply, parseUnderstanding, redactToken, toBase64, understandNote,
  type InboxDeps, type Incoming,
} from './inbox';
import type { IdeaWords } from './route';
import { LINES } from './voice';

const voiceMsg = { message_id: 41, chat: { id: 1 }, voice: { file_id: 'v1', duration: 42, mime_type: 'audio/ogg', file_size: 9000 } };
const photoMsg = {
  message_id: 42, chat: { id: 1 }, caption: 'вывеска',
  photo: [{ file_id: 'small', width: 90, height: 90 }, { file_id: 'big', width: 1280, height: 960, file_size: 120000 }],
};
const textMsg = { message_id: 43, chat: { id: 1 }, date: 1_766_400_000, text: 'бот очереди для барберов' };
const BARBER: IdeaWords = { id: 'i1', title: 'Барберы', words: [] };
const LILITH: IdeaWords = { id: 'i2', title: 'Лилит', words: [] };
const SENT = new Date(1_766_400_000_000);

const geminiSays = (json: unknown) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] } }] });

function fakeDeps(over: Partial<InboxDeps> = {}) {
  const calls = {
    saved: [] as unknown[], updated: [] as Record<string, unknown>[], replies: [] as string[], geminiBodies: [] as unknown[],
    moved: [] as { messageId: number; idea: string }[], priorAsked: [] as string[], routed: [] as Record<string, unknown>[],
    slept: [] as number[],
  };
  const deps: InboxDeps = {
    ideas: async () => [BARBER, LILITH],
    save: async (row) => { calls.saved.push(row); return { id: 'n1' }; },
    update: async (id, patch) => { calls.updated.push({ id, ...patch }); return true; },
    route: async (id, route) => { calls.routed.push({ id, ...route }); return true; },
    prior: async (noteId) => { calls.priorAsked.push(noteId); return null; },
    lastFiled: async () => null,
    sleep: async (ms) => { calls.slept.push(ms); },
    fileByMessage: async (messageId, idea) => { calls.moved.push({ messageId, idea: idea.id }); return true; },
    reply: async (text) => { calls.replies.push(text); },
    fileBytes: async () => ({ bytes: new Uint8Array([1, 2, 3]), size: 3 }),
    gemini: async (body) => { calls.geminiBodies.push(body); return geminiSays({ text: 'Бот записи к барберу' }); },
    ...over,
  };
  return { deps, calls };
}

describe('incomingFrom', () => {
  it('reads a voice note with its length', () => {
    expect(incomingFrom(voiceMsg)).toMatchObject({ kind: 'voice', messageId: 41, fileId: 'v1', mime: 'audio/ogg', text: '', duration: 42, size: 9000, replyTo: null });
  });

  it('takes the largest photo and keeps the caption', () => {
    expect(incomingFrom(photoMsg)).toMatchObject({ kind: 'photo', fileId: 'big', mime: 'image/jpeg', text: 'вывеска', size: 120000 });
  });

  it('treats plain text as a note and commands as not a note', () => {
    expect(incomingFrom(textMsg)).toMatchObject({ kind: 'text', fileId: null, text: 'бот очереди для барберов' });
    expect(incomingFrom({ message_id: 1, chat: { id: 1 }, text: '/radar' })).toBeNull();
    expect(incomingFrom({ message_id: 1, chat: { id: 1 }, text: '   ' })).toBeNull();
    expect(incomingFrom({ message_id: 1, chat: { id: 1 } })).toBeNull();
  });
});

describe('parseUnderstanding', () => {
  it('trims what Gemini heard', () => {
    expect(parseUnderstanding(geminiSays({ text: '  идея  ' }))).toBe('идея');
  });

  it('returns null for garbage', () => {
    expect(parseUnderstanding({ candidates: [] })).toBeNull();
    expect(parseUnderstanding({ candidates: [{ content: { parts: [{ text: 'not json' }] } }] })).toBeNull();
    expect(parseUnderstanding(geminiSays({ text: '' }))).toBeNull();
  });
});

describe('fileNote', () => {
  it('saves a voice note at once, before any transcription, with its file id', async () => {
    const { deps, calls } = fakeDeps();
    const saved = await fileNote(incomingFrom(voiceMsg) as Incoming, deps);
    expect(saved).toEqual({ id: 'n1' });
    expect(calls.saved[0]).toMatchObject({ kind: 'voice', tg_message_id: 41, tg_file_id: 'v1', audio_path: null, duration_s: 42, transcribed: false, project: GENERAL });
    expect(calls.geminiBodies).toHaveLength(0);
  });

  it('keeps where a voice note recorded in the app lies in Storage, not as a Telegram file', async () => {
    const { deps, calls } = fakeDeps();
    const recorded: Incoming = {
      kind: 'voice', messageId: null, fileId: 'owner/rec.webm', mime: 'audio/webm', text: '', duration: 7, size: null, at: SENT, replyTo: null,
    };
    await fileNote(recorded, deps);
    expect(calls.saved[0]).toMatchObject({ tg_message_id: null, tg_file_id: null, audio_path: 'owner/rec.webm', duration_s: 7, transcribed: false });
  });

  it('saves text as he wrote it', async () => {
    const { deps, calls } = fakeDeps();
    await fileNote(incomingFrom(textMsg) as Incoming, deps);
    expect(calls.saved[0]).toMatchObject({ kind: 'text', body: 'бот очереди для барберов', transcribed: true });
  });
});

describe('understandNote', () => {
  it('transcribes a voice note, files it by the word it shares with an idea and says which word', async () => {
    const { deps, calls } = fakeDeps();
    await understandNote('n1', incomingFrom(voiceMsg) as Incoming, deps);
    const body = calls.geminiBodies[0] as { contents: { parts: { text?: string; inline_data?: { mime_type: string; data: string } }[] }[] };
    expect(body.contents[0].parts[0].text).toContain('Барберы, Лилит');
    expect(body.contents[0].parts[1].inline_data).toEqual({ mime_type: 'audio/ogg', data: toBase64(new Uint8Array([1, 2, 3])) });
    expect(calls.updated[0]).toEqual({ id: 'n1', body: 'Бот записи к барберу', transcribed: true, words: ['бот', 'запис', 'барбе'] });
    expect(calls.routed[0]).toEqual({ id: 'n1', project: 'Барберы', idea_id: 'i1', routed_by: 'word', routed_word: 'барберу' });
    expect(calls.replies[0]).toBe(LINES.bot.byWord('Барберы', 'барберу', 'Бот записи к барберу'));
  });

  it('keeps his own words for text, without asking Gemini', async () => {
    const { deps, calls } = fakeDeps();
    await understandNote('n1', incomingFrom(textMsg) as Incoming, deps);
    expect(calls.geminiBodies).toHaveLength(0);
    expect(calls.updated[0]).toMatchObject({ body: 'бот очереди для барберов' });
    expect(calls.routed[0]).toMatchObject({ idea_id: 'i1', routed_by: 'word' });
  });

  it('asks for the note saved just before this one', async () => {
    const { deps, calls } = fakeDeps();
    await understandNote('n1', incomingFrom({ ...textMsg, text: 'ну да' }) as Incoming, deps);
    expect(calls.priorAsked).toEqual(['n1']);
  });

  it('tells the caller where the note went', async () => {
    const { deps } = fakeDeps();
    expect(await understandNote('n1', incomingFrom(textMsg) as Incoming, deps))
      .toEqual({ ideaId: 'i1', title: 'Барберы', by: 'word', word: 'барберов' });
  });

  it('files a note typed in the app, which has no Telegram message', async () => {
    const { deps, calls } = fakeDeps();
    const typed: Incoming = { kind: 'text', messageId: null, fileId: null, mime: null, text: 'Лилит ругается', duration: null, size: null, at: SENT, replyTo: null };
    await fileNote(typed, deps);
    expect(calls.saved[0]).toMatchObject({ tg_message_id: null, transcribed: true, body: 'Лилит ругается' });
  });

  it('waits for a voice note still being heard, then follows it', async () => {
    const now = new Date();
    const answers = [{ ideaId: null, at: now, transcribed: false }, { ideaId: 'i1', at: now, transcribed: true }];
    const { deps, calls } = fakeDeps({ prior: async () => answers.shift() ?? null });
    await understandNote('n1', incomingFrom({ ...textMsg, date: Math.floor(now.getTime() / 1000), text: 'и ещё одно' }) as Incoming, deps);
    expect(calls.slept).toHaveLength(1);
    expect(calls.routed[0]).toMatchObject({ idea_id: 'i1', routed_by: 'thread' });
  });

  it('stops waiting for a note Gemini never finished, and files nothing after it', async () => {
    const now = new Date();
    const { deps, calls } = fakeDeps({ prior: async () => ({ ideaId: null, at: now, transcribed: false }) });
    await understandNote('n1', incomingFrom({ ...textMsg, date: Math.floor(now.getTime() / 1000), text: 'и ещё одно' }) as Incoming, deps);
    expect(calls.slept).toHaveLength(12);
    expect(calls.routed).toHaveLength(0);
  });

  it('leaves alone a note he moved by hand while Gemini listened', async () => {
    const { deps, calls } = fakeDeps({ update: async () => false });
    await understandNote('n1', incomingFrom(voiceMsg) as Incoming, deps);
    expect(calls.routed).toHaveLength(0);
    expect(calls.replies).toHaveLength(0);
  });

  it('says nothing when his hand got there between the words and the folder', async () => {
    const { deps, calls } = fakeDeps({ route: async () => false });
    await understandNote('n1', incomingFrom(voiceMsg) as Incoming, deps);
    expect(calls.replies).toHaveLength(0);
  });

  it('cuts a long idea name to fit the note', async () => {
    const long: IdeaWords = { id: 'i3', title: `Барберы ${'и ещё '.repeat(20)}`, words: [] };
    const { deps, calls } = fakeDeps({ ideas: async () => [long] });
    await understandNote('n1', incomingFrom(textMsg) as Incoming, deps);
    expect(calls.routed[0]).toMatchObject({ idea_id: 'i3', project: long.title.slice(0, 80) });
  });

  it('sends a voice note it could not read to the idea he was just on', async () => {
    const recent = new Date(SENT.getTime() - 60_000);
    const { deps, calls } = fakeDeps({
      gemini: async () => { throw new Error('503'); },
      prior: async () => ({ ideaId: 'i2', at: recent, transcribed: true }),
    });
    await understandNote('n1', incomingFrom({ ...voiceMsg, date: 1_766_400_000 }) as Incoming, deps);
    expect(calls.updated[0]).toEqual({ id: 'n1', words: [] });
    expect(calls.routed[0]).toEqual({ id: 'n1', project: 'Лилит', idea_id: 'i2', routed_by: 'thread', routed_word: null });
    expect(calls.replies[0]).toBe(LINES.bot.notUnderstoodFiled('Лилит'));
  });

  it('keeps the placeholder and says so when Gemini fails and there is no thread', async () => {
    const { deps, calls } = fakeDeps({ gemini: async () => { throw new Error('503'); } });
    await understandNote('n1', incomingFrom(voiceMsg) as Incoming, deps);
    expect(calls.updated[0]).not.toHaveProperty('body');
    expect(calls.routed).toHaveLength(0);
    expect(calls.replies[0]).toBe(LINES.bot.notUnderstood);
  });

  it('leaves a note about nothing he has without a folder and tells him how to move it', async () => {
    const { deps, calls } = fakeDeps();
    await understandNote('n1', incomingFrom({ ...textMsg, text: 'купить хлеба' }) as Incoming, deps);
    expect(calls.updated[0]).toMatchObject({ words: ['купит', 'хлеб'] });
    expect(calls.routed).toHaveLength(0);
    expect(calls.replies[0]).toBe(LINES.bot.unfiled('купить хлеба'));
  });

  it('does not send a huge file to Gemini', async () => {
    const big = { ...voiceMsg, voice: { ...voiceMsg.voice, file_size: 30_000_000 } };
    const { deps, calls } = fakeDeps();
    await understandNote('n1', incomingFrom(big) as Incoming, deps);
    expect(calls.geminiBodies).toHaveLength(0);
    expect(calls.replies[0]).toBe(LINES.bot.tooBig);
  });
});

describe('moveByReply', () => {
  const reply = (text: string, to: number | null = 41) => incomingFrom({ ...textMsg, text, reply_to_message: to ? { message_id: to } : undefined }) as Incoming;

  it('moves the note he answered with an idea name, and files no new note', async () => {
    const { deps, calls } = fakeDeps();
    expect(await moveByReply(reply('лилит'), deps)).toBe(true);
    expect(calls.moved).toEqual([{ messageId: 41, idea: 'i2' }]);
    expect(calls.replies[0]).toBe(LINES.bot.moved('Лилит'));
  });

  it('lets a reply that names no idea, or answers no note, be a note of its own', async () => {
    const { deps, calls } = fakeDeps({ fileByMessage: async () => false });
    expect(await moveByReply(reply('и ещё мысль про это'), deps)).toBe(false);
    expect(await moveByReply(reply('лилит'), deps)).toBe(false);
    expect(await moveByReply(reply('лилит', null), deps)).toBe(false);
    expect(calls.replies).toHaveLength(0);
  });
});

describe('fileByReaction', () => {
  it('sends the note to the idea of the newest filed note', async () => {
    const { deps, calls } = fakeDeps({ lastFiled: async () => ({ ideaId: 'i2', at: SENT }) });
    await fileByReaction(41, deps);
    expect(calls.moved).toEqual([{ messageId: 41, idea: 'i2' }]);
    expect(calls.replies[0]).toBe(LINES.bot.reacted('Лилит'));
  });

  it('stays quiet about a reaction on a message that is not a note', async () => {
    const { deps, calls } = fakeDeps({ lastFiled: async () => ({ ideaId: 'i2', at: SENT }), fileByMessage: async () => false });
    await fileByReaction(41, deps);
    expect(calls.replies).toHaveLength(0);
  });

  it('says there is nowhere to put it before any note has an idea', async () => {
    const { deps, calls } = fakeDeps();
    await fileByReaction(41, deps);
    expect(calls.moved).toHaveLength(0);
    expect(calls.replies[0]).toBe(LINES.bot.noActive);
  });
});

describe('audioMime', () => {
  it('passes what Gemini hears and names the iPhone recording as m4a', () => {
    expect(audioMime('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(audioMime('audio/mp4')).toBe('audio/m4a');
    expect(audioMime('audio/ogg')).toBe('audio/ogg');
  });

  it('refuses anything that is not sound', () => {
    expect(audioMime('video/mp4')).toBeNull();
    expect(audioMime('text/html')).toBeNull();
  });
});

describe('toBase64', () => {
  it('encodes bytes the way atob reads them back', () => {
    const bytes = new Uint8Array(70_000).map((_, i) => i % 256);
    const back = Uint8Array.from(atob(toBase64(bytes)), (c) => c.charCodeAt(0));
    expect(back).toEqual(bytes);
  });
});

describe('redactToken', () => {
  it('hides a Google API key', () => {
    expect(redactToken(`gemini 400: key ${'AIza' + 'x'.repeat(35)} is invalid`)).toBe('gemini 400: key <key> is invalid');
  });

  it('hides the bot token in a file URL', () => {
    expect(redactToken('error sending request for url (https://api.telegram.org/file/bot123:AAx-y_z/voice/f.oga)'))
      .toBe('error sending request for url (https://api.telegram.org/file/bot<token>/voice/f.oga)');
  });
});
