import { tMinus } from '../lib/countdown';
import { sortByDeadline } from '../lib/opportunities';
import { ACTIVE_STATUSES, type Milestone, type MyOpportunity } from '../lib/types';
import { MilestoneLine } from './MilestoneLine';
import { TMinusClock } from './TMinusClock';

type Props = {
  items: MyOpportunity[];
  milestones: Milestone[];
  now?: Date;
  onToggleMilestone: (id: string, done: boolean) => void;
};

const STATUS_LABEL: Partial<Record<MyOpportunity['track_status'], string>> = {
  want: 'Picked', drafting: 'Drafting', ready: 'Ready to send', submitted: 'Submitted, waiting for results', in_progress: 'In progress',
};

function nextOpen(ms: Milestone[]) {
  return ms.find((m) => !m.done_at)?.title;
}

function Launch({ item, milestones, now, onToggleMilestone }: { item: MyOpportunity } & Omit<Props, 'items'>) {
  const t = tMinus(item.apply_deadline, now ?? new Date());
  const next = nextOpen(milestones);
  const isWaiting = item.track_status === 'submitted';
  return (
    <li className="launch" data-urgent={t.urgent && !isWaiting} data-waiting={isWaiting}>
      <div className="launch__info">
        <a className="launch__title" href={`#/o/${item.id}`}>{item.title}</a>
        <p className="launch__meta">
          {STATUS_LABEL[item.track_status]}
          {item.org && `, ${item.org}`}
        </p>
        {next && <p className="launch__next">Next: {next}</p>}
        <MilestoneLine milestones={milestones} onToggle={onToggleMilestone} />
      </div>
      <TMinusClock deadline={item.apply_deadline} now={now} size={isWaiting ? 'sm' : 'lg'} />
    </li>
  );
}

export function MissionBoard({ items, milestones, now, onToggleMilestone }: Props) {
  const at = now ?? new Date();
  const active = sortByDeadline(items.filter((o) => o.track_id && ACTIVE_STATUSES.includes(o.track_status)), at);
  const live = active.filter((o) => tMinus(o.apply_deadline, at).state !== 'closed');
  const past = active.filter((o) => tMinus(o.apply_deadline, at).state === 'closed');
  const byTrack = (o: MyOpportunity) => milestones.filter((m) => m.track_id === o.track_id).sort((a, b) => a.sort - b.sort);

  if (!active.length) return <p className="empty">Nothing on the pad. <a href="#/radar">Open Radar.</a></p>;

  return (
    <section className="board" aria-label="Mission board">
      <ul className="board__list">
        {live.map((o) => <Launch key={o.id} item={o} milestones={byTrack(o)} now={now} onToggleMilestone={onToggleMilestone} />)}
      </ul>
      {past.length > 0 && (
        <details className="board__past">
          <summary>Past</summary>
          <ul className="board__list">
            {past.map((o) => <Launch key={o.id} item={o} milestones={byTrack(o)} now={now} onToggleMilestone={onToggleMilestone} />)}
          </ul>
        </details>
      )}
    </section>
  );
}
