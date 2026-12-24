// Каждое окно вырастает из того, что нажали, и складывается туда же. Края режем, ничего не плющим: буквы остаются буквами.
const clamp = (v, a, b) => Math.min(Math.max(v, a), Math.max(a, b));
const inset = (t, r, b, l, round) => `inset(${[t, r, b, l].map(v => `${v.toFixed(1)}px`).join(' ')} round ${round}px)`;
const ROUND = 22, SHADOW = 40; // раскрытое окно режем с запасом, иначе тень пропадёт рывком

/** Каким куском окна box становится место to и куда при этом сдвинуть окно. */
export function foldOf(box, to) {
  const w = Math.min(to.width, box.width), h = Math.min(to.height, box.height), round = Math.min(ROUND, w / 2, h / 2);
  const cx = to.left + to.width / 2, cy = to.top + to.height / 2;
  const left = clamp(cx - w / 2 - box.left, 0, box.width - w), top = clamp(cy - h / 2 - box.top, 0, box.height - h);
  return {
    clip: inset(top, box.width - left - w, box.height - top - h, left, round),
    place: { left, top, width: w, height: h },
    x: cx - w / 2 - box.left - left,
    y: cy - h / 2 - box.top - top,
  };
}
const whole = above => inset(-SHADOW - above, -SHADOW, -SHADOW, -SHADOW, SHADOW);
export const WHOLE = whole(0);
/** Окно целиком вместе с её репликой: та висит над краем и растёт с окном. */
export const wholeOf = box => whole(box.querySelector(':scope>.float')?.offsetHeight ?? 0);

const FRESH_MS = 700;
let pressed = { el: null, at: -Infinity };
if (typeof document !== 'undefined') {
  document.addEventListener('click', e => {
    const el = e.target instanceof Element ? e.target.closest('[data-home]') ?? e.target.closest('li') ?? e.target.closest('button,a,article') : null;
    pressed = { el, at: performance.now() };
  }, true);
}
/** Что нажали только что. Окно открылось само, значит и дома у него нет. */
export const justPressed = () => (performance.now() - pressed.at < FRESH_MS ? pressed.el : null);

/** Где дом встанет, когда экран за окном вернётся на место. Уехал с глаз или исчез: null. */
export function homeRect(el) {
  if (!el?.isConnected) return null;
  const app = el.closest('.app'), host = el.closest('.view,.head'), r = el.getBoundingClientRect();
  if (!app || !r.width) return null;
  const a = app.getBoundingClientRect();
  let { left, top, width, height } = r;
  if (host) {
    const h = host.getBoundingClientRect(), k = h.width / host.offsetWidth;
    left = a.left + host.offsetLeft + (r.left - h.left) / k;
    top = a.top + host.offsetTop + (r.top - h.top) / k;
    width = r.width / k;
    height = r.height / k;
  }
  const middle = top + height / 2;
  return middle > a.top && middle < a.bottom ? { left, top, width, height } : null;
}
