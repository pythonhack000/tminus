import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { rot } from './lines.js';
import { haptic, useSay } from './ui.jsx';
import { hush, settle, show } from './creature.js';
import { BURN, burning } from './burn.js';

const WAKE_MS = 900;
const TELL_MS = 120; // раздел уже открылся, и её строка встаёт в нём, а не в прошлом
const AGAIN_MS = 3 * 6e4; // тычок за тычком ведёт дальше по списку, потом снова с самого горящего
const POKED = [
  'Чё тыкаешь, {бля}?', 'Руки убери. Или погладь нормально, {ты}.', 'Ещё раз ткнёшь, палец откушу нахуй.',
  'Я тебе не кнопка, {ты}.', 'Потыкай лучше в карточки, лентяй ебаный.', 'Щекотно, {бля}. Иди работай.',
  'Соскучился? Приятно, сука. А теперь за дело.', 'Липкая, да? Сам виноват, что лапаешь.',
];
const TWICE = [
  'Два раза ткнул, как два раза кончил: шума много, толку хуй.', 'Дважды. Настойчивый какой, {ты}. Так бы заявки добивал.',
  'Да поняла я, поняла, внимания хочешь, {бля}.', 'Хватит меня мять, я от этого только злее.',
];

const SHAKEN = [
  'Не тряси меня, {бля}, я по частям разваливаюсь.', 'Телефон об стену ёбни ещё, {ты}. Собирай меня теперь.',
  'Меня аж порвало. Доволен, сука?', 'Ещё раз тряхнёшь, склеюсь обратно уже у тебя в горле.',
];

// Лилит без тела: живёт поверх карточек, держится за них и за палец. Без WebGL2 и при выключенной анимации её просто нет.
export function Goo({ rootRef, muted, st, onAim }) {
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
