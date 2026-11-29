import { z } from 'zod';
import { opportunityInput } from './opportunity.ts';

export const TRACK_STATUSES = ['new', 'want', 'skip', 'drafting', 'ready', 'submitted', 'in_progress', 'accepted', 'rejected', 'done'] as const;
export type TrackStatus = (typeof TRACK_STATUSES)[number];

/** Forward order of a track. Equal rank never replaces the existing status. */
export const STATUS_RANK: Record<TrackStatus, number> = {
  new: 0, skip: 1, want: 2, drafting: 3, ready: 4, in_progress: 5, submitted: 6, accepted: 7, rejected: 7, done: 8,
};

export const milestoneInput = z.object({
  title: z.string().trim().min(1).max(200),
  due_at: z.iso.datetime({ offset: true }).nullable().default(null),
});
export type MilestoneInput = z.infer<typeof milestoneInput>;

export const ingestTrackBody = z.object({
  opportunity: opportunityInput,
  status: z.enum(TRACK_STATUSES),
  milestones: z.array(milestoneInput).max(50).default([]),
});

type TrackState = { status: TrackStatus; milestones: MilestoneInput[] };

const milestoneKey = (m: MilestoneInput) =>
  `${m.title.trim().toLowerCase()}|${m.due_at ? new Date(m.due_at).toISOString() : ''}`;

export function mergeTrack(existing: TrackState | null, incoming: TrackState): { status: TrackStatus; milestonesToAdd: MilestoneInput[] } {
  if (!existing) return { status: incoming.status, milestonesToAdd: incoming.milestones };
  const status = STATUS_RANK[incoming.status] > STATUS_RANK[existing.status] ? incoming.status : existing.status;
  const known = new Set(existing.milestones.map(milestoneKey));
  const milestonesToAdd = incoming.milestones.filter((m) => !known.has(milestoneKey(m)));
  return { status, milestonesToAdd };
}
