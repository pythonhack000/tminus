import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { rot } from './lines.js';
import { haptic, useSay } from './ui.jsx';
import { home, hush, listen, settle, show, stir, tease, where } from './creature.js';
import { ANSWERED, BACK, BORED, CLAUDE, HOWTO, NEWS, PRAY, SHAKEN, TOUCHED, TWICE, VISIT } from './chatter.js';
import { BURN, burning } from './burn.js';
import { prayersOf } from './day.js';
import { agreeMac, answerMac, feelMac, leftMac, onMac, roomMac, teaseMac } from './mac';
import { DEEDS, SHARED, deedOf } from './goo/deeds.js';
import { onPull, onSides, pull, reaches } from '../life/wire';

const WAKE_MS = 250; // после заставки: шейдеры собираются рывком, и посреди входа его было видно
const TAP_MS = 320; // столько ждёт второго тычка, прежде чем слушать
const HINT = 'ebatoria.hint', HINT_MS = 7000;
const PRAYER_MS = 10 * 6e4; // про намаз напоминает не чаще
const TELL_MS = 120; // раздел уже открылся, и её строка встаёт в нём, а не в прошлом
const AGAIN_MS = 3 * 6e4; // тычок за тычком ведёт дальше по списку, потом снова с самого горящего
const LULL_MS = [40e3, 85e3], AWAY_MS = 5 * 6e4; // столько он сидит и ничего не трогает, прежде чем она влезет; столько его не было, чтоб она заметила

const TOUCHED_MS = 9e4; // за столько про чужие тычки она говорит один раз
const OFFER_MS = 40e3; // столько тычок в неё значит «да» на то, что она предложила
const LANDS_MS = 1400; // вернулась и ещё падает сверху, говорить рано

const share = what => { if (SHARED.includes(what)) pull({ kind: 'deed', what }); };

// Лилит живёт поверх карточек, держится за них и за палец. Без WebGL2 и при выключенной анимации её просто нет.
export function Goo(props) {
  const still = useReducedMotion();
  if (!still) return <Body {...props} />;
  return onMac() ? <Desk rootRef={props.rootRef} /> : null;
}

const tellDesk = what => { const acts = DEEDS[what]?.acts; if (acts) teaseMac(acts); };

// На маке её зовут с телефона через стол: там знают, где она сейчас.
function useDesk() {
  useEffect(() => {
    if (!onMac()) return undefined;
    const deaf = onPull(felt => { if (felt.kind === 'deed') stir(felt.what); else if (felt.kind === 'poke' || felt.kind === 'jump') feelMac(felt); });
    const blind = onSides(() => feelMac({ phone: reaches('phone') }));
    return () => { deaf(); blind(); };
  }, []);
}

// Анимации выключены: в окно она не лезет, но на столе знает, что тут нажато.
function Desk({ rootRef }) {
  useDesk();
  useEffect(() => {
    const press = e => { const what = deedOf(e.target)?.what; if (what) { tellDesk(what); share(what); } };
    const root = rootRef.current;
    settle({ tease: tellDesk, onDeed: share, mute() {}, say() {}, show: () => false, where: () => null, carry: () => false, cross: () => false, tug: () => false, swallow() {} });
    root.addEventListener('click', press);
    return () => { root.removeEventListener('click', press); settle(null); };
  }, [rootRef]);
  return null;
}

