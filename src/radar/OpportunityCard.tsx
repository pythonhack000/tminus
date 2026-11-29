import { TMinusClock } from '../board/TMinusClock';
import { formatDushanbe, tMinus } from '../lib/countdown';
import type { MyOpportunity } from '../lib/types';
import { moneyLine } from './money';

const KIND: Record<MyOpportunity['kind'], string> = {
  hackathon: 'Hackathon', job: 'Job', internship: 'Internship', summer_school: 'Summer school',
  fellowship: 'Fellowship', conference: 'Conference', course: 'Course', other: 'Opportunity',
};

export function OpportunityCard({ item, now }: { item: MyOpportunity; now?: Date }) {
  const money = moneyLine(item);
  const where = [item.mode === 'online' ? 'Online' : item.location_country, item.org].filter(Boolean).join(', ');
  return (
    <article className="find" data-verdict={item.verdict ?? 'maybe'} data-urgent={tMinus(item.apply_deadline, now ?? new Date()).urgent}>
      <p className="find__kind">
        {KIND[item.kind]}
        {where && <span>, {where}</span>}
      </p>
      <h2 className="find__title">{item.title}</h2>
      {item.summary && <p className="find__summary">{item.summary}</p>}
      <dl className="find__facts">
        <div>
          <dt>Can I enter</dt>
          <dd>
            <span className="verdict">{item.verdict ?? 'maybe'}</span> <span>{item.reason ?? 'not checked yet'}</span>
          </dd>
        </div>
        {money && (
          <div>
            <dt>Money</dt>
            <dd>{money}</dd>
          </div>
        )}
        <div>
          <dt>Deadline</dt>
          <dd>{item.apply_deadline ? formatDushanbe(item.apply_deadline) : 'No fixed date'}</dd>
        </div>
      </dl>
      <TMinusClock deadline={item.apply_deadline} now={now} size="sm" />
    </article>
  );
}
