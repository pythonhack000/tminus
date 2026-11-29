import type { Milestone } from '../lib/types';

export function MilestoneLine({ milestones, onToggle }: { milestones: Milestone[]; onToggle: (id: string, done: boolean) => void }) {
  if (!milestones.length) return null;
  const done = milestones.filter((m) => m.done_at).length;
  return (
    <div className="milestones">
      <ol className="milestones__ticks">
        {milestones.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              className="tick"
              data-done={Boolean(m.done_at)}
              aria-pressed={Boolean(m.done_at)}
              title={m.title}
              onClick={() => onToggle(m.id, !m.done_at)}
            >
              <span className="sr-only">{m.title}</span>
            </button>
          </li>
        ))}
      </ol>
      <span className="milestones__count">{done}/{milestones.length}</span>
    </div>
  );
}
