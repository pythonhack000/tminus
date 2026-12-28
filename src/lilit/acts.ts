import type { QueryKey } from '@tanstack/react-query';
import { KEYS, unwrap } from '../lib/queries';
import { supabase } from '../lib/supabase';
import type { Goal, Item } from '../../supabase/functions/_shared/moves';
import type { Drill } from '../../supabase/functions/_shared/sets';
import type { Told } from '../../supabase/functions/_shared/inbox';
import { pull, reaches } from '../life/wire';
import { onMac, studyMac } from './mac';
import type { Said } from './outbox';
import {
  type About,
  dayOf, msOfDay, kindOfHolding, kindOfStream, postKindOf, postStatusOf, statusOfWord,
  type Draft, type Find, type Holding, type Idea, type Opp, type Play, type ServerKey, type SettingsRow, type Track,
} from './live';

export const LIVE = {
  pipe: ['life', 'pipeline'] as const,
  ideas: ['life', 'own-ideas'] as const,
  money: ['life', 'lilit-money'] as const,
  investments: ['life', 'investments'] as const,
  posts: ['life', 'posts'] as const,
  studies: ['life', 'studies'] as const,
  events: ['life', 'week'] as const,
  marks: ['life', 'marks'] as const,
  board: ['life', 'board'] as const,
  history: ['life', 'history'] as const,
};
/** What each kind of write changes on the server, to be read again once it lands. */
const REFRESH = {
  track: [KEYS.opps, KEYS.milestones, LIVE.pipe, ['life', 'score'], LIVE.events, LIVE.money, LIVE.board, LIVE.history, LIVE.studies, ['life', 'today']],
  snooze: [['life', 'snoozes']],
  note: [['life', 'notes'], LIVE.ideas, LIVE.board],
  idea: [LIVE.ideas, LIVE.events],
  study: [LIVE.studies],
  money: [LIVE.money, LIVE.events, LIVE.investments, LIVE.board],
  post: [LIVE.posts],
  settings: [LIVE.money, LIVE.board],
  mark: [LIVE.marks, LIVE.board, LIVE.history],
  move: [LIVE.board],
  scene: [LIVE.board, LIVE.history],
  /** A note can touch any of it. */
  tell: [['life', 'notes'], ['life', 'score'], KEYS.opps, KEYS.milestones, LIVE.marks, LIVE.pipe, LIVE.ideas, LIVE.money, LIVE.investments, LIVE.posts, LIVE.events, LIVE.board, LIVE.history],
} satisfies Record<string, QueryKey[]>;

export type Writer = {
  run(keys: ServerKey[], refresh: QueryKey[], job: () => Promise<unknown>): Promise<unknown>;
  soon(id: string, keys: ServerKey[], refresh: QueryKey[], job: () => Promise<unknown>, ms?: number): void;
  cancel(id: string): void;
  refresh(keys: QueryKey[]): void;
  undoMs: number;
};

type Snapshot = { tracks: Track[]; play: Play[]; holdings: Holding[] };
type Entry = { stream: string; note: string; amount: number; cur: 'tjs' | 'usd' };
type Plan = { steps: [string, boolean][]; draft: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Rows made on the phone a moment ago have a temporary id until the server answers; those are not written. */
const isUuid = (id: string | undefined): id is string => Boolean(id && UUID.test(id));
const stamp = () => new Date().toISOString();
const today = () => dayOf(Date.now());
const MOVE: Record<number, string> = { 1: 'steps', 2: 'draft', 3: 'submitted' };
const TITLE_MAX = 120;
const POST_MAX = 8000;
const NEXT_MAX = 300;
const NOTE_MAX = 300;
// The server seeds the steps of a build in English and for bookings only.
const BUILD_STEPS: Record<string, string> = {
  'Demand checked with owners': 'Спрос проверен живыми людьми',
  'Booking core: data model and admin': 'Основа: данные и админка',
  'Clickable flow in a Telegram Mini App': 'Путь клиента, который можно прокликать',
  'Working MVP with one real business': 'Первая версия у одного живого клиента',
  'Payments and reminders': 'Оплата и напоминания',
  'First 10 real bookings': 'Первые 10 настоящих заказов',
};

/**
 * A track taken a moment ago has no server ids on the phone yet. Writes run one after another,
 * so by the time a later write runs, the take has landed and the ids can be read back.
 */
async function idsOf(t: Track): Promise<{ trackId: string; stepIds: string[] }> {
  if (isUuid(t.trackId)) return { trackId: t.trackId, stepIds: t.stepIds ?? [] };
  const row = await unwrap<{ id: string; milestones: { id: string; sort: number }[] }>(supabase.from('tracks')
    .select('id, milestones(id, sort)').eq('opportunity_id', t.id).single());
  return { trackId: row.id, stepIds: [...row.milestones].sort((a, b) => a.sort - b.sort).map((m) => m.id) };
}

const EXT: Record<string, string> = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/mpeg': 'mp3' };

async function ownerId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('not signed in');
  return id;
}

