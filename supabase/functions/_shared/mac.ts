import type { SupabaseClient } from '@supabase/supabase-js';
import type { Keyboard } from './bot.ts';
import { redactToken } from './http.ts';
import { LINES } from './voice.ts';

/** His talk with her in the chat, while she sits on his Mac. His words go there over the wire of migration 037; hers come back through life-note. */

/** Stands before everything she says from there: an answer to such a message goes to the Mac again. */
export const FROM_MAC = 'С мака: ';
const MESSAGE_MAX = 4000;
const THERE_MS = 6000;
const EVENT = 'pull';

/** He calls her by name. «Лилит» is also an idea of his, so that one needs a comma after it. */
const CALLS = /^\s*(?:лили(?![а-яё])|лилит\s*[,:!])/i;
export const isForMac = (text: string, answered: string | undefined): boolean => CALLS.test(text) || !!answered?.startsWith(FROM_MAC);

export type ForMac = { kind: 'word'; text: string } | { kind: 'verdict'; wish: string; yes: boolean };

/** False when the Mac sleeps, is offline, or did not take it. */
export async function callMac(db: SupabaseClient, owner: string, what: ForMac): Promise<boolean> {
  const wire = db.channel(`life:${owner}`, { config: { private: true, broadcast: { ack: true } } });
  try {
    await db.realtime.setAuth();
    const there = await new Promise<boolean>((settle) => {
      setTimeout(() => settle(false), THERE_MS);
      wire
        .on('presence', { event: 'sync' }, () => settle('mac' in wire.presenceState()))
        .subscribe((status, error) => {
          if (status === 'SUBSCRIBED' || status === 'CLOSED') return;
          console.error('mac: no wire', status, error?.message);
          settle(false);
        });
    });
    return there && (await wire.send({ type: 'broadcast', event: EVENT, payload: what })) === 'ok';
  } catch (e) {
    // Thrown further it would make Telegram send the word again, and a job would be done twice.
    console.error('mac: not called', redactToken(e instanceof Error ? e.message : String(e)));
    return false;
  } finally {
    await db.removeChannel(wire);
  }
}

/** What she says, cut to the size of a message. The buttons carry the name of what is asked, so an old «Да» never agrees to something new. */
export function fromMac(text: string, wish?: string): { text: string; keyboard: Keyboard }[] {
  const whole = FROM_MAC + text, count = Math.ceil(whole.length / MESSAGE_MAX);
  const parts = Array.from({ length: count }, (_, i) => whole.slice(i * MESSAGE_MAX, (i + 1) * MESSAGE_MAX));
  const keys: Keyboard = wish ? [[{ text: LINES.mac.yes, callback_data: `ok:${wish}` }, { text: LINES.mac.no, callback_data: `not:${wish}` }]] : [];
  return parts.map((part, i) => ({ text: part, keyboard: i === count - 1 ? keys : [] }));
}
