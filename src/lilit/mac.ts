import { dayPlan, dayScore, episode, nextMove, season, type Board } from '../../supabase/functions/_shared/moves';
import { LINES, sayTjs } from '../life/voice';

type Port = { postMessage: (message: object) => void };
/** What the one on the desk would have said or done there, if she were not in here. offer: a poke at her now means yes. */
type Asked = { say?: string; offer?: boolean; acts?: string[]; about?: string };
/** What the shell may ask of this page: news, something for the other screen, and the two things she can do for him by hand.
    enter: she comes in from the desk, up through the glass at that place; false: there is no room for her here. leave: she is wanted outside. say: her words for the chat with the bot. */
type Orders = {
  refresh: (all: boolean) => void; pull: (what: unknown) => void; did: (key: string) => void; idea: (text: string) => void;
  enter: (at: Point) => boolean; leave: (now: boolean) => void; inside: (asked: Asked) => void;
  say: (said: { text: string; wish?: string }) => void;
};
type Point = [number, number];
type Shell = { webkit?: { messageHandlers?: { ebatoria?: Port } }; ebatoria?: Partial<Orders> };

const shell = window as unknown as Shell;
const port = (): Port | undefined => shell.webkit?.messageHandlers?.ebatoria;

/** On the Mac this page stands in a window of the desk Lilit. There is one of her: while the window is in front she lives in here, and on the desk the rest of the time. */
export const onMac = (): boolean => !!port();

/** What was felt on the phone, for the one on the desk. */
export const feelMac = (felt: { kind: 'poke' | 'jump' } | { phone: boolean }): void => port()?.postMessage({ felt });

/** Whether she can live in this window at all. */
export const roomMac = (room: boolean): void => port()?.postMessage({ room });
/** She has gone out of here at this place of the page; speed, in points a second: he has flung her out. */
export const leftMac = (at: Point, speed?: Point): void => port()?.postMessage({ left: at, speed: speed ?? null });
/** He has said yes to what she offered. */
export const agreeMac = (): void => port()?.postMessage({ agreed: true });

/** A question for the minds the shell can reach. */
export const askMac = ({ id, to, text }: { id: string; to: string; text: string }): void => port()?.postMessage({ ask: { id, to, text } });

/** What he wrote to her in the bot, and what he pressed there under her question. */
export const wordMac = (text: string): void => port()?.postMessage({ word: text });
export const verdictMac = (wish: string, yes: boolean): void => port()?.postMessage({ verdict: { wish, yes } });

/** There are ideas waiting for Claude: the shell looks for them at once. */
export const studyMac = (): void => port()?.postMessage({ study: true });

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
  const move = nextMove(board, now), { rest, got } = season(board, now), day = dayScore(dayPlan(board, now), board.prayed);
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
