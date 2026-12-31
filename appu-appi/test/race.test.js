import test from 'node:test';
import assert from 'node:assert/strict';
import { DS, TRACKS, Track, W, WALL, turn } from '../src/track.js';
import { Race } from '../src/race.js';

const DT = 1 / 60, run = (race, input, max = 240) => { let n = 0; while (!race.over && n++ < max * 60) race.step(DT, input ? input(race) : []); return race; };
for (const def of TRACKS) {
  const T = new Track(def);
  test(`${def.id}: a fair loop`, () => {
    assert.ok(T.length > 420 && T.length < 800, `length ${T.length}`);
    let r = 1e9, gap = 1e9; for (let i = 0; i < T.n; i++) { r = Math.min(r, 1 / Math.abs(T.curve[i] || 1e-9)); for (let j = i + 25; j < T.n && T.n - j + i > 25; j++) gap = Math.min(gap, Math.hypot(T.x[i] - T.x[j], T.z[i] - T.z[j])); }
    assert.ok(r > W + 3.5, `tightest bend ${r}`); assert.ok(gap > WALL * 2 + 1, `two parts of the road are ${gap} apart`);
    for (let i = 0; i < T.n; i++) assert.ok(Math.abs(T.y[(i + 1) % T.n] - T.y[i]) / DS < 0.16);
  });
  test(`${def.id}: finding a place on the track is the reverse of making it`, () => { for (const s of [3, 111, 260.5, T.length - 1]) for (const lat of [-5, 0, 4]) { const p = T.at(s, lat), f = T.find(p.x, p.z); assert.ok(Math.abs(f.s - s) < 1 && Math.abs(f.lat - lat) < 0.5, `${s} ${lat} -> ${f.s} ${f.lat}`); } });
  test(`${def.id}: a small child who never steers still finishes with help on`, () => { const g = run(new Race(T, { drivers: [0], level: 'easy', help: true, seed: 5 })); const me = g.karts[0]; assert.ok(me.done, `at ${me.prog} of ${T.length * 3}`); assert.ok(me.time > 60 && me.time < 150, `${me.time}`); });
  for (const level of ['easy', 'medium', 'hard']) test(`${def.id}: rivals drive well on ${level}`, () => { const g = new Race(T, { drivers: [0], level, seed: 9 }); let off = 0, n = 0; while (!g.over && n++ < 200 * 60) { g.step(DT, []); for (const k of g.karts) if (k.player < 0 && k.off) off++; } assert.ok(off < n * 3 * 0.03, `off the road ${off} of ${n * 3}`); for (const k of g.karts) assert.ok(k.prog > T.length * 2.4, `${k.who}: ${k.prog / T.length}`); });
}
const T = new Track(TRACKS[0]);
test('two people drive at the same time and get different places', () => { const g = run(new Race(T, { drivers: [0, 1], seed: 3 }), () => [{ steer: 0 }, { steer: 0, use: true }]); assert.ok(g.karts[0].done && g.karts[1].done); assert.notEqual(g.karts[0].place, g.karts[1].place); assert.deepEqual(g.results().map((k) => k.place), [1, 2, 3, 4]); });
test('steering right goes right, steering left goes left', () => { for (const steer of [1, -1]) { const g = new Race(T, { help: false }); g.t = 0; for (let i = 0; i < 60; i++) g.step(DT, [{ steer }]); assert.equal(Math.sign(g.karts[0].lat - 0) || steer, steer); assert.equal(Math.sign(turn(T.h[g.karts[0].i] - g.karts[0].h)), steer); } });
test('the fence holds, whatever a child presses', () => { const g = new Race(T, { help: false, seed: 2 }); for (let i = 0; i < 60 * 60; i++) { g.step(DT, [{ steer: Math.sin(i / 90) > 0 ? 1 : -1, brake: i % 700 < 60, use: i % 50 === 0 }]); for (const k of g.karts) { assert.ok(Math.abs(k.lat) <= WALL + 0.6, `lat ${k.lat}`); assert.ok(Number.isFinite(k.x + k.z + k.v + k.h)); } } });
test('a banana slips, a shield saves', () => { const g = new Race(T, {}); g.t = 0; const k = g.karts[0]; g.slip(k); assert.ok(k.spin > 0); k.spin = k.safe = 0; k.shield = 5; g.slip(k); assert.equal(k.spin, 0); assert.equal(k.shield, 0); });
test('every gift can be used', () => { for (const item of ['turbo', 'banana', 'shield', 'ball']) { const g = new Race(T, {}); g.t = 0; const k = g.karts[0]; k.item = item; g.step(DT, [{ use: true }]); assert.equal(k.item, null); assert.ok(k.boost || k.shield || g.peels.length || g.balls.length); } });
test('driving backwards over the line does not count as a lap', () => { const g = new Race(T, { help: false }); g.t = 0; for (let i = 0; i < 600; i++) g.step(DT, [{ brake: true }]); assert.ok(g.karts[0].prog < 0); assert.equal(g.karts[0].lap, 0); });
