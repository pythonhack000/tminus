// Idea atlas types and pure helpers; no database access here, so components and tests can import it.
export const IDEA_STATUSES = ['spark', 'research', 'building', 'launched', 'shelved'] as const;
export type IdeaStatus = (typeof IDEA_STATUSES)[number];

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
};

export type IdeaSource = { id: string; kind: SourceKind; name: string; url: string; note: string; sort: number };

/** Fields the owner writes; the rest is set by the database. */
export type IdeaDraft = Pick<Idea, 'title' | 'pitch' | 'niche' | 'edge' | 'next_step'>;

export const isStarter = (idea: Idea) => idea.user_id === null;

/** Empty strings become null so cleared fields stay cleared. */
export function cleanDraft(draft: IdeaDraft): IdeaDraft {
  const orNull = (v: string | null) => (v && v.trim() ? v.trim() : null);
  return { title: draft.title.trim(), pitch: draft.pitch.trim(), niche: orNull(draft.niche), edge: orNull(draft.edge), next_step: orNull(draft.next_step) };
}
