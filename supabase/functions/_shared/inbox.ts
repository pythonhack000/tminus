import { z } from 'zod';

/** Voice notes, photos and text sent to the bot become notes in the Ideas tab. Moved here from voice-inbox/bot.py. */

export const GENERAL = 'общее';
export const MODEL = 'gemini-3.8-flash';
// Inline data in a Gemini request is capped near 20 MB; voice notes are far below this.
const MAX_MEDIA_BYTES = 15_000_000;
const MAX_BODY = 4000;

type TgFile = { file_id: string; file_size?: number };
export type TgMessage = {
  message_id: number;
  chat: { id: number };
  text?: string;
  caption?: string;
  voice?: TgFile & { duration: number; mime_type?: string };
  audio?: TgFile & { duration: number; mime_type?: string };
  photo?: (TgFile & { width: number; height: number })[];
};

export type Incoming = {
  kind: 'voice' | 'photo' | 'text';
  messageId: number;
  fileId: string | null;
  mime: string | null;
  text: string;
  duration: number | null;
  size: number | null;
};

export type NoteRow = {
  kind: Incoming['kind'];
  body: string;
  project: string;
  transcribed: boolean;
  tg_message_id: number;
  tg_file_id: string | null;
  duration_s: number | null;
};

export type InboxDeps = {
  projects(): Promise<string[]>;
  /** Inserts the note; null when this Telegram message was already filed. */
  save(row: NoteRow): Promise<{ id: string } | null>;
  update(id: string, patch: { body: string; project: string; transcribed: boolean }): Promise<void>;
  reply(text: string): Promise<void>;
  fileBytes(fileId: string): Promise<{ bytes: Uint8Array; size: number }>;
  gemini(body: unknown): Promise<unknown>;
};

/** What a message carries, or null when it is a command or empty. */
export function incomingFrom(msg: TgMessage): Incoming | null {
  const caption = (msg.caption ?? '').trim();
  const sound = msg.voice ?? msg.audio;
  if (sound) {
    return {
      kind: 'voice', messageId: msg.message_id, fileId: sound.file_id, mime: sound.mime_type ?? 'audio/ogg',
      text: caption, duration: sound.duration, size: sound.file_size ?? null,
    };
  }
  if (msg.photo?.length) {
    const largest = msg.photo[msg.photo.length - 1];
    return {
      kind: 'photo', messageId: msg.message_id, fileId: largest.file_id, mime: 'image/jpeg',
      text: caption, duration: null, size: largest.file_size ?? null,
    };
  }
  const text = (msg.text ?? '').trim();
  if (!text || text.startsWith('/')) return null;
  return { kind: 'text', messageId: msg.message_id, fileId: null, mime: null, text, duration: null, size: null };
}

function placeholder(inc: Incoming): string {
  if (inc.kind === 'text') return inc.text;
  if (inc.kind === 'voice') return `Голосовое ${inc.duration ?? 0} с, ещё не расшифровано`;
  return inc.text || 'Фото без подписи, ещё не разобрано';
}

/** Step one, before the webhook answers: the note is stored as it came, so nothing is lost if the rest fails. */
export function fileNote(inc: Incoming, deps: InboxDeps): Promise<{ id: string } | null> {
  return deps.save({
    kind: inc.kind,
    body: placeholder(inc).slice(0, MAX_BODY),
    project: GENERAL,
    transcribed: inc.kind === 'text',
    tg_message_id: inc.messageId,
    tg_file_id: inc.fileId,
    duration_s: inc.duration,
  });
}

/** Telegram file URLs carry the bot token, and fetch errors quote the URL. */
export const redactToken = (text: string) => text.replace(/bot\d+:[\w-]+/g, 'bot<token>');

export function toBase64(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(binary);
}

function prompt(inc: Incoming, projects: string[]): string {
  const task = {
    voice: 'Расшифруй голосовую заметку и запиши её суть одной-двумя фразами по-русски, без воды.',
    photo: 'Посмотри на фото и подпись. Запиши одной-двумя фразами по-русски, какая тут идея или дело.',
    text: 'Перескажи заметку одной фразой по-русски.',
  }[inc.kind];
  return `Это заметка основателя маленькой студии для себя. Проекты: ${projects.join(', ') || 'нет'}. `
    + `${task} Определи проект: точное имя из списка или '${GENERAL}'. `
    + 'Ответ строго JSON: {"project": "...", "text": "..."}';
}

export function geminiRequest(inc: Incoming, projects: string[], media: Uint8Array | null): unknown {
  const parts: unknown[] = [{ text: prompt(inc, projects) }];
  if (media && inc.mime) parts.push({ inline_data: { mime_type: inc.mime, data: toBase64(media) } });
  if (inc.text) parts.push({ text: `${inc.kind === 'text' ? 'Заметка' : 'Подпись'}: ${inc.text}` });
  return { contents: [{ parts }], generationConfig: { responseMimeType: 'application/json' } };
}

const answer = z.object({ project: z.string(), text: z.string() });
const reply = z.object({ candidates: z.array(z.object({ content: z.object({ parts: z.array(z.object({ text: z.string() })).min(1) }) })).min(1) });

/** Gemini's answer as { project, text }; an unknown project becomes general, anything unreadable null. */
export function parseUnderstanding(raw: unknown, projects: string[]): { project: string; text: string } | null {
  const outer = reply.safeParse(raw);
  if (!outer.success) return null;
  let inner: unknown;
  try {
    inner = JSON.parse(outer.data.candidates[0].content.parts[0].text);
  } catch {
    return null;
  }
  const parsed = answer.safeParse(inner);
  if (!parsed.success) return null;
  const text = parsed.data.text.trim().slice(0, MAX_BODY);
  if (!text) return null;
  return { project: projects.includes(parsed.data.project) ? parsed.data.project : GENERAL, text };
}

/** Step two, in the background: transcribe or read the note, file it under a project and say where it went. */
export async function understandNote(id: string, inc: Incoming, deps: InboxDeps): Promise<void> {
  if (inc.size !== null && inc.size > MAX_MEDIA_BYTES) {
    await deps.reply('Файл большой для расшифровки, сохранила как есть. Он в «Идеях».');
    return;
  }
  let understood: { project: string; text: string } | null = null;
  try {
    const projects = await deps.projects();
    const media = inc.fileId ? (await deps.fileBytes(inc.fileId)).bytes : null;
    understood = parseUnderstanding(await deps.gemini(geminiRequest(inc, projects, media)), projects);
  } catch (e) {
    console.error('inbox: understanding failed', redactToken(e instanceof Error ? e.message : String(e)));
  }
  if (!understood) {
    await deps.reply(inc.kind === 'text'
      ? `Записала в ${GENERAL}: ${inc.text}`
      : 'Сохранила, но разобрать не вышло. Файл цел, заметка в «Идеях».');
    return;
  }
  const body = inc.kind === 'text' ? inc.text : understood.text;
  await deps.update(id, { body, project: understood.project, transcribed: true });
  await deps.reply(`Записала в ${understood.project}: ${body}`);
}
