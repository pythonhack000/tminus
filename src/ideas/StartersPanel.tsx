import { useState } from 'react';
import { IDEA_CATEGORIES, IDEA_LEVELS, ideaCategory, ideaLevel, type Idea, type IdeaCategory, type IdeaLevel } from '../lib/ideaModel';
import { StarterRow } from './IdeaRow';

type StartersPanelProps = {
  starters: Idea[];
  taken: ReadonlySet<string | null>;
  onTake: (id: string) => void;
};

/** Starters on shelves by category, narrowed by category and by how hard they are to build. */
export function StartersPanel({ starters, taken, onTake }: StartersPanelProps) {
  const [category, setCategory] = useState<IdeaCategory | 'all'>('all');
  const [level, setLevel] = useState<IdeaLevel | 'any'>('any');

  const byLevel = level === 'any' ? starters : starters.filter((s) => ideaLevel(s.signal) === level);
  const counts = new Map(IDEA_CATEGORIES.map((c) => [c, byLevel.filter((s) => ideaCategory(s) === c).length]));
  const shelves = IDEA_CATEGORIES
    .filter((c) => category === 'all' || c === category)
    .map((c) => ({ name: c, items: byLevel.filter((s) => ideaCategory(s) === c) }))
    .filter((shelf) => shelf.items.length > 0);

  return (
    <section aria-labelledby="ideas-starters">
      <div className="ideas__bar">
        <h2 id="ideas-starters" className="ideas__h2">Startups <span className="ideas__count">{starters.length}</span></h2>
        <p className="ideas__aside">Products that already earn, read through their reviews. Gap is what users hate; Fix is how yours wins. Take one and its first step lands on the board.</p>
      </div>

      <div className="atlas-filters">
        <div className="atlas-chips" role="group" aria-label="Filter by category">
          <button type="button" aria-pressed={category === 'all'} onClick={() => setCategory('all')}>
            All <span>{byLevel.length}</span>
          </button>
          {IDEA_CATEGORIES.filter((c) => (counts.get(c) ?? 0) > 0 || c === category).map((c) => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(category === c ? 'all' : c)}>
              {c} <span>{counts.get(c) ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="ideas__filter" role="group" aria-label="Filter by difficulty">
          <button type="button" aria-pressed={level === 'any'} onClick={() => setLevel('any')}>Any size</button>
          {IDEA_LEVELS.map((l) => (
            <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)}>{l}</button>
          ))}
        </div>
      </div>

      {shelves.length ? shelves.map((shelf) => (
        <div key={shelf.name} className="atlas-shelf">
          <h3 className="atlas-shelf__name">{shelf.name} <span className="ideas__count">{shelf.items.length}</span></h3>
          <ol className="idea-list">
            {shelf.items.map((idea) => (
              <StarterRow key={idea.id} idea={idea} taken={taken.has(idea.id)} onTake={(s) => onTake(s.id)} />
            ))}
          </ol>
        </div>
      )) : <p className="ideas__none">No startups of this size here. Try another size or All.</p>}
    </section>
  );
}
