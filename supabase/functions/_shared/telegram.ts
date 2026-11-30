import { env } from './http.ts';

type Button = { text: string; callback_data: string };

export async function sendTelegram(text: string, keyboard: Button[][] = []): Promise<void> {
  const res = await fetch(`https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: env('TELEGRAM_CHAT_ID'), text, disable_web_page_preview: true,
      ...(keyboard.length ? { reply_markup: { inline_keyboard: keyboard } } : {}),
    }),
  });
  if (!res.ok) throw new Error(`telegram ${res.status}: ${await res.text()}`);
}
