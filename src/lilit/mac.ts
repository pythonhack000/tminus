import { dayPlan, dayScore, episode, nextMove, season, type Board } from '../../supabase/functions/_shared/moves';
import { LINES, sayTjs } from '../life/voice';

type Port = { postMessage: (message: object) => void };
/** What the shell may ask of this page: news, something for the other screen, and the two things she can do for him by hand. */
type Orders = { refresh: (all: boolean) => void; pull: (what: unknown) => void; did: (key: string) => void; idea: (text: string) => void };
type Shell = { webkit?: { messageHandlers?: { ebatoria?: Port } }; ebatoria?: Partial<Orders> };

const shell = window as unknown as Shell;
const port = (): Port | undefined => shell.webkit?.messageHandlers?.ebatoria;

/** On the Mac this page stands in a window of the desk Lilit: she has a body there already and does not need a second one here. */
export const onMac = (): boolean => !!port();

/** What was felt on the phone, for the one on the desk. */
export const feelMac = (felt: { kind: 'poke' | 'jump' } | { phone: boolean }): void => port()?.postMessage({ felt });

/** What she does about a button, by the names of her tricks. */
export const teaseMac = (acts: string[]): void => port()?.postMessage({ tease: acts });

const OPENS = ['pick', 'track', 'idea'];

export type Standing = {
  /** can: it is done with one word. The others have to be opened first: a card to choose, a track, an idea to write down. */
  move: { key: string; title: string; can: boolean } | null;
  season: string;
  last: { title: string; at: number } | null;
  mute: boolean;
};

/** How things stand, for her menu and for the moment when Claude works and he only waits. */
export function standing(board: Board, now: number): Standing {
  const move = nextMove(board, now), { rest, got } = season(board, now), day = dayScore(dayPlan(board, now));
  const last = episode(board, now).scenes.reduce<Board['scenes'][number] | null>((a, b) => (a && a.at > b.at ? a : b), null);
  return {
    move: move && { key: move.key, title: LINES.move.title(move), can: !OPENS.includes(move.kind) },
    season: `За день ${day.done} из ${day.of}. ${rest ? `До цели ${sayTjs(rest)}` : `Цель взята: ${sayTjs(got)}`}`,
    last: last && { title: last.title ?? LINES.move.scene[last.kind], at: last.at },
    mute: board.voice === 'mute',
  };
}

export const tellMac = (board: Board, now: number): void => port()?.postMessage({ standing: standing(board, now) });

/** The window is mostly closed, and then nothing in the page asks for news by itself: the shell does. */
export function answerMac(orders: Partial<Orders>): void {
  if (onMac()) shell.ebatoria = { ...shell.ebatoria, ...orders };
}
