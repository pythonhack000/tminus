import { useSyncExternalStore } from 'react';
import { MINDS, hear, onPull, onSides, pull, reaches, type Mind, type Pull } from '../life/wire';
import { supabase } from '../lib/supabase';
import { askMac, onMac, verdictMac, wordMac } from './mac';

/*
 * His questions and what was answered. The minds live on his Mac: the phone sends words there over the wire and gets words back.
 * While the Mac sleeps Gemini answers alone, from the server.
 */

type Asked = Extract<Pull, { kind: 'ask' }>;
type Answer = Extract<Pull, { kind: 'answer' }>;
export type Word = Pick<Answer, 'text' | 'over' | 'lost'>;
export type Talk = { id: string; to: Asked['to'] | 'gemini'; q: string; at: number; words: Partial<Record<Mind, Word>> };
type Talks = Readonly<Record<string, Talk>>;

const KEY = 'lilit.talks';
const KEPT = 20;
const PROMPT_MAX = 3000;
/** The slowest of them is cut off after eight minutes; past this nobody is coming back. */
const LIMIT_MS = 10 * 60_000;
export const HEARD_MS = 8_000;
const CLOUD_MS = 110_000;
const HOW = 'Ответь по-русски, до 120 слов, простым текстом без разметки. Говори конкретно: что сделать, с чего начать, где риск. Плохую затею назови плохой. В чём не уверен, так и скажи.';

const recall = (): Talks => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Talks; } catch { return {}; }
};
let talks = recall();
const eyes = new Set<() => void>();
const watch = (seen: () => void): (() => void) => { eyes.add(seen); return () => { eyes.delete(seen); }; };

function keep(about: string, talk: Talk): void {
  const last = Object.entries({ ...talks, [about]: talk }).sort(([, a], [, b]) => b.at - a.at).slice(0, KEPT);
  talks = Object.fromEntries(last);
  try { localStorage.setItem(KEY, JSON.stringify(talks)); } catch { /* no room: it lives until the page is shut */ }
  eyes.forEach((seen) => seen());
}

/** Their answers are read as plain words: marks of layout go, and so do the orders she gives her own body. */
const plain = (text: string): string => text.replace(/\*\*|`+/g, '').replace(/^#+\s*/gm, '').replace(/\[[a-z]+[^\]]*\]\s*/g, '').trim();

export function ask(about: string, facts: string, to: Asked['to'], q: string): void {
  const id = crypto.randomUUID();
  const awake = onMac() || reaches('mac');
  keep(about, { id, to: awake ? to : 'gemini', q, at: Date.now(), words: {} });
  const what: Asked = { kind: 'ask', id, to, text: `${facts}\n\nЕго вопрос: ${q}\n\n${HOW}`.slice(-PROMPT_MAX) };
  if (onMac()) askMac(what); else if (awake) pull(what); else void askCloud(id, what.text);
}

async function askCloud(id: string, text: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke<{ data: { text: string | null } | null }>('life-note', { body: { ask: text } });
  if (error) console.warn('nobody answered', error.message);
  const said = data?.data?.text ?? '';
  take({ kind: 'answer', id, who: 'gemini', text: said, over: true, lost: !said });
}

function take({ id, who, text, over, lost }: Answer): void {
  const [about, talk] = Object.entries(talks).find(([, t]) => t.id === id) ?? [];
  if (!about || !talk || talk.words[who]?.over) return;
  keep(about, { ...talk, words: { ...talk.words, [who]: { text: plain(text), over, lost } } });
}

/** The Mac answers at once, with no words yet, that it has the question. Without that the question was lost on the way. */
export const isHeard = (talk: Talk): boolean => !!talk.words.lilit;
/** She speaks last, after everyone she has asked. */
export const isThinking = (talk: Talk, now: number): boolean => (talk.to === 'gemini'
  ? !talk.words.gemini && now - talk.at < CLOUD_MS
  : !talk.words.lilit?.over && now - talk.at < (isHeard(talk) ? LIMIT_MS : HEARD_MS));
export const askedOf = (talk: Talk): readonly Mind[] => (talk.to === 'all' ? MINDS : [talk.to]);

export const useTalk = (about: string): Talk | undefined => useSyncExternalStore(watch, () => talks[about]);
/** Whether there is anyone to ask: the Mac is awake and she is on it. */
export const useMinds = (): boolean => useSyncExternalStore(onSides, () => onMac() || reaches('mac'));

let spoken: readonly Answer[] = [];
/** On the Mac: hands the phone what the shell has to say. Whole answers are kept a while: a phone in a pocket hears nothing, and gets them when it is back. */
export function relay(said: Pull): void {
  pull(said);
  if (said.kind !== 'answer') return;
  if (said.over) spoken = [...spoken, said].slice(-KEPT);
  hear(said);
}

let before: Promise<void> = Promise.resolve();
/** On the Mac: what she answers to a word from the bot goes back there through the server, which has the key of the bot. One after another, or a question could come before what she said first. */
export function sayInBot(said: { text: string; wish?: string }): Promise<void> {
  before = before.then(async () => {
    const { error } = await supabase.functions.invoke('life-note', { body: { say: said } });
    if (error) console.warn('the bot did not say it', error.message);
  });
  return before;
}

onPull((said) => {
  if (said.kind === 'answer') take(said);
  if (!onMac()) return;
  if (said.kind === 'ask') askMac(said);
  if (said.kind === 'word') wordMac(said.text);
  if (said.kind === 'verdict') verdictMac(said.wish, said.yes);
});
onSides(() => { if (onMac() && reaches('phone')) spoken.forEach(pull); });
