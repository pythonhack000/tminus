import { useState } from 'react';
import { IDEA_STATUSES, type Idea, type IdeaDraft, type IdeaStatus } from '../lib/ideaModel';
import { IdeaForm } from './IdeaForm';

export const STATUS_LABEL: Record<IdeaStatus, string> = {
  spark: 'Spark',
  research: 'Research',
  building: 'Building',
  launched: 'Launched',
  shelved: 'Shelved',
};

function IdeaBody({ idea }: { idea: Idea }) {
  return (
    <div className="idea__body">
      {idea.niche && <p className="idea__niche">{idea.niche}</p>}
      <h3 className="idea__title">{idea.title}</h3>
      {idea.pitch && <p className="idea__pitch">{idea.pitch}</p>}
      {idea.edge && <p className="idea__edge"><span>Edge</span>{idea.edge}</p>}
      {idea.next_step && <p className="idea__next"><span>Next</span>{idea.next_step}</p>}
    </div>
  );
}

interface IdeaRowProps {
  idea: Idea;
  onSetStatus: (id: string, status: IdeaStatus) => void;
  onSave: (id: string, draft: IdeaDraft) => void;
  onDelete: (id: string) => void;
}

export function IdeaRow({ idea, onSetStatus, onSave, onDelete }: IdeaRowProps) {
  const [editing, setEditing] = useState(false);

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
      <IdeaBody idea={idea} />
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
              onClick={() => idea.status !== s && onSetStatus(idea.id, s)}
            >
              {STATUS_LABEL[s]}
            </button>
          ))}
        </div>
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
      <IdeaBody idea={idea} />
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
