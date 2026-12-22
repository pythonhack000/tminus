import { checkKey, env, json, serviceClient } from '../_shared/http.ts';
import { callGemini } from '../_shared/gemini.ts';
import { redactToken } from '../_shared/inbox.ts';
import { morningMessage, type MorningRow } from '../_shared/morning.ts';
import { fail, ok } from '../_shared/opportunity.ts';
import { sendTelegram } from '../_shared/telegram.ts';
import { pickToday, takenThemes, type Candidate } from '../_shared/today.ts';
import { LINES } from '../_shared/voice.ts';
import { parseWeekPlan, weekRequest, type AtlasRef, type WeekNote } from '../_shared/weekIdeas.ts';

type Db = ReturnType<typeof serviceClient>;

const TAKEN = ['want', 'drafting', 'in_progress', 'submitted', 'accepted', 'rejected'];
const KEPT_IDEAS = ['spark', 'research', 'building', 'launched'];
const RADAR_ALL = 500;
const WEEK_MS = 7 * 86400_000;
const dushanbeDay = (now: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dushanbe' }).format(now);

/** Fixes today's portion (unless the Mini App already did) and tells him how many per pile. */
async function morning(db: Db, owner: string, now: Date) {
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
  await sendTelegram(msg.text, msg.keyboard);
  return { picks: stored?.length ?? 0 };
}

/** Sorts the week's loose notes into the atlas: onto ideas he has, or into new sparks. */
async function weekIdeas(db: Db, owner: string, now: Date) {
  const since = new Date(now.getTime() - WEEK_MS).toISOString();
  const [notes, ideas] = await Promise.all([
    db.from('inbox_notes').select('id, body').eq('user_id', owner).is('idea_id', null).eq('transcribed', true).gte('created_at', since),
    db.from('ideas').select('id, title, pitch').eq('user_id', owner).in('status', KEPT_IDEAS),
  ]);
  if (notes.error) throw notes.error;
  if (ideas.error) throw ideas.error;
  const week = (notes.data ?? []) as WeekNote[];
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

// Called by cron: every morning at 08:00 Dushanbe, and ?run=week on Sunday evening.
Deno.serve(async (req) => {
  const denied = checkKey(req, 'x-cron-key', 'CRON_KEY');
  if (denied) return denied;
  const db = serviceClient();
  const owner = env('OWNER_USER_ID');
  const now = new Date();
  try {
    const run = new URL(req.url).searchParams.get('run');
    return json(ok(run === 'week' ? await weekIdeas(db, owner, now) : await morning(db, owner, now)));
  } catch (e) {
    // Database errors carry details and hints with row values; only the code and message leave the function.
    const { code, message: text } = (e ?? {}) as { code?: string; message?: string };
    const message = redactToken(e instanceof Error ? e.message : [code, text].filter(Boolean).join(' ') || 'unknown error');
    console.error('life-daily failed', message);
    return json(fail(message.slice(0, 500)), 502);
  }
});
