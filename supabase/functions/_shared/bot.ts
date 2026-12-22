import { incomingFrom, type Incoming, type TgMessage } from './inbox.ts';
import { reasonLabel, requirementLines, tierOf, type Tier } from './tier.ts';
import { formatDushanbe, tMinus } from './time.ts';

export const RADAR_PAGE = 5;
const LEFT_PREVIEW = 3;
const ID = /^[0-9a-zA-Z-]{1,40}$/;
const COMMANDS = ['start', 'help', 'radar', 'status', 'week', 'stats', 'batch', 'funnel', 'lilit'] as const;
// pick: take a weekly batch item; resp: what came back on an application (the page slot holds the response index).
const OPS = ['pg', 'op', 'in', 'skip', 'steps', 'tick', 'pick', 'resp', 'unpick'] as const;
const PAGE = /^\d{1,3}$/;
export const CATEGORIES = ['all', 'hack', 'job', 'intern', 'school', 'grant'] as const;
export type Category = (typeof CATEGORIES)[number];
const TAB: Record<Category, string> = { all: 'Все', hack: 'Хакатоны', job: 'Работа', intern: 'Стажировки', school: 'Школы', grant: 'Гранты' };
const HEADING: Record<Category, string> = {
  all: 'все', hack: 'хакатоны', job: 'работа', intern: 'стажировки', school: 'школы и курсы', grant: 'гранты и конференции',
};

/** Order of the non-hackathon kinds everywhere they are listed: jobs, internships, schools, then grants. */
export const APPLY_ORDER = ['job', 'intern', 'school', 'grant'] as const;
const applyRank = (kind: string | undefined) => APPLY_ORDER.indexOf(categoryOf(kind ?? 'other') as (typeof APPLY_ORDER)[number]);

/** Which Radar tab a kind of opportunity belongs to. */
export function categoryOf(kind: string): Exclude<Category, 'all'> {
  if (kind === 'hackathon') return 'hack';
  if (kind === 'job') return 'job';
  if (kind === 'internship') return 'intern';
  if (kind === 'summer_school' || kind === 'course') return 'school';
  return 'grant';
}

