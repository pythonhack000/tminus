import { checkKey, env, json, redactToken, serviceClient } from '../_shared/http.ts';
import { callGemini } from '../_shared/gemini.ts';
import { GIVES_UP, sortAgain } from '../_shared/inbox.ts';
import { inboxDb } from '../_shared/inboxDb.ts';
import { incomingOf, noteFile, WAITING, type WaitingRow } from '../_shared/noteFiles.ts';
import { morningMessage, type MorningRow } from '../_shared/morning.ts';
import { bookSlot, episodeMessage, freeSlot, leadOf, moveMessage, pastVoice, readBoard, slotsSent, type Msg, type Once } from '../_shared/moveBot.ts';
import { dayPlan, dueSlot, idleGoal, nextMove, sceneRow, season, type Slot } from '../_shared/moves.ts';
import { fail, ok } from '../_shared/opportunity.ts';
import { hoursOf } from '../_shared/prayer.ts';
import { rewordSteps } from '../_shared/stepsRu.ts';
import { intoApp, sendTelegram, sendVoice } from '../_shared/telegram.ts';
import { pickToday, takenThemes, type Candidate } from '../_shared/today.ts';
import { ring } from '../_shared/tellBot.ts';
import { LINES } from '../_shared/voice.ts';
import { parseWeekPlan, weekRequest, type AtlasRef, type WeekNote } from '../_shared/weekIdeas.ts';
import { askGemini, openAsks } from '../_shared/asks.ts';
import { dayFacts, reportText } from '../_shared/report.ts';
import { habits, LOOK_MS } from '../_shared/portrait.ts';

type Db = ReturnType<typeof serviceClient>;

