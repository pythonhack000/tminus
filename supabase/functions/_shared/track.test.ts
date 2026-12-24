import { describe, expect, it } from 'vitest';
import { mergeTrack, sameThing } from './track';

const ms = (title: string, due_at: string | null = null) => ({ title, due_at });

describe('sameThing', () => {
  const hack = { title: 'HackTheFashion', org: 'AI Skills Lab', kind: 'hackathon' };
  const job = { title: 'Full-Stack Developer', org: 'Arc (client)', kind: 'job' };

  it('knows an event by its name whoever wrote the letter', () => {
    expect(sameThing(hack, { ...hack, title: ' hackthefashion ', org: 'Devpost', kind: 'other' })).toBe(true);
  });

  it('takes the same job title at another company for another job', () => {
    expect(sameThing(job, { ...job, org: 'Arc (employer listing)' })).toBe(true);
    expect(sameThing(job, { ...job, org: 'Canonical' })).toBe(false);
  });
});

describe('mergeTrack', () => {
  it('creates a track when none exists', () => {
    expect(mergeTrack(null, { status: 'in_progress', milestones: [] }).status).toBe('in_progress');
  });

  it('never moves status backwards', () => {
    expect(mergeTrack({ status: 'drafting', milestones: [] }, { status: 'new', milestones: [] }).status).toBe('drafting');
    expect(mergeTrack({ status: 'submitted', milestones: [] }, { status: 'in_progress', milestones: [] }).status).toBe('submitted');
  });

  it('moves forward', () => {
    expect(mergeTrack({ status: 'want', milestones: [] }, { status: 'submitted', milestones: [] }).status).toBe('submitted');
    expect(mergeTrack({ status: 'in_progress', milestones: [] }, { status: 'submitted', milestones: [] }).status).toBe('submitted');
  });

  it('keeps a final outcome when another final outcome arrives', () => {
    expect(mergeTrack({ status: 'rejected', milestones: [] }, { status: 'accepted', milestones: [] }).status).toBe('rejected');
  });

  it('adds only new milestones', () => {
    const existing = { status: 'in_progress' as const, milestones: [ms('Demo video', '2026-12-04T00:00:00Z')] };
    const incoming = { status: 'in_progress' as const, milestones: [ms('demo video ', '2026-12-04T00:00:00Z'), ms('Blog post')] };
    expect(mergeTrack(existing, incoming).milestonesToAdd).toEqual([ms('Blog post')]);
  });
});
