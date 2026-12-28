import { describe, expect, it } from 'vitest';
import { knownAs, mergeTrack, sameThing } from './track';

const ms = (title: string, due_at: string | null = null) => ({ title, due_at });

describe('sameThing', () => {
  const hack = { title: 'HackTheFashion', org: 'AI Skills Lab', kind: 'hackathon' };
  const job = { title: 'Full-Stack Developer', org: 'Arc (client)', kind: 'job' };

  it('knows an event by its name whoever wrote the letter', () => {
    expect(sameThing(hack, { ...hack, title: ' hackthefashion ', org: 'Devpost', kind: 'other' })).toBe(true);
    expect(sameThing({ ...hack, kind: 'other' }, { ...hack, org: 'Devpost' })).toBe(false);
    expect(sameThing({ ...hack, kind: 'other', org: null }, { ...hack, org: null })).toBe(false);
  });

  it('knows an event under every spelling of its name, and another year for another event', () => {
    const same = (a: string, b: string) => sameThing({ ...hack, title: a }, { ...hack, title: b, org: 'Devpost' });
    expect(same("HackTheFashion Global'26", 'HackTheFashion Global 26')).toBe(true);
    expect(same('Open Agentic Web Challenge', 'Open Agentic Web Challenge 2026-27')).toBe(true);
    expect(same('Reddit Game of the Day Hackathon', "Reddit's Game of the Day")).toBe(true);
    expect(same('Codegeist 2026 (Atlassian Forge hackathon)', 'Codegeist 2026')).toBe(true);
    expect(same('Kiroween 2026', 'Kiroween 2027')).toBe(false);
    expect(same('Santa 2026 - The Elf Calculator', 'Santa 2026')).toBe(false);
    expect(same('Hackathon 2026', 'Hackathon 2027')).toBe(false);
  });

  it('takes the same job title at another company for another job', () => {
    expect(sameThing(job, { ...job, org: 'Arc (employer listing)' })).toBe(true);
    expect(sameThing(job, { ...job, org: 'Canonical' })).toBe(false);
    expect(sameThing({ ...job, kind: 'internship' }, { ...job, kind: 'internship', org: 'Canonical' })).toBe(false);
  });

  it('knows a programme its organiser writes in two ways, and never two openings of one company for one', () => {
    const same = (a: string, b: string, kind = 'fellowship', org = 'Same Org') => sameThing({ title: a, org: 'Same Foundation', kind }, { title: b, org, kind });
    expect(same('PyCon US 2027 (Travel Grants)', 'PyCon US 2027 travel grants')).toBe(true);
    expect(same('Heidelberg Laureate Forum 2027', 'Heidelberg Laureate Forum 2027 (young researchers)')).toBe(true);
    expect(same('Stipendium Hungaricum 2027/2028', 'Stipendium Hungaricum 2027/28')).toBe(true);
    expect(same('Neuromatch Academy 2027: Deep Learning', 'Neuromatch Academy: Deep Learning 2027')).toBe(true);
    expect(same('Summer School 2027', 'Summer School 2027', 'summer_school', 'Other University')).toBe(false);
    expect(same('WorldQuant BRAIN', 'WorldQuant BRAIN International Quant Championship 2027', 'other')).toBe(false);
    expect(same('PyCon US 2026', 'PyCon US 2027', 'conference')).toBe(false);
    expect(same('Software Engineer Internship (London)', 'Software Engineer Internship (Hong Kong)', 'internship')).toBe(false);
  });

  it('touches no track when two fit, unless the address says which', () => {
    const mine = [{ ...hack, url: 'https://a.example' }, { ...hack, url: 'https://b.example' }];
    expect(knownAs(mine, hack, 'https://c.example')).toBeUndefined();
    expect(knownAs(mine, hack, 'https://b.example')).toBe(mine[1]);
    expect(knownAs(mine.slice(0, 1), hack, 'https://c.example')).toBe(mine[0]);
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
