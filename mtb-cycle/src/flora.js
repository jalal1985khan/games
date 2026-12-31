// Detailed close-up models. Distant copies use the simpler ones in world.js.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, V, at } from './geo.js';
import { lerp, makeNoise, rng, smooth } from './noise.js';

const C = (h) => new THREE.Color(h);

// Triangle soup with a colour per vertex
class Soup {
  constructor() { this.p = []; this.c = []; }
  tri(a, b, c, ca, cb, cc) { for (const v of [a, b, c]) this.p.push(v.x, v.y, v.z); for (const k of [ca, cb, cc]) this.c.push(k.r, k.g, k.b); }
  into(kit, bend = 0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.computeVertexNormals();
    if (bend) { // lean normals outward for soft foliage shading
      const n = g.attributes.normal, q = g.attributes.position, v = V(0, 0, 0);
      for (let i = 0; i < n.count; i++) {
        if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
        v.set(q.getX(i), 0.9, q.getZ(i)).normalize().multiplyScalar(bend); v.x += n.getX(i); v.y += n.getY(i); v.z += n.getZ(i); v.normalize(); n.setXYZ(i, v.x, v.y, v.z);
      }
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    kit.parts.push(g);
    return kit;
  }
}

function bark(kit, h, r0, r1, col, seed, y0 = 0) {
  const N = makeNoise(seed), g = new THREE.CylinderGeometry(r1, r0, h, 12, 9), p = g.attributes.position, a = C(col).multiplyScalar(0.5), b = C(col).multiplyScalar(1.25), c = C('#fff');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), flare = 1 + 0.75 * Math.exp(-(y + h / 2) * 3.2), k = flare * (1 + N.n2(Math.atan2(z, x + 1e-6) * 2.2, y * 0.8) * 0.16);
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  g.computeVertexNormals();
  return kit.add(g, (v) => c.copy(a).lerp(b, 0.5 + N.n2(Math.atan2(v.z, v.x + 1e-6) * 5, v.y * 1.1) * 0.7), at(0, y0 + h / 2, 0)).mark();
}

export function pineDetailed(pal, seed, core) {
  const k = new Kit(), s = new Soup(), r = rng(seed), lo = C(pal.tree).multiplyScalar(1.25), hi = C(pal.tree2).multiplyScalar(1.2);
  bark(k, 6.6, 0.19, 0.05, '#5d4632', seed);
  for (let i = 0; i < 4; i++) { const a = r() * 6.28, y = 0.55 + r() * 0.6; k.tube(V(0, y, 0), V(Math.cos(a) * 0.5, y + 0.05, Math.sin(a) * 0.5), 0.022, '#4a392b', 0.008, 5); } // dead twigs
  const rows = 17;
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1), y = lerp(1.25, 7.75, t), R = lerp(1.85, 0.2, Math.pow(t, 0.88)), n = Math.round(lerp(12, 5, t)), off = r() * 6.28;
    for (let b = 0; b < n; b++) {
      const a = off + (b / n) * 6.283 + (r() - 0.5) * 0.3, L = R * (0.78 + r() * 0.42), W = L * 0.42 + 0.09, lift = lerp(0.05, 0.55, t), droop = 0.42 * L, sh = 0.72 + r() * 0.45;
      const dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-dir.z, 0, dir.x);
      const spine = (q) => dir.clone().multiplyScalar(L * q).add(V(0, y + lift * q * 0.6 - droop * q * q + 0.24 * (1 - q), 0));
      const inner = lo.clone().multiplyScalar(0.8 * sh), segs = 4;
      for (let q = 0; q < segs; q++) {
        const p0 = spine(q / segs), p1 = spine((q + 1) / segs), m = (q + 0.5) / segs, w = W * (1 - m * 0.72) * (0.8 + r() * 0.4);
        const c0 = inner.clone().lerp(hi, 0.35 * m), tip = lo.clone().lerp(hi, 0.45 + 0.5 * m).multiplyScalar(sh);
        for (const e of [-1, 1]) s.tri(p0, p1, p0.clone().lerp(p1, 0.95).addScaledVector(side, e * w).addScaledVector(dir, L * 0.1).add(V(0, -0.1 * w - 0.03, 0)), c0, c0, tip);
      }
    }
  }
  // The simpler tree sits inside as a core: no sky shows through and distances match
  core.applyMatrix4(at(0, 0.1, 0, 0, 0.3, 0, 0.8, 0.98, 0.8)); k.parts.push(core);
  s.tri(V(-0.06, 7.7, 0), V(0.06, 7.7, 0), V(0, 8.5, 0), lo, lo, hi); s.tri(V(0, 7.7, -0.06), V(0, 7.7, 0.06), V(0, 8.5, 0), lo, lo, hi);
  return s.into(k, 1.1).geo();
}

