import { useState } from 'react';
import { IDEA_CATEGORIES, IDEA_LEVELS, ideaCategory, ideaLevel, type Idea, type IdeaCategory, type IdeaLevel } from '../lib/ideaModel';
import { useT } from '../i18n';
import { StarterRow } from './IdeaRow';

const CATEGORY_KEY = {
  'Booking & local': 'catBooking', Compliance: 'catCompliance', 'Creators & marketing': 'catCreators',
  'Health & fitness': 'catHealth', Learning: 'catLearning', Events: 'catEvents', Other: 'catOther',
} as const satisfies Record<IdeaCategory, string>;
const LEVEL_KEY = { Simple: 'levelSimple', Medium: 'levelMedium', Hard: 'levelHard' } as const satisfies Record<IdeaLevel, string>;

type StartersPanelProps = {
  starters: Idea[];
  taken: ReadonlySet<string | null>;
  onTake: (id: string) => void;
};

/** Starters on shelves by category, narrowed by category and by how hard they are to build. */
export function StartersPanel({ starters, taken, onTake }: StartersPanelProps) {
  const [category, setCategory] = useState<IdeaCategory | 'all'>('all');
  const [level, setLevel] = useState<IdeaLevel | 'any'>('any');
  const t = useT();

  const byLevel = level === 'any' ? starters : starters.filter((s) => ideaLevel(s.signal) === level);
  const counts = new Map(IDEA_CATEGORIES.map((c) => [c, byLevel.filter((s) => ideaCategory(s) === c).length]));
  const shelves = IDEA_CATEGORIES
    .filter((c) => category === 'all' || c === category)
    .map((c) => ({ name: c, items: byLevel.filter((s) => ideaCategory(s) === c) }))
    .filter((shelf) => shelf.items.length > 0);

  return (
    <section aria-labelledby="ideas-starters">
      <div className="ideas__bar">
        <h2 id="ideas-starters" className="ideas__h2">{t.tabStartups} <span className="ideas__count">{starters.length}</span></h2>
        <p className="ideas__aside">{t.startupsAside}</p>
      </div>

      <div className="atlas-filters">
        <div className="atlas-chips" role="group" aria-label={t.filterByCategory}>
          <button type="button" aria-pressed={category === 'all'} onClick={() => setCategory('all')}>
            {t.all} <span>{byLevel.length}</span>
          </button>
          {IDEA_CATEGORIES.filter((c) => (counts.get(c) ?? 0) > 0 || c === category).map((c) => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(category === c ? 'all' : c)}>
              {t[CATEGORY_KEY[c]]} <span>{counts.get(c) ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="ideas__filter" role="group" aria-label={t.filterByDifficulty}>
          <button type="button" aria-pressed={level === 'any'} onClick={() => setLevel('any')}>{t.anySize}</button>
          {IDEA_LEVELS.map((l) => (
            <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)}>{t[LEVEL_KEY[l]]}</button>
          ))}
        </div>
      </div>

      {shelves.length ? shelves.map((shelf) => (
        <div key={shelf.name} className="atlas-shelf">
          <h3 className="atlas-shelf__name">{t[CATEGORY_KEY[shelf.name]]} <span className="ideas__count">{shelf.items.length}</span></h3>
          <ol className="idea-list">
            {shelf.items.map((idea) => (
              <StarterRow key={idea.id} idea={idea} taken={taken.has(idea.id)} onTake={(s) => onTake(s.id)} />
            ))}
          </ol>
        </div>
      )) : <p className="ideas__none">{t.noStartupsOfSize}</p>}
    </section>
  );
}
