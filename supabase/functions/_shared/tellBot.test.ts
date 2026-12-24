import type { SupabaseClient } from '@supabase/supabase-js';
import { sendTelegram } from './telegram';
import { ring } from './tellBot';

vi.mock('./telegram', () => ({ sendTelegram: vi.fn() }));

const WAS = '2026-12-25T05:00:00Z';
function board(titles: string[]) {
  const back: string[] = [];
  const db = {
    rpc: async () => ({ data: titles.map((title) => ({ id: title, title, was: WAS })), error: null }),
    from: () => ({ update: () => ({ eq: async (_: string, id: string) => { back.push(id); return { error: null }; } }) }),
  };
  return { db: db as unknown as SupabaseClient, back };
}

describe('ring', () => {
  it('rings about the rest and puts back only what Telegram did not take', async () => {
    vi.mocked(sendTelegram).mockImplementation(async (text) => { if (text.startsWith('Врач')) throw new Error('telegram 502'); });
    const { db, back } = board(['Врач', 'Зал', 'Мама']);
    await expect(ring(db, 'owner')).rejects.toThrow('telegram 502');
    expect(vi.mocked(sendTelegram).mock.calls.map(([text]) => text.split('\n')[0])).toEqual(['Врач', 'Зал', 'Мама']);
    expect(back).toEqual(['Врач']);
  });
});
