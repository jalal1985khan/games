// The four tracks: closed loops, measured every two metres. No drawing in here.
export const W = 6.5, WALL = W + 4.2, DS = 2, SMOOTH = 110; // half the road, the fence, metres between two samples
export const TRACKS = [
  { id: 'park', name: 'Sunny Park', pts: [[0, -72, 0], [50, -68, 0], [82, -32, 1.5], [60, 5, 3], [76, 45, 2], [40, 78, 0], [-5, 56, 0], [-42, 74, 0], [-84, 46, 1], [-80, 14, 3], [-42, -2, 3], [-62, -48, 1]] },
  { id: 'school', name: 'School Day', pts: [[0, -78, 0], [58, -78, 0], [88, -46, 0], [70, -10, 1], [30, -6, 2], [14, 26, 2], [46, 52, 1], [30, 84, 0], [-25, 80, 0], [-76, 68, 0], [-88, 22, 1], [-46, 0, 2], [-60, -34, 1], [-48, -76, 0]] },
  { id: 'gali', name: 'Bengaluru Gali', pts: [[0, -84, 0], [45, -84, 0], [80, -62, 0], [80, -20, 1], [46, 2, 1.5], [42, 34, 1], [72, 60, 0], [54, 90, 0], [8, 86, 0], [-10, 50, 0.5], [-14, 12, 1.5], [-46, 4, 2], [-74, 32, 1], [-98, 0, 0], [-84, -52, 0], [-48, -82, 0]] },
  { id: 'candy', name: 'Candy Land', pts: [[0, -84, 0], [55, -78, 2], [88, -38, 5], [50, -10, 6], [10, -28, 4], [-16, 4, 3], [18, 36, 1], [70, 40, 0], [80, 80, 0], [20, 90, 2], [-40, 78, 4], [-88, 48, 5], [-60, 10, 3], [-94, -26, 1], [-58, -70, 0]] },
];
export const mod = (a, n) => ((a % n) + n) % n, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function rand(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export class Track {
  constructor(def) {
    this.def = def; const P = def.pts, n = P.length, fineP = [];
    for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map((k) => P[mod(i + k, n)]); for (let j = 0; j < 60; j++) { const t = j / 60; fineP.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } }
    const m = fineP.length, at = [0]; for (let i = 1; i <= m; i++) { const a = fineP[i - 1], b = fineP[i % m]; at.push(at[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const N = (this.n = Math.round(at[m] / DS)); this.step = at[m] / N; this.length = at[m];
    this.x = new Float32Array(N); this.y = new Float32Array(N); this.z = new Float32Array(N); this.h = new Float32Array(N); this.curve = new Float32Array(N);
    for (let i = 0, j = 0; i < N; i++) { const s = i * this.step; while (at[j + 1] < s) j++; const t = (s - at[j]) / (at[j + 1] - at[j]), a = fineP[j], b = fineP[(j + 1) % m]; this.x[i] = a[0] + (b[0] - a[0]) * t; this.z[i] = a[1] + (b[1] - a[1]) * t; this.y[i] = a[2] + (b[2] - a[2]) * t; }
    for (const v of [this.x, this.y, this.z]) for (let k = 0; k < SMOOTH; k++) { const o = v.slice(); for (let i = 0; i < N; i++) v[i] = (o[mod(i - 1, N)] + 2 * o[i] + o[(i + 1) % N]) / 4; } // rounds the tight bends
    this.even();
    for (let i = 0; i < N; i++) { const a = mod(i - 1, N), b = (i + 1) % N; this.h[i] = Math.atan2(this.x[b] - this.x[a], this.z[b] - this.z[a]); }
    for (let i = 0; i < N; i++) this.curve[i] = turn(this.h[(i + 1) % N] - this.h[mod(i - 1, N)]) / (2 * this.step);
  }
  // Smoothing moves the samples closer together: space them out evenly again
  even() {
    const N = this.n, X = [this.x.slice(), this.y.slice(), this.z.slice()], at = [0]; for (let i = 1; i <= N; i++) at.push(at[i - 1] + Math.hypot(X[0][i % N] - X[0][i - 1], X[2][i % N] - X[2][i - 1]));
    this.length = at[N]; this.step = at[N] / N;
    for (let i = 0, j = 0; i < N; i++) { const s = i * this.step; while (at[j + 1] < s) j++; const t = (s - at[j]) / (at[j + 1] - at[j]); [this.x, this.y, this.z].forEach((v, q) => { v[i] = X[q][j] + (X[q][(j + 1) % N] - X[q][j]) * t; }); }
  }
  // A place on the track: s metres from the start, lat metres to the right of the middle. Forward is (sin h, cos h), right is (-cos h, sin h).
  at(s, lat = 0) { const f = mod(s, this.length) / this.step, i = Math.floor(f) % this.n, j = (i + 1) % this.n, t = f - Math.floor(f), h = this.h[i] + turn(this.h[j] - this.h[i]) * t; return { x: this.x[i] + (this.x[j] - this.x[i]) * t - Math.cos(h) * lat, y: this.y[i] + (this.y[j] - this.y[i]) * t, z: this.z[i] + (this.z[j] - this.z[i]) * t + Math.sin(h) * lat, h, i }; }
  // Where is this point? Searches near sample `i`, or everywhere without it.
  find(x, z, i) {
    let best = 1e9, k = 0; const all = i === undefined, from = all ? 0 : i - 5, to = all ? this.n : i + 9;
    for (let a = from; a < to; a++) { const j = mod(a, this.n), d = (x - this.x[j]) ** 2 + (z - this.z[j]) ** 2; if (d < best) { best = d; k = j; } }
    const h = this.h[k], dx = x - this.x[k], dz = z - this.z[k], along = dx * Math.sin(h) + dz * Math.cos(h), o = mod(k + (along < 0 ? -1 : 1), this.n);
    return { i: k, s: mod(k * this.step + along, this.length), lat: -dx * Math.cos(h) + dz * Math.sin(h), y: this.y[k] + (this.y[o] - this.y[k]) * Math.min(1, Math.abs(along) / this.step), h, d: Math.sqrt(best) };
  }
}
