import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { fail, safeEqual, type Envelope } from './opportunity.ts';

declare const Deno: { env: { get(name: string): string | undefined } };

export const env = (name: string): string => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`missing env ${name}`);
  return value;
};

/** Strips the Telegram bot token and Google API keys from text bound for logs or a response. */
export const redactToken = (text: string): string => text.replace(/bot\d+:[\w-]+/g, 'bot<token>').replace(/AIza[\w-]{35}|AQ\.[\w-]{20,}/g, '<key>');

export const json = <T>(body: Envelope<T>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export function serviceClient(): SupabaseClient {
  return createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
}

/** Returns an error response when the shared-secret header is wrong, otherwise null. */
export function checkKey(req: Request, header: string, secretName: string): Response | null {
  if (req.method !== 'POST') return json(fail('method not allowed'), 405);
  const given = req.headers.get(header) ?? '';
  return safeEqual(given, env(secretName)) ? null : json(fail('unauthorized'), 401);
}

/** True when the header equals the named secret (constant-time). */
export function safeEqualHeader(req: Request, header: string, secretName: string): boolean {
  return safeEqual(req.headers.get(header) ?? '', env(secretName));
}

/** Headers for functions the browser calls directly (sign-in code, Mini App sign-in). */
export const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

export function withCors(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}
