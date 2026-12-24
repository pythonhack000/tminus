/* On a phone it is less than half the size it has on a desk. In the window on the desk it stays as big as it is outside. Has to be set before desk.js is read. */
const DESK = 78,
  PHONE = 33,
  WIDE = 760; // points; a narrower window is laid out like a phone

window.LilitKit.TALL = window.document?.documentElement?.dataset.mac !== undefined && window.innerWidth >= WIDE ? DESK : PHONE;
