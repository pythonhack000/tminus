import type { Keyboard } from './bot.ts';
import { sayDushanbe } from './time.ts';
import { LINES } from './voice.ts';

export const FOLLOW_UP_DAYS = 7;
const DAY_MS = 86_400_000;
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
  const sent = [t.applied_at ? sayDushanbe(t.applied_at) : null, t.applied_via ? `через ${t.applied_via}` : null].filter(Boolean).join(', ');
  return {
    text: LINES.bot.awaiting(t.title, sent, t.response ? (RESPONSE_RU[t.response as ResponseCode] ?? t.response) : null),
    keyboard: [RESPONSES.map((r, i) => ({ text: RESPONSE_RU[r], callback_data: `resp:${t.id}:${i}` }))],
  };
}

export type FunnelRow = { dim: string; key: string; sent: number; answered: number; interviews: number; offers: number; rejected: number };

const pct = (part: number, all: number) => (all ? `${Math.round((part / all) * 100)}%` : '0%');
const line = (label: string, r: FunnelRow) => `${label}: ${r.sent} → ответили ${r.answered} (${pct(r.answered, r.sent)}) → интервью ${r.interviews} → офферы ${r.offers}`;

/** Where applications go and what comes back, so the next CV and site are chosen on numbers. */
export function funnelMessage(rows: FunnelRow[]): string {
  const all = rows.find((r) => r.dim === 'all');
  if (!all || !all.sent) return LINES.bot.noAnswers;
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
