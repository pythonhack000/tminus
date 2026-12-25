import type { Button, Keyboard } from './bot.ts';
import type { serviceClient } from './http.ts';
import { answers, boardRow, closes, dayAt, dayPlan, dayScore, episode, firstAfterBreak, habitOf, HABITS, isFree, nextMove, posted, season, waitingAt, type Board, type Habit, type Move, type SceneKind, type Season, type Slot, type Task } from './moves.ts';
import { prayerTimes } from './prayer.ts';
import { clockOf, rhythmOf, type Place } from './rhythm.ts';
import { isPrayer, meantAt, owedAt, setMark, type Prayer } from './sets.ts';
import { LINES, pickBy } from './voice.ts';

/** What the bot says and does about moves. The rules live in moves.ts; here are the messages and the rows. */

type Db = ReturnType<typeof serviceClient>;
/** What goes out once a day at an hour of its own. */
export type Once = 'morning' | 'episode' | 'report';
export type Msg = { text: string; keyboard: Keyboard };

/** Moves that are finished in the app: the bot cannot know which card he took. */
const IN_APP: Move['kind'][] = ['pick', 'track', 'idea'];
const CAPTION_MAX = 300;

export function moveMessage(m: Move | null, s: Season, lead: string, appUrl: string): Msg {
  if (!m) return { text: LINES.move.none, keyboard: [] };
  const L = LINES.move;
  const head = m.left === null ? '' : L.left(m.left);
  const answer: Button[] = [...(IN_APP.includes(m.kind) ? [] : [{ text: m.kind === 'work' ? L.sat : m.kind === 'post' ? L.put : L.did, callback_data: `mv:did:${m.key}` }]), { text: L.nah, callback_data: `mv:nah:${m.key}` }];
  return {
    text: [[lead, head].filter(Boolean).join(' '), '', L.title(m), L.how(m, s)].join('\n').trim(),
    keyboard: m.kind === 'idea' ? [answer] : [answer, [{ text: LINES.bot.look, web_app: { url: appUrl } }]],
  };
}

export const episodeMessage = (board: Board, now: number): Msg => {
  const ep = episode(board, now);
  return { text: LINES.move.episode(ep, season(board, now)), keyboard: ep.scenes.length ? [[{ text: LINES.move.put, callback_data: 'mv:did:post' }]] : [] };
};

export const leadOf = (now: number) => pickBy(`${dayAt(now)} morning`, LINES.move.lead);

const NAME_MAX = 28;
/** A button for each thing he can tick right here, two in a row. */
const ticks = (tasks: Task[]): Keyboard => {
  const buttons = tasks.filter((t) => !IN_APP.includes(t.kind)).map((t): Button => ({ text: LINES.move.row(t).name.slice(0, NAME_MAX), callback_data: `mv:did:${t.key}` }));
  return buttons.flatMap((_, i) => (i % 2 ? [] : [buttons.slice(i, i + 2)]));
};

/** What he can press about a part of the day: the prayer, the set after it, his things. */
function pressable(board: Board, place: Place, tasks: Task[]): Keyboard {
  const owed = owedAt(place, board.marks);
  const row: Button[] = [
    ...(owed && !owed.read ? [{ text: LINES.move.prayed, callback_data: `mv:did:pray:${owed.prayer}` }] : []),
    ...(owed && !owed.moved ? [{ text: LINES.move.set, callback_data: `mv:did:set:${owed.prayer}` }] : []),
  ];
  return [...(row.length ? [row] : []), ...ticks(tasks)];
}

/** What he said he would do after the prayer of this part, while the set is open. */
const setAt = (board: Board, place: Place, day: string): string | null => {
  const owed = owedAt(place, board.marks);
  return owed && !owed.moved ? meantAt(board.drills, owed.prayer, day) : null;
};

const DAY_MS = 864e5, LATE = 3;
/** A part of the day has begun, or an hour of it is gone with nothing done. `key` is what a clip sent in answer would close. */
export function slotMessage(board: Board, slot: Slot, now: number, appUrl: string): Msg & { key: string } {
  const place = slot.replace('+', '') as Place, day = dayAt(now), all = dayPlan(board, now), tasks = waitingAt(all, place);
  // Ten things at bedtime are a wall, not a push: a few are named, and before sleep none.
  const open = place === 'bed' ? [] : all.filter((t) => t.from < rhythmOf(day)[place] && t.at === null && !t.skipped), late = open.slice(0, LATE);
  const text = slot === place
    ? LINES.move.begins(place, tasks, isFree(day), clockOf(prayerTimes(day).sunrise.getTime()), clockOf(prayerTimes(dayAt(now + DAY_MS)).fajr.getTime()), setAt(board, place, day))
    : LINES.move.poke(tasks);
  return {
    text: [text, late.length ? LINES.move.late(late, open.length - late.length) : ''].filter(Boolean).join('\n\n'),
    keyboard: [...pressable(board, place, [...tasks, ...late]), [{ text: LINES.bot.look, web_app: { url: appUrl } }]],
    key: (['film', 'body'] as const).find((h) => tasks.some((t) => habitOf(t) === h)) ?? tasks[0]?.key ?? `pray:${place}`,
  };
}

