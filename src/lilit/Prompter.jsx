import { useEffect, useRef, useState } from 'react';
import { I, haptic } from './ui.jsx';
import { NOTE_S, aloud, linesOf, wordAt, wordsOf } from './content.js';

/** Суфлёр: текст идёт в темпе речи, сказанное гаснет. Ставь рядом с камерой и читай. */
export function Prompter({ text }) {
  const [said, setSaid] = useState(0), [on, setOn] = useState(false);
  const words = wordsOf(text), here = useRef(null), box = useRef(null), from = useRef(0);
  const lines = linesOf(text), length = aloud(text), over = said >= words.length;
  useEffect(() => {
    if (!on) return undefined;
    const start = performance.now() - from.current * 1000;
    let frame = 0;
    const step = now => {
      from.current = (now - start) / 1000;
      const at = wordAt(from.current);
      setSaid(at);
      if (at < words.length) frame = requestAnimationFrame(step);
      else { setOn(false); haptic('success'); }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [on, words.length]);
  useEffect(() => {
    const word = here.current;
    if (on && word) box.current.scrollTo({ top: word.offsetTop - box.current.clientHeight / 3, behavior: 'smooth' });
  }, [said, on]);
  const toggle = () => {
    haptic('select');
    if (over) { from.current = 0; setSaid(0); }
    setOn(v => !v);
  };
  if (!words.length) return <p className="mute" style={{ padding: '24px 0' }}>Читать нечего. Напиши сначала хоть строчку.</p>;
  return (
    <>
      <div ref={box} className="prompter">
        {lines.map(({ from: first, words: own }) => (
          <p key={first}>{own.map((w, k) => <span key={k} ref={first + k === said ? here : undefined} className={first + k < said ? 'said' : undefined}>{w} </span>)}</p>
        ))}
      </div>
      <div className="btnrow prompterbar">
        <span className="mute grow">вслух примерно {length} с{length > NOTE_S ? ', в кружок не влезет' : ''}</span>
        <button className="btn solid" data-deed="silent" onClick={toggle}>{on ? <I.pause /> : <I.play />} {on ? 'Стой' : over ? 'Сначала' : 'Поехали'}</button>
      </div>
    </>
  );
}
