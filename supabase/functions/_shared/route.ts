/** Files each note under the idea it talks about, by the words they share, so a mixed stream of voice notes sorts itself. */

export type IdeaWords = { id: string; title: string; words: string[] };
/** The note sent just before, with its folder, or null ideaId when it has none. */
export type Prior = { ideaId: string | null; at: Date };
export type Route = { ideaId: string; by: 'word' | 'thread'; word: string | null } | null;
export type Stem = { stem: string; word: string };

/** A note with no clear idea goes where the previous one went, if it came this soon after it. */
export const THREAD_MS = 15 * 60_000;
const STEM_LEN = 5;
const MIN_LEN = 3;
const TITLE_MATCH_MAX = 80;
const TITLE_WEIGHT = 2;

// Words that say nothing about which idea a note is about, including the filler of spoken notes.
const STOP = new Set(`
  что это как так для или если чтобы когда потом надо нужно можно очень просто типа короче блин будет есть был была было
  были быть где кто все весь вся свой свою своя свои этот эта эти тот такой такая такое такие там тут вот еще уже тоже
  также только даже сейчас сегодня завтра вчера вообще значит ладно давай хочу хочется думаю наверное может мне меня мой
  моя мое мои нам нас наш они она оно его ему нее них ним какой какая какие который которая которые чем чего тем того
  том при про над под без через после перед между него всем всех всего ничего нет ага угу сделать делать сделал буду
  будем будут нету раз два три идея идею идеи идей заметка заметку
  the and for with that this from have are was you not but just like
`.split(/\s+/).filter(Boolean));
// Swearing runs through every note he dictates, so it would glue every idea to every other.
const MAT = /^(бля|хуй|хуе|хуя|пизд|ебан|ебат|ебал|ебуч|ебн|заеб|выеб|наеб|уеб|долбоеб|мудак|мудил|залуп|охуе|охуи|похуй|нихуя|нахуй|нахер|сука$|суки$|сучк)/;
const CASE_ENDINGS = ['ов', 'ев', 'ах', 'ях', 'ам', 'ям', 'ом', 'ем', 'ой', 'ей', 'ий', 'ый', 'ая', 'ое', 'ые', 'ие', 'ую'];
const VOWEL_END = /[аяоеыиуюьй]$/;

/** One crude stem per word: a case ending or a final vowel cut, then the first five letters. Good enough to match forms. */
function stemOf(lower: string): string {
  const ending = CASE_ENDINGS.find((e) => lower.endsWith(e) && lower.length - e.length >= MIN_LEN);
  const cut = ending ? lower.slice(0, -ending.length) : VOWEL_END.test(lower) && lower.length > MIN_LEN ? lower.slice(0, -1) : lower;
  return cut.slice(0, STEM_LEN);
}

/** The words of a note that can tell ideas apart, one entry per stem, with the first spelling he used. */
export function stems(text: string): Stem[] {
  const seen = new Map<string, string>();
  for (const word of text.split(/[^\p{L}\p{N}]+/u)) {
    const lower = word.toLowerCase().replace(/ё/g, 'е');
    if (lower.length < MIN_LEN || /^\p{N}+$/u.test(lower) || STOP.has(lower) || MAT.test(lower)) continue;
    const stem = stemOf(lower);
    if (!seen.has(stem)) seen.set(stem, word);
  }
  return [...seen].map(([stem, word]) => ({ stem, word }));
}

const titleStems = (idea: IdeaWords) => new Set(stems(idea.title).map((s) => s.stem));

/**
 * The idea a note belongs to. A word from an idea's name counts double; a word learned from past notes counts
 * only while one idea has it. A clear winner takes the note; otherwise the previous note's idea, within 15 minutes.
 */
export function routeNote(text: string, at: Date, ideas: IdeaWords[], last: Prior | null): Route {
  const note = stems(text);
  const titles = new Map(ideas.map((i) => [i.id, titleStems(i)]));
  const ideasWith = new Map<string, number>();
  for (const i of ideas) {
    for (const s of new Set([...(titles.get(i.id) ?? []), ...i.words])) ideasWith.set(s, (ideasWith.get(s) ?? 0) + 1);
  }
  const scored = ideas.map((i) => {
    const title = titles.get(i.id) ?? new Set<string>();
    const learned = new Set(i.words);
    let score = 0;
    let top = { weight: 0, word: null as string | null };
    for (const s of note) {
      const weight = title.has(s.stem) ? TITLE_WEIGHT : learned.has(s.stem) && ideasWith.get(s.stem) === 1 ? 1 : 0;
      score += weight;
      if (weight > top.weight) top = { weight, word: s.word };
    }
    return { id: i.id, score, word: top.word };
  }).sort((a, b) => b.score - a.score);

  const [best, second] = scored;
  if (best && best.score > 0 && best.score > (second?.score ?? 0)) return { ideaId: best.id, by: 'word', word: best.word };
  const thread = last && at.getTime() - last.at.getTime() < THREAD_MS ? ideas.find((i) => i.id === last.ideaId) : undefined;
  return thread ? { ideaId: thread.id, by: 'thread', word: null } : null;
}

const plain = (text: string) => text.toLowerCase().replace(/ё/g, 'е').replace(/[«»"'“”]/g, '').replace(/\s+/g, ' ').trim();

/** The idea he named in a short reply: its exact name, or words that only one idea's name has. */
export function matchTitle(text: string, ideas: IdeaWords[]): IdeaWords | null {
  const said = plain(text);
  if (!said || said.length > TITLE_MATCH_MAX) return null;
  const exact = ideas.find((i) => plain(i.title) === said);
  if (exact) return exact;
  const words = stems(said).map((s) => s.stem);
  if (!words.length) return null;
  const hits = ideas.filter((i) => {
    const title = titleStems(i);
    return words.every((w) => title.has(w));
  });
  return hits.length === 1 ? hits[0] : null;
}
