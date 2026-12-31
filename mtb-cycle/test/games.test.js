import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_TRACKS, TRACKS, Track } from '../src/track.js';
import { Rider } from '../src/rider.js';
import { checkBoard } from '../server/scores.js';

test('the bike game keeps only its own tracks, the server knows all', () => {
  assert.equal(TRACKS.length, 6); assert.equal(new Set(ALL_TRACKS.map((t) => t.id)).size, 12);
  for (const t of ALL_TRACKS) assert.ok(checkBoard(t.id, 'easy'));
});
test('ATC tracks have mud, and mud slows the ride unless the grip tyres are on', () => {
  for (const def of ALL_TRACKS.filter((t) => t.game === 'atc')) {
    const T = new Track(def), d = [...T.M].findIndex((m, i) => m > 0.99 && T.M[i + 14] > 0.99) - 100;
    assert.ok(T.puddles.length > 5);
    const run = (tyre) => { const r = new Rider(T, {}); r.place(d, 0, 22); r.tyre = tyre; for (let i = 0; i < 60; i++) r.step(1 / 120, r.autopilot()); return r.v; };
    assert.ok(run(0) < run(9) - 0.3, `${def.id} ${run(0)} ${run(9)}`);
  }
});
test('mountain jumps are long and deep', () => {
  for (const def of ALL_TRACKS.filter((t) => t.game === 'moto')) {
    const T = new Track(def), big = T.jumps.filter((j) => j.mega);
    assert.ok(big.length >= 2);
    for (const j of big) { const u = j.L + j.gap / 2, x = j.x + j.tx * u, z = j.z + j.tz * u; assert.ok(T.base(x, z) - T.terrain(x, z) > def.mega * 0.9); }
  }
});
