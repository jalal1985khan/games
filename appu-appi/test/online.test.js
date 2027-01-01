import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, Track } from '../src/track.js';
import { Race } from '../src/race.js';
import { memory, room } from '../../mtb-cycle/server/room.js';

// Two devices with a slow, lossy line between them
function pair({ delay = 0.08, loss = 0.05, seconds = 200, cut = 1e9, input = () => ({}) } = {}) {
  const T = new Track(TRACKS[0]), A = new Race(T, { drivers: [0, 1], seed: 4, remote: [1] }), B = new Race(T, { drivers: [0, 1], seed: 4, remote: [0, 2, 3] }), post = [], DT = 1 / 60; let worst = 0, sum = 0, n = 0, r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let t = 0, i = 0; t < seconds && !(A.over && (B.over || t > cut)); t += DT, i++) {
    if (t < cut) { for (const [from, to] of [[A, B], [B, A]]) { if (from.t > 0 && i % 3 === 0 && rnd() > loss) { const m = JSON.parse(JSON.stringify(from.state())); post.push([t + delay * (0.7 + rnd() * 0.6), () => to.hear(m)]); } for (const m of from.out.splice(0)) post.push([t + delay, () => to.told(JSON.parse(JSON.stringify(m)))]); }
      for (let j = post.length - 1; j >= 0; j--) if (post[j][0] <= t) post.splice(j, 1)[0][1](); }
    else if (A.out) A.alone();
    A.step(DT, [input(A, 0, t), {}]); if (t < cut) B.step(DT, [{}, input(B, 1, t)]);
    if (A.t > 3 && t < cut && !A.over && !B.over) for (const k of [0, 1, 2, 3]) { const d = Math.hypot(A.karts[k].x - B.karts[k].x, A.karts[k].z - B.karts[k].z); worst = Math.max(worst, d); sum += d; n++; }
  }
  return { A, B, worst, mean: sum / n };
}
const wild = (g, me, t) => ({ steer: Math.sin(t * (1.3 + me)) * 0.7, use: Math.floor(t * 3) % 5 === 0 });
test('both devices see the same race', () => { const { A, B, mean } = pair({ input: wild }); assert.ok(A.over && B.over); assert.ok(mean < 1, `karts are ${mean} m apart on average`); for (const k of [0, 1]) { assert.ok(Math.abs(A.karts[k].time - B.karts[k].time) < 0.002); assert.ok(Math.abs(A.karts[k].coins - B.karts[k].coins) < 3); } assert.equal(A.karts[0].time < A.karts[1].time, B.karts[0].time < B.karts[1].time); });
test('a banana dropped on one device lies on the other one too, and is gone on both after a hit', () => {
  const T = new Track(TRACKS[0]), o = { drivers: [0, 1], seed: 1 }, A = new Race(T, { ...o, remote: [1] }), B = new Race(T, { ...o, remote: [0, 2, 3] }); A.t = B.t = 1; A.karts[0].item = 'banana'; A.use(A.karts[0]); for (const m of A.out.splice(0)) B.told(m); assert.equal(B.peels.length, 1); assert.equal(B.peels[0].id, A.peels[0].id);
  const p = B.peels[0], k = B.karts[1]; p.age = 1; Object.assign(k, { x: p.x, z: p.z }); B.things(1 / 60); assert.ok(k.spin > 0); for (const m of B.out.splice(0)) A.told(m); A.things(1 / 60); assert.equal(A.peels.length, 0);
});
test('when the other device is gone, the race can still be finished', () => { const { A } = pair({ cut: 30 }); assert.ok(A.over); assert.ok(A.karts[0].done); assert.equal(A.out, null); });
test('rubbish from the line changes nothing', () => { const A = new Race(new Track(TRACKS[0]), { drivers: [0, 1], remote: [1] }); A.t = 5; const was = { ...A.karts[1] }; for (const m of [[NaN], [5, [1, 2]], [5, [9, ...Array(12).fill(0)]], [5, [1, ...Array(12).fill('x')]], [5, [0, ...Array(12).fill(1)]]]) A.hear(m); A.told(['drop', 'a', 'banana', 77, 1, 1]); A.told(['x']); assert.deepEqual({ ...A.karts[1] }, was); assert.equal(A.peels.length, 0); });

const sdp = 'v=0\r\nhello';
test('rooms: make, join, answer, only once', async () => {
  const m = memory(), [c, r] = await room({ a: 'make', v: 1, offer: sdp }, m); assert.equal(c, 200); assert.match(r.code, /^\d{4}$/);
  assert.equal((await room({ a: 'join', v: 1, code: r.code }, m))[1].offer, sdp); assert.equal((await room({ a: 'join', v: 2, code: r.code }, m))[1].error, 'version'); assert.equal((await room({ a: 'wait', ...r }, m))[1].answer, null);
  assert.equal((await room({ a: 'wait', code: r.code, key: 'x' }, m))[0], 404); assert.equal((await room({ a: 'answer', code: r.code, answer: sdp }, m))[0], 200); assert.equal((await room({ a: 'answer', code: r.code, answer: sdp }, m))[0], 409); assert.equal((await room({ a: 'join', v: 1, code: r.code }, m))[1].error, 'full');
  assert.equal((await room({ a: 'wait', ...r }, m))[1].answer, sdp); assert.equal((await room({ a: 'join', v: 1, code: r.code }, m))[0], 404);
});
test('rooms: bad requests are refused', async () => { const m = memory(); for (const b of [null, {}, { a: 'make', v: 1, offer: 'x' }, { a: 'make', v: 1, offer: { $gt: '' } }, { a: 'join', code: { $gt: '' } }, { a: 'join', code: '12' }, { a: 'x', code: '1234' }]) assert.equal((await room(b, m))[0], 400); });
