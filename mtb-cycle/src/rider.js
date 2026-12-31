// Arcade bike physics + autopilot. Rendering-free.
import { GAMES } from './game.js';
import { clamp, damp, lerp, smooth, wrapAngle } from './noise.js';

export const GRAVITY = 14;
export const CRASH_TIME = 1.25;
const FLIP_TIME = 0.85;

export class Rider {
  constructor(track, { lane = 0, d = 0, skill = 1, ai = true } = {}) {
    this.track = track; this.kit = GAMES[track.def.game || 'mtb'];
    this.lane = lane;
    this.skill = skill;
    this.events = []; // drained by the game each frame
    this.boost = 0;
    this.ai = ai; this.energy = 100; this.gear = 1; this.tyre = 0; // power-up state
    this.finished = false;
    this.wide = false; // Explore mode lets you leave the trail further
    this.place(d, lane, 0);
  }

  place(d, lat, v) {
    const p = this.track.point(d, lat);
    this.x = p.x; this.z = p.z;
    this.y = this.track.surface(p.x, p.z);
    this.yaw = Math.atan2(-this.track.sample(this.track.S, d), 1);
    this.v = v; this.vy = 0;
    this.steer = 0; this.lean = 0; this.pitch = 0;
    this.grounded = true; this.airT = 0; this.flip = -1; this.flips = 0;
    this.crashT = 0; this.safeT = 1.6; this.slope = 0; this.slide = 0; this.mud = 0; this.wasBraking = false;
    this.groundY = this.y;
  }

  get d() { return -this.z; }
  get lat() { return this.track.lateral(this.x, this.z); }
  emit(type, data) { this.events.push({ type, ...data }); }

  crash(why) {
    if (this.crashT > 0) return;
    this.crashT = CRASH_TIME;
    this.crashV = this.v;
    this.flip = -1; this.boost = 0;
    if (!this.ai) this.gear = Math.max(1, this.gear - 1);
    this.emit('crash', { why });
  }

  power(type) {
    if (type === 'nitro') this.boost = Math.max(this.boost, 3);
    if (type === 'gear') this.gear = Math.min(6, this.gear + 1);
    if (type === 'tyre') this.tyre = 14;
    if (type === 'energy') this.energy = Math.min(100, this.energy + 45);
  }

  respawn() {
    const T = this.track;
    let d = this.d - 3;
    for (const j of T.jumps) if (d > j.d - 30 && d < j.end + 4) d = j.d - (j.mega ? 74 : 32);
    d = Math.max(0, d);
    // Never restart straight into a rock
    for (let i = 0; i < 8 && T.trailRocks.some((o) => Math.abs(o.lat) < 1.4 && o.d > d - 1 && o.d < d + 12); i++) d = Math.max(0, d - 5);
    this.place(d, 0, 14);
    this.emit('respawn');
  }

