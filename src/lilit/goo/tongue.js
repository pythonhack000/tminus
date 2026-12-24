/* It has no mouth: a word stands on its surface. */
window.LilitTongue = (() => {
  const WORD = 0.13,
    LETTER = 0.016,
    PAUSE = 0.34; // seconds to a word, to each of its letters, and after a full stop
  /** What each vowel does to the surface: how many ridges stand on it and how loud it is. No ring ever closes: a ring looks like an eye. */
  const SOUNDS = {
      а: [5, 0.85],
      о: [6, 0.75],
      у: [7, 0.5],
      ы: [8, 0.6],
      э: [6, 0.7],
      е: [7, 0.65],
      ё: [6, 0.75],
      и: [9, 0.55],
      ю: [8, 0.55],
      я: [5, 0.85],
    },
    HUSH = [11, 0.3],
    RUDE = /(ху[йяеёию]|бля|пизд|[её]б[аиулнтоы]|сук|нах|муд)/i;

  /** Seconds a word takes to say. */
  const took = word => WORD + word.length * LETTER + (/[.!?…]$/.test(word) ? PAUSE : /[,:;]$/.test(word) ? PAUSE / 2 : 0);
  /** Lets one word run through the body and says how many seconds it takes. */
  const sound = (word, voice, body) => {
    const [ridges, loud] = SOUNDS[[...word.toLowerCase()].find(c => SOUNDS[c])] ?? HUSH;
    voice[1] = ridges;
    voice[2] = 0.12;
    voice[0] = Math.max(voice[0], loud * 0.8);
    body.kick(RUDE.test(word) ? 0.16 : 0.03 * loud);
    return took(word);
  };
  return { sound, took, RUDE };
})();
