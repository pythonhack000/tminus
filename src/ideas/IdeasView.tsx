import { useState } from 'react';
import { IDEA_STATUSES, isFound, isKept, isStarter, sortFound, type Idea, type IdeaDraft, type IdeaStatus } from '../lib/ideaModel';
import { FoundRow } from './FoundRow';
import { IdeaForm } from './IdeaForm';
import { useT } from '../i18n';
import { IdeaRow, STATUS_KEY } from './IdeaRow';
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
  const t = useT();
  const own = ideas.filter(isKept);
  const found = sortFound(ideas.filter(isFound));
  const foundShown = allFound ? found : found.slice(0, FOUND_PREVIEW);
  const starters = ideas.filter(isStarter);
  const taken = new Set(ideas.filter((i) => !isStarter(i)).map((i) => i.from_starter).filter(Boolean));
  const shown = filter === 'all' ? own : own.filter((i) => i.status === filter);
  const count = (s: IdeaStatus) => own.filter((i) => i.status === s).length;

  const tabs: { id: Tab; label: string; n: number }[] = [
    { id: 'startups', label: t.tabStartups, n: starters.length },
    { id: 'scout', label: t.tabScout, n: found.length },
    { id: 'yours', label: t.tabYours, n: own.length },
  ];

  return (
    <div className="ideas">
      <header className="ideas__head">
        <h1 className="ideas__title">{t.atlasTitle}</h1>
        <p className="ideas__lede">{t.atlasLede}</p>
      </header>

      <nav className="atlas-tabs" role="tablist" aria-label={t.atlasSections}>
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

      {error && <p className="ideas__error" role="alert">{t.notSaved(error)}</p>}

      <div role="tabpanel" id={`atlas-panel-${tab}`} aria-labelledby={`atlas-tab-${tab}`} className="atlas-panel">
        {tab === 'startups' && (starters.length
          ? <StartersPanel starters={starters} taken={taken} onTake={onTakeStarter} />
          : <p className="ideas__none">{t.noStartups}</p>)}

        {tab === 'scout' && (
          <section aria-labelledby="ideas-found">
            <div className="ideas__bar">
              <h2 id="ideas-found" className="ideas__h2">{t.foundByScout} <span className="ideas__count">{found.length}</span></h2>
              <p className="ideas__aside">{t.scoutAside}</p>
            </div>
            {found.length ? (
              <ol className="idea-list">
                {foundShown.map((idea) => (
                  <FoundRow key={idea.id} idea={idea} onTake={(id) => onSetStatus(id, 'spark')} onDismiss={(id) => onSetStatus(id, 'dismissed')} />
                ))}
              </ol>
            ) : <p className="ideas__none">{t.scoutEmpty}</p>}
            {found.length > FOUND_PREVIEW && (
              <button type="button" className="idea-btn found__more" onClick={() => setAllFound(!allFound)}>
                {allFound ? t.showFewer : t.showAll(found.length)}
              </button>
            )}
          </section>
        )}

        {tab === 'yours' && (
          <>
            <section aria-labelledby="ideas-mine">
              <div className="ideas__bar">
                <h2 id="ideas-mine" className="ideas__h2">{t.tabYours} <span className="ideas__count">{own.length}</span></h2>
                <div className="ideas__filter" role="group" aria-label={t.filterByStatus}>
                  <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{t.all}</button>
                  {IDEA_STATUSES.map((s) => (
                    <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}>
                      {t[STATUS_KEY[s]]} <span>{count(s)}</span>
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
                <p className="ideas__none">{own.length ? t.nothingInStatus : t.noIdeas}</p>
              )}
            </section>

            <section className="ideas__new" aria-labelledby="ideas-new">
              <h2 id="ideas-new" className="ideas__h2">{t.newIdea}</h2>
              <IdeaForm submitLabel={t.addIdea} onSubmit={(draft) => onCreate(draft)} />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
