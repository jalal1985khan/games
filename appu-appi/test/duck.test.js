import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, Run, Track } from '../src/duck-rules.js';
import { Ears } from '../src/quacker.js';

const DT = 1 / 120, T = PLACES.map((p) => new Track(p));
for (const level of ['easy', 'medium', 'hard']) test(`${level}: quacking at the right moment clears everything for 2 km`, () => { for (let seed = 1; seed < 9; seed++) { const g = new Run(T[seed % 4], { level, seed }); let n = 0; while (g.s < 2000 && !g.over && n++ < 120 * 400) { g.bot(); g.step(DT); } assert.equal(g.lives, 3, `seed ${seed} at ${g.s}`); assert.equal(g.stars(), 3); assert.ok(g.corn > 100); } });
test('a silent duck gets wet three times and stops', () => { const g = new Run(T[0]); let n = 0; while (!g.over && n++ < 120 * 100) g.step(DT); assert.ok(g.over); assert.equal(g.lives, 0); });
const far = (f) => { const g = new Run(T[0]); g.t = 1; g.ponds = []; g.at = 1e9; const s = g.s; g.quack(f === 'loud'); let twice = f !== 'two'; do { g.step(DT); if (!twice && g.s - s > 2.5) { g.quack(); twice = true; } } while (g.air); return g.s - s; };
test('one quack is short, two are longer, a loud one is the longest', () => { const a = far('one'), b = far('two'), c = far('loud'); assert.ok(a > 5 && b > a + 3 && c > b + 2, `${a} ${b} ${c}`); });
test('button: a tap jumps small, holding makes it the big jump', () => { const g = new Run(T[0]); g.t = 1; g.step(DT, { jump: true, hold: true }); assert.ok(g.air && !g.big); for (let i = 0; i < 40; i++) g.step(DT, { hold: true }); assert.ok(g.big); });

const hear = (parts, e = new Ears()) => { const out = []; for (const [level, s] of parts) for (let t = 0; t < s; t += 1 / 60) { const q = e.feed(level * (0.9 + 0.2 * Math.abs(Math.sin(t * 90))), 1 / 60); if (q) out.push(q); } return out; }, still = [0.004, 0.6];
test('one quack, two quacks, a loud quack', () => { assert.deepEqual(hear([still, [0.1, 0.18], still]), ['quack']); assert.deepEqual(hear([still, [0.1, 0.16], [0.012, 0.1], [0.1, 0.16], still]), ['quack', 'quack']); const l = hear([still, [0.1, 0.05], [0.35, 0.3], still]); assert.deepEqual(l, ['quack', 'loud']); });
test('a long quack counts as loud too', () => assert.deepEqual(hear([still, [0.1, 0.7], still]), ['quack', 'loud']));
test('a noisy room does not quack, and a quack over it is still heard', () => { const e = new Ears(); hear([[0.03, 8]], e); assert.deepEqual(hear([[0.03, 5]], e), []); assert.deepEqual(hear([[0.14, 0.15], [0.03, 0.5]], e), ['quack']); });
test('learns a quiet voice: its shout is a shout, its quack is not', () => { const e = new Ears(); for (let i = 0; i < 8; i++) hear([still, [0.04, 0.15], still], e); assert.deepEqual(hear([still, [0.04, 0.15], still], e), ['quack']); assert.ok(hear([still, [0.12, 0.2], still], e).includes('loud')); });
test('learns a big voice: a normal quack is no longer a shout', () => { const e = new Ears(); for (let i = 0; i < 25; i++) hear([still, [0.25, 0.15], still], e); assert.deepEqual(hear([still, [0.24, 0.15], still], e), ['quack']); });
