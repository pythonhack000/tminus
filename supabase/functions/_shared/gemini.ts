import { z } from 'zod';
import { env } from './http.ts';

export const MODEL = 'gemini-3.8-flash';

/** One generateContent call with the project key; the caller parses and validates the answer. */
export async function callGemini(body: unknown): Promise<unknown> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env('GEMINI_API_KEY') },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`gemini ${res.status}: ${await res.text()}`);
  return res.json();
}

const reply = z.object({ candidates: z.array(z.object({ content: z.object({ parts: z.array(z.object({ text: z.string() })).min(1) }) })).min(1) });

/** The JSON a model was asked to answer with, or null when the reply is not that. */
export function answerJson(raw: unknown): unknown | null {
  const outer = reply.safeParse(raw);
  if (!outer.success) return null;
  try {
    return JSON.parse(outer.data.candidates[0].content.parts[0].text);
  } catch {
    return null;
  }
}
