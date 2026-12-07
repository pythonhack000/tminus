import { useState } from 'react';
import { IDEA_STATUSES, isStarter, type Idea, type IdeaDraft, type IdeaSource, type IdeaStatus } from '../lib/ideaModel';
import { IdeaForm } from './IdeaForm';
import { IdeaRow, STATUS_LABEL, StarterRow } from './IdeaRow';
import { SourceAtlas } from './SourceAtlas';
import './ideas.css';

type Filter = IdeaStatus | 'all';

interface IdeasViewProps {
  ideas: Idea[];
  sources: IdeaSource[];
  error?: string | null;
  onCreate: (draft: IdeaDraft, fromStarter?: string) => void;
  onSave: (id: string, draft: IdeaDraft) => void;
  onSetStatus: (id: string, status: IdeaStatus) => void;
  onDelete: (id: string) => void;
}

const toDraft = (idea: Idea): IdeaDraft => ({ title: idea.title, pitch: idea.pitch, niche: idea.niche, edge: idea.edge, next_step: idea.next_step });

/** The idea atlas: his own ideas by status, starters to take, and where cloned apps come from. */
export function IdeasView({ ideas, sources, error, onCreate, onSave, onSetStatus, onDelete }: IdeasViewProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const own = ideas.filter((i) => !isStarter(i));
  const starters = ideas.filter(isStarter);
  const taken = new Set(own.map((i) => i.from_starter).filter(Boolean));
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
              <IdeaRow key={idea.id} idea={idea} onSetStatus={onSetStatus} onSave={onSave} onDelete={onDelete} />
            ))}
          </ol>
        ) : (
          <p className="ideas__none">{own.length ? 'Nothing in this status.' : 'No ideas yet. Add one above or take a starter below.'}</p>
        )}
      </section>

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
