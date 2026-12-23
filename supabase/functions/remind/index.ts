import { checkKey, env, json, serviceClient } from '../_shared/http.ts';
import { effectiveDeadline, fail, ok } from '../_shared/opportunity.ts';
import { digest, digestKeyboard, dueReminders, type RemindItem } from '../_shared/reminders.ts';
import { intoApp, sendTelegram } from '../_shared/telegram.ts';
import { scoutMissed } from '../_shared/watchdog.ts';
import type { SupabaseClient } from '@supabase/supabase-js';

const ACTIVE = ['want', 'drafting', 'ready', 'submitted', 'in_progress'];

type TrackRow = {
  id: string;
  status: string;
  opportunity: { id: string; title: string; apply_deadline: string | null };
  milestones: { id: string; title: string; due_at: string | null; done_at: string | null }[];
};

/** Tells the owner when the scout routine sent no summary by its deadline; once a day, and never blocks reminders. */
async function alertIfScoutMissed(db: SupabaseClient, owner: string, now: Date, sent: ReadonlySet<string>) {
  const alert = scoutMissed(now, sent);
  if (!alert) return;
  try {
    await sendTelegram(alert.text);
  } catch (e) {
    console.error('remind: scout alert not sent', e instanceof Error ? e.message : String(e));
    return;
  }
  const { error } = await db.from('reminders_sent').insert({ user_id: owner, reminder_key: alert.key });
  if (error) console.error('remind: scout alert sent but not recorded', error.message);
}

Deno.serve(async (req) => {
  const denied = checkKey(req, 'x-cron-key', 'CRON_KEY');
  if (denied) return denied;

  const owner = env('OWNER_USER_ID');
  const db = serviceClient();

  const [tracks, overrides, sentRows] = await Promise.all([
    db.from('tracks')
      .select('id, status, opportunity:opportunities(id, title, apply_deadline), milestones(id, title, due_at, done_at)')
      .eq('user_id', owner)
      .in('status', ACTIVE),
    db.from('opportunity_overrides').select('opportunity_id, fields').eq('user_id', owner),
    db.from('reminders_sent').select('reminder_key').eq('user_id', owner),
  ]);
  const failed = tracks.error ?? overrides.error ?? sentRows.error;
  if (failed) return json(fail(`read failed: ${failed.message}`), 500);

  const override = new Map((overrides.data ?? []).map((o) => [o.opportunity_id, o.fields as Record<string, string>]));
  const items: RemindItem[] = (tracks.data as unknown as TrackRow[]).flatMap((t) => {
    const fields = override.get(t.opportunity.id) ?? {};
    const title = fields.title ?? t.opportunity.title;
    // Submitted applications only remind about their open milestones, not the closed application deadline.
    const deadline = t.status === 'submitted' ? [] : [{ key: `track:${t.id}`, title, dueAt: effectiveDeadline(fields, t.opportunity.apply_deadline) }];
    const steps = t.milestones
      .filter((m) => !m.done_at)
      // The due date is in the key, so moving a step's deadline starts its reminders over.
      .map((m) => ({ key: `milestone:${m.id}:${m.due_at}`, title: `${title}: ${m.title}`, dueAt: m.due_at, step: { id: m.id, title: m.title } }));
    return [...deadline, ...steps];
  });

  const now = new Date();
  const sent = new Set((sentRows.data ?? []).map((r) => r.reminder_key));
  await alertIfScoutMissed(db, owner, now, sent);

  const due = dueReminders(items, now, sent);
  const text = digest(due);
  if (!text) return json(ok({ sent: 0 }));

  try {
    await sendTelegram(text, [...digestKeyboard(due), ...intoApp()]);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('remind: telegram send failed', message);
    return json(fail(`telegram send failed, ${due.length} reminders kept for the next run: ${message}`), 502);
  }

  const { error } = await db.from('reminders_sent').insert(due.map((r) => ({ user_id: owner, reminder_key: r.key })));
  if (error) {
    console.error('remind: sent but not recorded', error.message);
    return json(fail(`sent, but recording failed (may repeat next run): ${error.message}`), 500);
  }
  return json(ok({ sent: due.length }));
});
