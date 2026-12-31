// The player's auto: a Bengaluru three-wheeler. Its front is -z. Curved panels are "skins" stretched over outlines; all paintings and signs share one picture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, fine, mats, person, picture, dressed, canvasTex, rand } from './models.js';
import { HIDDEN } from './look.js';

const YEL = '#f9b312', GRN = '#0b7a3b', DEEP = '#075c2c', BLK = '#1a1b1e', SEAT = '#2b2320', CH = '#dfe3e6', CREAM = '#f3e2a6';
export const SIDE = Math.PI / 2;

// A smooth skin over rows of points
export function skin(rows, flip = false) {
  const g = new THREE.BufferGeometry(), n = rows[0].length, ix = [];
  g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
  for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i + 1 < n; i++) { const a = r * n + i, b = a + n; flip ? ix.push(a, b, a + 1, a + 1, b, b + 1) : ix.push(a, a + 1, b, a + 1, b + 1, b); }
  g.setIndex(ix); g.computeVertexNormals(); return g;
}
// The nose seen from above, one row per height: [height, half width, how far forward]
const NOSE = [[0.36, 0.5, -0.8], [0.46, 0.57, -0.94], [0.6, 0.61, -1.08], [0.76, 0.635, -1.17], [0.98, 0.645, -1.2], [1.12, 0.645, -1.18], [1.45, 0.635, -1.05], [1.74, 0.62, -0.92], [1.84, 0.6, -0.84]], BACK = -0.56;
export const pow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
function at(y, a, out = 0) { // a point on the nose: a = -1 (left edge) to 1 (right edge)
  let i = 0; while (i < NOSE.length - 2 && y > NOSE[i + 1][0]) i++; const p = NOSE[i], q = NOSE[i + 1], t = (y - p[0]) / (q[0] - p[0]), w = p[1] + (q[1] - p[1]) * t + out, f = p[2] + (q[2] - p[2]) * t - out, A = a * SIDE;
  return [pow(Math.sin(A), 0.62) * w, y, BACK + (f - BACK) * pow(Math.max(0, Math.cos(A)), 0.5)];
}
export const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const nose = (y0, y1, a0, a1, out, ny, na, inside = false) => skin(span(y0, y1, ny).map((y) => span(a0, a1, na).map((a) => at(y, a, out))), !inside);
// The canvas roof, one row per place along the auto: [z, height of the top]
const ROOF = [[-0.98, 1.77], [-0.95, 1.84], [-0.86, 1.9], [-0.6, 1.95], [-0.2, 1.955], [0.02, 1.94], [0.3, 1.965], [0.52, 1.945], [0.8, 1.96], [1.05, 1.935], [1.22, 1.89], [1.32, 1.82], [1.35, 1.75]];
const roof = (d, n, inside = false) => skin(ROOF.map(([z, top]) => span(1, -1, n).map((a) => { const A = a * SIDE; return [pow(Math.sin(A), 0.6) * (0.665 - d), 1.7 + (top - 1.7 - d) * pow(Math.max(0, Math.cos(A)), 0.45), z]; })), inside);

// ---------- side panels, as [z, y]
const arch = (r, n = 10) => span(0, Math.PI, n).map((a) => [0.85 - Math.cos(a) * r, 0.34 + Math.sin(a) * r]);
const LOW = [[-0.34, 0.34], [-0.34, 0.5], [0.28, 0.53], [0.36, 0.62], [0.44, 0.88], [0.54, 1], [1.29, 1], [1.27, 0.34], ...arch(0.36).reverse()], HIGH = [[0.54, 1], [0.54, 1.75], [1.24, 1.75], [1.29, 1]];

