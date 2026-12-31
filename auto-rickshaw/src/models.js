// All models are made here from simple shapes with vertex colours: one mesh and one material each, so weak chips can keep up.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
export const rand = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export class Kit {
  constructor() { this.parts = []; }
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    g.deleteAttribute('uv'); g.clearGroups();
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
  geo() { const g = mergeGeometries(this.parts); g.computeBoundingSphere(); return g; }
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
  sign: null, back: null,
};
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

const YEL = '#f7b90f', GRN = '#12803f', DARK = '#1c1e22';
function wheel(r = 0.3, w = 0.16) {
  const k = new Kit(); k.add(new THREE.CylinderGeometry(r, r, w, 16), '#17181a', 0, 0, 0, 0, 0, Math.PI / 2).add(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 10), '#c9ccd0', 0, 0, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) k.box(0, 0, 0, w + 0.03, r * 0.9, 0.05, '#7c8086', (i * Math.PI) / 3); return k.geo();
}
function person(k, x, y, z, shirt, { sit = false, skin = '#9a6238', hair = '#18120e', wave = false, legs = '#2b3348' } = {}) {
  if (sit) k.box(x, y + 0.1, z - 0.2, 0.36, 0.16, 0.46, legs); else for (const s of [-1, 1]) k.box(x + s * 0.1, y - 0.42, z, 0.14, 0.84, 0.17, legs);
  k.ball(x, y + 0.36, z, 0.25, shirt, 0.95, 1.35, 0.7, 9).ball(x, y + 0.87, z, 0.155, skin, 1, 1.12, 1, 9).ball(x, y + 0.93, z + 0.025, 0.163, hair, 1.02, 0.95, 1, 9);
  for (const s of [-1, 1]) if (wave && s > 0) k.rod([x + 0.22, y + 0.55, z], [x + 0.42, y + 1.1, z], 0.055, skin); else k.rod([x + s * 0.24, y + 0.55, z], [x + s * 0.27, y + 0.18, z - (sit ? 0.42 : 0.04)], 0.055, sit ? shirt : skin); return k;
}
export function auto() {
  const g = new THREE.Group(), k = new Kit();
  k.slab([[1.22, 0.32], [1.28, 0.95], [0.9, 1.0], [0.85, 0.72], [-0.35, 0.68], [-0.6, 1.0], [-1.0, 1.08], [-1.22, 0.8], [-1.28, 0.45], [-0.9, 0.3]], 1.26, GRN, 0, null, 0.05);
  k.slab([[1.26, 0.95], [1.2, 1.72], [0.95, 1.9], [-0.35, 1.9], [-0.66, 1.76], [-0.58, 1.66], [-0.3, 1.78], [0.86, 1.78], [1.0, 1.66], [1.02, 0.95]], 1.3, YEL, 0, null, 0.03);
  k.box(0, 0.98, -0.05, 1.33, 0.05, 2.2, YEL).box(0, 0.82, 0.62, 1.1, 0.16, 0.5, '#5a2a1c').box(0, 1.15, 0.92, 1.1, 0.5, 0.12, '#5a2a1c').box(0, 0.84, -0.28, 0.42, 0.12, 0.36, DARK);
  for (const s of [-1, 1]) k.rod([s * 0.6, 1.02, -0.98], [s * 0.6, 1.73, -0.63], 0.04, YEL); // the windscreen is open, so the driver shows
  for (const s of [-1, 1]) k.rod([s * 0.62, 1.0, 0.3], [s * 0.62, 1.84, 0.26], 0.025, DARK).box(s * 0.4, 0.55, 1.31, 0.17, 0.12, 0.04, '#e3241b').box(s * 0.58, 0.55, 1.305, 0.1, 0.1, 0.04, '#ff9d1c').rod([s * 0.5, 1.3, -0.88], [s * 0.78, 1.4, -0.92], 0.015, DARK).box(s * 0.82, 1.42, -0.92, 0.13, 0.17, 0.03, DARK);
  k.box(0, 0.36, 1.3, 1.2, 0.09, 0.12, DARK).ball(0, 0.85, -1.24, 0.13, '#fff3cf').box(0, 1.93, 0.1, 0.9, 0.05, 1, '#d99d08').rod([-0.3, 1.18, -0.7], [0.3, 1.18, -0.7], 0.022, DARK).rod([0, 0.8, -0.95], [0, 1.18, -0.7], 0.03, DARK).box(0, 0.42, -1.12, 0.26, 0.2, 0.42, DARK);
  person(k, 0, 0.72, -0.22, '#b58b4a', { sit: true, legs: '#b58b4a' });
  g.add(new THREE.Mesh(k.geo(), mats.solid));
  const art = canvasTex(256, 192, (c) => {
    c.fillStyle = YEL; c.fillRect(0, 0, 256, 192); c.fillStyle = '#20242b'; c.beginPath(); c.moveTo(50, 22); c.lineTo(206, 22); c.lineTo(216, 80); c.lineTo(40, 80); c.fill(); c.fillStyle = 'rgba(180,215,240,.35)'; c.beginPath(); c.moveTo(70, 26); c.lineTo(110, 26); c.lineTo(85, 76); c.lineTo(48, 76); c.fill();
    c.textAlign = 'center'; c.fillStyle = '#b3161b'; c.font = 'italic 700 34px "Barlow Condensed", sans-serif'; c.fillText('HORN OK PLEASE', 128, 116); c.fillStyle = '#fff'; c.fillRect(66, 132, 124, 34); c.strokeStyle = '#222'; c.lineWidth = 3; c.strokeRect(66, 132, 124, 34); c.fillStyle = '#111'; c.font = '600 27px "Barlow Condensed", sans-serif'; c.fillText('KA 05 AR 2027', 128, 158, 112);
  });
  mats.back ||= bent(new THREE.MeshLambertMaterial({ map: art })); const back = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.98), mats.back); back.position.set(0, 1.23, 1.36); back.rotation.x = -0.07; g.add(back);
  const guest = person(new Kit(), 0.27, 0.78, 0.5, '#d6336c', { sit: true, legs: '#6a2c91' }); g.guest = new THREE.Mesh(guest.geo(), mats.solid); g.guest.visible = false; g.add(g.guest);
  const w = wheel(); g.wheels = [[0, -1.08], [-0.52, 0.85], [0.52, 0.85]].map(([x, z]) => { const m = new THREE.Mesh(w, mats.solid); m.position.set(x, 0.3, z); g.add(m); return m; });
  return g;
}

