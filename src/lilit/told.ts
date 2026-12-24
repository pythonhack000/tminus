import type { Told } from '../../supabase/functions/_shared/inbox';
import type { Made } from '../../supabase/functions/_shared/tell';
import { LINES } from '../life/voice';

export type Place = { tab: string; seg?: string; id?: string; open?: boolean };
/** One line of what she made of it. Without `deed` there is nothing to take back. */
export type Row = { key: string; icon: string; name: string; where: string; to: Place; deed?: string; undone: boolean };

const ICON: Record<Made['kind'], string> = { task: 'now', done: 'check', step: 'deck', income: 'money', invest: 'growth', idea: 'ideas', post: 'content' };

function placeOf(d: Made, oppOf: (trackId: string) => string | undefined): Place {
  if (d.kind === 'step') return { tab: 'opps', seg: 'pipe', id: oppOf(d.facts.track ?? ''), open: true };
  if (d.kind === 'income' || d.kind === 'invest') return { tab: 'money', seg: d.kind };
  if (d.kind === 'idea') return { tab: 'ideas', seg: 'atlas', id: d.ref, open: true };
  return { tab: d.kind === 'post' ? 'content' : 'now' };
}

/** Everything that came of one note, in the order he said it, and last the project the note itself went to. */
export function rowsOf(told: Told, today: string, oppOf: (trackId: string) => string | undefined): Row[] {
  const rows = told.deeds.map((d): Row => ({
    key: d.id, icon: ICON[d.kind], name: d.title, where: LINES.tell.where(d, today), to: placeOf(d, oppOf), deed: d.id, undone: d.undone,
  }));
  const { filed } = told;
  return filed ? [...rows, { key: filed.ideaId, icon: 'ideas', name: filed.title, where: 'запись легла в проект', to: { tab: 'ideas', seg: 'atlas', id: filed.ideaId, open: true }, undone: false }] : rows;
}
