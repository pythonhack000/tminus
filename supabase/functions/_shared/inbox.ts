import { answerJson } from './gemini.ts';
import { matchTitle, routeNote, stems, type IdeaWords, type Prior } from './route.ts';
import { LINES } from './voice.ts';
import { z } from 'zod';

/** Voice notes, photos and text sent to the bot become notes in the Ideas tab. Moved here from voice-inbox/bot.py. */

export const GENERAL = 'общее';
// Inline data in a Gemini request is capped near 20 MB; voice notes are far below this.
const MAX_MEDIA_BYTES = 15_000_000;
const MAX_BODY = 4000;
const PROJECT_MAX = 80;
// A voice note sent just before may still be with Gemini; this one waits for its folder, but not forever.
const PRIOR_TRIES = 12;
const PRIOR_WAIT_MS = 1500;
const PRIOR_HEARD_WITHIN_MS = 2 * 60_000;

type TgFile = { file_id: string; file_size?: number };
export type TgMessage = {
  message_id: number;
  chat: { id: number };
  /** Unix seconds when he sent it. */
  date?: number;
  reply_to_message?: { message_id: number };
  text?: string;
  caption?: string;
  voice?: TgFile & { duration: number; mime_type?: string };
  audio?: TgFile & { duration: number; mime_type?: string };
  photo?: (TgFile & { width: number; height: number })[];
  video?: TgFile;
  video_note?: TgFile;
};

export type Incoming = {
  kind: 'voice' | 'photo' | 'text';
  /** The Telegram message; null for a note made in the app. */
  messageId: number | null;
  /** A Telegram file id, or the Storage path of a sound recorded in the app. */
  fileId: string | null;
  mime: string | null;
  text: string;
  duration: number | null;
  size: number | null;
  at: Date;
  /** The message this one answers, when he replied to one. */
  replyTo: number | null;
};

export type NoteRow = {
  kind: Incoming['kind'];
  body: string;
  project: string;
  transcribed: boolean;
  tg_message_id: number | null;
  tg_file_id: string | null;
  audio_path: string | null;
  duration_s: number | null;
};

export type NotePatch = { body?: string; transcribed?: boolean; words: string[] };

export type NoteRoute = { project: string; idea_id: string; routed_by: 'word' | 'thread'; routed_word: string | null };

export type InboxDeps = {
  /** His ideas a note can go to, with the words each has learned. */
  ideas(): Promise<IdeaWords[]>;
  /** Inserts the note; null when this Telegram message was already filed. */
  save(row: NoteRow): Promise<{ id: string } | null>;
  /** Writes what was heard; false when the note is gone or already has a folder, so the bot leaves it alone. */
  update(id: string, patch: NotePatch): Promise<boolean>;
  /** Files the note unless he gave it a folder by hand meanwhile; false then. */
  route(id: string, route: NoteRoute): Promise<boolean>;
  /** The note saved just before this one, filed or not. */
  prior(noteId: string): Promise<(Prior & { transcribed: boolean }) | null>;
  /** The newest note that has an idea. */
  lastFiled(): Promise<Prior | null>;
  sleep(ms: number): Promise<void>;
  /** Puts the note sent as this message under the idea by hand; false when that message is not a note. */
  fileByMessage(messageId: number, idea: IdeaWords): Promise<boolean>;
  reply(text: string): Promise<void>;
  fileBytes(fileId: string): Promise<{ bytes: Uint8Array; size: number }>;
  gemini(body: unknown): Promise<unknown>;
};

/** What a message carries, or null when it is a command or empty. */
export function incomingFrom(msg: TgMessage): Incoming | null {
  const caption = (msg.caption ?? '').trim();
  const sent = { at: msg.date ? new Date(msg.date * 1000) : new Date(), replyTo: msg.reply_to_message?.message_id ?? null };
  const sound = msg.voice ?? msg.audio;
  if (sound) {
    return {
      kind: 'voice', messageId: msg.message_id, fileId: sound.file_id, mime: sound.mime_type ?? 'audio/ogg',
      text: caption, duration: sound.duration, size: sound.file_size ?? null, ...sent,
    };
  }
  if (msg.photo?.length) {
    const largest = msg.photo[msg.photo.length - 1];
    return {
      kind: 'photo', messageId: msg.message_id, fileId: largest.file_id, mime: 'image/jpeg',
      text: caption, duration: null, size: largest.file_size ?? null, ...sent,
    };
  }
  const text = (msg.text ?? '').trim();
  if (!text || text.startsWith('/')) return null;
  return { kind: 'text', messageId: msg.message_id, fileId: null, mime: null, text, duration: null, size: null, ...sent };
}

