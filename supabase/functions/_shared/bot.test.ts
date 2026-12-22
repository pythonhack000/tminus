import { describe, expect, it } from 'vitest';
import { categoryOf, parseUpdate, radarDetail, radarPage, rankRadar, statusMessage, stepsMessage, type BotTrack } from './bot';

const OWNER = 555;
const NOW = new Date('2026-11-29T12:00:00Z');
const cb = (data: string, chat = OWNER) => ({ callback_query: { id: 'cb1', data, message: { chat: { id: chat }, message_id: 7 } } });

describe('parseUpdate', () => {
  it('reads commands from the owner', () => {
    expect(parseUpdate({ message: { message_id: 1, chat: { id: OWNER }, text: '/radar' } }, OWNER)).toEqual({ kind: 'command', name: 'radar' });
    expect(parseUpdate({ message: { message_id: 1, chat: { id: OWNER }, text: '/status@hackbekha_bot' } }, OWNER)).toEqual({ kind: 'command', name: 'status' });
  });

  it('keeps the message a note answers and when it was sent', () => {
    const reply = { message_id: 9, chat: { id: OWNER }, date: 1_766_400_000, text: 'Лилит', reply_to_message: { message_id: 5 } };
    expect(parseUpdate({ message: reply }, OWNER)).toMatchObject({
      kind: 'note', incoming: { text: 'Лилит', replyTo: 5, at: new Date(1_766_400_000_000) },
    });
  });

  it('turns a reaction he puts on a message into a move, and ignores one taken back or from elsewhere', () => {
    const react = (chat: number, reactions: unknown[]) => ({ message_reaction: { chat: { id: chat }, message_id: 12, new_reaction: reactions } });
    expect(parseUpdate(react(OWNER, [{ type: 'emoji', emoji: '👍' }]), OWNER)).toEqual({ kind: 'reaction', messageId: 12 });
    expect(parseUpdate(react(OWNER, []), OWNER)).toEqual({ kind: 'ignore' });
    expect(parseUpdate(react(999, [{ type: 'emoji', emoji: '👍' }]), OWNER)).toEqual({ kind: 'ignore' });
    expect(parseUpdate({ message_reaction: { chat: { id: OWNER }, message_id: 12 } }, OWNER)).toEqual({ kind: 'ignore' });
  });

  it('treats unknown commands as help', () => {
    expect(parseUpdate({ message: { message_id: 1, chat: { id: OWNER }, text: '/привет' } }, OWNER)).toEqual({ kind: 'command', name: 'help' });
    expect(parseUpdate({ message: { message_id: 2, chat: { id: OWNER }, text: '/lilit' } }, OWNER)).toEqual({ kind: 'command', name: 'lilit' });
  });

  it('files plain text, voice notes and photos as notes', () => {
    expect(parseUpdate({ message: { message_id: 2, chat: { id: OWNER }, text: 'бот для барберов' } }, OWNER))
      .toMatchObject({ kind: 'note', incoming: { kind: 'text', text: 'бот для барберов' } });
    expect(parseUpdate({ message: { message_id: 3, chat: { id: OWNER }, voice: { file_id: 'v', duration: 5 } } }, OWNER))
      .toMatchObject({ kind: 'note', incoming: { kind: 'voice', fileId: 'v' } });
    expect(parseUpdate({ message: { message_id: 4, chat: { id: 999 }, voice: { file_id: 'v', duration: 5 } } }, OWNER))
      .toEqual({ kind: 'ignore' });
  });

  it('reads button presses with the page they came from', () => {
    expect(parseUpdate(cb('in:10000000-0000-0000-0000-000000000001:3:job'), OWNER)).toEqual({
      kind: 'callback', op: 'in', id: '10000000-0000-0000-0000-000000000001', page: 3, cat: 'job', callbackId: 'cb1', messageId: 7,
    });
    expect(parseUpdate(cb('pg:2:school'), OWNER)).toMatchObject({ op: 'pg', id: '2', page: 2, cat: 'school' });
    expect(parseUpdate(cb('tick:m1'), OWNER)).toMatchObject({ op: 'tick', id: 'm1', page: 0, cat: 'all' });
  });

  it('ignores everyone except the owner', () => {
    expect(parseUpdate({ message: { message_id: 1, chat: { id: 999 }, text: '/radar' } }, OWNER)).toEqual({ kind: 'ignore' });
    expect(parseUpdate(cb('in:abc:0', 999), OWNER)).toEqual({ kind: 'ignore' });
  });

  it('ignores malformed button data', () => {
    expect(parseUpdate(cb('drop table'), OWNER)).toEqual({ kind: 'ignore' });
    expect(parseUpdate(cb('pg:-1'), OWNER)).toEqual({ kind: 'ignore' });
    expect(parseUpdate(cb('pg:0:drop'), OWNER)).toEqual({ kind: 'ignore' });
  });
});