export function rockDetailed(pal, seed, detail, base) {
  // `base` is the coarse shape's displacement, so both levels share one silhouette
  const N = makeNoise(seed + 300), src = new THREE.IcosahedronGeometry(1, detail);
  src.deleteAttribute('uv'); src.deleteAttribute('normal');
  const g = mergeVertices(src, 1e-4), p = g.attributes.position, v = V(0, 0, 0), crack = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const u = v.x * 1.5 + v.y * 0.8, w = v.z * 1.5 - v.y * 1.1, line = Math.abs(N.n2(u * 1.25, w * 1.25)), cr = 1 - smooth(0, 0.085, line);
    const m = base(v) + N.fbm(u * 3, w * 3, 3) * 0.085 - cr * 0.075 + Math.sin(v.y * 15 + N.n2(u, w) * 5) * 0.011;
    v.multiplyScalar(m); v.y = Math.max(v.y * 0.78, -0.35);
    p.setXYZ(i, v.x, v.y, v.z); crack[i] = cr;
  }
  g.computeVertexNormals();
  const a = C(pal.rock), dark = C(pal.rock).multiplyScalar(0.5), moss = pal.snow ? C('#f4f8fd') : C(pal.grass).lerp(C(pal.rock), 0.35), c = C('#fff');
  return new Kit().add(g, (q, i) => {
    c.copy(dark).lerp(a, smooth(-0.35, 0.3, q.y)).multiplyScalar(1 + N.fbm(q.x * 4 + q.y * 3, q.z * 4, 2) * 0.35);
    c.lerp(moss, smooth(0.3, 0.62, q.y + N.n2(q.x * 3, q.z * 3) * 0.28) * (pal.snow ? 0.95 : 0.6));
    return c.lerp(dark, crack[i] * 0.7);
  }).geo();
}

export function fern(pal, seed, fronds = 10, parts = 7) {
  const s = new Soup(), r = rng(seed), lo = C(pal.bush).multiplyScalar(0.45), hi = C(pal.bush).multiplyScalar(1.35);
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * 6.283 + r() * 0.4, L = 0.5 + r() * 0.3, dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-dir.z, 0, dir.x), H = 0.36 + r() * 0.2;
    const pt = (q) => dir.clone().multiplyScalar(L * q).add(V(0, H * Math.sin(q * 2.3), 0));
    for (let q = 0; q < parts; q++) {
      const p0 = pt(q / parts), p1 = pt((q + 1) / parts), w = 0.15 * Math.sin(((q + 1) / (parts + 1)) * 3.1), c = lo.clone().lerp(hi, q / parts);
      for (const e of [-1, 1]) s.tri(p0, p0.clone().lerp(p1, 0.6), p1.clone().addScaledVector(side, e * w).add(V(0, -0.02, 0)), lo, c, hi);
    }
  }
  return s.into(new Kit(), 0.8).geo();
}

export function flowers(pal, seed, col) {
  const s = new Soup(), r = rng(seed), g = C(pal.grass).multiplyScalar(0.7), c = C(col), c2 = c.clone().multiplyScalar(0.7), mid = C('#ffc928');
  for (let f = 0; f < 7; f++) {
    const x = (r() - 0.5) * 0.5, z = (r() - 0.5) * 0.5, h = 0.2 + r() * 0.2, top = V(x + (r() - 0.5) * 0.08, h, z + (r() - 0.5) * 0.08);
    s.tri(V(x - 0.008, 0, z), V(x + 0.008, 0, z), top, g, g, g);
    s.tri(V(x, 0, z), V(x + 0.09, h * 0.45, z + 0.02), V(x + 0.02, h * 0.25, z), g, g, g);
    for (let q = 0; q < 6; q++) { const a = (q / 6) * 6.283, b = a + 1; s.tri(top, top.clone().add(V(Math.cos(a) * 0.075, 0.024, Math.sin(a) * 0.075)), top.clone().add(V(Math.cos(b) * 0.075, 0.024, Math.sin(b) * 0.075)), c2, c, c); }
    for (let q = 0; q < 4; q++) { const a = (q / 4) * 6.283, b = a + 1.57, u = V(0, 0.02, 0); s.tri(top.clone().add(V(0, 0.03, 0)), top.clone().add(u).add(V(Math.cos(a) * 0.017, 0, Math.sin(a) * 0.017)), top.clone().add(u).add(V(Math.cos(b) * 0.017, 0, Math.sin(b) * 0.017)), mid, mid, mid); }
  }
  return s.into(new Kit(), 0.6).geo();
}

