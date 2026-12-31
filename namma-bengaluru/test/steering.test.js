import test from 'node:test';
import assert from 'node:assert/strict';
import { drive } from '../src/game/steering.js';

const go = (e, i, s, v = 33, slide = 0) => { let r; for (let t = 0; t < s; t += 1 / 60) r = drive(e, { th: 1, br: 0, st: 0, hb: false, nos: false, ...i }, v, 1 / 60, slide); return r; };

test('steering eases in and comes back to the middle', () => {
  const e = {}; assert.ok(go(e, { st: 1 }, .05).st < .35);
  assert.ok(go(e, { st: 1 }, .6).st > .9);
  assert.ok(Math.abs(go(e, { st: 0 }, .6).st) < .02);
});
test('automatic accelerator slows for a corner and goes again after it', () => {
  const e = { autoGas: true }, r = go(e, { st: -1 }, 1); assert.ok(r.br > .3 && r.th < .1);
  const s = go(e, { st: 0 }, .4); assert.equal(s.br, 0); assert.equal(s.th, 1);
});
test('a lane change does not brake', () => {
  const r = go({ autoGas: true }, { st: 1 }, .22); assert.ok(r.br < .02 && r.th > .9);
});
test('no help by hand, with nitro, or while the tail slides', () => {
  assert.equal(go({}, { st: 1 }, 1).br, 0);
  assert.equal(go({ autoGas: true }, { st: 1, nos: true }, 1).br, 0);
  assert.equal(go({ autoGas: true }, { st: 1 }, 1, 33, .2).br, 0);
});
test('town speed is not braked, the player\'s own brake stays', () => {
  assert.equal(go({ autoGas: true }, { st: 1 }, 1, 10).br, 0);
  assert.equal(go({ autoGas: true }, { st: 1, br: 1, th: 0 }, 1).br, 1);
});
