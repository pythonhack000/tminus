import type { SupabaseClient } from '@supabase/supabase-js';
import type { Msg } from './moveBot.ts';
import { dayAt, weekPlan, WEEK_PLAN } from './moves.ts';
import { NAME, type Solver } from './study.ts';
import { portrait, type Change, type Portrait } from './portrait.ts';
import { PLAN_NAMES } from './tell.ts';
import { LINES } from './voice.ts';

/** What was seen in how he lives, sent on Sunday, with a button for each change that can be made in one tap. */

const BUTTON_MAX = 60;
const headOf = (c: Change) => (c.do === 'plan' ? `${PLAN_NAMES[c.area]}: ${c.n} в неделю` : c.do === 'item' ? [c.title, c.days ? LINES.tell.days(c.days) : '', c.time ? `в ${c.time}` : ''].filter(Boolean).join(' ') : `Отпусти «${c.title}»`);

export function portraitMessage(id: string, who: string, { say, see, set }: Portrait, used: number[] = []): Msg {
  const changes = set.map((c, i) => `${used.includes(i) ? LINES.portrait.taken : `${i + 1}.`} ${headOf(c)}. ${c.why}`);
  return {
    text: [LINES.portrait.head(who), say, see.map((s) => `· ${s}`).join('\n'), changes.join('\n')].filter(Boolean).join('\n\n'),
    keyboard: set.flatMap((c, i) => (c.do === 'drop' || used.includes(i) ? [] : [[{ text: `${LINES.portrait.set}: ${headOf(c)}`.slice(0, BUTTON_MAX), callback_data: `port:${id}:${i}` }]])),
  };
}

/** Puts one of the changes into his week. Null when there is nothing to put: taken already, or not a change. */
export async function takeChange(db: SupabaseClient, owner: string, id: string, index: number, now: number): Promise<Msg | null> {
  const { data, error } = await db.from('portraits').select('answer, used, solver').eq('user_id', owner).eq('id', id).maybeSingle();
  if (error) throw error;
  const read = portrait.safeParse(data?.answer), change = read.data?.set[index], used = (data?.used ?? []) as number[];
  if (!read.data || !change || change.do === 'drop' || used.includes(index)) return null;
  if (change.do === 'plan') {
    const saved = await db.from('life_settings').select('week_plan').eq('user_id', owner).maybeSingle();
    if (saved.error) throw saved.error;
    const plan = { ...(weekPlan.nullable().catch(null).parse(saved.data?.week_plan ?? null) ?? WEEK_PLAN), [change.area]: change.n };
    const put = await db.from('life_settings').upsert({ user_id: owner, week_plan: plan }, { onConflict: 'user_id' });
    if (put.error) throw put.error;
  } else {
    const goal = change.goal ? await db.from('goals').select('id').eq('user_id', owner).eq('title', change.goal).is('done_at', null).maybeSingle() : null;
    if (goal?.error) throw goal.error;
    const saved = await db.from('day_items').insert({
      user_id: owner, title: change.title, days: change.days, on_day: change.days ? null : dayAt(now), at_time: change.time, goal_id: goal?.data?.id ?? null,
    });
    if (saved.error) throw saved.error;
  }
  const taken = [...used, index], marked = await db.from('portraits').update({ used: taken }).eq('id', id).eq('user_id', owner);
  if (marked.error) throw marked.error;
  return portraitMessage(id, NAME[data!.solver as Solver], read.data, taken);
}
