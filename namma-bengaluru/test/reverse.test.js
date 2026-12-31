import test from 'node:test';
import assert from 'node:assert/strict';
import { wantsReverse } from '../src/game/reverse.js';

const dt = 1 / 120, run = (c, s, brake, hold) => { let r; for (let t = 0; t < s; t += dt) r = wantsReverse(c, brake, dt, hold); return r; };

test('one long press from speed never reverses', () => {
  const c = { vf: 20 }; assert.equal(run(c, 1, true), false);
  c.vf = 0; assert.equal(run(c, 5, true), false);
});
test('a second press at standstill reverses', () => {
  const c = { vf: 20 }; run(c, 1, true); c.vf = 0; run(c, 1, true);
  run(c, .2, false); c.vf = 1.5; // the automatic accelerator moves the car a little in between
  assert.equal(run(c, .1, true), true);
});
test('a trembling stick is not a second press', () => {
  const c = { vf: 20 }; run(c, 1, true); c.vf = 0; run(c, dt, false);
  assert.equal(run(c, 1, true), false);
});
test('brake held through the countdown does not reverse', () => {
  const c = { vf: 0 }; run(c, 3, true, true);
  assert.equal(run(c, 1, true), false);
});
test('the automatic accelerator may have moved the car before the second press', () => {
  const c = { vf: 20 }; run(c, 1, true); c.vf = 0; run(c, 1, true);
  run(c, .4, false); c.vf = 6;
  assert.equal(run(c, 1, true), true);
});
test('braking again much later only brakes', () => {
  const c = { vf: 20 }; run(c, 1, true); c.vf = 0; run(c, 1, true);
  run(c, 2, false); c.vf = 25;
  assert.equal(run(c, 1, true), false);
});
