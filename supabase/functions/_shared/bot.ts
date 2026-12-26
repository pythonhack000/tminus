import { incomingFrom, type Incoming, type TgMessage } from './inbox.ts';
import { isForMac } from './mac.ts';
import { tierOf, type Tier } from './tier.ts';

const ID = /^[0-9a-zA-Z-]{1,40}$/;
const COMMANDS = ['start', 'help', 'lilit', 'week', 'stats', 'funnel'] as const;
// tick: a step is done; resp: what came back on an application, by its index; port: a change from the Sunday portrait, by its index.
const OPS = ['tick', 'resp', 'port'] as const;
/** Buttons of the lists that lived in the chat before the app; the messages are still there. */
const OLD_OPS = ['pg', 'op', 'in', 'skip', 'steps', 'pick', 'unpick'];
const INDEX = /^\d{1,3}$/;
const MOVE = /^mv:(did|nah|more):([a-z]{1,8}(?::[0-9a-z-]{1,40})?)?$/;
/** un: takes back a thing she made of a note; hr: rings again in an hour. */
const DEED = /^(un|hr):([0-9a-f-]{36})$/;
/** ok, not: what she may or may not do on his Mac, by the name she gave the question. */
const VERDICT = /^(ok|not):([\w-]{1,50})$/;
export type MoveOp = 'did' | 'nah' | 'more';
export const CATEGORIES = ['all', 'hack', 'job', 'intern', 'school', 'grant', 'credit'] as const;
export type Category = (typeof CATEGORIES)[number];

/** Order of the non-hackathon kinds everywhere they are listed. */
export const APPLY_ORDER = ['job', 'intern', 'school', 'grant', 'credit'] as const;

/** Which pile a kind of opportunity belongs to. */
export function categoryOf(kind: string): Exclude<Category, 'all'> {
  if (kind === 'hackathon') return 'hack';
  if (kind === 'job') return 'job';
  if (kind === 'internship') return 'intern';
  if (kind === 'summer_school' || kind === 'course') return 'school';
  if (kind === 'credits') return 'credit';
  return 'grant';
}

export type Button = { text: string; callback_data?: string; url?: string; web_app?: { url: string } };
export type Keyboard = Button[][];

/** One button that opens the app right in Telegram. */
export const appButton = (text: string, url: string): Keyboard => [[{ text, web_app: { url } }]];

export type Action =
  | { kind: 'command'; name: (typeof COMMANDS)[number] }
  | { kind: 'callback'; op: (typeof OPS)[number]; id: string; index: number; callbackId: string; messageId: number }
  | { kind: 'outdated'; callbackId: string; messageId: number }
  | { kind: 'note'; incoming: Incoming }
  | { kind: 'word'; text: string }
  | { kind: 'verdict'; wish: string; yes: boolean; callbackId: string; messageId: number }
  | { kind: 'reaction'; messageId: number }
  | { kind: 'move'; op: MoveOp; key: string; callbackId: string; messageId: number }
  | { kind: 'undo'; id: string; callbackId: string; messageId: number }
  | { kind: 'snooze'; id: string; callbackId: string; messageId: number }
  | { kind: 'clip'; messageId: number; fileId: string; media: 'video' | 'round'; caption: string }
  | { kind: 'ignore' };

type Update = {
  message?: TgMessage;
  callback_query?: { id: string; data?: string; message?: { chat: { id: number }; message_id: number } };
  message_reaction?: { chat: { id: number }; message_id: number; new_reaction?: unknown[] };
};

/** Only the owner's chat is answered; everything else is ignored. */
export function parseUpdate(update: Update, ownerChatId: number): Action {
  if (update.message) {
    if (update.message.chat.id !== ownerChatId) return { kind: 'ignore' };
    // Voice notes, photos and plain text are ideas; only slash commands are commands.
    const { video, video_note: round, caption } = update.message;
    const clip = round ?? video;
    if (clip) return { kind: 'clip', messageId: update.message.message_id, fileId: clip.file_id, media: round ? 'round' : 'video', caption: (caption ?? '').trim() };
    const incoming = incomingFrom(update.message);
    if (incoming?.kind === 'text' && !incoming.forwarded && isForMac(incoming.text, update.message.reply_to_message?.text)) return { kind: 'word', text: incoming.text };
    if (incoming) return { kind: 'note', incoming };
    const word = (update.message.text ?? '').trim().split(/\s+/)[0].replace(/^\//, '').split('@')[0].toLowerCase();
    const name = (COMMANDS as readonly string[]).includes(word) ? (word as (typeof COMMANDS)[number]) : 'help';
    return { kind: 'command', name };
  }
  const reaction = update.message_reaction;
  if (reaction) {
    // Taking a reaction back is not an order to move the note back.
    const added = reaction.chat.id === ownerChatId && (reaction.new_reaction?.length ?? 0) > 0;
    return added ? { kind: 'reaction', messageId: reaction.message_id } : { kind: 'ignore' };
  }
  const cb = update.callback_query;
  if (cb?.message && cb.message.chat.id === ownerChatId) {
    const move = MOVE.exec(cb.data ?? '');
    if (move) return { kind: 'move', op: move[1] as MoveOp, key: move[2] ?? '', callbackId: cb.id, messageId: cb.message.message_id };
    const verdict = VERDICT.exec(cb.data ?? '');
    if (verdict) return { kind: 'verdict', wish: verdict[2], yes: verdict[1] === 'ok', callbackId: cb.id, messageId: cb.message.message_id };
    const deed = DEED.exec(cb.data ?? '');
    if (deed) return { kind: deed[1] === 'un' ? 'undo' : 'snooze', id: deed[2], callbackId: cb.id, messageId: cb.message.message_id };
    const [op, id = '', index = '0'] = (cb.data ?? '').split(':');
    if (OLD_OPS.includes(op)) return { kind: 'outdated', callbackId: cb.id, messageId: cb.message.message_id };
    if ((OPS as readonly string[]).includes(op) && ID.test(id) && INDEX.test(index)) {
      return { kind: 'callback', op: op as (typeof OPS)[number], id, index: Number(index), callbackId: cb.id, messageId: cb.message.message_id };
    }
  }
  return { kind: 'ignore' };
}

export type RadarItem = {
  id: string; kind: string; title: string; url: string; summary: string | null; apply_deadline: string | null;
  prize_usd: number | null; funding: string | null; participants: number | null; themes: string[] | null;
  requirements: Record<string, unknown> | null; verdict: string | null; reason: string | null;
  mode?: string | null;
};
export type Ranked = { item: RadarItem; tier: ReturnType<typeof tierOf> };

const TIER_ORDER: Record<Tier, number> = { S: 0, A: 1, B: 2, C: 3 };
/** Best tier first; inside a tier the nearest deadline first, undated last. */
export function rankRadar(items: RadarItem[], now: Date): Ranked[] {
  const due = (r: Ranked) => (r.item.apply_deadline ? Date.parse(r.item.apply_deadline) : Number.MAX_SAFE_INTEGER);
  return items
    .map((item) => ({ item, tier: tierOf(item, now) }))
    .sort((a, b) => TIER_ORDER[a.tier.tier] - TIER_ORDER[b.tier.tier] || due(a) - due(b));
}
