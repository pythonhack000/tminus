import { stepsOf } from '../board/boardModel';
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

export type TimelineGroup = { label: string; events: TimelineEvent[] };

const monthLabel = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'Asia/Dushanbe' });

function bucket(at: string, now: Date): string {
  const days = dushanbeDay(new Date(at)) - dushanbeDay(now);
  if (days < 0) return 'Overdue';
  if (days === 0) return 'Today';
  if (days < 7) return 'This week';
  if (days < 14) return 'Next week';
  return monthLabel.format(new Date(at));
}

/** His dates: each working track's deadline and every open step with a due date, grouped from overdue to later. */
export function timelineGroups(items: MyOpportunity[], milestones: Milestone[], now: Date): { groups: TimelineGroup[]; undated: MyOpportunity[] } {
  const tracks = items.filter((o) => o.track_id && WORKING.includes(o.track_status) && !isClosed(o, now));
  const events: TimelineEvent[] = tracks.flatMap((o) => [
    ...(o.apply_deadline ? [{ key: `${o.id}-deadline`, at: o.apply_deadline, item: o, step: null }] : []),
    ...stepsOf(o, milestones)
      .filter((m) => !m.done_at && m.due_at)
      .map((m) => ({ key: m.id, at: m.due_at!, item: o, step: m.title })),
  ]);
  const sorted = [...events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const groups = sorted.reduce<TimelineGroup[]>((acc, e) => {
    const label = bucket(e.at, now);
    const last = acc[acc.length - 1];
    return last?.label === label ? [...acc.slice(0, -1), { label, events: [...last.events, e] }] : [...acc, { label, events: [e] }];
  }, []);
  const dated = new Set(events.map((e) => e.item.id));
  return { groups, undated: tracks.filter((o) => !dated.has(o.id)) };
}
