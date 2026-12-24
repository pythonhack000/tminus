/* The arithmetic the whole creature shares. */
window.LilitKit = (() => {
  const TAU = Math.PI * 2,
    TEMPO = 0.75; // how fast its time goes against ours: goo is thick
  const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b),
    mix = (a, b, t) => a + (b - a) * t;
  const any = (a, b) => a + Math.random() * (b - a),
    sign = () => (Math.random() < 0.5 ? -1 : 1),
    pick = list => list[Math.floor(Math.random() * list.length)];
  const ease = x => {
      const t = clamp(x);
      return t * t * (3 - 2 * t);
    },
    hump = (x, w) => Math.exp(-((x / w) ** 2));
  const span = (n, f) => Array.from({ length: n + 1 }, (_, k) => f(k / n, k));
  const turned = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  /** A point on the curve that leaves a, leans towards b and ends in c. */
  const bend = (a, b, c, t) => [0, 1].map(k => a[k] * (1 - t) ** 2 + 2 * b[k] * t * (1 - t) + c[k] * t * t);
  /** Where the joints of a limb lie, in R from its root: close together where it swells out of the body, farther apart along it. They stay where they are however long it grows, so nothing but its end moves. */
  const joints = long => {
    const all = [0];
    for (let s = 0.06; s < long - 0.03; s += Math.min(0.06 + s * 0.35, 0.22)) all.push(s);
    return [...all, long];
  };
  const STEP = 0.01;

  /** k: how hard it pulls, z: 1 stops dead, less swings past. */
  class Spring {
    constructor(k, z, x = 0) {
      Object.assign(this, { k, z, x, to: x, v: 0 });
    }
    step(dt) {
      for (let left = dt; left > 1e-6; left -= STEP) {
        const h = Math.min(left, STEP);
        this.v += ((this.to - this.x) * this.k - this.v * 2 * this.z * Math.sqrt(this.k)) * h;
        this.x += this.v * h;
      }
      return this.x;
    }
  }
  return { TEMPO, TAU, clamp, mix, any, sign, pick, ease, hump, span, turned, bend, joints, Spring };
})();
