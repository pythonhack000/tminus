import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { rot } from './lines.js';
import { haptic, useSay } from './ui.jsx';
import { hush, settle } from './creature.js';

const WAKE_MS = 900;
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

// Что Клод делает прямо сейчас: ткнул в жижу, она докладывает.
const busyWith = tracks => {
  const [last] = tracks.filter(t => t.now && t.nowAt).sort((a, b) => b.nowAt - a.nowAt);
  return last && `${last.t}: ${last.now}`;
};

// Лилит без тела: живёт поверх карточек, держится за них и за палец. Без WebGL2 и при выключенной анимации её просто нет.
export function Goo({ rootRef, muted, tracks }) {
  const reduced = useReducedMotion();
  const say = useSay();
  const glass = useRef(null), palm = useRef(null), being = useRef(null), poke = useRef(null), shake = useRef(null);
  const told = useRef(false);

  poke.current = twice => {
    haptic(twice ? 'heavy' : 'light');
    const news = busyWith(tracks);
    // Через раз доклад, через раз хамство: одно и то же дважды подряд она не говорит.
    told.current = !twice && !!news && !told.current;
    say(told.current ? news : rot(twice ? 'goo.twice' : 'goo.poke', twice ? TWICE : POKED), 2);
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
