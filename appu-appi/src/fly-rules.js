// Udaan: flying through rings. No drawing in here. A plane follows the river; people steer it left, right, up and down in the air above it.
import { clamp, rand, Track } from './track.js';

export const SPEED = 17, WIDE = 10, LOW = 4.5, HIGH = 19, LEVELS = { easy: { ring: 3.1, bad: 0.55 }, medium: { ring: 2.6, bad: 1 }, hard: { ring: 2.15, bad: 1.6 } };
export const SKIES = [
  { id: 'park', name: 'Green Valley', pts: [[0, -76, 0], [56, -70, 0], [86, -26, 0], [66, 26, 0], [84, 66, 0], [36, 92, 0], [-8, 62, 0], [-52, 84, 0], [-90, 46, 0], [-62, 2, 0], [-88, -44, 0], [-46, -78, 0]] },
  { id: 'gali', name: 'Bengaluru Sky', pts: [[0, -88, 0], [60, -80, 0], [92, -34, 0], [52, 2, 0], [88, 44, 0], [54, 90, 0], [-4, 74, 0], [-50, 94, 0], [-92, 52, 0], [-52, 10, 0], [-92, -36, 0], [-54, -84, 0]] },
  { id: 'school', name: 'Kite Festival', pts: [[0, -80, 0], [50, -88, 0], [92, -52, 0], [70, 0, 0], [92, 50, 0], [44, 84, 0], [2, 50, 0], [-40, 86, 0], [-90, 60, 0], [-72, 6, 0], [-94, -46, 0], [-48, -72, 0]] },
  { id: 'candy', name: 'Candy Clouds', pts: [[0, -86, 0], [54, -74, 0], [94, -40, 0], [58, 4, 0], [94, 52, 0], [44, 92, 0], [4, 56, 0], [-46, 90, 0], [-94, 40, 0], [-50, 0, 0], [-90, -48, 0], [-50, -88, 0]] },
];
const NOTES = 24; // metres between two rings
export class Flight {
  constructor(track, { drivers = [0], level = 'easy', seed = 1, laps = 2 } = {}) {
    const L = LEVELS[level], r = rand(seed); Object.assign(this, { track, level, size: L.ring, t: -3.2, s: 0, v: SPEED, over: false, endT: 0, demo: !drivers.length, events: [], end: laps * track.length, rush: 0 });
    this.men = drivers.map((who, i) => ({ who, player: i, x: drivers.length > 1 ? (i ? 3 : -3) : 0, y: 9, vx: 0, vy: 0, dizzy: 0, safe: 0, shield: 0, stars: 0, rings: 0, chain: 0, best: 0 }));
    this.rings = []; this.stars = []; this.bad = []; this.gifts = []; let x = 0, y = 9; const many = Math.floor((this.end - 90) / NOTES);
    for (let i = 0; i < many; i++) { const s = 60 + i * NOTES; const nx = clamp(x + (r() - 0.5) * 13, -WIDE + 3, WIDE - 3), ny = clamp(y + (r() - 0.5) * 9, LOW + 3, HIGH - 3); if (i % 7 !== 6) this.rings.push({ s, x: nx, y: ny, gold: i % 9 === 4, hit: 0, gone: false }); else this.gifts.push({ s, x: nx, y: ny, kind: r() < 0.5 ? 'shield' : 'magnet', gone: false });
      if (i && r() < 0.75) for (let q = 1; q <= 3; q++) { const t = q / 4, e = t * t * (3 - 2 * t); this.stars.push({ s: s - NOTES + NOTES * t, x: x + (nx - x) * e, y: y + (ny - y) * e, gone: false }); } // a trail of stars leads from ring to ring
      if (i > 2 && r() < 0.5 * L.bad) for (let q = 0; q < (r() < L.bad - 0.8 ? 2 : 1); q++) for (let t = 0; t < 20; t++) { const bx = (r() * 2 - 1) * WIDE, by = LOW + 1 + r() * (HIGH - LOW - 2), at = s - NOTES / 2; if (Math.hypot(bx - (x + nx) / 2, by - (y + ny) / 2) < 5.6 || this.bad.some((b) => Math.abs(b.s - at) < 8 && Math.hypot(b.x - bx, b.y - by) < 4)) continue; const k = r(); this.bad.push({ s: at, x: bx, y: by, x0: bx, ph: r() * 6, kind: k < 0.4 ? 'balloon' : k < 0.7 ? 'cloud' : 'bird', gone: false }); break; }
      x = nx; y = ny; }
    this.total = this.rings.length;
  }
  emit(type, m, more) { this.events.push({ type, m, ...more }); }
  step(dt, inputs = []) {
    const was = this.t; this.t += dt; for (const n of [3, 2, 1]) if (was < -n && this.t >= -n) this.emit('count', null, { n }); if (was < 0 && this.t >= 0) this.emit('go');
    this.rush = Math.max(0, this.rush - dt); const top = this.s >= this.end ? 9 : SPEED * (this.rush ? 1.4 : 1) * (this.men.length && this.men.every((m) => m.dizzy) ? 0.6 : 1); this.v += clamp(top - this.v, -20 * dt, 14 * dt); if (this.t > 0 || this.demo) this.s += this.v * dt; const s = this.s;
    for (const b of this.bad) if (b.kind === 'bird') b.x = b.x0 + Math.sin(this.t * 1.3 + b.ph) * 1.6;
    for (const m of this.men) {
      for (const k of ['dizzy', 'safe', 'shield', 'magnet']) if (m[k] > 0) m[k] = Math.max(0, m[k] - dt);
      const i = this.s >= this.end ? { x: clamp(-m.x / 3, -1, 1), y: clamp((9 - m.y) / 3, -1, 1) } : inputs[m.player] || {}, d = m.dizzy ? 0.25 : 1, k = Math.min(1, dt * 5.5); m.vx += (clamp(i.x || 0, -1, 1) * 12.5 * d - m.vx) * k; m.vy += (clamp(i.y || 0, -1, 1) * 10.5 * d - m.vy) * k; m.x += m.vx * dt; m.y += m.vy * dt;
      if (Math.abs(m.x) > WIDE) { m.x = Math.sign(m.x) * WIDE; m.vx = 0; } if (m.y < LOW || m.y > HIGH) { m.y = clamp(m.y, LOW, HIGH); m.vy = 0; }
      for (const o of this.stars) if (!o.gone && Math.abs(o.s - s) < 1.6 && Math.hypot(o.x - m.x, o.y - m.y) < (m.magnet ? 6.5 : 1.7)) { o.gone = true; m.stars++; this.emit('star', m, { o }); }
      for (const o of this.gifts) if (!o.gone && Math.abs(o.s - s) < 1.6 && Math.hypot(o.x - m.x, o.y - m.y) < 2.2) { o.gone = true; m[o.kind] = 9; this.emit('gift', m, { o }); }
      if (!m.safe) for (const b of this.bad) if (!b.gone && Math.abs(b.s - s) < 1.5 && Math.hypot(b.x - m.x, (b.y - m.y) * 1.1) < (b.kind === 'bird' ? 1.5 : 2.1)) { m.safe = 2.2; if (m.shield) { m.shield = 0; this.emit('saved', m); } else { m.dizzy = 1; m.chain = 0; const lose = Math.min(3, m.stars); m.stars -= lose; this.emit('bump', m, { b, lose }); } }
    }
    if (this.men.length === 2) { const [a, b] = this.men, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01; if (d < 2.6) { const o = (2.6 - d) / 2; a.x -= dx / d * o; a.y -= dy / d * o; b.x += dx / d * o; b.y += dy / d * o; } } // planes push each other softly
    for (const o of this.rings) if (!o.gone && o.s <= s) { o.gone = true; let hit = false; for (const m of this.men) if (Math.hypot(o.x - m.x, o.y - m.y) < this.size + 0.35) { hit = true; m.rings++; m.chain++; m.best = Math.max(m.best, m.chain); m.stars += o.gold ? 5 : 1; this.emit('ring', m, { o, n: m.chain }); if (o.gold || m.chain % 5 === 0) { this.rush = 1.6; this.emit('rush', m); } } else m.chain = 0; if (hit) o.hit = this.t; else if (this.men.length) this.emit('miss', null, { o }); }
    if (!this.over && !this.demo && s >= this.end) { if (!this.endT) this.emit('finish'); this.endT += dt; if (this.endT > 3) { this.over = true; this.emit('over'); } }
  }
  // Out of three stars, for the best of the pilots together
  medals() { const share = this.men.length ? Math.max(...this.men.map((m) => m.rings)) / this.total : 0; return share > 0.85 ? 3 : share > 0.6 ? 2 : share > 0.3 ? 1 : 0; }
}
export { Track };
