import { useState } from 'react';
import { EVENT_STAMP, formatDay, formatMoney, weekPost, type LifeEvent } from './model';

type Props = { events: LifeEvent[]; voiceNotes: number };

export function Feed({ events, voiceNotes }: Props) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(weekPost(events, voiceNotes));
      setCopied('yes');
    } catch {
      setCopied('no');
    }
  };

  return (
    <section className="tab" aria-labelledby="feed-title">
      <header className="tab__head">
        <h1 id="feed-title">Неделя</h1>
        <span className="faded">голосовых <span className="mono">{voiceNotes}</span></span>
      </header>

      {events.length === 0 ? (
        <p className="empty">За семь дней ни одной отметки. Возьми пару карточек, и неделя начнётся.</p>
      ) : (
        <>
          <table className="sheet week">
            <thead>
              <tr><th scope="col">Дата</th><th scope="col">Что</th><th scope="col">Отметка</th></tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id}>
                  <td className="mono faded">{formatDay(e.at)}</td>
                  <td>
                    {e.title}
                    {(e.amount ?? 0) > 0 && e.currency && <small className="mono">{formatMoney(e.amount ?? 0, e.currency)}</small>}
                  </td>
                  <td><span className="mark" data-red={EVENT_STAMP[e.kind].red || undefined}>{EVENT_STAMP[e.kind].stamp}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="copy">
            <button type="button" onClick={copy}>Скопировать для поста</button>
            <span role="status">{copied === 'yes' ? 'Скопировано' : copied === 'no' ? 'Телефон не дал скопировать' : ''}</span>
          </p>
        </>
      )}
    </section>
  );
}
