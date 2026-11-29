import { TMinusClock } from '../board/TMinusClock';
import { formatDushanbe, tMinus } from '../lib/countdown';
import { reasonLabel, requirementLines, tierOf } from '../lib/tier';
import type { MyOpportunity } from '../lib/types';
import { moneyLine } from './money';

const KIND: Record<MyOpportunity['kind'], string> = {
  hackathon: 'Hackathon', job: 'Job', internship: 'Internship', summer_school: 'Summer school',
  fellowship: 'Fellowship', conference: 'Conference', course: 'Course', other: 'Opportunity',
};

const compact = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k`.replace('.0k', 'k') : String(n));

export function OpportunityCard({ item, now }: { item: MyOpportunity; now?: Date }) {
  const at = now ?? new Date();
  const money = moneyLine(item);
  const where = [item.mode === 'online' ? 'Online' : item.location_country, item.org].filter(Boolean).join(', ');
  const tier = tierOf({ ...item, participants: item.participants ?? null, themes: item.themes ?? null }, at);
  const why = tier.reasons.map((r) => reasonLabel(r, 'en')).join(', ');
  return (
    <article className="find" data-verdict={item.verdict ?? 'maybe'} data-urgent={tMinus(item.apply_deadline, at).urgent}>
      <div className="find__top">
        <span className="tier" data-tier={tier.tier} aria-label={`Tier ${tier.tier}`}>{tier.tier}</span>
        <p className="find__kind">
          {KIND[item.kind]}
          {where && <span>, {where}</span>}
        </p>
      </div>
      <h2 className="find__title">{item.title}</h2>
      <p className="find__why">{why || 'Not enough data to rank yet'}</p>
      {item.summary && <p className="find__summary">{item.summary}</p>}
      <dl className="find__facts">
        {item.themes && item.themes.length > 0 && (
          <div>
            <dt>About</dt>
            <dd>{item.themes.join(', ')}</dd>
          </div>
        )}
        {money && (
          <div>
            <dt>Money</dt>
            <dd>{money}</dd>
          </div>
        )}
        {item.participants ? (
          <div>
            <dt>Entrants</dt>
            <dd>{compact(item.participants)}</dd>
          </div>
        ) : null}
        <div>
          <dt>Deadline</dt>
          <dd>{item.apply_deadline ? formatDushanbe(item.apply_deadline) : 'No fixed date'}</dd>
        </div>
        <div>
          <dt>Requirements</dt>
          <dd className="find__reqs">
            {requirementLines(item.requirements, 'en').map((line) => <span key={line}>{line}</span>)}
          </dd>
        </div>
        <div>
          <dt>Can I enter</dt>
          <dd>
            <span className="verdict">{item.verdict ?? 'maybe'}</span> <span>{item.reason ?? 'not checked yet'}</span>
          </dd>
        </div>
      </dl>
      <TMinusClock deadline={item.apply_deadline} now={now} size="sm" />
    </article>
  );
}
