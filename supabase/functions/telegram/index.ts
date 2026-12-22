import { parseUpdate, radarDetail, radarPage, rankRadar, statusMessage, stepsMessage, type BotTrack, type Keyboard } from '../_shared/bot.ts';
import { statsLine, weekLoad, type Stats } from '../_shared/load.ts';
import { awaiting, awaitingMessage, batchMessage, funnelMessage, RESPONSES, weeklyPicks, type AppTrack, type FunnelRow } from '../_shared/apply.ts';
import { env, json, safeEqualHeader, serviceClient } from '../_shared/http.ts';
import { callGemini } from '../_shared/gemini.ts';
import {
  fileByReaction, fileNote, moveByReply, projectName, redactToken, understandNote, type InboxDeps,
} from '../_shared/inbox.ts';
import type { IdeaWords } from '../_shared/route.ts';
import { fail, ok } from '../_shared/opportunity.ts';
import { pickOpportunity } from '../_shared/pick.ts';

const API = () => `https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}`;
const HELP = 'T-minus\nГолосовое, фото или текст без слэша — запишу в идеи\n/radar — все находки по тирам, листай и открывай\n/status — что сделано и что осталось по каждому проекту\n/week — что горит на этой неделе и не взял ли ты лишнего\n/stats — сколько подал, выиграл и заработал\n/batch — пачка недели: работы, стажировки, школы, гранты\n/funnel — отклики: сколько ушло, ответили, позвали';
const MAX_AWAITING = 5;
const RADAR_FETCH = 200;
// Undated jobs sort last in bot_radar, so the batch reads further than the Radar does.
const BATCH_FETCH = 2000;
// Ideas offered to Gemini as projects a note can belong to, newest first.
const IDEAS_MAX = 40;

