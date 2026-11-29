import { describe, expect, it } from 'vitest';
import { normalizeUrl, opportunityInput } from './opportunity';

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
