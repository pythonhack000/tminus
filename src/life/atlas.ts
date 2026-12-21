import { ideaText, isFound, isKept, type Idea } from '../lib/ideaModel';
import type { Note } from './model';
import { LINES } from './voice';

export type AtlasIdea = {
  id: string;
  title: string;
  pitch: string;
  status: 'new' | 'spark' | 'research' | 'building' | 'launched' | 'shelved';
  origin: Idea['origin'];
  notes: number;
  lastNoteAt: string | null;
  ownersAsked: number;
  ownersYes: number;
  opportunityId: string | null;
};

export type IdeasScreen = { inbox: Note[]; ideas: AtlasIdea[]; found: AtlasIdea[]; line: string };

const WEEK = 7 * 24 * 3600 * 1000;
const REPEAT_AT = 3;
const NIGHT_END_HOUR = 5;

const hourInDushanbe = (iso: string) =>
  Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dushanbe', hour: '2-digit', hourCycle: 'h23' }).format(new Date(iso)));

function toAtlas(idea: Idea, notes: Note[]): AtlasIdea {
  const own = notes.filter((n) => n.idea_id === idea.id);
  const text = ideaText(idea, 'ru');
  return {
    id: idea.id, title: text.title, pitch: text.pitch, status: idea.status as AtlasIdea['status'], origin: idea.origin,
    notes: own.length, lastNoteAt: own[0]?.created_at ?? null,
    ownersAsked: idea.owners_asked, ownersYes: idea.owners_yes, opportunityId: idea.opportunity_id,
  };
}

/** The ideas tab: raw notes on top, his atlas under them, and what the scout found waiting for a yes or no. */
export function buildIdeas(notes: Note[], ideas: Idea[], now: Date): IdeasScreen {
  const kept = ideas.filter(isKept).map((i) => toAtlas(i, notes));
  const lastActivity = (a: AtlasIdea) => Math.max(a.lastNoteAt ? Date.parse(a.lastNoteAt) : 0, Date.parse(ideas.find((i) => i.id === a.id)?.updated_at ?? '') || 0);
  kept.sort((a, b) => lastActivity(b) - lastActivity(a));
  const found = ideas.filter((i) => isFound(i) && i.user_id !== null).map((i) => toAtlas(i, notes));

  const week = notes.filter((n) => now.getTime() - Date.parse(n.created_at) < WEEK);
  const night = week.filter((n) => n.kind === 'voice' && hourInDushanbe(n.created_at) < NIGHT_END_HOUR).length;
  const repeated = kept
    .map((a) => ({ a, n: week.filter((n) => n.idea_id === a.id).length }))
    .sort((x, y) => y.n - x.n)[0];
  const inbox = notes.filter((n) => !n.idea_id);

  const line = repeated && repeated.n >= REPEAT_AT ? LINES.ideas.repeat(repeated.a.title, repeated.n)
    : night ? LINES.ideas.night(night)
    : found.length ? LINES.ideas.found(found.length)
    : !kept.length && !inbox.length ? LINES.ideas.atlasEmpty
    : !inbox.length ? LINES.ideas.inboxEmpty
    : '';
  return { inbox, ideas: kept, found, line };
}
