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

  it('fails with what the last one said', async () => {
    answers(busy(), new Response('quota', { status: 429 }));
    await expect(callGemini({})).rejects.toThrow('gemini 429: quota');
  });
});
