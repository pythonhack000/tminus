import { useEffect, useRef, useState } from 'react';
import { I, haptic, useSay } from './ui.jsx';
import { hear } from './creature.js';
import { soundOf } from './files.js';

const BARS = 34, FLAT = Array(BARS).fill(0.08);
// Айфон даёт играть только тому, что начало играть под пальцем: сначала тишина, потом в тот же плеер приходит запись.
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';
const SHAKES = 0.5; // насколько слабее живого голоса её трясёт от записи
const mmss = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

const speaker = typeof Audio === 'undefined' ? null : new Audio();
let hushOther = () => {};
const kept = new Map(); // id записи: { url, loud }, чтобы второй раз не качать

/** Настоящая громкость по кускам. Не разобрал формат: полоска остаётся ровной, звук от этого не страдает. */
async function loudness(blob) {
  try {
    const sound = (await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await blob.arrayBuffer())).getChannelData(0);
    const step = Math.max(1, Math.floor(sound.length / BARS));
    const peaks = FLAT.map((_, i) => sound.subarray(i * step, (i + 1) * step).reduce((a, v) => Math.max(a, Math.abs(v)), 0));
    const top = Math.max(...peaks) || 1;
    return peaks.map(v => Math.max(0.08, v / top));
  } catch (e) {
    console.warn('waveform', e instanceof Error ? e.message : e);
    return FLAT;
  }
}

async function open(id) {
  if (!kept.has(id)) {
    const blob = await soundOf(id);
    kept.set(id, { url: URL.createObjectURL(blob), loud: await loudness(blob) });
  }
  return kept.get(id);
}

export function Player({ id, dur }) {
  const say = useSay();
  const [state, setState] = useState('still'); // still, coming, playing
  const [part, setPart] = useState(0);
  const [loud, setLoud] = useState(() => kept.get(id)?.loud ?? FLAT);
  const mine = useRef(false), row = useRef(null);

  const hush = useRef(() => {});
  hush.current = () => { mine.current = false; speaker.pause(); setState('still'); };
  useEffect(() => () => { if (mine.current) hush.current(); }, []);

  useEffect(() => {
    if (state !== 'playing') return undefined;
    let frame = 0;
    const tick = () => {
      if (!mine.current) return;
      const at = Math.min(speaker.currentTime / dur, 1);
      setPart(at);
      const r = row.current.getBoundingClientRect();
      hear(loud[Math.min(BARS - 1, Math.floor(at * BARS))] * SHAKES, [r.left + r.width / 2, r.top]);
      if (speaker.ended) { hush.current(); setPart(0); return; }
      frame = setTimeout(tick, 90);
    };
    tick();
    return () => clearTimeout(frame);
  }, [state, dur, loud]);

  const play = async from => {
    haptic('select');
    if (!mine.current) hushOther();
    hushOther = () => hush.current();
    mine.current = true;
    setState('coming');
    if (!kept.has(id)) { speaker.src = SILENCE; speaker.play().catch(() => {}); }
    try {
      const sound = await open(id);
      if (!mine.current) return;
      setLoud(sound.loud);
      if (speaker.src !== sound.url) speaker.src = sound.url;
      speaker.currentTime = from * dur;
      await speaker.play();
      setState('playing');
    } catch (e) {
      console.error('voice note not played', e instanceof Error ? e.message : e);
      if (mine.current) hush.current();
      say('Запись не открылась, {бля}. Проверь интернет и ткни ещё раз.', 2);
    }
  };
  const seek = e => {
    const r = e.currentTarget.getBoundingClientRect(), to = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 0.98);
    setPart(to);
    void play(to);
  };
  return (
    <div ref={row} className={`player ${state}`}>
      <button className="pbtn" data-deed="silent" onClick={() => { if (state === 'still') void play(part); else hush.current(); }} aria-label={state === 'still' ? 'Слушать' : 'Пауза'}>{state === 'still' ? <I.play /> : <I.pause />}</button>
      <div className="wave" aria-hidden="true" onClick={seek}>{loud.map((h, i) => <i key={i} className={i / BARS < part ? 'on' : ''} style={{ transform: `scaleY(${h})` }} />)}</div>
      <span className="when">{mmss(state === 'playing' ? part * dur : dur)}</span>
    </div>
  );
}
