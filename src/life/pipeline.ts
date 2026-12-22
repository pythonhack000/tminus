import { categoryOf } from '../lib/category';
import type { Milestone, MyOpportunity, TrackStatus } from '../lib/types';
import { countdown } from './model';
import { LINES, type Pile } from './voice';

/** The whole submission, left to right. Each stage is a set of track statuses; the phone moves between them. */
export const STAGES = ['want', 'steps', 'draft', 'submitted', 'result'] as const;
export type Stage = (typeof STAGES)[number];
/** What life_track_move accepts: a stage to move to, or the outcome of a submitted one. */
export type Move = Exclude<Stage, 'result'> | 'won' | 'lost';

const STAGE_OF: Partial<Record<TrackStatus, Stage>> = {
  want: 'want', in_progress: 'steps', drafting: 'draft', ready: 'draft', submitted: 'submitted', accepted: 'result', rejected: 'result',
};
const NEXT: Record<Stage, Move | null> = { want: 'steps', steps: 'draft', draft: 'submitted', submitted: null, result: null };
const DAY = 24 * 3600 * 1000;
const RESULT_DAYS = 30;

/** The track columns the board needs and my_opportunities does not carry. */
export type PipeTrack = {
  id: string;
  results_at: string | null;
  prize_won_usd: number | null;
  response: string | null;
  applied_at: string | null;
  closed_at: string | null;
  draft: string | null;
  loss_reason: string | null;
};

export type PipelineCard = {
  trackId: string;
  opportunityId: string;
  title: string;
  url: string;
  pile: Pile;
  stage: Stage;
  prizeUsd: number | null;
  deadline: { text: string; urgent: boolean };
  steps: { done: number; total: number; next: { id: string; title: string; overdueDays: number } | null };
  draft: string;
  resultsAt: string | null;
  outcome: { won: boolean; prizeUsd: number | null; why: string | null } | null;
  next: Move | null;
};

export type Pipeline = { stages: { stage: Stage; cards: PipelineCard[]; line: string | null }[]; line: string | null };

const time = (iso: string | null, missing: number) => (iso ? Date.parse(iso) : missing);

function stepsOf(own: Milestone[], now: Date): PipelineCard['steps'] {
  const sorted = [...own].sort((a, b) => a.sort - b.sort);
  const next = sorted.find((m) => !m.done_at);
  const late = next?.due_at ? Math.floor((now.getTime() - Date.parse(next.due_at)) / DAY) : 0;
  return {
    done: sorted.filter((m) => m.done_at).length,
    total: sorted.length,
    next: next ? { id: next.id, title: next.title, overdueDays: Math.max(0, late) } : null,
  };
}

/** Work by deadline, submitted by results date, outcomes newest first; missing dates go last. */
function sortStage(stage: Stage, cards: PipelineCard[], deadline: Map<string, number>, closedAt: Map<string, number>): PipelineCard[] {
  const key = stage === 'submitted' ? (c: PipelineCard) => time(c.resultsAt, Infinity)
    : stage === 'result' ? (c: PipelineCard) => -(closedAt.get(c.trackId) ?? 0)
    : (c: PipelineCard) => deadline.get(c.opportunityId) ?? Infinity;
  return [...cards].sort((a, b) => {
    const [x, y] = [key(a), key(b)];
    return x === y ? 0 : x < y ? -1 : 1;
  });
}

/** Every taken opportunity on its stage, with its steps, draft and outcome, and one line per stage. */
export function buildPipeline(opps: MyOpportunity[], milestones: Milestone[], tracks: PipeTrack[], now: Date): Pipeline {
  const byTrack = new Map(tracks.map((t) => [t.id, t]));
  const closedAt = new Map(tracks.map((t) => [t.id, time(t.closed_at, 0)]));
  const cutoff = now.getTime() - RESULT_DAYS * DAY;

  const cards = opps.flatMap((o): PipelineCard[] => {
    const stage = STAGE_OF[o.track_status];
    const t = o.track_id ? byTrack.get(o.track_id) : undefined;
    if (!stage || !t) return [];
    if (stage === 'result' && time(t.closed_at, 0) < cutoff) return [];
    return [{
      trackId: t.id,
      opportunityId: o.id,
      title: o.title,
      url: o.url,
      pile: categoryOf(o.kind),
      stage,
      prizeUsd: o.prize_usd,
      deadline: countdown(o.apply_deadline, now),
      steps: stepsOf(milestones.filter((m) => m.track_id === t.id), now),
      draft: t.draft ?? '',
      resultsAt: t.results_at,
      outcome: stage === 'result' ? { won: o.track_status === 'accepted', prizeUsd: t.prize_won_usd, why: t.loss_reason } : null,
      next: NEXT[stage],
    }];
  });

  const deadlineOf = new Map(opps.map((o) => [o.id, time(o.apply_deadline, Infinity)]));
  const stages = STAGES.map((stage) => {
    const own = cards.filter((c) => c.stage === stage);
    const won = own.filter((c) => c.outcome?.won).length;
    const line = !own.length ? null
      : stage === 'result' ? LINES.pipeline.header.result(won, own.length - won)
      : LINES.pipeline.header[stage](own.length);
    return { stage, cards: sortStage(stage, own, deadlineOf, closedAt), line };
  });
  return { stages, line: cards.length ? null : LINES.screens.pipeline.empty };
}
