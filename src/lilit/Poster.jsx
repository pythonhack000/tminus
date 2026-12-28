import { useState } from 'react';
import { motion, useMotionValue, useTransform } from 'motion/react';
import { bigLeft, hoursLeft } from './data.js';

const loaded = new Set(); // эта обложка уже приехала: новая карта с ней не моргает
const HOT_H = 72, SWING = 240, DRIFT = 18;
const preview = url => url.replace('/original.', '/large.'); // у Девпоста рядом лежит лёгкая копия, она держит место, пока едет большая

// Слово во весь плакат: шире поля не вылезает самое длинное слово, выше поля все строки вместе.
const WIDE = 176, AREA = 88, BIGGEST = 25;
const sizeOf = (text, area) => Math.min(BIGGEST, WIDE / Math.max(...text.split(/\s+/).map(w => w.length)), area / Math.sqrt(text.length));

/** Плакат карточки: обложка самого хакатона, а когда её нет, его имя. Тянешь к «нахуй», и краски уходят. area: сколько места имени. */
export function Poster({ item, now, x, art, area = AREA, onLost }) {
  const [sharp, setSharp] = useState(() => loaded.has(item.cover));
  const still = useMotionValue(0), pull = x ?? still;
  const drift = useTransform(pull, [-SWING, SWING], [DRIFT, -DRIFT]);
  const filter = useTransform(pull, [-110, -20], ['grayscale(1) brightness(.55)', 'grayscale(0) brightness(1)']);
  const h = item.dl ? hoursLeft(item.dl, now) : null;
  return (
    <div className={`poster${art ? '' : ' word'}`}>
      {art ? (
        <motion.div className="art" style={{ x: drift, filter }}>
          {!sharp && preview(item.cover) !== item.cover && <img src={preview(item.cover)} alt="" referrerPolicy="no-referrer" draggable="false" />}
          <img src={item.cover} alt="" referrerPolicy="no-referrer" draggable="false" style={{ opacity: sharp ? 1 : 0 }} decoding="sync" onLoad={() => { loaded.add(item.cover); setSharp(true); }} onError={onLost} />
        </motion.div>
      ) : (
        <><span className="kind">{[item.kind, item.o].filter(Boolean).join(', ')}</span><b style={{ fontSize: `${sizeOf(item.t, area)}cqw` }}>{item.t}</b></>
      )}
      {h !== null && <span className={`until${h < HOT_H ? ' hot' : ''}`}>{h <= 0 ? 'Закрыто' : bigLeft(h)}</span>}
    </div>
  );
}

/** Обложка в строке подачи. */
export function Thumb({ src }) {
  const [lost, setLost] = useState(false);
  return src && !lost ? <img className="thumb" src={preview(src)} alt="" referrerPolicy="no-referrer" onError={() => setLost(true)} /> : null;
}
