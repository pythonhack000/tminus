import { useState } from 'react';
import { IDEA_STATUSES, isFound, isKept, isStarter, sortFound, type Idea, type IdeaDraft, type IdeaSource, type IdeaStatus } from '../lib/ideaModel';
import { FoundRow } from './FoundRow';
import { IdeaForm } from './IdeaForm';
import { IdeaRow, STATUS_LABEL, StarterRow } from './IdeaRow';
import { SourceAtlas } from './SourceAtlas';
import './ideas.css';

type Filter = IdeaStatus | 'all';

/** Finds shown before "Show all": enough to triage over coffee. */
const FOUND_PREVIEW = 5;

interface IdeasViewProps {
  ideas: Idea[];
  sources: IdeaSource[];
  error?: string | null;
  onCreate: (draft: IdeaDraft, fromStarter?: string) => void;
  onSave: (id: string, draft: IdeaDraft) => void;
  onSetStatus: (id: string, status: IdeaStatus) => void;
  onDelete: (id: string) => void;
  onDemand: (id: string, asked: number, yes: number, prices: number[]) => void;
  onStart: (id: string, launch: string) => void;
}

const toDraft = (idea: Idea): IdeaDraft => ({
  title: idea.title, pitch: idea.pitch, niche: idea.niche, edge: idea.edge, next_step: idea.next_step, owners_asked: 0, owners_yes: 0, yes_prices: [],
});

/** The idea atlas: his own ideas by status, starters to take, and where cloned apps come from. */
export function IdeasView({ ideas, sources, error, onCreate, onSave, onSetStatus, onDelete, onDemand, onStart }: IdeasViewProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const [allFound, setAllFound] = useState(false);
  const own = ideas.filter(isKept);
  const found = sortFound(ideas.filter(isFound));
  const foundShown = allFound ? found : found.slice(0, FOUND_PREVIEW);
  const starters = ideas.filter(isStarter);
  const taken = new Set(ideas.filter((i) => !isStarter(i)).map((i) => i.from_starter).filter(Boolean));
  const shown = filter === 'all' ? own : own.filter((i) => i.status === filter);
  const count = (s: IdeaStatus) => own.filter((i) => i.status === s).length;

  return (
    <div className="ideas">
      <header className="ideas__head">
        <h1 className="ideas__title">Ideas</h1>
        <p className="ideas__lede">
          Every booking clone on Instagram is the same six tables in a new coat. Write down yours, push each one a status forward, and keep the map of where the clones come from.
        </p>
      </header>

      <section className="ideas__new" aria-labelledby="ideas-new">
        <h2 id="ideas-new" className="ideas__h2">New idea</h2>
        <IdeaForm submitLabel="Add idea" onSubmit={(draft) => onCreate(draft)} />
        {error && <p className="ideas__error" role="alert">Not saved: {error}</p>}
      </section>

      <section aria-labelledby="ideas-mine">
        <div className="ideas__bar">
          <h2 id="ideas-mine" className="ideas__h2">Yours <span className="ideas__count">{own.length}</span></h2>
          <div className="ideas__filter" role="group" aria-label="Filter by status">
            <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All</button>
            {IDEA_STATUSES.map((s) => (
              <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}>
                {STATUS_LABEL[s]} <span>{count(s)}</span>
              </button>
            ))}
          </div>
        </div>
        {shown.length ? (
          <ol className="idea-list">
            {shown.map((idea) => (
              <IdeaRow key={idea.id} idea={idea} onSetStatus={onSetStatus} onSave={onSave} onDelete={onDelete} onDemand={onDemand} onStart={onStart} />
            ))}
          </ol>
        ) : (
          <p className="ideas__none">{own.length ? 'Nothing in this status.' : 'No ideas yet. Add one above or take a starter below.'}</p>
        )}
      </section>

      {found.length > 0 && (
        <section aria-labelledby="ideas-found">
          <div className="ideas__bar">
            <h2 id="ideas-found" className="ideas__h2">Found by the scout <span className="ideas__count">{found.length}</span></h2>
            <p className="ideas__aside">Hacker News, GitHub and Product Hunt every morning, plus remixes twice a week. Take or dismiss; dismissed ones never come back.</p>
          </div>
          <ol className="idea-list">
            {foundShown.map((idea) => (
              <FoundRow key={idea.id} idea={idea} onTake={(id) => onSetStatus(id, 'spark')} onDismiss={(id) => onSetStatus(id, 'dismissed')} />
            ))}
          </ol>
          {found.length > FOUND_PREVIEW && (
            <button type="button" className="idea-btn found__more" onClick={() => setAllFound(!allFound)}>
              {allFound ? 'Show fewer' : `Show all ${found.length}`}
            </button>
          )}
        </section>
      )}

      {starters.length > 0 && (
        <section aria-labelledby="ideas-starters">
          <div className="ideas__bar">
            <h2 id="ideas-starters" className="ideas__h2">Starters</h2>
            <p className="ideas__aside">Read-only. Take one to make it yours.</p>
          </div>
          <ol className="idea-list">
            {starters.map((idea) => (
              <StarterRow key={idea.id} idea={idea} taken={taken.has(idea.id)} onTake={(s) => onCreate(toDraft(s), s.id)} />
            ))}
          </ol>
        </section>
      )}

      {sources.length > 0 && (
        <section aria-labelledby="ideas-atlas">
          <div className="ideas__bar">
            <h2 id="ideas-atlas" className="ideas__h2">Where the clones come from</h2>
          </div>
          <SourceAtlas sources={sources} />
        </section>
      )}
    </div>
  );
}
