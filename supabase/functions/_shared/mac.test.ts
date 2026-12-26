import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { FROM_MAC, callMac, fromMac, isForMac } from './mac';

const wire = (present: string[] | null, takes = 'ok') => {
  const sent: unknown[] = [];
  let synced = () => {};
  const channel = {
    on: (_: string, __: unknown, seen: () => void) => { synced = seen; return channel; },
    subscribe: (told: (status: string) => void) => {
      if (present) { told('SUBSCRIBED'); synced(); } else told('CHANNEL_ERROR');
      return channel;
    },
    presenceState: () => Object.fromEntries((present ?? []).map((side) => [side, []])),
    send: async (what: unknown) => { sent.push(what); return takes; },
  };
  const removeChannel = vi.fn();
  const db = { realtime: { setAuth: async () => {} }, channel: vi.fn(() => channel), removeChannel } as unknown as SupabaseClient;
  return { db, sent, removeChannel };
};

describe('what goes to the Mac', () => {
  it.each(['лили открой ютуб', 'Лили, глянь почту', 'ЛИЛИ', 'Лилит, убавь звук'])('takes a word to her: %s', (text) => {
    expect(isForMac(text, undefined)).toBe(true);
  });
  it.each(['Лилит должна ругаться в пушах', 'Лилиту нужен бот', 'лилии для мамы', 'бот для барберов', 'Лилит'])('leaves a note a note: %s', (text) => {
    expect(isForMac(text, 'Это про «Кассу», туда и легло')).toBe(false);
  });
  it('takes any answer to what she said from there', () => {
    expect(isForMac('а теперь закрой', `${FROM_MAC}Открыла.`)).toBe(true);
  });
});

describe('the wire from the server', () => {
  it('carries his word when the Mac is there, and is let go', async () => {
    const { db, sent, removeChannel } = wire(['phone', 'mac']);
    expect(await callMac(db, 'u1', { kind: 'word', text: 'лили привет' })).toBe(true);
    expect(sent).toEqual([{ type: 'broadcast', event: 'pull', payload: { kind: 'word', text: 'лили привет' } }]);
    expect(removeChannel).toHaveBeenCalledOnce();
  });
  it('says so when the Mac is away, when there is no wire and when nobody took it', async () => {
    const away = wire(['phone']), broken = wire(null), deaf = wire(['mac'], 'timed out');
    const word = { kind: 'word', text: 'x' } as const;
    expect(await Promise.all([away, broken, deaf].map(({ db }) => callMac(db, 'u1', word)))).toEqual([false, false, false]);
    expect(away.sent).toEqual([]);
    expect(broken.removeChannel).toHaveBeenCalledOnce();
  });
  it('does not throw, or Telegram would send the word again', async () => {
    const { db } = wire(['mac']);
    db.realtime.setAuth = async () => { throw new Error('no key'); };
    expect(await callMac(db, 'u1', { kind: 'word', text: 'x' })).toBe(false);
  });
});

describe('what she says from the Mac', () => {
  it('has a yes and a no that name the question', () => {
    const [message] = fromMac('Запустить команду?', 'req-1');
    expect(message.text).toBe('С мака: Запустить команду?');
    expect(message.keyboard[0].map((b) => b.callback_data)).toEqual(['ok:req-1', 'not:req-1']);
  });
  it('is cut to messages, with the buttons under the last one', () => {
    const parts = fromMac('ы'.repeat(7990), 'q');
    expect(parts.map((p) => p.text.length)).toEqual([4000, 3998]);
    expect(parts.map((p) => p.keyboard.length)).toEqual([0, 1]);
    expect(parts.map((p) => p.text).join('')).toBe(`С мака: ${'ы'.repeat(7990)}`);
  });
});
