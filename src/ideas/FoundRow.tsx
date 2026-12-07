import { safeHref, type Idea } from '../lib/ideaModel';

interface FoundRowProps {
  idea: Idea;
  onTake: (id: string) => void;
  onDismiss: (id: string) => void;
}

const LINKS: { key: 'source_url' | 'donor_url' | 'design_url'; label: string }[] = [
  { key: 'source_url', label: 'Source' },
  { key: 'donor_url', label: 'Code' },
  { key: 'design_url', label: 'Design' },
];

const sameLink = (a: string, b: string | null) => a.toLowerCase().replace(/\/+$/, '') === (b ?? '').toLowerCase().replace(/\/+$/, '');

/** One find of the scout: the signal, Claude's adaptation for Dushanbe once reviewed, take or dismiss. */
export function FoundRow({ idea, onTake, onDismiss }: FoundRowProps) {
  const links = LINKS.flatMap(({ key, label }) => {
    const href = safeHref(idea[key]);
    // The source is often the repo itself; one link is enough.
    if (!href || (key === 'donor_url' && sameLink(href, idea.source_url))) return [];
    return [{ href, label }];
  });

  return (
    <li className="idea idea--found" data-reviewed={Boolean(idea.reviewed_at)}>
      <div className="idea__body">
        <p className="idea__niche">
          <span className="found__score" aria-label={`Fit score ${idea.score ?? 0} of 100`}>{idea.score ?? 0}</span>
          {[idea.niche, idea.signal].filter(Boolean).join(' · ')}
        </p>
        <h3 className="idea__title">{idea.title}</h3>
        {idea.pitch && <p className="idea__pitch">{idea.pitch}</p>}
        {idea.adaptation
          ? <p className="idea__edge idea__adapt"><span>Here</span>{idea.adaptation}</p>
          : <p className="found__pending">Not adapted yet. Claude writes how to build it for Dushanbe on the next review.</p>}
        {idea.fit && <p className="idea__edge"><span>Why</span>{idea.fit}</p>}
        {links.length > 0 && (
          <p className="found__links">
            {links.map((l) => (
              <a key={l.label} href={l.href} target="_blank" rel="noreferrer noopener">{l.label}<span aria-hidden="true"> ↗</span></a>
            ))}
          </p>
        )}
      </div>
      <div className="idea__side">
        <button type="button" className="idea-btn" onClick={() => onTake(idea.id)} aria-label={`Take ${idea.title}`}>Take it</button>
        <button type="button" className="idea-btn idea-btn--plain" onClick={() => onDismiss(idea.id)} aria-label={`Dismiss ${idea.title}`}>Dismiss</button>
      </div>
    </li>
  );
}
