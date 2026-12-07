// Idea atlas types and pure helpers; no database access here, so components and tests can import it.
/** The owner's track for an idea he keeps. */
export const IDEA_STATUSES = ['spark', 'research', 'building', 'launched', 'shelved'] as const;
/** Plus the scout's states: found and not triaged yet, or dismissed for good. */
export type IdeaStatus = (typeof IDEA_STATUSES)[number] | 'new' | 'dismissed';

export const SOURCE_KINDS = ['design', 'generator', 'components', 'template', 'engine', 'platform'] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

export type Idea = {
  id: string;
  user_id: string | null;
  title: string;
  pitch: string;
  niche: string | null;
  edge: string | null;
  next_step: string | null;
  status: IdeaStatus;
  from_starter: string | null;
  sort: number;
  updated_at: string;
  origin: 'owner' | 'starter' | 'auto';
  source_name: string | null;
  source_url: string | null;
  signal: string | null;
  score: number | null;
  fit: string | null;
  adaptation: string | null;
  donor_url: string | null;
  design_url: string | null;
  reviewed_at: string | null;
};

export type IdeaSource = { id: string; kind: SourceKind; name: string; url: string; note: string; sort: number };

/** Fields the owner writes; the rest is set by the database. */
export type IdeaDraft = Pick<Idea, 'title' | 'pitch' | 'niche' | 'edge' | 'next_step'>;

export const isStarter = (idea: Idea) => idea.user_id === null;
export const isFound = (idea: Idea) => idea.status === 'new';
/** His own list: everything he wrote or took, never untriaged or dismissed finds. */
export const isKept = (idea: Idea) => !isStarter(idea) && idea.status !== 'new' && idea.status !== 'dismissed';

/** Reviewed finds first (they carry the adaptation), then by score. */
export function sortFound(ideas: Idea[]): Idea[] {
  return [...ideas].sort((a, b) => Number(Boolean(b.reviewed_at)) - Number(Boolean(a.reviewed_at)) || (b.score ?? 0) - (a.score ?? 0));
}

/** Only http(s) links reach an href, whatever the database holds. */
export function safeHref(url: string | null): string | undefined {
  if (!url) return undefined;
  try {
    const { protocol } = new URL(url);
    return protocol === 'http:' || protocol === 'https:' ? url : undefined;
  } catch {
    return undefined;
  }
}

/** Empty strings become null so cleared fields stay cleared. */
export function cleanDraft(draft: IdeaDraft): IdeaDraft {
  const orNull = (v: string | null) => (v && v.trim() ? v.trim() : null);
  return { title: draft.title.trim(), pitch: draft.pitch.trim(), niche: orNull(draft.niche), edge: orNull(draft.edge), next_step: orNull(draft.next_step) };
}