  step(dt, input) {
    const T = this.track;
    if (this.crashT > 0) {
      this.crashT -= dt;
      this.v *= Math.exp(-2.6 * dt);
      this.x -= Math.sin(this.yaw) * this.v * dt;
      this.z -= Math.cos(this.yaw) * this.v * dt;
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      const g = T.terrain(this.x, this.z);
      if (this.y < g) { this.y = g; this.vy = 0; }
      if (this.crashT <= 0) this.respawn();
      return;
    }
    this.safeT = Math.max(0, this.safeT - dt);
    this.boost = Math.max(0, this.boost - dt);
    this.tyre = Math.max(0, this.tyre - dt);
    if (!this.ai && this.grounded && !input.brake && !this.finished) this.energy = Math.max(0, this.energy - 2.3 * T.level.drain * dt);
    const legs = lerp(0.84, 1, smooth(0, 14, this.energy));

    const steerIn = clamp(input.steer || 0, -1, 1);
    this.steer += (steerIn - this.steer) * damp(9, dt);
    const rate = lerp(2.1, 1.3, clamp(this.v / 30, 0, 1)) * (this.grounded ? 1 : 0.35) * (this.tyre > 0 ? 1.18 : 1) * this.kit.turn;
    this.mud = this.grounded ? T.mud(this.x, this.z) * (this.tyre > 0 ? 0.25 : 1) : 0; // deep mud: slower, and the tail steps out
    this.slide += (this.steer * this.mud * 0.32 - this.slide) * damp(4, dt);
    this.yaw += this.steer * rate * dt * clamp(this.v / 3, 0, 1);
    const d = this.d, lat = this.lat, half = T.half(d);
    if (Math.abs(steerIn) < 0.1 && this.grounded) {
      // Gentle help to stay pointed down the trail
      this.yaw += wrapAngle(Math.atan2(-T.sample(T.S, d), 1) - this.yaw) * damp(1.5 * T.level.assist, dt);
    }

    if (this.grounded) {
      const off = smooth(half + 0.2, half + 2, Math.abs(lat));
      let a = 0;
      const top = (this.kit.top * (1 - 0.24 * this.mud) * (1 + 0.04 * (this.gear - 1)) * legs + (this.boost > 0 ? 9 : 0)) * this.skill;
      if (!this.finished) a += Math.max(0, (this.kit.pull + (this.boost > 0 ? 9 : 0)) * (1 - this.v / top));
      a -= 9.8 * 0.6 * clamp(this.slope, -0.6, 0.5);
      a -= 0.0026 * this.v * this.v + off * (1.5 + 0.22 * this.v) * (this.tyre > 0 ? 0.25 : 1);
      a -= this.mud * 0.16 * this.v;
      if (input.brake) a -= 15;
      if (this.finished) a -= 5;
      this.v = Math.max(0, this.v + a * dt);
      // Never get stuck on a steep bank
      if (!input.brake && !this.finished && this.v < 8) this.v = Math.min(8, this.v + 14 * dt);
    }
    this.braking = !!input.brake && this.grounded && this.v > 1;

    const sx = -Math.sin(this.yaw - this.slide), sz = -Math.cos(this.yaw - this.slide);
    this.x += sx * this.v * dt;
    this.z += sz * this.v * dt;

    // House fronts: slide along at a shallow angle, crash head-on
    const wall = T.wall(this.d), now = wall < 99 ? this.lat : 0;
    if (Math.abs(now) > wall) {
      const e = Math.sign(now), s = T.sample(T.S, this.d), ang = wrapAngle(this.yaw - Math.atan2(-s, 1));
      this.x = T.sample(T.X, this.d) + e * wall * Math.hypot(1, s); // sideways only: moving along the street here threw riders far ahead in bends
      if (ang * e < 0) {
        if (Math.abs(ang) > 0.5 && this.v > 12 && this.safeT <= 0) return this.crash('hit');
        this.yaw -= ang * damp(9, dt); this.v *= Math.exp(-1.3 * dt); this.scrape = 0.1;
      }
    }
    this.scrape = Math.max(0, (this.scrape || 0) - dt);

    const g = T.surface(this.x, this.z);
    this.groundY = g;
    if (this.grounded) {
      const back = T.surface(this.x - sx * 0.5, this.z - sz * 0.5);
      const slope = (g - back) / 0.5, gvy = slope * this.v;
      if (g - this.y > 0.6) return this.crash('wall');
      if (input.jump) {
        this.takeOff(Math.max(this.slope * this.v, -3) + this.kit.hop);
        this.emit('jump');
      } else if (this.v > 5 && (gvy - this.vy) / dt < -GRAVITY * 1.8) {
        this.takeOff(this.vy); // ground dropped away
      } else {
        this.y = g; this.vy = gvy; this.slope = slope;
      }
    } else {
      this.airT += dt;
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.flip >= 0) {
        this.flip += dt / this.flipDur;
        if (this.flip >= 1) { this.flip = -1; this.flips++; }
      } else if (input.jump && this.airT > 0.1) {
        const t = this.airLeft();
        if (t > 0.62) { this.flip = 0; this.flipDur = Math.min(FLIP_TIME, t * 0.88); this.emit('flip'); }
      }
      if (this.y <= g) {
        const deep = g - this.y, hit = this.slope * this.v - this.vy;
        if (deep > 0.9) return this.crash('wall');
        if (this.flip > 0 && this.flip < 0.8) return this.crash('trick');
        if (this.flip >= 0.8) this.flips++;
        this.flip = -1;
        const back = T.surface(this.x - sx * 0.5, this.z - sz * 0.5);
        this.slope = clamp((g - back) / 0.5, -0.8, 0.8);
        this.y = g; this.vy = this.slope * this.v; this.grounded = true;
        this.emit('land', { air: this.airT, hit, flips: this.flips });
        if (this.flips) { this.boost = Math.max(this.boost, 1.8); this.energy = Math.min(100, this.energy + 12 * this.flips); }
        this.airT = 0; this.flips = 0;
      } else if (this.y < T.base(this.x, this.z) - 3) {
        return this.crash('fall');
      }
    }

