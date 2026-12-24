import { describe, expect, it } from 'vitest';
import { closeNote, progressBody, progressNote, starterSignal } from './progress';

describe('progressBody', () => {
  it('takes a demand check only with yes within asked', () => {
    expect(progressBody.safeParse({ action: 'idea_demand', query: 'slotly', asked: 5, yes: 3 }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'idea_demand', query: 'slotly', asked: 2, yes: 3 }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_demand', query: 'slotly', asked: -1, yes: 0 }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_demand', query: 'slotly', asked: 5, yes: 3, prices: [120, 200] }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'idea_demand', query: 'slotly', asked: 5, yes: 1, prices: [120, 200] }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_demand', query: 'slotly', asked: 5, yes: 3, prices: [-1] }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_start', query: 'slotly', launch: '2027-01-10T18:00:00+05:00' }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'idea_start', query: 'slotly', launch: 'next week' }).success).toBe(false);
  });

  it('takes a review of a found idea only with an adaptation or a dismissal, and only http links', () => {
    const id = '95000000-0000-0000-0000-000000000001';
    expect(progressBody.safeParse({ action: 'idea_review', id, adaptation: 'Telegram Mini App for Dushanbe barbers' }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'idea_review', id, dismiss: true }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'idea_review', id }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_review', id, adaptation: 'x', donor_url: 'javascript:alert(1)' }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'ideas_pending' }).success).toBe(true);
  });

  it('takes up to three remixed ideas, each one spelled out, and reads the atlas for them', () => {
    const item = {
      title: 'Box queue for car washes', pitch: 'Drivers pick a free box in Telegram.', niche: 'car wash',
      adaptation: '1. Book a box. 2. Washes with 2 to 4 boxes. 3. Queue of 6 cars at 18:00. 4. 150 somoni a month. 5. Admin and booking screens.',
      score: 80, signal: 'Remix: car wash x Cal.com, 34,000 stars', donor_url: 'https://github.com/calcom/cal.com',
    };
    expect(progressBody.safeParse({ action: 'ideas_atlas' }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'idea_remix', items: [item] }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'idea_remix', items: [] }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_remix', items: [item, item, item, item] }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_remix', items: [{ ...item, adaptation: undefined }] }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_remix', items: [{ ...item, donor_url: 'javascript:alert(1)' }] }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_remix', items: [{ ...item, score: 101 }] }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_remix', items: [{ ...item, source_url: 'https://vc.ru/some-post' }] }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'idea_remix', items: [{ ...item, source_url: 'ftp://x' }] }).success).toBe(false);
  });

  it('takes up to two starters, each with the gap, a first step and a level', () => {
    const item = {
      title: 'Lost luggage tracker for Central Asian airports', pitch: 'Report a lost bag in Telegram and watch where it is.',
      niche: 'travel', gap: 'Airlines here answer by phone only; WorldTracer has no consumer front.',
      first_step: 'Ask five people who lost a bag at DYU how they got it back.', level: 'medium',
      source_url: 'https://www.reddit.com/r/travel/some-thread',
    };
    expect(progressBody.safeParse({ action: 'idea_starter', items: [item] }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'idea_starter', items: [] }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_starter', items: [item, item, item] }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_starter', items: [{ ...item, gap: undefined }] }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_starter', items: [{ ...item, level: 'easy' }] }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_starter', items: [{ ...item, source_url: undefined }] }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'idea_starter', items: [{ ...item, source_url: 'javascript:alert(1)' }] }).success).toBe(false);
  });

  it('says how big a starter is in words', () => {
    expect(starterSignal('simple')).toMatch(/^Simple/);
    expect(starterSignal('hard')).toMatch(/^Hard/);
  });

  it('accepts a quick idea with a name and rejects a blank or oversized one', () => {
    expect(progressBody.safeParse({ action: 'idea', title: 'Barber queue', pitch: 'walk-ins', niche: 'barber' }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'idea', title: '   ' }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea', title: 'x'.repeat(121) }).success).toBe(false);
  });

  it('accepts a pick by opportunity id and rejects anything else', () => {
    expect(progressBody.safeParse({ action: 'pick', opportunity_id: '30000000-0000-0000-0000-000000000001' }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'pick', opportunity_id: 'not-an-id' }).success).toBe(false);
  });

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

  it('keeps done steps only when asked', () => {
    const body = { action: 'apply', track_id: '20000000-0000-0000-0000-000000000001', project_path: null, steps: [{ title: 'a', done: false }] };
    const plain = progressBody.parse(body);
    const nightly = progressBody.parse({ ...body, keep_done: true });
    expect(plain.action === 'apply' && plain.keep_done).toBe(false);
    expect(nightly.action === 'apply' && nightly.keep_done).toBe(true);
    expect(plain.action === 'apply' && plain.replace_template).toBe(false);
  });

  it('rejects a bad track id, empty steps and a relative project path', () => {
    const base = { action: 'apply', project_path: '/Users/bekha/x', steps: [{ title: 'a', done: true }] };
    expect(progressBody.safeParse({ ...base, track_id: 'nope' }).success).toBe(false);
    expect(progressBody.safeParse({ ...base, track_id: '20000000-0000-0000-0000-000000000001', steps: [] }).success).toBe(false);
    expect(progressBody.safeParse({ ...base, track_id: '20000000-0000-0000-0000-000000000001', project_path: 'x/y' }).success).toBe(false);
  });
});

