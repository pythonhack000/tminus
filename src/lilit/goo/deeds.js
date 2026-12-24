/* What it does about the things you do in the app, and which button is which. */

/** acts: the numbers that fit, whichever is possible first. says: what the word is about when it answers with its whole body. go: it moves to another place instead. */
export const DEEDS = {
  right: { mood: 'charge', acts: ['gulp', 'swagger', 'laugh', 'crown', 'dance', 'clap'], says: 'yes', kick: 0.5 },
  left: { acts: ['splat', 'shake', 'bird', 'crank', 'laugh', 'double', 'spit', 'fig', 'wag'], says: 'no', kick: 0.25 },
  later: { acts: ['yawn', 'peek', 'dangle', 'hourglass', 'wag', 'tail'], says: 'later', kick: 0.15 },
  money: { mood: 'charge', acts: ['feast', 'swagger', 'laugh', 'crown', 'dance', 'mitosis'], says: 'money', kick: 0.7 },
  tab: { go: true, kick: 0.12 },
  copy: { acts: ['mitosis', 'echo'], kick: 0.3 }, // one of it becomes many
  tick: { mood: 'charge', acts: ['clap', 'pogo', 'drum', 'crown', 'swagger'], says: 'done', kick: 0.4 },
  closed: { mood: 'charge', acts: ['crown', 'dance', 'mitosis', 'swagger'], says: 'done', kick: 0.8 },
  lost: { mood: 'anger', acts: ['tantrum', 'splat', 'melt', 'box'], says: 'anger', kick: 0.4 },
  drop: { acts: ['bite', 'gulp', 'spit', 'fig'], kick: 0.3 },
  chew: { acts: ['knead', 'juggle', 'gulp', 'knot'], kick: 0.35 }, // it turns over what you told it
  // What you asked for, each in its own way: goo/chores.js has the numbers.
  workout: { mood: 'charge', acts: ['lift'], kick: 0.35 },
  remind: { acts: ['clock'], kick: 0.25 },
  income: { mood: 'charge', acts: ['feast'], kick: 0.4 },
  invest: { mood: 'charge', acts: ['bars'], kick: 0.35 },
  step: { acts: ['climb'], kick: 0.3 },
  spark: { mood: 'charge', acts: ['hatch'], kick: 0.3 },
  draft: { acts: ['drum'], kick: 0.3 },
  strike: { mood: 'charge', acts: ['clap', 'pogo'], kick: 0.4 },
  // It has your note and cannot send it, or nobody up there can read it.
  unsent: { acts: ['hourglass', 'dangle', 'yawn'], kick: 0.2 },
  fainted: { acts: ['melt', 'splat', 'nap'], kick: 0.4 },
  save: { acts: ['gulp', 'knead', 'knot', 'juggle'], kick: 0.25 },
  idea: { mood: 'charge', acts: ['helix', 'hatch'], kick: 0.4 }, // it takes the thought in and shows what it is made of, or sits on it
  touch: { acts: ['shake', 'laugh', 'wag', 'boo'], kick: 0.6 }, // you touched it on your other screen
  visit: { mood: 'charge', acts: ['visit'], kick: 0.2 }, // it came over from there
  undo: { acts: ['yoyo', 'hourglass', 'bungee', 'cradle'], kick: 0.2 },
  link: { acts: ['wag', 'periscope', 'peek', 'bird'], kick: 0.2 },
  listen: { acts: ['dance', 'drum', 'helix'], kick: 0.2 },
  speak: { acts: ['drum', 'helix', 'echo'], kick: 0.2 },
  paint: { acts: ['crown', 'sneeze', 'shake', 'knot'], kick: 0.35 },
  bored: { acts: ['kiss', 'yawn', 'nap', 'knot', 'juggle', 'totem', 'tail', 'press', 'whack', 'fish', 'tripod'], kick: 0.1 },
  back: { mood: 'charge', acts: ['kiss', 'boo', 'beckon', 'clap', 'sneeze'], says: 'meet', kick: 0.5 },
};

/** What is worth feeling on the other screen too. */
export const SHARED = ['right', 'left', 'money', 'tick', 'closed', 'lost', 'save', 'idea', 'drop', 'workout', 'remind', 'income', 'invest', 'step', 'spark', 'draft', 'strike'];

// When none of them fits the place it is in.
export const ANYWHERE = ['shake', 'knead', 'laugh'];

// Tabs, verdicts and money tell it themselves, when the thing is really done. The rest goes by what the button says it is, or by its looks.
const SILENT = '.tabs *,.vword,.goopalm,[data-deed=silent]';
const LOOKS = [
  ['.check:not(.done),.tnext', 'tick'],
  ['.vundo', 'undo'],
  ['.pbtn', 'listen'],
  ['.rec', 'speak'],
  ['a[target=_blank]', 'link'],
];
const PRESSED = 'button,a,.rec,[data-deed]';

/** The button under a press, what it is for and what about it; null when it is no button or speaks for itself, no `what` when it is one like any other. */
export const deedOf = target => {
  const el = target.closest?.(PRESSED);
  if (!el || el.matches(SILENT)) return null;
  return { el, what: el.dataset.deed ?? LOOKS.find(([looks]) => el.matches(looks))?.[1], about: el.dataset.about };
};
