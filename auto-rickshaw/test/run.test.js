import test from 'node:test';
import assert from 'node:assert/strict';
import { JUMP, G, LANE, Run } from '../src/run.js';

const DT = 1 / 60;
// Drives like a careful player: looks ahead, picks an open lane, jumps what is low
function drive(seed, metres) {
  const run = new Run(seed); let guard = 0;
  while (run.s < metres && !run.over && guard++ < 60 * 600) {
    const near = (l, a, b) => run.things.filter((o) => !o.free && !o.gone && Math.abs(o.x - l * LANE) < 1.9 && o.s + o.len / 2 > run.s + a && o.s - o.len / 2 < run.s + b);
    const cost = (l) => {
      let c = Math.abs(l - run.lane) * 0.4;
      for (const o of near(l, -2, run.v * 1.25)) c += o.low ? 3 : 20;
      for (let m = Math.min(l, run.lane); m <= Math.max(l, run.lane); m++) if (m !== run.lane) for (const o of near(m, -2.5, run.v * 0.3)) c += 40;
      return c;
    };
    const best = [-1, 0, 1].sort((a, b) => cost(a) - cost(b))[0];
    if (best !== run.lane && Math.abs(run.x - run.lane * LANE) < 0.2) run.steer(Math.sign(best - run.lane));
    if (near(run.lane, 0, 40).some((o) => o.kind === 'cow')) run.horn();
    if (run.y === 0 && near(run.lane, 0, 1.6 + run.v * 0.2).some((o) => o.low)) run.jump();
    run.step(DT);
  }
  return run;
}

test('a careful driver can go far on many different roads', () => {
  const runs = Array.from({ length: 40 }, (_, i) => drive(i + 1, 4000)), done = runs.filter((r) => !r.over).length;
  assert.ok(done >= 34, `${done} of 40 reached 4 km`);
  assert.ok(runs.some((r) => r.trips > 0) && runs.every((r) => r.money > 0));
});

test('no row closes the road', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const run = new Run(seed); while (run.row < 6000) run.build();
    const solid = run.things.filter((o) => !o.free), rows = new Map();
    for (const o of solid) { const k = Math.round(o.kind === 'bus' ? o.s - 4 : o.s); rows.set(k, [...(rows.get(k) || []), o]); }
    for (const row of rows.values()) assert.ok(new Set(row.map((o) => o.lane)).size < 3 || row.some((o) => o.low), `seed ${seed}`);
  }
});

test('a jump clears the highest low obstacle', () => assert.ok((JUMP * JUMP) / (2 * G) > 0.95 + 0.2));

test('three hits end the run and a shield takes one', () => {
  const run = new Run(1); run.build = () => { run.row += 50; }; run.things = [];
  const wall = () => { run.safe = 0; run.put('car', 0, run.s + 1); run.step(DT); };
  run.step(DT); run.shield = true; wall(); assert.equal(run.lives, 3); assert.equal(run.shield, false);
  wall(); wall(); assert.equal(run.over, false); wall(); assert.equal(run.over, true);
});

test('the horn sends a cow off the road', () => {
  const run = new Run(1); run.build = () => { run.row += 50; }; run.things = []; run.v = 14;
  const cow = run.put('cow', 0, 30); run.horn(); for (let i = 0; i < 60; i++) run.step(DT);
  assert.ok(Math.abs(cow.x) > 4);
});

test('a passenger pays at the right stop', () => {
  const run = new Run(1); run.build = () => { run.row += 50; }; run.things = [];
  run.put('pickup', 0, 5, { len: 5, w: 2.2, h: 9, free: true }); for (let i = 0; i < 90; i++) run.step(DT); assert.ok(run.passenger);
  run.passenger.placed = run.put('drop', 0, run.s + 5, { len: 6, w: 2.2, h: 9, free: true }); for (let i = 0; i < 90; i++) run.step(DT);
  assert.equal(run.trips, 1); assert.equal(run.money, 30); assert.equal(run.passenger, null);
});

test('two players get the same road, whatever each of them does', () => {
  const A = new Run(8, true), B = new Run(8, true), road = (r) => r.map((o) => `${o.kind} ${o.lane} ${Math.round(o.kind === 'bus' ? 0 : o.s)}`), a = [], b = [];
  for (const [run, list] of [[A, a], [B, b]]) { const put = run.put.bind(run); run.put = (...m) => { const o = put(...m); if (!o.free) list.push({ ...o }); return o; }; }
  for (let i = 0; i < 60 * 100; i++) { if (i % 40 === 0) A.steer(i % 80 ? 1 : -1); if (i % 25 === 0) A.horn(); A.step(DT); B.step(DT); }
  const n = Math.min(a.length, b.length); assert.ok(n > 80); assert.deepEqual(road(a).slice(0, n), road(b).slice(0, n));
});
test('with two players a crash costs money, nobody drops out, and the time ends it', () => {
  const run = new Run(1, true); run.build = () => { run.row += 50; }; run.step(DT); run.money = 25; for (let i = 0; i < 5; i++) { run.safe = 0; run.put('car', 0, run.s + 1); run.step(DT); }
  assert.equal(run.money, 0); assert.equal(run.lives, 3); assert.equal(run.over, false); for (let i = 0; i < 121 * 60; i++) run.step(DT); assert.equal(run.over, true);
});
