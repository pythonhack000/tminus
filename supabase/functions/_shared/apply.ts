import { APPLY_ORDER, categoryOf, type Keyboard, type Ranked } from './bot.ts';
import { formatDushanbe } from './time.ts';

export const BATCH_SIZE = 5;
export const FOLLOW_UP_DAYS = 7;
const DAY_MS = 86_400_000;
const SUMMARY_MAX = 140;
const SMALL_SAMPLE = 10;

/** Order matters: the index is what a response button carries in its callback. */
export const RESPONSES = ['replied', 'interview', 'offer', 'rejected', 'silence'] as const;
export type ResponseCode = (typeof RESPONSES)[number];
const RESPONSE_RU: Record<ResponseCode, string> = {
  replied: 'Ответили', interview: 'Интервью', offer: 'Оффер', rejected: 'Отказ', silence: 'Тишина',
};
const KIND_RU: Record<string, string> = {
  job: 'Работа', internship: 'Стажировка', summer_school: 'Школа', course: 'Курс',
  fellowship: 'Стипендия', conference: 'Конференция', other: 'Возможность',
};
/** One of each first, so a batch is not five copies of the same kind. */
const ROTATION = APPLY_ORDER;
const GROUP_RU: Record<(typeof ROTATION)[number], string> = {
  job: 'Работа', intern: 'Стажировки', school: 'Школы и курсы', grant: 'Гранты и стипендии',
};
const TIER_RANK: Record<string, number> = { S: 0, A: 1, B: 2, C: 3 };

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const short = (t: string, max: number) => (t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t);

export function isRemote(item: { mode?: string | null; themes: string[] | null }): boolean {
  return item.mode === 'online' || (item.themes ?? []).some((t) => /remote|удал/i.test(t));
}

/** The week's picks: no hackathons, nothing offered before, remote first, one of each kind before repeats. */
export function weeklyPicks(ranked: Ranked[], offered: Set<string>, n = BATCH_SIZE): Ranked[] {
  const pool = ranked
    .filter((r) => r.item.kind !== 'hackathon' && !offered.has(r.item.id))
    .map((r, i) => ({ r, i }))
    .sort((a, b) => TIER_RANK[a.r.tier.tier] - TIER_RANK[b.r.tier.tier] || Number(!isRemote(a.r.item)) - Number(!isRemote(b.r.item)) || a.i - b.i)
    .map(({ r }) => r);
  const picks: Ranked[] = [];
  while (picks.length < n && picks.length < pool.length) {
    const before = picks.length;
    for (const cat of ROTATION) {
      const next = pool.find((r) => categoryOf(r.item.kind) === cat && !picks.includes(r));
      if (next && picks.length < n) picks.push(next);
    }
    if (picks.length === before) break;
  }
  return picks;
}

export function batchMessage(picks: Ranked[]): { text: string; keyboard: Keyboard } {
  if (!picks.length) {
    return { text: 'Пачка недели пустая: новых работ, стажировок и школ нет. Разведчик ищет по средам и воскресеньям.', keyboard: [] };
  }
  const groups = ROTATION
    .map((cat) => ({ cat, rows: picks.filter((p) => categoryOf(p.item.kind) === cat) }))
    .filter((g) => g.rows.length);
  const ordered = groups.flatMap((g) => g.rows);
  const entry = ({ item: o, tier }: Ranked) => {
    const n = ordered.findIndex((p) => p.item.id === o.id) + 1;
    const facts = [
      KIND_RU[o.kind] ?? 'Возможность',
      isRemote(o) ? 'удалённо' : null,
      o.apply_deadline ? `до ${formatDushanbe(o.apply_deadline)}` : 'без дедлайна',
    ].filter(Boolean).join(', ');
    return [
      `<b>${n}.</b> [${tier.tier}] <b>${esc(o.title)}</b>`,
      `      ${facts}`,
      ...(o.summary ? [`      ${esc(short(o.summary, SUMMARY_MAX))}`] : []),
    ];
  };
  const rows = groups.flatMap((g) => ['', `== ${GROUP_RU[g.cat]} ==`, ...g.rows.flatMap(entry)]);
  return {
    text: [
      `<b>Пачка недели</b>: ${picks.length} без хакатонов`, ...rows, '',
      'Жми «Беру» на нужных. По взятым Claude за один заход соберёт письма и ответы в ~/Projects/applications.',
    ].join('\n'),
    keyboard: ordered.map(({ item }, i) => [
      { text: `Беру ${i + 1}`, callback_data: `pick:${item.id}` },
      { text: `Открыть ${i + 1}`, url: item.url },
    ]),
  };
}

export type AppTrack = {
  id: string; title: string; kind: string; status: string;
  applied_at: string | null; applied_via: string | null; response: string | null;
};

/** Sent a week ago or more and no final answer yet: time to follow up and record what came back. */
export function awaiting(tracks: AppTrack[], now: Date): AppTrack[] {
  return tracks.filter((t) =>
    t.kind !== 'hackathon' && t.status === 'submitted' && t.applied_at
    && now.getTime() - Date.parse(t.applied_at) >= FOLLOW_UP_DAYS * DAY_MS);
}

export function awaitingMessage(t: AppTrack): { text: string; keyboard: Keyboard } {
  const sent = t.applied_at ? formatDushanbe(t.applied_at) : 'дата неизвестна';
  const via = t.applied_via ? `, через ${t.applied_via}` : '';
  const last = t.response ? ` Последнее: ${RESPONSE_RU[t.response as ResponseCode] ?? t.response}.` : '';
  return {
    text: `Ждёт ответа: ${t.title}\nОтправлено ${sent}${via}.${last} Если тишина, напиши короткий follow-up. Что пришло?`,
    keyboard: [RESPONSES.map((r, i) => ({ text: RESPONSE_RU[r], callback_data: `resp:${t.id}:${i}` }))],
  };
}

export type FunnelRow = { dim: string; key: string; sent: number; answered: number; interviews: number; offers: number; rejected: number };

const pct = (part: number, all: number) => (all ? `${Math.round((part / all) * 100)}%` : '0%');
const line = (label: string, r: FunnelRow) => `${label}: ${r.sent} → ответили ${r.answered} (${pct(r.answered, r.sent)}) → интервью ${r.interviews} → офферы ${r.offers}`;

/** Where applications go and what comes back, so the next CV and site are chosen on numbers. */
export function funnelMessage(rows: FunnelRow[]): string {
  const all = rows.find((r) => r.dim === 'all');
  if (!all || !all.sent) return 'Отклики: пока ни одного. Пачка приходит по воскресеньям, или /batch.';
  const section = (dim: string, title: string, label: (k: string) => string) => {
    const part = rows.filter((r) => r.dim === dim);
    return part.length ? ['', title, ...part.map((r) => line(label(r.key), r))] : [];
  };
  return [
    'Отклики (всё, кроме хакатонов)',
    `Отправлено ${all.sent}, ответили ${all.answered} (${pct(all.answered, all.sent)}), интервью ${all.interviews}, офферы ${all.offers}, отказы ${all.rejected}`,
    ...section('kind', 'По типу', (k) => KIND_RU[k] ?? k),
    ...section('via', 'По сайту', (k) => (k === 'unknown' ? 'не указан' : k)),
    ...section('cv', 'По CV', (k) => (k === 'unknown' ? 'не указано' : k)),
    ...(all.sent < SMALL_SAMPLE ? ['', `Выборка мелкая: выводы после ${SMALL_SAMPLE}+ откликов.`] : []),
  ].join('\n');
}
