// Форма здесь это одна фраза, а поля это слова в ней. Тут всё, что можно посчитать без экрана.
const WHOLE_MAX = 9, PART_MAX = 6;

/** Число хранится строкой, как его набрали: «1200,5». */
export function press(text, key) {
  if (key === '⌫') return text.slice(0, -1);
  if (key === ',') return text.includes(',') ? text : `${text || '0'},`;
  const [whole, part] = (text + key).split(',');
  const clean = whole.replace(/^0+(?=\d)/, '');
  if (part === undefined) return clean.length > WHOLE_MAX ? text : clean;
  return part.length > PART_MAX ? text : `${clean},${part}`;
}

export const amountOf = text => Number(String(text ?? '').replace(',', '.')) || 0;
export const spaced = text => {
  const [whole, part] = String(text).split(',');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  return part === undefined ? grouped : `${grouped},${part}`;
};
export const typed = n => String(Math.round(n * 100) / 100).replace('.', ',');

export const isFilled = (slot, values) => {
  const v = values[slot.id];
  return slot.kind === 'num' ? amountOf(v) > 0 : Boolean(String(v ?? '').trim());
};
/** Чем спросить дальше: сперва то, чего он ещё не видел, потом то, что он пропустил, а без этого никак. */
export function nextSlot(slots, values, seen, active) {
  const empty = slots.filter(s => s.id !== active && !isFilled(s, values));
  return empty.find(s => !seen.includes(s.id)) ?? empty.find(s => !s.optional) ?? null;
}
export const isReady = (slots, values) => slots.every(s => s.optional || isFilled(s, values));