const find = (id: string, extra = {}) => ({
  id, kind: 'hackathon', title: `Hack ${id}`, url: `https://h.dev/${id}`, summary: null, apply_deadline: '2026-12-10T00:00:00Z',
  prize_usd: 5000, funding: null, participants: 900, themes: ['Web'], requirements: {}, verdict: 'maybe', reason: 'requirements not verified',
  ...extra,
});
const twelve = rankRadar(Array.from({ length: 12 }, (_, i) => find(`h${String(i).padStart(2, '0')}`)), NOW);

describe('rankRadar', () => {
  it('orders by tier first, then by the nearest deadline', () => {
    const ranked = rankRadar([
      find('c', { prize_usd: null, participants: null, themes: [] }),
      find('s', { prize_usd: 60000, participants: 1000, verdict: 'yes', themes: ['Machine Learning/AI'] }),
      find('b2', { apply_deadline: '2026-12-20T00:00:00Z' }),
      find('b1', { apply_deadline: '2026-12-12T00:00:00Z' }),
    ], NOW);
    expect(ranked.map((r) => [r.item.id, r.tier.tier])).toEqual([['s', 'S'], ['b1', 'B'], ['b2', 'B'], ['c', 'C']]);
  });
});

describe('categoryOf', () => {
  it('groups kinds into tabs', () => {
    expect(['hackathon', 'job', 'internship', 'summer_school', 'course', 'fellowship', 'conference', 'other'].map(categoryOf))
      .toEqual(['hack', 'job', 'intern', 'school', 'school', 'grant', 'grant', 'grant']);
  });
});

