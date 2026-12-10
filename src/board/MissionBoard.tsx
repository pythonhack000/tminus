import type { ReactNode } from 'react';
import { APPLY_ORDER, categoryOf } from '../lib/category';
import { tMinus } from '../lib/countdown';
import { KIND_LABEL } from '../lib/kind';
import type { Milestone, MyOpportunity, TrackStatus } from '../lib/types';
import { boardSections, nextStep, stepsOf, urgencyAt } from './boardModel';
import { MilestoneLine } from './MilestoneLine';
import { TMinusClock } from './TMinusClock';

type SetStatus = (opportunityId: string, status: TrackStatus) => void;

type Props = {
  items: MyOpportunity[];
  milestones: Milestone[];
  now?: Date;
  onToggleMilestone: (id: string, done: boolean) => void;
  /** Change a track's status: take back a pick, mark it sent, close it. */
  onSetStatus?: SetStatus;
};

/** Hackathons he builds himself; everything else is a form Claude fills with him in ~/Projects/applications. */
const GROUPS = [
  { key: 'hack', title: 'Hackathons', note: 'You build these.', test: (o: MyOpportunity) => o.kind === 'hackathon' },
  { key: 'product', title: 'Products', note: 'Your own ideas, from the atlas.', test: (o: MyOpportunity) => o.kind === 'product' },
  { key: 'apply', title: 'Applications', note: 'Jobs, internships, schools, grants: Claude fills the forms with you.', test: (o: MyOpportunity) => o.kind !== 'hackathon' && o.kind !== 'product' },
] as const;

const STATUS_LABEL: Partial<Record<TrackStatus, string>> = {
  want: 'Picked', drafting: 'Drafting', ready: 'Ready to send', submitted: 'Sent, waiting for an answer', in_progress: 'In progress',
};

const DUE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Dushanbe' });

const applyRank = (o: MyOpportunity) => APPLY_ORDER.indexOf(categoryOf(o.kind) as (typeof APPLY_ORDER)[number]);

type Mode = 'todo' | 'done' | 'waiting' | 'past';

type LaunchProps = {
  item: MyOpportunity;
  steps: Milestone[];
  mode: Mode;
  now?: Date;
  onToggleMilestone: Props['onToggleMilestone'];
  onSetStatus?: SetStatus;
};

function Launch({ item, steps, mode, now, onToggleMilestone, onSetStatus }: LaunchProps) {
  const t = tMinus(item.apply_deadline, now ?? new Date());
  const next = nextStep(steps);
  const isQuiet = mode !== 'todo';
  const canUnpick = Boolean(onSetStatus) && mode === 'todo' && item.track_status === 'want' && !steps.some((m) => m.done_at);
  return (
    <li className="launch" data-urgent={t.urgent && !isQuiet} data-waiting={mode === 'waiting'} data-mode={mode}>
      <div className="launch__info">
        <a className="launch__title" href={`#/o/${item.id}`}>{item.title}</a>
        <p className="launch__meta">
          {item.kind !== 'hackathon' && `${KIND_LABEL[item.kind]}, `}
          {mode === 'done' ? 'All steps done' : STATUS_LABEL[item.track_status]}
          {item.org && `, ${item.org}`}
        </p>
        {mode === 'todo' && next && (
          <p className="launch__next">Next: {next.title}{next.due_at && <span className="launch__due">, due {DUE.format(new Date(next.due_at))}</span>}</p>
        )}
        {mode !== 'waiting' && <MilestoneLine milestones={steps} onToggle={onToggleMilestone} />}
        {mode === 'done' && onSetStatus && (
          <div className="launch__actions">
            <button type="button" className="launch__act launch__act--main" onClick={() => onSetStatus(item.id, 'submitted')}>Mark sent</button>
            <button type="button" className="launch__act" onClick={() => onSetStatus(item.id, 'done')}>Close</button>
          </div>
        )}
        {canUnpick && (
          <button type="button" className="launch__unpick" onClick={() => onSetStatus?.(item.id, 'skip')}>Not for me</button>
        )}
      </div>
      <TMinusClock deadline={item.apply_deadline} now={now} size={isQuiet ? 'sm' : 'lg'} />
    </li>
  );
}

function Fold({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (!count) return null;
  return (
    <details className="board__fold">
      <summary>{title} <span className="board__count">{count}</span></summary>
      <ul className="board__list">{children}</ul>
    </details>
  );
}

export function MissionBoard({ items, milestones, now, onToggleMilestone, onSetStatus }: Props) {
  const at = now ?? new Date();
  const s = boardSections(items, milestones, at);
  const total = s.todo.length + s.stepsDone.length + s.waiting.length + s.past.length;
  const row = (mode: Mode) => (o: MyOpportunity) => (
    <Launch key={o.id} item={o} steps={stepsOf(o, milestones)} mode={mode} now={now} onToggleMilestone={onToggleMilestone} onSetStatus={onSetStatus} />
  );
  // Same date: applications keep the jobs-first order.
  const byDateThenKind = (list: MyOpportunity[]) =>
    [...list].sort((a, b) => urgencyAt(a, stepsOf(a, milestones)) - urgencyAt(b, stepsOf(b, milestones)) || applyRank(a) - applyRank(b));

  if (!total) return <p className="empty">Nothing on the pad. <a href="#/radar">Open Radar.</a></p>;

  return (
    <section className="board" aria-label="Mission board">
      <p className="board__summary">
        <span><b>{s.todo.length}</b> to do</span>
        {s.stepsDone.length > 0 && <span><b>{s.stepsDone.length}</b> steps done</span>}
        <span><b>{s.waiting.length}</b> waiting</span>
      </p>
      {!s.todo.length && <p className="board__clear">Nothing left to do. <a href="#/radar">Pick something on Radar.</a></p>}
      {GROUPS.map((g) => {
        const rows = g.key === 'apply' ? byDateThenKind(s.todo.filter(g.test)) : s.todo.filter(g.test);
        return rows.length > 0 && (
          <section key={g.key} className="board__group" aria-label={g.title}>
            <h2 className="board__heading">{g.title} <span className="board__count">{rows.length}</span> <span className="board__note">{g.note}</span></h2>
            <ul className="board__list">{rows.map(row('todo'))}</ul>
          </section>
        );
      })}
      {s.stepsDone.length > 0 && (
        <section className="board__group board__group--done" aria-label="All steps done">
          <h2 className="board__heading">All steps done <span className="board__count">{s.stepsDone.length}</span> <span className="board__note">Sent it? Mark it. Dropped it? Close it.</span></h2>
          <ul className="board__list">{s.stepsDone.map(row('done'))}</ul>
        </section>
      )}
      <Fold title="Waiting for answers" count={s.waiting.length}>{s.waiting.map(row('waiting'))}</Fold>
      <Fold title="Past" count={s.past.length}>{s.past.map(row('past'))}</Fold>
    </section>
  );
}
