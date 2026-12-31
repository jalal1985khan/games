// All models are made here from simple shapes with vertex colours: one mesh and one material each, so weak chips can keep up.
// "fine" adds surfaces and small parts for phones and laptops (see look.js). TVs get the plain version.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HIDDEN, SUN, SURF } from './look.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const rand = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export let fine = false;
// Where a surface picture sits on a shape: wrapped around round things, laid flat on each side of the others. In metres, before the shape is turned.
function lay(g, k, x, y, z) {
  const p = g.attributes.position, n = g.attributes.normal, q = g.parameters || {}, uv = new Float32Array(p.count * 2), old = g.attributes.uv, round = /Sphere|Cylinder|Torus/.test(g.type), W = 6.2832 * (q.radius || q.radiusBottom || 0.1), H = g.type === 'SphereGeometry' ? W / 2 : q.height || W;
  for (let i = 0; i < p.count; i++) {
    let u, v; if (round) { u = old.getX(i) * W; v = old.getY(i) * H; } else { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)), X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); if (b > a && b > c) { u = X; v = Z; } else if (a > c) { u = Z; v = Y; } else { u = X; v = Y; } }
    uv[i * 2] = (u + (round ? 0 : x + z)) * k; uv[i * 2 + 1] = (v + (round ? 0 : y)) * k;
  } return uv;
}
// Same data in half the memory, which is what a phone's graphics chip waits for
function small(g) {
  const pack = (name, A, size, k, norm) => { const a = g.attributes[name], b = new A(a.count * size); for (let i = 0; i < a.count; i++) for (let q = 0; q < a.itemSize; q++) b[i * size + q] = Math.round(Math.max(-1, Math.min(1, a.array[i * a.itemSize + q] / k[q])) * (A === Uint16Array ? 65535 : norm ? 127 : k[q] * SCALE[q])); g.setAttribute(name, new THREE.BufferAttribute(b, size, norm)); };
  pack('normal', Int8Array, 4, [1, 1, 1], true); pack('color', Uint16Array, 4, [1, 1, 1], true); pack('surf', Int8Array, 4, [120, 1.2, 1.2, 2], false); return g;
}
const SCALE = [1, 100, 100, 50]; // look.js divides by the same numbers
export class Kit {
  constructor() { this.parts = []; this.surf = SURF.paint; }
  on(name) { this.surf = SURF[name]; return this; } // what the next parts are made of
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    const T = this.surf, count = g.attributes.position.count, uv = fine && lay(g, T[1], x, y, z); g.deleteAttribute('uv'); g.clearGroups();
    if (fine) { const f = new Float32Array(count * 4); for (let i = 0; i < count; i++) f.set([T[0], T[2], T[3], T[4]], i * 4); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('surf', new THREE.BufferAttribute(f, 4)); }
    g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz)));
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.parts.push(g); return this;
  }
  box(x, y, z, w, h, l, c, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, l, 1, 1, l > 5 ? Math.ceil(l / 4) : 1), c, x, y, z, rx, ry, rz); } // long boxes get steps, so they follow the bend of the road
  ball(x, y, z, r, c, sx, sy, sz, seg = 10) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), c, x, y, z, 0, 0, 0, sx, sy, sz); }
  rod(a, b, r, c, r1 = r, seg = 6) {
    const A = V(...a), B = V(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); const m = A.add(B).multiplyScalar(0.5); return this.add(g, c, m.x, m.y, m.z);
  }
  // A side view (z, y) pulled out to a width
  slab(points, w, c, x = 0, hole, bevel = 0) {
    const mk = (p, P) => new P(p.map(([z, y]) => new THREE.Vector2(z, y))), s = mk(points, THREE.Shape); if (hole) s.holes.push(mk(hole, THREE.Path));
    const g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }); g.translate(0, 0, -(w - bevel * 2) / 2); g.rotateY(-Math.PI / 2); return this.add(g, c, x);
  }
  geo() { const g = mergeGeometries(this.parts); g.computeBoundingSphere(); return fine ? small(g) : g; }
}

// The road bends away a little, which hides where the city ends
export const bend = { value: new THREE.Vector2(0, 0.0011) };
const bent = (m) => { m.onBeforeCompile = (sh) => { sh.uniforms.bend = bend; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 bend;').replace('#include <project_vertex>', '#include <project_vertex>\n{ float q = mvPosition.z * mvPosition.z; mvPosition.y -= q * bend.y; mvPosition.x += q * bend.x; gl_Position = projectionMatrix * mvPosition; }'); }; m.customProgramCacheKey = () => 'bent'; return m; };
export const mats = {
  solid: bent(new THREE.MeshLambertMaterial({ vertexColors: true })),
  both: bent(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })),
  glow: bent(new THREE.MeshBasicMaterial({ vertexColors: true })),
  zone: bent(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false })),
  shade: bent(new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3, depthWrite: false })),
  sign: null, back: null, land: null, cast: null, ray: null,
};
export function makeFine(m) { fine = true; const pic = m.map; mats.picture = pic; delete m.map; Object.assign(mats, m); }
const picture = (tex) => (fine ? mats.picture(tex) : bent(new THREE.MeshLambertMaterial({ map: tex })));
// Flat pictures need the same data as the other models, for the mirror image in the road
export const dressed = (g, color) => (fine ? small(dress(g, color)) : dress(g, color));
function dress(g, color, name = 'paint') { const n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3), f = new Float32Array(n * 4), T = SURF[name]; for (let i = 0; i < n; i++) { c.toArray(a, i * 3); f.set([T[0], T[2], T[3], T[4]], i * 4); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('surf', new THREE.BufferAttribute(f, 4)); return g; }
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

