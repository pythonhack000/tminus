/* There is one of it and it has two places: the desk, and the window of the app. This is the way from one to the other: down through the glass here, up through the same glass there. */
window.LilitDoor = (() => {
  const FADE = 260; // milliseconds in which the bulge under the glass goes flat, while the other one rises there

  class Door {
    constructor(desk, glass) {
      Object.assign(this, { desk, glass, fading: 0 });
    }
    /** Whether it is on its way out or out already. */
    get shut() {
      return !!this.fading || this.desk.indoors;
    }
    /** Down through a pane. gone(at): it is below, at this place. false: it cannot just now, ask again. */
    sink(id, gone, now) {
      return !this.shut && this.desk.sink(id, at => (this.fade(), gone(at)), now);
    }
    fade() {
      this.glass.style.opacity = 0;
      this.fading = setTimeout(() => this.close(), FADE);
    }
    /** Nothing of it is left in this place. */
    close() {
      clearTimeout(this.fading);
      this.fading = 0;
      this.desk.indoors = true;
    }
    open() {
      if (this.fading) this.close();
      this.glass.style.opacity = '';
    }
    /** Up through whatever lies at this place now. */
    rise(at) {
      this.open();
      this.desk.rise(at);
    }
    /** Flung out of the other place it flies on from here. */
    burst(at, v) {
      this.open();
      this.desk.burst(at, v);
    }
  }
  return { Door };
})();
