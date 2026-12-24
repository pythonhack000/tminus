import { appButton, type Keyboard } from './bot.ts';
import { env } from './http.ts';
import { LINES } from './voice.ts';

/** The button into the app that goes under a message. */
export const intoApp = (text: string = LINES.bot.look): Keyboard => appButton(text, env('LIFE_APP_URL'));

/** Plays back a voice note he once sent; Telegram keeps the sound under its file id. */
export async function sendVoice(fileId: string, caption: string): Promise<void> {
  const res = await fetch(`https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}/sendVoice`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: env('TELEGRAM_CHAT_ID'), voice: fileId, caption }),
  });
  if (!res.ok) throw new Error(`telegram sendVoice ${res.status}: ${await res.text()}`);
}

/** html: the text is Telegram HTML; the caller escapes anything that is not markup. */
export async function sendTelegram(text: string, keyboard: Keyboard = [], html = false): Promise<void> {
  const res = await fetch(`https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: env('TELEGRAM_CHAT_ID'), text, disable_web_page_preview: true,
      ...(html ? { parse_mode: 'HTML' } : {}),
      ...(keyboard.length ? { reply_markup: { inline_keyboard: keyboard } } : {}),
    }),
  });
  if (!res.ok) throw new Error(`telegram ${res.status}: ${await res.text()}`);
}
