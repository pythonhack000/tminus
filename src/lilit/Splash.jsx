import { useEffect } from 'react';
import { LAST } from '../life/kept';

// Саму загрузку рисует life.html, пока скрипт едет. Отсюда ей говорят, сколько приехало и когда отпустить.
const splash = () => window.ebatoriaSplash;
const SCRIPT = 0.35; // скрипт приехал, дальше данные

export function Splash({ loaded = 0, children }) {
  useEffect(() => {
    if (children) splash()?.leave();
    else splash()?.load(SCRIPT + (1 - SCRIPT) * loaded);
  }, [loaded, children]);
  if (!children) return null;
  return (
    <main className="gate">
      <img src={`${import.meta.env.BASE_URL}ebatoria.png`} alt="" width="148" height="148" />
      <b>Ебатория</b>
      <div className="gatebody">{children}</div>
    </main>
  );
}

/** Как заголовок лёг на экран: строки, место и начертание. Так его и рисует заставка. */
export function poseOf(el) {
  const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode(), range = document.createRange(), lines = [];
  let top = null;
  for (const word of text.data.matchAll(/\S+/g)) {
    range.setStart(text, word.index);
    range.setEnd(text, word.index + word[0].length);
    const y = range.getBoundingClientRect().top;
    if (top === null || Math.abs(y - top) > 4) { lines.push(word[0]); top = y; } else lines[lines.length - 1] += ` ${word[0]}`;
  }
  const { left, top: y } = el.getBoundingClientRect(), css = getComputedStyle(el);
  const axis = name => Number(css.fontVariationSettings.match(new RegExp(`"${name}" ([\\d.]+)`))?.[1]);
  return {
    lines, wdth: axis('wdth') || 58, wght: axis('wght') || 900,
    style: { left: `${left}px`, top: `${y}px`, fontSize: css.fontSize, lineHeight: css.lineHeight, letterSpacing: css.letterSpacing },
  };
}

/** В следующий раз загрузка начнётся с этого заголовка. */
export function rememberTitle(el) {
  if (!el || el.closest('.scroll')?.scrollTop > 0) return;
  localStorage.setItem(LAST, JSON.stringify({ wide: innerWidth, ...poseOf(el) }));
}
