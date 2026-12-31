// The e-rickshaw: an open, battery-driven three-wheeler with a flat roof on steel tubes. Its front is -z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HIDDEN } from './look.js';
import { Kit, fine, mats, person, picture, dressed, canvasTex } from './models.js';
import { SIDE, pow, put, seat, skin, span, wheel } from './auto.js';

const BLUE = '#1467c4', RED = '#d42a2f', YEL = '#ffc21a', BLK = '#1a1b1e', CH = '#dfe3e6', CREAM = '#f4efe2';
// The nose from above, one row per height: [height, half width, how far forward]
const NOSE = [[0.36, 0.4, -0.92], [0.5, 0.48, -1.06], [0.72, 0.52, -1.13], [0.9, 0.525, -1.11], [1.02, 0.52, -1.02]], BACK = -0.6;
function at(y, a, out = 0) {
  let i = 0; while (i < NOSE.length - 2 && y > NOSE[i + 1][0]) i++; const p = NOSE[i], q = NOSE[i + 1], t = (y - p[0]) / (q[0] - p[0]), w = p[1] + (q[1] - p[1]) * t + out, f = p[2] + (q[2] - p[2]) * t - out, A = a * SIDE;
  return [pow(Math.sin(A), 0.55) * w, y, BACK + (f - BACK) * pow(Math.max(0, Math.cos(A)), 0.45)];
}
const nose = (y0, y1, a0, a1, out, ny, na, inside = false) => skin(span(y0, y1, ny).map((y) => span(a0, a1, na).map((a) => at(y, a, out))), !inside);
const ROOF = [[-1.0, 1.73], [-0.97, 1.79], [-0.85, 1.83], [0.2, 1.86], [1.2, 1.83], [1.33, 1.79], [1.36, 1.73]];
const roof = (d, n, inside = false) => skin(ROOF.map(([z, top]) => span(1, -1, n).map((a) => { const A = a * SIDE; return [pow(Math.sin(A), 0.5) * (0.62 - d), 1.72 + (top - 1.72 - d) * pow(Math.max(0, Math.cos(A)), 0.4), z]; })), inside);

// ---------- the paintings: one picture of 1024 x 512
const CELL = { side: [0, 0, 500, 200], back: [512, 0, 512, 272], sign: [0, 208, 500, 64], front: [0, 280, 240, 100] };
function art(c) {
  c.textAlign = 'center'; const cell = (n, f) => { const [x, y, w, h] = CELL[n]; c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); f(w, h); c.restore(); };
  const bolt = (x, y, s, col) => { c.fillStyle = col; c.beginPath(); for (const [a, b] of [[0.1, -1], [-0.55, 0.15], [-0.05, 0.15], [-0.15, 1], [0.55, -0.25], [0.05, -0.25]]) c.lineTo(x + a * s, y + b * s); c.fill(); };
  const flower = (x, y, r, col) => { c.fillStyle = col; for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(x + Math.cos(i * 0.785) * r, y + Math.sin(i * 0.785) * r, r * 0.52, 0, 7); c.fill(); } c.fillStyle = YEL; c.beginPath(); c.arc(x, y, r * 0.62, 0, 7); c.fill(); };
  const edge = (w, h) => { c.fillStyle = YEL; c.fillRect(0, 0, w, 12); c.fillRect(0, h - 12, w, 12); c.fillStyle = RED; for (let x = 0; x < w; x += 24) { c.beginPath(); c.moveTo(x, 12); c.lineTo(x + 12, 0); c.lineTo(x + 24, 12); c.fill(); c.beginPath(); c.moveTo(x, h); c.lineTo(x + 12, h - 12); c.lineTo(x + 24, h); c.fill(); } };
  cell('side', (w, h) => { c.fillStyle = BLUE; c.fillRect(0, 0, w, h); edge(w, h); flower(52, h / 2, 24, '#f4efe2'); flower(w - 52, h / 2, 24, '#f4efe2'); c.fillStyle = '#fff'; c.font = 'italic 700 74px "Barlow Condensed", sans-serif'; c.fillText('E-Rickshaw', w / 2 + 18, h / 2 + 24, 250); bolt(108, h / 2, 40, YEL); });
  cell('back', (w, h) => {
    c.fillStyle = BLUE; c.fillRect(0, 0, w, h); edge(w, h); flower(48, 62, 20, '#f4efe2'); flower(w - 48, 62, 20, '#f4efe2'); c.fillStyle = YEL; c.font = 'italic 700 62px "Barlow Condensed", sans-serif'; c.fillText('NO PETROL', w / 2, 84, 320); c.fillStyle = '#fff'; c.font = '700 34px "Barlow Condensed", sans-serif'; c.fillText('ONLY BATTERY', w / 2, 126, 300);
    c.fillStyle = '#0f1512'; c.fillRect(w / 2 - 116, 158, 232, 74); c.fillStyle = '#0e8a43'; c.fillRect(w / 2 - 110, 164, 220, 62); c.fillStyle = YEL; c.font = '700 48px "Barlow Condensed", sans-serif'; c.fillText('KA 03 ER 2027', w / 2, 212, 200); // battery vehicles for hire: yellow on green
  });
  cell('sign', (w, h) => { c.fillStyle = RED; c.fillRect(0, 0, w, h); c.fillStyle = YEL; c.fillRect(0, h - 7, w, 7); c.fillStyle = '#fff'; c.font = '700 40px "Noto Sans Kannada", "Kannada MN", sans-serif'; c.fillText('ಇ-ರಿಕ್ಷಾ', 125, 43, 170); c.font = '700 46px "Barlow Condensed", sans-serif'; c.fillText('E-RICKSHAW', 345, 46, 250); bolt(222, 29, 23, YEL); });
  cell('front', (w, h) => { c.fillStyle = '#16171a'; c.fillRect(0, 0, w, h); c.fillStyle = '#0e8a43'; c.fillRect(6, 6, w - 12, h - 12); c.fillStyle = YEL; c.font = '700 78px "Barlow Condensed", sans-serif'; c.fillText('KA 03', w / 2, 77); });
}
const card = (name, w, h, ...pos) => { const [x, y, W, T] = CELL[name], g = new THREE.PlaneGeometry(w, h), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (x + (p.getX(i) / w + 0.5) * W) / 1024, 1 - (y + (0.5 - p.getY(i) / h) * T) / 512); return put(g, ...pos).toNonIndexed(); };
const paintings = () => mergeGeometries([card('side', 1.0, 0.36, 0.572, 0.76, 0.82, 0, SIDE), card('side', 1.0, 0.36, -0.572, 0.76, 0.82, 0, -SIDE), card('back', 1.08, 0.56, 0, 0.68, 1.345), card('sign', 1.1, 0.13, 0, 1.665, 1.335), card('sign', 1.0, 0.12, 0, 1.675, -0.905, 0, Math.PI), card('front', 0.27, 0.112, 0, 0.62, at(0.62, 0, 0.025)[2], 0, Math.PI)]);