const rings = (k, r, m) => { for (let i = 0; i < 5; i++) k.add(new THREE.CylinderGeometry(r * (1 - i * 0.19), r * (1 - i * 0.19), 0.012 + i * 0.004, 14), i % 2 ? '#b98a55' : '#d9b27c', m); };
export function log(pal, seed) { // lies along X
  const k = new Kit(), r = rng(seed);
  const t = new Kit(); bark(t, 3.4, 0.24, 0.2, '#6a4d35', seed, -1.7);
  const g = t.geo(); g.applyMatrix4(at(0, 0.2, 0, 0, 0, Math.PI / 2)); k.parts.push(g);
  rings(k, 0.2, at(-1.71, 0.2, 0, 0, 0, Math.PI / 2)); rings(k, 0.36, at(1.71, 0.2, 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 4; i++) { const x = -1.2 + r() * 2.2, a = r() * 2 - 0.4; k.tube(V(x, 0.2, 0), V(x + 0.1, 0.2 + Math.cos(a) * 0.45, Math.sin(a) * 0.45), 0.035, '#5a4230', 0.015, 6); }
  for (let i = 0; i < 9; i++) k.ball(-1.5 + r() * 3, 0.38 + r() * 0.03, (r() - 0.5) * 0.2, 0.09 + r() * 0.07, pal.snow ? '#f3f7fc' : pal.grass, 1.5, 0.35, 1, 7);
  return k.geo();
}
export function stump(pal, seed) {
  const k = new Kit(), r = rng(seed);
  bark(k, 0.55, 0.3, 0.27, '#6a4d35', seed); rings(k, 0.27, at(0, 0.555, 0));
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * 0.4; k.tube(V(Math.cos(a) * 0.25, 0.14, Math.sin(a) * 0.25), V(Math.cos(a) * 0.75, -0.08, Math.sin(a) * 0.75), 0.085, '#5d432e', 0.025, 7); }
  for (let i = 0; i < 4; i++) { const a = r() * 6.28, x = Math.cos(a) * 0.4, z = Math.sin(a) * 0.4; k.tube(V(x, 0, z), V(x, 0.12, z), 0.016, '#efe3cf', 0.012, 6).ball(x, 0.12, z, 0.052, '#c4452b', 1, 0.6, 1, 9); }
  return k.geo();
}
// Arrow board; points to -X, rotate half a turn for the other way
export function arrowSign() {
  const k = new Kit();
  for (const x of [-0.42, 0.42]) k.box(x, 0.62, 0.05, 0.09, 1.5, 0.07, '#7a5636').ball(x, 1.37, 0.05, 0.05, '#5d4028', 1, 0.6, 1, 7);
  k.box(0, 1.05, 0, 1.25, 0.5, 0.045, '#ffd012').box(0, 1.31, 0, 1.29, 0.03, 0.06, '#17181a').box(0, 0.79, 0, 1.29, 0.03, 0.06, '#17181a');
  for (const x of [-0.36, 0, 0.36]) for (const e of [-1, 1]) for (const z of [-0.027, 0.027]) k.box(x, 1.05 + e * 0.075, z, 0.23, 0.075, 0.008, '#17181a', 0, 0, e * 0.8);
  for (const x of [-0.42, 0.42]) for (const y of [0.9, 1.2]) k.add(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 6), '#c9ccd0', at(x, y, -0.03, Math.PI / 2));
  return k.geo();
}
export function featherFlag(col) {
  const k = new Kit(), s = new Soup(), a = C(col), b = C(col).multiplyScalar(0.62), w = C('#ffffff'), n = 14;
  const pole = (t) => V(Math.max(0, t - 0.72) ** 2 * 6.2, t * 3.4 - Math.max(0, t - 0.8) ** 2 * 4, 0);
  for (let i = 0; i < 9; i++) k.tube(pole(i / 9), pole((i + 1) / 9), 0.022 - i * 0.001, '#d7dade', 0.021 - i * 0.001, 6);
  k.add(new THREE.CylinderGeometry(0.16, 0.2, 0.07, 10), '#26282b', at(0, 0.03, 0));
  const pt = (t, u) => { const p = pole(0.2 + t * 0.8), W = 0.72 * Math.sin(Math.min(1, t * 6 + 0.5) * 1.5) * (1 - t ** 5); return p.add(V(u * W, 0, Math.sin(u * 5 + t * 7) * 0.055 * u)); };
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
    const t0 = i / n, t1 = (i + 1) / n, u0 = j / 4, u1 = (j + 1) / 4, c = i % 7 === 3 ? w : j % 2 ? a : a.clone().lerp(b, 0.35);
    s.tri(pt(t0, u0), pt(t0, u1), pt(t1, u1), c, c, c); s.tri(pt(t0, u0), pt(t1, u1), pt(t1, u0), c, c, c);
  }
  return s.into(k).geo();
}
