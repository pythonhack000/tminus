import { byYear, headline, outcomeLabel, type Owner, type Project, type RecordEntry } from './recordData';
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

function OwnerLine({ owner }: { owner: Owner }) {
  return (
    <p className="record__owner">
      <span className="record__name">{owner.name}</span>
      {owner.links.map((l) => (
        <a key={l.url} href={l.url} rel="noopener noreferrer me" target="_blank">{l.label}</a>
      ))}
    </p>
  );
}

function ProjectItem({ project }: { project: Project }) {
  return (
    <li className="project">
      {project.url
        ? <a className="project__name" href={project.url} rel="noopener noreferrer" target="_blank">{project.name}</a>
        : <span className="project__name">{project.name}</span>}
      {project.summary && <span className="project__summary">{project.summary}</span>}
    </li>
  );
}

function Entry({ entry }: { entry: RecordEntry }) {
  const won = entry.outcome === 'won';
  return (
    <li className={won ? 'entry entry--won' : 'entry'}>
      <a className="entry__title" href={entry.url} rel="noopener noreferrer" target="_blank">{entry.title}</a>
      <p className="entry__outcome">{outcomeLabel(entry)}</p>
      {entry.projects.length > 0 && (
        <ul className="entry__projects">
          {entry.projects.map((p) => <ProjectItem key={p.name} project={p} />)}
        </ul>
      )}
    </li>
  );
}

type Props = { entries: RecordEntry[]; owner?: Owner | null };

export function RecordView({ entries, owner }: Props) {
  return (
    <main className="record">
      {owner && <OwnerLine owner={owner} />}
      <Headline entries={entries} />
      {byYear(entries).map(([year, list]) => (
        <section key={year} className="record__year" aria-labelledby={`y${year}`}>
          <h2 id={`y${year}`} className="record__yearnum">{year}</h2>
          <ul className="record__list">
            {list.map((e) => <Entry key={e.url} entry={e} />)}
          </ul>
        </section>
      ))}
      <p className="record__foot">Updated automatically after every submission and every result.</p>
    </main>
  );
}
