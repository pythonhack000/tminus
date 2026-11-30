import { parseUpdate, radarDetail, radarPage, rankRadar, statusMessage, stepsMessage, type BotTrack, type Keyboard } from '../_shared/bot.ts';
import { statsLine, weekLoad, type Stats } from '../_shared/load.ts';
import { env, json, safeEqualHeader, serviceClient } from '../_shared/http.ts';
import { fail, ok } from '../_shared/opportunity.ts';

const API = () => `https://api.telegram.org/bot${env('TELEGRAM_BOT_TOKEN')}`;
const HELP = 'T-minus\n/radar — все находки по тирам, листай и открывай\n/status — что сделано и что осталось по каждому проекту\n/week — что горит на этой неделе и не взял ли ты лишнего\n/stats — сколько подал, выиграл и заработал';
const RADAR_FETCH = 200;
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

async function loadRadar(db: ReturnType<typeof serviceClient>, owner: string, now: Date) {
  const { data, error } = await db.rpc('bot_radar', { p_user: owner, p_limit: RADAR_FETCH });
  if (error) throw error;
  return rankRadar(data ?? [], now);
}

function toBotTrack(row: Record<string, unknown>): BotTrack {
  return {
    id: row.id as string,
    title: row.title as string,
    status: row.status as string,
    apply_deadline: row.apply_deadline as string | null,
    checked_at: row.checked_at as string | null,
    milestones: (row.milestones as BotTrack['milestones']) ?? [],
  };
}

/** One-time setup, called with the cron key: point the bot at this function and publish its commands. */
async function setup(): Promise<Response> {
  const url = `${env('SUPABASE_URL')}/functions/v1/telegram`;
  const hook = await fetch(`${API()}/setWebhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url, secret_token: env('TELEGRAM_WEBHOOK_SECRET'), allowed_updates: ['message', 'callback_query'] }),
  }).then((r) => r.json());
  await tg('setMyCommands', {
    commands: [
      { command: 'radar', description: 'Новые находки' },
      { command: 'status', description: 'Что сделано и что осталось' },
      { command: 'week', description: 'Загрузка на неделю' },
      { command: 'stats', description: 'Счёт: подал, выиграл, призы' },
    ],
  });
  return hook.ok ? json(ok({ webhook: url })) : json(fail(`setWebhook failed: ${hook.description}`), 502);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(fail('method not allowed'), 405);

  if (new URL(req.url).searchParams.get('setup') === '1') {
    return safeEqualHeader(req, 'x-cron-key', 'CRON_KEY') ? setup() : json(fail('unauthorized'), 401);
  }
  // Server-side trigger (cron key): run a bot command for the owner, e.g. to push the Radar after a scan.
  const run = new URL(req.url).searchParams.get('run');
  const internal = run === 'radar' || run === 'status' || run === 'week';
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
        answer = added ? `На табло, план из ${added} шагов со сроками. Подробно: /status` : 'На табло.';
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
