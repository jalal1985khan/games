// Small tools to build things out of simple shapes. Every shape carries its colour in its corners, so a whole street is one draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { isMobile, isTV } from './device.js';

export const fine = !isTV;
export const lod = { n: isTV ? 0.68 : isMobile ? 0.9 : 1, round: fine }; // scenery lowers this for itself: there is far more of it than of karts
export const seg = (n) => Math.max(Math.min(n, 5), Math.round(n * lod.n)); // rounder on phones and laptops than on a TV
const C = new THREE.Color(), D = new THREE.Color(), V = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();

// A tapered tube through points: hair locks, arms, tails, candy canes
export function horn(pts, r0, r1 = r0, n = 8, m = 7) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), N = seg(n), K = seg(m), pos = [], ix = [], f = curve.computeFrenetFrames(N);
  for (let i = 0; i <= N; i++) { const c = curve.getPointAt(i / N), t = i / N, r = typeof r1 === 'function' ? r1(t) * r0 : r0 + (r1 - r0) * t; for (let j = 0; j < K; j++) { const a = (j / K) * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r; pos.push(c.x + f.normals[i].x * x + f.binormals[i].x * y, c.y + f.normals[i].y * x + f.binormals[i].y * y, c.z + f.normals[i].z * x + f.binormals[i].z * y); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * K + j, b = i * K + ((j + 1) % K); ix.push(a, b, a + K, b, b + K, a + K); }
  for (const [i, flip] of [[0, true], [N, false]]) { const c = curve.getPointAt(i / N), o = pos.length / 3; pos.push(c.x, c.y, c.z); for (let j = 0; j < K; j++) { const a = i * K + j, b = i * K + ((j + 1) % K); flip ? ix.push(o, b, a) : ix.push(o, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export const ball = (r, n = 18) => new THREE.SphereGeometry(r, seg(n), seg(Math.round(n * 0.7)));
export const box = (x, y, z, r = 0) => (r && lod.round ? new RoundedBoxGeometry(x, y, z, 2, r) : new THREE.BoxGeometry(x, y, z));
export const rod = (r0, r1, h, n = 12) => new THREE.CylinderGeometry(r0, r1, h, seg(n));
export const cone = (r, h, n = 12) => new THREE.ConeGeometry(r, h, seg(n));
export const ring = (r, t, n = 20, m = 8, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, seg(m), seg(n), arc);

// Painted-in depth: undersides and the parts close to the ground are darker, tops a little lighter. Free while playing.
function shade(g, floor) {
  const p = g.attributes.position, q = g.attributes.normal, c = g.attributes.color; if (!q) return;
  for (let i = 0; i < p.count; i++) { const n = q.getY(i), h = clamp01((p.getY(i) - floor) / 0.9), k = (0.9 + 0.13 * n) * (0.8 + 0.2 * h); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * (k + (1 - k) * 0.12)); } // the shade is slightly blue
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
export class Kit {
  constructor() { this.list = []; this.base = new THREE.Matrix4(); }
  // Everything added after this stands at x, y, z, turned by r and scaled by s
  at(x = 0, y = 0, z = 0, r = 0, s = 1) { this.base.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, r, 0)), S.setScalar(s)); return this; }
  // o: p place, r turn, s size, to: second colour at the top
  add(geo, color, o = {}) {
    const g = geo.clone(); g.deleteAttribute('uv'); const n = g.attributes.position.count; if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    C.set(color); const col = new Float32Array(n * 3);
    if (o.to) { D.set(o.to); g.computeBoundingBox(); const { min, max } = g.boundingBox; for (let i = 0; i < n; i++) { const t = (g.attributes.position.getY(i) - min.y) / (max.y - min.y || 1); col[i * 3] = C.r + (D.r - C.r) * t; col[i * 3 + 1] = C.g + (D.g - C.g) * t; col[i * 3 + 2] = C.b + (D.b - C.b) * t; } } else for (let i = 0; i < n; i++) { col[i * 3] = C.r; col[i * 3 + 1] = C.g; col[i * 3 + 2] = C.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const s = o.s ?? 1; M.compose(P.set(...(o.p || [0, 0, 0])), Q.setFromEuler(E.set(...(o.r || [0, 0, 0]))), typeof s === 'number' ? S.setScalar(s) : S.set(...s)); g.applyMatrix4(M).applyMatrix4(this.base); shade(g, this.base.elements[13]); this.list.push(g); return this;
  }
  both(geo, color, o) { const [x, y, z] = o.p, [a, b, c] = o.r || [0, 0, 0]; this.add(geo, color, o); return this.add(geo, color, { ...o, p: [-x, y, z], r: [a, -b, -c] }); } // left and right
  geometry() { const g = mergeGeometries(this.list); this.list.length = 0; return g; }
}
export const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = fine ? 4 : 1; return t; };
export const mats = {};
export function makeMats(env) {
  const std = (o) => (fine ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMap: env, envMapIntensity: 0.4, ...o }) : new THREE.MeshLambertMaterial({ vertexColors: true, side: o?.side ?? THREE.FrontSide }));
  Object.assign(mats, { world: std({}), soft: std({ roughness: 0.65 }), shiny: std({ roughness: 0.28, envMapIntensity: 0.7 }), gold: std({ roughness: 0.25, metalness: 0.5, envMapIntensity: 1.2 }) });
  mats.map = (t, o = {}) => (fine ? new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, envMap: env, envMapIntensity: 0.4, ...o }) : new THREE.MeshLambertMaterial({ map: t, ...o }));
  mats.shade = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.38, color: '#1b2140', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, alphaMap: canvas(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#aaa'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) });
}