const TAKEN = ['want', 'drafting', 'in_progress', 'submitted', 'accepted', 'rejected'];
const KEPT_IDEAS = ['spark', 'research', 'building', 'launched'];
const RADAR_ALL = 500;
const WEEK_MS = 7 * 86400_000;
const SORT_AT_ONCE = 5;
const ASKS_AT_ONCE = 1; // it is slow, and the next run is ten minutes away
const REST_MS = 5 * 86400_000;
// What Google says when the money or the day's share is gone, or the key no longer opens the door.
const REFUSED = /gemini (401|402|403|429)/, UNREAD = /gemini 400/;
// Notes that got stuck within a day of each other are one outage, and he hears about it once.
const OUTAGE_MS = 86400_000;
const dushanbeDay = (now: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dushanbe' }).format(now);

/** Fixes today's portion (unless the Mini App already did) and tells him how many per pile. */
async function morning(db: Db, owner: string, now: Date) {
  await rewordSteps(db, owner).catch((e) => console.error('life-daily: steps not reworded', redactToken(e instanceof Error ? e.message : String(e))));
  const [radar, taken] = await Promise.all([
    db.rpc('bot_radar', { p_user: owner, p_limit: RADAR_ALL }),
    db.from('tracks').select('status, opportunities(themes)').eq('user_id', owner).in('status', TAKEN),
  ]);
  if (radar.error) throw radar.error;
  if (taken.error) throw taken.error;
  const rows = (radar.data ?? []) as (Candidate & MorningRow)[];
  const history = (taken.data ?? []).map((t) => ({
    track_status: t.status as string,
    themes: (t.opportunities as unknown as { themes: string[] | null } | null)?.themes ?? null,
  }));
  const picks = pickToday(rows.map((r) => ({ ...r, track_status: null })), now, takenThemes(history));
  const { data: stored, error } = await db.rpc('claim_today', {
    p_day: dushanbeDay(now), p_user: owner,
    p_picks: picks.map(({ opportunity_id, pile, rank }) => ({ opportunity_id, pile, rank })),
  });
  if (error) throw error;
  const msg = morningMessage(stored ?? [], rows, env('LIFE_APP_URL'), now);
  const at = now.getTime(), board = await readBoard(db, owner, at), move = nextMove(board, at);
  if (!move || board.voice === 'mute') {
    await sendTelegram(msg.text, msg.keyboard);
    return { picks: stored?.length ?? 0, move: null };
  }
  const first = moveMessage(move, season(board, at), leadOf('morning', at), env('LIFE_APP_URL')), idle = idleGoal(board, at);
  const key = await sayOnce(db, owner, at, 'morning', move.key, { text: [msg.text, LINES.move.day(dayPlan(board, at)), idle && LINES.move.idleGoal(idle.title, idle.late), first.text].filter(Boolean).join('\n\n'), keyboard: first.keyboard });
  return { picks: stored?.length ?? 0, move: key };
}

/** Sends once per slot. The slot is booked first, so two runs at the same minute cannot both speak, and freed when Telegram refused. */
async function sayOnce(db: Db, owner: string, now: number, slot: Slot | Once, key: string, msg: Msg) {
  if (!await bookSlot(db, owner, now, slot, key)) return null;
  try {
    await sendTelegram(msg.text, msg.keyboard);
  } catch (e) {
    await freeSlot(db, owner, now, slot);
    throw e;
  }
  return key;
}

/** The move for this part of the day; silent when the slot has not come, he has no moves left or he silenced her. */
async function slotMove(db: Db, owner: string, now: number) {
  const [board, sent] = await Promise.all([readBoard(db, owner, now), slotsSent(db, owner, now)]);
  const slot = dueSlot(board, hoursOf(now), sent, now), move = slot && nextMove(board, now);
  if (!slot || !move) return { slot, move: null };
  const voice = move.why === 'back' ? await pastVoice(db, owner, board, now) : null;
  const said = await sayOnce(db, owner, now, slot, move.key, moveMessage(move, season(board, now), leadOf(slot, now), env('LIFE_APP_URL')));
  if (said && voice) await sendVoice(voice, LINES.move.pastSelf).catch((e) => console.error('life-daily: voice not played', redactToken(String(e))));
  return { slot, move: said };
}

/** Sunday evening: the week told back to him as an episode, with three shots to film. */
async function sayEpisode(db: Db, owner: string, now: number) {
  const board = await readBoard(db, owner, now);
  if (board.voice === 'mute') return { episode: null };
  return { episode: await sayOnce(db, owner, now, 'episode', 'film', episodeMessage(board, now)) && season(board, now).n };
}

/** Half past eleven at night: what went out today, what got done, what is next. */
async function sayReport(db: Db, owner: string, now: number) {
  const { mute, ...facts } = await dayFacts(db, owner, now);
  if (mute) return { report: null };
  return { report: await sayOnce(db, owner, now, 'report', 'day', { text: reportText(facts, dushanbeDay(new Date(now))), keyboard: intoApp() }) };
}

/** Tries the waiting notes again. When the hour of tries is over he hears why it is stuck, once for a whole outage. */
async function sortWaiting(db: Db, owner: string, now: Date) {
  let why = '';
  const deps = inboxDb(db, owner, {
    reply: sendTelegram, fileBytes: noteFile(db),
    gemini: (body, other) => callGemini(body, other).catch((e) => { why = String(e); throw e; }),
  });
  const { data, error } = await db.rpc('notes_to_sort').eq('user_id', owner).order('tries').order('created_at').limit(SORT_AT_ONCE).select(WAITING);
  if (error) throw error;
  const done = await sortAgain(((data ?? []) as WaitingRow[]).map((r) => ({ id: r.id, tries: r.tries, inc: incomingOf(r) })), deps);
  if (!done.gaveUp) return done;
  const left = await db.from('inbox_notes').select('tries, created_at').eq('user_id', owner).is('sorted_at', null);
  if (left.error) throw left.error;
  const given = left.data.filter((n) => n.tries >= GIVES_UP && now.getTime() - Date.parse(n.created_at) < OUTAGE_MS);
  if (given.length === done.gaveUp) await sendTelegram(LINES.tell.gaveUp(left.data.length, REFUSED.test(why) ? 'broke' : !why || UNREAD.test(why) ? 'odd' : 'down'));
  return done;
}

/** The questions the Mac did not get to. */
async function answerWaiting(db: Db, owner: string, now: Date) {
  let answered = 0;
  for (const asked of await openAsks(db, owner, ASKS_AT_ONCE, 'gemini', now.getTime())) {
    const told = await askGemini(db, owner, asked, callGemini);
    if (!told) continue;
    answered += 1;
    await sendTelegram(told.text, told.keyboard);
  }
  return answered;
}

/** Once a week a model looks at how he lives, if there is anything to look at and he has not asked for it himself lately. */
async function weekPortrait(db: Db, owner: string, now: Date) {
  const since = (ms: number) => new Date(now.getTime() - ms).toISOString();
  const [lately, past] = await Promise.all([
    db.from('portraits').select('id').eq('user_id', owner).gte('created_at', since(REST_MS)).limit(1),
    db.rpc('life_scenes', { p_since: since(LOOK_MS), p_user: owner }),
  ]);
  if (lately.error) throw lately.error;
  if (past.error) throw past.error;
  if (lately.data.length || !habits(sceneRow.array().parse(past.data), [], null, now.getTime()).enough) return false;
  const { error } = await db.from('portraits').insert({ user_id: owner });
  if (error) throw error;
  return true;
}

/** A new idea a week from the forge, unless he has been at it himself. The Mac takes it when it is awake. */
async function weekForge(db: Db, owner: string, now: Date) {
  const lately = await db.from('idea_studies').select('id').eq('user_id', owner).gte('created_at', new Date(now.getTime() - REST_MS).toISOString()).limit(1);
  if (lately.error) throw lately.error;
  if (lately.data.length) return false;
  const { error } = await db.from('idea_studies').insert({ user_id: owner, idea_ids: [] });
  if (error) throw error;
  return true;
}

/** Sorts the week's loose notes into the atlas: onto ideas he has, or into new sparks. */
async function weekIdeas(db: Db, owner: string, now: Date) {
  const since = new Date(now.getTime() - WEEK_MS).toISOString();
  const [notes, ideas] = await Promise.all([
    db.from('inbox_notes').select('id, body, note_deeds(id)').eq('user_id', owner).is('idea_id', null).eq('transcribed', true).gte('created_at', since),
    db.from('ideas').select('id, title, pitch').eq('user_id', owner).in('status', KEPT_IDEAS),
  ]);
  if (notes.error) throw notes.error;
  if (ideas.error) throw ideas.error;
  // A workout or a payment told by voice has gone where it belongs already.
  const week: WeekNote[] = (notes.data ?? []).filter((n) => !n.note_deeds.length).map(({ id, body }) => ({ id, body }));
  const atlas = (ideas.data ?? []) as AtlasRef[];
  if (!week.length) return { created: 0, attached: 0 };

  const plan = parseWeekPlan(await callGemini(weekRequest(week, atlas)), week, atlas);
  for (const idea of plan.create) {
    const { data, error } = await db.from('ideas')
      .insert({ user_id: owner, origin: 'owner', status: 'spark', title: idea.title, pitch: idea.pitch }).select('id').single();
    if (error) throw error;
    const linked = await db.from('inbox_notes').update({ idea_id: data.id, routed_by: 'week' }).in('id', idea.note_ids).eq('user_id', owner);
    if (linked.error) {
      // An idea with none of its notes is noise in the atlas; the notes stay loose for next week's run.
      await db.from('ideas').delete().eq('id', data.id);
      throw linked.error;
    }
  }
  for (const { note_id, idea_id } of plan.attach) {
    const linked = await db.from('inbox_notes').update({ idea_id, routed_by: 'week' }).eq('id', note_id).eq('user_id', owner);
    if (linked.error) throw linked.error;
  }
  if (plan.create.length || plan.attach.length) await sendTelegram(LINES.bot.weekIdeas(plan.create.length, plan.attach.length));
  return { created: plan.create.length, attached: plan.attach.length };
}

// Called by cron: every morning at 08:00 Dushanbe, ?run=move every quarter of an hour, ?run=week and ?run=episode on Sunday evening,
// ?run=report at half past eleven at night,
// ?run=ring every minute something is due, ?run=sort while a note or a question waits. By hand: ?run=reword.
Deno.serve(async (req) => {
  const denied = checkKey(req, 'x-cron-key', 'CRON_KEY');
  if (denied) return denied;
  const db = serviceClient();
  const owner = env('OWNER_USER_ID');
  const now = new Date();
  try {
    const run = new URL(req.url).searchParams.get('run');
    const jobs: Record<string, () => Promise<unknown>> = {
      week: async () => ({ portrait: await weekPortrait(db, owner, now), forge: await weekForge(db, owner, now), ...(await weekIdeas(db, owner, now)) }), move: () => slotMove(db, owner, now.getTime()), episode: () => sayEpisode(db, owner, now.getTime()), report: () => sayReport(db, owner, now.getTime()),
      ring: () => ring(db, owner), sort: async () => ({ ...(await sortWaiting(db, owner, now)), answered: await answerWaiting(db, owner, now) }),
      reword: async () => ({ reworded: await rewordSteps(db, owner) }),
    };
    return json(ok(await (jobs[run ?? ''] ?? (() => morning(db, owner, now)))()));
  } catch (e) {
    // Database errors carry details and hints with row values; only the code and message leave the function.
    const { code, message: text } = (e ?? {}) as { code?: string; message?: string };
    const message = redactToken(e instanceof Error ? e.message : [code, text].filter(Boolean).join(' ') || 'unknown error');
    console.error('life-daily failed', message);
    return json(fail(message.slice(0, 500)), 502);
  }
});