describe('atlas', () => {
  it('takes a project with only what changed and refuses a path or a script link', () => {
    const send = (item: object) => progressBody.safeParse({ action: 'atlas', items: [item] }).success;
    expect(send({ project: 'reddit-daily.crumple', next: 'Ответить судьям', blocker: '' })).toBe(true);
    expect(send({ project: '../etc' })).toBe(false);
    expect(send({ project: 'kiosk', live: 'javascript:alert(1)' })).toBe(false);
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

  it('sends the new plan with step deadlines when an agent adds open steps', () => {
    const note = progressNote('Cloud9', [
      { title: 'Rules read and plan', done: true, changed: false },
      { title: 'Working MVP', done: false, changed: true, due: '2026-12-08T07:00:00Z' },
      { title: 'Demo video', done: false, changed: true, due: null },
    ]);
    expect(note).toBe('Cloud9: новый план\n- Working MVP, до 8 декабря, 12:00\n- Demo video\nСделано 1/3');
  });

  it('stays quiet when nothing changed', () => {
    expect(progressNote('X', [{ title: 'a', done: true, changed: false }])).toBeNull();
  });
});

describe('close', () => {
  const id = '20000000-0000-0000-0000-000000000001';
  it('accepts submitted with a results date and dropped without one, nothing else', () => {
    expect(progressBody.safeParse({ action: 'close', track_id: id, outcome: 'submitted', results_at: '2027-02-15T12:00:00Z', note: 'gallery' }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'close', track_id: id, outcome: 'dropped' }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'close', track_id: id, outcome: 'won', prize_usd: 1500, award: '2nd place' }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'close', track_id: id, outcome: 'won', prize_usd: -5 }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'close', track_id: id, outcome: 'champion' }).success).toBe(false);
  });

  it('tells him what happened in one line', () => {
    expect(closeNote('Kiroween 2026', 'submitted', '2027-02-15T07:00:00Z', null)).toBe('Kiroween 2026: сдано, ждём результатов. Объявят 15 февраля, 12:00');
    expect(closeNote('Kiroween 2026', 'submitted', null, null)).toBe('Kiroween 2026: сдано, ждём результатов. Дата объявления не найдена');
    expect(closeNote('Cloud9', 'dropped', null, 'Demo video')).toBe('Cloud9: брошено. Слился на шаге «Demo video»');
    expect(closeNote('Codegeist 2026', 'won', null, null, 1500, '2nd place')).toBe('Codegeist 2026: ВЫИГРАЛ. 2nd place, $1,500');
    expect(closeNote('Codegeist 2026', 'won', null, null, null, null)).toBe('Codegeist 2026: ВЫИГРАЛ');
    expect(closeNote('Codegeist 2026', 'lost', null, null)).toBe('Codegeist 2026: не прошёл. Записано в счёт');
  });
});

describe('projects', () => {
  const id = '20000000-0000-0000-0000-000000000001';
  it('accepts named project links and an optional public flag', () => {
    expect(progressBody.safeParse({ action: 'projects', track_id: id, projects: [{ name: 'Ripple', url: 'https://devpost.com/software/ripple' }] }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'projects', track_id: id, public: false }).success).toBe(true);
  });
  it('accepts a project with a one-line summary and no link', () => {
    expect(progressBody.safeParse({ action: 'projects', track_id: id, projects: [{ name: 'Ripple', summary: 'Maps what breaks when someone leaves' }] }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'projects', track_id: id, projects: [{ name: 'x', summary: 'y'.repeat(200) }] }).success).toBe(false);
  });

  it('refuses links that are not http(s)', () => {
    expect(progressBody.safeParse({ action: 'projects', track_id: id, projects: [{ name: 'x', url: 'javascript:alert(1)' }] }).success).toBe(false);
  });
});

describe('Russian atlas text', () => {
  const id = '3d0ac189-b724-4d65-a4a0-014aeaff087b';

  it('accepts a translation and refuses unknown or empty ones', () => {
    expect(progressBody.safeParse({ action: 'idea_ru', items: [{ id, ru: { title: 'Запись в салон', pitch: 'Без комиссии' } }] }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'idea_ru', items: [{ id, ru: {} }] }).success).toBe(false);
    expect(progressBody.safeParse({ action: 'idea_ru', items: [{ id, ru: { tittle: 'x' } }] }).success).toBe(false);
  });

  it('lets new starters carry their Russian text', () => {
    const starter = { title: 'Booking', pitch: 'p', niche: 'n', gap: 'g', first_step: 's', level: 'simple', ru: { title: 'Запись' } };
    expect(progressBody.safeParse({ action: 'idea_starter', items: [starter] }).success).toBe(true);
    expect(progressBody.safeParse({ action: 'ideas_ru_pending' }).success).toBe(true);
  });
});
