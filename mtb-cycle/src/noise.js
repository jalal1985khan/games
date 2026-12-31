export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// Frame-rate independent smoothing factor
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function makeNoise(seed) {
  const r = rng(seed);
  const p = new Uint8Array(512);
  const gx = new Float32Array(256), gy = new Float32Array(256);
  const src = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [src[i], src[j]] = [src[j], src[i]];
  }
  for (let i = 0; i < 512; i++) p[i] = src[i & 255];
  for (let i = 0; i < 256; i++) {
    const a = r() * Math.PI * 2;
    gx[i] = Math.cos(a); gy[i] = Math.sin(a);
  }
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi, X = xi & 255, Y = yi & 255;
    const g = (ix, iy, dx, dy) => { const h = p[p[ix & 255] + iy & 255]; return gx[h] * dx + gy[h] * dy; };
    const u = f(xf), v = f(yf);
    return 1.5 * lerp(
      lerp(g(X, Y, xf, yf), g(X + 1, Y, xf - 1, yf), u),
      lerp(g(X, Y + 1, xf, yf - 1), g(X + 1, Y + 1, xf - 1, yf - 1), u), v);
  };
  const fbm = (x, y, o = 4) => {
    let s = 0, a = 0.5;
    for (let i = 0; i < o; i++) { s += a * n2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 5.7; a *= 0.5; }
    return s;
  };
  const ridge = (x, y, o = 5) => {
    let s = 0, a = 0.5;
    for (let i = 0; i < o; i++) { const v = 1 - Math.abs(n2(x, y)); s += a * v * v; x = x * 2.1 + 9.2; y = y * 2.1 + 3.3; a *= 0.5; }
    return s;
  };
  return { n2, fbm, ridge };
}
