import { describe, expect, it } from 'vitest';
import { heardAs, LILITH, LINES, MAT, swear } from './voice';

// Arguments for the lines that need more than a name or a number.
const SAMPLE: Record<string, unknown[]> = {
  score: [{ submitted: 3, replied: 1, won: 0 }],
  'bot.morning': [[{ pile: 'hack', n: 2 }, { pile: 'job', n: 0 }], 'Codegeist'],
};

/** Every text LINES can produce, with its slots filled the way the bot sends it. */
function everyLine(node: unknown, path = ''): string[] {
  if (typeof node === 'string') return [node];
  if (typeof node === 'function') {
    const args = SAMPLE[path] ?? Array.from({ length: node.length }, (_, i) => (i ? 7 : 'Codegeist'));
    return [node(...args)];
  }
  if (node && typeof node === 'object') {
    return Object.keys(node).flatMap((k) => everyLine((node as Record<string, unknown>)[k], path ? `${path}.${k}` : k));
  }
  return [];
}

describe('swear words', () => {
  it('fills forty {ты} in a row without saying one twice', () => {
    const heard = Array.from({ length: 40 }, () => swear('{ты}'));
    expect(new Set(heard).size).toBe(40);
    expect(heard.every((w) => MAT.ты.includes(w))).toBe(true);
  });

  it('starts a sentence with a capital and leaves no brace behind', () => {
    const line = swear('{Бля}, опять ты, {ты}. Иди работай, {бля}.');
    expect(line).not.toMatch(/[{}]/);
    expect(line).toMatch(/^[А-ЯЁ]/);
  });

  it('leaves a line without slots as it is', () => {
    expect(swear('Подал. Теперь молись.')).toBe('Подал. Теперь молись.');
  });

  it('sends no brace to Telegram from any line', () => {
    const lines = everyLine(LINES);
    expect(lines.length).toBeGreaterThan(200);
    expect(lines.filter((l) => /[{}]/.test(l))).toEqual([]);
  });

  it('keeps the slots in the raw lines and fills them anew on every read', () => {
    expect(LILITH.pipeline.tooEarly).toContain('{бля}');
    expect(LINES.pipeline.tooEarly).toMatch(heardAs(LILITH.pipeline.tooEarly));
    expect(new Set(Array.from({ length: 5 }, () => LINES.pipeline.tooEarly)).size).toBe(5);
  });
});
