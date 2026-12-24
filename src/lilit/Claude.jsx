import { AnimatePresence } from 'motion/react';
import { fmtTime } from './data.js';
import { I } from './ui.jsx';
import { byDay, didOf } from './claude.js';
import { Finds } from './Finds.jsx';
import { Gone } from './Gone.jsx';
import { useGo } from './Links.jsx';
import { StudyRow } from './Study.jsx';
import { useNow } from '../life/useNow';

/** Всё от Клода: разборы, что он предлагает и что уже сделал. */
export function Claude({ st, set, act, match, gone, onBack, onPick, onOpen, onAgain }) {
  const go = useGo();
  const now = useNow().getTime();
  const days = byDay(didOf(st, now).filter(d => match(`${d.what} ${d.of}`)), now);
  return (
    <>
      <button className="give" data-deed="silent" onClick={onPick}>
        <span className="grow"><b>Отдай ему свои идеи</b><span>Изучит, разнесёт и склеит из них одну</span></span><I.plus />
      </button>
      <AnimatePresence initial={false}>{gone && <Gone key="gone" name={gone} onBack={onBack} />}</AnimatePresence>
      <AnimatePresence initial={false}>
        {st.studies.map(s => <StudyRow key={s.id} study={s} st={st} onOpen={onOpen} onAgain={onAgain} />)}
      </AnimatePresence>
      <h2 className="part">Предлагает</h2>
      <Finds st={st} set={set} act={act} match={match} />
      <h2 className="part">Сделал</h2>
      {days.map(({ key, name, list }) => (
        <section key={key}>
          <div className="sec row2"><span>{name}</span><span>{list.length}</span></div>
          {list.map(d => (
            <button key={d.id} className="line row did" onClick={() => go(d.to, { tab: 'ideas', seg: 'claude' })}>
              <span className="grow"><b>{d.what}</b><span className="sub">{d.of}</span></span><span className="mute">{fmtTime(d.at)}</span>
            </button>
          ))}
        </section>
      ))}
      {!days.length && <p className="mute">За две недели ничего. Дай ему работу, он не обидится, блядь.</p>}
    </>
  );
}