declare const EdgeRuntime: { waitUntil(task: Promise<unknown>): void };
async function tg(method: string, body: Record<string, unknown>): Promise<void> {
  const res = await fetch(`${API()}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) console.error(`telegram ${method} ${res.status}: ${await res.text()}`);
}

type Msg = { text: string; keyboard: Keyboard; html?: boolean };

const payload = ({ text, keyboard, html }: Msg) => ({
  chat_id: Number(env('TELEGRAM_CHAT_ID')),
  text,
  disable_web_page_preview: true,
  ...(html ? { parse_mode: 'HTML' } : {}),
  reply_markup: { inline_keyboard: keyboard },
});
const send = (msg: Msg) => tg('sendMessage', payload(msg));
/** Radar pages and cards replace the same message instead of adding new ones. */
const edit = (messageId: number, msg: Msg) => tg('editMessageText', { ...payload(msg), message_id: messageId });

async function loadRadar(db: ReturnType<typeof serviceClient>, owner: string, now: Date, limit = RADAR_FETCH) {
  const { data, error } = await db.rpc('bot_radar', { p_user: owner, p_limit: limit });
  if (error) throw error;
  return rankRadar(data ?? [], now);
}

function toBotTrack(row: Record<string, unknown>): BotTrack {
  return {
    id: row.id as string,
    title: row.title as string,
    status: row.status as string,
    kind: row.kind as string | undefined,
    apply_deadline: row.apply_deadline as string | null,
    checked_at: row.checked_at as string | null,
    milestones: (row.milestones as BotTrack['milestones']) ?? [],
  };
}

async function loadApps(db: ReturnType<typeof serviceClient>, owner: string): Promise<AppTrack[]> {
  const { data, error } = await db.rpc('bot_tracks', { p_user: owner });
  if (error) throw error;
  return (data ?? []) as AppTrack[];
}

/** Applications a week old with no final answer, one message each, so every one gets its own buttons. */
async function sendAwaiting(db: ReturnType<typeof serviceClient>, owner: string, now: Date): Promise<number> {
  const waiting = awaiting(await loadApps(db, owner), now).slice(0, MAX_AWAITING);
  for (const t of waiting) await send(awaitingMessage(t));
  return waiting.length;
}

/** Five picks nobody offered before; remembered so next Sunday brings new ones. */
async function sendBatch(db: ReturnType<typeof serviceClient>, owner: string, now: Date): Promise<void> {
  const { data: seen, error } = await db.from('reminders_sent').select('reminder_key').eq('user_id', owner).like('reminder_key', 'pick:%');
  if (error) throw error;
  const offered = new Set((seen ?? []).map((r) => r.reminder_key.slice('pick:'.length)));
  const picks = weeklyPicks(await loadRadar(db, owner, now, BATCH_FETCH), offered);
  await send({ ...batchMessage(picks), html: true });
  if (picks.length) {
    const { error: saveError } = await db.from('reminders_sent').upsert(
      picks.map(({ item }) => ({ user_id: owner, reminder_key: `pick:${item.id}` })), { onConflict: 'user_id,reminder_key' },
    );
    if (saveError) console.error('telegram: batch sent but not remembered', saveError.message);
  }
  await sendAwaiting(db, owner, now);
}

/** The bot's side of the idea inbox: Telegram files, Gemini, and the notes table. */
function inboxDeps(db: ReturnType<typeof serviceClient>, owner: string): InboxDeps {
  return {
    ideas: async () => {
      const { data, error } = await db.from('ideas').select('id, title, words').eq('user_id', owner).neq('status', 'shelved')
        .order('updated_at', { ascending: false }).limit(IDEAS_MAX);
      if (error) throw error;
      return (data ?? []) as IdeaWords[];
    },
    save: async (row) => {
      const { data, error } = await db.from('inbox_notes')
        .upsert({ user_id: owner, ...row }, { onConflict: 'user_id,tg_message_id', ignoreDuplicates: true })
        .select('id').maybeSingle();
      if (error) throw error;
      return data;
    },
    update: async (id, patch) => {
      const { data, error } = await db.from('inbox_notes').update(patch).eq('id', id).eq('user_id', owner)
        .select('routed_by').maybeSingle();
      if (error) throw error;
      return data !== null && data.routed_by === null;
    },
    route: async (id, route) => {
      const { data, error } = await db.from('inbox_notes').update(route).eq('id', id).eq('user_id', owner)
        .is('routed_by', null).select('id');
      if (error) throw error;
      return (data ?? []).length > 0;
    },
    prior: async (messageId) => {
      const { data, error } = await db.from('inbox_notes').select('idea_id, created_at, transcribed').eq('user_id', owner)
        .lt('tg_message_id', messageId).order('tg_message_id', { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data ? { ideaId: data.idea_id, at: new Date(data.created_at), transcribed: data.transcribed } : null;
    },
    lastFiled: async () => {
      const { data, error } = await db.from('inbox_notes').select('idea_id, created_at').eq('user_id', owner)
        .not('idea_id', 'is', null).order('tg_message_id', { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data ? { ideaId: data.idea_id, at: new Date(data.created_at) } : null;
    },
    sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
    fileByMessage: async (messageId, idea) => {
      const { data, error } = await db.from('inbox_notes')
        .update({ idea_id: idea.id, routed_by: 'manual', routed_word: null, project: projectName(idea.title) })
        .eq('user_id', owner).eq('tg_message_id', messageId).select('id');
      if (error) throw error;
      return (data ?? []).length > 0;
    },
    reply: (text) => send({ text, keyboard: [] }),
    fileBytes: async (fileId) => {
      const info = await fetch(`${API()}/getFile`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ file_id: fileId }),
      }).then((r) => r.json());
      if (!info.ok) throw new Error(`getFile: ${info.description}`);
      const file = await fetch(`https://api.telegram.org/file/bot${env('TELEGRAM_BOT_TOKEN')}/${info.result.file_path}`);
      if (!file.ok) throw new Error(`file download ${file.status}`);
      const bytes = new Uint8Array(await file.arrayBuffer());
      return { bytes, size: bytes.length };
    },
    gemini: callGemini,
  };
}

