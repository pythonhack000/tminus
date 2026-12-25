/** What the life app leaves on this device: the rows of its last screen and the headline it opens on. */
export const KEPT = 'ebatoria.data', LAST = 'ebatoria.last';
/** The theme he picked. life.html paints the page with it before any script comes. */
export const THEME = 'ebatoria.theme';

export function forget(): void {
  localStorage.removeItem(KEPT);
  localStorage.removeItem(LAST);
}
