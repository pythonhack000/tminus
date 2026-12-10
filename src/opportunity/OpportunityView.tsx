import { useState, type FormEvent } from 'react';
import { MilestoneLine } from '../board/MilestoneLine';
import { TMinusClock } from '../board/TMinusClock';
import { useLang, useT } from '../i18n';
import { dueText, formatDate } from '../lib/due';
import { verdictLabel } from '../lib/kind';
import type { Milestone, MyOpportunity, TrackStatus } from '../lib/types';
import { moneyLine } from '../radar/money';
import { fromDushanbeInput, toDushanbeInput } from './dushanbeInput';

type Props = {
  item: MyOpportunity;
  milestones: Milestone[];
  now?: Date;
  onSaveOverride: (v: { opportunityId: string; fields: Record<string, string | null> }) => void;
  onToggleMilestone: (id: string, done: boolean) => void;
  onSetStatus?: (opportunityId: string, status: TrackStatus) => void;
};

const time = (iso: string | null) => (iso ? Date.parse(iso) : Infinity);

/** Steps in the order they are due; undated ones keep their plan order at the end. */
const byDue = (steps: Milestone[]) => [...steps].sort((a, b) => time(a.due_at) - time(b.due_at) || a.sort - b.sort);

const WORKING: TrackStatus[] = ['want', 'drafting', 'ready', 'in_progress'];

export function OpportunityView({ item, milestones, now, onSaveOverride, onToggleMilestone, onSetStatus }: Props) {
  const at = now ?? new Date();
  const lang = useLang();
  const t = useT();
  const steps = byDue(milestones);
  const isWorking = Boolean(item.track_id) && WORKING.includes(item.track_status);
  const isUntouched = item.track_status === 'want' && !milestones.some((m) => m.done_at);
  const [edited, setEdited] = useState<{ title: string; apply_deadline: string | null } | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const title = edited?.title ?? item.title;
  const deadline = edited ? edited.apply_deadline : item.apply_deadline;
  const money = moneyLine(item, t);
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
      <a className="opp__back" href="#/">{t.backToBoard}</a>
      {isEditing ? (
        <form className="opp__edit" onSubmit={save}>
          <label>{t.title}<input name="title" defaultValue={title} required /></label>
          <label>
            {t.deadlineDushanbe}
            <input name="deadline" type="datetime-local" defaultValue={deadline ? toDushanbeInput(deadline) : ''} />
          </label>
          <div className="opp__editActions">
            <button type="submit">{t.save}</button>
            <button type="button" onClick={() => setIsEditing(false)}>{t.cancel}</button>
          </div>
        </form>
      ) : (
        <header className="opp__head">
          <h1 className="opp__title">{title}</h1>
          <button type="button" className="opp__editBtn" onClick={() => setIsEditing(true)}>{t.edit}</button>
        </header>
      )}
      <TMinusClock deadline={deadline} now={now} />
      <dl className="find__facts">
        <div><dt>{t.deadline}</dt><dd>{deadline ? formatDate(deadline, lang) : t.noFixedDate}</dd></div>
        {!isIn && <div><dt>{t.canIEnter}</dt><dd><span className="verdict">{verdictLabel(item.verdict, t)}</span> {item.reason ?? t.notChecked}</dd></div>}
        {money && <div><dt>{t.money}</dt><dd>{money}</dd></div>}
        {item.summary && <div><dt>{t.about}</dt><dd>{item.summary}</dd></div>}
        {item.kind === 'product' ? (
          <div><dt>{t.idea}</dt><dd><a href="#/ideas">{t.ideaLink}</a></dd></div>
        ) : (
          <div><dt>{t.rules}</dt><dd><a href={item.url} target="_blank" rel="noopener noreferrer">{new URL(item.url).host}</a></dd></div>
        )}
      </dl>
      {item.project_path && (
        <p className="opp__project">
          {t.project} <code>{item.project_path.replace(/^\/Users\/[^/]+/, '~')}</code>
          {item.checked_at && <span>{t.checked(formatDate(item.checked_at, lang))}</span>}
        </p>
      )}
      {milestones.length > 0 && (
        <section aria-label={t.milestones} className="opp__milestones">
          <MilestoneLine milestones={milestones} onToggle={onToggleMilestone} />
          <ol className="steps">
            {steps.map((m) => {
              const due = m.due_at && !m.done_at ? dueText(m.due_at, at, lang) : null;
              return (
                <li key={m.id} data-done={Boolean(m.done_at)} data-late={due?.isLate ?? false} data-soon={due?.isSoon ?? false}>
                  <span className="steps__title">
                    {m.title}
                    {m.due_at && <span className="steps__due">, {due ? due.text : formatDate(m.due_at, lang)}</span>}
                  </span>
                  {m.evidence && <span className="steps__evidence">{m.evidence}</span>}
                </li>
              );
            })}
          </ol>
        </section>
      )}
      {onSetStatus && isWorking && (
        <div className="opp__actions">
          <button type="button" className="launch__act launch__act--main" onClick={() => onSetStatus(item.id, 'submitted')}>{t.markSent}</button>
          <button type="button" className="launch__act" onClick={() => onSetStatus(item.id, 'done')}>{t.close}</button>
          {isUntouched && <button type="button" className="launch__act" onClick={() => onSetStatus(item.id, 'skip')}>{t.notForMe}</button>}
        </div>
      )}
      {item.track_status === 'submitted' && <p className="opp__status">{t.sentWaiting}</p>}
    </article>
  );
}
