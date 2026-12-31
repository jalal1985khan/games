// The rules of the race: driving, rivals, gifts and places. No drawing, so it can be tested.
import { W, WALL, clamp, mod, rand, turn } from './track.js';

export const LAPS = 3, TOP = 21, ITEMS = ['turbo', 'banana', 'shield', 'ball'], LEVELS = { easy: 0.89, medium: 0.97, hard: 1.04 };
const near = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < r * r;

export class Race {
  // drivers: which of the four racers people drive, e.g. [0] or [0, 1]
  constructor(track, { drivers = [0], level = 'easy', help = true, seed = 1, laps = LAPS } = {}) {
    Object.assign(this, { track, level, help, laps, demo: !drivers.length, t: -3.6, over: false, endT: 0, events: [] }); this.r = rand(seed);
    const grid = [...[0, 1, 2, 3].filter((w) => !drivers.includes(w)), ...drivers]; // people start behind the rivals: more to overtake
    this.karts = [0, 1, 2, 3].map((who) => {
      const place = grid.indexOf(who), s = -5 - Math.floor(place / 2) * 5 - (place % 2) * 1.5, p = track.at(s, place % 2 ? 2.4 : -2.4);
      return { who, player: drivers.indexOf(who), x: p.x, y: p.y, z: p.z, h: p.h, go: p.h, v: 0, st: 0, i: p.i, lat: place % 2 ? 2.4 : -2.4, s: mod(s, track.length), prog: s, item: null, wait: 0, boost: 0, shield: 0, spin: 0, safe: 0, coins: 0, done: false, time: 0, place: place + 1, off: false, line: this.r() * 6, skill: (this.r() - 0.5) * 0.03, lap: 0 };
    });
    const L = track.length, put = (s, lat, more) => { const p = track.at(s, lat); return { ...p, s: mod(s, L), lat, gone: 0, ...more }; };
    this.gifts = [0.17, 0.45, 0.73].flatMap((f) => [-4.4, -1.5, 1.5, 4.4].map((lat) => put(f * L, lat)));
    this.coins = [0.06, 0.28, 0.56, 0.84].flatMap((f, k) => Array.from({ length: 7 }, (_, i) => put(f * L + i * 3, (k % 2 ? 1 : -1) * (3.2 - Math.abs(i - 3) * 0.5))));
    this.pads = [0.11, 0.36, 0.64, 0.91].map((f, k) => put(f * L, k % 2 ? -2.6 : 2.6));
    this.peels = []; this.balls = [];
  }
  emit(type, k, more) { this.events.push({ type, k, ...more }); }
  // inputs: one per person: { steer: -1 left to 1 right, brake, use }
  step(dt, inputs = []) {
    const before = this.t; this.t += dt;
    for (const n of [3, 2, 1]) if (before < -n && this.t >= -n) this.emit('count', null, { n }); if (before < 0 && this.t >= 0) this.emit('go');
    for (const g of [...this.gifts, ...this.coins]) if (g.gone > 0) g.gone -= dt;
    if (this.t < 0) return;
    for (const k of this.karts) this.drive(k, k.player >= 0 && !k.done ? inputs[k.player] || {} : this.think(k, dt), dt);
    this.bump(dt); this.things(dt); this.rank();
    if (!this.over && !this.demo && this.karts.every((k) => k.player < 0 || k.done) && (this.endT += dt) > 2.6) { this.over = true; this.emit('over'); }
  }
  // Steering that would bring this kart along the road
  guide(k, lat) { const T = this.track, a = T.at(k.s + 5 + k.v * 0.42, lat); return clamp(-turn(Math.atan2(a.x - k.x, a.z - k.z) - k.h) * 2.4, -1, 1); }
  think(k, dt) {
    let lat = Math.sin(this.t * 0.35 + k.line) * 3.4; for (const p of this.peels) { const d = mod(p.s - k.s, this.track.length); if (d < 16 && Math.abs(p.lat - lat) < 1.8) lat = p.lat + (p.lat > 0 ? -3 : 3); }
    let use = false; if (k.item && (k.wait -= dt) <= 0) use = true;
    return { steer: this.guide(k, lat), brake: false, use };
  }
  pace(k) {
    if (k.done) return 0.55; if (k.player >= 0) return 1;
    let best = -1e9; for (const o of this.karts) if (o.player >= 0) best = Math.max(best, o.prog); // rivals wait a little and catch up a little
    return LEVELS[this.level] + k.skill + clamp((best - k.prog) / 260, -0.12, 0.08);
  }
  drive(k, inp, dt) {
    const T = this.track; for (const q of ['boost', 'shield', 'spin', 'safe']) if (k[q] > 0) k[q] = Math.max(0, k[q] - dt);
    const own = clamp(inp.steer || 0, -1, 1); let want = own; if (k.player >= 0 && this.help && !k.done) want = clamp(own + this.guide(k, clamp(k.lat, -3.6, 3.6)) * (1 - Math.abs(own)) * 0.95, -1, 1);
    k.st += clamp(want - k.st, -7 * dt, 7 * dt); k.braking = !!inp.brake;
    k.off = Math.abs(k.lat) > W + 0.4;
    let top = TOP * this.pace(k) * (k.off && !k.boost ? 0.55 : 1) * (1 - 0.1 * Math.abs(k.st)) + Math.min(k.coins, 15) * 0.05; if (k.boost) top = TOP * 1.45;
    if (k.spin) { k.v += (4 - k.v) * Math.min(1, dt * 3); } else if (inp.brake) k.v = Math.max(-5, k.v - 26 * dt); else if (k.v < top) k.v = Math.min(top, k.v + (k.boost ? 26 : 11) * dt); else k.v = Math.max(top, k.v - 15 * dt);
    if (!k.spin) k.h = turn(k.h - k.st * 1.85 * clamp(k.v / 8, -1, 1) * dt);
    k.go = turn(k.go + turn(k.h - k.go) * Math.min(1, dt * 7)); // the kart slides a little behind its nose
    k.x += Math.sin(k.go) * k.v * dt; k.z += Math.cos(k.go) * k.v * dt; this.settle(k, dt);
    if (inp.use && k.item && !k.spin && !k.done) this.use(k);
    if (!k.done && k.prog >= this.laps * T.length) { k.done = true; k.time = this.t; this.emit('finish', k); }
    const lap = Math.floor(k.prog / T.length); if (lap > k.lap) { k.lap = lap; if (!k.done && lap > 0) this.emit('lap', k, { lap }); }
  }
  // Find the kart on the track again, and keep it inside the fence
  settle(k, dt) {
    const T = this.track, q = dt * 60; let f = T.find(k.x, k.z, k.i);
    if (Math.abs(f.lat) > WALL) { const p = T.at(f.s, Math.sign(f.lat) * WALL), e = turn(f.h - k.go); k.x = p.x; k.z = p.z; k.go = turn(k.go + e * 0.25 * q); k.h = turn(k.h + turn(f.h - k.h) * 0.12 * q); if (k.v > 9) k.v *= 0.965 ** q; if (!k.hit) this.emit('wall', k); k.hit = 0.4; f = T.find(k.x, k.z, f.i); }
    k.hit = Math.max(0, (k.hit || 0) - dt); let d = f.s - k.s; if (d > T.length / 2) d -= T.length; else if (d < -T.length / 2) d += T.length;
    k.prog += d; k.s = f.s; k.i = f.i; k.lat = f.lat; k.y = f.y;
  }
  bump(dt) {
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
      const p = this.karts[a], q = this.karts[b], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 0.01; if (d > 1.7) continue;
      const o = (1.7 - d) / 2, x = dx / d, z = dz / d; p.x -= x * o; p.z -= z * o; q.x += x * o; q.z += z * o; const m = (p.v + q.v) / 2; p.v += (m - p.v) * 7 * dt; q.v += (m - q.v) * 7 * dt; this.settle(p, dt); this.settle(q, dt);
      if ((p.player >= 0 || q.player >= 0) && !(this.bumpT > this.t)) { this.bumpT = this.t + 0.5; this.emit('bump', p.player >= 0 ? p : q); }
    }
  }
  things(dt) {
    const T = this.track;
    for (const k of this.karts) {
      for (const g of this.gifts) if (g.gone <= 0 && near(k, g, 1.8)) { g.gone = 4; if (!k.item && !k.done) { k.item = this.pick(k); k.wait = 0.8 + this.r() * 3; this.emit('gift', k); } }
      for (const c of this.coins) if (c.gone <= 0 && near(k, c, 1.6)) { c.gone = 9; k.coins++; this.emit('coin', k); }
      for (const p of this.pads) if (near(k, p, 2.1) && k.boost < 0.7) { k.boost = 1; this.emit('pad', k); }
      for (const p of this.peels) if (!p.dead && p.age > 0.4 && near(k, p, 1.35)) { p.dead = true; this.slip(k); }
    }
    for (const p of this.peels) p.age += dt; this.peels = this.peels.filter((p) => !p.dead);
    for (const b of this.balls) { // rolls along the road and aims at the next kart in front
      b.age += dt; b.s += 36 * dt; let aim = null, gap = 40; for (const k of this.karts) if (k !== b.from && !k.done) { const d = mod(k.s - b.s, T.length); if (d < gap) { gap = d; aim = k; } }
      if (aim) b.lat += clamp(aim.lat - b.lat, -9 * dt, 9 * dt); Object.assign(b, T.at(b.s, b.lat)); b.s = mod(b.s, T.length);
      for (const k of this.karts) if (!b.dead && k !== b.from && near(k, b, 1.6)) { b.dead = true; this.slip(k); } if (b.age > 5) b.dead = true;
    }
    this.balls = this.balls.filter((b) => !b.dead);
  }
  pick(k) { const q = this.r(); return k.place === 1 ? (q < 0.5 ? 'banana' : q < 0.85 ? 'shield' : 'turbo') : k.place === 4 ? (q < 0.6 ? 'turbo' : q < 0.9 ? 'ball' : 'shield') : ITEMS[Math.floor(q * 4)]; }
  use(k) {
    const it = k.item; k.item = null; this.emit('use', k, { item: it });
    if (it === 'turbo') k.boost = 1.8; else if (it === 'shield') k.shield = 7; else if (it === 'banana') { const s = k.s - 2.6; this.peels.push({ ...this.track.at(s, k.lat), s: mod(s, this.track.length), lat: k.lat, age: 0 }); if (this.peels.length > 12) this.peels.shift(); } else this.balls.push({ ...this.track.at(k.s + 2, k.lat), s: k.s + 2, lat: k.lat, from: k, age: 0 });
  }
  slip(k) { if (k.safe || k.done) return; if (k.shield) { k.shield = 0; k.safe = 1; this.emit('saved', k); return; } k.spin = 1.1; k.boost = 0; k.safe = 2.6; this.emit('slip', k); }
  rank() { [...this.karts].sort((a, b) => (a.done && b.done ? a.time - b.time : a.done ? -1 : b.done ? 1 : b.prog - a.prog)).forEach((k, i) => { k.place = i + 1; }); }
  results() { return [...this.karts].sort((a, b) => a.place - b.place); }
}
