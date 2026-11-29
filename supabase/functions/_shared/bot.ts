import { tMinus } from './time.ts';

export const RADAR_PAGE = 5;
const LEFT_PREVIEW = 3;
const ID = /^[0-9a-zA-Z-]{1,40}$/;
const COMMANDS = ['start', 'help', 'radar', 'status'] as const;
const OPS = ['in', 'skip', 'steps', 'tick'] as const;

export type Button = { text: string; callback_data?: string; url?: string };
export type Keyboard = Button[][];
export type Action =
  | { kind: 'command'; name: (typeof COMMANDS)[number] }
  | { kind: 'callback'; op: (typeof OPS)[number]; id: string; callbackId: string; messageId: number }
  | { kind: 'ignore' };

type Update = {
  message?: { chat: { id: number }; text?: string };
  callback_query?: { id: string; data?: string; message?: { chat: { id: number }; message_id: number } };
};

/** Only the owner's chat is answered; everything else is ignored. */
export function parseUpdate(update: Update, ownerChatId: number): Action {
  if (update.message) {
    if (update.message.chat.id !== ownerChatId) return { kind: 'ignore' };
    const word = (update.message.text ?? '').trim().split(/\s+/)[0].replace(/^\//, '').split('@')[0].toLowerCase();
    const name = (COMMANDS as readonly string[]).includes(word) ? (word as (typeof COMMANDS)[number]) : 'help';
    return { kind: 'command', name };
  }
  const cb = update.callback_query;
  if (cb?.message && cb.message.chat.id === ownerChatId) {
    const [op, id] = (cb.data ?? '').split(':');
    if ((OPS as readonly string[]).includes(op) && id && ID.test(id)) {
      return { kind: 'callback', op: op as (typeof OPS)[number], id, callbackId: cb.id, messageId: cb.message.message_id };
    }
  }
  return { kind: 'ignore' };
}

function left(deadline: string | null, now: Date): string {
  const t = tMinus(deadline, now);
  if (t.state === 'rolling') return 'без даты';
  if (t.state === 'closed') return 'закрыто';
  return t.days > 0 ? `${t.days}д ${t.hours}ч` : `${t.hours}ч ${t.minutes}м`;
}

type RadarItem = {
  id: string; title: string; url: string; apply_deadline: string | null; prize_usd: number | null;
  verdict: string | null; reason: string | null;
};

export function radarCards(items: RadarItem[], now: Date): { text: string; keyboard: Keyboard }[] {
  return items.slice(0, RADAR_PAGE).map((o) => ({
    text: [
      o.title,
      `Осталось: ${left(o.apply_deadline, now)}${o.prize_usd ? `, приз $${Math.round(o.prize_usd).toLocaleString('en-US')}` : ''}`,
      `Допуск: ${o.verdict ?? 'maybe'}, ${o.reason ?? 'не проверено'}`,
    ].join('\n'),
    keyboard: [
      [{ text: 'Участвую', callback_data: `in:${o.id}` }, { text: 'Скип', callback_data: `skip:${o.id}` }],
      [{ text: 'Открыть', url: o.url }],
    ],
  }));
}

export type BotTrack = {
  id: string; title: string; status: string; apply_deadline: string | null; checked_at: string | null;
  milestones: { id: string; title: string; done_at: string | null; evidence: string | null }[];
};

export function statusMessage(tracks: BotTrack[], now: Date): { text: string; keyboard: Keyboard } {
  if (!tracks.length) return { text: 'На табло пусто. /radar покажет новые находки.', keyboard: [] };
  const blocks = tracks.map((t) => {
    const done = t.milestones.filter((m) => m.done_at).length;
    const open = t.milestones.filter((m) => !m.done_at).map((m) => m.title);
    const rest = open.length > LEFT_PREVIEW ? `${open.slice(0, LEFT_PREVIEW).join(', ')} и ещё ${open.length - LEFT_PREVIEW}` : open.join(', ');
    return [
      `${t.title}: ${left(t.apply_deadline, now)}`,
      t.milestones.length ? `Готово ${done}/${t.milestones.length}` : 'Шагов пока нет',
      open.length ? `Осталось: ${rest}` : t.milestones.length ? 'Всё готово' : null,
    ].filter(Boolean).join('\n');
  });
  return {
    text: blocks.join('\n\n'),
    keyboard: tracks.map((t) => [{ text: `Шаги: ${t.title}`, callback_data: `steps:${t.id}` }]),
  };
}

export function stepsMessage(track: BotTrack): { text: string; keyboard: Keyboard } {
  const lines = track.milestones.map((m) => `${m.done_at ? '[x]' : '[ ]'} ${m.title}${m.evidence ? ` — ${m.evidence}` : ''}`);
  return {
    text: [track.title, ...(lines.length ? lines : ['Шагов пока нет. Проверка проекта добавит их сама.'])].join('\n'),
    keyboard: track.milestones.filter((m) => !m.done_at).map((m) => [{ text: `Готово: ${m.title}`, callback_data: `tick:${m.id}` }]),
  };
}