const YEL = '#f7b90f', GRN = '#12803f', DARK = '#1c1e22';
function wheel(r = 0.3, w = 0.16) {
  const k = new Kit(), side = Math.PI / 2;
  if (!fine) { k.add(new THREE.CylinderGeometry(r, r, w, 16), '#17181a', 0, 0, 0, 0, 0, side).add(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 10), '#c9ccd0', 0, 0, 0, 0, 0, side); for (let i = 0; i < 3; i++) k.box(0, 0, 0, w + 0.03, r * 0.9, 0.05, '#7c8086', (i * Math.PI) / 3); return k.geo(); }
  k.on('rubber').add(new THREE.CylinderGeometry(r, r, w * 0.72, 24), '#1b1b1d', 0, 0, 0, 0, 0, side); for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(r - 0.04, 0.042, 6, 24), '#202022', s * w * 0.36, 0, 0, 0, side);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832; k.box(0, Math.cos(a) * r, Math.sin(a) * r, w * 0.75, 0.016, 0.045, '#101012', a); }
  k.on('metal').add(new THREE.CylinderGeometry(r * 0.6, r * 0.6, w * 0.8, 18), '#c4c8cc', 0, 0, 0, 0, 0, side).add(new THREE.CylinderGeometry(r * 0.2, r * 0.24, w + 0.05, 10), '#8d9298', 0, 0, 0, 0, 0, side); for (let i = 0; i < 5; i++) { const a = i * 1.2566; k.add(new THREE.CylinderGeometry(0.018, 0.018, w + 0.03, 6), '#4b4f55', 0, Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38, 0, 0, side); }
  return k.geo();
}
function person(k, x, y, z, shirt, { sit = false, skin = '#9a6238', hair = '#18120e', wave = false, legs = '#2b3348', seg = 12 } = {}) {
  const q = fine ? seg : 9; k.on('cloth');
  if (sit) k.box(x, y + 0.1, z - 0.2, 0.36, 0.16, 0.46, legs); else for (const s of [-1, 1]) if (fine) k.rod([x + s * 0.09, y + 0.05, z], [x + s * 0.11, y - 0.78, z], 0.06, legs, 0.095, 7); else k.box(x + s * 0.1, y - 0.42, z, 0.14, 0.84, 0.17, legs);
  k.ball(x, y + 0.36, z, 0.25, shirt, 0.95, 1.35, 0.7, q).on('skin').ball(x, y + 0.87, z, 0.155, skin, 1, 1.12, 1, q).ball(x, y + 0.93, z + 0.025, 0.163, hair, 1.02, 0.95, 1, q);
  if (fine) { k.rod([x, y + 0.62, z], [x, y + 0.78, z], 0.06, skin); for (const s of [-1, 1]) { k.ball(x + s * 0.155, y + 0.86, z, 0.035, skin, 0.6, 1, 1, 6); if (!sit) k.on('rubber').box(x + s * 0.11, y - 0.81, z - 0.04, 0.1, 0.07, 0.24, '#2a211c').on('skin'); } }
  for (const s of [-1, 1]) if (wave && s > 0) k.rod([x + 0.22, y + 0.55, z], [x + 0.42, y + 1.1, z], 0.055, skin); else {
    const b = [x + s * 0.27, y + 0.18, z - (sit ? 0.42 : 0.04)]; if (!fine) { k.rod([x + s * 0.24, y + 0.55, z], b, 0.055, sit ? shirt : skin); continue; }
    const e = sit ? [x + s * 0.31, y + 0.3, z - 0.16] : [x + s * 0.28, y + 0.3, z]; k.on('cloth').rod([x + s * 0.2, y + 0.56, z], e, 0.06, shirt).on('skin').rod(e, sit ? [x + s * 0.24, y + 0.47, z - 0.46] : [x + s * 0.27, y + 0.03, z - 0.05], 0.045, skin); }
  return k.on('paint');
}
// The small parts of the auto: most are at the back, which is what the player looks at
function trim(k) {
  const CH = '#dfe3e6', side = Math.PI / 2;
  k.on('cloth'); for (const z of [-0.3, 0.1, 0.5, 0.88]) k.rod([-0.66, 1.915, z], [0.66, 1.915, z], 0.018, '#e0a106'); // ribs under the canvas roof
  for (const s of [-1, 1]) {
    k.on('cloth').rod([s * 0.655, 1.9, -0.36], [s * 0.655, 1.9, 0.96], 0.022, '#1c1e22').rod([s * 0.66, 1.0, 1.0], [s * 0.66, 1.68, 1.0], 0.02, '#1c1e22');
    k.on('chrome').rod([s * 0.68, 0.72, -0.3], [s * 0.68, 0.72, 0.8], 0.018, CH).rod([s * 0.665, 1.03, -1.0], [s * 0.665, 1.03, 1.05], 0.014, CH);
    k.on('body').add(new THREE.TorusGeometry(0.34, 0.045, 6, 14, Math.PI), '#0d6331', s * 0.655, 0.32, 0.85, 0, side); // mudguard
    k.on('rubber').box(s * 0.52, 0.16, 1.24, 0.2, 0.2, 0.02, '#151517', -0.12);
    k.on('chrome').box(s * 0.4, 0.55, 1.318, 0.21, 0.16, 0.03, CH).box(s * 0.58, 0.55, 1.312, 0.13, 0.13, 0.03, CH).on('lamp').box(s * 0.4, 0.55, 1.335, 0.17, 0.12, 0.03, '#e3241b').box(s * 0.58, 0.55, 1.33, 0.09, 0.1, 0.03, '#ff9d1c');
    k.on('chrome').add(new THREE.CylinderGeometry(0.085, 0.07, 0.04, 14), CH, s * 0.82, 1.42, -0.9, side).on('glass').add(new THREE.CylinderGeometry(0.072, 0.072, 0.01, 14), '#9fb4c0', s * 0.82, 1.42, -0.876, side);
    k.on('lamp').ball(s * 0.46, 0.98, -1.06, 0.045, '#ff9d1c', 1, 1, 1, 7);
    k.on('metal').rod([s * 0.5, 0.33, 0.85], [s * 0.42, 0.62, 0.95], 0.035, '#8b9096').on('chrome').rod([s * 0.45, 0.3, 1.38], [s * 0.45, 0.44, 1.38], 0.022, CH);
  }
  k.on('chrome').rod([-0.62, 0.37, 1.385], [0.62, 0.37, 1.385], 0.032, CH, 0.032, 8).add(new THREE.TorusGeometry(0.135, 0.022, 7, 18), CH, 0, 0.85, -1.3).on('lamp').ball(0, 0.85, -1.27, 0.125, '#fff3cf', 1, 1, 0.6, 14);
  k.on('metal').rod([0.34, 0.24, 0.7], [0.34, 0.22, 1.42], 0.036, '#7d7f82', 0.036, 9).on('matt').rod([0.34, 0.22, 1.415], [0.34, 0.22, 1.43], 0.028, '#0b0b0c', 0.028, 9); // exhaust
  k.on('matt').box(0, 0.34, 1.18, 0.7, 0.2, 0.2, '#2a2c30'); for (let i = 0; i < 6; i++) k.on('metal').box(-0.25 + i * 0.1, 0.34, 1.29, 0.03, 0.15, 0.02, '#5c6066');
  k.on('metal').rod([-0.42, 2.0, -0.2], [0.42, 2.0, -0.2], 0.015, CH).rod([-0.42, 2.0, 0.5], [0.42, 2.0, 0.5], 0.015, CH); for (const s of [-1, 1]) k.rod([s * 0.42, 2.0, -0.25], [s * 0.42, 2.0, 0.55], 0.015, CH); // luggage rail
  k.on('cloth').add(new THREE.CylinderGeometry(0.11, 0.11, 0.75, 12), '#7b3b2a', 0, 2.06, 0.3, 0, 0, side).add(new THREE.CylinderGeometry(0.113, 0.113, 0.05, 12), '#e9d9b0', 0.22, 2.06, 0.3, 0, 0, side).add(new THREE.CylinderGeometry(0.113, 0.113, 0.05, 12), '#e9d9b0', -0.22, 2.06, 0.3, 0, 0, side); // bedroll
  for (let i = 0; i < 5; i++) k.box(-0.44 + i * 0.22, 1.16, 0.85, 0.2, 0.46, 0.05, '#7a3a26'); // seat back
  k.on('paint').box(0.42, 1.12, -0.86, 0.15, 0.17, 0.12, '#e9e6da').on('glass').box(0.42, 1.14, -0.795, 0.11, 0.06, 0.01, '#5a1010'); // fare meter
  k.on('metal').rod([-0.28, 1.0, -1.02], [0.05, 1.3, -0.84], 0.01, '#222'); for (let i = 0; i < 13; i++) { const a = (i / 12) * 2 - 1; k.on('leaf').ball(a * 0.5, 1.66 - (1 - a * a) * 0.13, -0.74, 0.036, i % 2 ? '#ff8a1a' : '#ffc928', 1, 1, 1, 6); } // marigolds over the windscreen
  k.on('paint').box(0, 1.735, 1.335, 1.1, 0.05, 0.02, '#c8201d').box(0, 0.735, 1.345, 1.12, 0.035, 0.02, '#f3f0e6'); k.on('leaf').ball(-0.5, 0.33, 1.42, 0.035, '#f4dc3a', 1, 1, 1, 6).rod([-0.5, 0.28, 1.42], [-0.47, 0.18, 1.42], 0.012, '#2f9e3c');
}
export function auto() {
  const g = new THREE.Group(), k = new Kit().on('body');
  k.slab([[1.22, 0.32], [1.28, 0.95], [0.9, 1.0], [0.85, 0.72], [-0.35, 0.68], [-0.6, 1.0], [-1.0, 1.08], [-1.22, 0.8], [-1.28, 0.45], [-0.9, 0.3]], 1.26, GRN, 0, null, 0.05); k.on('matt');
  k.slab([[1.26, 0.95], [1.2, 1.72], [0.95, 1.9], [-0.35, 1.9], [-0.66, 1.76], [-0.58, 1.66], [-0.3, 1.78], [0.86, 1.78], [1.0, 1.66], [1.02, 0.95]], 1.3, YEL, 0, null, 0.03);
  k.on('paint').box(0, 0.98, -0.05, 1.33, 0.05, 2.2, YEL).box(0, 0.82, 0.62, 1.1, 0.16, 0.5, '#5a2a1c').box(0, 1.15, 0.92, 1.1, 0.5, 0.12, '#5a2a1c').box(0, 0.84, -0.28, 0.42, 0.12, 0.36, DARK);
  for (const s of [-1, 1]) k.rod([s * 0.6, 1.02, -0.98], [s * 0.6, 1.73, -0.63], 0.04, YEL); // the windscreen is open, so the driver shows
  for (const s of [-1, 1]) k.rod([s * 0.62, 1.0, 0.3], [s * 0.62, 1.84, 0.26], 0.025, DARK).box(s * 0.4, 0.55, 1.31, 0.17, 0.12, 0.04, '#e3241b').box(s * 0.58, 0.55, 1.305, 0.1, 0.1, 0.04, '#ff9d1c').rod([s * 0.5, 1.3, -0.88], [s * 0.78, 1.4, -0.92], 0.015, DARK).box(s * 0.82, 1.42, -0.92, 0.13, 0.17, 0.03, DARK);
  k.box(0, 0.36, 1.3, 1.2, 0.09, 0.12, DARK).ball(0, 0.85, -1.24, 0.13, '#fff3cf').box(0, 1.93, 0.1, 0.9, 0.05, 1, '#d99d08').rod([-0.3, 1.18, -0.7], [0.3, 1.18, -0.7], 0.022, DARK).rod([0, 0.8, -0.95], [0, 1.18, -0.7], 0.03, DARK).box(0, 0.42, -1.12, 0.26, 0.2, 0.42, DARK);
  person(k, 0, 0.72, -0.22, '#b58b4a', { sit: true, legs: '#b58b4a' });
  if (fine) trim(k);
  g.add(new THREE.Mesh(k.geo(), mats.solid));
  const art = canvasTex(256, 192, (c) => {
    c.fillStyle = YEL; c.fillRect(0, 0, 256, 192); c.fillStyle = '#20242b'; c.beginPath(); c.moveTo(50, 22); c.lineTo(206, 22); c.lineTo(216, 80); c.lineTo(40, 80); c.fill(); c.fillStyle = 'rgba(180,215,240,.35)'; c.beginPath(); c.moveTo(70, 26); c.lineTo(110, 26); c.lineTo(85, 76); c.lineTo(48, 76); c.fill();
    c.textAlign = 'center'; c.fillStyle = '#b3161b'; c.font = 'italic 700 34px "Barlow Condensed", sans-serif'; c.fillText('HORN OK PLEASE', 128, 116); c.fillStyle = '#fff'; c.fillRect(66, 132, 124, 34); c.strokeStyle = '#222'; c.lineWidth = 3; c.strokeRect(66, 132, 124, 34); c.fillStyle = '#111'; c.font = '600 27px "Barlow Condensed", sans-serif'; c.fillText('KA 05 AR 2027', 128, 158, 112);
  });
  mats.back ||= picture(art); const back = new THREE.Mesh(((p) => (fine ? small(p) : p))(dress(new THREE.PlaneGeometry(1.22, 0.98), YEL, 'body')), mats.back); back.position.set(0, 1.23, 1.36); back.rotation.x = -0.07; g.add(back);
  const guest = person(new Kit(), 0.27, 0.78, 0.5, '#d6336c', { sit: true, legs: '#6a2c91' }); g.guest = new THREE.Mesh(guest.geo(), mats.solid); g.guest.visible = false; g.add(g.guest);
  const w = wheel(); g.wheels = [[0, -1.08], [-0.52, 0.85], [0.52, 0.85]].map(([x, z]) => { const m = new THREE.Mesh(w, mats.solid); m.position.set(x, 0.3, z); g.add(m); return m; });
  return g;
}