// ---------- the paintings: one picture of 1024 x 1024
const Z0 = -0.5, Z1 = 1.35, Y0 = 0.3, Y1 = 1.8, CW = 512, H = 415;
function soudha(c, x, y, w, col, hole) { // the state parliament: domes, pillars, steps
  const u = w / 100, b = (a, d, e, f) => c.fillRect(x + a * u, y - d * u - f * u, e * u, f * u + 0.5), dome = (m, d, r) => { c.beginPath(); c.arc(x + m * u, y - d * u, r * u, Math.PI, 0); c.fill(); b(m - r, d - 2, r * 2, 2); b(m - 0.6, d + r - 1, 1.2, r * 0.7 + 2); };
  c.fillStyle = col; b(0, 0, 100, 3); b(3, 3, 94, 2); b(5, 5, 90, 24); b(3, 29, 94, 3); b(34, 32, 32, 7); b(30, 5, 40, 30); b(40, 39, 20, 8); dome(50, 49, 11); for (const m of [9, 91]) { b(m - 5, 32, 10, 5); dome(m, 38, 5.5); } for (const m of [28, 72]) { b(m - 4, 32, 8, 3); dome(m, 36, 4); }
  c.fillStyle = hole; for (let i = 0; i < 5; i++) for (const s of [9, 73]) b(s + i * 4, 9, 2, 14); for (let i = 0; i < 6; i++) b(33.5 + i * 6, 8, 3, 21); for (let i = 0; i < 5; i++) b(42.5 + i * 3.4, 41, 1.6, 5);
}
function side(c, ox, dir) { // dir 1: the front of the auto is on the right of the picture
  const k = CW / (Z1 - Z0), X = (z) => ox + (dir > 0 ? Z1 - z : z - Z0) * k, Y = (y) => (Y1 - y) * H / (Y1 - Y0), mid = (a, b) => Math.min(X(a), X(b));
  c.save(); c.beginPath(); c.rect(ox, 0, CW, H); c.clip(); c.fillStyle = GRN; c.fillRect(ox, 0, CW, H); c.fillStyle = YEL; c.fillRect(ox, 0, CW, Y(1.0)); c.fillStyle = '#eef0f1'; c.fillRect(ox, Y(1.012), CW, 6); c.fillStyle = '#7d8388'; c.fillRect(ox, Y(1.012) + 6, CW, 2);
  soudha(c, mid(0.64, 1.2), Y(1.06), 0.56 * k, '#0c5a2f', YEL);
  // skyline along the sill
  const g = Y(0.355), s = mid(-0.3, 0.46); soudha(c, s + 0.2 * k, g, 0.3 * k, CREAM, GRN); c.fillStyle = CREAM; for (const [a, h, w] of [[0.02, 0.07, 0.05], [0.09, 0.1, 0.035], [0.54, 0.11, 0.05], [0.6, 0.15, 0.03], [0.65, 0.09, 0.05]]) c.fillRect(s + a * k, g - h * k, w * k, h * k); for (const a of [0.15, 0.18, 0.51, 0.71]) { c.beginPath(); c.arc(s + a * k, g - 0.03 * k, 0.026 * k, 0, 7); c.fill(); }
  c.translate(mid(0.52, 1.25) + 0.365 * k, Y(0.8)); c.rotate(-0.1); c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = 'italic 700 58px "Dancing Script", "Snell Roundhand", cursive'; c.fillText('Bengaluru', 0, 6, 0.6 * k);
  for (const [q, col] of [[0, '#ffc21a'], [7, '#d8241c']]) { c.fillStyle = col; c.beginPath(); c.moveTo(-40, 30 + q); c.quadraticCurveTo(20, 14 + q, 86, 12 + q); c.quadraticCurveTo(24, 21 + q, -40, 30 + q + 3); c.fill(); }
  c.restore();
}
const CELL = { back: [0, 420, 512, 604], sign: [520, 420, 496, 96], plate: [520, 524, 240, 100], cng: [768, 524, 100, 100], upi: [876, 524, 140, 200] };
function art(c) {
  side(c, 0, 1); side(c, 512, -1); c.textAlign = 'center'; const box = (n) => { const [x, y, w, h] = CELL[n]; return [x, y, w, h, x + w / 2]; };
  { // the back: canvas with a window, the greeting, the plate
    const [x, y, w, h, m] = box('back'), r = (a, b, d, e, q) => { c.beginPath(); c.moveTo(a + q, b); c.arcTo(a + d, b, a + d, b + e, q); c.arcTo(a + d, b + e, a, b + e, q); c.arcTo(a, b + e, a, b, q); c.arcTo(a, b, a + d, b, q); c.fill(); };
    c.fillStyle = GRN; c.fillRect(x, y, w, h); c.fillStyle = YEL; c.fillRect(x, y, w, 330); c.fillStyle = 'rgba(120,70,0,.16)'; for (const q of [14, w - 20]) c.fillRect(x + q, y, 5, 326);
    c.fillStyle = '#17181b'; r(m - 176, y + 38, 352, 130, 26); const g = c.createLinearGradient(m - 160, y + 50, m + 120, y + 170); g.addColorStop(0, '#8fb0c2'); g.addColorStop(0.45, '#33424d'); g.addColorStop(1, '#1d252b'); c.fillStyle = g; r(m - 164, y + 50, 328, 106, 18);
    c.fillStyle = '#b3161b'; c.font = 'italic 700 62px "Barlow Condensed", sans-serif'; c.fillText('HORN OK PLEASE', m, y + 232, 420); c.fillStyle = '#0c5a2f'; c.font = '600 44px "Noto Sans Kannada", "Kannada MN", sans-serif'; c.fillText('ನಮ್ಮ ಬೆಂಗಳೂರು', m, y + 296, 400); c.fillStyle = '#eef0f1'; c.fillRect(x, y + 326, w, 7);
    c.fillStyle = '#16171a'; r(m - 118, y + 362, 236, 78, 10); c.fillStyle = '#ffc928'; r(m - 112, y + 368, 224, 66, 7); c.fillStyle = '#111'; c.font = '700 50px "Barlow Condensed", sans-serif'; c.fillText('KA 03 AR 2027', m, y + 419, 206);
    c.fillStyle = DEEP; for (let i = 0; i < 6; i++) c.fillRect(m - 130, y + 470 + i * 16, 260, 7);
  }
  { const [x, y, w, h, m] = box('sign'); c.fillStyle = '#101114'; c.fillRect(x, y, w, h); c.fillStyle = '#ffc21a'; c.fillRect(x, y + h - 6, w, 6); c.save(); c.translate(m, y); c.scale(0.56, 1); c.fillStyle = '#fff'; c.font = '700 58px "Noto Sans Kannada", "Kannada MN", sans-serif'; c.fillText('ಬೆಂಗಳೂರು', -120, 64, 290); c.font = '700 68px "Barlow Condensed", sans-serif'; c.fillText('BENGALURU', 185, 69, 290); c.fillStyle = '#e5281e'; c.beginPath(); c.arc(-320, 34, 20, Math.PI, 0); c.lineTo(-320, 76); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-320, 34, 8, 0, 7); c.fill(); c.restore(); }
  { const [x, y, w, h, m] = box('plate'); c.fillStyle = '#16171a'; c.fillRect(x, y, w, h); c.fillStyle = '#ffc21a'; c.fillRect(x + 6, y + 6, w - 12, h - 12); c.fillStyle = '#111'; c.font = '700 78px "Barlow Condensed", sans-serif'; c.fillText('KA 03', m, y + 77); }
  { const [x, y, w, h, m] = box('cng'); c.fillStyle = GRN; c.fillRect(x, y, w, h); c.fillStyle = '#eef0ee'; c.beginPath(); c.moveTo(m, y + 3); c.lineTo(x + w - 3, y + h / 2); c.lineTo(m, y + h - 3); c.lineTo(x + 3, y + h / 2); c.fill(); c.fillStyle = '#23282b'; c.font = '700 34px "Barlow Condensed", sans-serif'; c.fillText('CNG', m, y + h / 2 + 12); }
  { const [x, y, w, h, m] = box('upi'), q = rand(5); c.fillStyle = '#17181b'; c.fillRect(x, y, w, h); c.fillStyle = '#fff'; c.fillRect(x + 8, y + 8, w - 16, h - 16); c.fillStyle = '#4a4f55'; c.font = 'italic 700 34px "Barlow Condensed", sans-serif'; c.fillText('UPI', m, y + 42); c.fillStyle = '#111'; for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) if (q() > 0.5) c.fillRect(x + 18 + i * 8, y + 54 + j * 8, 8, 8); for (const [i, j] of [[0, 0], [9, 0], [0, 9]]) { c.fillRect(x + 18 + i * 8, y + 54 + j * 8, 32, 32); c.fillStyle = '#fff'; c.fillRect(x + 23 + i * 8, y + 59 + j * 8, 22, 22); c.fillStyle = '#111'; c.fillRect(x + 28 + i * 8, y + 64 + j * 8, 12, 12); } c.fillStyle = '#1b62b8'; c.fillRect(x + 28, y + 172, w - 56, 8); } // a drawing, not a code that can be scanned
}
const uvs = (g, f) => { const p = g.attributes.position, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const [u, v] = f(p.getX(i), p.getY(i), i); a[i * 2] = u / 1024; a[i * 2 + 1] = 1 - v / 1024; } g.setAttribute('uv', new THREE.BufferAttribute(a, 2)); return g; };
export const put = (g, x, y, z, rx = 0, ry = 0) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)));
const card = (name, w, h, ...pos) => { const [x, y, W, T] = CELL[name]; return put(uvs(new THREE.PlaneGeometry(w, h), (a, b) => [x + (a / w + 0.5) * W, y + (0.5 - b / h) * T]), ...pos); };
function paintings() {
  const all = [];
  for (const s of [1, -1]) for (const pts of [LOW, HIGH]) { // seen from the right the front is on the right
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-s * z, y)))); uvs(g, (a, y) => { const z = -s * a; return [(s > 0 ? Z1 - z : 512 / (CW / (Z1 - Z0)) + z - Z0) * (CW / (Z1 - Z0)), (Y1 - y) * H / (Y1 - Y0)]; }); all.push(put(g, s * 0.652, 0, 0, 0, s * SIDE));
  }
  all.push(card('back', 1.2, 1.415, 0, 1.045, 1.327, -0.0));
  const sign = nose(1.6, 1.73, -0.56, 0.56, 0.016, 1, 12), [x, y, W, T] = CELL.sign; const wide = at(1.66, 0.56, 0.016)[0]; uvs(sign, (a, b, i) => [x + W * Math.min(1, Math.max(0, 0.5 - a / wide / 2)), y + T * (i < 13 ? 1 : 0)]); all.push(sign);
  const f = at(1.05, 0, 0.03); all.push(card('plate', 0.32, 0.133, 0, 1.05, f[2], 0, Math.PI));
  for (const s of [-1, 1]) { const a = at(0.68, s * 0.8, 0.02), b = at(0.68, s * 0.74, 0.02), c = at(0.68, s * 0.86, 0.02); all.push(card('cng', 0.15, 0.15, a[0], a[1], a[2], 0, Math.atan2(-(c[2] - b[2]) * s, (c[0] - b[0]) * s))); }
  all.push(card('upi', 0.15, 0.215, 0.6, 1.3, 0.0, 0, Math.PI - 0.7), card('upi', 0.15, 0.215, -0.6, 1.3, 0.0, 0, Math.PI + 0.7));
  return mergeGeometries(all.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.clearGroups(); return q; }));
}