/** An amount typed in one currency, in the currency of the row it pays into. */
const into = (entry: Entry, currency: string, rate: number) => {
  const from = entry.cur.toUpperCase();
  const sum = from === currency ? entry.amount : currency === 'USD' ? entry.amount / rate : entry.amount * rate;
  return Math.round(sum * 100) / 100;
};

/**
 * Server writes behind the screens' handlers. Each one is called next to the local change the screen already
 * made, holds the keys it touches until it lands, and leaves the truth to the server.
 */
export function makeActs(w: Writer, st: () => Snapshot, rate: () => number, before: Map<string, string | null>) {
  const trackOf = (oppId: string | undefined) => st().tracks.find((t) => t.id === oppId)?.trackId ?? null;
  /** Somebody has to answer a question he just asked: Claude on the Mac, or Gemini when the Mac sleeps. */
  const wake = (id: string, refresh: QueryKey[]) => {
    if (onMac()) studyMac();
    else if (reaches('mac')) pull({ kind: 'study' });
    else void supabase.functions.invoke('life-note', { body: { study: id } }).then(() => w.refresh(refresh));
  };
  // Settings changed in a row (typing a rate, then the theme) go out as one write once the screen is quiet.
  let unsaved: Partial<SettingsRow> = {};
  const decide = (item: Opp, status: 'want' | 'skip', then?: (trackId: string, owner: string) => Promise<unknown>) => {
    if (!before.has(item.id)) before.set(item.id, item.trackId);
    return w.run(['decided', 'tracks'], REFRESH.track, async () => {
      const owner = await ownerId();
      const row = await unwrap<{ id: string }>(supabase.from('tracks')
        .upsert({ user_id: owner, opportunity_id: item.id, status, updated_at: stamp() }, { onConflict: 'user_id,opportunity_id' })
        .select('id').single());
      await then?.(row.id, owner);
    });
  };

  const sorted = async (body: Record<string, unknown>): Promise<Told> => {
    const { data, error } = await supabase.functions.invoke<{ success: boolean; error: string | null; data: { told: Told | null } }>('life-note', { body });
    if (error) throw error;
    if (!data?.success) throw new Error(data?.error ?? 'note not saved');
    w.refresh(REFRESH.tell);
    return data.data.told ?? { text: null, filed: null, deeds: [], waiting: true, answer: null };
  };

  return {
    /** Swiped right: the track with the app's steps for its kind and the draft template, unless it had its own. */
    take: (item: Opp, plan: Plan) => decide(item, 'want', async (trackId, owner) => {
      await unwrap(supabase.from('tracks').update({ draft: plan.draft }).eq('id', trackId).is('draft', null));
      const { count, error } = await supabase.from('milestones').select('id', { count: 'exact', head: true }).eq('track_id', trackId);
      if (error) throw new Error(error.message);
      if (!count) {
        await unwrap(supabase.from('milestones').insert(plan.steps.map(([title], sort) => ({ user_id: owner, track_id: trackId, title, sort, source: 'rules' }))));
      }
    }),
    skip: (item: Opp) => decide(item, 'skip'),
    snooze: (item: Opp, until: number) => w.run(['later'], REFRESH.snooze, () =>
      unwrap(supabase.from('card_snoozes').upsert({ opportunity_id: item.id, until: dayOf(until) }, { onConflict: 'user_id,opportunity_id' }))),
    /** Takes the last swipe back: a snooze is lifted, a track the swipe made is deleted, one that was there goes back to new. */
    undo: ({ id, dir }: { id: string; dir: string }) => {
      if (dir === 'later') return w.run(['later'], REFRESH.snooze, () => unwrap(supabase.from('card_snoozes').delete().eq('opportunity_id', id)));
      if (!before.has(id)) return undefined;
      const prior = before.get(id);
      before.delete(id);
      return w.run(['decided', 'tracks'], REFRESH.track, () => unwrap(prior
        ? supabase.from('tracks').update({ status: 'new', updated_at: stamp() }).eq('id', prior)
        : supabase.from('tracks').delete().eq('opportunity_id', id)));
    },
    /** One change to a track as the sheet made it: ticked steps, a stage moved forward, a loss with its reason or a reason found later, the draft. */
    track: (was: Track | undefined, now: Track | undefined) => {
      if (!was || !now) return;
      const ticks = now.steps.flatMap(([, done], i) => (done !== was.steps[i]?.[1] ? [{ i, done }] : []));
      const lost = now.result && !now.result.won && !was.result ? now.result : null;
      const move = lost ? 'lost' : now.stage !== was.stage ? MOVE[now.stage] : undefined;
      if (ticks.length || move) {
        void w.run(['tracks', 'stats'], REFRESH.track, async () => {
          const ids = await idsOf(was);
          for (const t of ticks) {
            const id = ids.stepIds[t.i];
            if (id) await unwrap(supabase.from('milestones').update(t.done ? { done_at: stamp(), source: 'manual' } : { done_at: null }).eq('id', id));
          }
          if (move) await unwrap(supabase.rpc('life_track_move', { p_track: ids.trackId, p_to: move, p_why: lost?.why ?? null }));
        });
      }
      const why = was.result && now.result && !now.result.won && !was.result.won && now.result.why !== was.result.why ? now.result.why : undefined;
      if (why) {
        void w.run(['tracks', 'stats'], REFRESH.track, async () => {
          const { trackId } = await idsOf(was);
          await unwrap(supabase.from('tracks').update({ loss_reason: why }).eq('id', trackId));
        });
      }
      if (now.draft !== was.draft) {
        w.soon(`draft:${was.id}`, ['tracks'], [LIVE.pipe], async () => {
          const { trackId } = await idsOf(was);
          await unwrap(supabase.from('tracks').update({ draft: now.draft, updated_at: stamp() }).eq('id', trackId));
        });
      }
    },
    /** Writes what set.settings changed; the first write makes his row, later ones touch only the columns they name. */
    settings: (row: Partial<SettingsRow>) => {
      unsaved = { ...unsaved, ...row };
      w.soon('settings', ['settings'], REFRESH.settings, () => {
        const change = unsaved;
        unsaved = {};
        // An earlier job may already have taken this change with its own.
        if (!Object.keys(change).length) return Promise.resolve();
        return unwrap(supabase.from('life_settings').upsert(change, { onConflict: 'user_id' }));
      });
    },
    /** A prayer ticked for himself. The row's day is the one on his screen, even if midnight passes before it lands. */
    mark: (day: string, what: string, on: boolean) => w.run(['marks'], REFRESH.mark, () => unwrap(on
      ? supabase.from('day_marks').upsert({ day, what }, { onConflict: 'user_id,day,what', ignoreDuplicates: true })
      : supabase.from('day_marks').delete().eq('day', day).eq('what', what))),
    /** The move on the screen is done: a step is ticked where it lives, a habit becomes a scene of the week. */
    did: (key: string, note: string | null) => {
      const [kind, id] = key.split(':');
      return w.run(['board', 'tracks'], REFRESH.track, () => unwrap(kind === 'step'
        ? supabase.from('milestones').update({ done_at: stamp(), source: 'manual' }).eq('id', id).is('done_at', null)
        : supabase.from('scenes').insert({ kind, note: note?.slice(0, NOTE_MAX) ?? null, ...(kind === 'own' && { item_id: id }) })));
    },
    /** Ticked by mistake: today's scene goes. One the bot keeps a film for has no note here to say so, and stays. */
    undid: (key: string, day: string) => {
      const [kind, id] = key.split(':');
      return w.run(['board'], REFRESH.scene, async () => {
        const today = supabase.from('scenes').delete().eq('kind', kind).is('tg_file_id', null).gte('at', new Date(msOfDay(day)).toISOString());
        const gone = await unwrap<{ id: string }[]>((id ? today.eq('item_id', id) : today).select('id'));
        if (!gone.length) throw new Error(`no scene of ${kind} to take back`);
      });
    },
    /** His own thing on the list. It has its id from the phone, so it can be ticked before the server answers. */
    item: ({ id, title, days, on, time, goal, part, min }: Item) => w.run(['board'], REFRESH.move, () =>
      unwrap(supabase.from('day_items').upsert({ id, title, days, on_day: on, at_time: time, goal_id: goal ?? null, part: part ?? null, minutes: min ?? null }, { onConflict: 'id' }))),
    trained: ({ id, spot, words, on }: Drill) => w.run(['board'], REFRESH.move, () =>
      unwrap(supabase.from('drills').insert({ id, spot, words, done: true, on_day: on }))),
    untrained: (id: string) => w.run(['board'], REFRESH.move, () => unwrap(supabase.from('drills').delete().eq('id', id))),
    dropItem: (id: string) => w.run(['board'], REFRESH.move, () => unwrap(supabase.from('day_items').delete().eq('id', id))),
    goal: ({ id, title, by }: Pick<Goal, 'id' | 'title' | 'by'>) => w.run(['board'], REFRESH.move, () =>
      unwrap(supabase.from('goals').upsert({ id, title, by_day: by }, { onConflict: 'id' }))),
    /** He got there, or took it back: it stands among the wins as long as it is reached. */
    reached: (id: string, at: number | null) => w.run(['board'], REFRESH.scene, () =>
      unwrap(supabase.from('goals').update({ done_at: at && new Date(at).toISOString() }).eq('id', id))),
    dropGoal: (id: string) => w.run(['board'], REFRESH.move, () => unwrap(supabase.from('goals').delete().eq('id', id))),
    /** Not now: the move is off the table until tomorrow, in the bot too. */
    nah: (day: string, key: string) => w.run(['board'], REFRESH.move, () =>
      unwrap(supabase.from('move_skips').upsert({ day, key }, { onConflict: 'user_id,day,key', ignoreDuplicates: true }))),
    /** A submitted track won: a prize in money becomes a waiting income with the day they promised to pay. */
    win: (t: Track, usd: number, due: number | null) => w.run(['tracks', 'stats', 'play'], REFRESH.track, async () => {
      const { trackId } = await idsOf(t);
      await unwrap(supabase.rpc('life_track_move', { p_track: trackId, p_to: 'won', p_prize_usd: usd, p_due: due ? dayOf(due) : null }));
    }),

    /**
     * Something he said, typed or photographed. The file goes to Storage, the server sorts it and answers what it made.
     * It stands outside the line of writes: the server may think for ten seconds, and a tick must not wait for that.
     */
    tell: async ({ id, at, text, voice, photo }: Said): Promise<Told> => {
      const file = voice ? { bucket: 'voice', blob: voice.blob, mime: voice.mime, ext: EXT[voice.mime] ?? 'webm' } : photo && { bucket: 'photos', blob: photo, mime: 'image/jpeg', ext: 'jpg' };
      const path = file && `${await ownerId()}/${id}.${file.ext}`;
      if (file && path) {
        const { error } = await supabase.storage.from(file.bucket).upload(path, file.blob, { contentType: file.mime });
        // Sent before the network went: the file is there already.
        if (error && !/exists/i.test(error.message)) throw error;
      }
      return sorted({ id, at, ...(text && { text }), ...(voice && { voice: { path, duration: voice.duration, mime: voice.mime } }), ...(photo && { photo: { path } }) });
    },
    /** She listens once more to a voice note she heard no words in. */
    again: (noteId: string): Promise<Told> => sorted({ again: noteId }),
    /** Takes back one thing she made of a note; false when it can no longer be taken back. */
    untell: async (deed: string): Promise<boolean> => {
      const gone = await unwrap<boolean>(supabase.rpc('untell', { p_deed: deed }));
      w.refresh(REFRESH.tell);
      return gone;
    },
    fileNote: (noteId: string, ideaId: string) => {
      if (!isUuid(noteId) || !isUuid(ideaId)) return undefined;
      return w.run(['notes', 'ideas'], REFRESH.note, () => unwrap(supabase.from('inbox_notes').update({ idea_id: ideaId }).eq('id', noteId)));
    },
    newIdea: (noteId: string, title: string) => w.run(['notes', 'ideas'], [...REFRESH.note, ...REFRESH.idea], async () => {
      const idea = await unwrap<{ id: string }>(supabase.from('ideas')
        .insert({ user_id: await ownerId(), title: title.slice(0, TITLE_MAX), status: 'spark' }).select('id').single());
      if (isUuid(noteId)) await unwrap(supabase.from('inbox_notes').update({ idea_id: idea.id }).eq('id', noteId));
    }),
    /** His own idea, written down by hand. */
    addIdea: ({ id, t, pitch }: { id: string; t: string; pitch: string }) => w.run(['ideas'], REFRESH.idea, async () =>
      unwrap(supabase.from('ideas').insert({ id, user_id: await ownerId(), title: t.slice(0, TITLE_MAX), pitch, status: 'spark' }))),
    /** Claude on the Mac studies them. If the Mac sleeps, Gemini does, and the answer is waited for outside of the queue of writes. */
    study: (id: string, ideas: string[], wish: string, about?: About) => w.run(['studies'], REFRESH.study, async () => {
      await unwrap(supabase.from('idea_studies').insert({
        id, idea_ids: ideas, wish, ...(about && 'track' in about ? { track_id: about.track } : about ? { post_id: about.post } : {}),
      }));
      // A new idea, an application and a post are forged only where the web and the other minds are: on the Mac, now or when it wakes.
      if (ideas.length || onMac() || reaches('mac')) wake(id, REFRESH.study);
    }),
    /** Gone for good only once the undo is gone. */
    dropStudy: (id: string) => w.soon(`drop-study:${id}`, ['studies'], REFRESH.study, () => unwrap(supabase.from('idea_studies').delete().eq('id', id)), w.undoMs),
    keepStudy: (id: string) => w.cancel(`drop-study:${id}`),
    takeStudy: (id: string) => w.run(['ideas', 'studies'], [...REFRESH.idea, ...REFRESH.study], () => unwrap(supabase.rpc('take_study', { p_study: id }))),
    /** A find he keeps becomes his idea, under its Russian name: the track started from it takes the name too. */
    takeFind: (f: Find) => w.run(['ideas', 'finds'], REFRESH.idea, () => unwrap(supabase.from('ideas')
      .update({ status: 'spark', title: f.t.slice(0, TITLE_MAX), ...(f.pitch ? { pitch: f.pitch } : {}) }).eq('id', f.id))),
    /** Thrown out for good only once the undo is gone. */
    dropFind: (id: string) => w.soon(`drop-find:${id}`, ['finds'], [LIVE.ideas], () =>
      unwrap(supabase.from('ideas').update({ status: 'dismissed' }).eq('id', id)), w.undoMs),
    /** Back among the finds, whether it was thrown out or taken. */
    keepFind: (id: string) => {
      w.cancel(`drop-find:${id}`);
      return w.run(['ideas', 'finds'], REFRESH.idea, () => unwrap(supabase.from('ideas').update({ status: 'new' }).eq('id', id)));
    },
    demand: (id: string, asked: number, yes: number) => {
      if (isUuid(id)) w.soon(`idea-demand:${id}`, ['ideas'], REFRESH.idea, () => unwrap(supabase.from('ideas').update({ owners_asked: asked, owners_yes: yes }).eq('id', id)));
    },
    /** The idea becomes an application of its own, with dated steps up to the launch. The server lets it through at three who would pay. */
    build: (i: Idea, launch: number) => {
      w.cancel(`idea-demand:${i.id}`);
      return w.run(['ideas', 'tracks'], [...REFRESH.idea, ...REFRESH.track], async () => {
        await unwrap(supabase.from('ideas').update({ owners_asked: i.asked, owners_yes: i.yes }).eq('id', i.id));
        const opp = await unwrap<string>(supabase.rpc('start_idea_track', { p_idea: i.id, p_launch: new Date(launch).toISOString() }));
        const steps = await unwrap<{ id: string; title: string }[]>(supabase.from('milestones').select('id, title, tracks!inner(opportunity_id)')
          .eq('tracks.opportunity_id', opp).in('title', Object.keys(BUILD_STEPS)));
        await Promise.all(steps.map((m) => unwrap(supabase.from('milestones').update({ title: BUILD_STEPS[m.title] }).eq('id', m.id))));
      });
    },
    patchIdea: (id: string, patch: { st?: string; next?: string; due?: number }) => {
      if (!isUuid(id)) return;
      const status = patch.st && statusOfWord(patch.st);
      if (status) void w.run(['ideas'], REFRESH.idea, () => unwrap(supabase.from('ideas').update({ status }).eq('id', id)));
      if (patch.due) void w.run(['ideas'], REFRESH.idea, () => unwrap(supabase.from('ideas').update({ next_due: dayOf(patch.due!) }).eq('id', id)));
      if (patch.next !== undefined) {
        const next = patch.next.trim().slice(0, NEXT_MAX) || null;
        w.soon(`idea-next:${id}`, ['ideas'], REFRESH.idea, () => unwrap(supabase.from('ideas').update({ next_step: next }).eq('id', id)));
      }
    },

    addIncome: (e: Entry) => w.run(['incomes'], REFRESH.money, () => unwrap(supabase.from('incomes').insert({
      kind: kindOfStream(e.stream), title: (e.note || e.stream).slice(0, TITLE_MAX), amount: e.amount, currency: e.cur.toUpperCase(), received_on: today(),
    }))),
    /** Money came in for a won prize, whole or a part of it. */
    prizePaid: (playId: string, e: Entry) => {
      const prize = st().play.find((p) => p.id === playId);
      if (!prize || !isUuid(playId)) return undefined;
      const sum = into(e, prize.currency, rate());
      // The screen shows whole dollars, so a payment within a unit of what is owed closes the prize exactly.
      const exact = Math.abs(sum - prize.left) < 1 ? prize.left : sum;
      return w.run(['incomes', 'play'], REFRESH.money, () =>
        unwrap(supabase.rpc('life_income_paid', { p_income: playId, p_sum: exact, p_on: today() })));
    },
    /** Stuck money arrived: it leaves the investments as an income of what really came. */
    cashOut: (holdingId: string, e: Entry) => {
      const h = st().holdings.find((x) => x.id === holdingId);
      if (!h || !isUuid(holdingId)) return undefined;
      return w.run(['incomes', 'holdings'], REFRESH.money, () => unwrap(supabase.rpc('invest_cash_out', {
        p_investment: holdingId, p_amount: into(e, h.cur.toUpperCase(), rate()), p_on: today(), p_kind: kindOfStream(e.stream),
      })));
    },
    /** Deleted from the list; the row goes from the server only once the undo is gone. */
    dropIncome: (id: string) => {
      if (isUuid(id)) w.soon(`drop-income:${id}`, ['incomes', 'play'], REFRESH.money, () => unwrap(supabase.from('incomes').delete().eq('id', id)), w.undoMs);
    },
    keepIncome: (id: string) => w.cancel(`drop-income:${id}`),

    addHolding: (h: Holding) => {
      const kind = kindOfHolding(h.kind);
      if (!kind) return undefined;
      return w.run(['holdings'], REFRESH.money, () => unwrap(supabase.from('investments').insert({
        title: h.name.slice(0, TITLE_MAX), kind, amount: h.cost, currency: h.cur.toUpperCase(), invested_on: today(),
        qty: h.qty ?? null, price: h.price ?? null, rate: h.rate ?? null, till: h.till ? dayOf(h.till) : null, source: h.source,
      })));
    },
    priceHolding: (id: string, price: number) => {
      if (isUuid(id)) void w.run(['holdings'], [LIVE.investments], () => unwrap(supabase.from('investments').update({ price }).eq('id', id)));
    },
    sourceHolding: (id: string, source: Holding['source']) => {
      if (isUuid(id)) void w.run(['holdings'], [LIVE.investments], () => unwrap(supabase.from('investments').update({ source }).eq('id', id)));
    },
    dropHolding: (id: string) => {
      if (isUuid(id)) void w.run(['holdings'], REFRESH.money, () => unwrap(supabase.from('investments').delete().eq('id', id)));
    },

    /** A post made on the phone keeps its id on the server, so the open sheet stays on it. */
    addDraft: (d: Draft) => w.run(['drafts'], REFRESH.post, () => unwrap(supabase.from('post_drafts').insert({
      id: d.id, body: d.t.slice(0, POST_MAX), kind: postKindOf(d.kind), status: postStatusOf(d.st),
      idea_id: isUuid(d.idea) ? d.idea : null, track_id: trackOf(d.track), on_day: d.day ?? null,
    }))),
    patchDraft: (id: string, patch: { t?: string; st?: string; idea?: string; day?: string }) => {
      if (!isUuid(id)) return;
      if ('day' in patch) void w.run(['drafts'], REFRESH.post, () => unwrap(supabase.from('post_drafts').update({ on_day: patch.day ?? null }).eq('id', id)));
      if (patch.st) void w.run(['drafts'], REFRESH.post, () => unwrap(supabase.from('post_drafts').update({ status: postStatusOf(patch.st!) }).eq('id', id)));
      if (isUuid(patch.idea)) void w.run(['drafts'], REFRESH.post, () => unwrap(supabase.from('post_drafts').update({ idea_id: patch.idea }).eq('id', id)));
      if (patch.t !== undefined) {
        const body = patch.t.slice(0, POST_MAX);
        w.soon(`post:${id}`, ['drafts'], REFRESH.post, () => unwrap(supabase.from('post_drafts').update({ body }).eq('id', id)));
      }
    },
  };
}

export type Acts = ReturnType<typeof makeActs>;