function placeholder(inc: Incoming): string {
  if (inc.kind === 'text') return inc.text;
  if (inc.kind === 'voice') return LINES.ideas.voicePending(inc.duration ?? 0);
  return inc.text || LINES.ideas.photoPending;
}

/** Step one, before the webhook answers: the note is stored as it came, so nothing is lost if the rest fails. */
export function fileNote(inc: Incoming, deps: InboxDeps): Promise<{ id: string } | null> {
  return deps.save({
    kind: inc.kind,
    body: placeholder(inc).slice(0, MAX_BODY),
    project: GENERAL,
    transcribed: inc.kind === 'text',
    tg_message_id: inc.messageId,
    tg_file_id: inc.messageId === null ? null : inc.fileId,
    audio_path: inc.messageId === null ? inc.fileId : null,
    duration_s: inc.duration,
  });
}

// What MediaRecorder writes, in the names Gemini takes: Safari records AAC in an mp4 box, which Gemini calls m4a.
const HEARD_MIME: Record<string, string> = {
  'audio/webm': 'audio/webm', 'audio/ogg': 'audio/ogg', 'audio/mp4': 'audio/m4a', 'audio/m4a': 'audio/m4a',
  'audio/aac': 'audio/aac', 'audio/mpeg': 'audio/mpeg',
};

/** The type to send a recording to Gemini as; null when it is not a sound Gemini hears. */
export const audioMime = (mime: string): string | null => HEARD_MIME[mime.split(';')[0].trim().toLowerCase()] ?? null;

/** Telegram file URLs carry the bot token, and fetch errors quote the URL. */
/** Strips the Telegram bot token and Google API keys from text bound for logs or a response. */
export const redactToken = (text: string) => text.replace(/bot\d+:[\w-]+/g, 'bot<token>').replace(/AIza[\w-]{35}/g, '<key>');

export function toBase64(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(binary);
}

// Idea names go in as spelling: a voice note that says "Лилит" must come back as the word the idea is caught by.
function prompt(inc: Incoming, titles: string[]): string {
  const task = {
    voice: 'Расшифруй голосовую заметку и запиши её суть одной-двумя фразами по-русски, без воды.',
    photo: 'Посмотри на фото и подпись. Запиши одной-двумя фразами по-русски, какая тут идея или дело.',
    text: 'Перескажи заметку одной фразой по-русски.',
  }[inc.kind];
  return `Это заметка основателя маленькой студии для себя. ${task} `
    + (titles.length ? `Если речь о его проектах, пиши их названия так: ${titles.join(', ')}. ` : '')
    + 'Ответ строго JSON: {"text": "..."}';
}

export function geminiRequest(inc: Incoming, titles: string[], media: Uint8Array | null): unknown {
  const parts: unknown[] = [{ text: prompt(inc, titles) }];
  if (media && inc.mime) parts.push({ inline_data: { mime_type: inc.mime, data: toBase64(media) } });
  if (inc.text) parts.push({ text: `${inc.kind === 'text' ? 'Заметка' : 'Подпись'}: ${inc.text}` });
  return { contents: [{ parts }], generationConfig: { responseMimeType: 'application/json' } };
}

const answer = z.object({ text: z.string() });

/** What Gemini heard, trimmed; null when the answer is unreadable or empty. */
export function parseUnderstanding(raw: unknown): string | null {
  const parsed = answer.safeParse(answerJson(raw));
  if (!parsed.success) return null;
  return parsed.data.text.trim().slice(0, MAX_BODY) || null;
}

/** Notes keep the idea's name for the inbox list, in a shorter column than idea titles. */
export const projectName = (title: string) => title.slice(0, PROJECT_MAX);

