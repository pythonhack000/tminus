import { describe, expect, it } from 'vitest';
import { parseStudy, studyPrompt, type Studied } from './study.ts';

const idea = (id: string, title: string): Studied => ({ id, title, pitch: '', state: null, next_step: null, fit: null });
const WASH = idea('aaaaaaaa-0000-4000-8000-000000000001', 'Абонементы для мойки'), CAKE = idea('bbbbbbbb-0000-4000-8000-000000000002', 'Заказ тортов');
const mix = { title: 'Абонемент на торты', pitch: 'Торт раз в месяц.', who: 'Мама перед праздником', pays: 'Кондитер, 5% с заказа', first: 'Спроси трёх кондитеров' };
const answer = { say: 'Бери первую.', ideas: [{ id: 'aaaaaaaa', good: 'платят вперёд', bad: 'мойки не ведут учёт' }], mix, seen: [{ name: 'Washy', url: 'https://example.org/washy' }] };

describe('studyPrompt', () => {
  it('gives short ids and asks for a search only where there is one', () => {
    expect(studyPrompt([WASH, CAKE], '', true)).toContain('"id":"aaaaaaaa"');
    expect(studyPrompt([WASH, CAKE], '', true)).toContain('поищи в сети');
    expect(studyPrompt([WASH, CAKE], '', false)).toContain('Поиска у тебя нет');
  });
  it('sharpens a single idea', () => {
    expect(studyPrompt([WASH], 'без денег на старте', false)).toMatch(/заостри её[\s\S]*<wish>без денег на старте<\/wish>/);
  });
});

describe('parseStudy', () => {
  it('puts the full ids back and drops an idea nobody asked about', () => {
    const read = parseStudy({ ...answer, ideas: [...answer.ideas, { id: 'cccccccc', good: 'x', bad: 'y' }] }, [WASH, CAKE], 'claude');
    expect(read?.ideas.map((i) => i.id)).toEqual([WASH.id]);
    expect(read?.seen).toHaveLength(1);
  });
  it('does not believe links from a model that could not search', () => {
    expect(parseStudy(answer, [WASH], 'gemini')?.seen).toEqual([]);
  });
  it('takes a study that came to nothing, and refuses one without a conclusion', () => {
    expect(parseStudy({ ...answer, mix: null }, [WASH], 'claude')?.mix).toBeNull();
    expect(parseStudy({ ...answer, say: ' ' }, [WASH], 'claude')).toBeNull();
    expect(parseStudy(null, [WASH], 'claude')).toBeNull();
  });
  it('drops broken links without losing the study, and cuts what is too long', () => {
    const read = parseStudy({ ...answer, seen: [{ name: 'x', url: 'javascript:alert(1)' }], mix: { ...mix, title: 'о'.repeat(200) } }, [WASH], 'claude');
    expect(read?.seen).toEqual([]);
    expect(read?.mix?.title).toHaveLength(120);
  });
});
