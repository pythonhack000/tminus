import { stepsOf } from '../board/boardModel';
import { dictFor, type Lang } from '../i18n';
import { dushanbeDay } from '../lib/due';
import { isClosed } from '../lib/opportunities';
import type { Milestone, MyOpportunity, TrackStatus } from '../lib/types';

/** Tracks he is still working on: sent ones only wait, so they leave the calendar. */
const WORKING: TrackStatus[] = ['want', 'drafting', 'ready', 'in_progress'];

export type TimelineEvent = {
  key: string;
  at: string;
  item: MyOpportunity;
  /** A step title, or null for the deadline itself. */
  step: string | null;
};

export type TimelineGroup = { label: string; isLate: boolean; events: TimelineEvent[] };

const MONTH_LOCALE: Record<Lang, string> = { en: 'en-GB', ru: 'ru-RU' };

function bucket(at: string, now: Date, lang: Lang): string {
  const t = dictFor(lang);
  const days = dushanbeDay(new Date(at)) - dushanbeDay(now);
  if (days < 0) return t.tlOverdue;
  if (days === 0) return t.tlToday;
  if (days < 7) return t.tlThisWeek;
  if (days < 14) return t.tlNextWeek;
  const month = new Intl.DateTimeFormat(MONTH_LOCALE[lang], { month: 'long', year: 'numeric', timeZone: 'Asia/Dushanbe' }).format(new Date(at));
  return month[0].toUpperCase() + month.slice(1).replace(/ г\.$/, '');
}

/** His dates: each working track's deadline and every open step with a due date, grouped from overdue to later. */
export function timelineGroups(items: MyOpportunity[], milestones: Milestone[], now: Date, lang: Lang = 'en'): { groups: TimelineGroup[]; undated: MyOpportunity[] } {
  const tracks = items.filter((o) => o.track_id && WORKING.includes(o.track_status) && !isClosed(o, now));
  const events: TimelineEvent[] = tracks.flatMap((o) => [
    ...(o.apply_deadline ? [{ key: `${o.id}-deadline`, at: o.apply_deadline, item: o, step: null }] : []),
    ...stepsOf(o, milestones)
      .filter((m) => !m.done_at && m.due_at)
      .map((m) => ({ key: m.id, at: m.due_at!, item: o, step: m.title })),
  ]);
  const sorted = [...events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const groups = sorted.reduce<TimelineGroup[]>((acc, e) => {
    const label = bucket(e.at, now, lang);
    const isLate = dushanbeDay(new Date(e.at)) < dushanbeDay(now);
    const last = acc[acc.length - 1];
    return last?.label === label ? [...acc.slice(0, -1), { ...last, events: [...last.events, e] }] : [...acc, { label, isLate, events: [e] }];
  }, []);
  const dated = new Set(events.map((e) => e.item.id));
  return { groups, undated: tracks.filter((o) => !dated.has(o.id)) };
}
