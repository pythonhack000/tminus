import { parseUpdate, type Keyboard } from '../_shared/bot.ts';
import { statsLine, weekLoad, type Stats } from '../_shared/load.ts';
import { awaiting, awaitingMessage, funnelMessage, RESPONSES, type AppTrack, type FunnelRow } from '../_shared/apply.ts';
import { env, json, redactToken, safeEqualHeader, serviceClient } from '../_shared/http.ts';
import { callGemini } from '../_shared/gemini.ts';
import { fileByReaction, fileNote, moveByReply, understandNote } from '../_shared/inbox.ts';
import { inboxDb } from '../_shared/inboxDb.ts';
import { callMac } from '../_shared/mac.ts';
import { clipScene, closeMove, moveMessage, readBoard, skipMove } from '../_shared/moveBot.ts';
import { nextMove, season } from '../_shared/moves.ts';
import { noteFile } from '../_shared/noteFiles.ts';
import { takeChange } from '../_shared/portraitBot.ts';
import { intoApp } from '../_shared/telegram.ts';
import { snooze, undoDeed } from '../_shared/tellBot.ts';
import { LINES } from '../_shared/voice.ts';
import { fail, ok } from '../_shared/opportunity.ts';

const API = () => `https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}`;
const MAX_AWAITING = 5;
/** The wire takes no more in one question. */
const WORD_MAX = 3000;
/** The bot's face, kept beside the app: the letter it makes of its own body, moving. */
const FACE = 'ebatoria.mp4';
const PROFILE = {
  name: 'Ебатория',
  about: 'Дела, идеи и бабки в одном месте. Заведует Лилит, она хамит.',
  description: 'Лилит, наглая секретарша. Держит в одном месте дела, идеи и бабки одного человека. Если ты не он, иди гуляй.',
};

declare const EdgeRuntime: { waitUntil(task: Promise<unknown>): void };
async function tg(method: string, body: Record<string, unknown>): Promise<boolean> {
  const res = await fetch(`${API()}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).catch((e) => {
    // A failed connection names the URL, and the URL carries the token.
    throw new Error(`telegram ${method}: ${redactToken(e instanceof Error ? e.message : String(e))}`);
  });
  if (!res.ok) console.error(`telegram ${method} ${res.status}: ${await res.text()}`);
  return res.ok;
}

type Msg = { text: string; keyboard: Keyboard };

const payload = ({ text, keyboard }: Msg) => ({
  chat_id: Number(env('TELEGRAM_CHAT_ID')),
  text,
  disable_web_page_preview: true,
  reply_markup: { inline_keyboard: keyboard },
});
const send = (msg: Msg) => tg('sendMessage', payload(msg));

async function loadApps(db: ReturnType<typeof serviceClient>, owner: string): Promise<AppTrack[]> {
  const { data, error } = await db.rpc('bot_tracks', { p_user: owner });
  if (error) throw error;
  return (data ?? []) as AppTrack[];
}

/** Applications a week old with no final answer, one message each, so every one gets its own buttons. */
async function sendAwaiting(db: ReturnType<typeof serviceClient>, owner: string, now: Date): Promise<void> {
  for (const t of awaiting(await loadApps(db, owner), now).slice(0, MAX_AWAITING)) await send(awaitingMessage(t));
}

/** Hands his words to her on the Mac, who answers in this chat by herself. */
async function tellMac(db: ReturnType<typeof serviceClient>, owner: string, words: string): Promise<boolean> {
  await tg('sendChatAction', { chat_id: Number(env('TELEGRAM_CHAT_ID')), action: 'typing' });
  return callMac(db, owner, { kind: 'word', text: words.slice(0, WORD_MAX) });
}

const inboxDeps = (db: ReturnType<typeof serviceClient>, owner: string) =>
  inboxDb(db, owner, { reply: async (text, keyboard = []) => { await send({ text, keyboard }); }, fileBytes: noteFile(db), gemini: callGemini, mac: (words) => tellMac(db, owner, words) });

/** One-time setup, called with the cron key: point the bot at this function, publish its commands and put the app beside the message field. */
async function setup(): Promise<Response> {
  const url = `${env('SUPABASE_URL')}/functions/v1/telegram`;
  const hook = await fetch(`${API()}/setWebhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url, secret_token: env('TELEGRAM_WEBHOOK_SECRET'), allowed_updates: ['message', 'callback_query', 'message_reaction'] }),
  }).then((r) => r.json());
  const commands = await tg('setMyCommands', {
    commands: [
      { command: 'lilit', description: 'Открыть Ебаторию' },
      { command: 'week', description: 'Что горит на неделе' },
      { command: 'stats', description: 'Счёт: подал, выиграл, проебал' },
      { command: 'funnel', description: 'Кто ответил на отклики' },
    ],
  });
  const button = await tg('setChatMenuButton', {
    chat_id: Number(env('TELEGRAM_CHAT_ID')),
    menu_button: { type: 'web_app', text: PROFILE.name, web_app: { url: env('LIFE_APP_URL') } },
  });
  return hook.ok ? json(ok({ webhook: url, commands, button })) : json(fail(`setWebhook failed: ${hook.description}`), 502);
}

