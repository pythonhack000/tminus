import { useState } from 'react';
import { IDEA_STATUSES, isFound, isKept, isStarter, sortFound, type Idea, type IdeaDraft, type IdeaStatus } from '../lib/ideaModel';
import { FoundRow } from './FoundRow';
import { IdeaForm } from './IdeaForm';
import { IdeaRow, STATUS_LABEL } from './IdeaRow';
import { StartersPanel } from './StartersPanel';
import './ideas.css';

type Filter = IdeaStatus | 'all';
type Tab = 'startups' | 'scout' | 'yours';

/** Finds shown before "Show all": enough to triage over coffee. */
const FOUND_PREVIEW = 5;

interface IdeasViewProps {
  ideas: Idea[];
  error?: string | null;
  onCreate: (draft: IdeaDraft) => void;
  onTakeStarter: (starterId: string) => void;
  onSave: (id: string, draft: IdeaDraft) => void;
  onSetStatus: (id: string, status: IdeaStatus) => void;
  onDelete: (id: string) => void;
  onDemand: (id: string, asked: number, yes: number, prices: number[]) => void;
  onStart: (id: string, launch: string) => void;
}

/** The atlas: startups to take, the scout's finds and his own ideas, one tab each. */
export function IdeasView({ ideas, error, onCreate, onSave, onSetStatus, onDelete, onDemand, onStart, onTakeStarter }: IdeasViewProps) {
  const [tab, setTab] = useState<Tab>('startups');
  const [filter, setFilter] = useState<Filter>('all');
  const [allFound, setAllFound] = useState(false);
  const own = ideas.filter(isKept);
  const found = sortFound(ideas.filter(isFound));
  const foundShown = allFound ? found : found.slice(0, FOUND_PREVIEW);
  const starters = ideas.filter(isStarter);
  const taken = new Set(ideas.filter((i) => !isStarter(i)).map((i) => i.from_starter).filter(Boolean));
  const shown = filter === 'all' ? own : own.filter((i) => i.status === filter);
  const count = (s: IdeaStatus) => own.filter((i) => i.status === s).length;

  const tabs: { id: Tab; label: string; n: number }[] = [
    { id: 'startups', label: 'Startups', n: starters.length },
    { id: 'scout', label: 'Scout', n: found.length },
    { id: 'yours', label: 'Yours', n: own.length },
  ];

  return (
    <div className="ideas">
      <header className="ideas__head">
        <h1 className="ideas__title">Atlas</h1>
        <p className="ideas__lede">
          Every booking clone on Instagram is the same six tables in a new coat. Pick a startup whose users are angry, build the fix, push it a status forward.
        </p>
      </header>

      <nav className="atlas-tabs" role="tablist" aria-label="Atlas sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`atlas-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`atlas-panel-${t.id}`}
            className="atlas-tab"
            onClick={() => setTab(t.id)}
          >
            <span className="atlas-tab__n">{t.n}</span>{' '}
            <span className="atlas-tab__label">{t.label}</span>
          </button>
        ))}
      </nav>

      {error && <p className="ideas__error" role="alert">Not saved: {error}</p>}

      <div role="tabpanel" id={`atlas-panel-${tab}`} aria-labelledby={`atlas-tab-${tab}`} className="atlas-panel">
        {tab === 'startups' && (starters.length
          ? <StartersPanel starters={starters} taken={taken} onTake={onTakeStarter} />
          : <p className="ideas__none">No startups yet. The Saturday routine brings two a week.</p>)}

        {tab === 'scout' && (
          <section aria-labelledby="ideas-found">
            <div className="ideas__bar">
              <h2 id="ideas-found" className="ideas__h2">Found by the scout <span className="ideas__count">{found.length}</span></h2>
              <p className="ideas__aside">Hacker News, GitHub and Product Hunt every morning, plus remixes twice a week. Take or dismiss; dismissed ones never come back.</p>
            </div>
            {found.length ? (
              <ol className="idea-list">
                {foundShown.map((idea) => (
                  <FoundRow key={idea.id} idea={idea} onTake={(id) => onSetStatus(id, 'spark')} onDismiss={(id) => onSetStatus(id, 'dismissed')} />
                ))}
              </ol>
            ) : <p className="ideas__none">Nothing new from the scout. It looks again tomorrow morning.</p>}
            {found.length > FOUND_PREVIEW && (
              <button type="button" className="idea-btn found__more" onClick={() => setAllFound(!allFound)}>
                {allFound ? 'Show fewer' : `Show all ${found.length}`}
              </button>
            )}
          </section>
        )}

        {tab === 'yours' && (
          <>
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
                <p className="ideas__none">{own.length ? 'Nothing in this status.' : 'No ideas yet. Take a startup or write one below.'}</p>
              )}
            </section>

            <section className="ideas__new" aria-labelledby="ideas-new">
              <h2 id="ideas-new" className="ideas__h2">New idea</h2>
              <IdeaForm submitLabel="Add idea" onSubmit={(draft) => onCreate(draft)} />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
