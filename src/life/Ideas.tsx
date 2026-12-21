import { useState } from 'react';
import { plural } from '../i18n';
import { formatDayTime, type Note } from './model';

const ALL = '';

function projectsByCount(notes: Note[]): { project: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const n of notes) counts.set(n.project, (counts.get(n.project) ?? 0) + 1);
  return [...counts].map(([project, count]) => ({ project, count })).sort((a, b) => b.count - a.count);
}

function source(note: Note): string {
  if (note.kind === 'voice') return `голос ${note.duration_s ?? 0} с`;
  if (note.kind === 'photo') return 'фото';
  return 'текст';
}

export function Ideas({ notes }: { notes: Note[] }) {
  const [project, setProject] = useState(ALL);
  const projects = projectsByCount(notes);
  const shown = project === ALL ? notes : notes.filter((n) => n.project === project);

  return (
    <section className="tab" aria-labelledby="ideas-title">
      <header className="tab__head">
        <h1 id="ideas-title">Идеи</h1>
        {notes.length > 0 && <span className="faded"><span className="mono">{notes.length}</span> {plural(notes.length, 'ru', { one: 'заметка', few: 'заметки', many: 'заметок', other: 'заметки' })}</span>}
      </header>

      {notes.length === 0 ? (
        <p className="empty">Голосовое, фото или текст боту T-minus, и заметка ляжет сюда с проектом.</p>
      ) : (
        <>
          {projects.length > 1 && (
            <nav className="chips" aria-label="Проекты">
              <button type="button" aria-pressed={project === ALL} onClick={() => setProject(ALL)}>
                все <span className="mono">{notes.length}</span>
              </button>
              {projects.map((p) => (
                <button key={p.project} type="button" aria-pressed={project === p.project} onClick={() => setProject(p.project)}>
                  {p.project} <span className="mono">{p.count}</span>
                </button>
              ))}
            </nav>
          )}
          <ul className="sheet notes">
            {shown.map((n) => (
              <li key={n.id} data-raw={!n.transcribed || undefined}>
                <p>{n.body}</p>
                <p className="notes__meta">
                  <span className="mono">{formatDayTime(n.created_at)}</span> · {n.project} · {source(n)}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
