import { useSyncExternalStore } from 'react';
import type { Lang } from '../../supabase/functions/_shared/tier';

export type { Lang };

const STORAGE_KEY = 'tminus.lang';
const LANGS: readonly Lang[] = ['en', 'ru'];

function readStored(): Lang | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return LANGS.includes(value as Lang) ? (value as Lang) : null;
  } catch {
    return null;
  }
}

/** A saved choice wins; otherwise the browser's language picks Russian or English. */
function initialLang(): Lang {
  if (typeof window === 'undefined') return 'en';
  return readStored() ?? (navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en');
}

let current: Lang = initialLang();
const listeners = new Set<() => void>();

export function setLang(lang: Lang): void {
  current = lang;
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Private mode can refuse storage; the choice still holds for this visit.
  }
  document.documentElement.lang = lang;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, () => current, () => 'en');
}

type PluralForms = { one: string; few?: string; many?: string; other: string };

/** "1 day", "2 дня", "5 дней": picks the form by the language's plural rules. */
export function plural(n: number, lang: Lang, forms: PluralForms): string {
  const rule = new Intl.PluralRules(lang).select(n) as keyof PluralForms;
  return forms[rule] ?? forms.other;
}
