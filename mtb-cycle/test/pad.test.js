import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location = { search: '?tv' }; globalThis.matchMedia = () => ({ matches: false });
const { Pad } = await import('../src/pad.js');

test('stick and D-pad steer, and let go', () => {
  const p = new Pad(); p.axis('x', 0); p.axis('x', -1); assert.equal(p.read().steer, 1); p.axis('x', 0); assert.equal(p.read().steer, 0);
  p.axis('hx', 1); assert.equal(p.read().steer, -1); p.axis('hx', 0); p.feed('k21', true); assert.equal(p.read().steer, 1);
});
test('a tap shorter than a frame still jumps, once', () => { const p = new Pad(); p.feed('k96', true); p.feed('k96', false); assert.ok(p.read().jump); assert.ok(!p.read().jump); });
test('a chosen button replaces the standard one', () => {
  const p = new Pad(); let got; p.capture = (id) => { got = id; }; p.feed('k97', true); assert.equal(got, 'k97'); assert.ok(!p.read().hit.back);
  p.map.jump = 'k97'; p.feed('k97', false); p.feed('k97', true); p.read(); assert.ok(p.jump && !p.brake && p.hit.ok && !p.hit.back);
  p.feed('k96', true); assert.ok(!p.read().jump);
});
test('an axis stuck at its end does not steer', () => { const p = new Pad(); p.axis('x', -1); p.axis('x', -1); assert.equal(p.read().steer, 0); });
test('L1 and R1 steer too', () => { const p = new Pad(); p.feed('k102', true); assert.equal(p.read().steer, 1); p.feed('k102', false); p.feed('k103', true); p.read(); assert.equal(p.steer, -1); assert.ok(!p.jump); });
