import { useLang, useT, type Lang } from '../i18n';
import { dueText, shortDate, shortLeft } from '../lib/due';
import { isClosed } from '../lib/opportunities';
import type { Milestone, MyOpportunity } from '../lib/types';
import { timelineGroups, type TimelineEvent } from './timelineModel';

type Props = { items: MyOpportunity[]; milestones?: Milestone[]; now?: Date };

function Row({ event, now, lang }: { event: TimelineEvent; now: Date; lang: Lang }) {
  const t = useT();
  const isDeadline = event.step === null;
  const due = dueText(event.at, now, lang);
  return (
    <li className="tl__item" data-deadline={isDeadline} data-late={due.isLate} data-soon={due.isSoon}>
      <a href={`#/o/${event.item.id}`}>
        <span className="tl__date">{shortDate(event.at, lang)}</span>
        <span className="tl__what">
          <span className="tl__title">{isDeadline ? t.tlDeadline(event.item.title) : event.step}</span>
          {!isDeadline && <span className="tl__track">{event.item.title}</span>}
        </span>
      </a>
      <span className="tl__left">{due.isLate || due.isSoon ? due.text : shortLeft(event.at, now, lang)}</span>
    </li>
  );
}

export function Timeline({ items, milestones = [], now }: Props) {
  const at = now ?? new Date();
  const lang = useLang();
  const t = useT();
  const { groups, undated } = timelineGroups(items, milestones, at, lang);
  const onRadar = items.filter((o) => o.track_status === 'new' && o.verdict !== 'no' && !isClosed(o, at)).length;

  if (!groups.length && !undated.length) {
    return <p className="empty">{t.tlEmpty} <a href="#/radar">{t.pickOnRadar}</a></p>;
  }

  return (
    <div className="tl">
      <p className="tl__lede">{t.tlLede}</p>
      {groups.map((g) => (
        <section key={g.label} className="tl__month" aria-label={g.label} data-late={g.isLate}>
          <h2 className="tl__label">{g.label} <span className="tl__count">{g.events.length}</span></h2>
          <ul className="tl__list">{g.events.map((e) => <Row key={e.key} event={e} now={at} lang={lang} />)}</ul>
        </section>
      ))}
      {undated.length > 0 && (
        <section className="tl__month" aria-label={t.noDate}>
          <h2 className="tl__label">{t.noDate} <span className="tl__count">{undated.length}</span></h2>
          <ul className="tl__list">
            {undated.map((o) => (
              <li key={o.id} className="tl__item">
                <a href={`#/o/${o.id}`}><span className="tl__date">{t.rolling}</span><span className="tl__title">{o.title}</span></a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {onRadar > 0 && <p className="tl__more">{t.tlMore(onRadar)} <a href="#/radar">{t.navRadar}</a>.</p>}
    </div>
  );
}
