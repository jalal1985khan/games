// Pure track data + height field. No rendering code here, so it can be tested in node.
import { rng, makeNoise, clamp, lerp, smooth } from './noise.js';

export const TRACKS = [
  {
    id: 'pine', name: 'Pine Valley', tag: 'Forest', seed: 11, length: 1100, slope: 0.12, bend: 0.75, obstacles: 0.5, gapWidth: 7,
    pal: { dirt: '#cc8a45', dirt2: '#9c622c', grass: '#5f962a', grass2: '#8fb038', rock: '#9a8b78', tree: '#1f4f28', tree2: '#4c8038', bush: '#4d7d2a', fog: '#a4d0f2', skyTop: '#0f6ae0', skyLow: '#b4e0fb', valley: '#47834f', sun: '#ffe9bd', snow: 0 },
  },
  {
    id: 'canyon', name: 'Autumn Ridge', tag: 'Canyon', seed: 29, length: 1400, slope: 0.14, bend: 0.95, obstacles: 0.8, gapWidth: 9,
    pal: { dirt: '#cf8247', dirt2: '#9c562c', grass: '#a08a3a', grass2: '#c29a3e', rock: '#b07a58', tree: '#7d2c10', tree2: '#e8861c', bush: '#b04a18', fog: '#f0d6b8', skyTop: '#2375cc', skyLow: '#fbe0ba', valley: '#8f8450', sun: '#ffd08a', snow: 0 },
  },
  {
    id: 'snow', name: 'Snow Peak', tag: 'Snow', seed: 53, length: 1700, slope: 0.16, bend: 1.1, obstacles: 1.1, gapWidth: 10.5,
    pal: { dirt: '#a08466', dirt2: '#77604a', grass: '#e6eef6', grass2: '#cfdeed', rock: '#7c8592', tree: '#1c4540', tree2: '#dfeaf2', bush: '#8fa9a8', fog: '#c4def5', skyTop: '#1560c4', skyLow: '#d6ebfc', valley: '#8fb0cc', sun: '#ffeccb', snow: 1 },
  },
  {
    id: 'steep', name: 'Deep Drop', tag: 'Steep slope', seed: 71, length: 1500, slope: 0.27, bend: 0.85, obstacles: 0.7, gapWidth: 10, drops: true,
    pal: { dirt: '#cf7c48', dirt2: '#97502a', grass: '#8d8a3c', grass2: '#b3a04a', rock: '#bb7f5c', tree: '#2c4f2c', tree2: '#7a8f3a', bush: '#7d8038', fog: '#f4c9a6', skyTop: '#2f5cb8', skyLow: '#ffd0a0', valley: '#8d6f4a', sun: '#ffc684', snow: 0 },
  },
  {
    id: 'town', name: 'Village Alleys', tag: 'Streets', seed: 97, length: 1300, slope: 0.13, bend: 1.05, obstacles: 0.8, gapWidth: 0, width: 0.68, town: true, kinds: ['deck', 'kicker', 'kicker'],
    pal: { dirt: '#c4b49c', dirt2: '#9a8a74', grass: '#6b9a34', grass2: '#94b040', rock: '#a39a8c', tree: '#23552b', tree2: '#5a8f3a', bush: '#4f8a2e', fog: '#bfdcf0', skyTop: '#1f78d8', skyLow: '#cfeafc', valley: '#5d8a58', sun: '#ffe6b8', snow: 0 },
  },
  {
    id: 'ridge', name: 'Knife Ridge', tag: 'Narrow path', seed: 131, length: 1300, slope: 0.17, bend: 0.8, obstacles: 0.55, gapWidth: 7, width: 0.56, ridge: true,
    pal: { dirt: '#b98d5e', dirt2: '#856040', grass: '#4f8a3a', grass2: '#7ba548', rock: '#8c8a84', tree: '#1c4a33', tree2: '#4b8050', bush: '#437a38', fog: '#c3dde2', skyTop: '#2a7cc4', skyLow: '#d8eef2', valley: '#4a7c62', sun: '#fff0cc', snow: 0 },
  },
];

// Works on every track
export const LEVELS = {
  easy: { name: 'Easy', obstacles: 0.6, width: 1.1, rival: 0.9, drain: 0.7, assist: 1.7, coins: 1 },
  medium: { name: 'Medium', obstacles: 1.15, width: 1, rival: 0.975, drain: 1, assist: 0.9, coins: 1.5 },
  hard: { name: 'Hard', obstacles: 1.8, width: 0.9, rival: 1.08, drain: 1.35, assist: 0.35, coins: 2 },
};

