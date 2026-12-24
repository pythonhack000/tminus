import { callGemini, MODELS } from './gemini';

const answers = (...replies: (Response | Error)[]) => {
  const asked: string[] = [];
  vi.stubGlobal('Deno', { env: { get: () => 'key' } });
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url.match(/models\/(.+):/)?.[1] ?? '');
    const next = replies.shift();
    if (next instanceof Error) throw next;
    return next;
  });
  return asked;
};
const good = () => Response.json({ said: 'ok' }), busy = () => new Response('overloaded', { status: 503 });

afterEach(() => vi.unstubAllGlobals());

describe('callGemini', () => {
  it('asks the second model when the first is busy or silent', async () => {
    const asked = answers(busy(), good());
    expect(await callGemini({})).toEqual({ said: 'ok' });
    expect(asked).toEqual(MODELS);
    answers(new Error('timed out'), good());
    expect(await callGemini({})).toEqual({ said: 'ok' });
  });

  it('tells both not to think for long, and keeps what the caller asked for', async () => {
    const sent: unknown[] = [];
    vi.stubGlobal('Deno', { env: { get: () => 'key' } });
    vi.stubGlobal('fetch', async (_: string, init: RequestInit) => { sent.push(JSON.parse(String(init.body)).generationConfig); return sent.length < 2 ? busy() : good(); });
    await callGemini({ contents: [], generationConfig: { responseMimeType: 'application/json' } });
    expect(sent).toEqual(Array(2).fill({ thinkingConfig: { thinkingLevel: 'low' }, responseMimeType: 'application/json' }));
  });

  it('fails with what the last one said', async () => {
    answers(busy(), new Response('quota', { status: 429 }));
    await expect(callGemini({})).rejects.toThrow('gemini 429: quota');
  });

  it('never repeats the key it was given', async () => {
    const key = `AIza${'x'.repeat(35)}`, bad = () => new Response(`key ${key} is invalid`, { status: 400 });
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
    answers(bad(), bad());
    await expect(callGemini({})).rejects.toThrow('gemini 400: key <key> is invalid');
    expect(JSON.stringify(warned.mock.calls)).not.toContain(key);
    warned.mockRestore();
  });
});