export type Button = { text: string; callback_data?: string; url?: string; web_app?: { url: string } };
export type Keyboard = Button[][];
export type Action =
  | { kind: 'command'; name: (typeof COMMANDS)[number] }
  | { kind: 'callback'; op: (typeof OPS)[number]; id: string; page: number; cat: Category; callbackId: string; messageId: number }
  | { kind: 'note'; incoming: Incoming }
  | { kind: 'reaction'; messageId: number }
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
    const incoming = incomingFrom(update.message);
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
    const parts = (cb.data ?? '').split(':');
    const op = parts[0];
    const id = parts[1];
    const page = (op === 'pg' ? parts[1] : parts[2]) ?? '0';
    const cat = (op === 'pg' ? parts[2] : parts[3]) ?? 'all';
    const valid = (OPS as readonly string[]).includes(op) && Boolean(id) && (op === 'pg' ? PAGE.test(id) : ID.test(id))
      && PAGE.test(page) && (CATEGORIES as readonly string[]).includes(cat);
    if (valid) {
      return {
        kind: 'callback', op: op as (typeof OPS)[number], id, page: Number(page), cat: cat as Category,
        callbackId: cb.id, messageId: cb.message.message_id,
      };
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
  mode?: string | null;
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

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function facts(o: RadarItem, now: Date): string {
  return [o.prize_usd ? `$${k(o.prize_usd)}` : null, o.participants ? `${k(o.participants)} участников` : null, left(o.apply_deadline, now)]
    .filter(Boolean)
    .join(', ');
}

function tabs(ranked: Ranked[], active: Category): Keyboard {
  const count = (c: Category) => (c === 'all' ? ranked.length : ranked.filter((r) => categoryOf(r.item.kind) === c).length);
  const button = (c: Category) => ({ text: `${c === active ? '• ' : ''}${TAB[c]} ${count(c)}`, callback_data: `pg:0:${c}` });
  return [CATEGORIES.slice(0, 3).map(button), CATEGORIES.slice(3).map(button)];
}

/** One page of Radar: category tabs, numbered finds, buttons to open each, and paging. Edited in place. */
export function radarPage(ranked: Ranked[], page: number, now: Date, cat: Category = 'all'): { text: string; keyboard: Keyboard } {
  if (!ranked.length) return { text: 'Radar пуст. Новое появится после утреннего скана.', keyboard: [] };
  const shown = cat === 'all' ? ranked : ranked.filter((r) => categoryOf(r.item.kind) === cat);
  if (!shown.length) {
    return {
      text: `<b>Radar: ${HEADING[cat]}</b>\n\nВ этой вкладке пока пусто. Разведчик ищет по средам и воскресеньям.`,
      keyboard: tabs(ranked, cat),
    };
  }
  const pages = Math.ceil(shown.length / RADAR_PAGE);
  const p = Math.min(Math.max(page, 0), pages - 1);
  const slice = shown.slice(p * RADAR_PAGE, (p + 1) * RADAR_PAGE);
  const rows = slice.flatMap(({ item: o, tier }, i) => [
    `<b>${p * RADAR_PAGE + i + 1}.</b> [${tier.tier}] <b>${esc(o.title)}</b>`,
    `      ${cat === 'all' && o.kind !== 'hackathon' ? `${KIND_RU[o.kind] ?? 'Возможность'}, ` : ''}${facts(o, now)}`,
  ]);
  return {
    text: [`<b>Radar: ${HEADING[cat]}</b>, ${finds(shown.length)}, стр. ${p + 1}/${pages}`, '', ...rows, '', 'Нажми номер, чтобы открыть.'].join('\n'),
    keyboard: [
      ...tabs(ranked, cat),
      slice.map(({ item }, i) => ({ text: String(p * RADAR_PAGE + i + 1), callback_data: `op:${item.id}:${p}:${cat}` })),
      [
        p > 0 ? { text: '‹', callback_data: `pg:${p - 1}:${cat}` } : { text: '·', callback_data: `pg:${p}:${cat}` },
        { text: `${p + 1}/${pages}`, callback_data: `pg:${p}:${cat}` },
        p < pages - 1 ? { text: '›', callback_data: `pg:${p + 1}:${cat}` } : { text: '·', callback_data: `pg:${p}:${cat}` },
      ],
    ],
  };
}

/** The full card for one find; back returns to the page it was opened from. */
export function radarDetail({ item: o, tier }: Ranked, page: number, now: Date, cat: Category = 'all'): { text: string; keyboard: Keyboard } {
  const funding = o.funding ? FUNDING_RU[o.funding] : null;
  const why = tier.reasons.map((r) => reasonLabel(r, 'ru')).join(', ');
  const lines = [
    `<b>[${tier.tier}] ${esc(o.title)}</b>`,
    KIND_RU[o.kind] ?? 'Возможность',
    ...(o.summary ? ['', esc(o.summary)] : []),
    '',
    o.themes?.length ? `<b>Темы:</b> ${esc(o.themes.join(', '))}` : null,
    o.prize_usd ? `<b>Приз:</b> $${k(o.prize_usd)}` : null,
    funding ? `<b>Оплата:</b> ${funding}` : null,
    o.participants ? `<b>Участников:</b> ${k(o.participants)}` : null,
    o.apply_deadline ? `<b>Дедлайн:</b> ${formatDushanbe(o.apply_deadline)}, осталось ${left(o.apply_deadline, now)}` : '<b>Дедлайн:</b> без даты',
    `<b>Требования:</b> ${esc(requirementLines(o.requirements, 'ru').join('; '))}`,
    `<b>Допуск:</b> ${esc(`${o.verdict ?? 'maybe'}, ${o.reason ?? 'не проверено'}`)}`,
    '',
    `<i>Почему ${tier.tier}: ${esc(why || 'мало данных')}</i>`,
  ].filter((l) => l !== null);
  return {
    text: lines.join('\n'),
    keyboard: [
      [{ text: 'Участвую', callback_data: `in:${o.id}:${page}:${cat}` }, { text: 'Скип', callback_data: `skip:${o.id}:${page}:${cat}` }],
      [{ text: 'Открыть страницу', url: o.url }],
      [{ text: '‹ К списку', callback_data: `pg:${page}:${cat}` }],
    ],
  };
}

export type BotTrack = {
  id: string; title: string; status: string; kind?: string; apply_deadline: string | null; checked_at: string | null;
  milestones: { id: string; title: string; done_at: string | null; evidence: string | null }[];
};

/** A pick he can still take back: chosen, nothing done yet. */
export const isUntouched = (t: BotTrack) => t.status === 'want' && !t.milestones.some((m) => m.done_at);

const STATUS_GROUPS = [
  { title: 'Хакатоны, делаешь сам', test: (t: BotTrack) => t.kind === 'hackathon' },
  { title: 'Анкеты, заполняем с Claude', test: (t: BotTrack) => t.kind !== 'hackathon', byKind: true },
];

export function statusMessage(tracks: BotTrack[], now: Date): { text: string; keyboard: Keyboard } {
  if (!tracks.length) return { text: 'На табло пусто. /radar покажет новые находки.', keyboard: [] };
  const block = (t: BotTrack) => {
    const done = t.milestones.filter((m) => m.done_at).length;
    const open = t.milestones.filter((m) => !m.done_at).map((m) => m.title);
    const rest = open.length > LEFT_PREVIEW ? `${open.slice(0, LEFT_PREVIEW).join(', ')} и ещё ${open.length - LEFT_PREVIEW}` : open.join(', ');
    return [
      `${t.kind && t.kind !== 'hackathon' ? `[${KIND_RU[t.kind] ?? 'Возможность'}] ` : ''}${t.title}: ${left(t.apply_deadline, now)}`,
      t.milestones.length ? `Готово ${done}/${t.milestones.length}` : 'Шагов пока нет',
      open.length ? `Осталось: ${rest}` : t.milestones.length ? 'Всё готово' : null,
    ].filter(Boolean).join('\n');
  };
  const sections = STATUS_GROUPS
    .map((g) => {
      const rows = tracks.filter(g.test);
      return { title: g.title, rows: 'byKind' in g ? [...rows].sort((a, b) => applyRank(a.kind) - applyRank(b.kind)) : rows };
    })
    .filter((g) => g.rows.length);
  const ordered = sections.flatMap((g) => g.rows);
  return {
    text: sections.map((g) => [`== ${g.title} ==`, ...g.rows.map(block)].join('\n\n')).join('\n\n'),
    keyboard: ordered.flatMap((t) => [
      [{ text: `Шаги: ${t.title}`, callback_data: `steps:${t.id}` }],
      ...(isUntouched(t) ? [[{ text: `Не моё: ${t.title}`, callback_data: `unpick:${t.id}` }]] : []),
    ]),
  };
}

export function stepsMessage(track: BotTrack): { text: string; keyboard: Keyboard } {
  const lines = track.milestones.map((m) => `${m.done_at ? '[x]' : '[ ]'} ${m.title}${m.evidence ? ` — ${m.evidence}` : ''}`);
  return {
    text: [track.title, ...(lines.length ? lines : ['Шагов пока нет. Проверка проекта добавит их сама.'])].join('\n'),
    keyboard: track.milestones.filter((m) => !m.done_at).map((m) => [{ text: `Готово: ${m.title}`, callback_data: `tick:${m.id}` }]),
  };
}