/** The note before this one, once Gemini is done with it: a wordless note follows where that one went. */
async function settledPrior(noteId: string, deps: InboxDeps): Promise<Prior | null> {
  for (let tries = 0; ; tries++) {
    const prior = await deps.prior(noteId);
    const hearing = prior !== null && prior.ideaId === null && !prior.transcribed
      && Date.now() - prior.at.getTime() < PRIOR_HEARD_WITHIN_MS;
    if (!hearing || tries >= PRIOR_TRIES) return prior;
    await deps.sleep(PRIOR_WAIT_MS);
  }
}

/** Voice and photos go to Gemini; text is already what he meant. Null when there is nothing readable. */
async function hear(inc: Incoming, ideas: IdeaWords[], deps: InboxDeps): Promise<string | null> {
  if (inc.kind === 'text') return inc.text;
  try {
    const media = inc.fileId ? (await deps.fileBytes(inc.fileId)).bytes : null;
    return parseUnderstanding(await deps.gemini(geminiRequest(inc, ideas.map((i) => i.title), media)));
  } catch (e) {
    console.error('inbox: understanding failed', redactToken(e instanceof Error ? e.message : String(e)));
    return null;
  }
}

/** The words a note is filed by: what he said in a voice note, the caption of a photo, the text itself. */
const wordsOf = (inc: Incoming, heard: string | null) => (inc.kind === 'voice' ? `${inc.text} ${heard ?? ''}` : inc.text);

export type Filed = { ideaId: string; title: string; by: 'word' | 'thread'; word: string | null };

/** Step two, in the background: transcribe or read the note, file it under its idea and say where it went. */
export async function understandNote(id: string, inc: Incoming, deps: InboxDeps): Promise<Filed | null> {
  if (inc.size !== null && inc.size > MAX_MEDIA_BYTES) {
    await deps.reply(LINES.bot.tooBig);
    return null;
  }
  const ideas = await deps.ideas();
  const heard = await hear(inc, ideas, deps);
  const said = wordsOf(inc, heard);
  const words = stems(said).map((s) => s.stem);
  // He moved or deleted it while Gemini listened: his choice stands, and he already got a reply.
  if (!(await deps.update(id, { ...(heard === null ? {} : { body: heard, transcribed: true }), words }))) return null;
  const route = routeNote(said, inc.at, ideas, await settledPrior(id, deps));
  const idea = ideas.find((i) => i.id === route?.ideaId);
  const filed = idea && route ? { title: idea.title, ...route } : null;
  if (filed && !(await deps.route(id, {
    project: projectName(filed.title), idea_id: filed.ideaId, routed_by: filed.by, routed_word: filed.word,
  }))) return null;
  await deps.reply(replyFor(heard, filed));
  return filed;
}

function replyFor(heard: string | null, filed: Filed | null): string {
  if (heard === null) return filed ? LINES.bot.notUnderstoodFiled(filed.title) : LINES.bot.notUnderstood;
  if (!filed) return LINES.bot.unfiled(heard);
  return filed.by === 'word' && filed.word ? LINES.bot.byWord(filed.title, filed.word, heard) : LINES.bot.byThread(filed.title, heard);
}

/** A short reply with an idea's name moves the message he answered; true when it did, and no new note is made. */
export async function moveByReply(inc: Incoming, deps: InboxDeps): Promise<boolean> {
  if (inc.kind !== 'text' || inc.replyTo === null) return false;
  const idea = matchTitle(inc.text, await deps.ideas());
  if (!idea || !(await deps.fileByMessage(inc.replyTo, idea))) return false;
  await deps.reply(LINES.bot.moved(idea.title));
  return true;
}

/** A reaction on a note sends it to the idea he was on last: the one of the newest filed note. */
export async function fileByReaction(messageId: number, deps: InboxDeps): Promise<void> {
  const last = await deps.lastFiled();
  const idea = last ? (await deps.ideas()).find((i) => i.id === last.ideaId) : undefined;
  if (!idea) {
    await deps.reply(LINES.bot.noActive);
    return;
  }
  if (await deps.fileByMessage(messageId, idea)) await deps.reply(LINES.bot.reacted(idea.title));
}
