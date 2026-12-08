import { describe, expect, it } from 'vitest';
import { effectiveDeadline, normalizeUrl, opportunityInput } from './opportunity';

const base = { kind: 'hackathon', title: 'Kiroween', url: 'https://kiroween.devpost.com', apply_deadline: '2026-12-05T03:00:00+05:00' };

describe('normalizeUrl', () => {
  it('strips tracking, hash, trailing slash and www, forces https', () => {
    expect(normalizeUrl('http://www.Devpost.com/x/?utm_source=a#top')).toBe('https://devpost.com/x');
  });
  it('keeps meaningful query params', () => {
    expect(normalizeUrl('https://example.com/p?id=7&utm_medium=x&ref=tw')).toBe('https://example.com/p?id=7');
  });
  it('treats the bare host and root slash as the same', () => {
    expect(normalizeUrl('https://example.com/')).toBe(normalizeUrl('https://example.com'));
  });
});

describe('opportunityInput', () => {
  it('accepts a valid item and a null deadline', () => {
    expect(opportunityInput.safeParse(base).success).toBe(true);
    expect(opportunityInput.safeParse({ ...base, apply_deadline: null }).success).toBe(true);
  });
  it('rejects a missing title', () => {
    expect(opportunityInput.safeParse({ ...base, title: undefined }).success).toBe(false);
  });
  it('rejects a bad kind', () => {
    expect(opportunityInput.safeParse({ ...base, kind: 'party' }).success).toBe(false);
  });
  it('rejects a non-ISO deadline', () => {
    expect(opportunityInput.safeParse({ ...base, apply_deadline: 'next friday' }).success).toBe(false);
  });
  it('rejects a verdict without a reason', () => {
    expect(opportunityInput.safeParse({ ...base, verdict: 'yes' }).success).toBe(false);
    expect(opportunityInput.safeParse({ ...base, verdict: 'yes', reason: 'open worldwide' }).success).toBe(true);
  });
});

describe('opportunityInput requirements', () => {
  it('treats null requirement fields as unknown and drops them', () => {
    const parsed = opportunityInput.parse({
      ...base,
      requirements: { citizenships_allowed: null, citizenships_excluded: ['ru'], min_year: null, age_max: null, students_only: true },
    });
    expect(parsed.requirements).toEqual({ citizenships_excluded: ['RU'], students_only: true });
  });
  it('accepts null requirements as none given', () => {
    const parsed = opportunityInput.parse({ ...base, requirements: null });
    expect(parsed).not.toHaveProperty('requirements');
  });
  it('still rejects a wrong type', () => {
    expect(opportunityInput.safeParse({ ...base, requirements: { min_year: 'soon' } }).success).toBe(false);
  });
});

describe('opportunityInput on the update path', () => {
  it('adds no defaults that would overwrite stored values', () => {
    const parsed = opportunityInput.parse({ kind: 'job', title: 'x', url: 'https://x.dev' });
    expect(parsed).not.toHaveProperty('requirements');
    expect(parsed).not.toHaveProperty('status');
  });
});

describe('effectiveDeadline', () => {
  it('uses the override when the key is present, even as null', () => {
    expect(effectiveDeadline({ apply_deadline: null }, '2026-12-01T00:00:00Z')).toBeNull();
    expect(effectiveDeadline({ apply_deadline: '2026-12-05T00:00:00Z' }, '2026-12-01T00:00:00Z')).toBe('2026-12-05T00:00:00Z');
  });
  it('falls back to the catalogue when the key is missing', () => {
    expect(effectiveDeadline({}, '2026-12-01T00:00:00Z')).toBe('2026-12-01T00:00:00Z');
  });
});

describe('notifyBody', () => {
  it('accepts a short plain message', async () => {
    const { notifyBody } = await import('./opportunity');
    expect(notifyBody.safeParse({ text: 'Scan done: 4 internships, 2 schools.' }).success).toBe(true);
  });
  it('rejects empty and oversized messages', async () => {
    const { notifyBody } = await import('./opportunity');
    expect(notifyBody.safeParse({ text: '  ' }).success).toBe(false);
    expect(notifyBody.safeParse({ text: 'x'.repeat(3001) }).success).toBe(false);
  });
});
