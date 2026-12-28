import { useLayoutEffect, useRef, useState } from 'react';
import { inkOf } from './ink.js';

const STROKE_AT = 0.56; // чуть ниже середины строки, по строчным буквам
const ROW_H = 20; // строка списка: под неё нарисована кисть, а на крупных словах она толще, но медленнее, чем растут они

/** Слова, которые можно вычеркнуть. Сколько черты уже легло, говорит --cut: от 0 до 1. */
export function Struck({ on, children }) {
  const box = useRef(null), [ink, setInk] = useState([]), [big, setBig] = useState(1);
  useLayoutEffect(() => {
    if (!on) { setInk([]); return undefined; }
    const measure = () => {
      const frame = box.current.getBoundingClientRect(), rows = [...box.current.firstChild.getClientRects()], size = Math.max(1, Math.sqrt((rows[0]?.height ?? ROW_H) / ROW_H));
      setBig(size);
      setInk(inkOf(rows.map(r => ({ x: r.left - frame.left, y: r.top - frame.top + r.height * STROKE_AT, w: r.width })), children, size));
    };
    measure();
    const eye = new ResizeObserver(measure);
    eye.observe(box.current);
    return () => eye.disconnect();
  }, [on, children]);
  return (
    <b ref={box} className={`struck${on ? ' out' : ''}`}>
      <span>{children}</span>
      {ink.length > 0 && <svg aria-hidden="true" style={{ '--big': big }}>{ink.map(i => <path key={`${i.from}${i.hair}`} className={`h${i.hair}`} d={i.d} pathLength="1" style={{ '--from': i.from, '--to': i.to }} />)}</svg>}
    </b>
  );
}
