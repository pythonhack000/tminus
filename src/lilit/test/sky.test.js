import assert from 'node:assert/strict';
import test from 'node:test';
import { prayersOf } from '../day.js';
import { skyOf } from '../sky.js';

const { prayers } = prayersOf([], Date.parse('2026-12-25T12:00:00+05:00')), sky = skyOf(prayers);
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);

test('every prayer stands in the middle of its own column', () => {
  prayers.forEach((p, i) => near(sky.at(p.at).x, 10 + 20 * i));
});

test('the sun is highest at noon, on the horizon at sunset and below it at night', () => {
  const [fajr, dhuhr, asr, maghrib, isha] = prayers.map(p => sky.at(p.at).y);
  near(dhuhr, 1); near(maghrib, 0); near(sky.at(prayers[0].till).y, 0);
  assert.ok(asr > 0 && asr < 1 && fajr < 0 && isha < 0);
});

test('never climbs above noon between the prayers', () => {
  for (let t = sky.from; t <= sky.to; t += 6e5) assert.ok(sky.at(t).y <= 1.0001);
});

test('waits at the edge before dawn and after the night prayer', () => {
  assert.equal(sky.at(sky.from - 1e7).x, 0);
  assert.equal(sky.at(sky.to + 1e7).x, 100);
});

test('draws the line only up to the asked hour', () => {
  assert.match(sky.path(prayers[1].at, y => y), /L30\.00 1\.00$/);
});
