import type { RealtimeChannel } from '@supabase/supabase-js';
import { z } from 'zod';
import { supabase } from '../lib/supabase';

/*
 * The wire between his phone and his Mac: what happens to her in one place is felt in the other at once.
 * Private to him (migration 037), and nothing sent over it is kept. Without it both sides work as before.
 */

const CLAUDE = ['idle', 'work', 'think', 'ask', 'done'] as const;
export const MINDS = ['lilit', 'gemini', 'deepseek', 'grok'] as const;
export type Mind = (typeof MINDS)[number];
const QUESTION_MAX = 3000, ANSWER_MAX = 8000;
export const pullSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('deed'), what: z.string().regex(/^[a-z]{1,16}$/) }),
  z.object({ kind: z.literal('poke') }),
  z.object({ kind: z.literal('jump') }),
  z.object({ kind: z.literal('study') }),
  z.object({ kind: z.literal('claude'), state: z.enum(CLAUDE), back: z.boolean() }),
  z.object({ kind: z.literal('ask'), id: z.uuid(), to: z.enum(['lilit', 'all']), text: z.string().min(1).max(QUESTION_MAX) }),
  z.object({ kind: z.literal('word'), text: z.string().min(1).max(QUESTION_MAX) }),
  z.object({ kind: z.literal('verdict'), wish: z.string().regex(/^[\w-]{1,50}$/), yes: z.boolean() }),
  z.object({ kind: z.literal('answer'), id: z.uuid(), who: z.enum(MINDS), text: z.string().max(ANSWER_MAX), over: z.boolean(), lost: z.boolean() }),
]);
/** deed: a button did its work. poke: she was touched. jump: she was thrown over here. study: there are ideas for Claude to look into. claude: what Claude is at on the Mac; back: it is the answer to a jump.
    ask: a question for the minds on the Mac. answer: what one of them has said so far; over: that is all; lost: nothing will come.
    word: he wrote to her in the bot. verdict: he pressed yes or no there under what she asked. Both come from the server. */
export type Pull = z.infer<typeof pullSchema>;
export type Side = 'phone' | 'mac';

const EVENT = 'pull';
let channel: RealtimeChannel | null = null;
let sides: ReadonlySet<Side> = new Set();
const ears = new Set<(pull: Pull) => void>();
const eyes = new Set<() => void>();
const meet = (now: ReadonlySet<Side>): void => { sides = now; eyes.forEach((seen) => seen()); };

/** Whether the other side is there to feel it. */
export const reaches = (side: Side): boolean => sides.has(side);
export const pull = (what: Pull): void => { if (channel && sides.size > 1) void channel.send({ type: 'broadcast', event: EVENT, payload: what }); };
export const onPull = (heard: (pull: Pull) => void): (() => void) => {
  ears.add(heard);
  return () => { ears.delete(heard); };
};

/** Told whenever the other side comes or goes. */
export const onSides = (seen: () => void): (() => void) => {
  eyes.add(seen);
  return () => { eyes.delete(seen); };
};

export function hear(payload: unknown): void {
  const said = pullSchema.safeParse(payload);
  if (said.success) ears.forEach((heard) => heard(said.data));
}

/** Holds the wire as long as the page lives. Hands back the way to let go of it. */
export function string(side: Side): () => void {
  let gone = false;
  void supabase.auth.getSession().then(async ({ data }) => {
    const uid = data.session?.user.id;
    if (!uid || gone) return;
    await supabase.realtime.setAuth();
    if (gone) return;
    const own = supabase.channel(`life:${uid}`, { config: { private: true, broadcast: { self: false }, presence: { key: side } } });
    channel = own
      .on('broadcast', { event: EVENT }, ({ payload }) => hear(payload))
      .on('presence', { event: 'sync' }, () => meet(new Set(Object.keys(own.presenceState()) as Side[])))
      .subscribe((status) => { if (status === 'SUBSCRIBED') void own.track({ side }); });
  });
  return () => {
    gone = true;
    meet(new Set());
    if (channel) void supabase.removeChannel(channel);
    channel = null;
  };
}
