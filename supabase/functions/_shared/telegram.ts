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

/** A file he sent, fetched through the Bot API; the URL carries the token, so errors are redacted upstream. */
export async function telegramFile(fileId: string): Promise<{ bytes: Uint8Array; size: number }> {
  const info = await fetch(`https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}/getFile`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ file_id: fileId }),
  }).then((r) => r.json());
  if (!info.ok) throw new Error(`getFile: ${info.description}`);
  const file = await fetch(`https://api.telegram.org/file/bot${env('TELEGRAM_BOT_TOKEN')}/${info.result.file_path}`);
  if (!file.ok) throw new Error(`file download ${file.status}`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  return { bytes, size: bytes.length };
}
