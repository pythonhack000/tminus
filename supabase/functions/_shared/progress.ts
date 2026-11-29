import { z } from 'zod';

const step = z.object({
  title: z.string().trim().min(1).max(200),
  done: z.boolean(),
  evidence: z.string().trim().max(300).optional(),
  due_at: z.iso.datetime({ offset: true }).nullish(),
});

export const progressBody = z.discriminatedUnion('action', [
  z.object({ action: z.literal('list') }),
  z.object({ action: z.literal('radar'), limit: z.number().int().min(1).max(100).default(10) }),
  z.object({
    action: z.literal('apply'),
    track_id: z.guid(),
    project_path: z.string().startsWith('/').max(500).nullable(),
    steps: z.array(step).min(1).max(40),
  }),
]);

type Result = { title: string; done: boolean; changed: boolean };

/** One Telegram line when a check moved something, otherwise null. */
export function progressNote(title: string, results: Result[]): string | null {
  const newlyDone = results.filter((r) => r.changed && r.done).map((r) => r.title);
  if (!newlyDone.length) return null;
  const done = results.filter((r) => r.done).length;
  const open = results.filter((r) => !r.done).map((r) => r.title);
  return `${title}: готово ${newlyDone.join(', ')}. Сделано ${done}/${results.length}${open.length ? `, осталось: ${open.join(', ')}` : ', всё готово'}`;
}
