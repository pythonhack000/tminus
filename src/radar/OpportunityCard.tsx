import { TMinusClock } from '../board/TMinusClock';
import { useLang, useT } from '../i18n';
import { tMinus } from '../lib/countdown';
import { formatDate } from '../lib/due';
import { reasonLabel, requirementLines, tierOf } from '../lib/tier';
import type { MyOpportunity } from '../lib/types';
import { kindLabel, verdictLabel } from '../lib/kind';
import { moneyLine } from './money';

const compact = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k`.replace('.0k', 'k') : String(n));

export function OpportunityCard({ item, now }: { item: MyOpportunity; now?: Date }) {
  const at = now ?? new Date();
  const lang = useLang();
  const t = useT();
  const money = moneyLine(item, t);
  const where = [item.mode === 'online' ? t.online : item.location_country, item.org].filter(Boolean).join(', ');
  const tier = tierOf({ ...item, participants: item.participants ?? null, themes: item.themes ?? null }, at);
  const why = tier.reasons.map((r) => reasonLabel(r, lang)).join(', ');
  return (
    <article className="find" data-verdict={item.verdict ?? 'maybe'} data-urgent={tMinus(item.apply_deadline, at).urgent}>
      <div className="find__top">
        <span className="tier" data-tier={tier.tier} aria-label={t.tierLabel(tier.tier)}>{tier.tier}</span>
        <p className="find__kind">
          {kindLabel(item.kind, t)}
          {where && <span>, {where}</span>}
        </p>
      </div>
      <h2 className="find__title">{item.title}</h2>
      <p className="find__why">{why || t.notEnoughData}</p>
      {item.summary && <p className="find__summary">{item.summary}</p>}
      <dl className="find__facts">
        {item.themes && item.themes.length > 0 && (
          <div>
            <dt>{t.about}</dt>
            <dd>{item.themes.join(', ')}</dd>
          </div>
        )}
        {money && (
          <div>
            <dt>{t.money}</dt>
            <dd>{money}</dd>
          </div>
        )}
        {item.participants ? (
          <div>
            <dt>{t.entrants}</dt>
            <dd>{compact(item.participants)}</dd>
          </div>
        ) : null}
        <div>
          <dt>{t.deadline}</dt>
          <dd>{item.apply_deadline ? formatDate(item.apply_deadline, lang) : t.noFixedDate}</dd>
        </div>
        <div>
          <dt>{t.requirements}</dt>
          <dd className="find__reqs">
            {requirementLines(item.requirements, lang).map((line) => <span key={line}>{line}</span>)}
          </dd>
        </div>
        <div>
          <dt>{t.canIEnter}</dt>
          <dd>
            <span className="verdict">{verdictLabel(item.verdict, t)}</span> <span>{item.reason ?? t.notChecked}</span>
          </dd>
        </div>
      </dl>
      <TMinusClock deadline={item.apply_deadline} now={now} size="sm" />
    </article>
  );
}
