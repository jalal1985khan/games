// The rules of the game, without any drawing, so they can be tested.
// s = metres along the road, x = metres to the right, lanes are -1, 0 and 1.
export const LANE = 2.7;
export const G = 24, JUMP = 8.4;
export const KINDS = {
  cow: { len: 2.2, w: 1.1, h: 1.7 },
  pothole: { len: 2.2, w: 1.7, h: 0.12, low: true },
  barrier: { len: 0.6, w: 2.1, h: 0.95, low: true },
  crates: { len: 1.2, w: 1.7, h: 0.9, low: true },
  cart: { len: 2.6, w: 1.5, h: 2 },
  car: { len: 4, w: 1.8, h: 1.5 },
  bus: { len: 9.5, w: 2.4, h: 3.1, v: 5 },
};
export const POWERS = { magnet: 9, double: 12, shield: 0 };
export const HORN = 42; // metres ahead in which a cow hears the horn

const rng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export const MATCH = 120, FINE = 10; // two players: seconds, and what a crash costs

export class Run {
  // duo: two people on the same road. Nobody drops out; after two minutes the one with more money wins.
  constructor(seed = 1, duo = false) {
    this.duo = duo; this.r = rng(seed); this.q = rng(seed + 77); // r makes the road, the same one for the same number; q does everything that depends on the driver
    this.s = 0; this.v = 0; this.x = 0; this.lane = 0; this.y = 0; this.vy = 0; this.t = 0;
    this.lives = 3; this.money = 0; this.trips = 0; this.safe = 0; this.slow = 0; this.over = false; this.power = { magnet: 0, double: 0 }; this.shield = false;
    this.things = []; this.events = []; this.id = 0;
    this.row = 55; this.busLane = null; this.busUntil = 0; this.nextPower = 260; this.nextTrip = 130; this.passenger = null; this.horned = -1;
  }
  pick(list, r = this.r) { return list[Math.floor(r() * list.length)]; }
  get top() { return Math.min(31, 14 + this.s / 150); }
  emit(type, o) { this.events.push({ type, ...o }); }
  put(kind, lane, s, more) { const o = { id: ++this.id, kind, lane, x: lane * LANE, s, y: 0, ...KINDS[kind], ...more }; this.things.push(o); return o; }

  // One row of obstacles. At least one lane is always free, or can be jumped.
  build() {
    const s = this.row, far = s > this.busUntil, v = Math.min(31, 14 + s / 150), lanes = [-1, 0, 1];
    const n = !far ? 1 : s < 150 ? 1 : this.r() < Math.min(0.62, 0.2 + s / 3000) ? (s > 500 && this.r() < 0.35 ? 3 : 2) : 1;
    const open = lanes.filter((l) => far || l !== this.busLane).map((l) => [this.r(), l]).sort((a, b) => a[0] - b[0]).map((a) => a[1]), use = open.slice(0, n);
    const low = ['pothole', 'barrier', 'crates'], tall = ['cow', 'cart', 'car'], jump = n === 3 ? this.pick(use) : null;
    let bus = false;
    for (const l of use) {
      if (l === jump) { this.put(this.pick(low), l, s); continue; }
      if (far && n < 3 && !bus && s > 300 && this.r() < 0.22) { bus = true; this.put('bus', l, s + 4); this.busLane = l; this.busUntil = s + 75; continue; } // it drives on, so the next rows leave its lane alone
      this.put(this.r() < 0.45 ? this.pick(low) : this.pick(tall), l, s);
    }
    const free = lanes.filter((l) => !use.includes(l) && (s > this.busUntil || l !== this.busLane)), way = free.length ? this.pick(free) : jump, gap = Math.max(17, v * 1.12) + this.r() * 9;
    // Passengers wait at the side of the road, in a lane that is open here
    const side = way === 0 ? null : way;
    if (!this.waiting && !this.passenger && s > this.nextTrip && free.includes(side)) { this.waiting = this.put('pickup', side, s, { len: 5, w: 2.2, h: 9, free: true }); }
    else if (this.passenger && !this.passenger.placed && s > this.passenger.from + 170 && free.includes(side)) { this.passenger.placed = this.put('drop', side, s, { len: 6, w: 2.2, h: 9, free: true }); }
    else if (s > this.nextPower && free.length) { this.put(this.pick(['magnet', 'double', 'shield'], this.q), way, s, { len: 1.2, w: 1.6, h: 2, y: 0.9, free: true, item: true }); this.nextPower = s + 240 + this.q() * 120; }
    else if (this.q() < 0.8) {
      const count = 5 + Math.floor(this.q() * 4), hop = !free.length;
      for (let i = 0; i < count; i++) { const d = (i - (count - 1) / 2) * 1.9, h = hop ? Math.max(0, 1.35 - (d * d) / 26) : 0; this.put('coin', way, s + d, { len: 0.8, w: 1.2, h: 1.6, y: 0.75 + h, free: true, item: true, coin: true }); }
    }
    this.row = s + gap;
  }

