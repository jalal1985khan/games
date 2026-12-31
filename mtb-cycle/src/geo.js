import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0);
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Collects coloured primitives and merges them into one geometry (one draw call)
export class Kit {
  constructor() { this.parts = []; }
  add(geo, color, place) {
    const g = geo.clone();
    // Everything stays indexed, so shared corners are only processed once
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    g.morphAttributes = {}; g.clearGroups();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position.count, col = new Float32Array(n * 3), p = new THREE.Vector3(), c = new THREE.Color();
    const each = typeof color === 'function'; if (!each) c.set(color);
    for (let i = 0, q = 0; i < n; i++) {
      if (each) c.set(color(p.fromBufferAttribute(g.attributes.position, i), i));
      col[q++] = c.r; col[q++] = c.g; col[q++] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (place) g.applyMatrix4(place);
    this.parts.push(g);
    return this;
  }
  tube(a, b, r0, color, r1 = r0, seg = 10) {
    const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg);
    return this.add(g, color, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), V(1, 1, 1)));
  }
  box(x, y, z, w, h, l, color, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, l), color, at(x, y, z, rx, ry, rz)); }
  ball(x, y, z, r, color, sx = 1, sy = 1, sz = 1, seg = 14) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), color, at(x, y, z, 0, 0, 0, sx, sy, sz)); }
  // Marks the last part (1 = bark, skin...) so a shared material can treat it differently
  mark(v = 1) { const g = this.parts.at(-1); g.setAttribute('mask', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1)); return this; }
  // The same model without its small parts, for the distance
  lite(min) {
    const k = new Kit(), s = new THREE.Vector3();
    k.parts = this.parts.filter((g) => { g.computeBoundingBox(); const [, b, c] = g.boundingBox.getSize(s).toArray().sort((p, q) => p - q); return g.keep || (min.mid ? b >= min.mid : c >= min.max); });
    return k.parts.length ? k.geo() : null;
  }
  geo() {
    for (const g of this.parts) if (!g.attributes.mask) g.setAttribute('mask', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
    for (const g of this.parts) if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    const g = mergeGeometries(this.parts); g.computeBoundingSphere(); return g;
  }
}
// TV models: corners closer than `cell` metres become one, which removes most triangles but keeps the shape
export let slimOn = false; export const setSlim = (v) => { slimOn = v; };
export function slim(geo, cell) {
  const src = geo.index ? geo : geo.clone().setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
  const P = src.attributes.position, N = src.attributes.normal, UV = src.attributes.uv, ix = src.index, names = Object.keys(src.attributes);
  src.computeBoundingBox(); const [, b] = src.boundingBox.getSize(V(0, 0, 0)).toArray().sort((p, q) => p - q), c = Math.min(cell, Math.max(b * 0.45, 1e-4));
  const spots = new Map(), spotOf = new Int32Array(P.count), sum = [], verts = new Map(), vertOf = new Int32Array(P.count), out = Object.fromEntries(names.map((k) => [k, []])), hits = [];
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), key = `${Math.round(x / c)},${Math.round(y / c)},${Math.round(z / c)}`;
    let s = spots.get(key); if (s === undefined) { s = sum.length; spots.set(key, s); sum.push([0, 0, 0, 0]); }
    const q = sum[s]; q[0] += x; q[1] += y; q[2] += z; q[3]++; spotOf[i] = s;
    const face = `${s}|${Math.round(N.getX(i) * 1.2)},${Math.round(N.getY(i) * 1.2)},${Math.round(N.getZ(i) * 1.2)}${UV ? '|' + Math.floor(UV.getX(i) * 6) : ''}`;
    let v = verts.get(face);
    if (v === undefined) { v = hits.length; verts.set(face, v); hits.push([s, 0]); for (const k of names) for (let a = 0; a < src.attributes[k].itemSize; a++) out[k].push(0); }
    vertOf[i] = v; hits[v][1]++;
    for (const k of names) if (k !== 'position') { const at = src.attributes[k], n = at.itemSize; for (let a = 0; a < n; a++) out[k][v * n + a] += at.array[i * n + a]; }
  }
  hits.forEach(([s, n], v) => {
    const q = sum[s]; for (let a = 0; a < 3; a++) out.position[v * 3 + a] = q[a] / q[3];
    for (const k of names) if (k !== 'position') { const m = src.attributes[k].itemSize; for (let a = 0; a < m; a++) out[k][v * m + a] /= n; }
    const l = Math.hypot(out.normal[v * 3], out.normal[v * 3 + 1], out.normal[v * 3 + 2]) || 1; for (let a = 0; a < 3; a++) out.normal[v * 3 + a] /= l;
  });
  const idx = [], seen = new Set();
  for (let i = 0; i < ix.count; i += 3) {
    const a = ix.getX(i), b2 = ix.getX(i + 1), d = ix.getX(i + 2), s = [spotOf[a], spotOf[b2], spotOf[d]];
    if (s[0] === s[1] || s[1] === s[2] || s[0] === s[2]) continue;
    const key = s.slice().sort((p, q) => p - q).join(); if (seen.has(key)) continue; seen.add(key);
    idx.push(vertOf[a], vertOf[b2], vertOf[d]);
  }
  const g = new THREE.BufferGeometry();
  for (const k of names) g.setAttribute(k, new THREE.Float32BufferAttribute(out[k], src.attributes[k].itemSize));
  g.setIndex(idx); g.computeBoundingSphere(); return g;
}
export function at(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
}

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
