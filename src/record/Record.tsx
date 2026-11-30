import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { byYear, headline, outcomeLabel, recordEntry, type RecordEntry } from './recordData';
import './record.css';

function Headline({ entries }: { entries: RecordEntry[] }) {
  if (!entries.length) return <h1 className="record__headline">No hackathon entries yet.</h1>;
  const { entered, won, prize } = headline(entries);
  return (
    <h1 className="record__headline">
      Entered <span className="record__num">{entered}</span> {entered === 1 ? 'hackathon' : 'hackathons'}.
      {won > 0 && (
        <>
          {' '}Won <span className="record__num">{won}</span>, <span className="record__num">{prize}</span> in prizes.
        </>
      )}
    </h1>
  );
}

function Entry({ entry }: { entry: RecordEntry }) {
  const won = entry.outcome === 'won';
  return (
    <li className={won ? 'entry entry--won' : 'entry'}>
      <a className="entry__title" href={entry.url} rel="noopener noreferrer" target="_blank">{entry.title}</a>
      <p className="entry__outcome">{outcomeLabel(entry)}</p>
      {entry.projects.length > 0 && (
        <p className="entry__projects">
          {entry.projects.map((p, i) => (
            <span key={p.url}>
              {i > 0 && ', '}
              <a href={p.url} rel="noopener noreferrer" target="_blank">{p.name}</a>
            </span>
          ))}
        </p>
      )}
    </li>
  );
}

export function RecordView({ entries }: { entries: RecordEntry[] }) {
  return (
    <main className="record">
      <Headline entries={entries} />
      {byYear(entries).map(([year, list]) => (
        <section key={year} className="record__year" aria-labelledby={`y${year}`}>
          <h2 id={`y${year}`} className="record__yearnum">{year}</h2>
          <ul className="record__list">
            {list.map((e) => <Entry key={e.url} entry={e} />)}
          </ul>
        </section>
      ))}
      <p className="record__foot">Kept up to date by T-minus. Every entry links to the hackathon and the submitted projects.</p>
    </main>
  );
}

/** Public, no sign-in: reads only public_record(), which returns sent and won hackathon entries. */
export function Record() {
  const query = useQuery({
    queryKey: ['public-record'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('public_record');
      if (error) throw new Error(error.message);
      return recordEntry.array().parse(data ?? []);
    },
  });
  if (query.isPending) return <main className="record"><p className="record__foot" role="status">Loading the record.</p></main>;
  if (query.isError) return <main className="record"><p className="record__foot" role="alert">The record did not load. Reload the page to try again.</p></main>;
  return <RecordView entries={query.data} />;
}