export async function readBoard(db: Db, owner: string, now: number): Promise<Board> {
  const { data, error } = await db.rpc('move_board', { p_day: dayAt(now), p_user: owner });
  if (error) throw error;
  return boardRow.parse(data);
}

/** Books the slot before the message goes out; false when another run already has it. */
export async function bookSlot(db: Db, owner: string, now: number, slot: Slot | Once, key: string): Promise<boolean> {
  const { data, error } = await db.from('move_calls')
    .upsert({ user_id: owner, day: dayAt(now), slot, key }, { onConflict: 'user_id,day,slot', ignoreDuplicates: true }).select('slot');
  if (error) throw error;
  return (data ?? []).length > 0;
}
export async function freeSlot(db: Db, owner: string, now: number, slot: string): Promise<void> {
  const { error } = await db.from('move_calls').delete().eq('user_id', owner).eq('day', dayAt(now)).eq('slot', slot);
  if (error) console.error('move: slot not freed', error.message);
}
export async function slotsSent(db: Db, owner: string, now: number): Promise<Set<string>> {
  const { data, error } = await db.from('move_calls').select('slot').eq('user_id', owner).eq('day', dayAt(now));
  if (error) throw error;
  return new Set((data ?? []).map((r) => r.slot as string));
}

/** What he hears after a scene is in: how the day stands, and a word about coming back. */
async function sceneSaid(db: Db, owner: string, now: number, kind: SceneKind): Promise<Msg> {
  const board = await readBoard(db, owner, now), last = episode(board, now).scenes.findLast((s) => s.kind === kind);
  if (!last) return { text: LINES.move.stale, keyboard: [] };
  const tasks = dayPlan(board, now), done = tasks.find((t) => t.at === last.at);
  const said = [LINES.move.closed(last.kind, dayScore(tasks, board.prayed)), last.back ? LINES.move.back : ''].filter(Boolean).join(' ');
  return stillHere(board, tasks, done?.place ?? null, said);
}

/** The answer to a press, with what is left of the same part of the day under it. */
function stillHere(board: Board, tasks: Task[], place: Place | null, said: string): Msg {
  const rest = place ? waitingAt(tasks, place) : [], keyboard = place ? pressable(board, place, rest) : [];
  return keyboard.length ? { text: [said, rest.length ? LINES.move.rest(rest) : ''].filter(Boolean).join('\n\n'), keyboard }
    : { text: said, keyboard: [[{ text: LINES.move.more, callback_data: 'mv:more:' }]] };
}

/** A prayer marked as read, or the set after it. One whose time has not come was pressed under yesterday's message. */
async function markPrayer(db: Db, owner: string, prayer: Prayer, what: string, now: number): Promise<Msg> {
  const day = dayAt(now);
  if (now < rhythmOf(day)[prayer]) return { text: LINES.move.stale, keyboard: [] };
  const before = await readBoard(db, owner, now), words = what === prayer || before.marks.includes(what) ? null : meantAt(before.drills, prayer, day);
  const { error } = await db.from('day_marks').upsert({ user_id: owner, day, what }, { onConflict: 'user_id,day,what', ignoreDuplicates: true });
  if (error) throw error;
  if (words) {
    const kept = await db.from('drills').insert({ user_id: owner, spot: prayer, words, done: true, on_day: day });
    if (kept.error) throw kept.error;
  }
  const board = await readBoard(db, owner, now);
  return stillHere(board, dayPlan(board, now), prayer, what === prayer || words ? LINES.move.marked : LINES.move.moved);
}

