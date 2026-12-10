import { useT } from '../i18n';
import { safeHref, type Idea } from '../lib/ideaModel';

interface FoundRowProps {
  idea: Idea;
  onTake: (id: string) => void;
  onDismiss: (id: string) => void;
}

const LINKS = [
  { key: 'source_url', label: 'linkSource' },
  { key: 'donor_url', label: 'linkCode' },
  { key: 'design_url', label: 'linkDesign' },
] as const;

const sameLink = (a: string, b: string | null) => a.toLowerCase().replace(/\/+$/, '') === (b ?? '').toLowerCase().replace(/\/+$/, '');

/** One find of the scout: the signal, Claude's adaptation for Dushanbe once reviewed, take or dismiss. */
export function FoundRow({ idea, onTake, onDismiss }: FoundRowProps) {
  const t = useT();
  const links = LINKS.flatMap(({ key, label }) => {
    const href = safeHref(idea[key]);
    // The source is often the repo itself; one link is enough.
    if (!href || (key === 'donor_url' && sameLink(href, idea.source_url))) return [];
    return [{ href, label: t[label] }];
  });

  return (
    <li className="idea idea--found" data-reviewed={Boolean(idea.reviewed_at)}>
      <div className="idea__body">
        <p className="idea__niche">
          <span className="found__score" aria-label={t.fitScore(idea.score ?? 0)}>{idea.score ?? 0}</span>
          {[idea.niche, idea.signal].filter(Boolean).join(' · ')}
        </p>
        <h3 className="idea__title">{idea.title}</h3>
        {idea.pitch && <p className="idea__pitch">{idea.pitch}</p>}
        {idea.adaptation
          ? <p className="idea__edge idea__adapt"><span>{t.labelHere}</span>{idea.adaptation}</p>
          : <p className="found__pending">{t.notAdapted}</p>}
        {idea.fit && <p className="idea__edge"><span>{t.labelWhy}</span>{idea.fit}</p>}
        {links.length > 0 && (
          <p className="found__links">
            {links.map((l) => (
              <a key={l.label} href={l.href} target="_blank" rel="noreferrer noopener">{l.label}</a>
            ))}
          </p>
        )}
      </div>
      <div className="idea__side">
        <button type="button" className="idea-btn" onClick={() => onTake(idea.id)} aria-label={t.takeLabel(idea.title)}>{t.takeIt}</button>
        <button type="button" className="idea-btn idea-btn--plain" onClick={() => onDismiss(idea.id)} aria-label={t.dismissLabel(idea.title)}>{t.dismiss}</button>
      </div>
    </li>
  );
}
