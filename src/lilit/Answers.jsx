import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { num } from './data.js';
import { rot, swear } from './lines.js';
import { I, Num, SOFT, haptic } from './ui.jsx';
import { GROUPS, stepsOf, wallOf } from './answers.js';
import { Struck } from './Struck.jsx';
import { strike } from './toss.js';
import { missTally } from './Track.jsx';

const SEEN = 'lilit-answers-seen';
const HEAVY_MS = 900, GAP_MS = 260;
const WAITING = "'wght' 300,'wdth' 58";

const seenIds = () => JSON.parse(localStorage.getItem(SEEN) ?? '[]');
const pause = ms => new Promise(done => { setTimeout(done, ms); });
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

/** Тонкое слово наливается весом до своего. Тонкому хватает меньше строк, поэтому место под жирное держим сразу. */
function fatten(row, i) {
  const name = row.querySelector('b'), free = () => { row.style.height = ''; };
  row.style.height = `${row.offsetHeight}px`;
  name.animate([{ fontVariationSettings: WAITING, opacity: 0.4 }, { fontVariationSettings: getComputedStyle(name).fontVariationSettings, opacity: 1 }],
    { duration: HEAVY_MS, delay: i * GAP_MS, easing: 'cubic-bezier(.3,0,.1,1)', fill: 'backwards' }).finished.then(free, free);
}

/** Ответ, которого он ещё не видел, приходит при нём: взятое наливается весом, отказ она вычёркивает. Пока стену закрывает лист, ждём. */
function useArrivals(wall, box, covered) {
  const ids = wall.filter(w => ['won', 'lost'].includes(w.state)).map(w => w.id).join();
  useLayoutEffect(() => {
    const seen = seenIds(), fresh = ids.split(',').filter(id => id && !seen.includes(id));
    if (!fresh.length) return undefined;
    const rows = fresh.map(id => box.current.querySelector(`[data-hold="${id}"]`)), struck = rows.map(r => r.querySelector('.struck')).filter(Boolean);
    if (!still()) for (const el of struck) el.style.setProperty('--cut', 0);
    if (covered) return undefined;
    localStorage.setItem(SEEN, JSON.stringify([...seen, ...fresh]));
    if (still()) return undefined;
    rows.filter(r => r.matches('.won')).forEach(fatten);
    let gone = false;
    void (async () => {
      await pause(HEAVY_MS);
      for (const el of struck) {
        if (gone) return;
        await strike(el);
      }
    })();
    return () => {
      gone = true;
      for (const el of struck) el.style.removeProperty('--cut');
    };
  }, [ids, box, covered]);
}

function Wall({ wall, on, covered, onOpen }) {
  const box = useRef(null);
  useArrivals(wall, box, covered);
  return (
    <div ref={box} className="wall" style={{ '--n': wall.length }}>
      {wall.map(w => (
        <span key={w.id} role="button" tabIndex={0} data-hold={w.id} className={`${w.state}${on(w) ? '' : ' dim'}`}
          onClick={() => { haptic('light'); onOpen(w.id); }} onKeyDown={e => { if (e.key === 'Enter') onOpen(w.id); }}>
          {w.state === 'lost' ? <Struck on>{w.name}</Struck> : <b style={{ fontVariationSettings: `'wght' ${w.wght},'wdth' ${w.wdth}` }}>{w.name}</b>}
          {w.mark && <sup>{w.mark}</sup>}{' '}
        </span>
      ))}
    </div>
  );
}

function Bars({ rows }) {
  const most = rows[0][1];
  return rows.map(([w, n]) => (
    <div key={w} className="miss">
      <span>{w}</span>
      <i><motion.b initial={{ scaleX: 0 }} animate={{ scaleX: n / most }} transition={SOFT} /></i>
      <em>{n}</em>
    </div>
  ));
}

/** Всё, что он отправил, и что на это ответили. */
export function Answers({ tracks, all, stats, now, covered, onOpen }) {
  const [group, setGroup] = useState('all');
  const wall = wallOf(tracks, now), has = GROUPS.find(g => g.id === group).has;
  const misses = missTally(tracks);
  // Реплика меняется, только когда меняются цифры.
  const line = useMemo(() => swear(rot(stats.won ? 'stats.won' : 'stats.zero', stats.won ? [
    `${stats.won} из ${stats.submitted}. Не зазнавайся, {ты}, это ещё не тенденция.`,
    `Победы есть: ${stats.won}. Можешь пару минут не считать себя лохом, {бля}.`,
  ] : [
    `${stats.submitted} подач, ноль побед. Статистика как у лотереи, только билеты ты клепаешь ночами, {ты}.`,
    `Подал ${stats.submitted} раз и ни разу не взяли. Смотри ниже, где сливаешься, {бля}.`,
  ])), [stats.won, stats.submitted]);
  if (!wall.length) return <div className="empty" style={{ position: 'relative', minHeight: 220 }}><p>Сюда ты ещё ничего не отправил. Стена голая, как твои отмазки.</p></div>;
  return (
    <>
      <div className="tally" role="group" aria-label="Что показать">
        {GROUPS.map(g => (
          <button key={g.id} data-deed="silent" aria-pressed={group === g.id} onClick={() => { haptic('select'); setGroup(group === g.id ? 'all' : g.id); }}>
            <Num value={wall.filter(g.has).length} /><span>{g.name}</span>
          </button>
        ))}
      </div>
      <Wall wall={wall} on={has} covered={covered} onOpen={onOpen} />
      {all && (
        <>
          <div className="lilit" style={{ marginTop: 22 }}><div className="slab l2"><b>Л</b><span>{line}</span></div></div>
          {stats.prizesUsd > 0 && (
            <div className="row2" style={{ marginTop: 12 }}>
              <span>Призами ${num(stats.prizesUsd)}</span>
              <span>{stats.paidUsd >= stats.prizesUsd ? 'всё дошло' : `дошло $${num(stats.paidUsd)}`}</span>
            </div>
          )}
          <div className="sec">Ачивки</div>
          <div className="ach">
            {stepsOf(stats).map(a => (
              <div key={a.t} className={a.got ? 'got' : ''}>
                <span>{a.got ? <I.tick /> : <I.lock />}</span>
                <div>
                  <b>{a.t}</b>
                  {a.s && <small>{a.s}</small>}
                  {!a.got && <div className="prog"><motion.i initial={{ scaleX: 0 }} animate={{ scaleX: a.part }} transition={SOFT} /></div>}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
      {misses.length > 0 && <><div className="sec">Почему мимо</div><Bars rows={misses} /></>}
      {all && stats.stalls.length > 0 && <><div className="sec">Где бросаешь</div><Bars rows={stats.stalls} /></>}
    </>
  );
}
