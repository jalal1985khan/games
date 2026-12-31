import test from 'node:test';
import assert from 'node:assert/strict';
import { shadeAt } from '../src/bake.js';

const sun = { x: -0.55, y: 0.72, z: 0.42 };
test('a tree throws its shadow away from the sun', () => {
  assert.ok(shadeAt('tree', 1, 2, -1.53, sun) > 0.7);
  assert.equal(shadeAt('tree', 1, -2, 1.53, sun), 0);
});
test('shadows end', () => {
  assert.equal(shadeAt('tree', 1, 12, -9, sun), 0);
  assert.equal(shadeAt('rock', 1, 3, 3, sun), 0);
  assert.ok(shadeAt('rock', 1, 0.2, -0.1, sun) > 0.8);
});
