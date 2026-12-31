import test from 'node:test';
import assert from 'node:assert/strict';
import { WALL } from '../src/track.js';
import { Flight, HIGH, LOW, SKIES, Track, WIDE } from '../src/fly-rules.js';

const DT = 1 / 60, aim = (g, m, off = 0) => { const o = [...g.rings, ...g.gifts].filter((q) => q.s > g.s).sort((a, b) => a.s - b.s)[0]; return o ? { x: Math.max(-1, Math.min(1, (o.x + off - m.x) * 0.7)), y: Math.max(-1, Math.min(1, (o.y + off - m.y) * 0.7)) } : {}; };
for (const def of SKIES) {
  const T = new Track(def);
  test(`${def.name}: a wide river, no two parts too near`, () => { let r = 1e9, gap = 1e9; for (let i = 0; i < T.n; i++) { r = Math.min(r, 1 / Math.abs(T.curve[i] || 1e-9)); for (let j = i + 25; j < T.n && T.n - j + i > 25; j++) gap = Math.min(gap, Math.hypot(T.x[i] - T.x[j], T.z[i] - T.z[j])); } assert.ok(r > WIDE + 1, `bend ${r}`); assert.ok(gap > WALL * 2, `gap ${gap}`); });
  for (const level of ['easy', 'medium', 'hard']) test(`${def.name}, ${level}: a good pilot gets three stars, nobody gets stuck`, () => {
    for (let seed = 1; seed < 6; seed++) { const g = new Flight(T, { level, seed }); let n = 0; while (!g.over && n++ < 60 * 160) { g.step(DT, [aim(g, g.men[0])]); const m = g.men[0]; assert.ok(Math.abs(m.x) <= WIDE && m.y >= LOW && m.y <= HIGH); } assert.ok(g.over); assert.ok(g.men[0].rings / g.total > 0.9, `${g.men[0].rings} of ${g.total}`); assert.equal(g.medals(), 3); assert.ok(g.t > 45 && g.t < 110, `time ${g.t}`); }
  });
}
test('two pilots fly at once, and one who does nothing still lands', () => { const T = new Track(SKIES[0]), g = new Flight(T, { drivers: [0, 1], seed: 3 }); let n = 0; while (!g.over && n++ < 60 * 160) g.step(DT, [aim(g, g.men[0], -1.5), {}]); assert.ok(g.over); assert.ok(g.men[0].rings > g.men[1].rings); });
test('a bump costs stars, a shield saves', () => { const g = new Flight(new Track(SKIES[0]), { level: 'hard', seed: 2 }), m = g.men[0], b = g.bad[0], hit = () => { g.t = 1; g.s = b.s; m.x = b.x; m.y = b.y; m.safe = 0; g.step(DT); }; m.stars = 5; hit(); assert.equal(m.stars, 2); assert.ok(m.dizzy); m.dizzy = 0; m.shield = 5; hit(); assert.equal(m.stars, 2); assert.equal(m.shield, 0); });
