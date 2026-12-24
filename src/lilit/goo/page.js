/* What is written on the page, so that it does not lie on it: every line of words and every button that can be seen, in points of the page. */
const STEPS = 2, // so many rings of points it feels its place with
  SMALL = 150; // points
const FEEL = Array.from({ length: (2 * STEPS + 1) ** 2 }, (_, k) => [(k % (2 * STEPS + 1)) - STEPS, Math.floor(k / (2 * STEPS + 1)) - STEPS])
  .filter(([u, v]) => Math.hypot(u, v) <= STEPS + 0.2)
  .map(p => p.map(v => v / STEPS));

const within = ({ width, height }, r) => r.width > 2 && r.right > 0 && r.bottom > 0 && r.left < width && r.top < height;

/** controls: what counts as a button. A big one is known by its words, and a tap through it still gets there; of a small one there is nothing left to see. */
export function linesOf(root, controls) {
  const page = root.getBoundingClientRect(),
    own = r => ({ left: r.left - page.left, top: r.top - page.top, right: r.right - page.left, bottom: r.bottom - page.top, width: r.width, height: r.height }),
    lines = [],
    top = root.querySelector('.overlay .sheet, .overlay .detail') ?? root,
    texts = document.createTreeWalker(top, NodeFilter.SHOW_TEXT),
    range = document.createRange();
  while (texts.nextNode()) {
    if (!texts.currentNode.data.trim()) continue;
    range.selectNodeContents(texts.currentNode);
    for (const r of range.getClientRects()) lines.push(own(r));
  }
  const small = [...top.querySelectorAll(controls)].map(el => own(el.getBoundingClientRect())).filter(r => Math.max(r.width, r.height) < SMALL);
  return [...lines, ...small].filter(r => within(page, r));
}

/** The part of a circle that lies on words and buttons, from 0 to 1. */
export function covered(lines, [x, y], r) {
  const near = lines.filter(q => q.right > x - r && q.left < x + r && q.bottom > y - r && q.top < y + r);
  return near.length && FEEL.filter(([u, v]) => near.some(q => x + u * r > q.left && x + u * r < q.right && y + v * r > q.top && y + v * r < q.bottom)).length / FEEL.length;
}

/** The part of a box that words and buttons take up, from 0 to about 1. */
export const filled = (lines, [x0, y0, x1, y1]) =>
  lines.reduce((sum, q) => sum + Math.max(Math.min(q.right, x1) - Math.max(q.left, x0), 0) * Math.max(Math.min(q.bottom, y1) - Math.max(q.top, y0), 0), 0) / ((x1 - x0) * (y1 - y0));
