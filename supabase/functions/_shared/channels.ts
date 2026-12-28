import { BROWSER_UA } from './sources/types.ts';

/** What happens in Dushanbe is written about in Telegram, and web search hardly sees it. */
const CHANNELS = ['dii_tj', 'ITparkdushanbe', 'ilmhona', 'accelerate_tj', 'usembassydushanbe'];

const FRESH_MS = 14 * 86400_000, ANSWERS_WITHIN_MS = 8000;
const SHORTEST = 40, LONGEST = 1100, AT_MOST = 24;

export type LocalPost = { on: string; post: string; text: string; links: string[] };

const plain = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** The posts of a channel's public web page, two weeks back. */
export function postsOf(page: string, now: number): LocalPost[] {
  return page.split('tgme_widget_message_wrap').slice(1).flatMap((part) => {
    const words = /js-message_text[^>]*>([\s\S]*?)<\/div>/.exec(part)?.[1], at = /<time datetime="([^"]+)"/.exec(part)?.[1], id = /data-post="([^"]+)"/.exec(part)?.[1];
    if (!words || !at || !id || Date.parse(at) < now - FRESH_MS) return [];
    const text = plain(words);
    if (text.length < SHORTEST) return [];
    const links = [...words.matchAll(/href="(https?:[^"]+)"/g)].map((m) => plain(m[1])).filter((url) => !url.startsWith('https://t.me/'));
    return [{ on: at.slice(0, 10), post: `https://t.me/${id}`, text: text.slice(0, LONGEST), links }];
  });
}

/** All the channels at once, newest first. One that does not answer is left out: the hunt goes on without it. */
export async function localPosts(now: number): Promise<LocalPost[]> {
  const read = await Promise.allSettled(CHANNELS.map(async (name) => {
    const res = await fetch(`https://t.me/s/${name}`, { headers: { 'user-agent': BROWSER_UA }, signal: AbortSignal.timeout(ANSWERS_WITHIN_MS) });
    if (!res.ok) throw new Error(`t.me/s/${name}: HTTP ${res.status}`);
    return postsOf(await res.text(), now);
  }));
  return read.flatMap((r) => {
    if (r.status === 'fulfilled') return r.value;
    console.error('channel not read', r.reason);
    return [];
  }).sort((a, b) => b.on.localeCompare(a.on)).slice(0, AT_MOST);
}
