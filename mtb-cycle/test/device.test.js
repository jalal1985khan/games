import test from 'node:test';
import assert from 'node:assert/strict';
Object.assign(globalThis, { location: { search: '?tv' }, innerHeight: 1080, devicePixelRatio: 1, matchMedia: () => ({ matches: false }) });
const { Quality } = await import('../src/device.js');
const play = (q, fps, seconds) => { for (let i = 0; i < seconds * 60; i++) { const f = fps(q.now.lines); q.sample(1 / f); } };

test('a TV with a slow processor keeps the sharper picture', () => {
  const q = new Quality(undefined, undefined, () => {}); play(q, () => 38, 30);
  assert.equal(q.now.lines, 720);
});
test('a TV with a slow graphics chip gets fewer lines', () => {
  const q = new Quality(undefined, undefined, () => {}); play(q, (l) => 26000 / l, 30);
  assert.ok(q.now.lines <= 540);
});
test('a strong TV climbs', () => {
  const q = new Quality(undefined, undefined, () => {}); play(q, () => 60, 60);
  assert.equal(q.now.lines, 1080);
});
