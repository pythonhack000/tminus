import { en, type Dict } from './en';
import { useLang, type Lang } from './lang';
import { ru } from './ru';

export { plural, setLang, useLang, type Lang } from './lang';
export type { Dict } from './en';

const DICTS: Record<Lang, Dict> = { en, ru };

export const dictFor = (lang: Lang): Dict => DICTS[lang];

/** The interface text in the chosen language. */
export function useT(): Dict {
  return DICTS[useLang()];
}