const CARS = ['#d8dde2', '#a3262a', '#2f5f9a', '#f2f2ee', '#59636e'];
const tyre = (k, x, r, w, z, n) => { k.on('rubber').add(new THREE.CylinderGeometry(r, r, w, fine ? 18 : 12), '#15161a', x, r, z, 0, 0, Math.PI / 2); if (fine) k.on('metal').add(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.02, 14), '#b9bec4', x, r, z, 0, 0, Math.PI / 2).on('matt').add(new THREE.CylinderGeometry(r * 0.2, r * 0.2, w + 0.04, 8), '#555a60', x, r, z, 0, 0, Math.PI / 2); return k.on('paint'); };
function car(c) {
  const k = new Kit(), D = '#17191d'; k.on('body').slab(fine ? [[2, 0.36], [2.02, 0.62], [1.98, 0.9], [1.82, 1.0], [1.3, 1.02], [-0.98, 1.0], [-1.6, 0.92], [-1.95, 0.8], [-2.02, 0.55], [-1.98, 0.36]] : [[2, 0.4], [2, 0.92], [1.3, 1.0], [-1.0, 1.0], [-1.95, 0.85], [-2, 0.4]], 1.72, c, 0, null, 0.06);
  k.on('glass').slab([[1.55, 1.0], [1.2, 1.5], [-0.35, 1.52], [-1.0, 1.0]], 1.5, '#1e252d', 0, null, 0.04); k.on('body').box(0, 1.55, 0.42, 1.3, 0.05, 1.5, c);
  for (const s of [-1, 1]) { k.on('lamp').box(s * 0.65, 0.78, 2.05, 0.32, 0.16, 0.05, '#d3201c'); for (const z of [-1.25, 1.25]) tyre(k, s * 0.8, 0.33, 0.2, z); }
  k.box(0, 0.6, 2.06, 0.5, 0.14, 0.03, '#f4f4f0'); if (!fine) return k.geo();
  k.on('matt').box(0, 0.4, 2.03, 1.66, 0.16, 0.14, D).box(0, 0.4, -2.0, 1.66, 0.16, 0.14, D).box(0, 0.6, 2.078, 0.42, 0.05, 0.01, '#222').on('chrome').box(0, 0.93, 2.03, 0.9, 0.035, 0.03, '#dfe3e6').box(0, 0.62, -2.04, 0.8, 0.16, 0.04, '#b8bcc0');
  for (const s of [-1, 1]) {
    k.on('body').rod([s * 0.72, 1.02, -0.98], [s * 0.66, 1.54, -0.34], 0.035, c).rod([s * 0.66, 1.54, 1.18], [s * 0.72, 1.02, 1.54], 0.05, c).rod([s * 0.75, 1.02, 0.32], [s * 0.68, 1.53, 0.32], 0.035, c).box(s * 0.98, 1.08, -0.62, 0.2, 0.13, 0.1, c);
    k.on('chrome').box(s * 0.905, 0.86, 0.1, 0.02, 0.03, 0.16, '#dfe3e6').box(s * 0.905, 0.86, 1.0, 0.02, 0.03, 0.16, '#dfe3e6').on('matt').box(s * 0.9, 0.56, 0, 0.03, 0.07, 2, D).box(s * 0.888, 0.76, 0.33, 0.01, 0.46, 0.012, D);
    k.on('lamp').box(s * 0.65, 0.66, 2.058, 0.3, 0.06, 0.05, '#ff9d1c').box(s * 0.65, 0.72, -2.0, 0.34, 0.15, 0.08, '#fdf6dd'); for (const z of [-1.25, 1.25]) k.on('matt').add(new THREE.TorusGeometry(0.37, 0.04, 5, 14, Math.PI), D, s * 0.87, 0.34, z, 0, Math.PI / 2);
  } return k.geo();
}
function bus() {
  const k = new Kit(), c = '#1f62b5', D = '#1d242c'; k.on('body'); if (fine) k.slab([[4.7, 0.5], [4.7, 2.8], [4.45, 3.0], [-4.5, 3.0], [-4.7, 2.7], [-4.7, 0.5]], 2.4, c, 0, null, 0.08); else k.box(0, 1.75, 0, 2.4, 2.5, 9.4, c);
  k.on('paint').box(0, 1.15, 0, 2.43, 0.16, 9.42, '#f3f3ee').box(0, 3.02, 0, 2.2, 0.1, 9, '#e8e9e6').on('glass').box(0, 2.25, 4.7, 1.8, 0.85, 0.05, D).on('lamp').box(0, 2.86, 4.71, 1.5, 0.24, 0.05, '#ffb21a').on('matt').box(0, 0.62, 4.72, 2.3, 0.16, 0.12, '#24262a').on('paint').box(0.45, 1.0, 4.72, 0.5, 0.16, 0.03, '#f4f4f0');
  for (const s of [-1, 1]) { k.on('glass'); for (let i = 0; i < 7; i++) k.box(s * 1.2, 2.25, -3.7 + i * 1.2, 0.05, 0.75, 0.95, D); k.on('lamp').box(s * 0.98, 0.95, 4.72, 0.24, 0.34, 0.05, '#e02a20'); for (const z of [-3, 2.9]) tyre(k, s * 1.05, 0.48, 0.3, z); }
  if (!fine) return k.geo();
  k.on('metal').box(0, 2.7, 4.73, 1.9, 0.04, 0.03, '#c9cdd1').box(0, 1.8, 4.73, 1.9, 0.04, 0.03, '#c9cdd1').box(0, 2.25, 4.735, 0.04, 0.88, 0.02, '#c9cdd1'); for (let i = 0; i < 6; i++) k.on('matt').box(-0.45, 0.9 + i * 0.05, 4.73, 0.7, 0.02, 0.03, '#0f2f58');
  for (const s of [-1, 1]) {
    k.on('metal').rod([s * 1.18, 1.98, -4.3], [s * 1.18, 1.98, 4.2], 0.02, '#c9cdd1').rod([s * 1.24, 2.12, -4.3], [s * 1.24, 2.12, 4.2], 0.014, '#c9cdd1').rod([s * 0.95, 3.2, -4], [s * 0.95, 3.2, 4], 0.025, '#9aa0a6'); for (let i = 0; i < 5; i++) k.rod([s * 0.95, 3.03, -4 + i * 2], [s * 0.95, 3.2, -4 + i * 2], 0.02, '#9aa0a6');
    k.on('lamp').box(s * 0.98, 1.24, 4.73, 0.2, 0.12, 0.05, '#ff9d1c').on('matt').box(s * 1.22, 0.62, 0, 0.03, 0.14, 4.6, '#14171b').on('rubber').box(s * 1.0, 0.36, 3.5, 0.34, 0.36, 0.03, '#141416'); for (const z of [-3, 2.9]) k.on('matt').add(new THREE.TorusGeometry(0.54, 0.05, 5, 16, Math.PI), '#122a4a', s * 1.21, 0.48, z, 0, Math.PI / 2);
  }
  for (let i = 0; i < 9; i++) k.on('metal').rod([0.72, 1.25 + i * 0.22, 4.78], [1.02, 1.25 + i * 0.22, 4.78], 0.014, '#c9cdd1'); k.rod([0.72, 1.1, 4.78], [0.72, 3.15, 4.78], 0.018, '#c9cdd1').rod([1.02, 1.1, 4.78], [1.02, 3.15, 4.78], 0.018, '#c9cdd1');
  k.on('cloth').box(-0.3, 3.3, 1, 0.9, 0.45, 1.2, '#8a6a43', 0, 0.1).box(0.35, 3.27, -0.6, 0.7, 0.38, 1.0, '#4d6b4f', 0, -0.15); return k.geo();
}
function cow() {
  const k = new Kit().on('cloth'), w = '#efe9df', b = '#6d4a33'; k.ball(0, 1.0, 0, 0.5, w, 0.82, 0.86, 1.55, 12).ball(0.12, 1.12, 0.3, 0.36, b, 0.95, 0.8, 0.9).ball(0, 1.32, -0.42, 0.26, w, 0.8, 0.9, 1).rod([0, 1.15, -0.6], [0, 1.45, -0.98], 0.2, w, 0.16, 8).ball(0, 1.48, -1.12, 0.2, w, 0.85, 0.95, 1.35).ball(0, 1.42, -1.33, 0.13, '#caa08c', 1, 0.8, 0.8).box(0, 1.0, -0.62, 0.3, 0.09, 0.4, '#e8742a', 0.7);
  for (const s of [-1, 1]) { k.rod([s * 0.1, 1.62, -1.05], [s * 0.24, 1.88, -1.1], 0.04, '#3a2f28', 0.012).ball(s * 0.26, 1.55, -1.02, 0.1, w, 1.4, 0.6, 0.6, 7).ball(s * 0.14, 1.53, -1.24, 0.035, '#111', 1, 1, 1, 6); for (const z of [-0.5, 0.52]) k.rod([s * 0.24, 0.8, z], [s * 0.24, 0.02, z], 0.09, w, 0.065); } k.rod([0, 1.2, 0.76], [0.05, 0.6, 0.86], 0.035, w).ball(0.05, 0.55, 0.86, 0.08, b, 1, 1.5, 1, 6); return k.geo();
}
function cart() {
  const k = new Kit(); k.on('wood').box(0, 0.85, 0, 1.45, 0.12, 2.3, '#8a5a30'); for (const s of [-1, 1]) { k.box(s * 0.7, 0.98, 0, 0.06, 0.16, 2.3, '#a87040'); for (const z of [-0.7, 0.7]) k.add(new THREE.TorusGeometry(0.38, 0.045, 5, 14), '#222', s * 0.62, 0.4, z, 0, Math.PI / 2).box(s * 0.62, 0.4, z, 0.04, 0.72, 0.05, '#999').box(s * 0.62, 0.4, z, 0.04, 0.05, 0.72, '#999'); }
  k.on('skin'); const r = rand(4), col = ['#f28c1c', '#e8372c', '#6fae2e', '#f7d13a']; for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) k.ball((j % 3 - 1) * 0.4 + r() * 0.1, 1.05 + (j > 5 ? 0.17 : 0), -0.85 + i * 0.56 + (j / 8) * 0.3, 0.15, col[i], 1, 1, 1, 6);
  k.on('cloth'); for (const x of [-0.65, 0.65]) for (const z of [-1, 1]) k.rod([x, 0.9, z], [x, 1.95, z], 0.025, '#ddd'); k.box(-0.36, 2.02, 0, 0.75, 0.05, 2.4, '#e23c30', 0, 0, 0.2).box(0.36, 2.02, 0, 0.75, 0.05, 2.4, '#fbf6e9', 0, 0, -0.2); return k.geo();
}
function barrier() { const k = new Kit(); for (const y of [0.42, 0.78]) for (let i = 0; i < 6; i++) k.box(-0.85 + i * 0.34, y, 0, 0.34, 0.22, 0.08, i % 2 ? '#fff' : '#e1261c'); for (const s of [-1, 1]) k.rod([s * 0.8, 0, -0.3], [s * 0.8, 0.95, 0], 0.035, '#444').rod([s * 0.8, 0, 0.3], [s * 0.8, 0.95, 0], 0.035, '#444').ball(s * 0.8, 1.0, 0, 0.09, '#ffb21a', 1, 1, 1, 7); return k.geo(); }
function crates() { const k = new Kit().on('wood'); for (const [x, y, z, a] of [[-0.45, 0.27, 0, 0.1], [0.35, 0.27, 0.05, -0.15], [-0.05, 0.68, 0, 0.35]]) { k.box(x, y, z, 0.68, y > 0.5 ? 0.36 : 0.52, 0.62, '#b07a40', 0, a); k.box(x, y, z, 0.71, 0.1, 0.65, '#8a5a2a', 0, a); } return k.geo(); }
function pothole() { const k = new Kit().on('road'), ring = (r, y, c, seed) => { const q = rand(seed), g = new THREE.CircleGeometry(1, 14), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const s = r * (0.85 + (i === p.count - 1 ? 0 : q() * 0.3)); p.setXY(i, p.getX(i) * s, p.getY(i) * s); } k.add(g, c, 0, y, 0, -Math.PI / 2, 0, 0, 0.9, 1.15, 1); }; ring(1, 0.02, '#6b6058', 3); ring(0.8, 0.028, '#241f1c', 5); k.on('glass'); ring(0.45, 0.034, fine ? '#2a3238' : '#4f6f86', 8); return k.geo(); }
function stop(c, wait) {
  const k = new Kit(); if (wait) person(k, 0.95, 0.86, 0, '#d6336c', { wave: true, legs: '#6a2c91' });
  k.rod([1.15, 0, wait ? 1.2 : 0], [1.15, 2.7, wait ? 1.2 : 0], 0.045, '#e8e8e8').box(1.15, 2.75, wait ? 1.2 : 0, 0.85, 0.6, 0.06, c).box(1.15, 2.75, (wait ? 1.2 : 0) + 0.035, 0.5, 0.1, 0.02, '#fff').box(1.15, 2.75, (wait ? 1.2 : 0) + 0.035, 0.1, wait ? 0.4 : 0.1, 0.02, '#fff'); return k.geo();
}
function zone(c) { const k = new Kit(); k.box(0, 0.03, 0, 2.3, 0.02, 5.6, c); for (const s of [-1, 1]) k.box(s * 1.12, 0.35, 0, 0.05, 0.7, 5.6, c); return k.geo(); }
const item = {
  magnet: () => { const k = new Kit(); k.add(new THREE.TorusGeometry(0.34, 0.13, 7, 14, Math.PI), '#e1261c', 0, 0.05); for (const s of [-1, 1]) k.box(s * 0.34, -0.08, 0, 0.25, 0.28, 0.25, '#e1261c').box(s * 0.34, -0.3, 0, 0.26, 0.17, 0.26, '#eef1f4'); return k; },
  double: () => { const k = new Kit(); k.add(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 18), '#2fae5a', 0, 0, 0, Math.PI / 2); for (const s of [-1, 1]) k.box(-0.14, 0, s * 0.06, 0.3, 0.07, 0.02, '#fff', 0, 0, 0.8).box(-0.14, 0, s * 0.06, 0.3, 0.07, 0.02, '#fff', 0, 0, -0.8).box(0.17, 0, s * 0.06, 0.09, 0.36, 0.02, '#fff'); return k; },
  // Lemon and chillies, the charm that hangs on many vehicles
  shield: () => { const k = new Kit().ball(0, -0.22, 0, 0.23, '#f8d92a', 1, 0.9, 1); k.rod([0, 0.55, 0], [0, -0.4, 0], 0.02, '#222'); for (let i = 0; i < 6; i++) { const a = i * 1.05; k.rod([0, 0.1 + i * 0.05, 0], [Math.cos(a) * 0.34, 0.32 + i * 0.03, Math.sin(a) * 0.34], 0.05, '#2f9e3c', 0.012); } return k; },
};
export function library() {
  const coin = new Kit().on('coin').add(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 14), '#ffc21a', 0, 0, 0, Math.PI / 2); for (const s of [-1, 1]) coin.box(0, 0.08, s * 0.04, 0.26, 0.045, 0.02, '#b87400').box(0, 0, s * 0.04, 0.26, 0.045, 0.02, '#b87400').box(0.02, -0.07, s * 0.04, 0.05, 0.2, 0.02, '#b87400', 0, 0, 0.6);
  const lib = { coin: coin.geo(), cow: cow(), bus: bus(), cart: cart(), barrier: barrier(), crates: crates(), pothole: pothole(), pickup: stop('#1f9d4d', true), drop: stop('#e1261c', false), zoneUp: zone('#36d06f'), zoneDown: zone('#ff5a4a') };
  CARS.forEach((c, i) => { lib['car' + i] = car(c); }); for (const k in item) lib[k] = item[k]().geo(); return lib;
}

