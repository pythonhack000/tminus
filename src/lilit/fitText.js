import { useLayoutEffect } from 'react';

const STEP = 2, FLOOR = 24;

/** Заголовок берёт размер из стилей и сжимается, пока не встанет в столько строк и ни одно слово не вылезет за край. */
export function useFit(ref, lines, text) {
  useLayoutEffect(() => {
    const el = ref.current;
    let wide = 0;
    const fit = () => {
      if (!el.clientWidth) return;
      wide = el.clientWidth;
      el.style.fontSize = '';
      const { fontSize, lineHeight } = getComputedStyle(el), tall = parseFloat(lineHeight) / parseFloat(fontSize);
      let px = parseFloat(fontSize);
      while (px > FLOOR && (el.scrollWidth > el.clientWidth || el.clientHeight > lines * px * tall + 2)) {
        px -= STEP;
        el.style.fontSize = `${px}px`;
      }
    };
    fit();
    const watch = new ResizeObserver(() => { if (el.clientWidth !== wide) fit(); });
    watch.observe(el);
    let gone = false;
    void document.fonts?.ready.then(() => { if (!gone) fit(); });
    return () => { gone = true; watch.disconnect(); };
  }, [ref, lines, text]);
}
