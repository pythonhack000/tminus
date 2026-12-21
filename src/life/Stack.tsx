import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { dictFor } from '../i18n';
import { kindLabel, verdictLabel } from '../lib/kind';
import { radarQueue } from '../lib/opportunities';
import { reasonLabel, requirementLines, tierOf } from '../lib/tier';
import type { MyOpportunity } from '../lib/types';
import { moneyLine } from '../radar/money';
import { countdown } from './model';
import type { Score } from './queries';
import { haptic, openLink } from './telegram';

const t = dictFor('ru');
const SWIPE_PX = 80;
// A drag shorter than this is still a tap on the title.
const TAP_SLOP_PX = 6;
const UNDO_MS = 6000;
// Stamp 180 ms, then the page slides off for 220 ms (docs/life-app-design.md).
const LEAVE_MS = 400;

export type Verdict = 'want' | 'skip';
const STAMP: Record<Verdict, string> = { want: 'БЕРУ', skip: 'МИМО' };

type Props = {
  items: MyOpportunity[];
  now: Date;
  score: Score | undefined;
  onDecide: (item: MyOpportunity, verdict: Verdict) => void;
  onUndo: (item: MyOpportunity, verdict: Verdict) => void;
};

/** Links come from scraped pages; only web links open. */
function safeLink(url: string): string | undefined {
  try {
    return ['http:', 'https:'].includes(new URL(url).protocol) ? url : undefined;
  } catch {
    return undefined;
  }
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function Stack({ items, now, score, onDecide, onUndo }: Props) {
  const [decided, setDecided] = useState<ReadonlySet<string>>(new Set());
  const [leaving, setLeaving] = useState<{ item: MyOpportunity; verdict: Verdict } | null>(null);
  const [undo, setUndo] = useState<{ item: MyOpportunity; verdict: Verdict } | null>(null);
  const [dx, setDx] = useState(0);
  const dragFrom = useRef<number | null>(null);
  const leaveTimer = useRef<number | undefined>(undefined);
  const undoTimer = useRef<number | undefined>(undefined);

  const queue = useMemo(
    () => radarQueue(items, now, { skip: decided }).filter((o) => o.id !== leaving?.item.id),
    [items, now, decided, leaving],
  );
  // The page on top stays on screen while it leaves, even after the cache has already dropped it.
  const top = leaving?.item ?? queue[0];
  const next = leaving ? queue[0] : queue[1];
  const left = queue.length + (leaving ? 1 : 0);

  useEffect(() => () => { clearTimeout(leaveTimer.current); clearTimeout(undoTimer.current); }, []);

  const decide = (verdict: Verdict) => {
    if (!top || leaving) return;
    const item = top;
    if (verdict === 'want') haptic.success();
    else haptic.tap();
    onDecide(item, verdict);
    setDx(0);
    setLeaving({ item, verdict });
    leaveTimer.current = window.setTimeout(() => {
      setDecided((prev) => new Set(prev).add(item.id));
      setLeaving(null);
    }, reducedMotion() ? 0 : LEAVE_MS);
    clearTimeout(undoTimer.current);
    setUndo({ item, verdict });
    undoTimer.current = window.setTimeout(() => setUndo(null), UNDO_MS);
  };

  const takeBack = () => {
    if (!undo) return;
    clearTimeout(undoTimer.current);
    if (leaving?.item.id === undo.item.id) {
      clearTimeout(leaveTimer.current);
      setLeaving(null);
    }
    setDecided((prev) => new Set([...prev].filter((id) => id !== undo.item.id)));
    onUndo(undo.item, undo.verdict);
    setUndo(null);
  };

  const decideRef = useRef(decide);
  useEffect(() => { decideRef.current = decide; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') decideRef.current('want');
      if (e.key === 'ArrowLeft') decideRef.current('skip');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (leaving) return;
    dragFrom.current = e.clientX;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (dragFrom.current !== null) setDx(e.clientX - dragFrom.current);
  };
  const onPointerUp = () => {
    if (dragFrom.current === null) return;
    dragFrom.current = null;
    if (dx > SWIPE_PX) decide('want');
    else if (dx < -SWIPE_PX) decide('skip');
    else setDx(0);
  };

  return (
    <section className="tab" aria-labelledby="stack-title">
      <header className="tab__head">
        <h1 id="stack-title">Возможности</h1>
        {left > 0 && <span className="faded"><span className="mono">{left}</span> в стопке</span>}
      </header>
      {score && (
        <p className="score">
          подал <b>{score.submitted}</b> · ответили <b>{score.replied}</b> · побед <b>{score.won}</b>
        </p>
      )}

      {top ? (
        <>
          <div className="stage" data-depth={Math.min(left, 3)}>
            {next && <Page item={next} now={now} under />}
            <Page
              key={top.id}
              item={top}
              now={now}
              leaving={leaving?.verdict}
              dx={dx}
              dragging={Math.abs(dx) > TAP_SLOP_PX}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={() => { dragFrom.current = null; setDx(0); }}
            />
          </div>
          <div className="decide">
            <button type="button" onClick={() => decide('skip')}>Мимо</button>
            <button type="button" className="decide__take" onClick={() => decide('want')}>Беру</button>
          </div>
        </>
      ) : (
        <p className="empty">Всё разобрано. Новые находки лягут сюда после следующего скана.</p>
      )}

      {undo && (
        <div className="undo" role="status">
          <span>{undo.verdict === 'want' ? 'Беру' : 'Мимо'}: {undo.item.title}</span>
          <button type="button" onClick={takeBack}>Вернуть</button>
        </div>
      )}
    </section>
  );
}

type PageProps = {
  item: MyOpportunity;
  now: Date;
  under?: boolean;
  leaving?: Verdict;
  dx?: number;
  dragging?: boolean;
  onPointerDown?: (e: PointerEvent<HTMLElement>) => void;
  onPointerMove?: (e: PointerEvent) => void;
  onPointerUp?: () => void;
  onPointerCancel?: () => void;
};

function Page({ item, now, under, leaving, dx = 0, dragging, ...pointer }: PageProps) {
  const tier = tierOf({ ...item, participants: item.participants ?? null, themes: item.themes ?? null }, now);
  const where = [item.mode === 'online' ? t.online.toLowerCase() : item.location_country, item.org].filter(Boolean).join(', ');
  const money = moneyLine(item, t);
  const needs = requirementLines(item.requirements, 'ru').join(', ');
  const why = tier.reasons.map((r) => reasonLabel(r, 'ru')).join(', ');
  const due = countdown(item.apply_deadline, now);
  const href = safeLink(item.url);
  const open = (e: MouseEvent) => {
    e.preventDefault();
    if (!dragging && href) openLink(href);
  };

  return (
    <article
      className="page"
      data-under={under || undefined}
      data-leaving={leaving}
      data-hot={due.urgent || undefined}
      aria-hidden={under || undefined}
      style={dx ? { transform: `translateX(${dx}px)`, transition: 'none' } : undefined}
      {...(under ? {} : pointer)}
    >
      <div className="page__top">
        <p className="page__kind">{kindLabel(item.kind, t)}{where && `, ${where}`}</p>
        <span className="page__grade" title="Тир">{tier.tier}</span>
      </div>
      <h2 className="page__title">
        <a href={href} onClick={open} tabIndex={under ? -1 : undefined}>{item.title}</a>
      </h2>
      <dl className="page__rows">
        {money && <div><dt>Даёт</dt><dd>{money}</dd></div>}
        <div><dt>Можно ли</dt><dd>{verdictLabel(item.verdict, t)}{item.reason && `, ${item.reason}`}</dd></div>
        {needs && <div><dt>Нужно</dt><dd>{needs}</dd></div>}
        {why && <div><dt>Почему</dt><dd>{why}</dd></div>}
      </dl>
      <p className="page__due">
        <span className="page__left">{due.text.split(' ').map((word, i) => (/^\d+$/.test(word) ? <b key={i}>{word}</b> : <span key={i}>{word}</span>))}</span>
        {item.apply_deadline && <small>до {new Date(item.apply_deadline).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', timeZone: 'Asia/Dushanbe' })}</small>}
      </p>
      {leaving && <span className="stamp" data-verdict={leaving} aria-hidden="true">{STAMP[leaving]}</span>}
    </article>
  );
}