const CARS = ['#d8dde2', '#a3262a', '#2f5f9a', '#f2f2ee', '#59636e'];
function car(c) {
  const k = new Kit(); k.slab([[2, 0.4], [2, 0.92], [1.3, 1.0], [-1.0, 1.0], [-1.95, 0.85], [-2, 0.4]], 1.72, c, 0, null, 0.06); k.slab([[1.55, 1.0], [1.2, 1.5], [-0.35, 1.52], [-1.0, 1.0]], 1.5, '#1e252d', 0, null, 0.04); k.box(0, 1.55, 0.42, 1.3, 0.05, 1.5, c);
  for (const s of [-1, 1]) { k.box(s * 0.65, 0.78, 2.05, 0.32, 0.16, 0.05, '#d3201c'); for (const z of [-1.25, 1.25]) k.add(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 12), '#15161a', s * 0.8, 0.33, z, 0, 0, Math.PI / 2); } k.box(0, 0.6, 2.06, 0.5, 0.14, 0.03, '#f4f4f0'); return k.geo();
}
function bus() {
  const k = new Kit(), c = '#1f62b5'; k.box(0, 1.75, 0, 2.4, 2.5, 9.4, c).box(0, 1.15, 0, 2.43, 0.16, 9.42, '#f3f3ee').box(0, 3.02, 0, 2.2, 0.1, 9, '#e8e9e6').box(0, 2.25, 4.7, 1.8, 0.85, 0.05, '#1d242c').box(0, 2.86, 4.71, 1.5, 0.24, 0.05, '#ffb21a').box(0, 0.62, 4.72, 2.3, 0.16, 0.12, '#24262a').box(0.45, 1.0, 4.72, 0.5, 0.16, 0.03, '#f4f4f0');
  for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) k.box(s * 1.2, 2.25, -3.7 + i * 1.2, 0.05, 0.75, 0.95, '#1d242c'); k.box(s * 0.98, 0.95, 4.72, 0.24, 0.34, 0.05, '#e02a20'); for (const z of [-3, 2.9]) k.add(new THREE.CylinderGeometry(0.48, 0.48, 0.3, 14), '#15161a', s * 1.05, 0.48, z, 0, 0, Math.PI / 2); } return k.geo();
}
function cow() {
  const k = new Kit(), w = '#efe9df', b = '#6d4a33'; k.ball(0, 1.0, 0, 0.5, w, 0.82, 0.86, 1.55, 12).ball(0.12, 1.12, 0.3, 0.36, b, 0.95, 0.8, 0.9).ball(0, 1.32, -0.42, 0.26, w, 0.8, 0.9, 1).rod([0, 1.15, -0.6], [0, 1.45, -0.98], 0.2, w, 0.16, 8).ball(0, 1.48, -1.12, 0.2, w, 0.85, 0.95, 1.35).ball(0, 1.42, -1.33, 0.13, '#caa08c', 1, 0.8, 0.8).box(0, 1.0, -0.62, 0.3, 0.09, 0.4, '#e8742a', 0.7);
  for (const s of [-1, 1]) { k.rod([s * 0.1, 1.62, -1.05], [s * 0.24, 1.88, -1.1], 0.04, '#3a2f28', 0.012).ball(s * 0.26, 1.55, -1.02, 0.1, w, 1.4, 0.6, 0.6, 7).ball(s * 0.14, 1.53, -1.24, 0.035, '#111', 1, 1, 1, 6); for (const z of [-0.5, 0.52]) k.rod([s * 0.24, 0.8, z], [s * 0.24, 0.02, z], 0.09, w, 0.065); } k.rod([0, 1.2, 0.76], [0.05, 0.6, 0.86], 0.035, w).ball(0.05, 0.55, 0.86, 0.08, b, 1, 1.5, 1, 6); return k.geo();
}
function cart() {
  const k = new Kit(); k.box(0, 0.85, 0, 1.45, 0.12, 2.3, '#8a5a30'); for (const s of [-1, 1]) { k.box(s * 0.7, 0.98, 0, 0.06, 0.16, 2.3, '#a87040'); for (const z of [-0.7, 0.7]) k.add(new THREE.TorusGeometry(0.38, 0.045, 5, 14), '#222', s * 0.62, 0.4, z, 0, Math.PI / 2).box(s * 0.62, 0.4, z, 0.04, 0.72, 0.05, '#999').box(s * 0.62, 0.4, z, 0.04, 0.05, 0.72, '#999'); }
  const r = rand(4), col = ['#f28c1c', '#e8372c', '#6fae2e', '#f7d13a']; for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) k.ball((j % 3 - 1) * 0.4 + r() * 0.1, 1.05 + (j > 5 ? 0.17 : 0), -0.85 + i * 0.56 + (j / 8) * 0.3, 0.15, col[i], 1, 1, 1, 6);
  for (const x of [-0.65, 0.65]) for (const z of [-1, 1]) k.rod([x, 0.9, z], [x, 1.95, z], 0.025, '#ddd'); k.box(-0.36, 2.02, 0, 0.75, 0.05, 2.4, '#e23c30', 0, 0, 0.2).box(0.36, 2.02, 0, 0.75, 0.05, 2.4, '#fbf6e9', 0, 0, -0.2); return k.geo();
}
function barrier() { const k = new Kit(); for (const y of [0.42, 0.78]) for (let i = 0; i < 6; i++) k.box(-0.85 + i * 0.34, y, 0, 0.34, 0.22, 0.08, i % 2 ? '#fff' : '#e1261c'); for (const s of [-1, 1]) k.rod([s * 0.8, 0, -0.3], [s * 0.8, 0.95, 0], 0.035, '#444').rod([s * 0.8, 0, 0.3], [s * 0.8, 0.95, 0], 0.035, '#444').ball(s * 0.8, 1.0, 0, 0.09, '#ffb21a', 1, 1, 1, 7); return k.geo(); }
function crates() { const k = new Kit(); for (const [x, y, z, a] of [[-0.45, 0.27, 0, 0.1], [0.35, 0.27, 0.05, -0.15], [-0.05, 0.68, 0, 0.35]]) { k.box(x, y, z, 0.68, y > 0.5 ? 0.36 : 0.52, 0.62, '#b07a40', 0, a); k.box(x, y, z, 0.71, 0.1, 0.65, '#8a5a2a', 0, a); } return k.geo(); }
function pothole() { const k = new Kit(), ring = (r, y, c, seed) => { const q = rand(seed), g = new THREE.CircleGeometry(1, 14), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const s = r * (0.85 + (i === p.count - 1 ? 0 : q() * 0.3)); p.setXY(i, p.getX(i) * s, p.getY(i) * s); } k.add(g, c, 0, y, 0, -Math.PI / 2, 0, 0, 0.9, 1.15, 1); }; ring(1, 0.02, '#6b6058', 3); ring(0.8, 0.028, '#241f1c', 5); ring(0.45, 0.034, '#4f6f86', 8); return k.geo(); }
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
  const coin = new Kit().add(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 14), '#ffc21a', 0, 0, 0, Math.PI / 2); for (const s of [-1, 1]) coin.box(0, 0.08, s * 0.04, 0.26, 0.045, 0.02, '#b87400').box(0, 0, s * 0.04, 0.26, 0.045, 0.02, '#b87400').box(0.02, -0.07, s * 0.04, 0.05, 0.2, 0.02, '#b87400', 0, 0, 0.6);
  const lib = { coin: coin.geo(), cow: cow(), bus: bus(), cart: cart(), barrier: barrier(), crates: crates(), pothole: pothole(), pickup: stop('#1f9d4d', true), drop: stop('#e1261c', false), zoneUp: zone('#36d06f'), zoneDown: zone('#ff5a4a') };
  CARS.forEach((c, i) => { lib['car' + i] = car(c); }); for (const k in item) lib[k] = item[k]().geo(); return lib;
}

