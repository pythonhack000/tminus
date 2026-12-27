import { answerJson } from './gemini.ts';
import { redactToken } from './http.ts';
import type { Keyboard } from './bot.ts';
import { isForMac } from './mac.ts';
import { dayAt } from './moves.ts';
import { matchTitle, routeNote, stems, type IdeaWords, type Prior } from './route.ts';
import { parseTold, tellPrompt, type Around, type Deed, type DeedKind, type Made, type Said } from './tell.ts';
import { LINES } from './voice.ts';

/** Voice notes, photos and text become notes, and what they ask for is done: a thing on the list, money, a step, an idea. */

export const GENERAL = 'общее';
// Inline data in a Gemini request is capped near 20 MB; voice notes are far below this.
const MAX_MEDIA_BYTES = 15_000_000;
const MAX_BODY = 4000;
const PROJECT_MAX = 80;
// A voice note sent just before may still be with Gemini; this one waits for its folder, but not forever.
const PRIOR_TRIES = 12;
const PRIOR_WAIT_MS = 1500;
const PRIOR_HEARD_WITHIN_MS = 2 * 60_000;
/** After so many tries the server leaves a note to the evening and to his Mac. notes_to_sort() has the same number. */
export const GIVES_UP = 6;

type TgFile = { file_id: string; file_size?: number };
export type TgMessage = {
  message_id: number;
  chat: { id: number };
  /** Unix seconds when he sent it. */
  date?: number;
  reply_to_message?: { message_id: number; text?: string };
  forward_origin?: { type: string; sender_user?: { id: number } };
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
  /** A Telegram file id, or the Storage path of a sound or a photo from the app. */
  fileId: string | null;
  mime: string | null;
  text: string;
  duration: number | null;
  size: number | null;
  at: Date;
  /** The message this one answers, when he replied to one. */
  replyTo: number | null;
  /** Somebody else's words, passed on. */
  forwarded: boolean;
  /** What stood in the message this one answers. */
  answers?: string;
};

export type NoteRow = {
  /** Named by the phone, for a note made there. */
  id?: string;
  kind: Incoming['kind'];
  body: string;
  project: string;
  transcribed: boolean;
  tg_message_id: number | null;
  tg_file_id: string | null;
  audio_path: string | null;
  photo_path: string | null;
  duration_s: number | null;
  forwarded: boolean;
  created_at: string;
};

export type NotePatch = { body?: string; transcribed?: boolean; words: string[] };

export type NoteRoute = { project: string; idea_id: string; routed_by: 'word' | 'thread' | 'sense'; routed_word: string | null };

/** Who sorted a note. */
export type Sorter = 'gemini' | 'claude';

export type InboxDeps = {
  /** His ideas a note can go to, with the words each has learned. */
  ideas(): Promise<IdeaWords[]>;
  /** What a note can be about: his projects, today's list and the open steps of his applications. */
  around(): Promise<Around>;
  /** Does what the note asks for, once; null when it was sorted before or is gone. */
  sort(id: string, by: Sorter, deeds: Deed[]): Promise<Made[] | null>;
  /** Nobody could sort it now; it stays in line. */
  wait(id: string): Promise<void>;
  /** Inserts the note; null when it was already saved. */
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
  reply(text: string, keyboard?: Keyboard): Promise<void>;
  fileBytes(fileId: string): Promise<{ bytes: Uint8Array; size: number }>;
  gemini(body: unknown, other?: boolean): Promise<unknown>;
  /** Hands what he asks of his computer to her on the Mac, who answers by herself; false when it is not there. */
  mac?(words: string): Promise<boolean>;
};

