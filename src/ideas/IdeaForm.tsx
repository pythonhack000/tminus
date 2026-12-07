import { useState, type FormEvent } from 'react';
import { parsePrices, type IdeaDraft } from '../lib/ideaModel';

const EMPTY: IdeaDraft = { title: '', pitch: '', niche: null, edge: null, next_step: null, owners_asked: 0, owners_yes: 0, yes_prices: [] };
const LIMITS = { title: 120, pitch: 2000, niche: 80, edge: 600, next_step: 300 } as const;

interface IdeaFormProps {
  initial?: IdeaDraft;
  submitLabel: string;
  onSubmit: (draft: IdeaDraft) => void;
  onCancel?: () => void;
  onDelete?: () => void;
}

/** Title and pitch up front; niche, edge and next step are what turn a thought into a plan. */
export function IdeaForm({ initial = EMPTY, submitLabel, onSubmit, onCancel, onDelete }: IdeaFormProps) {
  const [draft, setDraft] = useState<IdeaDraft>(initial);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pricesText, setPricesText] = useState(() => initial.yes_prices.join(', '));
  const setCount = (field: 'owners_asked' | 'owners_yes') => (e: { target: { value: string } }) =>
    setDraft({ ...draft, [field]: Math.max(0, Number.parseInt(e.target.value, 10) || 0) });
  const set = (field: keyof IdeaDraft) => (e: { target: { value: string } }) => setDraft({ ...draft, [field]: e.target.value });
  const prices = parsePrices(pricesText);
  const countsValid = draft.owners_yes <= draft.owners_asked;
  const pricesValid = prices.length <= draft.owners_yes;
  const ready = draft.title.trim().length > 0 && countsValid && pricesValid;
  // A new idea starts as one line; the rest of the fields open once it has a name.
  const showDetails = Boolean(onCancel) || draft.title.length > 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    onSubmit({ ...draft, yes_prices: prices });
    if (!onCancel) { setDraft(EMPTY); setPricesText(''); }
  };

  return (
    <form className="idea-form" onSubmit={submit} aria-label={submitLabel}>
      <label className="idea-form__title">
        <span className="sr-only">Idea name</span>
        <input value={draft.title} onChange={set('title')} maxLength={LIMITS.title} placeholder="Name the idea" required />
      </label>
      {showDetails && (
        <>
          <label>
            <span>Pitch</span>
            <textarea value={draft.pitch} onChange={set('pitch')} maxLength={LIMITS.pitch} rows={3} placeholder="Who books what, and why they would switch" />
          </label>
          <div className="idea-form__row">
            <label>
              <span>Niche</span>
              <input value={draft.niche ?? ''} onChange={set('niche')} maxLength={LIMITS.niche} placeholder="car wash" />
            </label>
            <label>
              <span>Next step</span>
              <input value={draft.next_step ?? ''} onChange={set('next_step')} maxLength={LIMITS.next_step} placeholder="Call two owners" />
            </label>
          </div>
          <div className="idea-form__row">
            <label>
              <span>Owners asked</span>
              <input type="number" min={0} value={draft.owners_asked} onChange={setCount('owners_asked')} />
            </label>
            <label>
              <span>Owners who said yes</span>
              <input type="number" min={0} max={draft.owners_asked} value={draft.owners_yes} onChange={setCount('owners_yes')} />
            </label>
          </div>
          <label>
            <span>Would pay per month, somoni, one per yes</span>
            <input value={pricesText} onChange={(e) => setPricesText(e.target.value)} inputMode="decimal" placeholder="120, 150, 200" />
          </label>
          <label>
            <span>Edge over the clones</span>
            <input value={draft.edge ?? ''} onChange={set('edge')} maxLength={LIMITS.edge} placeholder="What a template from CodeCanyon will never have" />
          </label>
        </>
      )}
      {!countsValid && <p className="demand__gate" role="alert">More owners said yes than were asked.</p>}
      {countsValid && !pricesValid && <p className="demand__gate" role="alert">More prices than owners who said yes.</p>}
      <div className="idea-form__actions">
        <button type="submit" className="idea-btn idea-btn--solid" disabled={!ready}>{submitLabel}</button>
        {onCancel && <button type="button" className="idea-btn" onClick={onCancel}>Cancel</button>}
        {onDelete && (
          <button
            type="button"
            className="idea-btn idea-btn--quiet"
            data-armed={confirmDelete}
            onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
          >
            {confirmDelete ? 'Delete for good' : 'Delete'}
          </button>
        )}
      </div>
    </form>
  );
}
