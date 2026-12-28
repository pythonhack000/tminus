import { afterEach, describe, expect, it, vi } from 'vitest';
import { localPosts, postsOf } from './channels';

const NOW = Date.parse('2026-12-28T12:00:00+05:00');
const post = (id: string, at: string, words: string) => `<div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message" data-post="dii_tj/${id}">
<div class="tgme_widget_message_text js-message_text" dir="auto">${words}</div><time datetime="${at}+00:00" class="time">10:00</time></div></div>`;
const page = [
  post('1', '2026-11-02T08:00:00', 'Old hackathon, long gone by now, nobody cares about it any more'),
  post('2', '2026-12-22T08:00:00', '<b>AI Hackathon</b> in Dushanbe&#33;<br/>Deadline: 20 January &amp; free<br/><a href="https://dii.tj/hack?a=1&amp;b=2">dii.tj</a> <a href="https://t.me/dii_tj">channel</a>'),
  post('3', '2026-12-26T08:00:00', 'Hi'),
].join('');

afterEach(() => vi.unstubAllGlobals());

describe('postsOf', () => {
  it('reads what a channel wrote lately, as plain words with the links out of Telegram', () => {
    expect(postsOf(page, NOW)).toEqual([{ on: '2026-12-22', post: 'https://t.me/dii_tj/2', text: 'AI Hackathon in Dushanbe! Deadline: 20 January & free dii.tj channel', links: ['https://dii.tj/hack?a=1&b=2'] }]);
  });
  it('finds nothing on a page without posts', () => expect(postsOf('<html></html>', NOW)).toEqual([]));
});

describe('localPosts', () => {
  it('goes on without a channel that does not answer', async () => {
    let asked = 0;
    vi.stubGlobal('fetch', vi.fn(async () => { asked += 1; if (asked === 1) throw new Error('timeout'); return asked === 2 ? new Response(page) : new Response('', { status: 404 }); }));
    expect((await localPosts(NOW)).map((p) => p.post)).toEqual(['https://t.me/dii_tj/2']);
  });
});