/** What a message carries, or null when it is a command or empty. */
export function incomingFrom(msg: TgMessage): Incoming | null {
  const caption = (msg.caption ?? '').trim();
  const origin = msg.forward_origin; // his own message passed on, from Saved or another chat, is still his
  const sent = { at: msg.date ? new Date(msg.date * 1000) : new Date(), replyTo: msg.reply_to_message?.message_id ?? null, answers: msg.reply_to_message?.text, forwarded: Boolean(origin) && origin?.sender_user?.id !== msg.chat.id };
  const sound = msg.voice ?? msg.audio;
  if (sound) {
    return {
      kind: 'voice', messageId: msg.message_id, fileId: sound.file_id, mime: sound.mime_type ?? 'audio/ogg',
      text: caption, duration: sound.duration, size: sound.file_size ?? null, ...sent,
      // A sound file, unlike a voice message, may be anybody's.
      ...(msg.voice ? {} : { forwarded: true }),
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

/** A note made outside Telegram, before it has words, a voice or a photo. */
export const ownNote = (at: Date): Omit<Incoming, 'kind'> => ({ messageId: null, fileId: null, mime: null, text: '', duration: null, size: null, at, replyTo: null, forwarded: false });

/** Step one, before the webhook answers: the note is stored as it came, so nothing is lost if the rest fails. */
export function fileNote(inc: Incoming, deps: InboxDeps, id?: string): Promise<{ id: string } | null> {
  return deps.save({
    ...(id ? { id } : {}),
    kind: inc.kind,
    body: placeholder(inc).slice(0, MAX_BODY),
    project: GENERAL,
    transcribed: inc.kind === 'text',
    tg_message_id: inc.messageId,
    tg_file_id: inc.messageId === null ? null : inc.fileId,
    audio_path: inc.messageId === null && inc.kind === 'voice' ? inc.fileId : null,
    photo_path: inc.messageId === null && inc.kind === 'photo' ? inc.fileId : null,
    duration_s: inc.duration,
    forwarded: inc.forwarded,
    // Forwarded messages share one second of Telegram's clock, so theirs is the moment they came in.
    created_at: (inc.messageId === null ? inc.at : new Date()).toISOString(),
  });
}

// What MediaRecorder writes, in the names Gemini takes: Safari records AAC in an mp4 box, which Gemini calls m4a.
const HEARD_MIME: Record<string, string> = {
  'audio/webm': 'audio/webm', 'audio/ogg': 'audio/ogg', 'audio/mp4': 'audio/m4a', 'audio/m4a': 'audio/m4a',
  'audio/aac': 'audio/aac', 'audio/mpeg': 'audio/mpeg',
};

/** The type to send a recording to Gemini as; null when it is not a sound Gemini hears. */
export const audioMime = (mime: string): string | null => HEARD_MIME[mime.split(';')[0].trim().toLowerCase()] ?? null;

export function toBase64(bytes: Uint8Array): string {
  const CHUNK = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(binary);
}

export function tellRequest(inc: Incoming, around: Around, media: Uint8Array | null): unknown {
  const parts: unknown[] = [{ text: tellPrompt(inc.kind, inc.at, around) }];
  if (media && inc.mime) parts.push({ inline_data: { mime_type: inc.mime, data: toBase64(media) } });
  if (inc.text) parts.push({ text: `${inc.kind === 'text' ? 'Заметка' : 'Подпись'}: ${inc.text}` });
  return { contents: [{ parts }], generationConfig: { responseMimeType: 'application/json' } };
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

/** What Gemini made of it; null when there is nothing in it, and 'down' when Gemini could not be asked. */
export async function hear(inc: Incoming, around: Around, deps: InboxDeps): Promise<Said | null | 'down'> {
  try {
    const media = inc.fileId ? (await deps.fileBytes(inc.fileId)).bytes : null;
    const listen = async (other: boolean) => {
      const answer = answerJson(await deps.gemini(tellRequest(inc, around, media), other));
      // A blocked or broken answer says nothing about the note: taken for silence, it would lose what he asked for.
      if (answer === null) throw new Error('gemini answered with no JSON');
      return parseTold(answer, around, Date.now(), inc.at.getTime());
    };
    // A quiet voice is not an empty one until both models hear nothing in it.
    return await listen(false) ?? (inc.kind === 'voice' ? await listen(true) : null);
  } catch (e) {
    console.error('inbox: understanding failed', redactToken(e instanceof Error ? e.message : String(e)));
    return 'down';
  }
}

export type Filed = { ideaId: string; title: string; by: 'word' | 'thread' | 'sense'; word: string | null };
export type Told = { text: string | null; filed: Filed | null; deeds: Made[]; waiting: boolean; answer: string | null };

/**
 * The folder of a note. The model's own answer first, then a word it shares with an idea, then the note before it.
 * A note that only asked for something to be done is not dragged into the project he spoke of a minute ago.
 */
async function folderOf(id: string, inc: Incoming, said: Said | null, words: string, ideas: IdeaWords[], deps: InboxDeps): Promise<Filed | null> {
  const meant = ideas.find((i) => i.id === said?.ideaId);
  if (meant) return { ideaId: meant.id, title: meant.title, by: 'sense', word: null };
  if (said?.deeds.length || said?.mac) return null;
  const route = routeNote(words, inc.at, ideas, await settledPrior(id, deps));
  const idea = ideas.find((i) => i.id === route?.ideaId);
  return idea && route ? { title: idea.title, ...route } : null;
}

const ADDS: DeedKind[] = ['task', 'step', 'income', 'invest', 'idea', 'post'];
/** True for what leaves everything he had as it was. A workout or a filming closed for today is a new row too. */
const onlyAdds = ({ kind, facts }: Deed): boolean => ADDS.includes(kind) || (kind === 'goal' && !facts.amount) || (kind === 'done' && facts.habit !== undefined);
/** What stands on a photo or in a forwarded message was written by somebody else, so it can only add. */
function ofHisOwn(inc: Incoming, said: Said): Said {
  if (inc.kind !== 'photo' && !inc.forwarded) return said;
  const deeds = said.deeds.filter(onlyAdds);
  return deeds.length === said.deeds.length ? said : { ...said, deeds, answer: said.answer ?? LINES.tell.notHis };
}

/** What a voice note said. A model may leave the words out and still make things of it: such a note is heard, or listening again would make them twice. */
const heardIn = (said: Said): string | null => said.text ?? (said.deeds.map((d) => d.title).join(', ') || said.mac || said.answer);

/** Step three, whoever has understood it: writes the words down, does what they ask for, files the note and says so. */
export async function settleNote(id: string, inc: Incoming, understood: Said | null, by: Sorter, deps: InboxDeps): Promise<Told | null> {
  const said = understood && ofHisOwn(inc, understood);
  const ideas = await deps.ideas();
  const heard = inc.kind === 'text' ? inc.text : inc.kind === 'voice' && said ? heardIn(said) : said?.text ?? null;
  const about = inc.kind === 'photo' ? inc.text : `${inc.kind === 'voice' ? inc.text : ''} ${heard ?? ''}`;
  // He moved it while Gemini listened: his folder stands.
  const free = await deps.update(id, {
    ...(heard !== null ? { body: heard.slice(0, MAX_BODY), transcribed: true } : inc.kind === 'voice' ? { body: LINES.ideas.voiceEmpty(inc.duration ?? 0) } : {}), words: stems(about).map((s) => s.stem),
    ...(said?.answer ? { answer: said.answer } : {}),
  });
  const deeds = await deps.sort(id, by, said?.deeds ?? []);
  if (deeds === null) return null;
  const missed = (said?.deeds ?? []).filter((d) => !deeds.some((m) => m.kind === d.kind && m.title === d.title)).map((d) => d.title);
  const born = deeds.some((d) => d.kind === 'idea');
  const filed = free && !born ? await folderOf(id, inc, said, about, ideas, deps) : null;
  if (filed && !(await deps.route(id, {
    project: projectName(filed.title), idea_id: filed.ideaId, routed_by: filed.by, routed_word: filed.word,
  })) && !deeds.length) return null;
  const answer = [said?.answer, missed.length ? LINES.tell.missed(missed) : null].filter(Boolean).join('\n') || null;
  if (free || deeds.length || answer) await deps.reply(replyFor(heard, filed, deeds, answer), undoKeys(deeds));
  return { text: heard, filed, deeds, waiting: false, answer };
}

/** What of a note is for the Mac: all of it when he calls her or answers her there, else the part that asks for something on it. Never the words of others. */
function forMac(inc: Incoming, said: Said): { words: string; rest: Said } | null {
  if (inc.forwarded || inc.kind === 'photo') return null;
  const all = inc.kind === 'text' ? inc.text : said.text;
  if (all && isForMac(all, inc.answers)) return { words: all, rest: { ...said, mac: all, deeds: [], answer: null } };
  return said.mac ? { words: said.mac, rest: said } : null;
}

/** Step two, in the background: a model reads the note; if none answers, the note waits. */
export async function understandNote(id: string, inc: Incoming, deps: InboxDeps): Promise<Told | null> {
  if (inc.size !== null && inc.size > MAX_MEDIA_BYTES) {
    await deps.sort(id, 'gemini', []);
    await deps.reply(LINES.bot.tooBig);
    return null;
  }
  const said = await hear(inc, await deps.around(), deps);
  if (said === 'down') {
    await deps.wait(id);
    await deps.reply(LINES.tell.waiting);
    return { text: inc.kind === 'text' ? inc.text : null, filed: null, deeds: [], waiting: true, answer: null };
  }
  // Only here, while it is fresh: a note sorted an hour later must not open anything by itself.
  const order = said && forMac(inc, said);
  if (!order || !deps.mac) return settleNote(id, inc, said, 'gemini', deps);
  if (!(await deps.mac(order.words))) await deps.reply(LINES.mac.away);
  // She answers from the Mac herself, so the bot speaks only about what else there was.
  const more = order.rest.deeds.length > 0 || order.rest.answer !== null;
  return settleNote(id, inc, order.rest, 'gemini', more ? deps : { ...deps, reply: async () => {} });
}

/** Goes back to the notes nobody could sort when they came. Each has its own luck: one with a broken sound does not hold up the rest. */
export async function sortAgain(notes: { id: string; inc: Incoming; tries: number }[], deps: InboxDeps): Promise<{ sorted: number; waiting: number; gaveUp: number }> {
  let sorted = 0, waiting = 0, gaveUp = 0;
  for (const { id, inc, tries } of notes) {
    try {
      const said = await hear(inc, await deps.around(), deps);
      if (said !== 'down') {
        if (await settleNote(id, inc, said, 'gemini', deps)) sorted++;
        continue;
      }
    } catch (e) {
      console.error('inbox: not settled', redactToken(e instanceof Error ? e.message : JSON.stringify(e)));
    }
    await deps.wait(id);
    waiting++;
    if (tries + 1 === GIVES_UP) gaveUp++;
  }
  return { sorted, waiting, gaveUp };
}

/** A button under the message for each thing that can still be taken back. */
const COLUMN = 5, NARROW = 18; // more buttons than that stand in twos, with shorter names
export function undoKeys(deeds: Made[]): Keyboard {
  const kept = deeds.filter((d) => !d.undone), key = (d: Made, text: string) => ({ text, callback_data: `un:${d.id}` });
  if (kept.length <= COLUMN) return kept.map((d) => [key(d, LINES.tell.undo(d.kind, d.title))]);
  const small = kept.map((d) => key(d, `× ${d.title.length > NARROW ? `${d.title.slice(0, NARROW - 1).trimEnd()}…` : d.title}`));
  return small.flatMap((_, i) => (i % 2 ? [] : [small.slice(i, i + 2)]));
}

function replyFor(heard: string | null, filed: Filed | null, deeds: Made[], answer: string | null): string {
  if (answer) return deeds.length ? `${answer}\n\n${replyFor(heard, filed, deeds, null)}` : answer;
  if (deeds.length) return LINES.tell.done(deeds, filed?.title ?? null, dayAt(Date.now()));
  if (heard === null) return filed ? LINES.bot.notUnderstoodFiled(filed.title) : LINES.bot.notUnderstood;
  if (!filed) return LINES.bot.unfiled(heard);
  if (filed.by === 'sense') return LINES.bot.bySense(filed.title, heard);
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