/** «Сделал»: a step is ticked where it lives, a habit becomes a scene. */
export async function closeMove(db: Db, owner: string, key: string, now: number): Promise<Msg> {
  const [kind, id] = key.split(':');
  if (kind === 'step' && id) {
    const { data, error } = await db.from('milestones').update({ done_at: new Date(now).toISOString(), source: 'manual' })
      .eq('id', id).eq('user_id', owner).is('done_at', null).select('id').maybeSingle();
    if (error) throw error;
    return data ? sceneSaid(db, owner, now, 'step') : { text: LINES.move.stale, keyboard: [] };
  }
  if ((kind === 'pray' || kind === 'set') && isPrayer(id ?? '')) return markPrayer(db, owner, id as Prayer, kind === 'set' ? setMark(id as Prayer) : id, now);
  const board = await readBoard(db, owner, now);
  const track = kind === 'work' && board.tracks.find((t) => t.step?.id === id);
  if (track) {
    const { error } = await db.from('scenes').insert({ user_id: owner, kind: 'work', note: `${track.title}: ${track.step?.title}`.slice(0, CAPTION_MAX) });
    if (error) throw error;
    return sceneSaid(db, owner, now, 'work');
  }
  const item = kind === 'own' && board.items.find((i) => i.id === id);
  if (item) {
    if (board.scenes.some((s) => s.item === id && dayAt(s.at) === dayAt(now))) return { text: LINES.move.stale, keyboard: [] };
    const { error } = await db.from('scenes').insert({ user_id: owner, kind: 'own', note: item.title, item_id: id });
    if (error) throw error;
    return sceneSaid(db, owner, now, 'own');
  }
  const habit = kind === 'post' ? kind : HABITS.find((h) => h === kind);
  if (!habit) return { text: LINES.move.stale, keyboard: [] };
  // The same button pressed twice, or pressed after the clip already closed it.
  if (habit === 'post' ? posted(board, now) : board.scenes.some((s) => closes(s, habit) && dayAt(s.at) === dayAt(now))) return { text: LINES.move.stale, keyboard: [] };
  const { error } = await db.from('scenes').insert({ user_id: owner, kind: habit });
  if (error) throw error;
  return sceneSaid(db, owner, now, habit);
}

const TO_SELF_MS = 6 * 3600_000;
/** What he told himself on Sunday, for the first message after a break; null when there was no break or no voice note. */
export async function pastVoice(db: Db, owner: string, board: Board, now: number): Promise<string | null> {
  const { data: calls, error } = await db.from('move_calls').select('slot, at').eq('user_id', owner).order('at', { ascending: false }).limit(60);
  if (error) throw error;
  const said = (calls ?? []).map((c) => ({ slot: c.slot as string, at: Date.parse(c.at as string) }));
  const sunday = said.find((c) => c.slot === 'episode');
  if (!sunday || !firstAfterBreak(board, said, now)) return null;
  const note = await db.from('inbox_notes').select('tg_file_id').eq('user_id', owner).eq('kind', 'voice').not('tg_file_id', 'is', null)
    .gte('created_at', new Date(sunday.at).toISOString()).lt('created_at', new Date(sunday.at + TO_SELF_MS).toISOString())
    .order('created_at').limit(1).maybeSingle();
  if (note.error) throw note.error;
  return (note.data?.tg_file_id as string | undefined) ?? null;
}

/** «Не сейчас»: this move is off the table until tomorrow, and the next one takes its place. */
export async function skipMove(db: Db, owner: string, key: string, now: number, appUrl: string): Promise<Msg> {
  const { error } = await db.from('move_skips').upsert({ user_id: owner, day: dayAt(now), key }, { onConflict: 'user_id,day,key', ignoreDuplicates: true });
  if (error) throw error;
  const board = await readBoard(db, owner, now), next = nextMove(board, now);
  return next ? moveMessage(next, season(board, now), '', appUrl) : { text: LINES.move.nothing, keyboard: [] };
}

/** A clip or a photo as a scene; null when the photo answers no camera move and belongs to his notes. */
export async function clipScene(
  db: Db, owner: string, clip: { messageId: number; fileId: string; media: 'photo' | 'video' | 'round'; caption: string }, now: number,
): Promise<Msg | null> {
  const [seen, board, calls] = await Promise.all([
    db.from('scenes').select('id').eq('user_id', owner).eq('tg_message_id', clip.messageId).maybeSingle(),
    readBoard(db, owner, now),
    db.from('move_calls').select('key, at').eq('user_id', owner).order('at', { ascending: false }).limit(4),
  ]);
  const failed = seen.error ?? calls.error;
  if (failed) throw failed;
  // Telegram sent the same message again; it was answered the first time.
  if (seen.data) return { text: '', keyboard: [] };
  const asked = answers((calls.data ?? []).map((c) => ({ key: c.key as string, at: Date.parse(c.at as string) })), board, now);
  const kind: Habit | null = asked ?? (clip.media === 'photo' ? null : 'film');
  if (!kind) return null;
  const { error } = await db.from('scenes').insert(
    { user_id: owner, kind, note: clip.caption.slice(0, CAPTION_MAX) || null, media: clip.media, tg_file_id: clip.fileId, tg_message_id: clip.messageId },
  );
  if (error) throw error;
  return sceneSaid(db, owner, now, kind);
}
