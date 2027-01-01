// The rules of the race: driving, rivals, gifts and places. No drawing, so it can be tested.
import { W, WALL, clamp, mod, rand, turn } from './track.js';

export const LAPS = 3, TOP = 21, ITEMS = ['turbo', 'banana', 'shield', 'ball'], LEVELS = { easy: 0.89, medium: 0.97, hard: 1.04 };
const near = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < r * r;

export class Race {
  // drivers: which of the four racers people drive, e.g. [0] or [0, 1]
  // remote: racers that are steered on another device. Each device decides what happens to its own racers and tells the other one.
  constructor(track, { drivers = [0], level = 'easy', help = true, seed = 1, laps = LAPS, remote = [] } = {}) {
    Object.assign(this, { track, level, help, laps, demo: !drivers.length, t: -3.6, over: false, endT: 0, lateT: 0, events: [], out: remote.length ? [] : null, tag: remote.join(''), made: 0 }); this.r = rand(seed);
    const grid = [...[0, 1, 2, 3].filter((w) => !drivers.includes(w)), ...drivers]; // people start behind the rivals: more to overtake
    this.karts = [0, 1, 2, 3].map((who) => {
      const place = grid.indexOf(who), s = -5 - Math.floor(place / 2) * 5 - (place % 2) * 1.5, p = track.at(s, place % 2 ? 2.4 : -2.4);
      return { who, net: remote.includes(who), heard: -1e9, player: drivers.indexOf(who), x: p.x, y: p.y, z: p.z, h: p.h, go: p.h, v: 0, st: 0, i: p.i, lat: place % 2 ? 2.4 : -2.4, s: mod(s, track.length), prog: s, item: null, wait: 0, boost: 0, shield: 0, spin: 0, safe: 0, coins: 0, done: false, time: 0, place: place + 1, off: false, line: this.r() * 6, skill: (this.r() - 0.5) * 0.03, lap: 0 };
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
    for (const k of this.karts) if (k.net) this.follow(k, dt); else this.drive(k, k.player >= 0 && !k.done ? inputs[k.player] || {} : this.think(k, dt), dt);
    this.bump(dt); this.things(dt); this.rank();
    if (this.out && this.karts.some((k) => k.player >= 0 && k.done)) this.lateT += dt; // online nobody waits for ever
    if (!this.over && !this.demo && (this.lateT > 40 || this.karts.every((k) => k.player < 0 || k.done)) && (this.endT += dt) > 2.6) { this.over = true; this.emit('over'); }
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
      const o = (1.7 - d) / 2, x = dx / d, z = dz / d; const m = (p.v + q.v) / 2; for (const [k, e] of [[p, -1], [q, 1]]) if (!k.net) { k.x += e * x * o; k.z += e * z * o; k.v += (m - k.v) * 7 * dt; this.settle(k, dt); }
      if ((p.player >= 0 || q.player >= 0) && !(this.bumpT > this.t)) { this.bumpT = this.t + 0.5; this.emit('bump', p.player >= 0 ? p : q); }
    }
  }
  things(dt) {
    const T = this.track;
    for (const k of this.karts) {
      for (const g of this.gifts) if (g.gone <= 0 && near(k, g, 1.8)) { g.gone = 4; if (!k.item && !k.done && !k.net) { k.item = this.pick(k); k.wait = 0.8 + this.r() * 3; this.emit('gift', k); } }
      for (const c of this.coins) if (c.gone <= 0 && near(k, c, 1.6)) { c.gone = 9; if (!k.net) { k.coins++; this.emit('coin', k); } }
      if (k.net) continue;
      for (const p of this.pads) if (near(k, p, 2.1) && k.boost < 0.7) { k.boost = 1; this.emit('pad', k); }
      for (const p of this.peels) if (!p.dead && p.age > 0.4 && near(k, p, 1.35)) { p.dead = true; this.tell('hit', p.id); this.slip(k); }
    }
    for (const p of this.peels) p.age += dt; this.peels = this.peels.filter((p) => !p.dead);
    for (const b of this.balls) { // rolls along the road and aims at the next kart in front
      b.age += dt; b.s += 36 * dt; let aim = null, gap = 40; for (const k of this.karts) if (k !== b.from && !k.done) { const d = mod(k.s - b.s, T.length); if (d < gap) { gap = d; aim = k; } }
      if (aim) b.lat += clamp(aim.lat - b.lat, -9 * dt, 9 * dt); Object.assign(b, T.at(b.s, b.lat)); b.s = mod(b.s, T.length);
      for (const k of this.karts) if (!b.dead && !k.net && k !== b.from && near(k, b, 1.6)) { b.dead = true; this.tell('hit', b.id); this.slip(k); } if (b.age > 5) b.dead = true;
    }
    this.balls = this.balls.filter((b) => !b.dead);
  }
  pick(k) { const q = this.r(); return k.place === 1 ? (q < 0.5 ? 'banana' : q < 0.85 ? 'shield' : 'turbo') : k.place === 4 ? (q < 0.6 ? 'turbo' : q < 0.9 ? 'ball' : 'shield') : ITEMS[Math.floor(q * 4)]; }
  use(k) {
    const it = k.item; k.item = null; this.emit('use', k, { item: it });
    if (it === 'turbo') k.boost = 1.8; else if (it === 'shield') k.shield = 7; else { const id = this.tag + '-' + this.made++, s = it === 'banana' ? k.s - 2.6 : k.s + 2; this.tell('drop', id, it, k.who, s, k.lat); this.drop(id, it, k.who, s, k.lat); }
  }
  drop(id, it, who, s, lat, age = 0) {
    const o = { ...this.track.at(s, lat), id, s: mod(s, this.track.length), lat, age };
    if (it === 'banana') { this.peels.push(o); if (this.peels.length > 12) this.peels.shift(); } else this.balls.push({ ...o, from: this.karts[who] });
  }
  // ---- online: what goes to the other device and what comes from it
  tell(...m) { this.out?.push(m); }
  told([type, id, it, who, s, lat]) {
    if (type === 'hit') { for (const o of [...this.peels, ...this.balls]) if (o.id === id) o.dead = true; }
    else if (type === 'drop' && this.karts[who]?.net && Number.isFinite(s) && Number.isFinite(lat)) { this.emit('use', this.karts[who], { item: it }); this.drop(String(id), it === 'banana' ? 'banana' : 'ball', who, s, clamp(lat, -WALL, WALL)); }
  }
  state() { const r = (v) => Math.round(v * 1000) / 1000; return [r(this.t), ...this.karts.filter((k) => !k.net).map((k) => [k.who, ...[k.x, k.z, k.h, k.go, k.v, k.st, k.prog, k.boost, k.shield, k.spin, k.done ? k.time : 0].map(r), k.coins])]; }
  hear([t, ...list]) {
    if (!Number.isFinite(t)) return;
    for (const m of list) {
      const k = this.karts[m[0]]; if (!k?.net || t <= k.heard || m.length !== 13 || !m.every(Number.isFinite)) continue;
      const [, x, z, h, go, v, st, prog, boost, shield, spin, time, coins] = m, r = { x, z, h, go, v, st, prog }; k.heard = t;
      for (let a = clamp(this.t - t, 0, 0.4); a > 0; a -= 1 / 60) this.roll(r, Math.min(a, 1 / 60)); // where it must be by now
      const far = Math.hypot(k.x - r.x, k.z - r.z) > 14; k.ex = far ? 0 : k.x - r.x; k.ez = far ? 0 : k.z - r.z; k.eh = far ? 0 : turn(k.h - r.h); k.real = r; if (far) k.i = undefined;
      if (spin > 0.3 && !k.spin) this.emit('slip', k); Object.assign(k, { boost, shield, spin, coins }); if (time > 0 && !k.done) { k.done = true; k.time = time; this.emit('finish', k); }
    }
  }
  roll(r, dt) { r.h = turn(r.h - r.st * 1.85 * clamp(r.v / 8, -1, 1) * dt); r.go = turn(r.go + turn(r.h - r.go) * Math.min(1, dt * 7)); r.x += Math.sin(r.go) * r.v * dt; r.z += Math.cos(r.go) * r.v * dt; r.prog += r.v * dt; }
  follow(k, dt) { // a racer from the other device: rolls on between two messages, small corrections fade in
    for (const q of ['boost', 'shield', 'spin']) if (k[q] > 0) k[q] = Math.max(0, k[q] - dt); const r = k.real; if (!r) return;
    if (this.t - k.heard > 0.5) r.v *= Math.exp(-3 * dt); this.roll(r, dt); const e = Math.exp(-9 * dt); k.ex *= e; k.ez *= e; k.eh *= e;
    k.x = r.x + k.ex; k.z = r.z + k.ez; k.h = turn(r.h + k.eh); k.go = r.go; k.v = r.v; k.st = r.st; k.prog = r.prog; k.lap = Math.max(k.lap, Math.floor(k.prog / this.track.length));
    const f = this.track.find(k.x, k.z, k.i); if (Math.abs(f.lat) > WALL) { const p = this.track.at(f.s, Math.sign(f.lat) * WALL); k.x = p.x; k.z = p.z; f.lat = Math.sign(f.lat) * WALL; } k.s = f.s; k.i = f.i; k.lat = f.lat; k.y = f.y; k.off = Math.abs(k.lat) > W + 0.4;
  }
  alone() { for (const k of this.karts) if (k.net) { k.net = false; k.player = -1; k.i = this.track.find(k.x, k.z).i; } this.out = null; this.lateT = 0; } // the other device is gone: the computer drives on
  slip(k) { if (k.safe || k.done) return; if (k.shield) { k.shield = 0; k.safe = 1; this.emit('saved', k); return; } k.spin = 1.1; k.boost = 0; k.safe = 2.6; this.emit('slip', k); }
  rank() { [...this.karts].sort((a, b) => (a.done && b.done ? a.time - b.time : a.done ? -1 : b.done ? 1 : b.prog - a.prog)).forEach((k, i) => { k.place = i + 1; }); }
  results() { return [...this.karts].sort((a, b) => a.place - b.place); }
}
