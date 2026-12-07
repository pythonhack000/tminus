import { useState, type FormEvent } from 'react';
import { DEMAND_YES, demandGate, type Idea } from '../lib/ideaModel';

const DEFAULT_LAUNCH_DAYS = 28;
const MIN_LAUNCH_DAYS = 3;
/** Launch is evening in Dushanbe, like every other T-minus deadline. */
const LAUNCH_TIME = 'T18:00:00+05:00';

const dayFromNow = (days: number) => new Date(Date.now() + days * 86400_000).toISOString().slice(0, 10);

interface DemandProps {
  idea: Idea;
  onDemand: (id: string, asked: number, yes: number) => void;
  onStart: (id: string, launch: string) => void;
}

/** Owners asked and owners who said yes, logged one conversation at a time; three yes unlock Start building. */
export function Demand({ idea, onDemand, onStart }: DemandProps) {
  const [picking, setPicking] = useState(false);
  const [launch, setLaunch] = useState(() => dayFromNow(DEFAULT_LAUNCH_DAYS));
  const gate = demandGate(idea.owners_yes);
  const { owners_asked: asked, owners_yes: yes } = idea;

  const start = (e: FormEvent) => {
    e.preventDefault();
    onStart(idea.id, `${launch}${LAUNCH_TIME}`);
    setPicking(false);
  };

  return (
    <div className="demand" data-ready={!gate}>
      <div className="demand__row">
        <p className="demand__line">
          <span className="demand__label">Demand</span>
          <span className="demand__count">{yes} of {DEMAND_YES}</span> said yes, {asked} asked
        </p>
        <div className="demand__log" role="group" aria-label={`Log an owner conversation for ${idea.title}`}>
          <button type="button" className="idea-btn" onClick={() => onDemand(idea.id, asked + 1, yes + 1)}>Owner said yes</button>
          <button type="button" className="idea-btn idea-btn--plain" onClick={() => onDemand(idea.id, asked + 1, yes)}>Said no</button>
        </div>
      </div>
      {idea.opportunity_id ? (
        <a className="demand__board" href={`#/o/${idea.opportunity_id}`}>On the board: steps, dates and reminders</a>
      ) : picking ? (
        <form className="demand__start" onSubmit={start} aria-label={`Start building ${idea.title}`}>
          <label>
            <span>Launch by</span>
            <input type="date" value={launch} min={dayFromNow(MIN_LAUNCH_DAYS)} onChange={(e) => setLaunch(e.target.value)} required />
          </label>
          <button type="submit" className="idea-btn idea-btn--signal">Start</button>
          <button type="button" className="idea-btn idea-btn--plain" onClick={() => setPicking(false)}>Cancel</button>
        </form>
      ) : (
        <div className="demand__row">
          <button type="button" className="idea-btn" disabled={Boolean(gate)} onClick={() => setPicking(true)}>Start building</button>
          {gate && <p className="demand__gate">{gate}</p>}
        </div>
      )}
    </div>
  );
}
