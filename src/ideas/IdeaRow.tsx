import { useState } from 'react';
import { useLang, useT } from '../i18n';
import { DEMAND_YES, IDEA_STATUSES, demandGate, ideaLevel, ideaText, improvement, safeHref, type Idea, type IdeaDraft, type IdeaStatus } from '../lib/ideaModel';
import { Demand } from './Demand';
import { IdeaForm } from './IdeaForm';

export const STATUS_KEY = {
  spark: 'ideaSpark',
  research: 'ideaResearch',
  building: 'ideaBuilding',
  launched: 'ideaLaunched',
  shelved: 'ideaShelved',
} as const satisfies Record<(typeof IDEA_STATUSES)[number], string>;

type IdeaBodyProps = { idea: Idea; withSize?: boolean; edgeLabel?: 'labelEdge' | 'labelGap'; titleLevel?: 'h3' | 'h4' };

const SIZE_KEY = { Simple: 'sizeSimple', Medium: 'sizeMedium', Hard: 'sizeHard' } as const;

function IdeaBody({ idea, withSize = false, edgeLabel = 'labelEdge', titleLevel: Title = 'h3' }: IdeaBodyProps) {
  const t = useT();
  const text = ideaText(idea, useLang());
  const level = ideaLevel(idea.signal);
  // A starter's size line is generated from its level, so it is translated here rather than stored.
  const size = withSize ? (level ? t[SIZE_KEY[level]] : text.signal) : null;
  const kicker = [text.niche, size].filter(Boolean).join(' · ');
  const isFix = improvement(idea.next_step) !== null;
  const step = text.next_step && (improvement(text.next_step) ?? text.next_step);
  return (
    <div className="idea__body">
      {kicker && <p className="idea__niche">{kicker}</p>}
      <Title className="idea__title">{text.title}</Title>
      {text.pitch && <p className="idea__pitch">{text.pitch}</p>}
      {text.edge && <p className="idea__edge"><span>{t[edgeLabel]}</span>{text.edge}</p>}
      {text.adaptation && <p className="idea__edge idea__adapt"><span>{t.labelHere}</span>{text.adaptation}</p>}
      {step && (isFix
        ? <p className="idea__next idea__fix"><span>{t.labelFix}</span>{step}</p>
        : <p className="idea__next"><span>{t.labelNext}</span>{step}</p>)}
      {safeHref(idea.source_url) && (
        <p className="found__links">
          <a href={safeHref(idea.source_url)} target="_blank" rel="noreferrer noopener">{t.foundOn(!idea.source_name || idea.source_name === 'web' ? t.theWeb : idea.source_name)}</a>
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
      <IdeaBody idea={idea} withSize edgeLabel="labelGap" titleLevel="h4" />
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
