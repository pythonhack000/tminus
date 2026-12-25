import { useLayoutEffect, useRef, useState } from 'react';
import { inkOf } from './ink.js';

const STROKE_AT = 0.56; // чуть ниже середины строки, по строчным буквам

/** Слова, которые можно вычеркнуть. Сколько черты уже легло, говорит --cut: от 0 до 1. */
export function Struck({ on, children }) {
  const box = useRef(null), [ink, setInk] = useState([]);
  useLayoutEffect(() => {
    if (!on) { setInk([]); return undefined; }
    const measure = () => {
      const frame = box.current.getBoundingClientRect();
      setInk(inkOf([...box.current.firstChild.getClientRects()].map(r => ({ x: r.left - frame.left, y: r.top - frame.top + r.height * STROKE_AT, w: r.width })), children));
    };
    measure();
    const eye = new ResizeObserver(measure);
    eye.observe(box.current);
    return () => eye.disconnect();
  }, [on, children]);
  return (
    <b ref={box} className="struck">
      <span>{children}</span>
      {ink.length > 0 && <svg aria-hidden="true">{ink.map(i => <path key={`${i.from}${i.hair}`} className={`h${i.hair}`} d={i.d} pathLength="1" style={{ '--from': i.from, '--to': i.to }} />)}</svg>}
    </b>
  );
}
