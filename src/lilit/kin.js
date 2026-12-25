// Одна ли это идея, сказанная дважды: сверяем корни слов из названия и описания.
const ROOT = 5, SHORTEST = 4;
const ENOUGH = 2, ALIKE = 0.4;
// Слова, которые есть в любой идее, родства не доказывают.
const COMMON = new Set(`прило серви сайт телег канал бот боты котор чтобы когда через после перед прямо можно нужно люди людей чело клиен деньг месяц недел сразу каждо
  кажды просто только своих своим свои твой твои твоя болит хочу сдела делае созда польз автом онлай цифро умный искус интел помощ помог плати оплат бизне бесп быстр
  самый самая тепер вмест может будет есть если этого этот проек идея людям людьм челов`.split(/\s+/));

export const rootsOf = ({ t, pitch }) => new Set(`${t} ${pitch ?? ''}`.toLowerCase().replaceAll('ё', 'е').split(/[^a-zа-я0-9]+/)
  .filter(w => w.length >= SHORTEST).map(w => w.slice(0, ROOT)).filter(w => !COMMON.has(w)));

/** Насколько две идеи об одном: доля общих корней в той, что короче. Одно общее слово ещё ничего не значит. */
export function likeness(a, b) {
  const [few, many] = [rootsOf(a), rootsOf(b)].sort((x, y) => x.size - y.size);
  const shared = [...few].filter(w => many.has(w)).length;
  return shared < ENOUGH ? 0 : shared / few.size;
}

/** Самая близкая к ней из остальных или null. */
export function kinOf(idea, others) {
  const [best] = others.filter(o => o.id !== idea.id).map(o => ({ o, like: likeness(idea, o) })).filter(x => x.like >= ALIKE).sort((a, b) => b.like - a.like);
  return best?.o ?? null;
}
