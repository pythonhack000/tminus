import type { QueryClient } from '@tanstack/react-query';
import { episode, nextMove, season, type Board } from '../../supabase/functions/_shared/moves';
import { LINES, sayTjs } from '../life/voice';
import { LIVE } from './acts';

type Port = { postMessage: (message: object) => void };
type Shell = { webkit?: { messageHandlers?: { ebatoria?: Port } }; ebatoria?: { refresh: (all: boolean) => void } };

const shell = window as unknown as Shell;
const port = (): Port | undefined => shell.webkit?.messageHandlers?.ebatoria;

/** On the Mac this page stands in a window of the desk Lilit: she has a body there already and does not need a second one here. */
export const onMac = (): boolean => !!port();

/** What she does about a button, by the names of her tricks. */
export const teaseMac = (acts: string[]): void => port()?.postMessage({ tease: acts });

export type Standing = {
  move: { key: string; title: string } | null;
  season: string;
  last: { title: string; at: number } | null;
  mute: boolean;
};

/** How things stand, for her menu and for the moment when Claude works and he only waits. */
export function standing(board: Board, now: number): Standing {
  const move = nextMove(board, now), { rest, got, n, total } = season(board, now);
  const last = episode(board, now).scenes.reduce<Board['scenes'][number] | null>((a, b) => (a && a.at > b.at ? a : b), null);
  return {
    move: move && { key: move.key, title: LINES.move.title(move) },
    season: `Серия ${Math.min(n, total)} из ${total}. ${rest ? `Осталось ${sayTjs(rest)}` : `Цель взята: ${sayTjs(got)}`}`,
    last: last && { title: last.title ?? LINES.move.scene[last.kind], at: last.at },
    mute: board.voice === 'mute',
  };
}

export const tellMac = (board: Board, now: number): void => port()?.postMessage({ standing: standing(board, now) });

/** The window is mostly closed, and then nothing in the page asks for news by itself: the shell does. */
export function answerMac(qc: QueryClient): void {
  if (onMac()) shell.ebatoria = { refresh: (all) => { void qc.invalidateQueries(all ? undefined : { queryKey: LIVE.board }); } };
}