function build(k) {
  const n = fine ? 22 : 14, line = (y, out, r, col) => { const p = span(-1, 1, n).map((a) => at(y, a, out)); for (let i = 0; i < n; i++) k.rod(p[i], p[i + 1], r, col, r, 5); };
  // nose, one big lamp, windscreen frame
  k.on('body').add(nose(0.36, 1.02, -1, 1, 0, 7, n), BLUE).add(nose(0.72, 0.79, -1, 1, 0.006, 1, n), YEL).on('matt').add(nose(0.4, 1.0, -1, 1, -0.02, 2, 12, true), '#24262a').on('chrome'); line(1.02, 0.004, 0.018, CH); line(0.4, 0.012, 0.018, CH);
  const L = at(0.9, 0, 0.0)[2]; k.on('matt').add(new THREE.CylinderGeometry(0.135, 0.12, 0.12, fine ? 22 : 14), BLK, 0, 0.88, L, SIDE).on('chrome').add(new THREE.TorusGeometry(0.128, 0.016, 7, fine ? 22 : 14), CH, 0, 0.88, L - 0.06).on('lamp').ball(0, 0.88, L - 0.045, 0.12, '#fff1cc', 1, 1, 0.4, fine ? 16 : 10);
  for (const s of [-1, 1]) {
    const p = at(0.9, s * 0.6, 0.012); k.on('lamp').ball(p[0], p[1], p[2], 0.04, '#ff9d1c', 1, 1, 1, 8);
    k.on('chrome').rod([s * 0.5, 1.02, -0.9], [s * 0.53, 1.74, -0.82], 0.02, CH, 0.02, 8).rod([s * 0.545, 0.4, 0.3], [s * 0.555, 1.74, 0.3], 0.022, CH, 0.022, 8).rod([s * 0.545, 0.94, 1.3], [s * 0.555, 1.74, 1.3], 0.022, CH, 0.022, 8).rod([s * 0.555, 1.2, 0.3], [s * 0.555, 1.2, 1.3], 0.016, CH).rod([s * 0.53, 0.66, -0.62], [s * 0.53, 0.66, -0.3], 0.016, CH).rod([s * 0.53, 0.66, -0.3], [s * 0.53, 0.38, -0.3], 0.016, CH);
    k.on('matt').rod([s * 0.5, 1.22, -0.88], [s * 0.66, 1.28, -0.94], 0.011, BLK).add(new THREE.CapsuleGeometry(0.045, 0.09, 3, 9), '#202226', s * 0.7, 1.34, -0.94, 0, 0, 0, 1.1, 1, 0.5).on('glass').box(s * 0.7, 1.34, -0.914, 0.07, 0.12, 0.006, '#9fb4c0');
    k.on('body').box(s * 0.545, 0.76, 0.82, 0.05, 0.36, 1.0, BLUE).add(new THREE.TorusGeometry(0.31, 0.045, 6, fine ? 18 : 12, Math.PI), RED, s * 0.56, 0.28, 0.88, 0, SIDE).on('lamp').box(s * 0.46, 1.0, 1.345, 0.12, 0.06, 0.03, '#e3241b').box(s * 0.31, 1.0, 1.345, 0.1, 0.06, 0.03, '#ff9d1c'); // side board, arch, lamps
    // a cloth border of triangles under the roof
    const z0 = -0.92, m = 16, st = 2.2 / m, pts = [[z0, 1.745]]; for (let i = 0; i < m; i++) pts.push([z0 + i * st, 1.68], [z0 + (i + 0.5) * st, 1.61]); pts.push([z0 + 2.2, 1.68], [z0 + 2.2, 1.745]); k.on('cloth').slab(pts, 0.012, YEL, s * 0.605);
    k.on('metal').rod([s * 0.1, 0.27, -1.0], [s * 0.11, 0.62, -0.9], 0.02, '#9aa0a6', 0.02, 7);
  }
  k.on('chrome').rod([-0.53, 1.74, -0.82], [0.53, 1.74, -0.82], 0.018, CH).rod([-0.52, 1.6, -0.836], [0.52, 1.6, -0.836], 0.014, CH).rod([-0.55, 1.2, 1.3], [0.55, 1.2, 1.3], 0.018, CH);
  // floor, battery box, back board, bumper
  k.on('matt').box(0, 0.38, 0.3, 1.08, 0.05, 2.0, '#2b2d31').box(0, 0.5, -0.12, 0.86, 0.22, 0.34, '#222326').box(0, 0.5, 1.06, 1.04, 0.24, 0.4, '#222326').box(0, 0.5, 0.36, 1.04, 0.24, 0.3, '#222326').on('body').box(0, 0.68, 1.32, 1.1, 0.58, 0.04, BLUE).on('chrome').rod([-0.54, 0.36, 1.4], [0.54, 0.36, 1.4], 0.026, CH, 0.026, 8);
  // front mudguard, handlebar
  k.on('body').add(new THREE.SphereGeometry(0.33, fine ? 20 : 12, fine ? 9 : 6, 0, 6.2832, 0, 1.3), RED, 0, 0.27, -1.02, 0, 0, 0, 0.42, 1, 1.02).on('matt').rod([0, 0.5, -0.88], [0, 1.14, -0.68], 0.026, BLK).rod([-0.3, 1.17, -0.62], [0.3, 1.17, -0.62], 0.018, BLK).box(0, 1.12, -0.74, 0.22, 0.1, 0.1, '#25272b').on('lamp').box(0, 1.13, -0.687, 0.14, 0.05, 0.008, '#3ddc84');
  seat(k, -0.14, 0.86, 0.65, 0.09); seat(k, 0.98, 1.02, 0.65, 1.24); k.on('matt').box(0, 0.66, 0.38, 1.02, 0.1, 0.34, '#2b2320').box(0, 0.95, 0.2, 1.0, 0.42, 0.06, '#2b2320').on('cloth').rod([-0.5, 0.71, 0.55], [0.5, 0.71, 0.55], 0.009, '#e2a21a'); // this bench looks back
  k.on('paint').add(roof(0, n), BLUE).on('cloth').add(roof(0.02, n, true), CREAM).on('chrome'); for (const s of [-1, 1]) k.rod([s * 0.612, 1.735, -0.98], [s * 0.612, 1.735, 1.34], 0.016, CH);
}
export function eRickshaw() {
  const g = new THREE.Group(), k = new Kit(); build(k); person(k, 0, 0.7, -0.18, '#8fb3d6', { sit: true, legs: '#39424e', face: true });
  const body = fine ? mats.solid : mats.shiny; g.add(new THREE.Mesh(k.geo(), body));
  mats.eback ||= picture(canvasTex(1024, 512, art)); g.add(new THREE.Mesh(dressed(paintings(), BLUE, 'body'), mats.eback));
  const pane = skin([[1.04, 0.49, -0.9], [1.6, 0.515, -0.838]].map(([y, w, z]) => span(-1, 1, 14).map((a) => [a * w, y, z])), true), n = pane.attributes.position.count, c = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const s = (i % 15) / 14 + (i < 15 ? 0 : 0.3); c.set([0.8, 0.9, 1, 0.1 + 0.28 * Math.max(0, 1 - Math.abs(s - 0.85) * 5)], i * 4); } pane.setAttribute('color', new THREE.BufferAttribute(c, 4)); pane.deleteAttribute('normal');
  const glass = new THREE.Mesh(pane, mats.pane); if (fine) glass.layers.set(HIDDEN); g.add(glass);
  g.guest = new THREE.Mesh(person(new Kit(), 0.24, 0.68, 0.96, '#d6336c', { sit: true, legs: '#6a2c91', face: true }).geo(), mats.solid); g.guest.visible = false; g.add(g.guest);
  const w = wheel(0.27, 0.12); g.wheels = [[0, -1.02], [-0.49, 0.88], [0.49, 0.88]].map(([x, z]) => { const m = new THREE.Mesh(w, body); m.position.set(x, 0.27, z); g.add(m); return m; });
  return g;
}