describe('radarPage', () => {
  it('shows five numbered finds per page with open buttons and paging', () => {
    const { text, keyboard: withTabs } = radarPage(twelve, 0, NOW);
    const keyboard = withTabs.slice(2);
    expect(text).toBe([
      '<b>Radar: все</b>, 12 находок, стр. 1/3',
      '',
      '<b>1.</b> [B] <b>Hack h00</b>',
      '      $5k, 900 участников, 10д 12ч',
      '<b>2.</b> [B] <b>Hack h01</b>',
      '      $5k, 900 участников, 10д 12ч',
      '<b>3.</b> [B] <b>Hack h02</b>',
      '      $5k, 900 участников, 10д 12ч',
      '<b>4.</b> [B] <b>Hack h03</b>',
      '      $5k, 900 участников, 10д 12ч',
      '<b>5.</b> [B] <b>Hack h04</b>',
      '      $5k, 900 участников, 10д 12ч',
      '',
      'Нажми номер, чтобы открыть.',
    ].join('\n'));
    expect(keyboard[0].map((b) => [b.text, b.callback_data])).toEqual([
      ['1', 'op:h00:0:all'], ['2', 'op:h01:0:all'], ['3', 'op:h02:0:all'], ['4', 'op:h03:0:all'], ['5', 'op:h04:0:all'],
    ]);
    expect(keyboard[1].map((b) => [b.text, b.callback_data])).toEqual([['·', 'pg:0:all'], ['1/3', 'pg:0:all'], ['›', 'pg:1:all']]);
  });

  it('numbers continue on later pages and the last page has no next', () => {
    const { text, keyboard: withTabs } = radarPage(twelve, 2, NOW);
    const keyboard = withTabs.slice(2);
    expect(text).toContain('<b>11.</b> [B] <b>Hack h10</b>');
    expect(keyboard[0].map((b) => b.text)).toEqual(['11', '12']);
    expect(keyboard[1].map((b) => [b.text, b.callback_data])).toEqual([['‹', 'pg:1:all'], ['3/3', 'pg:2:all'], ['·', 'pg:2:all']]);
  });

  it('clamps a page past the end after items were removed', () => {
    expect(radarPage(twelve.slice(0, 5), 4, NOW).text).toContain('стр. 1/1');
  });

  it('escapes html in titles', () => {
    expect(radarPage(rankRadar([find('x', { title: 'A <b> & C' })], NOW), 0, NOW).text).toContain('<b>A &lt;b&gt; &amp; C</b>');
  });

  it('says when radar is empty', () => {
    expect(radarPage([], 0, NOW)).toEqual({ text: 'Radar пуст. Новое появится после утреннего скана.', keyboard: [] });
  });

  it('has category tabs with counts and filters by the chosen one', () => {
    const mixed = rankRadar([
      find('h1'), find('h2'),
      find('j1', { kind: 'job' }),
      find('s1', { kind: 'summer_school' }), find('c1', { kind: 'course' }),
      find('i1', { kind: 'internship' }),
      find('f1', { kind: 'fellowship' }),
    ], NOW);
    const all = radarPage(mixed, 0, NOW);
    expect(all.keyboard.slice(0, 2).flat().map((b) => [b.text, b.callback_data])).toEqual([
      ['• Все 7', 'pg:0:all'], ['Хакатоны 2', 'pg:0:hack'], ['Работа 1', 'pg:0:job'],
      ['Стажировки 1', 'pg:0:intern'], ['Школы 2', 'pg:0:school'], ['Гранты 1', 'pg:0:grant'],
    ]);
    const schools = radarPage(mixed, 0, NOW, 'school');
    expect(schools.text).toContain('<b>Radar: школы и курсы</b>, 2 находки');
    expect(schools.text).not.toContain('Hack h1');
    expect(schools.keyboard[1].find((b) => b.callback_data === 'pg:0:school')?.text).toBe('• Школы 2');
    expect(schools.keyboard[2].map((b) => b.callback_data)).toEqual(['op:s1:0:school', 'op:c1:0:school']);
  });

  it('says when a category is empty and keeps the tabs', () => {
    const page = radarPage(rankRadar([find('h1')], NOW), 0, NOW, 'job');
    expect(page.text).toBe('<b>Radar: работа</b>\n\nВ этой вкладке пока пусто. Разведчик ищет по средам и воскресеньям.');
    expect(page.keyboard).toHaveLength(2);
  });
});

describe('radarDetail', () => {
  it('shows the full card with join, skip, open and back to the same page', () => {
    const [r] = rankRadar([find('a', {
      prize_usd: 30000, participants: 1200, themes: ['Machine Learning/AI', 'Mobile'], summary: 'Build hybrid AI apps.',
      requirements: { citizenships_excluded: ['IR'] },
    })], NOW);
    const { text, keyboard } = radarDetail(r, 2, NOW, 'hack');
    expect(text).toBe([
      '<b>[A] Hack a</b>',
      'Хакатон',
      '',
      'Build hybrid AI apps.',
      '',
      '<b>Темы:</b> Machine Learning/AI, Mobile',
      '<b>Приз:</b> $30k',
      '<b>Участников:</b> 1.2k',
      '<b>Дедлайн:</b> 10 DEC 05:00, осталось 10д 12ч',
      '<b>Требования:</b> Кроме: IR',
      '<b>Допуск:</b> maybe, requirements not verified',
      '',
      '<i>Почему A: приз $30k, $25 на участника, твой стек: Machine Learning/AI, Mobile</i>',
    ].join('\n'));
    expect(keyboard).toEqual([
      [{ text: 'Участвую', callback_data: 'in:a:2:hack' }, { text: 'Скип', callback_data: 'skip:a:2:hack' }],
      [{ text: 'Открыть страницу', url: 'https://h.dev/a' }],
      [{ text: '‹ К списку', callback_data: 'pg:2:hack' }],
    ]);
  });
});

