import { z } from 'zod';
import { env, redactToken } from './http.ts';

// The second one hears and sees too, and is asked when the first is busy, silent or gone.
export const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
// Both have to fit into the time a function may run.
const ANSWERS_WITHIN_MS = 50_000;
// Left to itself, the first model thought over a page of plans for more than a minute; on low it took five seconds and lost nothing.
const THINKING = { thinkingLevel: 'low' };

async function ask(model: string, body: unknown): Promise<unknown> {
  const own = body as { generationConfig?: object };
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env('GEMINI_API_KEY') },
    body: JSON.stringify({ ...own, generationConfig: { thinkingConfig: THINKING, ...own.generationConfig } }),
    signal: AbortSignal.timeout(ANSWERS_WITHIN_MS),
  });
  if (!res.ok) throw new Error(`gemini ${res.status}: ${redactToken(await res.text())}`); // it may quote the key
  return res.json();
}

/** One generateContent call with the project key; the caller parses and validates the answer. other: the second model is asked first. */
export async function callGemini(body: unknown, other = false): Promise<unknown> {
  const [first, second] = other ? [...MODELS].reverse() : MODELS;
  try {
    return await ask(first, body);
  } catch (e) {
    console.warn(`${first} did not answer:`, redactToken(e instanceof Error ? e.message : String(e)).slice(0, 200));
    return ask(second, body);
  }
}

const reply = z.object({ candidates: z.array(z.object({ content: z.object({ parts: z.array(z.object({ text: z.string() })).min(1) }) })).min(1) });

/** What a model said in plain words, or null when it said nothing. */
export function answerText(raw: unknown): string | null {
  const outer = reply.safeParse(raw);
  return (outer.success && outer.data.candidates[0].content.parts.map((p) => p.text).join('').trim()) || null;
}

/** The JSON a model was asked to answer with, or null when the reply is not that. */
export function answerJson(raw: unknown): unknown {
  const outer = reply.safeParse(raw);
  if (!outer.success) return null;
  try {
    return JSON.parse(outer.data.candidates[0].content.parts[0].text);
  } catch {
    return null;
  }
}
