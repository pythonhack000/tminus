import { useState, type FormEvent } from 'react';
import { MilestoneLine } from '../board/MilestoneLine';
import { TMinusClock } from '../board/TMinusClock';
import { formatDushanbe } from '../lib/countdown';
import type { Milestone, MyOpportunity } from '../lib/types';
import { moneyLine } from '../radar/money';
import { fromDushanbeInput, toDushanbeInput } from './dushanbeInput';

type Props = {
  item: MyOpportunity;
  milestones: Milestone[];
  now?: Date;
  onSaveOverride: (v: { opportunityId: string; fields: Record<string, string | null> }) => void;
  onToggleMilestone: (id: string, done: boolean) => void;
};

export function OpportunityView({ item, milestones, now, onSaveOverride, onToggleMilestone }: Props) {
  const [edited, setEdited] = useState<{ title: string; apply_deadline: string | null } | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const title = edited?.title ?? item.title;
  const deadline = edited ? edited.apply_deadline : item.apply_deadline;
  const money = moneyLine(item);
  const isIn = !['new', 'want', 'skip'].includes(item.track_status);

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const fields = {
      title: String(form.get('title') ?? '').trim() || item.title,
      apply_deadline: fromDushanbeInput(String(form.get('deadline') ?? '')),
    };
    onSaveOverride({ opportunityId: item.id, fields });
    setEdited(fields);
    setIsEditing(false);
  }

  return (
    <article className="opp">
      <a className="opp__back" href="#/">Back to board</a>
      {isEditing ? (
        <form className="opp__edit" onSubmit={save}>
          <label>Title<input name="title" defaultValue={title} required /></label>
          <label>
            Deadline, Dushanbe time
            <input name="deadline" type="datetime-local" defaultValue={deadline ? toDushanbeInput(deadline) : ''} />
          </label>
          <div className="opp__editActions">
            <button type="submit">Save</button>
            <button type="button" onClick={() => setIsEditing(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <header className="opp__head">
          <h1 className="opp__title">{title}</h1>
          <button type="button" className="opp__editBtn" onClick={() => setIsEditing(true)}>Edit</button>
        </header>
      )}
      <TMinusClock deadline={deadline} now={now} />
      <dl className="find__facts">
        <div><dt>Deadline</dt><dd>{deadline ? formatDushanbe(deadline) : 'No fixed date'}</dd></div>
        {!isIn && <div><dt>Can I enter</dt><dd><span className="verdict">{item.verdict ?? 'maybe'}</span> {item.reason ?? 'not checked yet'}</dd></div>}
        {money && <div><dt>Money</dt><dd>{money}</dd></div>}
        {item.summary && <div><dt>About</dt><dd>{item.summary}</dd></div>}
        {item.kind === 'product' ? (
          <div><dt>Idea</dt><dd><a href="#/ideas">Demand check and notes in the Atlas</a></dd></div>
        ) : (
          <div><dt>Rules</dt><dd><a href={item.url} target="_blank" rel="noopener noreferrer">{new URL(item.url).host}</a></dd></div>
        )}
      </dl>
      {item.project_path && (
        <p className="opp__project">
          Project <code>{item.project_path.replace(/^\/Users\/[^/]+/, '~')}</code>
          {item.checked_at && <span>, checked {formatDushanbe(item.checked_at)}</span>}
        </p>
      )}
      {milestones.length > 0 && (
        <section aria-label="Milestones" className="opp__milestones">
          <MilestoneLine milestones={milestones} onToggle={onToggleMilestone} />
          <ol className="steps">
            {milestones.map((m) => (
              <li key={m.id} data-done={Boolean(m.done_at)}>
                <span className="steps__title">{m.title}{m.due_at && `, ${formatDushanbe(m.due_at)}`}</span>
                {m.evidence && <span className="steps__evidence">{m.evidence}</span>}
              </li>
            ))}
          </ol>
        </section>
      )}
      {item.kind !== 'product' && <p className="opp__later">Application drafts arrive in the next version.</p>}
    </article>
  );
}
