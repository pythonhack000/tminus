import { useState } from 'react';
import { useT } from '../i18n';
import { DEMAND_YES, IDEA_STATUSES, demandGate, improvement, safeHref, type Idea, type IdeaDraft, type IdeaStatus } from '../lib/ideaModel';
import { Demand } from './Demand';
import { IdeaForm } from './IdeaForm';

export const STATUS_KEY = {
  spark: 'ideaSpark',
  research: 'ideaResearch',
  building: 'ideaBuilding',
  launched: 'ideaLaunched',
  shelved: 'ideaShelved',
} as const satisfies Record<(typeof IDEA_STATUSES)[number], string>;

type IdeaBodyProps = { idea: Idea; kicker?: string; edgeLabel?: 'labelEdge' | 'labelGap'; titleLevel?: 'h3' | 'h4' };

function IdeaBody({ idea, kicker = idea.niche ?? '', edgeLabel = 'labelEdge', titleLevel: Title = 'h3' }: IdeaBodyProps) {
  const t = useT();
  const fix = improvement(idea.next_step);
  return (
    <div className="idea__body">
      {kicker && <p className="idea__niche">{kicker}</p>}
      <Title className="idea__title">{idea.title}</Title>
      {idea.pitch && <p className="idea__pitch">{idea.pitch}</p>}
      {idea.edge && <p className="idea__edge"><span>{t[edgeLabel]}</span>{idea.edge}</p>}
      {idea.adaptation && <p className="idea__edge idea__adapt"><span>{t.labelHere}</span>{idea.adaptation}</p>}
      {fix
        ? <p className="idea__next idea__fix"><span>{t.labelFix}</span>{fix}</p>
        : idea.next_step && <p className="idea__next"><span>{t.labelNext}</span>{idea.next_step}</p>}
      {safeHref(idea.source_url) && (
        <p className="found__links">
          <a href={safeHref(idea.source_url)} target="_blank" rel="noreferrer noopener">{t.foundOn(idea.source_name ?? t.theWeb)}</a>
        </p>
      )}
    </div>
  );
}

interface IdeaRowProps {
  idea: Idea;
  onSetStatus: (id: string, status: IdeaStatus) => void;
  onSave: (id: string, draft: IdeaDraft) => void;
  onDelete: (id: string) => void;
  onDemand: (id: string, asked: number, yes: number, prices: number[]) => void;
  onStart: (id: string, launch: string) => void;
}

export function IdeaRow({ idea, onSetStatus, onSave, onDelete, onDemand, onStart }: IdeaRowProps) {
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const t = useT();

  const pick = (s: IdeaStatus) => {
    if (idea.status === s) return;
    const gate = s === 'building' ? demandGate(idea.owners_yes) : null;
    setNotice(gate);
    if (!gate) onSetStatus(idea.id, s);
  };

  if (editing) {
    return (
      <li className="idea" data-editing="true">
        <IdeaForm
          initial={idea}
          submitLabel={t.save}
          onSubmit={(draft) => { onSave(idea.id, draft); setEditing(false); }}
          onCancel={() => setEditing(false)}
          onDelete={() => onDelete(idea.id)}
        />
      </li>
    );
  }

  return (
    <li className="idea" data-status={idea.status}>
      <div>
        <IdeaBody idea={idea} />
        <Demand idea={idea} onDemand={onDemand} onStart={onStart} />
      </div>
      <div className="idea__side">
        <div className="status" role="radiogroup" aria-label={t.statusOf(idea.title)}>
          {IDEA_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={idea.status === s}
              className="status__opt"
              data-status={s}
              onClick={() => pick(s)}
            >
              {t[STATUS_KEY[s]]}
            </button>
          ))}
        </div>
        {notice && demandGate(idea.owners_yes) && <p className="status__notice" role="status">{t.demandGate(idea.owners_yes, DEMAND_YES)}</p>}
        <button type="button" className="idea-btn" onClick={() => setEditing(true)} aria-label={t.editIdea(idea.title)}>{t.edit}</button>
      </div>
    </li>
  );
}

interface StarterRowProps {
  idea: Idea;
  taken: boolean;
  onTake: (idea: Idea) => void;
}

export function StarterRow({ idea, taken, onTake }: StarterRowProps) {
  const t = useT();
  return (
    <li className="idea idea--starter">
      {/* A starter's edge is the gap: why nobody has built it yet. The signal says how big it is. */}
      <IdeaBody idea={idea} kicker={[idea.niche, idea.signal].filter(Boolean).join(' · ')} edgeLabel="labelGap" titleLevel="h4" />
      <div className="idea__side">
        <button
          type="button"
          className="idea-btn"
          disabled={taken}
          onClick={() => onTake(idea)}
          aria-label={taken ? t.inYourIdeasLabel(idea.title) : t.takeLabel(idea.title)}
        >
          {taken ? t.inYourIdeas : t.takeIt}
        </button>
      </div>
    </li>
  );
}
