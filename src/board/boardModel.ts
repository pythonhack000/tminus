import { isClosed } from '../lib/opportunities';
import { ACTIVE_STATUSES, type Milestone, type MyOpportunity } from '../lib/types';

export type BoardSections = {
  /** Open work, nearest date first. */
  todo: MyOpportunity[];
  /** Every step is ticked but the track was never sent or closed. */
  stepsDone: MyOpportunity[];
  /** Sent, waiting for an answer or results. */
  waiting: MyOpportunity[];
  /** Deadline passed without sending. */
  past: MyOpportunity[];
};

export function nextStep(steps: Milestone[]): Milestone | undefined {
  return steps.find((m) => !m.done_at);
}

const time = (iso: string | null | undefined) => (iso ? Date.parse(iso) : Infinity);

/** The nearest date that matters: the next open step's due date or the deadline. */
export function urgencyAt(o: MyOpportunity, steps: Milestone[]): number {
  return Math.min(time(nextStep(steps)?.due_at), time(o.apply_deadline));
}

export function stepsOf(o: MyOpportunity, milestones: Milestone[]): Milestone[] {
  return milestones.filter((m) => m.track_id === o.track_id).sort((a, b) => a.sort - b.sort);
}

const allDone = (steps: Milestone[]) => steps.length > 0 && steps.every((m) => m.done_at);

export function boardSections(items: MyOpportunity[], milestones: Milestone[], now: Date): BoardSections {
  const active = items.filter((o) => o.track_id && ACTIVE_STATUSES.includes(o.track_status));
  const urgency = new Map(active.map((o) => [o.id, urgencyAt(o, stepsOf(o, milestones))]));
  const byUrgency = (list: MyOpportunity[]) => [...list].sort((a, b) => urgency.get(a.id)! - urgency.get(b.id)!);

  const waiting = active.filter((o) => o.track_status === 'submitted');
  const unsent = active.filter((o) => o.track_status !== 'submitted');
  const past = unsent.filter((o) => isClosed(o, now));
  const live = unsent.filter((o) => !isClosed(o, now));
  const finished = live.filter((o) => allDone(stepsOf(o, milestones)));

  return {
    todo: byUrgency(live.filter((o) => !finished.includes(o))),
    stepsDone: byUrgency(finished),
    waiting: byUrgency(waiting),
    past: byUrgency(past),
  };
}
