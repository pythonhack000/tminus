import type { SupabaseClient } from '@supabase/supabase-js';
import type { Incoming } from './inbox.ts';
import { telegramFile } from './telegram.ts';
import { LINES } from './voice.ts';

/** The kinds of file a note can hold, by the ending of its name in Storage. */
const MIMES: Record<string, string> = {
  webm: 'audio/webm', ogg: 'audio/ogg', m4a: 'audio/m4a', aac: 'audio/aac', mp3: 'audio/mp3', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
};
const mimeOf = (path: string) => MIMES[path.slice(path.lastIndexOf('.') + 1)] ?? null;

/** A sound or a photo of his, wherever it lies: a path in Storage has a folder, a Telegram file id has none. */
export const noteFile = (db: SupabaseClient) => async (id: string): Promise<{ bytes: Uint8Array; size: number }> => {
  if (!id.includes('/')) return telegramFile(id);
  const { data, error } = await db.storage.from(mimeOf(id)?.startsWith('image/') ? 'photos' : 'voice').download(id);
  if (error || !data) throw new Error(`note file: ${error?.message ?? 'empty'}`);
  const bytes = new Uint8Array(await data.arrayBuffer());
  return { bytes, size: bytes.length };
};

export const WAITING = 'id, kind, body, tg_message_id, tg_file_id, audio_path, photo_path, duration_s, created_at, tries, forwarded';
export type WaitingRow = {
  id: string; kind: Incoming['kind']; body: string; tg_message_id: number | null; tg_file_id: string | null;
  audio_path: string | null; photo_path: string | null; duration_s: number | null; created_at: string; tries: number; forwarded: boolean;
};

/** A saved note as it came in, to be sorted later. */
export function incomingOf(n: WaitingRow): Incoming {
  const fileId = n.tg_file_id ?? n.audio_path ?? n.photo_path;
  const said = n.kind === 'text' || (n.kind === 'photo' && n.body !== LINES.ideas.photoPending) ? n.body : '';
  return {
    kind: n.kind, messageId: n.tg_message_id, fileId, mime: fileId ? mimeOf(fileId) ?? (n.kind === 'photo' ? 'image/jpeg' : 'audio/ogg') : null,
    text: said, duration: n.duration_s, size: null, at: new Date(n.created_at), replyTo: null, forwarded: n.forwarded,
  };
}
