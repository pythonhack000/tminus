import type { Board, Move } from '../../supabase/functions/_shared/moves';
import { closeMove } from './close';

const closed = (move: Partial<Move>) => {
  let board = { scenes: [] as Board['scenes'] } as Board;
  const sent: unknown[] = [];
  closeMove({ board: (change) => { board = change(board); } }, { did: (...args) => sent.push(args) }, move as Move);
  return { scene: board.scenes[0], sent: sent[0] };
};

describe('closeMove', () => {
  it('keeps the name of his own thing, from the list and from the card alike', () => {
    expect(closed({ key: 'own:w', kind: 'own', of: 'Умыться', what: null })).toMatchObject({ scene: { kind: 'own', title: 'Умыться', item: 'w' }, sent: ['own:w', 'Умыться'] });
    expect(closed({ key: 'own:b', kind: 'own', of: null, what: 'Книга' })).toMatchObject({ scene: { title: 'Книга' }, sent: ['own:b', 'Книга'] });
  });
  it('counts his own workout as the workout of the day at once', () => {
    expect(closed({ key: 'own:t', kind: 'own', of: 'Тренировка', what: 'Сильнее' }).scene).toMatchObject({ kind: 'body', title: 'Тренировка', item: 't' });
  });
  it('leaves a habit without a name', () => {
    expect(closed({ key: 'biz', kind: 'biz', of: null, what: null })).toMatchObject({ scene: { kind: 'biz', title: null, item: null }, sent: ['biz', null] });
  });
});
