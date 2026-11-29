import { reasonLabel, requirementLines, tierOf, type Tier } from './tier.ts';
import { formatDushanbe, tMinus } from './time.ts';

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

export type RadarItem = {
  id: string; kind: string; title: string; url: string; summary: string | null; apply_deadline: string | null;
  prize_usd: number | null; funding: string | null; participants: number | null; themes: string[] | null;
  requirements: Record<string, unknown> | null; verdict: string | null; reason: string | null;
};
export type Ranked = { item: RadarItem; tier: ReturnType<typeof tierOf> };

const TIER_ORDER: Record<Tier, number> = { S: 0, A: 1, B: 2, C: 3 };
const KIND_RU: Record<string, string> = {
  hackathon: 'Хакатон', job: 'Работа', internship: 'Стажировка', summer_school: 'Летняя школа',
  fellowship: 'Стипендия', conference: 'Конференция', course: 'Курс', other: 'Возможность',
};
const FUNDING_RU: Record<string, string> = { fully_funded: 'всё оплачено', partial: 'частично оплачено', free: 'бесплатно', paid: 'платно' };
const k = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k`.replace('.0k', 'k') : String(n));

function finds(n: number): string {
  const last = n % 10;
  const lastTwo = n % 100;
  if (last === 1 && lastTwo !== 11) return `${n} находка`;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${n} находки`;
  return `${n} находок`;
}

/** Best tier first; inside a tier the nearest deadline first, undated last. */
export function rankRadar(items: RadarItem[], now: Date): Ranked[] {
  const due = (r: Ranked) => (r.item.apply_deadline ? Date.parse(r.item.apply_deadline) : Number.MAX_SAFE_INTEGER);
  return items
    .map((item) => ({ item, tier: tierOf(item, now) }))
    .sort((a, b) => TIER_ORDER[a.tier.tier] - TIER_ORDER[b.tier.tier] || due(a) - due(b));
}

/** The whole Radar in one message: one line per find, grouped by tier. */
export function tierListMessage(ranked: Ranked[], now: Date): string {
  const groups = (['S', 'A', 'B', 'C'] as Tier[])
    .map((tier) => {
      const rows = ranked
        .filter((r) => r.tier.tier === tier)
        .map(({ item: o }) => {
          const facts = [o.prize_usd ? `$${k(o.prize_usd)}` : null, o.participants ? `${k(o.participants)} участников` : null, left(o.apply_deadline, now)];
          return `${o.title}: ${facts.filter(Boolean).join(', ')}`;
        });
      return rows.length ? `${tier}\n${rows.join('\n')}` : null;
    })
    .filter(Boolean);
  return [`Тир-лист Radar, ${finds(ranked.length)}`, ...groups].join('\n\n');
}

export function radarCards(ranked: Ranked[], now: Date): { text: string; keyboard: Keyboard }[] {
  return ranked.slice(0, RADAR_PAGE).map(({ item: o, tier }) => {
    const about = [o.summary, o.themes?.length ? `Темы: ${o.themes.join(', ')}` : null].filter(Boolean).join(' ');
    const funding = o.funding ? FUNDING_RU[o.funding] : null;
    const why = tier.reasons.map((r) => reasonLabel(r, 'ru')).join(', ');
    return {
      text: [
        `${tier.tier}  ${o.title}`,
        KIND_RU[o.kind] ?? 'Возможность',
        about ? `О чём: ${about}` : null,
        o.prize_usd ? `Приз: $${k(o.prize_usd)}` : null,
        funding ? `Оплата: ${funding}` : null,
        o.participants ? `Участников: ${k(o.participants)}` : null,
        o.apply_deadline ? `Дедлайн: ${formatDushanbe(o.apply_deadline)}, осталось ${left(o.apply_deadline, now)}` : 'Дедлайн: без даты',
        `Требования: ${requirementLines(o.requirements, 'ru').join('; ')}`,
        `Допуск: ${o.verdict ?? 'maybe'}, ${o.reason ?? 'не проверено'}`,
        `Почему ${tier.tier}: ${why || 'мало данных'}`,
      ].filter(Boolean).join('\n'),
      keyboard: [
        [{ text: 'Участвую', callback_data: `in:${o.id}` }, { text: 'Скип', callback_data: `skip:${o.id}` }],
        [{ text: 'Открыть', url: o.url }],
      ],
    };
  });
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