function Body({ rootRef, muted, st, onAim }) {
  useDesk();
  const say = useSay();
  const [awake, setAwake] = useState(false);
  const glass = useRef(null), palm = useRef(null), being = useRef(null), poke = useRef(null), shake = useRef(null), thrown = useRef(null);
  const led = useRef({ at: 0, ids: [] }), offered = useRef(0), tapped = useRef(0);
  const sayNow = useRef(say), marks = useRef(st.marks);
  marks.current = st.marks;
  useEffect(() => { sayNow.current = say; }, [say]);

  // Тычок: говори, она слушает. Второй подряд: показывает, где горит.
  poke.current = twice => {
    haptic(twice ? 'heavy' : 'light');
    clearTimeout(tapped.current);
    if (twice) { if (!listen('drop')) advise(); return; }
    pull({ kind: 'poke' });
    if (offered.current > Date.now()) { offered.current = 0; agreeMac(); return; }
    tapped.current = setTimeout(() => listen('free'), TAP_MS);
  };
  const advise = () => {
    const next = !rootRef.current.querySelector('.sheet,.detail') && nextToShow();
    if (!next) { say(rot('goo.twice', TWICE), 2); return; }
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

  // Швырнул за край: из окна она вылетает на стол, а с телефона летит на мак, если он на связи, и возвращается с новостями оттуда.
  thrown.current = () => {
    if (onMac()) {
      const { place, v } = being.current.flung();
      leftMac(place, v);
      return true;
    }
    if (!reaches('mac')) return false;
    haptic('heavy');
    pull({ kind: 'jump' });
    return true;
  };
  // Что случилось с ней на маке.
  const touched = useRef(0);
  // Ответ пришёл, а карточку он уже закрыл.
  useEffect(() => onPull(felt => {
    if (felt.kind !== 'answer' || felt.who !== 'lilit' || !felt.over || document.querySelector('.sheet')) return;
    haptic('success');
    sayNow.current(rot('goo.answer', ANSWERED), 2);
  }), []);
  useEffect(() => onMac() ? undefined : onPull(felt => {
    if (felt.kind === 'deed') stir(felt.what);
    if (felt.kind === 'jump') { haptic('heavy'); stir('visit'); setTimeout(() => sayNow.current(rot('goo.visit', VISIT), 2), LANDS_MS); }
    if (felt.kind === 'poke') {
      haptic('light');
      stir('touch');
      if (Date.now() - touched.current > TOUCHED_MS) sayNow.current(rot('goo.touched', TOUCHED), 1);
      touched.current = Date.now();
    }
    if (felt.kind !== 'claude') return;
    if (felt.back) { home(); setTimeout(() => sayNow.current(rot(`goo.news.${felt.state}`, NEWS[felt.state]), 2), LANDS_MS); return; }
    if (CLAUDE[felt.state]) { haptic('success'); stir('back'); sayNow.current(rot(`goo.claude.${felt.state}`, CLAUDE[felt.state]), 2); }
  }), []);

  // Сама лезет с разговором: от скуки, пока он залип, и когда он пропадал. За открытой шторкой молчит, там он занят.
  useEffect(() => {
    const root = rootRef.current, elsewhere = () => onMac() && !where();
    let lull = 0, left = 0, prayed = 0;
    const wait = () => {
      clearTimeout(lull);
      lull = setTimeout(() => {
        const tab = root.querySelector('[data-tab].on')?.dataset.tab;
        const free = !document.hidden && !elsewhere() && !root.querySelector('.sheet,.detail,.rec');
        const { current } = prayersOf(marks.current);
        if (free && current && !current.done && Date.now() - prayed > PRAYER_MS) {
          prayed = Date.now();
          tease('bored');
          sayNow.current(rot('goo.pray', PRAY, current), 1);
        } else if (free && BORED[tab]) {
          tease('bored');
          sayNow.current(rot(`goo.bored.${tab}`, BORED[tab]), 1);
        }
        wait();
      }, LULL_MS[0] + Math.random() * (LULL_MS[1] - LULL_MS[0]));
    };
    const seen = () => {
      if (document.hidden) { left = Date.now(); return; }
      if (!elsewhere() && left && Date.now() - left > AWAY_MS) { tease('back'); sayNow.current(rot('goo.back', BACK), 1); }
      wait();
    };
    const off = new AbortController();
    for (const type of ['pointerdown', 'input', 'scroll']) root.addEventListener(type, wait, { signal: off.signal, passive: true, capture: true });
    document.addEventListener('visibilitychange', seen, { signal: off.signal });
    wait();
    return () => { clearTimeout(lull); off.abort(); };
  }, [rootRef]);

  useEffect(() => {
    let gone = false, id = 0;
    const wake = async () => {
      try {
        const { Pocket } = await import('./goo/engine.js');
        if (gone) return;
        being.current = new Pocket({
          glass: glass.current, palm: palm.current, root: rootRef.current,
          onPoke: twice => poke.current(twice), onHold: () => { haptic('heavy'); listen('held'); }, onShake: () => shake.current(), onDeed: share, onThrown: () => thrown.current(),
          onAway: onMac() ? tellDesk : undefined,
        });
        settle(being.current);
        setAwake(true);
        if (!localStorage.getItem(HINT)) {
          localStorage.setItem(HINT, '1');
          setTimeout(() => sayNow.current(HOWTO, 2), HINT_MS);
        }
      } catch (e) {
        console.warn('goo stays home', e instanceof Error ? e.message : e);
      }
    };
    void Promise.resolve(window.ebatoriaSplash?.over).then(() => { if (!gone) id = setTimeout(wake, WAKE_MS); });
    return () => { gone = true; clearTimeout(id); being.current?.leave(); being.current = null; settle(null); setAwake(false); };
  }, [rootRef]);

  useEffect(() => {
    if (!awake) return undefined;
    if (!onMac()) { hush(muted); return undefined; }
    const out = now => being.current.exit(at => leftMac(at), now);
    answerMac({
      enter: at => { if (muted) return false; being.current.enter(at); return true; },
      leave: out,
      inside: ({ say: text, offer, acts, about }) => {
        if (text) sayNow.current(text, 2);
        if (offer) offered.current = Date.now() + OFFER_MS;
        if (acts) being.current.perform(acts, about);
      },
    });
    roomMac(!muted);
    if (muted) out(false);
    return () => roomMac(false);
  }, [awake, muted]);

  return (
    <>
      <canvas ref={glass} className="goo" aria-hidden="true" />
      <div ref={palm} className="goopalm" aria-hidden="true" hidden />
    </>
  );
}
