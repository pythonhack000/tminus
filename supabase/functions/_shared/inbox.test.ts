import {
  audioMime, fileByReaction, fileNote, GENERAL, GIVES_UP, incomingFrom, moveByReply, sortAgain, toBase64, understandNote, undoKeys,
  type InboxDeps, type Incoming, type TgMessage,
} from './inbox';
import type { IdeaWords } from './route';
import type { Around, Deed, Made } from './tell';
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
const AROUND: Around = { ideas: [BARBER, LILITH], today: [{ key: 'body', title: 'Тренировка' }], tracks: [], goals: [], items: [], plan: null, rows: [], known: [] };

const geminiSays = (json: unknown) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] } }] });

function fakeDeps(over: Partial<InboxDeps> = {}) {
  const calls = {
    saved: [] as unknown[], updated: [] as Record<string, unknown>[], replies: [] as string[], geminiBodies: [] as unknown[],
    moved: [] as { messageId: number; idea: string }[], priorAsked: [] as string[], routed: [] as Record<string, unknown>[],
    slept: [] as number[], sorted: [] as Record<string, unknown>[], waited: [] as string[],
  };
  const deps: InboxDeps = {
    ideas: async () => [BARBER, LILITH],
    around: async () => AROUND,
    sort: async (id, by, deeds) => {
      calls.sorted.push({ id, by, deeds });
      return deeds.map((d, i): Made => ({ ...d, id: `d${i}`, ref: `r${i}`, undone: false }));
    },
    wait: async (id) => { calls.waited.push(id); },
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
    expect(incomingFrom(voiceMsg)).toMatchObject({ kind: 'voice', messageId: 41, fileId: 'v1', mime: 'audio/ogg', text: '', duration: 42, size: 9000, replyTo: null, forwarded: false });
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
      kind: 'voice', messageId: null, fileId: 'owner/rec.webm', mime: 'audio/webm', text: '', duration: 7, size: null, at: SENT, replyTo: null, forwarded: false,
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
    expect(body.contents[0].parts[0].text).toContain('p:i1 Барберы\np:i2 Лилит');
    expect(body.contents[0].parts[1].inline_data).toEqual({ mime_type: 'audio/ogg', data: toBase64(new Uint8Array([1, 2, 3])) });
    expect(calls.updated[0]).toEqual({ id: 'n1', body: 'Бот записи к барберу', transcribed: true, words: ['бот', 'запис', 'барбе'] });
    expect(calls.routed[0]).toEqual({ id: 'n1', project: 'Барберы', idea_id: 'i1', routed_by: 'word', routed_word: 'барберу' });
    expect(calls.replies[0]).toBe(LINES.bot.byWord('Барберы', 'барберу', 'Бот записи к барберу'));
  });

  it('keeps his own words for text, whatever Gemini makes of them', async () => {
    const { deps, calls } = fakeDeps();
    await understandNote('n1', incomingFrom(textMsg) as Incoming, deps);
    expect(calls.updated[0]).toMatchObject({ body: 'бот очереди для барберов' });
    expect(calls.routed[0]).toMatchObject({ idea_id: 'i1', routed_by: 'word' });
  });

  it('changes and drops things on his own word only, and not on what a photo or a forwarded message says', async () => {
    const asked = [{ do: 'drop', ref: 'i:bbbbbbbb' }, { do: 'change', ref: 'g:eeeeeeee', day: '2099-01-01' }, { do: 'plan', area: 'body', n: 0 }, { do: 'goal', title: 'Заработать', amount: 5 }, { do: 'done', ref: 'g:eeeeeeee' }, { do: 'done', ref: 'd:body' }, { do: 'task', title: 'Концерт' }];
    const around: Around = {
      ...AROUND, goals: [{ id: 'eeeeeeee-1', title: 'IELTS', by: null }], items: [{ id: 'bbbbbbbb-1', title: 'Врач', days: null, on: '2099-01-01', time: null, when: '2099-01-01' }],
    };
    const kindsOf = async (msg: TgMessage) => {
      const { deps, calls } = fakeDeps({ around: async () => around, gemini: async () => geminiSays({ text: 'слова', project: null, deeds: asked }) });
      const told = await understandNote('n1', incomingFrom(msg) as Incoming, deps);
      return { kinds: (calls.sorted[0] as { deeds: Deed[] }).deeds.map((d) => d.kind), answer: told?.answer };
    };
    expect(await kindsOf(textMsg)).toEqual({ kinds: ['goal', 'drop', 'change', 'plan', 'done', 'done', 'task'], answer: null });
    for (const msg of [photoMsg, { ...voiceMsg, forward_origin: { type: 'user', sender_user: { id: 7 } } }, { ...textMsg, forward_origin: { type: 'channel' } }, { ...voiceMsg, voice: undefined, audio: voiceMsg.voice }]) {
      const { kinds, answer } = await kindsOf(msg);
      expect(kinds).toEqual(['done', 'task']); // the workout, and not the goal
      expect(answer).toContain('слова-то чужие');
    }
    expect((await kindsOf({ ...textMsg, forward_origin: { type: 'user', sender_user: { id: 1 } } })).kinds).toContain('drop');
  });

  it('does what the note asks for and lets him take each thing back', async () => {
    const task = { do: 'task', title: 'Тренировка', day: '2099-01-01', time: '18:00' };
    const { deps, calls } = fakeDeps({ gemini: async () => geminiSays({ text: 'Тренировка в шесть, привёл друга', project: null, deeds: [task, { do: 'done', ref: 'd:body' }] }) });
    const keys: unknown[] = [];
    const told = await understandNote('n1', incomingFrom(voiceMsg) as Incoming, { ...deps, reply: async (text, keyboard) => { calls.replies.push(text); keys.push(keyboard); } });
    expect(calls.sorted[0]).toMatchObject({ id: 'n1', by: 'gemini', deeds: [{ kind: 'task', title: 'Тренировка' }, { kind: 'done', facts: { habit: 'body' } }] });
    expect(told).toMatchObject({ filed: null, waiting: false });
    expect(calls.priorAsked).toHaveLength(0);
    expect(keys[0]).toEqual([[{ text: 'Убрать: Тренировка', callback_data: 'un:d0' }], [{ text: 'Убрать: Тренировка', callback_data: 'un:d1' }]]);
  });

  describe('what he asks of his computer', () => {
    const mac = (there: boolean, said: unknown) => {
      const heard: string[] = [];
      return { heard, ...fakeDeps({ gemini: async () => geminiSays(said), mac: async (words) => { heard.push(words); return there; } }) };
    };
    const open = { text: 'Открыть YouTube на компьютере', project: null, deeds: [], answer: null, mac: 'Открой ютуб на компе' };

    it('goes to the Mac from a voice note, which answers by itself, and to no project', async () => {
      const { deps, calls, heard } = mac(true, open);
      await understandNote('n1', incomingFrom(voiceMsg) as Incoming, deps);
      expect(heard).toEqual(['Открой ютуб на компе']);
      expect(calls.updated[0]).toMatchObject({ body: 'Открыть YouTube на компьютере', transcribed: true });
      expect([calls.replies, calls.routed, calls.priorAsked]).toEqual([[], [], []]);
    });
    it('is told off when the Mac sleeps', async () => {
      const { deps, calls } = mac(false, open);
      await understandNote('n1', incomingFrom({ ...textMsg, text: 'открой ютуб на компе' }) as Incoming, deps);
      expect(calls.replies).toEqual([expect.stringContaining('Мак спит')]);
    });
    it('leaves the rest of the note to the bot', async () => {
      const { deps, calls, heard } = mac(true, { ...open, deeds: [{ do: 'task', title: 'Врач', day: '2099-01-01' }] });
      await understandNote('n1', incomingFrom(voiceMsg) as Incoming, deps);
      expect(heard).toHaveLength(1);
      expect(calls.sorted[0]).toMatchObject({ deeds: [{ title: 'Врач' }] });
      expect(calls.replies).toHaveLength(1);
    });
    it('takes a spoken answer to her words there whole, with nothing made of it here', async () => {
      const { deps, calls, heard } = mac(true, { text: 'Да, и напомни завтра', project: null, deeds: [{ do: 'task', title: 'Напомнить', day: '2099-01-01' }] });
      await understandNote('n1', incomingFrom({ ...voiceMsg, reply_to_message: { message_id: 7, text: 'С мака: Напомнить?' } }) as Incoming, deps);
      expect(heard).toEqual(['Да, и напомни завтра']);
      expect(calls.sorted[0]).toMatchObject({ deeds: [] });
    });
    it('is never taken from the words of others', async () => {
      for (const msg of [photoMsg, { ...voiceMsg, forward_origin: { type: 'channel' } }, { ...voiceMsg, voice: undefined, audio: voiceMsg.voice }]) {
        const { deps, heard } = mac(true, open);
        await understandNote('n1', incomingFrom(msg) as Incoming, deps);
        expect(heard).toEqual([]);
      }
    });
    it('opens nothing when the note is sorted later', async () => {
      const { deps, heard } = mac(true, open);
      await sortAgain([{ id: 'n1', inc: incomingFrom(voiceMsg) as Incoming, tries: 0 }], deps);
      expect(heard).toEqual([]);
    });
  });

  it('puts the buttons of a long note in twos', () => {
    const many = Array.from({ length: 7 }, (_, i): Made => ({ id: `d${i}`, ref: `r${i}`, undone: i === 6, kind: 'task', title: i ? 'Хлеб' : 'Написать всем клиентам до обеда', facts: {} }));
    expect(undoKeys(many).map((row) => row.length)).toEqual([2, 2, 2]);
    expect(undoKeys(many)[0]).toEqual([{ text: '× Написать всем кли…', callback_data: 'un:d0' }, { text: '× Хлеб', callback_data: 'un:d1' }]);
  });

  it('files the note in the project Gemini names', async () => {
    const { deps, calls } = fakeDeps({ gemini: async () => geminiSays({ text: 'Надо сменить ей голос', project: 'p:i2', deeds: [] }) });
    await understandNote('n1', incomingFrom(voiceMsg) as Incoming, deps);
    expect(calls.routed[0]).toMatchObject({ idea_id: 'i2', routed_by: 'sense' });
    expect(calls.replies[0]).toBe(LINES.bot.bySense('Лилит', 'Надо сменить ей голос'));
  });

  it('says nothing twice when the note was sorted meanwhile', async () => {
    const { deps, calls } = fakeDeps({ sort: async () => null });
    expect(await understandNote('n1', incomingFrom(voiceMsg) as Incoming, deps)).toBeNull();
    expect(calls.replies).toHaveLength(0);
  });

  it('asks for the note saved just before this one', async () => {
    const { deps, calls } = fakeDeps();
    await understandNote('n1', incomingFrom({ ...textMsg, text: 'ну да' }) as Incoming, deps);
    expect(calls.priorAsked).toEqual(['n1']);
  });

  it('tells the caller where the note went', async () => {
    const { deps } = fakeDeps();
    expect(await understandNote('n1', incomingFrom(textMsg) as Incoming, deps))
      .toMatchObject({ filed: { ideaId: 'i1', title: 'Барберы', by: 'word', word: 'барберов' }, waiting: false });
  });

  it('files a note typed in the app, which has no Telegram message', async () => {
    const { deps, calls } = fakeDeps();
    const typed: Incoming = { kind: 'text', messageId: null, fileId: null, mime: null, text: 'Лилит ругается', duration: null, size: null, at: SENT, replyTo: null, forwarded: false };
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

  it('leaves the note in line when Gemini is down, and says so', async () => {
    const { deps, calls } = fakeDeps({ gemini: async () => { throw new Error('503'); } });
    expect(await understandNote('n1', incomingFrom(voiceMsg) as Incoming, deps)).toMatchObject({ waiting: true, deeds: [] });
    expect(calls.waited).toEqual(['n1']);
    expect(calls.updated).toHaveLength(0);
    expect(calls.sorted).toHaveLength(0);
    expect(LINES.tell.waiting).toContain('с мака');
  });

  it('leaves the note in line when the answer cannot be read, so nothing he asked for is lost', async () => {
    const { deps, calls } = fakeDeps({ gemini: async () => ({ promptFeedback: { blockReason: 'OTHER' } }) });
    expect(await understandNote('n1', incomingFrom(textMsg) as Incoming, deps)).toMatchObject({ waiting: true });
    expect(calls.waited).toEqual(['n1']);
    expect(calls.sorted).toEqual([]);
  });

  it('rings at once about an hour that passed while the note waited', async () => {
    const said = new Date(Date.now() - 60 * 60_000), hour = new Date(Date.now() - 30 * 60_000);
    const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Dushanbe', dateStyle: 'short', timeStyle: 'short' }).format(hour).split(' ');
    const { deps, calls } = fakeDeps({ gemini: async () => geminiSays({ text: 'позвонить', deeds: [{ do: 'task', title: 'Позвонить', day: fmt[0], time: fmt[1] }] }) });
    await understandNote('n1', { ...(incomingFrom(textMsg) as Incoming), at: said }, deps);
    expect(calls.sorted[0].deeds).toMatchObject([{ kind: 'task', facts: { time: fmt[1], late: true } }]);
  });

  it('keeps the sound of a voice note with no words in it', async () => {
    const { deps, calls } = fakeDeps({ gemini: async () => geminiSays({ text: '', deeds: [] }) });
    await understandNote('n1', incomingFrom(voiceMsg) as Incoming, deps);
    expect(calls.updated[0]).toMatchObject({ body: LINES.ideas.voiceEmpty(42) });
    expect(calls.updated[0]).not.toHaveProperty('transcribed');
    expect(calls.sorted).toHaveLength(1);
    expect(calls.replies).toHaveLength(1);
  });

  it('takes a voice note for heard when the model made things of it and left the words out', async () => {
    const { deps, calls } = fakeDeps({ gemini: async () => geminiSays({ text: '', deeds: [{ do: 'task', title: 'Врач', day: '2099-01-01' }] }) });
    await understandNote('n1', incomingFrom(voiceMsg) as Incoming, deps);
    expect(calls.updated[0]).toMatchObject({ body: 'Врач', transcribed: true });
    expect(calls.sorted).toHaveLength(1);
  });

  it('lets the other model listen when the first hears no words', async () => {
    const asked: boolean[] = [];
    const { deps, calls } = fakeDeps({ gemini: async (_, other = false) => { asked.push(other); return geminiSays({ text: other ? 'купить хлеба' : '', deeds: [] }); } });
    await understandNote('n1', incomingFrom(voiceMsg) as Incoming, deps);
    expect(asked).toEqual([false, true]);
    expect(calls.updated[0]).toMatchObject({ body: 'купить хлеба', transcribed: true });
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

describe('sortAgain', () => {
  const stuck = (id: string, tries = 1) => ({ id, tries, inc: { ...(incomingFrom(textMsg) as Incoming), text: id } });
  const cannot = (word: string): Partial<InboxDeps> => ({
    gemini: async (body) => { if (JSON.stringify(body).includes(`Заметка: ${word}`)) throw new Error('gemini 400: bad sound'); return geminiSays({ text: 'ок' }); },
  });

  it('goes past a note nobody can hear to the ones behind it', async () => {
    const { deps, calls } = fakeDeps(cannot('broken'));
    expect(await sortAgain([stuck('broken'), stuck('fine')], deps)).toEqual({ sorted: 1, waiting: 1, gaveUp: 0 });
    expect(calls.waited).toEqual(['broken']);
    expect(calls.sorted.map((s) => s.id)).toEqual(['fine']);
  });

  it('counts a try when the database refuses what the note asks for', async () => {
    const { deps, calls } = fakeDeps({ sort: async () => { throw new Error('violates check constraint'); } });
    expect(await sortAgain([stuck('odd')], deps)).toEqual({ sorted: 0, waiting: 1, gaveUp: 0 });
    expect(calls.waited).toEqual(['odd']);
  });

  it('knows when it was the last try of the hour', async () => {
    const { deps } = fakeDeps(cannot('broken'));
    expect((await sortAgain([stuck('broken', GIVES_UP - 1)], deps)).gaveUp).toBe(1);
    expect((await sortAgain([stuck('broken', GIVES_UP)], deps)).gaveUp).toBe(0);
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

describe('a question', () => {
  it('is answered in place of being filed as a thought', async () => {
    const { deps, calls } = fakeDeps({ gemini: async () => geminiSays({ text: 'Сколько заявок', deeds: [], answer: 'Две. Мало.' }) });
    const told = await understandNote('n1', incomingFrom(textMsg)!, deps);
    expect(told?.answer).toBe('Две. Мало.');
    expect(calls.replies).toEqual(['Две. Мало.']);
    expect(calls.updated[0]).toMatchObject({ answer: 'Две. Мало.' });
  });
});