// ---------- wheels: silver steel rims
export function wheel(r = 0.3, w = 0.17) {
  const k = new Kit(), n = fine ? 28 : 18;
  k.on('rubber').add(new THREE.CylinderGeometry(r, r, w * 0.7, n), '#1b1b1d', 0, 0, 0, 0, 0, SIDE); for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(r - 0.045, 0.045, fine ? 8 : 5, n), '#202022', s * w * 0.34, 0, 0, 0, SIDE);
  if (fine) for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.2832; k.box(0, Math.cos(a) * r, Math.sin(a) * r, w * 0.72, 0.012, 0.035, '#0f0f11', a); }
  for (const s of [-1, 1]) { k.on('metal').add(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.02, n), '#c9cdd1', s * w * 0.36, 0, 0, 0, 0, SIDE).add(new THREE.TorusGeometry(r * 0.6, 0.017, 6, n), '#eceff1', s * w * 0.43, 0, 0, 0, SIDE).add(new THREE.CylinderGeometry(r * 0.36, r * 0.36, 0.02, 14), '#a4a9ae', s * w * 0.42, 0, 0, 0, 0, SIDE).add(new THREE.CylinderGeometry(r * 0.17, r * 0.17, 0.05, 10), '#dfe3e6', s * w * 0.48, 0, 0, 0, 0, SIDE); for (let i = 0; i < 5; i++) { const a = i * 1.2566; k.add(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 6), '#4b4f55', s * w * 0.48, Math.cos(a) * r * 0.27, Math.sin(a) * r * 0.27, 0, 0, SIDE); } }
  return k.geo();
}

