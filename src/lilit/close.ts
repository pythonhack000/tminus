import { habitOf, sceneOf, type Board, type Move } from '../../supabase/functions/_shared/moves';

type Setters = { board: (change: (b: Board) => Board) => void };
type Did = { did: (key: string, note: string | null) => unknown };

/** Дело сделано: сцена сразу на доске, сервер догонит. Вернёт сам ход с номером его строки, если она своя. */
export function closeMove<M extends Pick<Move, 'key' | 'kind'>>(set: Setters, act: Did, move: M): M & { item: string | null } {
  const title = sceneOf(move as unknown as Move), item = move.kind === 'own' ? move.key.split(':')[1] : null;
  set.board((b) => ({ ...b, scenes: [...b.scenes, { kind: habitOf({ kind: move.kind, of: title }) ?? move.kind, at: Date.now(), title, cat: null, item } as Board['scenes'][number]] }));
  act.did(move.key, title);
  return { ...move, item };
}
