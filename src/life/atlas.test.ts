import { describe, expect, it } from 'vitest';
import type { Idea } from '../lib/ideaModel';
import { buildIdeas } from './atlas';
import type { Note } from './model';
import { LINES } from './voice';

const now = new Date('2026-12-22T06:00:00Z');
const idea = (id: string, over: Partial<Idea> = {}): Idea => ({
  id, user_id: 'me', title: id, pitch: '', niche: null, edge: null, next_step: null, status: 'spark', from_starter: null, sort: 0,
  updated_at: '2026-12-10T00:00:00Z', origin: 'owner', source_name: null, source_url: null, signal: null, score: null, fit: null,
  adaptation: null, donor_url: null, design_url: null, reviewed_at: null, owners_asked: 0, owners_yes: 0, yes_prices: [],
  opportunity_id: null, ...over,
});
const note = (id: string, over: Partial<Note> = {}): Note => ({
  id, kind: 'voice', body: id, project: 'общее', transcribed: true, duration_s: 20, idea_id: null, routed_by: null, routed_word: null, photo_path: null, sorted_at: null, note_deeds: [], created_at: '2026-12-21T09:00:00Z', ...over,
});

describe('buildIdeas', () => {
  it('keeps raw notes in the inbox, his ideas in the atlas and scout finds apart', () => {
    const screen = buildIdeas(
      [note('raw'), note('kept', { idea_id: 'barber' })],
      [idea('barber'), idea('starter', { user_id: null, origin: 'starter' }), idea('found', { status: 'new', origin: 'auto' }), idea('dead', { status: 'dismissed' })],
      now,
    );
    expect(screen.inbox.map((n) => n.id)).toEqual(['raw']);
    expect(screen.ideas.map((i) => [i.id, i.notes])).toEqual([['barber', 1]]);
    expect(screen.found.map((i) => i.id)).toEqual(['found']);
  });

  it('calls out the third note about the same idea before anything else', () => {
    const notes = ['a', 'b', 'c'].map((id) => note(id, { idea_id: 'barber' }));
    expect(buildIdeas(notes, [idea('barber', { title: 'Очередь в барбершоп' })], now).line).toBe(LINES.ideas.repeat('Очередь в барбершоп', 3));
  });

  it('notices voice notes recorded after midnight in Dushanbe', () => {
    const late = note('late', { created_at: '2026-12-20T21:30:00Z' });
    expect(buildIdeas([late], [idea('x')], now).line).toBe(LINES.ideas.night(1));
  });

  it('speaks up when the atlas and the inbox are both empty', () => {
    expect(buildIdeas([], [], now).line).toBe(LINES.ideas.atlasEmpty);
  });
});