/** The bot's name, texts and moving photo. Apart from the setup because Telegram lets a bot change its name only a few times a day. */
async function putOnFace(): Promise<Response> {
  const face = await fetch(new URL(FACE, env('LIFE_APP_URL')));
  if (!face.ok) return json(fail(`${FACE}: ${face.status}`), 502);
  const form = new FormData();
  form.set('photo', JSON.stringify({ type: 'animated', animation: 'attach://face', main_frame_timestamp: 0 }));
  form.set('face', new Blob([await face.arrayBuffer()], { type: 'video/mp4' }), FACE);
  const photo = await fetch(`${API()}/setMyProfilePhoto`, { method: 'POST', body: form }).then((r) => r.json());
  if (!photo.ok) console.error('telegram setMyProfilePhoto:', photo.description);
  return json(ok({
    photo: photo.ok ? true : photo.description,
    name: await tg('setMyName', { name: PROFILE.name }),
    about: await tg('setMyShortDescription', { short_description: PROFILE.about }),
    description: await tg('setMyDescription', { description: PROFILE.description }),
  }));
}

const CHORES: Record<string, () => Promise<Response>> = { 1: setup, face: putOnFace };

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(fail('method not allowed'), 405);

  // Diagnostics with the cron key: what Telegram says about delivering updates here (no token in the answer).
  if (new URL(req.url).searchParams.get('setup') === 'info') {
    if (!safeEqualHeader(req, 'x-cron-key', 'CRON_KEY')) return json(fail('unauthorized'), 401);
    const info = await fetch(`${API()}/getWebhookInfo`).then((r) => r.json());
    const { url, pending_update_count, last_error_date, last_error_message, allowed_updates } = info.result ?? {};
    return json(ok({ url, pending_update_count, last_error_date, last_error_message, allowed_updates }));
  }
  const chore = CHORES[new URL(req.url).searchParams.get('setup') ?? ''];
  if (chore) return safeEqualHeader(req, 'x-cron-key', 'CRON_KEY') ? chore() : json(fail('unauthorized'), 401);
  // The two weekly messages, called by cron: Monday's week, and Sunday's question about unanswered applications, which cron knows as batch.
  const run = new URL(req.url).searchParams.get('run');
  const internal = run === 'week' || run === 'batch';
  if (internal && !safeEqualHeader(req, 'x-cron-key', 'CRON_KEY')) return json(fail('unauthorized'), 401);
  // Telegram signs every webhook call with the secret given at setup.
  if (!internal && !safeEqualHeader(req, 'x-telegram-bot-api-secret-token', 'TELEGRAM_WEBHOOK_SECRET')) return json(fail('unauthorized'), 401);

  const action = internal
    ? ({ kind: 'command', name: run } as const)
    : parseUpdate(await req.json().catch(() => ({})), Number(env('TELEGRAM_CHAT_ID')));
  if (action.kind === 'ignore') return json(ok({ ignored: true }));

  const db = serviceClient();
  const owner = env('OWNER_USER_ID');
  const now = new Date();

  if (action.kind === 'word') {
    const there = await tellMac(db, owner, action.text);
    if (!there) await send({ text: LINES.mac.away, keyboard: [] });
    return json(ok({ handled: 'word', there }));
  }

  if (action.kind === 'verdict') {
    const there = await callMac(db, owner, { kind: 'verdict', wish: action.wish, yes: action.yes });
    await tg('answerCallbackQuery', { callback_query_id: action.callbackId, text: there ? (action.yes ? LINES.mac.does : LINES.mac.leaves) : LINES.mac.away });
    // The question stays with its buttons until the Mac has heard the answer.
    if (there) await tg('editMessageReplyMarkup', { chat_id: Number(env('TELEGRAM_CHAT_ID')), message_id: action.messageId });
    return json(ok({ handled: 'verdict', there }));
  }

  if (action.kind === 'reaction') {
    try {
      await fileByReaction(action.messageId, inboxDeps(db, owner));
      return json(ok({ handled: 'reaction' }));
    } catch (e) {
      console.error('telegram: reaction not filed', redactToken(e instanceof Error ? e.message : JSON.stringify(e)));
      return json(fail('reaction not filed'), 503);
    }
  }

  if (action.kind === 'clip') {
    try {
      const said = await clipScene(db, owner, action, now.getTime());
      if (said?.text) await send(said);
      return json(ok({ handled: 'clip' }));
    } catch (e) {
      console.error('telegram: clip not saved', redactToken(e instanceof Error ? e.message : JSON.stringify(e)));
      return json(fail('clip not saved'), 503);
    }
  }

  if (action.kind === 'note') {
    // Stored before the answer and understood after it, so a slow transcription never makes Telegram resend.
    const deps = inboxDeps(db, owner);
    try {
      const { kind, messageId, fileId, text } = action.incoming;
      // A bare photo sent after she asked for one is the proof of that move; with a caption it is a note, as before.
      if (kind === 'photo' && !text && messageId && fileId) {
        const said = await clipScene(db, owner, { messageId, fileId, media: 'photo', caption: '' }, now.getTime());
        if (said) {
          if (said.text) await send(said);
          return json(ok({ handled: 'scene' }));
        }
      }
      if (await moveByReply(action.incoming, deps)) return json(ok({ handled: 'moved' }));
      const saved = await fileNote(action.incoming, deps);
      if (saved) {
        EdgeRuntime.waitUntil(understandNote(saved.id, action.incoming, deps)
          .catch((e) => console.error('telegram: note follow-up failed', redactToken(e instanceof Error ? e.message : String(e)))));
      }
      return json(ok({ handled: 'note', duplicate: !saved }));
    } catch (e) {
      console.error('telegram: note not saved', redactToken(e instanceof Error ? e.message : JSON.stringify(e)));
      // Not a 200: Telegram delivers the update again, and the note is not lost.
      return json(fail('note not saved'), 503);
    }
  }

  try {
    if (action.kind === 'command') {
      if (action.name === 'week') {
        const [tracks, drops, stats] = await Promise.all([
          db.rpc('bot_tracks', { p_user: owner }), db.rpc('drop_stats', { p_user: owner }), db.rpc('track_stats', { p_user: owner }),
        ]);
        const failed = tracks.error ?? drops.error ?? stats.error;
        if (failed) throw failed;
        const stalled = (drops.data ?? []).map((r: { stalled_step: string }) => r.stalled_step);
        const text = weekLoad(tracks.data ?? [], now, stalled, (stats.data ?? [])[0] as Stats | undefined);
        await send({ text, keyboard: intoApp(LINES.bot.open) });
      } else if (action.name === 'batch') {
        await sendAwaiting(db, owner, now);
      } else if (action.name === 'funnel') {
        const { data, error } = await db.rpc('apply_funnel', { p_user: owner });
        if (error) throw error;
        await send({ text: funnelMessage((data ?? []) as FunnelRow[]), keyboard: [] });
        await sendAwaiting(db, owner, now);
      } else if (action.name === 'stats') {
        const { data, error } = await db.rpc('track_stats', { p_user: owner });
        if (error) throw error;
        const row = (data ?? [])[0] as Stats | undefined;
        await send({ text: (row && statsLine(row)) ?? LINES.bot.noStats, keyboard: intoApp() });
      } else {
        await send({ text: action.name === 'lilit' ? LINES.bot.lilit : LINES.bot.hello, keyboard: intoApp() });
      }
      return json(ok({ handled: action.name }));
    }

    if (action.kind === 'move') {
      const at = now.getTime(), app = env('LIFE_APP_URL');
      const more = async () => {
        const board = await readBoard(db, owner, at);
        return moveMessage(nextMove(board, at), season(board, at), '', app);
      };
      const said = action.op === 'did' ? await closeMove(db, owner, action.key, at)
        : action.op === 'nah' ? await skipMove(db, owner, action.key, at, app) : await more();
      await tg('answerCallbackQuery', { callback_query_id: action.callbackId });
      // The episode stays in the chat as he read it; the answer to its button comes under it.
      if (action.op === 'more' || action.key === 'post') await send(said);
      else await tg('editMessageText', { ...payload(said), message_id: action.messageId });
      return json(ok({ handled: `move ${action.op}` }));
    }

    if (action.kind === 'undo' || action.kind === 'snooze') {
      const said = action.kind === 'undo' ? await undoDeed(db, owner, action.id, now.getTime()) : await snooze(db, owner, action.id, now.getTime());
      if (said) await tg('editMessageText', { ...payload(said), message_id: action.messageId });
      const text = said ? (action.kind === 'undo' ? LINES.tell.undone : undefined) : LINES.tell.stuck;
      await tg('answerCallbackQuery', { callback_query_id: action.callbackId, text });
      return json(ok({ handled: action.kind }));
    }

    if (action.kind === 'outdated') {
      await tg('editMessageText', { ...payload({ text: LINES.bot.outdated, keyboard: intoApp() }), message_id: action.messageId });
      await tg('answerCallbackQuery', { callback_query_id: action.callbackId });
      return json(ok({ handled: 'outdated' }));
    }

    let answer: string;
    if (action.op === 'port') {
      const said = await takeChange(db, owner, action.id, action.index, now.getTime());
      if (said) await tg('editMessageText', { ...payload(said), message_id: action.messageId });
      answer = said ? LINES.portrait.done : LINES.portrait.stale;
    } else if (action.op === 'resp') {
      const response = RESPONSES[action.index];
      if (response) {
        const { error } = await db.rpc('record_response', { p_track: action.id, p_response: response, p_note: 'from Telegram' });
        if (error) throw error;
      }
      answer = response ? LINES.bot.answered : LINES.bot.badAnswer;
    } else {
      const { data, error } = await db
        .from('milestones')
        .update({ done_at: now.toISOString(), source: 'manual' })
        .eq('id', action.id)
        .eq('user_id', owner)
        .is('done_at', null)
        .select('title')
        .maybeSingle();
      if (error) throw error;
      // A reminder's button can be pressed again later; the first press wins.
      answer = data ? LINES.bot.ticked(data.title) : LINES.bot.tickedBefore;
    }
    await tg('answerCallbackQuery', { callback_query_id: action.callbackId, text: answer });
    return json(ok({ handled: action.op }));
  } catch (e) {
    console.error('telegram: handler failed', redactToken(e instanceof Error ? e.message : JSON.stringify(e)));
    if ('callbackId' in action) await tg('answerCallbackQuery', { callback_query_id: action.callbackId, text: LINES.bot.failed });
    // 200 so Telegram does not retry the same update forever.
    return json(ok({ error: 'handler failed' }));
  }
});
