import { fileNote, GENERAL, incomingFrom, parseUnderstanding, redactToken, toBase64, understandNote, type InboxDeps, type Incoming } from './inbox';
import { LINES } from './voice';

const voiceMsg = { message_id: 41, chat: { id: 1 }, voice: { file_id: 'v1', duration: 42, mime_type: 'audio/ogg', file_size: 9000 } };
const photoMsg = {
  message_id: 42, chat: { id: 1 }, caption: 'вывеска',
  photo: [{ file_id: 'small', width: 90, height: 90 }, { file_id: 'big', width: 1280, height: 960, file_size: 120000 }],
};
const textMsg = { message_id: 43, chat: { id: 1 }, text: 'бот очереди для барберов' };

const geminiSays = (json: unknown) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] } }] });

function fakeDeps(over: Partial<InboxDeps> = {}) {
  const calls = { saved: [] as unknown[], updated: [] as unknown[], replies: [] as string[], geminiBodies: [] as unknown[] };
  const deps: InboxDeps = {
    projects: async () => ['Swarm', 'T-minus'],
    save: async (row) => { calls.saved.push(row); return { id: 'n1' }; },
    update: async (id, patch) => { calls.updated.push({ id, ...patch }); },
    reply: async (text) => { calls.replies.push(text); },
    fileBytes: async () => ({ bytes: new Uint8Array([1, 2, 3]), size: 3 }),
    gemini: async (body) => { calls.geminiBodies.push(body); return geminiSays({ project: 'Swarm', text: 'Бот записи к барберу' }); },
    ...over,
  };
  return { deps, calls };
}

describe('incomingFrom', () => {
  it('reads a voice note with its length', () => {
    expect(incomingFrom(voiceMsg)).toEqual({ kind: 'voice', messageId: 41, fileId: 'v1', mime: 'audio/ogg', text: '', duration: 42, size: 9000 });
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
  it('keeps a known project and trims the text', () => {
    expect(parseUnderstanding(geminiSays({ project: 'Swarm', text: '  идея  ' }), ['Swarm'])).toEqual({ project: 'Swarm', text: 'идея' });
  });

  it('files an unknown project under general', () => {
    expect(parseUnderstanding(geminiSays({ project: 'Марс', text: 'идея' }), ['Swarm'])).toEqual({ project: GENERAL, text: 'идея' });
  });

  it('returns null for garbage', () => {
    expect(parseUnderstanding({ candidates: [] }, ['Swarm'])).toBeNull();
    expect(parseUnderstanding({ candidates: [{ content: { parts: [{ text: 'not json' }] } }] }, ['Swarm'])).toBeNull();
    expect(parseUnderstanding(geminiSays({ project: 'Swarm', text: '' }), ['Swarm'])).toBeNull();
  });
});

describe('fileNote', () => {
  it('saves a voice note at once, before any transcription, with its file id', async () => {
    const { deps, calls } = fakeDeps();
    const saved = await fileNote(incomingFrom(voiceMsg) as Incoming, deps);
    expect(saved).toEqual({ id: 'n1' });
    expect(calls.saved[0]).toMatchObject({ kind: 'voice', tg_message_id: 41, tg_file_id: 'v1', duration_s: 42, transcribed: false, project: GENERAL });
    expect(calls.geminiBodies).toHaveLength(0);
  });

  it('saves text as he wrote it', async () => {
    const { deps, calls } = fakeDeps();
    await fileNote(incomingFrom(textMsg) as Incoming, deps);
    expect(calls.saved[0]).toMatchObject({ kind: 'text', body: 'бот очереди для барберов', transcribed: true });
  });
});

describe('understandNote', () => {
  it('transcribes a voice note, files it under the project and says where', async () => {
    const { deps, calls } = fakeDeps();
    await understandNote('n1', incomingFrom(voiceMsg) as Incoming, deps);
    const body = calls.geminiBodies[0] as { contents: { parts: { inline_data?: { mime_type: string; data: string } }[] }[] };
    expect(body.contents[0].parts[1].inline_data).toEqual({ mime_type: 'audio/ogg', data: toBase64(new Uint8Array([1, 2, 3])) });
    expect(calls.updated[0]).toEqual({ id: 'n1', body: 'Бот записи к барберу', project: 'Swarm', transcribed: true });
    expect(calls.replies[0]).toBe('Записала в «Swarm»: Бот записи к барберу');
  });

  it('keeps his own words for text and only picks the project', async () => {
    const { deps, calls } = fakeDeps();
    await understandNote('n1', incomingFrom(textMsg) as Incoming, deps);
    expect(calls.updated[0]).toMatchObject({ body: 'бот очереди для барберов', project: 'Swarm' });
  });

  it('keeps the note and says so when Gemini fails', async () => {
    const { deps, calls } = fakeDeps({ gemini: async () => { throw new Error('503'); } });
    await understandNote('n1', incomingFrom(voiceMsg) as Incoming, deps);
    expect(calls.updated).toHaveLength(0);
    expect(calls.replies[0]).toMatch(/сохранила.*не вышло/i);
  });

  it('files text under general when Gemini fails, without losing it', async () => {
    const { deps, calls } = fakeDeps({ gemini: async () => ({ candidates: [] }) });
    await understandNote('n1', incomingFrom(textMsg) as Incoming, deps);
    expect(calls.updated).toHaveLength(0);
    expect(calls.replies[0]).toBe(`Записала в «${GENERAL}»: бот очереди для барберов`);
  });

  it('does not send a huge file to Gemini', async () => {
    const big = { ...voiceMsg, voice: { ...voiceMsg.voice, file_size: 30_000_000 } };
    const { deps, calls } = fakeDeps();
    await understandNote('n1', incomingFrom(big) as Incoming, deps);
    expect(calls.geminiBodies).toHaveLength(0);
    expect(calls.replies[0]).toBe(LINES.bot.tooBig);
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
