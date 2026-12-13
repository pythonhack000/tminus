import type { ReactNode } from 'react';
import { MilestoneLine } from '../board/MilestoneLine';
import { nextStep, stepsOf } from '../board/boardModel';
import { useLang, useT, type Dict, type Lang } from '../i18n';
import { tMinus } from '../lib/countdown';
import { dueText, dushanbeDay, shortDate, shortLeft } from '../lib/due';
import type { Milestone, MyOpportunity } from '../lib/types';
import { usd } from '../record/recordData';
import { hackSections, nextResults, type Hack, type TrackResult } from './hacksModel';
import './hacks.css';

type Props = {
  items: MyOpportunity[];
  milestones: Milestone[];
  results: TrackResult[];
  now?: Date;
  onToggleMilestone: (id: string, done: boolean) => void;
};

type Mode = 'building' | 'editable' | 'waiting' | 'results' | 'off';

function facts(h: Hack, t: Dict, lang: Lang): string {
  const parts = [
    h.prize_usd ? t.hackPool(usd(h.prize_usd)) : null,
    h.participants ? t.hackEntrants(h.participants.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')) : null,
  ];
  return parts.filter(Boolean).join(', ');
}

/** The right-hand column: the one date that matters for this row. */
function When({ h, mode, now }: { h: Hack; mode: Mode; now: Date }) {
  const t = useT();
  const lang = useLang();
  if (mode === 'building') return <span className="hack__when">{shortLeft(h.apply_deadline, now, lang)}</span>;
  if (mode === 'editable') {
    return (
      <span className="hack__when">
        {shortLeft(h.apply_deadline, now, lang)}
        <small>{t.hackEditUntil(shortDate(h.apply_deadline!, lang))}</small>
      </span>
    );
  }
  if (mode === 'waiting') {
    const at = h.result?.results_at;
    if (!at) return <span className="hack__when hack__when--quiet">{t.hackResultsUnknown}</span>;
    const days = dushanbeDay(new Date(at)) - dushanbeDay(now);
    return (
      <span className="hack__when" data-soon={days >= 0 && days <= 3}>
        {days < 0 ? t.hackResultsLate : days === 0 ? t.hackResultsToday : t.hackResultsIn(days)}
        <small>{t.hackResultsOn(shortDate(at, lang))}</small>
      </span>
    );
  }
  if (mode === 'results') {
    const r = h.result!;
    return r.outcome === 'won' ? (
      <span className="hack__when hack__when--won">
        {r.prize_won_usd ? usd(r.prize_won_usd) : t.hackWon}
        {r.award && <small>{r.award}</small>}
      </span>
    ) : (
      <span className="hack__when hack__when--quiet">{t.hackLost}</span>
    );
  }
  return <span className="hack__when hack__when--quiet">{h.track_status === 'dropped' ? t.hackDropped : t.hackMissed}</span>;
}

function Projects({ list }: { list: TrackResult['projects'] }) {
  const t = useT();
  if (!list.length) return <p className="hack__none">{t.hackNoProjects}</p>;
  return (
    <ul className="hack__projects">
      {list.map((p) => (
        <li key={p.name}>
          {p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer">{p.name}</a> : <span>{p.name}</span>}
          {p.summary && <span className="hack__summary">{p.summary}</span>}
        </li>
      ))}
    </ul>
  );
}

function Row({ h, mode, steps, now, onToggleMilestone }: { h: Hack; mode: Mode; steps: Milestone[]; now: Date; onToggleMilestone: Props['onToggleMilestone'] }) {
  const t = useT();
  const lang = useLang();
  const next = nextStep(steps);
  const due = next?.due_at ? dueText(next.due_at, now, lang) : null;
  const meta = facts(h, t, lang);
  return (
    <li className="hack" data-mode={mode} data-urgent={mode === 'building' && tMinus(h.apply_deadline, now).urgent}>
      <div className="hack__info">
        <a className="hack__title" href={`#/o/${h.id}`}>{h.title}</a>
        {meta && <p className="hack__meta">{meta}</p>}
        {mode === 'building' && next && (
          <p className="hack__next" data-late={due?.isLate ?? false}>
            {t.next}: {next.title}{due && <span className="hack__due">, {due.text}</span>}
          </p>
        )}
        {mode === 'building' && <MilestoneLine milestones={steps} onToggle={onToggleMilestone} />}
        {(mode === 'editable' || mode === 'waiting' || mode === 'results') && <Projects list={h.result?.projects ?? []} />}
      </div>
      <When h={h} mode={mode} now={now} />
    </li>
  );
}

function Section({ title, note, rows, children }: { title: string; note?: string; rows: number; children: ReactNode }) {
  if (!rows) return null;
  return (
    <section className="board__group" aria-label={title}>
      <h2 className="board__heading">{title} <span className="board__count">{rows}</span>{note && <span className="board__note">{note}</span>}</h2>
      <ul className="board__list">{children}</ul>
    </section>
  );
}

export function HacksView({ items, milestones, results, now, onToggleMilestone }: Props) {
  const at = now ?? new Date();
  const t = useT();
  const lang = useLang();
  const s = hackSections(items, results, at);
  const sent = [...s.editable, ...s.waiting];
  const projectCount = sent.reduce((n, h) => n + (h.result?.projects.length ?? 0), 0);
  const soonest = nextResults(s, at);
  const row = (mode: Mode) => (h: Hack) => (
    <Row key={h.id} h={h} mode={mode} steps={stepsOf(h, milestones)} now={at} onToggleMilestone={onToggleMilestone} />
  );

  if (!s.building.length && !sent.length && !s.results.length && !s.off.length) {
    return <p className="empty">{t.hackEmpty} <a href="#/radar">{t.openRadar}</a></p>;
  }

  return (
    <section className="board hacks" aria-label={t.navHacks}>
      <p className="board__summary">
        <span><b>{s.building.length}</b> {t.hackBuilding}</span>
        <span><b>{sent.length}</b> {t.hackSent}</span>
        {projectCount > 0 && <span><b>{projectCount}</b> {t.hackProjects(projectCount)}</span>}
      </p>
      {soonest && (
        <p className="hacks__soonest">{t.hackSoonest(soonest.title, shortDate(soonest.result!.results_at!, lang))}</p>
      )}
      <Section title={t.hackSecBuilding} note={t.hackSecBuildingNote} rows={s.building.length}>{s.building.map(row('building'))}</Section>
      <Section title={t.hackSecEditable} note={t.hackSecEditableNote} rows={s.editable.length}>{s.editable.map(row('editable'))}</Section>
      <Section title={t.hackSecWaiting} note={t.hackSecWaitingNote} rows={s.waiting.length}>{s.waiting.map(row('waiting'))}</Section>
      <Section title={t.hackSecResults} rows={s.results.length}>{s.results.map(row('results'))}</Section>
      {s.off.length > 0 && (
        <details className="board__fold">
          <summary>{t.hackSecOff} <span className="board__count">{s.off.length}</span></summary>
          <ul className="board__list">{s.off.map(row('off'))}</ul>
        </details>
      )}
    </section>
  );
}
