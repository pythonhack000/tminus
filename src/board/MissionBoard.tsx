import { APPLY_ORDER, categoryOf } from '../lib/category';
import { tMinus } from '../lib/countdown';
import { KIND_LABEL } from '../lib/kind';
import { isClosed, sortByDeadline } from '../lib/opportunities';
import { ACTIVE_STATUSES, type Milestone, type MyOpportunity } from '../lib/types';
import { MilestoneLine } from './MilestoneLine';
import { TMinusClock } from './TMinusClock';

type Props = {
  items: MyOpportunity[];
  milestones: Milestone[];
  now?: Date;
  onToggleMilestone: (id: string, done: boolean) => void;
  /** Take back a pick that has not started yet. */
  onUnpick?: (opportunityId: string) => void;
};

/** Hackathons he builds himself; everything else is a form Claude fills with him in ~/Projects/applications. */
const GROUPS = [
  { key: 'hack', title: 'Hackathons', note: 'You build these.', test: (o: MyOpportunity) => o.kind === 'hackathon' },
  { key: 'product', title: 'Products', note: 'Your own ideas, from the atlas.', test: (o: MyOpportunity) => o.kind === 'product' },
  { key: 'apply', title: 'Applications', note: 'Jobs, internships, schools, grants: Claude fills the forms with you.', test: (o: MyOpportunity) => o.kind !== 'hackathon' && o.kind !== 'product', byKind: true },
] as const;

const STATUS_LABEL: Partial<Record<MyOpportunity['track_status'], string>> = {
  want: 'Picked', drafting: 'Drafting', ready: 'Ready to send', submitted: 'Submitted, waiting for results', in_progress: 'In progress',
};

const applyRank = (o: MyOpportunity) => APPLY_ORDER.indexOf(categoryOf(o.kind) as (typeof APPLY_ORDER)[number]);

function nextOpen(ms: Milestone[]) {
  return ms.find((m) => !m.done_at)?.title;
}

function Launch({ item, milestones, now, onToggleMilestone, onUnpick }: { item: MyOpportunity } & Omit<Props, 'items'>) {
  const t = tMinus(item.apply_deadline, now ?? new Date());
  const next = nextOpen(milestones);
  const isWaiting = item.track_status === 'submitted';
  const canUnpick = Boolean(onUnpick) && item.track_status === 'want' && !milestones.some((m) => m.done_at);
  return (
    <li className="launch" data-urgent={t.urgent && !isWaiting} data-waiting={isWaiting}>
      <div className="launch__info">
        <a className="launch__title" href={`#/o/${item.id}`}>{item.title}</a>
        <p className="launch__meta">
          {item.kind !== 'hackathon' && `${KIND_LABEL[item.kind]}, `}
          {STATUS_LABEL[item.track_status]}
          {item.org && `, ${item.org}`}
        </p>
        {next && <p className="launch__next">Next: {next}</p>}
        <MilestoneLine milestones={milestones} onToggle={onToggleMilestone} />
        {canUnpick && (
          <button type="button" className="launch__unpick" onClick={() => onUnpick?.(item.id)}>Not for me</button>
        )}
      </div>
      <TMinusClock deadline={item.apply_deadline} now={now} size={isWaiting ? 'sm' : 'lg'} />
    </li>
  );
}

export function MissionBoard({ items, milestones, now, onToggleMilestone, onUnpick }: Props) {
  const at = now ?? new Date();
  const active = sortByDeadline(items.filter((o) => o.track_id && ACTIVE_STATUSES.includes(o.track_status)), at);
  const live = active.filter((o) => !isClosed(o, at));
  const past = active.filter((o) => isClosed(o, at));
  const byTrack = (o: MyOpportunity) => milestones.filter((m) => m.track_id === o.track_id).sort((a, b) => a.sort - b.sort);
  const row = (o: MyOpportunity) => (
    <Launch key={o.id} item={o} milestones={byTrack(o)} now={now} onToggleMilestone={onToggleMilestone} onUnpick={onUnpick} />
  );

  if (!active.length) return <p className="empty">Nothing on the pad. <a href="#/radar">Open Radar.</a></p>;

  return (
    <section className="board" aria-label="Mission board">
      {GROUPS.map((g) => {
        const picked = live.filter(g.test);
        const rows = 'byKind' in g ? [...picked].sort((a, b) => applyRank(a) - applyRank(b)) : picked;
        return rows.length > 0 && (
          <section key={g.key} className="board__group" aria-label={g.title}>
            <h2 className="board__heading">{g.title} <span className="board__note">{g.note}</span></h2>
            <ul className="board__list">{rows.map(row)}</ul>
          </section>
        );
      })}
      {past.length > 0 && (
        <details className="board__past">
          <summary>Past</summary>
          <ul className="board__list">{past.map(row)}</ul>
        </details>
      )}
    </section>
  );
}