  steer(d) { if (this.over) return; const l = Math.max(-1, Math.min(1, this.lane + d)); if (l !== this.lane) { this.lane = l; this.emit('lane', { d }); } }
  jump() { if (this.over) return; if (this.y > 0.02) { this.wish = 0.14; return; } this.vy = JUMP; this.y = 0.03; this.emit('jump'); }
  horn() {
    if (this.over || this.t - this.horned < 0.25) return;
    this.horned = this.t; this.emit('horn');
    for (const o of this.things) if (o.kind === 'cow' && !o.go && o.s > this.s && o.s - this.s < HORN && Math.abs(o.x - this.x) < LANE * 0.8) { o.go = o.lane || (this.q() < 0.5 ? -1 : 1); this.emit('moo', { o }); }
  }

  step(dt) {
    if (this.over) { this.v = Math.max(0, this.v - 30 * dt); this.s += this.v * dt; return; }
    this.t += dt; if (this.duo && this.t >= MATCH) { this.over = true; this.emit('over'); return; } this.safe = Math.max(0, this.safe - dt); this.slow = Math.max(0, this.slow - dt);
    for (const k in this.power) this.power[k] = Math.max(0, this.power[k] - dt);
    const want = this.top * (this.slow > 0 ? 0.55 : 1); this.v += (want - this.v) * Math.min(1, dt * 1.8);
    this.s += this.v * dt;
    const tx = this.lane * LANE, sx = Math.max(12, this.v * 0.62) * dt; this.x += Math.max(-sx, Math.min(sx, tx - this.x));
    if (this.y > 0 || this.vy > 0) { this.vy -= G * dt; this.y += this.vy * dt; if (this.y <= 0) { this.y = 0; this.vy = 0; this.emit('land'); if (this.wish > 0) this.jump(); } }
    this.wish = Math.max(0, (this.wish || 0) - dt);
    while (this.row < this.s + 230) this.build();
    for (const o of this.things) {
      if (o.v && o.s - this.s < 85) o.s += o.v * dt;
      if (o.go) o.x += o.go * 6 * dt;
      if (o.gone) continue;
      const ds = o.s - this.s, dx = Math.abs(o.x - this.x);
      if (o.coin && this.power.magnet > 0 && ds < 13 && ds > -2) { o.x += (this.x - o.x) * Math.min(1, dt * 9); o.y += (this.y + 0.8 - o.y) * Math.min(1, dt * 9); if (ds < 1.6) { this.take(o); continue; } }
      if (Math.abs(ds) > o.len / 2 + 1.05 || dx > o.w / 2 + 0.5) continue;
      if (o.free) { if (!o.item || Math.abs(o.y - this.y - 0.7) < 1.25) this.take(o); continue; }
      if (this.y > o.h - 0.25 || this.safe > 0) continue;
      this.hit(o); if (this.over) return;
    }
    if (this.passenger?.placed && this.passenger.placed.s < this.s - 5) { this.passenger = null; this.nextTrip = this.s + 120; this.emit('missed'); }
    if (this.waiting && this.waiting.s < this.s - 5) { this.waiting = null; this.nextTrip = this.s + 90; }
    this.things = this.things.filter((o) => o.s > this.s - 14 && !(o.gone && o.item));
  }
  earn(n) { const k = this.power.double > 0 ? 2 : 1; this.money += n * k; return n * k; }
  take(o) {
    o.gone = true;
    if (o.coin) { this.earn(1); this.emit('coin', { o }); return; }
    if (o.kind === 'pickup') { this.waiting = null; this.passenger = { from: this.s }; this.emit('pickup', { o }); return; }
    if (o.kind === 'drop') { const fare = this.earn(30 + 10 * Math.min(7, this.trips)); this.trips++; this.passenger = null; this.nextTrip = this.s + 100; this.emit('fare', { o, fare }); return; }
    if (o.kind === 'shield') this.shield = true; else this.power[o.kind] = POWERS[o.kind];
    this.emit('power', { o, kind: o.kind });
  }
  hit(o) {
    this.safe = 2.2; o.gone = !o.v && o.kind !== 'pothole';
    if (this.shield) { this.shield = false; this.emit('saved', { o }); return; }
    if (this.duo) this.money = Math.max(0, this.money - FINE); else this.lives--; this.slow = 1.2; this.v *= 0.5; this.emit('crash', { o });
    if (this.lives <= 0) { this.over = true; this.emit('over'); }
  }
  // How far the passenger still has to go, for the sign at the top
  get trip() { const p = this.passenger; return p && { lane: p.placed?.lane, left: p.placed ? Math.max(0, p.placed.s - this.s) : null }; }
}
