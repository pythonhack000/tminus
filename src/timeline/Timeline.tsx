import { TMinusClock } from '../board/TMinusClock';
import { DUSHANBE_TZ, formatDushanbe, tMinus } from '../lib/countdown';
import { isClosed, sortByDeadline } from '../lib/opportunities';
import type { MyOpportunity } from '../lib/types';

type Props = { items: MyOpportunity[]; now?: Date };

const monthKey = new Intl.DateTimeFormat('en-GB', { timeZone: DUSHANBE_TZ, month: 'short', year: 'numeric' });

// Dushanbe is UTC+5 year-round: shift so UTC month getters match the Dushanbe month labels.
const DUSHANBE_MS = 5 * 60 * 60 * 1000;
const local = (d: Date) => new Date(d.getTime() + DUSHANBE_MS);

function monthsBetween(fromUtc: Date, toUtc: Date): string[] {
  const from = local(fromUtc);
  const to = local(toUtc);
  const out: string[] = [];
  const end = to.getUTCFullYear() * 12 + to.getUTCMonth();
  for (let m = from.getUTCFullYear() * 12 + from.getUTCMonth(); m <= end; m++) {
    out.push(monthKey.format(new Date(Date.UTC(Math.floor(m / 12), m % 12, 15))));
  }
  return out;
}

function Row({ item, now }: { item: MyOpportunity; now?: Date }) {
  return (
    <li className="tl__item" data-urgent={tMinus(item.apply_deadline, now ?? new Date()).urgent}>
      <a href={`#/o/${item.id}`}>
        <span className="tl__date">{item.apply_deadline ? formatDushanbe(item.apply_deadline) : 'Rolling'}</span>
        <span className="tl__title">{item.title}</span>
      </a>
      {item.apply_deadline && <TMinusClock deadline={item.apply_deadline} now={now} size="sm" />}
    </li>
  );
}

export function Timeline({ items, now }: Props) {
  const at = now ?? new Date();
  const visible = items.filter((o) => o.track_status !== 'skip' && o.verdict !== 'no' && !isClosed(o, at));
  const dated = sortByDeadline(visible.filter((o) => tMinus(o.apply_deadline, at).state === 'open'), at);
  const rolling = visible.filter((o) => !o.apply_deadline);
  const last = dated.length ? new Date(dated[dated.length - 1].apply_deadline!) : at;
  const groups = monthsBetween(at, last).map((label) => ({
    label,
    items: dated.filter((o) => monthKey.format(new Date(o.apply_deadline!)) === label),
  }));

  return (
    <div className="tl">
      {groups.map((g) => (
        <section key={g.label} className="tl__month" aria-label={g.label}>
          <h2 className="tl__label">{g.label}</h2>
          {g.items.length ? (
            <ul className="tl__list">{g.items.map((o) => <Row key={o.id} item={o} now={now} />)}</ul>
          ) : (
            <p className="tl__none">Nothing due.</p>
          )}
        </section>
      ))}
      {rolling.length > 0 && (
        <section className="tl__month" aria-label="No date">
          <h2 className="tl__label">No date</h2>
          <ul className="tl__list">{rolling.map((o) => <Row key={o.id} item={o} now={now} />)}</ul>
        </section>
      )}
    </div>
  );
}
