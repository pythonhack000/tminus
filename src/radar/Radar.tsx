import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { CATEGORIES, categoryOf, type Category } from '../lib/category';
import { applyFilter, isClosed, sortByDeadline } from '../lib/opportunities';
import { tierOf } from '../lib/tier';
import type { MyOpportunity, TrackStatus } from '../lib/types';
import { OpportunityCard } from './OpportunityCard';
import { useTriageKeys } from './useTriageKeys';

type Props = {
  items: MyOpportunity[];
  now?: Date;
  onSetStatus: (v: { opportunityId: string; status: TrackStatus }) => void;
};

const SWIPE_PX = 80;
const CHIP: Record<Category, string> = { all: 'All', hack: 'Hackathons', job: 'Jobs', intern: 'Internships', school: 'Schools', grant: 'Grants' };

export function Radar({ items, now, onSetStatus }: Props) {
  const [showIneligible, setShowIneligible] = useState(false);
  const [decided, setDecided] = useState<ReadonlySet<string>>(new Set());
  const [index, setIndex] = useState(0);
  const [cat, setCat] = useState<Category>('all');
  const swipeStart = useRef<number | null>(null);

  const ranked = useMemo(() => {
    const at = now ?? new Date();
    const fresh = items.filter(
      (o) => o.track_status === 'new' && !decided.has(o.id) && !isClosed(o, at),
    );
    const order = { S: 0, A: 1, B: 2, C: 3 } as const;
    const rank = (o: MyOpportunity) => order[tierOf({ ...o, participants: o.participants ?? null, themes: o.themes ?? null }, at).tier];
    // sortByDeadline first, then a stable sort by tier keeps the nearest deadline first inside each tier.
    return sortByDeadline(applyFilter(fresh, { showIneligible }), at).sort((a, b) => rank(a) - rank(b));
  }, [items, decided, showIneligible, now]);
  const queue = useMemo(() => (cat === 'all' ? ranked : ranked.filter((o) => categoryOf(o.kind) === cat)), [ranked, cat]);
  const countOf = (c: Category) => (c === 'all' ? ranked.length : ranked.filter((o) => categoryOf(o.kind) === c).length);

  const position = Math.max(0, Math.min(index, queue.length - 1));
  const current = queue[position];

  const keys = useMemo(() => {
    const decide = (status: TrackStatus) => {
      if (!current) return;
      onSetStatus({ opportunityId: current.id, status });
      setDecided((prev) => new Set(prev).add(current.id));
    };
    return {
      j: () => setIndex(Math.min(position + 1, queue.length - 1)),
      k: () => setIndex(Math.max(position - 1, 0)),
      w: () => decide('want'),
      s: () => decide('skip'),
      o: () => { if (current) window.open(current.url, '_blank', 'noopener'); },
    };
  }, [current, position, queue.length, onSetStatus]);
  useTriageKeys(keys);

  const onPointerUp = (e: PointerEvent) => {
    if (swipeStart.current === null) return;
    const dx = e.clientX - swipeStart.current;
    swipeStart.current = null;
    if (dx > SWIPE_PX) keys.w();
    else if (dx < -SWIPE_PX) keys.s();
  };

  return (
    <section className="radar" aria-label="Radar">
      <header className="radar__bar">
        <span className="radar__count">{current ? `${position + 1} of ${queue.length}` : '0 of 0'}</span>
        <label className="radar__toggle">
          <input type="checkbox" checked={showIneligible} onChange={(e) => setShowIneligible(e.target.checked)} />
          Show ineligible
        </label>
      </header>
      <nav className="chips" aria-label="Categories">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            className="chip"
            aria-pressed={c === cat}
            onClick={() => { setCat(c); setIndex(0); }}
          >
            {CHIP[c]} {countOf(c)}
          </button>
        ))}
      </nav>

      {current ? (
        <>
          <div
            className="radar__stage"
            onPointerDown={(e) => { if (e.pointerType === 'touch') swipeStart.current = e.clientX; }}
            onPointerUp={onPointerUp}
          >
            <OpportunityCard item={current} now={now} />
          </div>
          <div className="radar__actions">
            <button type="button" onClick={keys.s}>Skip <kbd>S</kbd></button>
            <a href={current.url} target="_blank" rel="noopener noreferrer">Open source <kbd>O</kbd></a>
            <button type="button" className="radar__want" onClick={keys.w}>I want this <kbd>W</kbd></button>
          </div>
          <p className="radar__hint">J and K move through the list.</p>
        </>
      ) : (
        <p className="empty">
          {ranked.length ? 'Nothing here yet. The scout looks for these on Wednesdays and Sundays.' : 'Radar is clear. New finds land here after each scan.'}
        </p>
      )}
    </section>
  );
}
