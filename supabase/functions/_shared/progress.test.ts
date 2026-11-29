import { describe, expect, it } from 'vitest';
import { progressBody, progressNote } from './progress';

describe('progressBody', () => {
  it('accepts a list request and an apply request', () => {
    expect(progressBody.safeParse({ action: 'list' }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'radar', limit: 10 }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'radar', limit: 500 }).success).toBe(false);
    expect(progressBody.safeParse({
      action: 'apply',
      track_id: '20000000-0000-0000-0000-000000000001',
      project_path: '/Users/bekha/Projects/kiroween-2026',
      steps: [{ title: 'Demo video', done: true, evidence: 'media/demo.mp4' }],
    }).success).toBe(true);
  });

  it('rejects a bad track id, empty steps and a relative project path', () => {
    const base = { action: 'apply', project_path: '/Users/bekha/x', steps: [{ title: 'a', done: true }] };
    expect(progressBody.safeParse({ ...base, track_id: 'nope' }).success).toBe(false);
    expect(progressBody.safeParse({ ...base, track_id: '20000000-0000-0000-0000-000000000001', steps: [] }).success).toBe(false);
    expect(progressBody.safeParse({ ...base, track_id: '20000000-0000-0000-0000-000000000001', project_path: 'x/y' }).success).toBe(false);
  });
});

describe('progressNote', () => {
  it('names what just got done and what is left', () => {
    const note = progressNote('Kiroween 2026', [
      { title: 'Demo video', done: true, changed: true },
      { title: 'Blog post', done: false, changed: false },
      { title: 'Hooks', done: true, changed: false },
    ]);
    expect(note).toBe('Kiroween 2026: готово Demo video. Сделано 2/3, осталось: Blog post');
  });

  it('stays quiet when nothing changed', () => {
    expect(progressNote('X', [{ title: 'a', done: true, changed: false }])).toBeNull();
  });
});
