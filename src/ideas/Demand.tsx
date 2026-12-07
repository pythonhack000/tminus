import { useState, type FormEvent } from 'react';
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
  const gate = demandGate(idea.owners_yes);
  const { owners_asked: asked, owners_yes: yes, yes_prices: prices } = idea;
  const pays = priceLine(prices);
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
          <span className="demand__label">Demand</span>
          <span className="demand__count">{yes} of {DEMAND_YES}</span> said yes, {asked} asked
          {pays && <span className="demand__pays">, {pays}</span>}
        </p>
        {mode !== 'price' && (
          <div className="demand__log" role="group" aria-label={`Log an owner conversation for ${idea.title}`}>
            <button type="button" className="idea-btn" onClick={() => setMode('price')}>Owner said yes</button>
            <button type="button" className="idea-btn idea-btn--plain" onClick={() => onDemand(idea.id, asked + 1, yes, prices)}>Said no</button>
          </div>
        )}
      </div>
      {mode === 'price' && (
        <form className="demand__start" onSubmit={saveYes} aria-label={`Log a yes for ${idea.title}`}>
          <label>
            <span>Would pay per month, somoni (optional)</span>
            <input
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              inputMode="decimal"
              placeholder="150"
              aria-invalid={!priceValid}
              autoFocus
            />
          </label>
          <button type="submit" className="idea-btn idea-btn--signal" disabled={!priceValid}>Save yes</button>
          <button type="button" className="idea-btn idea-btn--plain" onClick={() => { setPrice(''); setMode('idle'); }}>Cancel</button>
          {!priceValid && <p className="demand__gate" role="alert">A price is a number from 0 to {MAX_PRICE}.</p>}
        </form>
      )}
      {idea.opportunity_id ? (
        <a className="demand__board" href={`#/o/${idea.opportunity_id}`}>On the board: steps, dates and reminders</a>
      ) : mode === 'launch' ? (
        <form className="demand__start" onSubmit={start} aria-label={`Start building ${idea.title}`}>
          <label>
            <span>Launch by</span>
            <input type="date" value={launch} min={dayFromNow(MIN_LAUNCH_DAYS)} onChange={(e) => setLaunch(e.target.value)} required />
          </label>
          <button type="submit" className="idea-btn idea-btn--signal">Start</button>
          <button type="button" className="idea-btn idea-btn--plain" onClick={() => setMode('idle')}>Cancel</button>
        </form>
      ) : (
        <div className="demand__row">
          <button type="button" className="idea-btn" disabled={Boolean(gate)} onClick={() => setMode('launch')}>Start building</button>
          {gate && <p className="demand__gate">{gate}</p>}
        </div>
      )}
    </div>
  );
}