const PAD = 100;      // metres of trail before the start
export const TAIL = 420; // metres of trail after the finish
export const RAMP_W = 5;

export class Track {
  constructor(def, level = 'medium') {
    this.def = def; this.level = LEVELS[level]; this.levelId = level;
    this.length = def.length;
    this.noise = makeNoise(def.seed);
    this.rand = rng(def.seed * 7919);
    this.n = def.length + PAD + TAIL + 2;
    this.jumps = [];
    this.buildPath();
    this.buildJumps();
    this.buildProfile();
    for (const j of this.jumps) this.frameJump(j);
    this.buildWidth();
    this.buildObjects();
  }

  buildPath() {
    const { rand, n } = this, b = this.def.bend;
    const w = [[26, 330], [10 * b, 150], [5.5 * b, 96]].map(([a, l]) => [a, (Math.PI * 2) / l, rand() * 6.28]);
    this.X = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const d = i - PAD, env = smooth(-10, 130, d);
      let x = 0;
      for (const [a, k, p] of w) x += a * Math.sin(k * d + p);
      this.X[i] = x * env;
    }
    this.S = new Float32Array(n);
    this.C = new Float32Array(n);
    for (let i = 1; i < n - 1; i++) this.S[i] = (this.X[i + 1] - this.X[i - 1]) / 2;
    for (let i = 2; i < n - 2; i++) this.C[i] = (this.S[i + 1] - this.S[i - 1]) / 2;
  }

  buildJumps() {
    // Put every jump on the straightest nearby piece of trail.
    const kinds = this.def.kinds || ['kicker', 'deck', 'gap', 'deck', 'gap', 'kicker'];
    let k = 0;
    for (let nominal = 150; nominal < this.length - 110; nominal += 128) {
      let best = nominal, score = 1e9;
      for (let d = nominal - 34; d <= nominal + 34; d += 2) {
        let c = 0;
        for (let q = -8; q < 44; q += 2) c = Math.max(c, Math.abs(this.C[d + q + PAD]));
        if (c < score) { score = c; best = d; }
      }
      const kind = kinds[k++ % kinds.length];
      const L = { kicker: 8, deck: 17, gap: 9 }[kind];
      const H = { kicker: 1.7, deck: 2.6, gap: 2.2 }[kind];
      this.jumps.push({ d: best, kind, L, H, gap: kind === 'gap' ? this.def.gapWidth : 0 });
    }
  }

  buildProfile() {
    const { n, def, rand } = this;
    this.Y = new Float32Array(n);
    const p1 = rand() * 6.28;
    let y = 0;
    for (let i = 0; i < n; i++) {
      const d = i - PAD, env = smooth(0, 70, d) * (1 - smooth(def.length - 40, def.length + 10, d) * 0.7);
      y -= env * (def.slope + 0.085 * Math.sin(d / 34 + p1)) + 0.01;
      this.Y[i] = y;
    }
    // Ledges that launch the rider
    if (def.drops) for (let q = 0; q + 1 < this.jumps.length; q++) {
      const at = Math.round((this.jumps[q].d + 58 + this.jumps[q + 1].d - 30) / 2);
      for (let i = at + PAD; i < n; i++) this.Y[i] -= 1.5 * smooth(0, 2.2, i - at - PAD);
    }
    // Rollers between some of the jumps
    if (!def.drops) for (let q = 0; q + 1 < this.jumps.length; q += 2) {
      const a = this.jumps[q].d + 62, b = this.jumps[q + 1].d - 26;
      for (let d = Math.ceil(a); d < b; d++) {
        const e = smooth(a, a + 8, d) * (1 - smooth(b - 8, b, d));
        let bend = 0; for (let k = -6; k <= 24; k += 3) bend = Math.max(bend, Math.abs(this.C[d + k + PAD]));
        this.Y[d + PAD] += e * 0.42 * (1 - smooth(0.006, 0.014, bend)) * (1 - Math.cos(((d - a) / 18) * Math.PI * 2)); // none in bends: you cannot steer in the air
      }
    }
  }

  buildWidth() {
    const k = (this.def.width || 1) * this.level.width, L = this.length;
    this.W = new Float32Array(this.n); this.T = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) {
      const d = i - PAD;
      let h = (3.5 + 0.45 * Math.sin(d / 41)) * k;
      for (const j of this.jumps) h = Math.max(h, lerp(h, 3.1, smooth(j.d - 26, j.d - 8, d) * (1 - smooth(j.end + 22, j.end + 40, d)))); // room to line up and land
      this.W[i] = Math.max(h, lerp(4.6, h, smooth(10, 50, d)), lerp(h, 3.6, smooth(L - 30, L - 5, d)));
      if (this.def.town) for (const [a, b] of [[48, 0.37 * L], [0.44 * L, 0.7 * L], [0.77 * L, L - 45]]) this.T[i] = Math.max(this.T[i], smooth(a - 8, a, d) * (1 - smooth(b, b + 8, d)));
    }
  }
  town(d) { return this.sample(this.T, d); }
  // Lateral limit set by house fronts
  wall(d) { return this.def.town && this.town(d) > 0.5 ? this.half(d) + 0.6 : Infinity; }

  frameJump(j) {
    const p = this.at(j.d), q = Math.hypot(1, p.s);
    j.x = p.x; j.z = -j.d;
    j.tx = p.s / q; j.tz = -1 / q; // direction of travel
    j.yaw = Math.atan2(-p.s, 1);
    j.end = j.d + (j.L + j.gap + 2) / q;
  }

  sample(arr, d) {
    const f = clamp(d + PAD, 0, this.n - 2), i = Math.floor(f);
    return lerp(arr[i], arr[i + 1], f - i);
  }
  at(d) {
    return { x: this.sample(this.X, d), y: this.sample(this.Y, d), s: this.sample(this.S, d), c: this.sample(this.C, d) };
  }
  half(d) {
    return this.sample(this.W, d);
  }
  lateral(x, z) {
    const d = -z;
    return (x - this.sample(this.X, d)) / Math.hypot(1, this.sample(this.S, d));
  }
  // World position for a trail distance + lateral offset
  point(d, lat) {
    const p = this.at(d), q = Math.hypot(1, p.s);
    return { x: p.x + lat / q, z: -(d - (lat * p.s) / q) };
  }

  // Natural ground, before canyons are cut
  base(x, z) {
    const d = -z, s = this.sample(this.S, d), c = this.sample(this.C, d);
    const lat = (x - this.sample(this.X, d)) / Math.hypot(1, s);
    const half = this.half(d), e = Math.max(0, Math.abs(lat) - half - (this.def.town ? 17 * this.town(d) : 0));
    let y = this.sample(this.Y, d);
    y -= clamp(lat, -half - 1, half + 1) * clamp(c * 11, -0.22, 0.22) * smooth(5, 60, d); // banked turns
    if (e > 0) {
      const N = this.noise, m = 0.75 + 0.35 * N.n2(d / 130, 3.3);
      if (lat < 0 && !this.def.ridge) {
        y += 98 * m * (1 - Math.exp(-Math.max(0, e - 1) / 115));
        y += smooth(3, 28, e) * (N.fbm(x / 38, z / 38, 4) * 15 + 2) + smooth(0, 3, e) * 0.35;
      } else {
        y -= 116 * (1 - Math.exp(-Math.max(0, e - 4) / 95));
        y += smooth(4, 34, e) * N.fbm(x / 46, z / 46, 4) * 13 + smooth(0, 2, e) * (1 - smooth(3, 8, e)) * 0.4;
      }
      y += smooth(0, 4, e) * N.n2(x / 5, z / 5) * 0.4;
    }
    return y;
  }

  jumpNear(d) {
    for (const j of this.jumps) if (d > j.d - 14 && d < j.end + 26) return j;
    return null;
  }

  terrain(x, z) {
    let y = this.base(x, z);
    const j = this.jumpNear(-z);
    if (j && j.gap) {
      const u = (x - j.x) * j.tx + (z - j.z) * j.tz, v = (x - j.x) * -j.tz + (z - j.z) * j.tx;
      const a = j.L + 0.2;
      y -= 13 * smooth(a, a + 1.6, u) * (1 - smooth(a + j.gap - 1.6, a + j.gap, u)) * (1 - smooth(9, 30, Math.abs(v)));
    }
    return y;
  }

  rampProfile(j, u) {
    const t = u / j.L;
    if (j.kind === 'deck') return j.H * smooth(0, 0.62, t);
    return j.H * Math.pow(t, 1.45);
  }

  // What the wheels ride on: ground or wooden ramp
  surface(x, z) {
    const g = this.terrain(x, z);
    const j = this.jumpNear(-z);
    if (j) {
      const u = (x - j.x) * j.tx + (z - j.z) * j.tz, v = (x - j.x) * -j.tz + (z - j.z) * j.tx;
      if (u >= 0 && u <= j.L && Math.abs(v) <= RAMP_W / 2) return this.base(x, z) + this.rampProfile(j, u) + 0.06;
    }
    return g;
  }

  buildObjects() {
    const { rand, noise, length } = this;
    this.trees = []; this.rocks = []; this.bushes = []; this.tufts = [];
    this.obstacles = []; this.coins = []; this.checkpoints = [];
    const inGap = (x, z) => this.base(x, z) - this.terrain(x, z) > 0.3;
    const total = length + PAD + TAIL - 20;
    const spot = (min, spread, pow) => {
      const d = rand() * total - PAD + 10, side = rand() < 0.5 ? -1 : 1;
      const lat = side * (this.half(d) + min + Math.pow(rand(), pow) * spread);
      const p = this.point(d, lat);
      return { x: p.x, z: p.z, d: -p.z, lat };
    };
    const put = (list, p, s, extra) => {
      if (this.def.town && list !== this.crates && this.town(-p.z) > 0.02 && Math.abs(this.lateral(p.x, p.z)) < this.half(-p.z) + 18) return null; // houses stand here
      if (inGap(p.x, p.z)) return null;
      // Keep the run-out after a jump free: fast riders land long and wide
      if (list === this.trees || list === this.logs || list === this.stumps || (list === this.rocks && s > 0.3)) {
        const d = -p.z, e = Math.abs(this.lateral(p.x, p.z)) - this.half(d) - s;
        if (e < 7 && this.jumps.some((j) => d > j.end && d < j.end + 85)) return null;
      }
      const o = { x: p.x, z: p.z, y: this.terrain(p.x, p.z), s, r: rand() * 6.28, t: rand(), ...extra };
      list.push(o);
      return o;
    };
    for (let i = 0; i < total * 1.15; i++) {
      const p = spot(2.6, 175, 1.7);
      if (noise.n2(p.x / 32, p.z / 32) < -0.28) continue;
      const s = 0.7 + rand() * 0.75;
      const o = put(this.trees, p, s);
      if (o && Math.abs(p.lat) < 40) this.obstacles.push({ x: o.x, z: o.z, y: o.y, r: 0.3 * s, h: 9, hard: true });
    }
    for (let i = 0; i < total * 0.42; i++) {
      const p = spot(1.6, 60, 2.2), s = 0.35 + Math.pow(rand(), 3) * 3.6;
      if (Math.abs(p.lat) < this.half(p.d) + 0.8 + s) continue;
      const o = put(this.rocks, p, s);
      if (o && Math.abs(p.lat) < 40) this.obstacles.push({ x: o.x, z: o.z, y: o.y, r: s * 0.8, h: s * 0.7, hard: s > 0.6 });
    }
    // Small stones lining the trail edge (decor only)
    for (let i = 0; i < total * 0.9; i++) put(this.rocks, spot(-0.35, 1.6, 1), 0.08 + rand() * 0.2);
    for (let i = 0; i < total * 0.55; i++) put(this.bushes, spot(1, 45, 2), 0.4 + rand() * 0.8);
    for (let i = 0; i < total * 5; i++) put(this.tufts, spot(-0.1, 17, 1.8), 0.6 + rand() * 0.8);

    // Things to dodge or hop, only on open stretches
    const gapsBetween = this.jumps.map((j, i) => [i ? this.jumps[i - 1].end + 48 : 75, j.d - 34]);
    gapsBetween.push([this.jumps.at(-1).end + 48, length - 30]);
    this.trailRocks = []; this.crates = [];
    for (const [a, b] of gapsBetween) {
      for (let d = a + rand() * 12; d < b; d += (24 / this.def.obstacles + rand() * 18) / this.level.obstacles) {
        let lat = (rand() * 2 - 1) * (this.half(d) - 0.9);
        if (this.half(d) < 3.1) lat = Math.sign(lat) * (this.half(d) - 0.55 - rand() * 0.35); // always leave a way through
        const p = this.point(d, lat), s = 0.36 + rand() * 0.18;
        const y = this.terrain(p.x, p.z);
        const o = { x: p.x, z: p.z, y, s, r: rand() * 6.28, t: rand(), lat, d };
        (this.def.town && this.town(d) > 0.5 ? this.crates : this.rocks).push(o); this.trailRocks.push(o);
        this.obstacles.push({ x: p.x, z: p.z, y, r: s * 0.8, h: s * 0.75, hard: false });
      }
    }

    // Coins: weaving lines on the trail and arcs over the jumps
    for (const [a, b] of gapsBetween) {
      const ph = rand() * 6.28;
      for (let d = a; d < Math.min(b, a + 34); d += 4) {
        const p = this.point(d, Math.min(1.7, this.half(d) - 0.7) * Math.sin(d / 11 + ph));
        this.coins.push({ x: p.x, z: p.z, y: this.surface(p.x, p.z) + 0.85 });
      }
    }
    for (const j of this.jumps) {
      const top = this.base(j.x + j.tx * j.L, j.z + j.tz * j.L) + j.H;
      for (let q = 1; q <= 4; q++) {
        const x = j.x + j.tx * (j.L + q * 3), z = j.z + j.tz * (j.L + q * 3);
        this.coins.push({ x, z, y: top + 1.2 + (j.kind === 'deck' ? 0 : 0.5) - 0.09 * q * q });
      }
    }

    // Power-ups, in a fixed rotation so every kind turns up
    const order = ['nitro', 'energy', 'gear', 'nitro', 'tyre', 'energy', 'gear'], pr = rng(this.def.seed * 31);
    this.pickups = [];
    for (let d = 88, k = 0; d < length - 40; d += 62 + pr() * 22) {
      let q = d;
      for (const j of this.jumps) if (q > j.d - 12 && q < j.end + 34) q = j.end + 34;
      const lat = (pr() < 0.5 ? -1 : 1) * pr() * (this.half(q) - 1), p = this.point(q, lat);
      if (this.trailRocks.some((o) => Math.abs(o.d - q) < 5 && Math.abs(o.lat - lat) < 1.6)) continue;
      this.pickups.push({ x: p.x, z: p.z, y: this.surface(p.x, p.z) + 0.95, d: q, type: order[k++ % order.length] });
      d = q;
    }

    // A neon arch stands on every deck jump, like a checkpoint gate
    for (const j of this.jumps) if (j.kind === 'deck') this.checkpoints.push(j.d + (j.L - 2.5) * -j.tz);

    this.buildDetails(spot, put);

    this.grid = new Map();
    for (const o of this.obstacles) {
      const k = Math.floor(-o.z / 8);
      if (!this.grid.has(k)) this.grid.set(k, []);
      this.grid.get(k).push(o);
    }
  }

  // Trail furniture and small nature. Own random stream, so track layouts stay the same.
  buildDetails(_, put) {
    const { length } = this, rand = rng(this.def.seed * 104729);
    const clear = (d, m = 8) => !this.jumps.some((j) => d > j.d - m && d < j.end + m);
    // Rows of houses squeezing the street
    this.houses = []; this.lines = [];
    if (this.def.town) {
      for (const side of [-1, 1]) for (let d = 48; d < length - 45;) {
        const w = 5.4 + rand() * 3.4, dc = d + w / 2;
        if (this.town(d) > 0.9 && this.town(d + w) > 0.9) {
          const depth = 6 + rand() * 2, p = this.point(dc, side * (this.half(dc) + 1.05 + depth / 2)), f = this.point(dc, 0), yaw = Math.atan2(-this.sample(this.S, dc), 1);
          this.houses.push({ x: p.x, z: p.z, y: this.surface(f.x, f.z), d: dc, w: w + 0.25, depth, yaw: yaw - (side * Math.PI) / 2, floors: rand() < 0.14 ? 0 : 2 + (rand() < 0.4), seed: Math.floor(rand() * 1e6) });
          for (const j of this.jumps) if (dc > j.d - 4 && dc < j.end) this.houses.at(-1).y = this.base(f.x, f.z);
        }
        d += w;
      }
      for (let d = 58; d < length - 50; d += 15 + rand() * 12) if (this.town(d) > 0.9) {
        const h = this.half(d) + 1, a = this.point(d, -h), b = this.point(d + rand() * 4 - 2, h), c = this.point(d, 0);
        this.lines.push({ a, b, y: this.base(c.x, c.z) + 6 + rand(), d, seed: Math.floor(rand() * 1e6) });
      }
    }
    const on = (list, d, lat, s, extra) => { const p = this.point(d, lat); return put(list, p, s, extra); };
    const pick = (min, spread, pow) => { const d = rand() * (length + 380) - 80; return [d, (rand() < 0.5 ? -1 : 1) * (this.half(d) + min + Math.pow(rand(), pow) * spread)]; };
    this.gravel = []; this.ferns = []; this.flowers = []; this.logs = []; this.stumps = []; this.signs = []; this.flags = []; this.fences = [];
    for (let i = 0; i < length * 9; i++) { const d = rand() * (length + 380) - 80; on(this.gravel, d, (rand() * 2 - 1) * (this.half(d) + 0.5), 0.02 + Math.pow(rand(), 2) * 0.055); }
    for (let i = 0; i < length * 0.9; i++) on(this.ferns, ...pick(0.6, 26, 1.8), 0.7 + rand() * 0.9);
    if (!this.def.pal.snow) for (let i = 0; i < length * 1.3; i++) {
      const [d, lat] = pick(0.5, 20, 1.5), p = this.point(d, lat);
      if (this.noise.n2(p.x / 9, p.z / 9) > 0.05) on(this.flowers, d, lat, 0.8 + rand() * 0.6);
    }
    for (let i = 0; i < length * 0.045; i++) {
      const [d, lat] = pick(2.8, 20, 1.4), yaw = Math.atan2(-this.sample(this.S, d), 1), o = on(this.logs, d, lat, 0.8 + rand() * 0.6, { r: yaw + Math.PI / 2 + (rand() - 0.5) * 0.7, flat: true });
      if (o) for (const q of [-1.3, 0, 1.3]) this.obstacles.push({ x: o.x + Math.cos(o.r) * q * o.s, z: o.z - Math.sin(o.r) * q * o.s, y: o.y, r: 0.35 * o.s, h: 0.4 * o.s, hard: true });
    }
    for (let i = 0; i < length * 0.05; i++) {
      const o = on(this.stumps, ...pick(1.6, 22, 1.4), 0.8 + rand() * 0.6);
      if (o) this.obstacles.push({ x: o.x, z: o.z, y: o.y, r: 0.32 * o.s, h: 0.55 * o.s, hard: true });
    }
    // Arrow boards on the outside of the tighter bends, facing the rider
    let last = 0;
    for (let d = 50; d < length - 20; d += 2) {
      const c = this.sample(this.C, d + 6);
      if (Math.abs(c) < 0.0085 || d - last < 38 || !clear(d, 12)) continue;
      last = d;
      const out = c > 0 ? -1 : 1, o = on(this.signs, d + 6, out * (this.half(d + 6) + 1.1), 1, { r: Math.atan2(-this.sample(this.S, d), 1) + (c > 0 ? Math.PI : 0), flat: true });
      if (o) this.obstacles.push({ x: o.x, z: o.z, y: o.y, r: 0.35, h: 1.3, hard: false });
    }
    // Feather flags at the start, the finish and every take-off
    const flag = (d, side) => on(this.flags, d, side * (this.half(d) + 0.9), 1, { r: Math.atan2(-this.sample(this.S, d), 1) + (side < 0 ? Math.PI : 0), flat: true });
    for (const d of [6, 11, 22, 27, length - 24, length - 16, length - 8, length + 6]) for (const e of [-1, 1]) flag(d, e);
    for (const j of this.jumps) for (const e of [-1, 1]) flag(j.d - 1.5, e);
    // Split-rail fence where the valley side drops away
    for (let d = 60; d < length - 30; d += 70 + rand() * 60) {
      const n = 5 + Math.floor(rand() * 6), run = [];
      for (let i = 0; i <= n; i++) {
        const q = d + i * 2.6; if (!clear(q, 10)) break;
        const p = this.point(q, this.half(q) + 2.1); run.push({ x: p.x, z: p.z, y: this.terrain(p.x, p.z) });
      }
      if (run.length < 3 || this.town(d) > 0 || this.town(d + n * 2.6) > 0) continue;
      this.fences.push(run);
      run.forEach((p) => this.obstacles.push({ ...p, r: 0.3, h: 1, hard: false }));
    }
  }

  *obstaclesNear(d) {
    const k = Math.floor(d / 8);
    for (let i = k - 1; i <= k + 1; i++) if (this.grid.has(i)) yield* this.grid.get(i);
  }
}