// ---------- the city: a few 48 m pieces that are used again and again
export const PIECE = 48;
const NAMES = ['CHAI ADDA', 'RAJA TYRES', 'DOSA CORNER', 'SHARMA SWEETS', 'KIRANA STORE', 'BOMBAY CUTS', 'PAAN PALACE', 'MOBILE DUKAAN', 'SAREE HOUSE', 'JUICE POINT', 'BOOK STALL', 'LUCKY TAILOR', 'STEEL CENTRE', 'FLOWER MART', 'CYCLE WORKS', 'TIFFIN ROOM'], SIGN = ['#b3161b', '#14508c', '#0d6b3c', '#d97706', '#5b2a86', '#0f172a'];
const WALL = ['#e9c98f', '#d98f6c', '#9fc3c0', '#f1e2c4', '#c7b0d3', '#e3a6a0', '#b7cc9a', '#8fb1d1'];
// Small parts that make a house front: a hood over the window, bars, a sill, pots
function windowTrim(k, f, s, y, z, r, col) {
  k.box(f - s * 0.3, y + 0.78, z, 0.62, 0.07, 1.55, col.clone().multiplyScalar(0.8), 0, 0, s * 0.12).box(f - s * 0.14, y - 0.72, z, 0.3, 0.08, 1.45, '#d9d2c4'); if (r() < 0.55) { k.on('metal'); for (let i = -2; i <= 2; i++) k.box(f - s * 0.17, y, z + i * 0.21, 0.02, 1.15, 0.02, '#3a3f45'); k.on('wall'); } else k.on('wood').box(f - s * 0.125, y, z, 0.03, 1.12, 0.05, '#e8e2d4').box(f - s * 0.125, y + 0.12, z, 0.03, 0.05, 1.02, '#e8e2d4').on('wall');
  const q = r(); if (q < 0.22) k.on('paint').box(f - s * 0.35, y - 0.98, z + 0.2, 0.5, 0.42, 0.72, '#dcdedd').on('matt').add(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 12), '#2b2e33', f - s * 0.61, y - 0.98, z + 0.1, 0, 0, Math.PI / 2).on('wall'); else if (q < 0.42) for (let i = -1; i < 2; i++) k.add(new THREE.CylinderGeometry(0.09, 0.07, 0.15, 7), '#b5613c', f - s * 0.2, y - 0.6, z + i * 0.35).on('leaf').ball(f - s * 0.2, y - 0.42, z + i * 0.35, 0.15, i ? '#4f9a3c' : '#c93a5a', 1, 1, 1, 6).on('wall');
}
function balcony(base, k, f, s, y, z, w, col) {
  base.on('wall').box(f - s * 0.5, y, z, 1.05, 0.14, w, col.clone().multiplyScalar(0.8)).on('metal').box(f - s * 1.0, y + 0.95, z, 0.05, 0.05, w, '#40454b').on('wall'); k.on('metal').box(f - s * 1.0, y + 0.95, z, 0.05, 0.05, w, '#40454b').box(f - s * 1.0, y + 0.2, z, 0.03, 0.03, w, '#40454b'); const n = Math.round(w / 0.32); for (let i = 0; i <= n; i++) k.box(f - s * 1.0, y + 0.52, z - w / 2 + (i / n) * w, 0.025, 0.85, 0.025, '#40454b'); for (const e of [-1, 1]) k.box(f - s * 0.5, y + 0.95, z + (e * w) / 2, 1, 0.04, 0.04, '#40454b');
  for (let i = 0; i < 3; i++) k.on('cloth').box(f - s * 1.04, y + 0.62, z - w * 0.3 + i * w * 0.27, 0.02, 0.62, w * 0.17, ['#e8dcc0', '#c8443a', '#3f77b0'][i]); k.on('wall');
}
function front(base, k, f, s, h, z, w, n, r, col) {
  const dark = col.clone().multiplyScalar(0.68), pale = col.clone().lerp(new THREE.Color('#fff'), 0.3); base.on('wall').box(f - s * 0.12, h - 0.08, z, 0.34, 0.16, w - 0.2, pale).box(f - s * 0.08, 3.98, z, 0.24, 0.12, w - 0.2, pale); for (const e of [-1, 1]) base.box(f - s * 0.05, h / 2, z + e * (w / 2 - 0.32), 0.18, h, 0.34, pale); k.on('wall').box(f - s * 0.09, 0.3, z, 0.12, 0.45, w - 0.3, dark);
  for (let i = 0; i <= n; i++) k.box(f - s * 0.09, 1.4, z - w / 2 + 0.2 + (i * (w - 0.4)) / n, 0.16, 2.5, 0.2, dark); // pillars between the shops
  const pz = z + (w / 2 - 0.6) * (r() < 0.5 ? 1 : -1); k.on('paint').rod([f - s * 0.16, 0.2, pz], [f - s * 0.16, h, pz], 0.05, '#7d6a5a'); // rain pipe
  for (let i = 0; i < n; i++) { const q = r(), x = f - s * 0.45, zz = z - w / 2 + ((i + 0.5) * w) / n; if (q < 0.3) k.on('wood').box(x, 0.42, zz, 0.6, 0.45, 0.9, '#9a6a3a').on('skin').ball(x, 0.7, zz - 0.2, 0.2, '#e8892a', 1, 0.6, 1, 7).ball(x, 0.7, zz + 0.22, 0.2, '#6fae2e', 1, 0.6, 1, 7); else if (q < 0.5) k.on('cloth').ball(x, 0.45, zz, 0.32, '#cdb58a', 1, 0.95, 1, 8).ball(x - s * 0.1, 0.42, zz + 0.5, 0.29, '#d8c7a2', 1, 0.95, 1, 8); else if (q < 0.65) k.on('paint').add(new THREE.CylinderGeometry(0.24, 0.24, 0.72, 11), ['#2f6fb2', '#b5402f'][i % 2], x, 0.54, zz); }
  k.on('cloth'); for (let i = 0; i < Math.floor(w / 0.8); i++) k.box(f - s * 1.5, 2.45, z - w / 2 + 0.7 + i * 0.8, 0.03, 0.2, 0.4, i % 2 ? '#fff' : '#e8b13a'); // edge of the awning
  if (r() < 0.6) { k.on('wall').box(f + s * 1.6, h + 0.95, z, 2.2, 1.5, 2.2, dark).on('metal'); const a = f + s * 0.5; k.rod([a, h, z + 2], [a, h + 2.2, z + 2], 0.03, '#777').rod([a, h + 2, z + 1.5], [a, h + 2, z + 2.5], 0.015, '#777').rod([a, h + 1.7, z + 1.6], [a, h + 1.7, z + 2.4], 0.015, '#777'); }
}
function crown(k, x, z, g, r) {
  k.on('leaf'); const C = new THREE.Color(g); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i ? 0.55 + 0.6 * r() : 0, R = 0.55 + r() * 0.38, y = 3.7 + r() * 1.5, b = new THREE.SphereGeometry(R, 8, 5), p = b.attributes.position; for (let j = 0; j < p.count; j++) { const u = p.getX(j), v = p.getY(j), w = p.getZ(j), q = 1 + 0.2 * Math.sin(u * 7 + i) * Math.sin(v * 8 + i * 2) + 0.12 * Math.sin(w * 11 + u * 5); p.setXYZ(j, u * q, v * q * 0.85, w * q); } k.add(b, C.clone().multiplyScalar(0.72 + (y - 3.7) * 0.32), x + Math.cos(a) * d, y, z + Math.sin(a) * d); }
}
function street(base, k, r) { // wires that sag from pole to pole, a transformer, a cooler and bins
  for (const s of [-1, 1]) {
    k.on('matt'); for (let q = 0; q < 3; q++) for (let i = 0; i < 6; i++) { const y = (t) => 6.35 - q * 0.22 - Math.sin(t * Math.PI) * (0.9 + q * 0.25), a = i / 6, b = (i + 1) / 6; k.rod([s * (5.45 + q * 0.05), y(a), -PIECE / 2 + a * PIECE], [s * (5.45 + q * 0.05), y(b), -PIECE / 2 + b * PIECE], 0.018, '#15171a', 0.018, 3); }
    k.on('metal').box(s * 5.75, 1.1, 0, 0.45, 0.8, 0.6, '#6f7a80').box(s * 5.75, 1.52, 0, 0.55, 0.06, 0.7, '#59636a').on('lamp').box(s * 5.52, 1.2, 0, 0.02, 0.2, 0.2, '#f1c40f').on('paint').add(new THREE.CylinderGeometry(0.24, 0.2, 0.7, 10), s > 0 ? '#2c7a5b' : '#33629e', s * 5.7, 0.53, 9 + r() * 4);
  }
  base.on('paint').rod([-5.45, 7.05, PIECE / 2 - 2], [5.45, 7.05, PIECE / 2 - 2], 0.012, '#eee', 0.012, 3);
}
export function piece(seed) {
  const r = rand(seed), k = new Kit(), pick = (a) => a[Math.floor(r() * a.length)], signs = [], L = PIECE, land = fine ? new Kit() : k, near = fine ? new Kit() : null, casts = [], rays = [];
  land.on('road').box(0, -0.1, 0, 9.6, 0.2, L, '#3d4046'); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) land.box(s * 1.35, 0.006, -L / 2 + 4 + i * 8, 0.13, 0.012, 3.4, '#e9e6da');
  for (const s of [-1, 1]) {
    land.on('road').box(s * 4.55, 0.006, 0, 0.12, 0.012, L, '#f0b429'); k.on('wall'); for (let i = 0; i < 16; i++) k.box(s * 4.95, 0.1, -L / 2 + 1.5 + i * 3, 0.3, 0.24, 3, i % 2 ? '#f2f0e8' : '#26282c');
    land.on('pave').box(s * 6.6, 0.06, 0, 3, 0.24, L, '#a89f92'); land.box(s * 24, -0.05, 0, 32, 0.2, L, '#8d8370');
    for (let z = -L / 2; z < L / 2 - 4; ) {
      const w = Math.min(L / 2 - z, 8 + r() * 6), d = 8 + r() * 3, fl = 1 + Math.floor(r() * 4), h = fl * 3.1 + 0.6, c = pick(WALL), x = s * (8.2 + d / 2), zc = z + w / 2, f = s * 8.2; z += w; const col = new THREE.Color(c);
      if (fine && s < 0) casts.push([zc - w / 2, zc + w / 2, h]);
      k.on('wall').box(x, h / 2, zc, d, h, w - 0.25, c).box(x, h + 0.2, zc, d + 0.2, 0.45, w - 0.1, col.clone().multiplyScalar(0.72)); if (r() < 0.6) k.add(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 9), '#22272d', x + (r() - 0.5) * 3, h + 1.1, zc);
      const n = Math.max(2, Math.floor(w / 3.2)); k.on('shutter'); for (let i = 0; i < n; i++) k.box(f - s * 0.03, 1.35, zc - w / 2 + ((i + 0.5) * w) / n, 0.12, 2.3, (w / n) * 0.8, pick(['#4a5560', '#7a838c', '#33424f', '#8a5a34']));
      k.on('cloth').box(f - s * 0.75, 2.75, zc, 1.6, 0.1, w - 0.8, pick(['#d8392e', '#2c7a5b', '#e59a25', '#33629e']), 0, 0, s * 0.22); signs.push([f - s * 0.12, 3.35, zc, s, Math.min(w - 1.2, 7)]);
      for (let q = 1; q < fl; q++) { for (let i = 0; i < n; i++) { const zz = zc - w / 2 + ((i + 0.5) * w) / n; const lit = r() < 0.3; k.on('wall').box(f - s * 0.02, q * 3.1 + 2.1, zz, 0.12, 1.35, 1.25, '#f4efe4').on(lit ? 'lamp' : 'glass').box(f - s * 0.06, q * 3.1 + 2.1, zz, 0.12, 1.1, 1.0, lit ? '#ffd98a' : '#2b3a48').on('wall'); if (fine) windowTrim(near, f, s, q * 3.1 + 2.1, zz, r, col); } if (r() < 0.4) { if (fine) balcony(k, near, f, s, q * 3.1 + 0.72, zc, w * 0.6, col); else k.box(f - s * 0.45, q * 3.1 + 1.1, zc, 0.95, 0.9, w * 0.6, col.clone().multiplyScalar(0.85)); } }
      if (fine) front(k, near, f, s, h, zc, w, n, r, col);
      k.on('wall').box(x, h / 2, zc + w / 2 - 0.1, d * 0.5, h * 0.5, 0.06, col.clone().multiplyScalar(0.9));
    }
    for (let i = 0; i < 2; i++) { const z = -L / 2 + 8 + i * 24 + r() * 8, x = s * 5.9; k.on('wood').rod([x, 0, z], [x + 0.15, 3.2, z], 0.17, '#6a4a32', 0.11); if (fine) { near.on('wood').rod([x + 0.1, 2.7, z], [x + 0.75, 4.3, z + 0.45], 0.08, '#6a4a32', 0.03).rod([x + 0.1, 2.8, z], [x - 0.6, 4.2, z - 0.45], 0.08, '#6a4a32', 0.03).on('wall'); for (const e of [-1, 1]) near.box(x + e * 0.5, 0.3, z, 0.1, 0.26, 1.1, '#b9744f').box(x, 0.3, z + e * 0.5, 1.1, 0.26, 0.1, '#b9744f'); } const g = pick(['#3f8a3a', '#4f9a3c', '#2f7a42']); if (fine) { crown(k, x, z, g, r); continue; } k.ball(x, 4.1, z, 1.35, g, 1, 0.85, 1, 7).ball(x + 0.7, 4.7, z + 0.5, 0.95, new THREE.Color(g).multiplyScalar(1.2), 1, 0.85, 1, 7).ball(x - 0.7, 4.5, z - 0.5, 0.95, new THREE.Color(g).multiplyScalar(0.85), 1, 0.85, 1, 7); }
    k.on('metal').rod([s * 5.4, 0, 0], [s * 5.4, 6.6, 0], 0.09, '#59616a', 0.06).rod([s * 5.4, 6.5, 0], [s * 3.9, 6.8, 0], 0.05, '#59616a').box(s * 3.8, 6.76, 0, 0.6, 0.1, 0.25, '#fff2c4');
    for (let i = 0; i < 3; i++) person(near || k, s * (6.2 + r() * 1.4), 1.02, -L / 2 + r() * L, pick(['#e0483e', '#2f7fd6', '#f2b632', '#3aa66a', '#e7e3da', '#8e44ad']), { seg: 7 });
  }
  k.on('cloth'); for (let i = 0; i < 18; i++) k.box(-5.4 + (i + 0.5) * 0.6, 6.9 - Math.sin(((i + 0.5) / 18) * Math.PI) * 0.8, L / 2 - 2, 0.34, 0.4, 0.03, ['#ff8a1a', '#fff', '#1f9d4d', '#e1261c', '#ffc21a'][i % 5], 0, 0, 0.78);
  const g = new THREE.Group(); if (fine) street(k, near, r);
  g.add(new THREE.Mesh(k.geo(), mats.solid));
  if (fine) {
    const l = land.geo(), a = l.attributes.surf, p = l.attributes.position; for (let i = 0; i < a.count; i++) if (a.getX(i) === 5) a.setW(i, -50); // the road can be wet
    const m = new THREE.Mesh(l, mats.land); g.add(m); g.near = new THREE.Mesh(near.geo(), mats.solid); g.add(g.near); // shadows of the houses on the left, slanted the way the sun shines
    const dx = -SUN.x / SUN.y, dz = -SUN.z / SUN.y, strip = (z0, z1, h, x0, x1, y) => { const a = (x0 + 8.2) / dx, b = Math.min((x1 + 8.2) / dx, h - y); if (b <= a) return; const q = new THREE.PlaneGeometry(1, 1, 2, 5), e = q.attributes.position; for (let i = 0; i < e.count; i++) { const t = a + (b - a) * (e.getX(i) + 0.5); e.setXYZ(i, -8.2 + dx * t, y, z0 + (z1 - z0) * (0.5 - e.getY(i)) + dz * t); } casts.done ||= []; casts.done.push(q); };
    for (const [z0, z1, h] of casts) { strip(z0, z1, h, -8.2, -5.1, 0.2); strip(z0, z1, h, -4.8, 5, 0.022); }
    g.add(new THREE.Mesh(mergeGeometries(casts.done), mats.cast)); for (let i = 0; i < 3; i++) { const q = new THREE.PlaneGeometry(1, 1, 1, 1), e = q.attributes.position, z = -L / 2 + (i + r()) * 16, w = 1.5 + r() * 2; for (let j = 0; j < 4; j++) { const t = 11 * (e.getY(j) + 0.5); e.setXYZ(j, -7.5 + dx * (11 - t) , t, z + e.getX(j) * w + dz * (11 - t)); } rays.push(q); }
    g.add(new THREE.Mesh(mergeGeometries(rays), mats.ray)); for (const q of g.children.slice(1)) q.layers.set(HIDDEN);
  }
  mats.sign ||= picture(canvasTex(1024, 1024, (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; NAMES.forEach((t, i) => { const x = (i % 2) * 512, y = (i >> 1) * 128; c.fillStyle = SIGN[i % 6]; c.fillRect(x, y, 512, 128); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 6; c.strokeRect(x + 8, y + 8, 496, 112); c.fillStyle = i % 3 ? '#fff' : '#ffd84a'; c.font = '700 80px "Barlow Condensed", sans-serif'; c.fillText(t, x + 256, y + 69, 460); }); }));
  const planes = signs.map(([x, y, z, s, w]) => { const p = new THREE.PlaneGeometry(w, 1.15), i = Math.floor(r() * 16), uv = p.attributes.uv; for (let q = 0; q < 4; q++) uv.setXY(q, ((i % 2) + uv.getX(q)) / 2, 1 - ((i >> 1) + 1 - uv.getY(q)) / 8); p.rotateY(-s * Math.PI / 2 + s * 0.03); p.translate(x - s * 0.2, y, z); return dress(p, SIGN[i % 6]); });
  const board = mergeGeometries(planes); g.add(new THREE.Mesh(fine ? small(board) : board, mats.sign)); for (const m of g.children) m.geometry.computeBoundingSphere(); return g;
}