function shell(k) {
  const q = fine ? 26 : 16, line = (y, a0, a1, out, r, col, n = q) => { const p = span(a0, a1, n).map((a) => at(y, a, out)); for (let i = 0; i < n; i++) k.rod(p[i], p[i + 1], r, col, r, 5); };
  k.on('body').add(nose(0.36, 1.0, -1, 1, 0, 9, q), GRN).add(nose(1.0, 1.15, -1, 1, 0, 2, q), YEL);
  for (const s of [-1, 1]) k.add(nose(1.15, 1.84, Math.min(s, s * 0.62), Math.max(s, s * 0.62), 0, 5, 6), YEL); k.add(nose(1.73, 1.84, -0.64, 0.64, 0, 1, 14), YEL);
  k.on('matt').add(nose(0.4, 1.1, -1, 1, -0.02, 3, 12, true), '#1f2124'); for (const s of [-1, 1]) k.add(nose(1.1, 1.8, Math.min(s, s * 0.62), Math.max(s, s * 0.62), -0.02, 3, 5, true), '#c98a12'); // the inside
  k.on('chrome'); line(0.995, -1, 1, 0.006, 0.013, CH);
  // the black rubber round the glass
  k.on('rubber'); line(1.17, -0.62, 0.62, 0.008, 0.017, BLK); line(1.74, -0.62, 0.62, 0.008, 0.014, BLK); for (const s of [-1, 1]) for (const [a, b] of [[1.17, 1.45], [1.45, 1.74]]) k.rod(at(a, s * 0.62, 0.008), at(b, s * 0.62, 0.008), 0.017, BLK);
  k.on('matt').rod(at(1.19, 0.12, 0.03), at(1.44, -0.32, 0.03), 0.011, BLK).ball(...at(1.17, 0.14, 0.025), 0.03, BLK); // wiper
  // black mask with two round lamps
  k.on('matt').add(nose(0.7, 0.95, -0.7, 0.7, 0.014, 4, 18), BLK).add(nose(0.56, 0.72, -0.34, 0.34, 0.014, 2, 10), BLK); for (let i = 0; i < 4; i++) line(0.64 + i * 0.03, -0.17, 0.17, 0.018, 0.006, '#34363b', 4);
  for (const s of [-1, 1]) {
    const p = at(0.83, s * 0.44, 0.02), a = Math.atan2(-p[0] * 0.9, 1.05); k.on('matt').add(new THREE.TorusGeometry(0.115, 0.03, 8, fine ? 22 : 14), '#26282c', p[0], p[1], p[2] - 0.005, 0, a).on('chrome').add(new THREE.TorusGeometry(0.098, 0.013, 7, fine ? 22 : 14), CH, p[0], p[1], p[2] - 0.022, 0, a).on('lamp').ball(p[0], p[1], p[2] + 0.004, 0.098, '#fff1cc', 1, 1, 0.5, fine ? 16 : 10);
    const t = at(0.83, s * 0.63, 0.018); k.on('lamp').ball(t[0], t[1], t[2], 0.035, '#ff9d1c', 1, 1.3, 1, 7);
    k.on('matt').rod([s * 0.6, 1.3, -0.84], [s * 0.76, 1.36, -0.92], 0.014, BLK).add(new THREE.CapsuleGeometry(0.055, 0.13, 4, 10), '#202226', s * 0.8, 1.45, -0.92, 0, 0, 0, 1.15, 1, 0.55).on('glass').box(s * 0.8, 1.45, -0.884, 0.09, 0.17, 0.008, '#9fb4c0'); // mirrors
  }
}
function canopy(k) {
  const n = fine ? 18 : 12; k.on('paint').add(roof(0, n), YEL); k.on('cloth').add(roof(0.025, n, true), '#c98a12');
  for (const s of [-1, 1]) { k.on('rubber').rod([s * 0.655, 1.7, -0.6], [s * 0.655, 1.7, 1.28], 0.018, BLK).on('matt').rod([s * 0.62, 0.52, 0.02], [s * 0.63, 1.72, 0.02], 0.024, BLK, 0.024, 8).rod([s * 0.63, 1.0, 0.54], [s * 0.63, 1.72, 0.54], 0.018, BLK).box(s * 0.622, 1.05, 0.02, 0.07, 0.05, 0.07, '#2c2e32'); }
  if (fine) for (const [z, top] of [ROOF[5], ROOF[7]]) { const p = span(1, -1, 14).map((a) => [pow(Math.sin(a * SIDE), 0.6) * 0.635, 1.7 + (top - 1.735) * pow(Math.max(0, Math.cos(a * SIDE)), 0.45), z]); for (let i = 0; i < 14; i++) k.on('matt').rod(p[i], p[i + 1], 0.012, BLK, 0.012, 5); }
}
export function seat(k, z, w, y, back) { // black covers with yellow piping
  const pad = (Y, Z, h, l, rx) => { const g = new THREE.CapsuleGeometry(0.5, 1, 3, fine ? 12 : 8); k.on('matt').add(g, SEAT, 0, Y, Z, rx, 0, SIDE, h, w / 2, l); }; k.on('matt').box(0, y - 0.02, z, w, 0.1, 0.4, SEAT); pad(y + 0.02, z, 0.13, 0.46, 0); k.box(0, y + 0.3, back, w - 0.04, 0.42, 0.07, SEAT, -0.1); pad(y + 0.5, back + 0.02, 0.12, 0.11, 0);
  k.on('cloth').rod([-w / 2 + 0.02, y + 0.06, z - 0.21], [w / 2 - 0.02, y + 0.06, z - 0.21], 0.009, '#e2a21a').rod([-w / 2 + 0.03, y + 0.53, back - 0.035], [w / 2 - 0.03, y + 0.53, back - 0.035], 0.009, '#e2a21a'); if (fine) for (const s of [-0.25, 0.25]) k.rod([s * w, y + 0.12, back - 0.045], [s * w, y + 0.5, back - 0.02], 0.006, '#151110');
}
function rest(k) {
  k.on('matt').box(0, 0.35, 0.28, 1.2, 0.05, 1.95, BLK).box(0, 0.51, -0.18, 0.9, 0.3, 0.34, '#222326').box(0, 0.5, 0.86, 1.14, 0.3, 0.68, '#1d1e21');
  for (const s of [-1, 1]) {
    k.on('body').slab(LOW, 0.04, GRN, s * 0.63).slab(HIGH, 0.04, YEL, s * 0.63).rod([s * 0.61, 0.36, 1.285], [s * 0.61, 1.0, 1.29], 0.04, GRN, 0.04, 10).rod([s * 0.61, 1.0, 1.29], [s * 0.61, 1.75, 1.27], 0.04, YEL, 0.04, 10);
    k.add(new THREE.TorusGeometry(0.365, 0.05, 7, fine ? 20 : 12, Math.PI), GRN, s * 0.655, 0.34, 0.85, 0, SIDE).on('matt').box(s * 0.63, 0.385, -0.46, 0.07, 0.07, 0.3, '#26282b'); // wheel arches, step
    k.on('rubber').box(s * 0.53, 0.17, 1.27, 0.2, 0.24, 0.02, '#151517', -0.1); k.on('matt').box(s * 0.53, 0.72, 1.335, 0.13, 0.27, 0.035, BLK).on('lamp').box(s * 0.53, 0.79, 1.355, 0.1, 0.1, 0.03, '#e3241b').box(s * 0.53, 0.68, 1.355, 0.1, 0.07, 0.03, '#ff9d1c').box(s * 0.53, 0.615, 1.355, 0.1, 0.035, 0.03, '#f4f1e6');
    k.on('metal').rod([s * 0.13, 0.3, -1.1], [s * 0.14, 0.72, -1.0], 0.022, '#9aa0a6', 0.022, 8); if (fine) for (let i = 0; i < 6; i++) k.add(new THREE.TorusGeometry(0.036, 0.009, 5, 10), '#2a2c30', s * (0.131 + i * 0.0012), 0.38 + i * 0.03, -1.083 + i * 0.007, SIDE - 0.23);
  }
  k.on('body').box(0, 1.05, 1.295, 1.2, 1.42, 0.05, YEL); k.on('matt').box(0, 0.36, 1.33, 1.22, 0.09, 0.1, BLK);
  // the green cap over the front wheel
  k.on('body').add(new THREE.SphereGeometry(0.38, fine ? 22 : 14, fine ? 10 : 7, 0, 6.2832, 0, 1.38), GRN, 0, 0.3, -1.1, 0, 0, 0, 0.5, 1, 1.02).on('matt').box(0, 0.48, -0.86, 0.3, 0.3, 0.16, BLK);
  seat(k, -0.16, 0.62, 0.67, 0.06); seat(k, 0.78, 1.12, 0.67, 1.08);
  k.on('matt').box(0, 1.08, -0.84, 0.95, 0.12, 0.24, '#25272b').rod([0, 0.55, -0.92], [0, 1.16, -0.72], 0.032, BLK).rod([-0.3, 1.19, -0.66], [0.3, 1.19, -0.66], 0.02, BLK).on('paint').box(0.3, 1.2, -0.84, 0.15, 0.15, 0.1, '#e9e6da').on('glass').box(0.3, 1.21, -0.786, 0.11, 0.06, 0.01, '#5a1010');
  k.on('metal').rod([0.34, 0.24, 0.9], [0.34, 0.22, 1.45], 0.034, '#7d7f82', 0.034, 9); if (fine) { for (let i = 0; i < 11; i++) { const a = (i / 10) * 2 - 1; k.on('leaf').ball(a * 0.44, 1.61 - (1 - a * a) * 0.1, -0.82, 0.03, i % 2 ? '#ff8a1a' : '#ffc928', 1, 1, 1, 6); } k.on('leaf').ball(-0.5, 0.3, 1.41, 0.035, '#f4dc3a', 1, 1, 1, 6); }
}
export function auto() {
  const g = new THREE.Group(), k = new Kit(); shell(k); canopy(k); rest(k); person(k, 0, 0.7, -0.2, '#b98d4a', { sit: true, legs: '#8a6a3a', face: true });
  const body = fine ? mats.solid : mats.shiny; g.add(new THREE.Mesh(k.geo(), body));
  mats.back ||= picture(canvasTex(1024, 1024, art)); g.add(new THREE.Mesh(dressed(paintings(), YEL, 'body'), mats.back));
  // the glass: seen from the front only
  const pane = nose(1.17, 1.6, -0.61, 0.61, 0.004, 3, 14), n = pane.attributes.position.count, c = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const u = (i % 15) / 14, v = Math.floor(i / 15) / 3, s = u + v * 0.35; c.set([0.8, 0.9, 1, 0.1 + 0.3 * Math.max(0, 1 - Math.abs(s - 0.95) * 5) + 0.16 * Math.max(0, 1 - Math.abs(s - 0.35) * 9)], i * 4); } pane.setAttribute('color', new THREE.BufferAttribute(c, 4)); pane.deleteAttribute('normal');
  g.glass = new THREE.Mesh(pane, mats.pane); if (fine) g.glass.layers.set(HIDDEN); g.add(g.glass);
  const guest = person(new Kit(), 0.27, 0.68, 0.72, '#d6336c', { sit: true, legs: '#6a2c91', face: true }); g.guest = new THREE.Mesh(guest.geo(), mats.solid); g.guest.visible = false; g.add(g.guest);
  const w = wheel(); g.wheels = [[0, -1.12], [-0.53, 0.85], [0.53, 0.85]].map(([x, z]) => { const m = new THREE.Mesh(w, body); m.position.set(x, 0.3, z); g.add(m); return m; });
  return g;
}
