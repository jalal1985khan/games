// Duck Quack: a duck runs by itself and jumps when somebody quacks. No drawing and no microphone in here.
// One quack: a small jump. A second quack in the air: a longer one. A loud (or long) quack: the longest.
import { clamp, rand, Track, TRACKS } from './track.js';

export const PLACES = TRACKS.map((t) => ({ ...t, pts: t.pts.map(([x, z]) => [x, z, 0]) })); // flat: a jump has to look the same everywhere
export const LEVELS = { easy: { v: 8, len: [1.8, 4.6, 8.5], gap: 30 }, medium: { v: 10, len: [2.3, 5.6, 10], gap: 27 }, hard: { v: 12, len: [2.8, 6.4, 11], gap: 25 } };
export const SMALL = { a: 0.95, k: 0.316 }, MORE = { a: 0.85, k: 0.26 }, BIG = { a: 1.3, k: 0.18 }; // slope and pull per metre run, so a jump is equally long at any speed
export class Run {
  constructor(track, { level = 'easy', seed = 1, demo = false } = {}) { Object.assign(this, { track, level, L: LEVELS[level], r: rand(seed), demo, t: -3.2, s: 0, v: LEVELS[level].v, y: 0, dy: 0, k: 0, air: false, more: false, big: false, wish: 0, wet: null, safe: 0, lives: 3, corn: 0, jumps: 0, pressed: 0, over: false, endT: 0, events: [], ponds: [], food: [], at: 55, made: 0 }); this.grow(); }
  emit(type, more) { this.events.push({ type, ...more }); }
  grow() { // the road ahead: first one-quack ditches, then two, then a loud one, then anything
    while (this.at < this.s + 170) {
      const n = this.made++, need = n < 3 ? 1 : n < 5 ? 2 : n === 5 ? 3 : 1 + Math.floor(this.r() * 3), log = need === 1 && this.r() < 0.45, len = log ? 0.9 : this.L.len[need - 1], s = this.at;
      this.ponds.push({ s, len, need, log, top: log ? 0.7 : 0.05, cued: false, done: false });
      const high = [0, 1.5, 2.6, 4.2][need], N = [0, 3, 5, 7][need]; for (let i = 0; i < N; i++) { const p = (i + 0.5) / N; this.food.push({ s: s - 1.6 + (len + 3.2) * p, y: 0.7 + high * 4 * p * (1 - p) * 0.8, gone: false }); }
      const gap = this.L.gap + this.r() * 9; for (let i = 0; i < 3; i++) this.food.push({ s: s + len + gap * 0.62 + i * 1.7, y: 0.7, gone: false }); this.at = s + len + gap;
    }
    while (this.ponds.length && this.ponds[0].s + this.ponds[0].len < this.s - 25) this.ponds.shift(); while (this.food.length && this.food[0].s < this.s - 25) this.food.shift();
  }
  leap(j) { this.air = true; this.dy = Math.max(this.dy, j.a); this.k = j.k; }
  quack(loud = false) {
    if (this.over || this.endT || (this.t < 0 && !this.demo)) return; this.emit('quack', { loud }); if (this.wet) return;
    if (!this.air) { this.dy = 0; this.leap(loud ? BIG : SMALL); this.more = this.big = loud; this.jumps++; this.emit('jump', { loud }); }
    else if (loud && !this.big) { this.leap(BIG); this.more = this.big = true; this.emit('big'); } else if (!loud && !this.more) { this.leap(MORE); this.more = true; this.emit('more'); } else if (!loud) this.wish = 0.22; // a moment too early: jump on landing
  }
  step(dt, i = {}) {
    const was = this.t; this.t += dt; for (const n of [3, 2, 1]) if (was < -n && this.t >= -n) this.emit('count', { n }); if (was < 0 && this.t >= 0) this.emit('go');
    if (i.jump) { this.quack(); this.pressed = 0.0001; } if (this.pressed) { if (!i.hold) this.pressed = 0; else if ((this.pressed += dt) > 0.26) { this.pressed = 0; this.quack(true); } } // button: tap, tap tap, or hold
    if (this.endT) { this.endT += dt; if (this.endT > 1.8) this.over = true; return; }
    if (this.t < 0 && !this.demo) return; this.safe = Math.max(0, this.safe - dt); this.wish = Math.max(0, this.wish - dt);
    const top = this.L.v + (this.demo ? 0 : Math.min(5, this.s / 260)); this.v += clamp(top * (this.wet ? 0.6 : 1) - this.v, -30 * dt, 10 * dt); const ds = this.v * dt; this.s += ds;
    if (this.air) { this.y += this.dy * ds - this.k * ds * ds / 2; this.dy -= this.k * ds; if (this.y <= 0) { this.y = 0; this.dy = 0; this.air = false; this.emit('land'); } }
    if (this.wet && this.s > this.wet.s + this.wet.len + 0.3) { this.wet = null; this.safe = 1; }
    for (const p of this.ponds) {
      if (!p.cued && p.s - this.s < this.v * 1.7) { p.cued = true; this.emit('cue', { p }); }
      if (!p.done && this.s > p.s + p.len) { p.done = true; if (!p.hit) this.emit('clear', { p }); }
      if (!p.hit && !this.safe && !this.wet && this.s > p.s + 0.1 && this.s < p.s + p.len - 0.1 && this.y < p.top) { p.hit = true; this.wet = p; this.air = false; this.y = 0; this.dy = 0; if (!this.demo) this.lives--; this.emit(p.log ? 'trip' : 'splash', { p }); if (this.lives <= 0) { this.endT = dt; this.emit('end'); } }
    }
    if (this.wish && !this.air && !this.wet) { this.wish = 0; this.quack(); }
    for (const f of this.food) if (!f.gone && Math.abs(f.s - this.s) < 0.8 && Math.abs(f.y - 0.7 - this.y) < 1.5) { f.gone = true; this.corn++; this.emit('corn'); }
    this.grow();
  }
  // Somebody who quacks at the right moment: the duck behind the menu, and the tests
  bot() { const p = this.ponds.find((q) => !q.done && !q.hit); if (!p) return; const d = p.s - this.s; if (!this.air && d < 1.5 && d > 0) this.quack(p.need === 3); else if (this.air && p.need === 2 && !this.more && this.dy < 0.25) this.quack(); }
  stars() { return this.s > 1000 ? 3 : this.s > 500 ? 2 : this.s > 200 ? 1 : 0; }
}
export { Track };
