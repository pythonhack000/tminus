import { describe, expect, it } from 'vitest';
import { morningMessage } from './morning';
import { parseWeekPlan } from './weekIdeas';
import { LINES } from './voice';

const gemini = (answer: unknown) => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] });
const notes = [{ id: 'n1', body: 'очередь в барбершоп' }, { id: 'n2', body: 'барберы теряют клиентов' }, { id: 'n3', body: 'меню для кофейни' }];
const ideas = [{ id: 'i1', title: 'Сайты для кофеен', pitch: '' }];

describe('parseWeekPlan', () => {
  it('attaches to real ideas and creates an idea from enough notes', () => {
    const plan = parseWeekPlan(gemini({
      attach: [{ note_id: 'n3', idea_id: 'i1' }],
      create: [{ title: 'Очередь для барберов', pitch: 'Запись и напоминание в Telegram', note_ids: ['n1', 'n2'] }],
    }), notes, ideas);
    expect(plan).toEqual({
      attach: [{ note_id: 'n3', idea_id: 'i1' }],
      create: [{ title: 'Очередь для барберов', pitch: 'Запись и напоминание в Telegram', note_ids: ['n1', 'n2'] }],
    });
  });

  it('drops made-up ids, notes used twice and ideas from a single note', () => {
    const plan = parseWeekPlan(gemini({
      attach: [{ note_id: 'n1', idea_id: 'ghost' }, { note_id: 'n3', idea_id: 'i1' }],
      create: [{ title: 'Из одной заметки', pitch: '', note_ids: ['n2'] }, { title: 'Двойная', pitch: '', note_ids: ['n3', 'n9'] }],
    }), notes, ideas);
    expect(plan).toEqual({ attach: [{ note_id: 'n3', idea_id: 'i1' }], create: [] });
  });

  it('cleans emoji out, since the atlas refuses them', () => {
    const plan = parseWeekPlan(gemini({ create: [{ title: '\u{1F488} Барберы', pitch: 'Очередь \u{1F525}', note_ids: ['n1', 'n2'] }] }), notes, ideas);
    expect(plan.create).toEqual([{ title: 'Барберы', pitch: 'Очередь', note_ids: ['n1', 'n2'] }]);
  });

  it('changes nothing when the reply is not the asked JSON', () => {
    expect(parseWeekPlan({ candidates: [{ content: { parts: [{ text: 'не JSON' }] } }] }, notes, ideas)).toEqual({ attach: [], create: [] });
  });
});

describe('morningMessage', () => {
  const now = new Date('2026-12-22T03:00:00Z');
  it('counts undecided cards per pile, names what burns and opens the Mini App', () => {
    const msg = morningMessage(
      [{ opportunity_id: 'a', pile: 'hack' }, { opportunity_id: 'b', pile: 'job' }, { opportunity_id: 'c', pile: 'job' }],
      [{ id: 'a', title: 'Prize hack', apply_deadline: '2026-12-23T00:00:00Z' }, { id: 'b', title: 'Go job', apply_deadline: null }],
      'https://app.test/life.html', now,
    );
    expect(msg.text).toBe(LINES.bot.morning([{ pile: 'hack', n: 1 }, { pile: 'job', n: 1 }, { pile: 'intern', n: 0 }, { pile: 'school', n: 0 }, { pile: 'grant', n: 0 }], 'Prize hack'));
    expect(msg.keyboard).toEqual([[{ text: LINES.bot.open, web_app: { url: 'https://app.test/life.html' } }]]);
  });

  it('sends no button on an empty day', () => {
    expect(morningMessage([], [], 'https://app.test/life.html', now)).toEqual({ text: LINES.bot.morning([], null), keyboard: [] });
  });
});
