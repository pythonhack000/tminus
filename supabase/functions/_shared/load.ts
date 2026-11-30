import { formatDushanbe } from './time.ts';

const DAY = 24 * 3600 * 1000;
const WEEK_DAYS = 7;
/** More burning steps than this in one week is more than one person finishes well. */
export const OVERLOAD_STEPS = 8;
/** Three or more final deadlines in one week means something gets dropped half-done. */
export const OVERLOAD_DEADLINES = 3;

type Step = { id: string; title: string; due_at: string | null; done_at: string | null };
export type LoadTrack = { title: string; status: string; apply_deadline: string | null; milestones: Step[] };

function plural(n: number, [one, few, many]: [string, string, string]): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} ${one}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} ${few}`;
  return `${n} ${many}`;
}

const at = (iso: string) => Date.parse(iso);

/** Kinds of work a step belongs to, checked in order; the first match wins. */
const WORK: [RegExp, string][] = [
  [/video|demo|trailer|recording/i, 'видео'],
  [/submi|devpost|sent|send|apply|application/i, 'сабмите'],
  [/blog|post|description|readme|write|text|letter|essay/i, 'тексте и блоге'],
  [/mvp|build|playable|feature|prototype|code/i, 'MVP'],
  [/rule|plan|requirement/i, 'плане'],
];
const kindOf = (step: string) => WORK.find(([re]) => re.test(step))?.[1] ?? step;

/** Where he gives up, most common first; null when he never dropped anything. */
export function dropLine(stalled: string[]): string | null {
  if (!stalled.length) return null;
  const counts = new Map<string, number>();
  for (const kind of stalled.map(kindOf)) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  const [first, ...rest] = [...counts].sort((a, b) => b[1] - a[1]);
  const tail = rest.length ? `, потом ${rest.map(([k, n]) => `${k} (${n})`).join(', ')}` : '';
  return `Брошено ${stalled.length}, чаще всего на ${first[0]} (${first[1]})${tail}`;
}

export type Stats = { submitted: number; won: number; lost: number; dropped: number; prize_usd: number };

/** The honest record: sent, won, lost, waiting, dropped and the money; null before there is any. */
export function statsLine(s: Stats): string | null {
  if (!s.submitted && !s.dropped) return null;
  const waiting = s.submitted - s.won - s.lost;
  const money = `$${Number(s.prize_usd).toLocaleString('en-US')}`;
  return `Счёт: подал ${s.submitted}, выиграл ${s.won}, не прошёл ${s.lost}, ждёт ${waiting}, брошено ${s.dropped}. Призы ${money}`;
}

/** The Monday message: what burns this week across all tracks, and a warning when it is too much. */
export function weekLoad(tracks: LoadTrack[], now: Date, stalled: string[] = [], stats?: Stats): string {
  const tail = [dropLine(stalled), stats ? statsLine(stats) : null].filter(Boolean);
  const body = weekBody(tracks, now);
  return tail.length ? `${body}\n\n${tail.join('\n')}` : body;
}

function weekBody(tracks: LoadTrack[], now: Date): string {
  const start = now.getTime();
  const end = start + WEEK_DAYS * DAY;
  const active = tracks.filter((t) => t.status !== 'submitted');

  const rows = active.map((t) => {
    const open = t.milestones.filter((m) => !m.done_at && m.due_at).sort((a, b) => at(a.due_at!) - at(b.due_at!));
    return {
      track: t,
      overdue: open.filter((m) => at(m.due_at!) <= start),
      week: open.filter((m) => at(m.due_at!) > start && at(m.due_at!) <= end),
      later: open.filter((m) => at(m.due_at!) > end),
      doneShare: t.milestones.length ? t.milestones.filter((m) => m.done_at).length / t.milestones.length : 0,
    };
  });
  const burning = rows.filter((r) => r.overdue.length || r.week.length);

  if (!burning.length) {
    const next = rows.flatMap((r) => r.later.map((m) => ({ track: r.track.title, m }))).sort((a, b) => at(a.m.due_at!) - at(b.m.due_at!))[0];
    const tail = next ? ` Следующий шаг: ${next.track}: ${next.m.title}, ${formatDushanbe(next.m.due_at!)}` : '';
    return `T-minus\nНеделя: ничего не горит.${tail}`;
  }

  const steps = burning.reduce((n, r) => n + r.overdue.length + r.week.length, 0);
  const overdue = burning.reduce((n, r) => n + r.overdue.length, 0);
  const deadlines = active.filter((t) => t.apply_deadline && at(t.apply_deadline) > start && at(t.apply_deadline) <= end).length;
  const trackWord = burning.length === 1 ? '1 треке' : `${burning.length} треках`;
  const head = `Неделя: ${plural(steps, ['шаг', 'шага', 'шагов'])} в ${trackWord}${overdue ? `, просрочено ${overdue}` : ''}`;

  const blocks = burning.map((r) => [
    `${r.track.title}${r.track.apply_deadline ? `, дедлайн ${formatDushanbe(r.track.apply_deadline)}` : ''}`,
    ...r.overdue.map((m) => `- просрочено: ${m.title} (${formatDushanbe(m.due_at!)})`),
    ...r.week.map((m) => `- ${m.title}, ${formatDushanbe(m.due_at!)}`),
  ].join('\n'));

  const lines = ['T-minus', head, ...blocks];
  if (steps > OVERLOAD_STEPS || deadlines >= OVERLOAD_DEADLINES) {
    const weakest = [...burning].sort((a, b) => a.doneShare - b.doneShare)[0].track.title;
    lines.push(`Перегруз: ${plural(steps, ['шаг', 'шага', 'шагов'])} и ${plural(deadlines, ['дедлайн', 'дедлайна', 'дедлайнов'])} за неделю. Реши, что бросить; меньше всего сделано в ${weakest}.`);
  }
  return lines.join('\n\n');
}