/** One-time setup, called with the cron key: point the bot at this function and publish its commands. */
async function setup(): Promise<Response> {
  const url = `${env('SUPABASE_URL')}/functions/v1/telegram`;
  const hook = await fetch(`${API()}/setWebhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url, secret_token: env('TELEGRAM_WEBHOOK_SECRET'), allowed_updates: ['message', 'callback_query', 'message_reaction'] }),
  }).then((r) => r.json());
  await tg('setMyCommands', {
    commands: [
      { command: 'radar', description: 'Новые находки' },
      { command: 'status', description: 'Что сделано и что осталось' },
      { command: 'week', description: 'Загрузка на неделю' },
      { command: 'stats', description: 'Счёт: подал, выиграл, призы' },
      { command: 'batch', description: 'Пачка недели без хакатонов' },
      { command: 'funnel', description: 'Отклики и ответы' },
    ],
  });
  return hook.ok ? json(ok({ webhook: url })) : json(fail(`setWebhook failed: ${hook.description}`), 502);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(fail('method not allowed'), 405);

  // Diagnostics with the cron key: what Telegram says about delivering updates here (no token in the answer).
  if (new URL(req.url).searchParams.get('setup') === 'info') {
    if (!safeEqualHeader(req, 'x-cron-key', 'CRON_KEY')) return json(fail('unauthorized'), 401);
    const info = await fetch(`${API()}/getWebhookInfo`).then((r) => r.json());
    const { url, pending_update_count, last_error_date, last_error_message, allowed_updates } = info.result ?? {};
    return json(ok({ url, pending_update_count, last_error_date, last_error_message, allowed_updates }));
  }
  if (new URL(req.url).searchParams.get('setup') === '1') {
    return safeEqualHeader(req, 'x-cron-key', 'CRON_KEY') ? setup() : json(fail('unauthorized'), 401);
  }
  // Server-side trigger (cron key): run a bot command for the owner, e.g. to push the Radar after a scan.
  const run = new URL(req.url).searchParams.get('run');
  const internal = run === 'radar' || run === 'status' || run === 'week' || run === 'batch';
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

  if (action.kind === 'reaction') {
    try {
      await fileByReaction(action.messageId, inboxDeps(db, owner));
      return json(ok({ handled: 'reaction' }));
    } catch (e) {
      console.error('telegram: reaction not filed', redactToken(e instanceof Error ? e.message : JSON.stringify(e)));
      return json(fail('reaction not filed'), 503);
    }
  }

  if (action.kind === 'note') {
    // Stored before the answer and understood after it, so a slow transcription never makes Telegram resend.
    const deps = inboxDeps(db, owner);
    try {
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
      if (action.name === 'radar') {
        await send({ ...radarPage(await loadRadar(db, owner, now), 0, now), html: true });
      } else if (action.name === 'status') {
        const { data, error } = await db.rpc('bot_tracks', { p_user: owner });
        if (error) throw error;
        await send(statusMessage((data ?? []).map(toBotTrack), now));
      } else if (action.name === 'week') {
        const [tracks, drops, stats] = await Promise.all([
          db.rpc('bot_tracks', { p_user: owner }), db.rpc('drop_stats', { p_user: owner }), db.rpc('track_stats', { p_user: owner }),
        ]);
        const failed = tracks.error ?? drops.error ?? stats.error;
        if (failed) throw failed;
        const stalled = (drops.data ?? []).map((r: { stalled_step: string }) => r.stalled_step);
        await send({ text: weekLoad(tracks.data ?? [], now, stalled, (stats.data ?? [])[0] as Stats | undefined), keyboard: [] });
      } else if (action.name === 'batch') {
        await sendBatch(db, owner, now);
      } else if (action.name === 'funnel') {
        const { data, error } = await db.rpc('apply_funnel', { p_user: owner });
        if (error) throw error;
        await send({ text: funnelMessage((data ?? []) as FunnelRow[]), keyboard: [] });
        await sendAwaiting(db, owner, now);
      } else if (action.name === 'stats') {
        const { data, error } = await db.rpc('track_stats', { p_user: owner });
        if (error) throw error;
        const row = (data ?? [])[0] as Stats | undefined;
        await send({ text: `T-minus\n${(row && statsLine(row)) ?? 'Счёт пока пустой: ещё ничего не сдано и не брошено.'}`, keyboard: [] });
      } else {
        await send({ text: HELP, keyboard: [] });
      }
      return json(ok({ handled: action.name }));
    }

    let answer = '';
    if (action.op === 'pg') {
      await edit(action.messageId, { ...radarPage(await loadRadar(db, owner, now), action.page, now, action.cat), html: true });
    } else if (action.op === 'op') {
      const ranked = await loadRadar(db, owner, now);
      const found = ranked.find((r) => r.item.id === action.id);
      if (found) await edit(action.messageId, { ...radarDetail(found, action.page, now, action.cat), html: true });
      else {
        answer = 'Этой находки уже нет в Radar.';
        await edit(action.messageId, { ...radarPage(ranked, action.page, now, action.cat), html: true });
      }
    } else if (action.op === 'in' || action.op === 'skip') {
      const status = action.op === 'in' ? 'in_progress' : 'skip';
      const { error } = await db.from('tracks').upsert(
        { user_id: owner, opportunity_id: action.id, status, updated_at: now.toISOString() },
        { onConflict: 'user_id,opportunity_id' },
      );
      if (error) throw error;
      if (action.op === 'in') {
        const { data: added, error: seedError } = await db.rpc('seed_steps', { p_opportunity: action.id, p_user: owner });
        if (seedError) throw seedError;
        const { data: opp, error: kindError } = await db.from('opportunities').select('kind').eq('id', action.id).maybeSingle();
        if (kindError) throw kindError;
        const where = opp?.kind === 'hackathon'
          ? 'В хакатоны: план составит Claude в сессии проекта.'
          : 'В анкеты: Claude заполнит с тобой в ~/Projects/applications.';
        answer = `${where}${added ? ` Шагов: ${added}.` : ''} /status`;
      } else {
        answer = 'Скипнуто.';
      }
      await edit(action.messageId, { ...radarPage(await loadRadar(db, owner, now), action.page, now, action.cat), html: true });
    } else if (action.op === 'steps') {
      const { data, error } = await db.rpc('bot_tracks', { p_user: owner });
      if (error) throw error;
      const row = (data ?? []).find((r: { id: string }) => r.id === action.id);
      if (row) {
        await send(stepsMessage(toBotTrack(row)));
      } else {
        answer = 'Этот трек уже не активен.';
      }
    } else if (action.op === 'pick') {
      answer = (await pickOpportunity(db, owner, action.id, now))
        ? 'В анкеты: Claude заполнит с тобой в ~/Projects/applications. /status'
        : 'Уже взято.';
    } else if (action.op === 'resp') {
      const response = RESPONSES[action.page];
      if (!response) {
        answer = 'Непонятный ответ.';
      } else {
        const { error } = await db.rpc('record_response', { p_track: action.id, p_response: response, p_note: 'from Telegram' });
        if (error) throw error;
        answer = 'Записано в отклики. /funnel покажет счёт.';
      }
    } else if (action.op === 'unpick') {
      const { data: done, error: readError } = await db.from('milestones').select('id').eq('track_id', action.id).not('done_at', 'is', null).limit(1);
      if (readError) throw readError;
      if (done?.length) {
        answer = 'Тут уже есть сделанные шаги, не убираю.';
      } else {
        const { data, error } = await db.from('tracks').update({ status: 'skip', updated_at: now.toISOString() })
          .eq('id', action.id).eq('user_id', owner).eq('status', 'want').select('id').maybeSingle();
        if (error) throw error;
        answer = data ? 'Убрано с табло.' : 'Уже не в выбранных.';
        if (data) {
          const { data: rows, error: listError } = await db.rpc('bot_tracks', { p_user: owner });
          if (listError) throw listError;
          await edit(action.messageId, statusMessage((rows ?? []).map(toBotTrack), now));
        }
      }
    } else if (action.op === 'tick') {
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
      answer = data ? `Готово: ${data.title}` : 'Уже отмечено.';
    }
    await tg('answerCallbackQuery', { callback_query_id: action.callbackId, text: answer || undefined });
    return json(ok({ handled: action.op }));
  } catch (e) {
    const message = e instanceof Error ? e.message : JSON.stringify(e);
    console.error('telegram: handler failed', message);
    if (action.kind === 'callback') await tg('answerCallbackQuery', { callback_query_id: action.callbackId, text: 'Не вышло, попробуй ещё раз.' });
    // 200 so Telegram does not retry the same update forever.
    return json(ok({ error: message }));
  }
});
