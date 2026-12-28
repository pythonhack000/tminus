import type { Brief } from '../../supabase/functions/_shared/opportunity';
export type OppKind = 'hackathon' | 'job' | 'internship' | 'summer_school' | 'fellowship' | 'conference' | 'course' | 'credits' | 'other' | 'product';
export type TrackStatus = 'new' | 'want' | 'skip' | 'drafting' | 'ready' | 'submitted' | 'in_progress' | 'accepted' | 'rejected' | 'done' | 'dropped';
export type Verdict = 'yes' | 'maybe' | 'no';

export type MyOpportunity = {
  id: string;
  kind: OppKind;
  title: string;
  org: string | null;
  url: string;
  summary: string | null;
  location_country: string | null;
  mode: 'online' | 'onsite' | 'hybrid' | null;
  apply_deadline: string | null;
  starts_at: string | null;
  ends_at: string | null;
  funding: 'fully_funded' | 'partial' | 'free' | 'paid' | null;
  cost_estimate_usd: number | null;
  prize_usd: number | null;
  requirements: Record<string, unknown>;
  status: 'open' | 'closed' | 'unknown';
  discovered_at: string;
  verdict: Verdict | null;
  reason: string | null;
  track_id: string | null;
  track_status: TrackStatus;
  project_path?: string | null;
  participants?: number | null;
  cover?: string | null;
  brief?: Brief | null;
  themes?: string[] | null;
  checked_at?: string | null;
};

export type Milestone = {
  id: string;
  track_id: string;
  title: string;
  due_at: string | null;
  done_at: string | null;
  sort: number;
  evidence?: string | null;
  source?: 'manual' | 'rules' | 'check';
  /** t: the step as an order in Russian, n: the detail. Null until the server has written it. */
  ru?: { t: string; n?: string } | null;
};

export type OppFilter = { kinds?: OppKind[]; showIneligible?: boolean };

/** Statuses that live on the Mission board and get reminders. */
export const ACTIVE_STATUSES: TrackStatus[] = ['want', 'drafting', 'ready', 'submitted', 'in_progress'];
