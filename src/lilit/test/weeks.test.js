import assert from 'node:assert/strict';
import { test } from 'node:test';
import { weeksOf } from '../weeks.js';

const GOAL = { tjs: 20000, by: '2027-03-01' };
const paid = [{ date: '2026-12-10', tjs: 1000 }, { date: '2026-12-23', tjs: 3000 }, { date: '2026-12-29', tjs: 500 }, { date: '2026-12-30', tjs: null }];

test('ten weeks lie between the start of the season and its day', () => {
  const weeks = weeksOf(paid, GOAL, 4500, '2026-12-30');
  assert.equal(weeks.length, 10);
  assert.deepEqual([weeks[0].from, weeks[0].until, weeks.at(-1).until], ['2026-12-21', '2026-12-27', '2027-02-28']);
  assert.deepEqual(weeks.slice(0, 3).map(w => [w.state, w.got]), [['past', 3000], ['now', 500], ['ahead', 0]]);
});

test('what is still needed is shared by the weeks that are left, the running one with what it has already brought', () => {
  const weeks = weeksOf(paid, GOAL, 4500, '2026-12-30');
  assert.equal(weeks[0].need, 0);
  assert.equal(Math.round(weeks[1].need), Math.round((20000 - 4000) / 9));
  assert.equal(weeks[1].need, weeks[9].need);
});

test('a goal that is taken asks for nothing more', () => {
  assert.ok(weeksOf([{ date: '2026-12-22', tjs: 30000 }], GOAL, 30000, '2026-12-30').every(w => w.need === 0));
});