// ---------- the city: a few 48 m pieces that are used again and again
export const PIECE = 48;
const NAMES = ['CHAI ADDA', 'RAJA TYRES', 'DOSA CORNER', 'SHARMA SWEETS', 'KIRANA STORE', 'BOMBAY CUTS', 'PAAN PALACE', 'MOBILE DUKAAN', 'SAREE HOUSE', 'JUICE POINT', 'BOOK STALL', 'LUCKY TAILOR', 'STEEL CENTRE', 'FLOWER MART', 'CYCLE WORKS', 'TIFFIN ROOM'], SIGN = ['#b3161b', '#14508c', '#0d6b3c', '#d97706', '#5b2a86', '#0f172a'];
const WALL = ['#e9c98f', '#d98f6c', '#9fc3c0', '#f1e2c4', '#c7b0d3', '#e3a6a0', '#b7cc9a', '#8fb1d1'];
export function piece(seed) {
  const r = rand(seed), k = new Kit(), pick = (a) => a[Math.floor(r() * a.length)], signs = [], L = PIECE;
  k.box(0, -0.1, 0, 9.6, 0.2, L, '#3d4046'); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box(s * 1.35, 0.006, -L / 2 + 4 + i * 8, 0.13, 0.012, 3.4, '#e9e6da');
  for (const s of [-1, 1]) {
    k.box(s * 4.55, 0.006, 0, 0.12, 0.012, L, '#f0b429'); for (let i = 0; i < 16; i++) k.box(s * 4.95, 0.1, -L / 2 + 1.5 + i * 3, 0.3, 0.24, 3, i % 2 ? '#f2f0e8' : '#26282c');
    k.box(s * 6.6, 0.06, 0, 3, 0.24, L, '#a89f92'); k.box(s * 24, -0.05, 0, 32, 0.2, L, '#8d8370');
    for (let z = -L / 2; z < L / 2 - 4; ) {
      const w = Math.min(L / 2 - z, 8 + r() * 6), d = 8 + r() * 3, fl = 1 + Math.floor(r() * 4), h = fl * 3.1 + 0.6, c = pick(WALL), x = s * (8.2 + d / 2), zc = z + w / 2, f = s * 8.2; z += w; const col = new THREE.Color(c);
      k.box(x, h / 2, zc, d, h, w - 0.25, c).box(x, h + 0.2, zc, d + 0.2, 0.45, w - 0.1, col.clone().multiplyScalar(0.72)); if (r() < 0.6) k.add(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 9), '#22272d', x + (r() - 0.5) * 3, h + 1.1, zc);
      const n = Math.max(2, Math.floor(w / 3.2)); for (let i = 0; i < n; i++) k.box(f - s * 0.03, 1.35, zc - w / 2 + ((i + 0.5) * w) / n, 0.12, 2.3, (w / n) * 0.8, pick(['#4a5560', '#7a838c', '#33424f', '#8a5a34']));
      k.box(f - s * 0.75, 2.75, zc, 1.6, 0.1, w - 0.8, pick(['#d8392e', '#2c7a5b', '#e59a25', '#33629e']), 0, 0, s * 0.22); signs.push([f - s * 0.12, 3.35, zc, s, Math.min(w - 1.2, 7)]);
      for (let q = 1; q < fl; q++) { for (let i = 0; i < n; i++) { const zz = zc - w / 2 + ((i + 0.5) * w) / n; k.box(f - s * 0.02, q * 3.1 + 2.1, zz, 0.12, 1.35, 1.25, '#f4efe4').box(f - s * 0.06, q * 3.1 + 2.1, zz, 0.12, 1.1, 1.0, r() < 0.3 ? '#ffd98a' : '#2b3a48'); } if (r() < 0.4) k.box(f - s * 0.45, q * 3.1 + 1.1, zc, 0.95, 0.9, w * 0.6, col.clone().multiplyScalar(0.85)); }
      k.box(x, h / 2, zc + w / 2 - 0.1, d * 0.5, h * 0.5, 0.06, col.clone().multiplyScalar(0.9));
    }
    for (let i = 0; i < 2; i++) { const z = -L / 2 + 8 + i * 24 + r() * 8, x = s * 5.9; k.rod([x, 0, z], [x + 0.15, 3.2, z], 0.17, '#6a4a32', 0.11); const g = pick(['#3f8a3a', '#4f9a3c', '#2f7a42']); k.ball(x, 4.1, z, 1.35, g, 1, 0.85, 1, 7).ball(x + 0.7, 4.7, z + 0.5, 0.95, new THREE.Color(g).multiplyScalar(1.2), 1, 0.85, 1, 7).ball(x - 0.7, 4.5, z - 0.5, 0.95, new THREE.Color(g).multiplyScalar(0.85), 1, 0.85, 1, 7); }
    k.rod([s * 5.4, 0, 0], [s * 5.4, 6.6, 0], 0.09, '#59616a', 0.06).rod([s * 5.4, 6.5, 0], [s * 3.9, 6.8, 0], 0.05, '#59616a').box(s * 3.8, 6.76, 0, 0.6, 0.1, 0.25, '#fff2c4');
    for (let i = 0; i < 3; i++) person(k, s * (6.2 + r() * 1.4), 1.02, -L / 2 + r() * L, pick(['#e0483e', '#2f7fd6', '#f2b632', '#3aa66a', '#e7e3da', '#8e44ad']));
  }
  for (let i = 0; i < 18; i++) k.box(-5.4 + (i + 0.5) * 0.6, 6.9 - Math.sin(((i + 0.5) / 18) * Math.PI) * 0.8, L / 2 - 2, 0.34, 0.4, 0.03, ['#ff8a1a', '#fff', '#1f9d4d', '#e1261c', '#ffc21a'][i % 5], 0, 0, 0.78);
  const g = new THREE.Group(); g.add(new THREE.Mesh(k.geo(), mats.solid));
  mats.sign ||= bent(new THREE.MeshLambertMaterial({ map: canvasTex(1024, 1024, (c) => { c.textAlign = 'center'; c.textBaseline = 'middle'; NAMES.forEach((t, i) => { const x = (i % 2) * 512, y = (i >> 1) * 128; c.fillStyle = SIGN[i % 6]; c.fillRect(x, y, 512, 128); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 6; c.strokeRect(x + 8, y + 8, 496, 112); c.fillStyle = i % 3 ? '#fff' : '#ffd84a'; c.font = '700 80px "Barlow Condensed", sans-serif'; c.fillText(t, x + 256, y + 69, 460); }); }) }));
  const planes = signs.map(([x, y, z, s, w]) => { const p = new THREE.PlaneGeometry(w, 1.15), i = Math.floor(r() * 16), uv = p.attributes.uv; for (let q = 0; q < 4; q++) uv.setXY(q, ((i % 2) + uv.getX(q)) / 2, 1 - ((i >> 1) + 1 - uv.getY(q)) / 8); p.rotateY(-s * Math.PI / 2 + s * 0.03); p.translate(x - s * 0.2, y, z); return p; });
  g.add(new THREE.Mesh(mergeGeometries(planes), mats.sign)); for (const m of g.children) m.geometry.computeBoundingSphere(); return g;
}
