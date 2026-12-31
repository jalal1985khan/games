import test from 'node:test';
import assert from 'node:assert/strict';
import { Pad } from '../src/pad.js';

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