    // Trees, rocks
    if (this.safeT <= 0) {
      for (const o of T.obstaclesNear(this.d)) {
        const dx = this.x - o.x, dz = this.z - o.z, r = o.r + this.kit.size;
        if (dx * dx + dz * dz > r * r || this.y > o.y + o.h) continue;
        if (o.hard && this.v > 6) return this.crash('hit');
        const l = Math.hypot(dx, dz) || 1;
        this.x = o.x + (dx / l) * r; this.z = o.z + (dz / l) * r;
        if (o.hard) this.v *= 0.9;
        else { this.v *= this.tyre > 0 ? 0.88 : 0.5; this.safeT = 0.6; this.emit('bump'); }
      }
    }
    const lim = this.wide ? 70 : T.def.ridge ? 8 : 20;
    if (Math.abs(this.lat) > half + lim) return this.crash('off');

    this.lean += (this.steer * clamp(this.v / 14, 0, 1) * 0.55 - this.lean) * damp(8, dt);
    const tp = this.grounded ? Math.atan(this.slope) : clamp(Math.atan2(this.vy, this.v + 4), -0.45, 0.5);
    this.pitch += (tp - this.pitch) * damp(this.grounded ? 16 : 3.5, dt);
  }

  takeOff(vy) {
    this.grounded = false; this.airT = 0; this.flips = 0;
    this.vy = vy; this.y += 0.01;
  }

  // Estimated seconds until touchdown on the trail (canyons ignored)
  airLeft() {
    const h = Math.max(0, this.y - this.track.base(this.x, this.z));
    const rel = this.vy + this.track.def.slope * this.v;
    return (rel + Math.sqrt(rel * rel + 2 * GRAVITY * h)) / GRAVITY;
  }

  autopilot() {
    const T = this.track, d = this.d;
    const room = Math.max(0.3, T.half(d + 10) - 0.8);
    let lane = clamp(this.lane, -room, room);
    for (const j of T.jumps) if (d > j.d - 40 && d < j.end + 12) lane = clamp(lane, -1.1, 1.1);
    for (const o of T.trailRocks) {
      if (o.d < d - 0.5 || o.d > d + 26) continue;
      const need = o.s * 0.8 + 1;
      if (Math.abs(lane - o.lat) < need) lane = o.lat + (o.lat > 0 ? -need : need);
    }
    const p = T.point(d + 6 + this.v * 0.35, lane);
    const want = Math.atan2(-(p.x - this.x), -(p.z - this.z));
    return { steer: clamp(wrapAngle(want - this.yaw) * 3.2, -1, 1), brake: false, jump: false };
  }
}

// Riders nudge each other sideways instead of overlapping
export function separate(riders) {
  for (let i = 0; i < riders.length; i++) for (let k = i + 1; k < riders.length; k++) {
    const a = riders[i], b = riders[k];
    if (a.crashT > 0 || b.crashT > 0 || Math.abs(a.y - b.y) > 1.2) continue;
    const dz = a.z - b.z, dx = a.x - b.x, { gapX, gapZ } = a.kit;
    if (Math.abs(dz) > gapZ || Math.abs(dx) > gapX) continue;
    const push = (gapX - Math.abs(dx)) * 0.12 * (dx >= 0 ? 1 : -1);
    a.x += push; b.x -= push;
  }
}
