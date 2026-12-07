import { SOURCE_KINDS, type IdeaSource, type SourceKind } from '../lib/ideaModel';

const KIND_LABEL: Record<SourceKind, { title: string; line: string }> = {
  design: { title: 'Design references', line: 'The screens get copied from here.' },
  generator: { title: 'AI generators', line: 'A prompt and a screenshot become the app.' },
  components: { title: 'Component libraries', line: 'Why every clone has the same cards and calendar.' },
  template: { title: 'Templates', line: 'Bought once, rebranded, sold again.' },
  engine: { title: 'Open-source booking engines', line: 'The slot logic nobody writes from scratch.' },
  platform: { title: 'Where to ship', line: 'For the CIS, users are already here.' },
};

/** Where cloned "vibecoded" booking apps really come from. Read-only. */
export function SourceAtlas({ sources }: { sources: IdeaSource[] }) {
  const groups = SOURCE_KINDS.map((kind) => ({ kind, items: sources.filter((s) => s.kind === kind) })).filter((g) => g.items.length);
  return (
    <div className="atlas">
      {groups.map(({ kind, items }, i) => (
        <section key={kind} className="atlas__group" aria-labelledby={`atlas-${kind}`}>
          <div className="atlas__label">
            <span className="atlas__num">{String(i + 1).padStart(2, '0')}</span>
            <h3 id={`atlas-${kind}`}>{KIND_LABEL[kind].title}</h3>
            <p>{KIND_LABEL[kind].line}</p>
          </div>
          <ul className="atlas__list">
            {items.map((s) => (
              <li key={s.id}>
                <a href={s.url} target="_blank" rel="noreferrer noopener">{s.name}<span aria-hidden="true"> ↗</span></a>
                <p>{s.note}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
