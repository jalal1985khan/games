import test from 'node:test';
import assert from 'node:assert/strict';
import { metres, relative, standings } from '../src/game/standings.js';

test('the nearest rider on each side is picked', () => {
  const s = standings(500, [{ name: 'A', d: 700 }, { name: 'B', d: 545 }, { name: 'C', d: 480 }, { name: 'D', d: 100 }], 1000);
  assert.equal(s.ahead.name, 'B'); assert.equal(s.behind.name, 'C'); assert.equal(s.me, 0.5); assert.equal(s.list[0].at, 0.7); assert.equal(metres(s.ahead.gap), '45 m'); assert.equal(metres(s.behind.gap), '20 m');
});
test('first, last and past the finish', () => {
  assert.equal(standings(900, [{ d: 10 }], 1000).ahead, null); assert.equal(standings(5, [{ d: 10 }], 1000).behind, null);
  const s = standings(1005, [{ d: 1002, done: true }], 1000); assert.ok(s.ahead); assert.equal(s.me, 1); assert.equal(s.list[0].at, 1);
});
test('the strip around me', () => { assert.equal(relative(0), 0.5); assert.equal(relative(100), 0.75); assert.equal(relative(-100), 0.25); assert.equal(relative(900), 1); });
