import test from 'node:test';
import assert from 'node:assert/strict';
import { Pad, stickPosition } from '../src/pad.js';

test('first Android motion steers both ways and releases', () => {
  const p = new Pad();
  p.nativeAxes([-1, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(p.read().steer, 1);
  p.nativeAxes([1]);
  assert.equal(p.read().steer, -1);
  p.disconnect();
  assert.equal(p.read().steer, 0);
});

test('browser gamepad works on touch devices and clears on removal', t => {
  const pads = [{ index: 0, connected: true, mapping: 'standard', axes: [.7, 0], buttons: [] }];
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads } });
  const p = new Pad();
  assert.ok(p.read().steer < 0);
  pads[0].axes[0] = 0;
  assert.equal(p.read().steer, 0);
  pads[0].buttons[14] = { pressed: true };
  assert.equal(p.read().steer, 1);
  pads.length = 0;
  assert.equal(p.read().steer, 0);
});

test('floating steering ignores vertical movement, caps travel and centres', () => {
  const drag = x => stickPosition(x, 99, 58, 'steer', 'normal');
  assert.deepEqual(drag(-90), { dx: -58, dy: 0, steer: 1 });
  assert.deepEqual(drag(90), { dx: 58, dy: 0, steer: -1 });
  assert.equal(drag(3).steer, 0);
  assert.equal(drag(0).steer, 0);
  assert.ok(drag(30).steer < 0 && drag(30).steer > -1);
  assert.equal(stickPosition(0, -60, 58, 'stick', 'normal').dy, -60);
});
