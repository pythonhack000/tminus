import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { isFilled, isReady, nextSlot, press } from './phrase.js';
import { SOFT, SPRING, haptic } from './ui.jsx';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'];
const NAMES = { '⌫': 'Стереть', ',': 'Запятая' };
const TYPED = { Backspace: '⌫', '.': ',', ',': ',' };

function Pad({ value, onChange }) {
  const latest = useRef(null);
  latest.current = key => { haptic('select'); onChange(press(value, key)); };
  useEffect(() => {
    const key = e => {
      if (e.target.closest?.('input,textarea') || e.metaKey || e.ctrlKey) return;
      const k = TYPED[e.key] ?? (/^\d$/.test(e.key) ? e.key : null);
      if (k) latest.current(k);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <div className="keypad">
      {KEYS.map(k => <button key={k} className="key" data-deed="silent" onClick={() => latest.current(k)} aria-label={NAMES[k] ?? k}>{k}</button>)}
    </div>
  );
}

function Picks({ options, value, onPick }) {
  return <div className="opt">{options.map(([v, l]) => <button key={v} data-deed="silent" className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => { haptic('select'); onPick(v); }}>{l}</button>)}</div>;
}

/** Слово фразы. Набирают число, и цифры вырастают по одной; пустое слово это сам вопрос. */
function Word({ slot, values, active, onTap }) {
  const full = isFilled(slot, values);
  const text = full ? slot.say?.(values[slot.id], values) ?? values[slot.id] : slot.empty;
  return (
    <button className={`slot${active ? ' on' : ''}${full ? '' : ' none'}`} data-deed="silent" aria-pressed={active} aria-label={`${slot.empty}${full ? `: ${text}` : ''}`} onClick={onTap}>
      {slot.kind === 'num' && full
        ? [...text].map((c, i) => <motion.span key={`${i}${c}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={SPRING}>{c}</motion.span>)
        : text}
      {active && <motion.i layoutId="slotline" transition={SPRING} />}
    </button>
  );
}

const EDITORS = {
  num: ({ slot, values, put }) => (
    <>
      {(slot.units || slot.hint) && <div className="padtop">{slot.units && <Picks options={slot.units} value={values[slot.unit]} onPick={v => put({ [slot.unit]: v })} />}<span className="mute">{slot.hint?.(values)}</span></div>}
      <Pad value={values[slot.id] ?? ''} onChange={v => put({ [slot.id]: v })} />
    </>
  ),
  word: ({ slot, values, put, next }) => (
    <>
      {slot.hints?.length > 0 && <Picks options={slot.hints.map(h => [h, h])} value={values[slot.id]} onPick={v => put({ [slot.id]: v })} />}
      <input className="field" autoFocus enterKeyHint="done" aria-label={slot.empty} value={values[slot.id] ?? ''} placeholder={slot.ph} onChange={e => put({ [slot.id]: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') next(); }} />
    </>
  ),
  pick: ({ slot, values, put, next }) => <Picks options={slot.options} value={values[slot.id]} onPick={v => { put({ [slot.id]: v }); next({ ...values, [slot.id]: v }); }} />,
  date: ({ slot, values, put }) => (
    <>
      <Picks options={slot.options} value={values[slot.id]} onPick={v => put({ [slot.id]: v })} />
      <input className="field" type="date" aria-label={slot.empty} value={values[slot.id] ?? ''} onChange={e => put({ [slot.id]: e.target.value })} />
    </>
  ),
  days: ({ slot, values, put }) => {
    const days = values[slot.id];
    const flip = d => { haptic('select'); put({ [slot.id]: days.includes(d) ? days.filter(x => x !== d) : [...days, d].sort() }); };
    return (
      <>
        <Picks options={slot.options} value={days.join()} onPick={v => put({ [slot.id]: v ? v.split(',').map(Number) : [] })} />
        <div className="weekdays" role="group" aria-label="Дни недели">
          {slot.names.map((d, i) => <button key={d} data-deed="silent" aria-pressed={days.includes(i)} className={days.includes(i) ? 'on' : ''} onClick={() => flip(i)}>{d}</button>)}
        </div>
      </>
    );
  },
  time: ({ slot, values, put }) => (
    <>
      <Picks options={slot.options} value={values[slot.id] ?? ''} onPick={v => put({ [slot.id]: v })} />
      <input className="field" type="time" aria-label="Время" value={values[slot.id] ?? ''} onChange={e => put({ [slot.id]: e.target.value })} />
    </>
  ),
};

/**
 * Форма одной фразой. В `parts` строки стоят как есть, а объекты это слова, которые он вписывает:
 * { id, kind: num | word | pick | date | days | time, empty, say, optional }.
 * `deed` это её игра при сохранении: имя или функция от вписанного, которая даёт { name, about }.
 */
export function Phrase({ parts, start = {}, save, deed, onSave }) {
  const slots = parts.filter(p => typeof p === 'object');
  const [values, setValues] = useState(start);
  const [active, setActive] = useState(() => (slots.find(s => !isFilled(s, start)) ?? slots[0]).id);
  const [seen, setSeen] = useState([]);
  const [fixing] = useState(() => isReady(slots, start)); // правят готовое: сохранить можно с любого слова, и фраза сама никуда не прыгает
  const saveRef = useRef(null);
  const slot = slots.find(s => s.id === active), Editor = EDITORS[slot.kind];
  const put = patch => setValues(v => ({ ...v, ...patch }));
  const visited = [...seen, active];
  const go = id => { setSeen(visited); setActive(id); };
  const next = nextSlot(slots, values, visited, active);
  const forward = (now = values) => { const to = nextSlot(slots, now, visited, active); if (to && !fixing) go(to.id); };
  const ready = isReady(slots, values), asks = next && !(fixing && ready) && !(ready && next.optional && seen.includes(next.id));
  const act = typeof deed === 'function' ? deed(values) : { name: deed };
  return (
    <div className="phrasebox">
      <p className="phrase">
        {parts.map((p, i) => (typeof p === 'string' ? <span key={i}>{p}</span> : <Word key={p.id} slot={p} values={values} active={p.id === active} onTap={() => { haptic('select'); go(p.id); }} />))}
      </p>
      <div className="phraseedit">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={active} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SOFT}>
            <Editor slot={slot} values={values} put={put} next={forward} />
          </motion.div>
        </AnimatePresence>
        {asks
          ? <button className="btn solid" data-deed="silent" disabled={!slot.optional && !isFilled(slot, values)} onClick={() => { haptic('select'); forward(); }}>Дальше</button>
          : <button ref={saveRef} className="btn solid" data-deed={act.name} data-about={act.about} disabled={!ready} onClick={() => onSave(values, saveRef.current)}>{save}</button>}
      </div>
    </div>
  );
}
