import { boardRow } from '../../supabase/functions/_shared/moves';
import { standing } from './mac';

const NOON = Date.parse('2026-12-24T12:00:00+05:00');
const board = (scenes: object[]) => boardRow.parse({ ...EMPTY, scenes });
const EMPTY = { tracks: [], scenes: [], skips: [], filmed: true, cash: [], goal: null, plan: null, voice: 'loud' };

test('tells the desk what the next move is, how the day stands and how far the goal is', () => {
  const now = standing(board([]), NOON);
  expect(now.move?.title).toBeTruthy();
  expect(now.season).toMatch(/^За день 0 из \d+\. До цели/);
  expect(now.last).toBeNull();
});

test('the last scene is the newest one, and one without a title is called by its kind', () => {
  const { last } = standing(board([
    { kind: 'body', at: new Date(NOON - 6e4).toISOString(), title: null, cat: null },
    { kind: 'step', at: new Date(NOON - 36e5).toISOString(), title: 'SafeWay', cat: null },
  ]), NOON);
  expect(last).toEqual({ title: 'тело', at: NOON - 6e4 });
});