describe('statusMessage', () => {
  const track: BotTrack = {
    id: 't1', title: 'Kiroween 2026', status: 'in_progress', apply_deadline: '2026-12-04T22:00:00Z', checked_at: '2026-11-29T06:00:00Z',
    milestones: [
      { id: 'm1', title: 'Page 100 hooks', done_at: '2026-11-28T00:00:00Z', evidence: '.kiro/hooks/*.json' },
      { id: 'm2', title: 'Demo video', done_at: null, evidence: 'no video in media/' },
      { id: 'm3', title: 'Devpost submission', done_at: null, evidence: null },
    ],
  };

  it('shows time left, progress and what is left for each track', () => {
    const { text, keyboard } = statusMessage([track], NOW);
    expect(text).toContain('Kiroween 2026');
    expect(text).toContain('5д 10ч');
    expect(text).toContain('1/3');
    expect(text).toContain('Осталось: Demo video, Devpost submission');
    expect(keyboard[0][0]).toEqual({ text: 'Шаги: Kiroween 2026', callback_data: 'steps:t1' });
  });

  it('splits hackathons from applications and offers to take back an untouched pick', () => {
    const job: BotTrack = { id: 't2', title: 'Arc RN', status: 'want', kind: 'job', apply_deadline: null, checked_at: null,
      milestones: [{ id: 'm9', title: 'CV tailored', done_at: null, evidence: null }] };
    const { text, keyboard } = statusMessage([{ ...track, kind: 'hackathon' }, job], NOW);
    expect(text.indexOf('== Хакатоны')).toBeLessThan(text.indexOf('Kiroween'));
    expect(text.indexOf('== Анкеты')).toBeLessThan(text.indexOf('Arc RN'));
    expect(keyboard.flat().map((b) => b.callback_data)).toEqual(['steps:t1', 'steps:t2', 'unpick:t2']);
  });

  it('lists applications by kind with the kind in front: jobs, internships, schools, grants', () => {
    const app = (id: string, kind: string): BotTrack => ({ id, title: id, status: 'want', kind, apply_deadline: null, checked_at: null, milestones: [] });
    const { text } = statusMessage([app('g', 'fellowship'), app('s', 'summer_school'), app('j', 'job'), app('i', 'internship')], NOW);
    const at = (t: string) => text.indexOf(t);
    expect(at('[Работа] j')).toBeGreaterThan(-1);
    expect(at('[Работа] j')).toBeLessThan(at('[Стажировка] i'));
    expect(at('[Стажировка] i')).toBeLessThan(at('[Летняя школа] s'));
    expect(at('[Летняя школа] s')).toBeLessThan(at('[Стипендия] g'));
  });

  it('says so when there is nothing on the board', () => {
    expect(statusMessage([], NOW).text).toBe('На табло пусто. /radar покажет новые находки.');
  });
});

describe('stepsMessage', () => {
  it('lists every step with its evidence and offers to tick the open ones', () => {
    const { text, keyboard } = stepsMessage({
      id: 't1', title: 'Kiroween 2026', status: 'in_progress', apply_deadline: null, checked_at: null,
      milestones: [
        { id: 'm1', title: 'Hooks', done_at: '2026-11-28T00:00:00Z', evidence: '.kiro/hooks' },
        { id: 'm2', title: 'Demo video', done_at: null, evidence: 'no video yet' },
      ],
    });
    expect(text).toContain('[x] Hooks');
    expect(text).toContain('[ ] Demo video — no video yet');
    expect(keyboard).toEqual([[{ text: 'Готово: Demo video', callback_data: 'tick:m2' }]]);
  });
});
