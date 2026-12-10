import { useState, type FormEvent } from 'react';
import { useT } from '../i18n';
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
  const t = useT();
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
        <span className="sr-only">{t.ideaName}</span>
        <input value={draft.title} onChange={set('title')} maxLength={LIMITS.title} placeholder={t.ideaNamePlaceholder} required />
      </label>
      {showDetails && (
        <>
          <label>
            <span>{t.pitch}</span>
            <textarea value={draft.pitch} onChange={set('pitch')} maxLength={LIMITS.pitch} rows={3} placeholder={t.pitchPlaceholder} />
          </label>
          <div className="idea-form__row">
            <label>
              <span>{t.niche}</span>
              <input value={draft.niche ?? ''} onChange={set('niche')} maxLength={LIMITS.niche} placeholder={t.nichePlaceholder} />
            </label>
            <label>
              <span>{t.nextStep}</span>
              <input value={draft.next_step ?? ''} onChange={set('next_step')} maxLength={LIMITS.next_step} placeholder={t.nextStepPlaceholder} />
            </label>
          </div>
          <div className="idea-form__row">
            <label>
              <span>{t.ownersAsked}</span>
              <input type="number" min={0} value={draft.owners_asked} onChange={setCount('owners_asked')} />
            </label>
            <label>
              <span>{t.ownersYes}</span>
              <input type="number" min={0} max={draft.owners_asked} value={draft.owners_yes} onChange={setCount('owners_yes')} />
            </label>
          </div>
          <label>
            <span>{t.wouldPay}</span>
            <input value={pricesText} onChange={(e) => setPricesText(e.target.value)} inputMode="decimal" placeholder="120, 150, 200" />
          </label>
          <label>
            <span>{t.edgeOverClones}</span>
            <input value={draft.edge ?? ''} onChange={set('edge')} maxLength={LIMITS.edge} placeholder={t.edgePlaceholder} />
          </label>
        </>
      )}
      {!countsValid && <p className="demand__gate" role="alert">{t.tooManyYes}</p>}
      {countsValid && !pricesValid && <p className="demand__gate" role="alert">{t.tooManyPrices}</p>}
      <div className="idea-form__actions">
        <button type="submit" className="idea-btn idea-btn--solid" disabled={!ready}>{submitLabel}</button>
        {onCancel && <button type="button" className="idea-btn" onClick={onCancel}>{t.cancel}</button>}
        {onDelete && (
          <button
            type="button"
            className="idea-btn idea-btn--quiet"
            data-armed={confirmDelete}
            onClick={() => (confirmDelete ? onDelete() : setConfirmDelete(true))}
          >
            {confirmDelete ? t.deleteForGood : t.delete}
          </button>
        )}
      </div>
    </form>
  );
}
