import test from 'node:test';
import assert from 'node:assert/strict';
import { checkScore, cleanName } from '../server/scores.js';

const ok = { track: 'pine', level: 'medium', player: 'a'.repeat(32), name: ' Jalal  K ', time: 51.23456 };
test('a normal score passes and is tidied', () => assert.deepEqual(checkScore(ok), { board: 'pine-medium', player: ok.player, name: 'Jalal K', time: 51.235 }));
test('bad scores are refused', () => {
  for (const bad of [{ time: 3 }, { time: '51' }, { time: NaN }, { time: { $gt: 0 } }, { track: 'x' }, { level: 'constructor' }, { player: { $ne: 1 } }, { name: '<>' }, { name: { a: 1 } }]) assert.ok(checkScore({ ...ok, ...bad }).error, JSON.stringify(bad));
  assert.ok(checkScore(null).error);
});
test('names keep Hindi letters and drop markup', () => { assert.equal(cleanName('<b>जलाल</b>'), 'bजलालb'); assert.equal(cleanName('x'.repeat(50)).length, 14); });
