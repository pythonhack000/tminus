import { useState, type FormEvent } from 'react';
import { useT } from '../i18n';
import { DEMAND_YES, MAX_PRICE, demandGate, parsePrice, priceLine, type Idea } from '../lib/ideaModel';

const DEFAULT_LAUNCH_DAYS = 28;
const MIN_LAUNCH_DAYS = 3;
/** Launch is evening in Dushanbe, like every other T-minus deadline. */
const LAUNCH_TIME = 'T18:00:00+05:00';

const dayFromNow = (days: number) => new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);

interface DemandProps {
  idea: Idea;
  onDemand: (id: string, asked: number, yes: number, prices: number[]) => void;
  onStart: (id: string, launch: string) => void;
}

type Mode = 'idle' | 'price' | 'launch';

/**
 * Owners asked and owners who said yes, logged one conversation at a time, with what each yes would pay.
 * Three yes unlock Start building; prices inform and never gate.
 */
export function Demand({ idea, onDemand, onStart }: DemandProps) {
  const [mode, setMode] = useState<Mode>('idle');
  const [price, setPrice] = useState('');
  const [launch, setLaunch] = useState(() => dayFromNow(DEFAULT_LAUNCH_DAYS));
  const t = useT();
  const gate = demandGate(idea.owners_yes) ? t.demandGate(idea.owners_yes, DEMAND_YES) : null;
  const { owners_asked: asked, owners_yes: yes, yes_prices: prices } = idea;
  const pays = priceLine(prices, t.pays);
  const typedPrice = parsePrice(price);
  const priceValid = price.trim() === '' || typedPrice !== null;

  const saveYes = (e: FormEvent) => {
    e.preventDefault();
    if (!priceValid) return;
    onDemand(idea.id, asked + 1, yes + 1, typedPrice === null ? prices : [...prices, typedPrice]);
    setPrice('');
    setMode('idle');
  };

  const start = (e: FormEvent) => {
    e.preventDefault();
    onStart(idea.id, `${launch}${LAUNCH_TIME}`);
    setMode('idle');
  };

  return (
    <div className="demand" data-ready={!gate}>
      <div className="demand__row">
        <p className="demand__line">
          <span className="demand__label">{t.demand}</span>
          <span className="demand__count">{t.saidYesOf(yes, DEMAND_YES)}</span>{t.saidYesAsked(asked)}
          {pays && <span className="demand__pays">, {pays}</span>}
        </p>
        {mode !== 'price' && (
          <div className="demand__log" role="group" aria-label={t.logConversation(idea.title)}>
            <button type="button" className="idea-btn" onClick={() => setMode('price')}>{t.ownerSaidYes}</button>
            <button type="button" className="idea-btn idea-btn--plain" onClick={() => onDemand(idea.id, asked + 1, yes, prices)}>{t.saidNo}</button>
          </div>
        )}
      </div>
      {mode === 'price' && (
        <form className="demand__start" onSubmit={saveYes} aria-label={t.logYes(idea.title)}>
          <label>
            <span>{t.wouldPayOptional}</span>
            <input
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              inputMode="decimal"
              placeholder="150"
              aria-invalid={!priceValid}
              autoFocus
            />
          </label>
          <button type="submit" className="idea-btn idea-btn--signal" disabled={!priceValid}>{t.saveYes}</button>
          <button type="button" className="idea-btn idea-btn--plain" onClick={() => { setPrice(''); setMode('idle'); }}>{t.cancel}</button>
          {!priceValid && <p className="demand__gate" role="alert">{t.priceRange(MAX_PRICE)}</p>}
        </form>
      )}
      {idea.opportunity_id ? (
        <a className="demand__board" href={`#/o/${idea.opportunity_id}`}>{t.onTheBoard}</a>
      ) : mode === 'launch' ? (
        <form className="demand__start" onSubmit={start} aria-label={t.startBuildingLabel(idea.title)}>
          <label>
            <span>{t.launchBy}</span>
            <input type="date" value={launch} min={dayFromNow(MIN_LAUNCH_DAYS)} onChange={(e) => setLaunch(e.target.value)} required />
          </label>
          <button type="submit" className="idea-btn idea-btn--signal">{t.start}</button>
          <button type="button" className="idea-btn idea-btn--plain" onClick={() => setMode('idle')}>{t.cancel}</button>
        </form>
      ) : (
        <div className="demand__row">
          <button type="button" className="idea-btn" disabled={Boolean(gate)} onClick={() => setMode('launch')}>{t.startBuilding}</button>
          {gate && <p className="demand__gate">{gate}</p>}
        </div>
      )}
    </div>
  );
}
