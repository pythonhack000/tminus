import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { rot } from './lines.js';
import { haptic, useSay } from './ui.jsx';
import { hush, settle, show, tease } from './creature.js';
import { BACK, BORED, POKED, SHAKEN, TWICE } from './chatter.js';
import { BURN, burning } from './burn.js';
import { onMac, teaseMac } from './mac';
import { DEEDS, deedOf } from './goo/deeds.js';

const WAKE_MS = 900;
const TELL_MS = 120; // раздел уже открылся, и её строка встаёт в нём, а не в прошлом
const AGAIN_MS = 3 * 6e4; // тычок за тычком ведёт дальше по списку, потом снова с самого горящего
const LULL_MS = [40e3, 85e3], AWAY_MS = 5 * 6e4; // столько он сидит и ничего не трогает, прежде чем она влезет; столько его не было, чтоб она заметила

// Лилит без тела: живёт поверх карточек, держится за них и за палец. Без WebGL2 и при выключенной анимации её просто нет.
export function Goo(props) {
  return onMac() ? <Desk rootRef={props.rootRef} /> : <Body {...props} />;
}

// На маке тело уже ползает по столу, отсюда ему только рассказывают, что нажато.
function Desk({ rootRef }) {
  useEffect(() => {
    const tell = what => { const acts = DEEDS[what]?.acts; if (acts) teaseMac(acts); };
    const root = rootRef.current, press = e => tell(deedOf(e.target)?.what);
    settle({ tease: tell, mute() {}, say() {}, show: () => false, where: () => null, carry: () => false, cross: () => false, tug: () => false, swallow() {} });
    root.addEventListener('click', press);
    return () => { root.removeEventListener('click', press); settle(null); };
  }, [rootRef]);
  return null;
}

function Body({ rootRef, muted, st, onAim }) {
  const reduced = useReducedMotion();
  const say = useSay();
  const glass = useRef(null), palm = useRef(null), being = useRef(null), poke = useRef(null), shake = useRef(null);
  const led = useRef({ at: 0, ids: [] });
  const sayNow = useRef(say);
  useEffect(() => { sayNow.current = say; }, [say]);

  poke.current = twice => {
    haptic(twice ? 'heavy' : 'light');
    const next = !twice && !rootRef.current.querySelector('.sheet,.detail') && nextToShow();
    if (!next) { say(rot(twice ? 'goo.twice' : 'goo.poke', twice ? TWICE : POKED), 2); return; }
    const button = rootRef.current.querySelector(`[data-tab=${next.tab}]`);
    const open = () => {
      haptic('medium');
      onAim(next);
      setTimeout(() => sayNow.current(rot(`burn.${next.kind}`, BURN[next.kind], next), 2), TELL_MS);
    };
    const find = () => rootRef.current?.querySelector(`[data-hold="${CSS.escape(next.id)}"]`);
    if (!show({ find, tab: button.matches('.on') ? null : button, open })) open();
  };

  // Горящее по кругу: показанное недавно пропускает, а когда прошла всё, один раз хамит и начинает сначала.
  const nextToShow = () => {
    const now = Date.now(), ids = now - led.current.at < AGAIN_MS ? led.current.ids : [];
    const next = burning(st, now).find(h => !ids.includes(h.kind + h.id));
    led.current = { at: now, ids: next ? [...ids, next.kind + next.id] : [] };
    return next;
  };

  shake.current = () => { haptic('error'); say(rot('goo.shaken', SHAKEN), 3); };

  // Сама лезет с разговором: от скуки, пока он залип, и когда он пропадал. За открытой шторкой молчит, там он занят.
  useEffect(() => {
    if (reduced) return undefined;
    const root = rootRef.current;
    let lull = 0, left = 0;
    const wait = () => {
      clearTimeout(lull);
      lull = setTimeout(() => {
        const tab = root.querySelector('[data-tab].on')?.dataset.tab;
        if (!document.hidden && BORED[tab] && !root.querySelector('.sheet,.detail')) {
          tease('bored');
          sayNow.current(rot(`goo.bored.${tab}`, BORED[tab]), 1);
        }
        wait();
      }, LULL_MS[0] + Math.random() * (LULL_MS[1] - LULL_MS[0]));
    };
    const seen = () => {
      if (document.hidden) { left = Date.now(); return; }
      if (left && Date.now() - left > AWAY_MS) { tease('back'); sayNow.current(rot('goo.back', BACK), 1); }
      wait();
    };
    const off = new AbortController();
    for (const type of ['pointerdown', 'input', 'scroll']) root.addEventListener(type, wait, { signal: off.signal, passive: true, capture: true });
    document.addEventListener('visibilitychange', seen, { signal: off.signal });
    wait();
    return () => { clearTimeout(lull); off.abort(); };
  }, [reduced, rootRef]);

  useEffect(() => {
    if (reduced) return undefined;
    let gone = false;
    const id = setTimeout(async () => {
      try {
        const { Pocket } = await import('./goo/engine.js');
        if (gone) return;
        being.current = new Pocket({
          glass: glass.current, palm: palm.current, root: rootRef.current,
          onPoke: twice => poke.current(twice), onShake: () => shake.current(),
        });
        settle(being.current);
        hush(muted);
      } catch (e) {
        console.warn('goo stays home', e instanceof Error ? e.message : e);
      }
    }, WAKE_MS);
    return () => { gone = true; clearTimeout(id); being.current?.leave(); being.current = null; settle(null); };
  }, [reduced, rootRef]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => hush(muted), [muted]);

  if (reduced) return null;
  return (
    <>
      <canvas ref={glass} className="goo" aria-hidden="true" />
      <div ref={palm} className="goopalm" aria-hidden="true" hidden />
    </>
  );
}
