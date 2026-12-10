import { useState } from 'react';
import { IDEA_STATUSES, demandGate, improvement, safeHref, type Idea, type IdeaDraft, type IdeaStatus } from '../lib/ideaModel';
import { Demand } from './Demand';
import { IdeaForm } from './IdeaForm';

export const STATUS_LABEL: Record<(typeof IDEA_STATUSES)[number], string> = {
  spark: 'Spark',
  research: 'Research',
  building: 'Building',
  launched: 'Launched',
  shelved: 'Shelved',
};

type IdeaBodyProps = { idea: Idea; kicker?: string; edgeLabel?: string; titleLevel?: 'h3' | 'h4' };

function IdeaBody({ idea, kicker = idea.niche ?? '', edgeLabel = 'Edge', titleLevel: Title = 'h3' }: IdeaBodyProps) {
  const fix = improvement(idea.next_step);
  return (
    <div className="idea__body">
      {kicker && <p className="idea__niche">{kicker}</p>}
      <Title className="idea__title">{idea.title}</Title>
      {idea.pitch && <p className="idea__pitch">{idea.pitch}</p>}
      {idea.edge && <p className="idea__edge"><span>{edgeLabel}</span>{idea.edge}</p>}
      {idea.adaptation && <p className="idea__edge idea__adapt"><span>Here</span>{idea.adaptation}</p>}
      {fix
        ? <p className="idea__next idea__fix"><span>Fix</span>{fix}</p>
        : idea.next_step && <p className="idea__next"><span>Next</span>{idea.next_step}</p>}
      {safeHref(idea.source_url) && (
        <p className="found__links">
          <a href={safeHref(idea.source_url)} target="_blank" rel="noreferrer noopener">Found on {idea.source_name ?? 'the web'}</a>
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
          submitLabel="Save"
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
        <div className="status" role="radiogroup" aria-label={`Status of ${idea.title}`}>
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
              {STATUS_LABEL[s]}
            </button>
          ))}
        </div>
        {notice && demandGate(idea.owners_yes) && <p className="status__notice" role="status">{demandGate(idea.owners_yes)}</p>}
        <button type="button" className="idea-btn" onClick={() => setEditing(true)} aria-label={`Edit ${idea.title}`}>Edit</button>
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
  return (
    <li className="idea idea--starter">
      {/* A starter's edge is the gap: why nobody has built it yet. The signal says how big it is. */}
      <IdeaBody idea={idea} kicker={[idea.niche, idea.signal].filter(Boolean).join(' · ')} edgeLabel="Gap" titleLevel="h4" />
      <div className="idea__side">
        <button
          type="button"
          className="idea-btn"
          disabled={taken}
          onClick={() => onTake(idea)}
          aria-label={taken ? `${idea.title} is in your ideas` : `Take ${idea.title}`}
        >
          {taken ? 'In your ideas' : 'Take it'}
        </button>
      </div>
    </li>
  );
}
