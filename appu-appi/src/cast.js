// The four racers and their karts. Everything looks towards +z.
import * as THREE from 'three';
import { ball, box, canvas, cone, fine, horn, Kit, mats, ring, rod, seg } from './kit.js';

const SKIN = '#ffc49a', HAIR = '#4a2a18', HAIR2 = '#6b4128', NAVY = '#24364f';
export const CAST = [
  { id: 'appu', name: 'Appu', color: '#0f6fe8', trim: '#ffc91f', dark: '#0a4aa3' },
  { id: 'appi', name: 'Appi', color: '#ff4f9a', trim: '#ffffff', dark: '#c92a70' },
  { id: 'bhalu', name: 'Bhalu', color: '#ff9417', trim: '#fff1c9', dark: '#c05f00' },
  { id: 'billi', name: 'Billi', color: '#1fb574', trim: '#e9ff9a', dark: '#0d7d4c' },
];
export const MOODS = ['happy', 'excited', 'surprised', 'sad', 'angry', 'wink'];

// ---------- faces: six moods in one picture, drawn like the character sheets
const F = fine ? 256 : 128;
function drawFace(c, who, mood) {
  const S = F / 256, girl = who === 1, pet = who > 1, el = (x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, 7); c.fill(); };
  c.save(); c.scale(S, S); c.lineCap = c.lineJoin = 'round';
  const line = (w, col, f) => { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); f(); c.stroke(); };
  for (const s of [-1, 1]) {
    const x = 128 + s * 49, shut = (mood === 'wink' && s > 0) || (mood === 'excited' && girl);
    if (!pet) { const g = c.createRadialGradient(128 + s * 78, 158, 2, 128 + s * 78, 158, 27); g.addColorStop(0, 'rgba(255,105,85,.5)'); g.addColorStop(1, 'rgba(255,105,85,0)'); c.fillStyle = g; c.fillRect(0, 100, 256, 110); }
    if (shut) line(8, '#2a160d', () => c.arc(x, 122, 23, Math.PI * 1.12, Math.PI * 1.88)); else {
      const big = mood === 'surprised' ? 1.1 : 1, dy = mood === 'sad' ? 4 : 0;
      el(x, 110, 28 * big, 34 * big, '#3a2014'); el(x, 111, 26 * big, 31.5 * big, '#fff'); el(x - s * 3, 113 + dy, 19.5, 24, pet && who === 3 ? '#2f8f4c' : '#5a2f17'); el(x - s * 3, 113 + dy, 13, 17.5, '#120805'); el(x - s * 3 - 7, 103 + dy, 6.5, 8, '#fff'); el(x - s * 3 + 7, 122 + dy, 3.4, 4, '#fff');
      line(6.5, '#22110a', () => c.ellipse(x, 111, 28 * big, 33 * big, 0, Math.PI * 1.13, Math.PI * 1.87)); if (girl) line(5, '#22110a', () => { for (const k of [0, 1]) { c.moveTo(x + s * (24 - k * 7), 92 - k * 9); c.lineTo(x + s * (35 - k * 8), 84 - k * 10); } });
      if (mood === 'angry') { c.fillStyle = who === 2 ? '#a9682f' : who === 3 ? '#9aa3b5' : SKIN; c.beginPath(); c.moveTo(x - s * 36, 96); c.lineTo(x + s * 34, 78); c.lineTo(x + s * 34, 66); c.lineTo(x - s * 36, 66); c.fill(); }
    }
    const up = { happy: 0, excited: -7, surprised: -11, sad: 2, angry: 10, wink: s > 0 ? 5 : -5 }[mood], tip = { sad: -13, angry: 14 }[mood] || 0; // inner end of the brow, down is positive
    line(girl ? 8 : 11, pet ? '#3a2415' : HAIR, () => { c.moveTo(x - s * 22, 62 + up + tip); c.quadraticCurveTo(x + s * 4, 47 + up, x + s * 27, 64 + up - tip * 0.4); });
  }
  if (!pet) line(5, '#e78f66', () => c.arc(128, 145, 8, 0.35, 2.8));
  const y = pet ? 192 : 180;
  if (mood === 'happy' || mood === 'excited' || mood === 'wink') { const w = mood === 'excited' ? 34 : 27, h = mood === 'excited' ? 36 : 25; c.fillStyle = '#5e1512'; c.beginPath(); c.moveTo(128 - w, y - 6); c.quadraticCurveTo(128, y + 2, 128 + w, y - 6); c.quadraticCurveTo(128 + w * 0.7, y + h, 128, y + h); c.quadraticCurveTo(128 - w * 0.7, y + h, 128 - w, y - 6); c.fill(); c.save(); c.clip(); el(128, y + h, w * 0.7, h * 0.55, '#ff6d6a'); c.fillStyle = '#fff'; c.fillRect(128 - w, y - 8, w * 2, 11); c.restore(); } else if (mood === 'surprised') { el(128, y + 9, 14, 19, '#5e1512'); el(128, y + 19, 9, 8, '#ff6d6a'); } else line(6, '#8e3d2b', () => { c.arc(128, y + 22, 20, Math.PI * 1.2, Math.PI * 1.8); });
  c.restore();
}
const faceMap = (who) => canvas(F * 3, F * 2, (c) => MOODS.forEach((m, i) => { c.save(); c.translate((i % 3) * F, Math.floor(i / 3) * F); c.beginPath(); c.rect(0, 0, F, F); c.clip(); drawFace(c, who, m); c.restore(); }));

// ---------- heads
const HEAD = [1.08, 0.98, 0.98], R = 0.43;
function hairCap(back, wave) { // a ball that is pushed inside the head where the face is
  const g = new THREE.SphereGeometry(1, seg(44), seg(30)), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), f = Math.min(1, Math.max(0, (Math.abs(a) - 0.55) / 0.95)), g2 = Math.min(1, Math.max(0, (Math.abs(a) - 1.45) / 0.6)), line = 0.4 - f * f * 0.42 - g2 * back, k = Math.min(1, Math.max(0, (y - line) / 0.16)), r = (0.37 + 0.105 * k) * (1 + wave * k * Math.sin(a * 13 + y * 7) * (0.5 + 0.5 * Math.sin(a * 5 - y * 9))); p.setXYZ(i, x * r * 1.07, y * r, z * r); }
  g.computeVertexNormals(); return g;
}
function head(who) {
  const k = new Kit();
  if (who < 2) {
    k.add(ball(R, 32), SKIN, { s: HEAD }).add(ball(0.045, 10), '#ffb68a', { p: [0, -0.05, 0.42] }).both(ball(0.1, 14), SKIN, { p: [0.46, -0.05, 0.0], s: [0.6, 1.1, 0.9] }).both(ball(0.06, 10), '#f7a27a', { p: [0.49, -0.05, 0.03], s: [0.5, 1, 0.8] });
    const lock = (a, y, up, len, w, col = HAIR) => { const x = Math.sin(a), z = Math.cos(a), r = 0.44 * Math.sqrt(Math.max(0.05, 1 - y * y)); k.add(horn([[x * r, y * 0.44, z * r], [x * (r + len * 0.55), y * 0.44 + up * len * 0.75, z * (r + len * 0.55)], [x * (r + len * 0.9), y * 0.44 + up * len * 0.9 - len * 0.18, z * (r + len * 0.9)]], w, w * 0.08, 5, 6), col); };
    if (who === 0) {
      k.add(hairCap(0.72, 0.05), HAIR, { to: HAIR2, p: [0, 0.03, -0.02] });
      const flat = (a, y0, y1, w, col) => { const at = (y, out) => { const q = (0.45 + out) * Math.sqrt(Math.max(0.03, 1 - y * y)); return [Math.sin(a + (y0 - y) * 0.25) * q * 1.05, y * 0.46 + 0.02, Math.cos(a + (y0 - y) * 0.25) * q - 0.01]; }; k.add(horn([at(y0, -0.03), at((y0 + y1) / 2, 0.03), at(y1, 0.075)], w, w * 0.1, 6, 7), col); }; // lies on the head, its tip a little lifted
      for (let i = 0; i < 8; i++) lock(i * 0.785 + 0.2, 0.93, 0.95, 0.19, 0.13, i % 2 ? HAIR : HAIR2); for (let i = 0; i < 12; i++) flat((i / 12) * 6.28 + 0.1, 0.9, 0.38, 0.12, i % 3 ? HAIR : HAIR2);
      for (let i = 0; i < 9; i++) flat(1.3 + i * 0.46, 0.55, -0.12, 0.125, i % 2 ? HAIR2 : HAIR); for (let i = 0; i < 9; i++) flat(1.5 + i * 0.41, 0.1, -0.55, 0.12, i % 2 ? HAIR : HAIR2); for (let i = 0; i < 7; i++) flat(1.95 + i * 0.4, -0.3, -0.9, 0.11, i % 2 ? HAIR2 : HAIR);
      for (let i = 0; i < 8; i++) { const x = -0.36 + i * 0.103, z = 0.44 - x * x * 1.05; k.add(horn([[x * 0.75, 0.42, 0.17], [x * 0.98 - 0.02, 0.33, z - 0.03], [x + 0.07, 0.15 + (i % 2) * 0.035 + Math.max(0, x) * 0.1, z + 0.015]], 0.105, 0.008, 7, 7), i % 2 ? HAIR : HAIR2); }
      k.both(horn([[0.42, 0.24, 0.17], [0.475, 0.08, 0.13], [0.455, -0.1, 0.15]], 0.085, 0.01, 6, 7), HAIR, { p: [0, 0, 0] });
    } else {
      k.add(hairCap(0.62, 0.018), HAIR, { to: HAIR2, p: [0, 0.03, -0.02] });
      for (let i = 0; i < 8; i++) { const t = i / 7, x = 0.14 - t * 0.55; k.add(horn([[0.15 - t * 0.1, 0.44, 0.14], [x * 0.75, 0.37, 0.34], [x - 0.02, 0.21 - t * 0.17, 0.455 - x * x * 0.85]], 0.095, 0.012, 7, 7), i % 2 ? HAIR : HAIR2); } // fringe, swept to one side
      k.add(horn([[0.14, 0.43, 0.16], [0.31, 0.33, 0.3], [0.45, 0.08, 0.2]], 0.1, 0.014, 7, 7), HAIR2);
      k.both(horn([[0.43, 0.08, 0.15], [0.47, -0.14, 0.17], [0.42, -0.36, 0.2]], 0.034, 0.006, 6, 6), HAIR, { p: [0, 0, 0] });
      k.add(ring(0.125, 0.055, 18, 9), '#ff4fa8', { p: [0.02, 0.46, -0.32], r: [-0.95, 0, 0] });
      const swell = (t) => (t < 0.12 ? 0.55 + t * 3.4 : 0.96 * (1 - ((t - 0.12) / 0.88) ** 2.6) + 0.05); k.add(horn([[0.02, 0.37, -0.24], [0.03, 0.58, -0.42], [0.04, 0.42, -0.66], [0.03, 0.08, -0.66], [0.02, -0.2, -0.6], [0.05, -0.32, -0.74]], 0.17, swell, 16, 12), HAIR, { to: HAIR2 });
      for (const [x, y] of [[-0.09, -0.1], [0.12, -0.14], [0.03, -0.24]]) k.add(horn([[x * 0.6, 0.2, -0.66], [x, y, -0.68], [x * 1.9, y - 0.12, -0.78]], 0.075, 0.008, 6, 6), HAIR2);
    }
  } else if (who === 2) {
    const A = '#a9682f', B = '#f0cf9e'; k.add(ball(R, 32), A, { s: HEAD, to: '#c07a3a' }).both(ball(0.15, 16), A, { p: [0.31, 0.35, -0.03], s: [1, 1, 0.6] }).both(ball(0.09, 12), B, { p: [0.31, 0.35, 0.05], s: [1, 1, 0.5] });
    k.add(ball(0.2, 20), B, { p: [0, -0.16, 0.3], s: [1.1, 0.85, 0.72] }).add(ball(0.06, 12), '#2b1710', { p: [0, -0.07, 0.445], s: [1.25, 0.85, 0.7] });
  } else {
    const A = '#9aa3b5', B = '#f4f5f8'; k.add(ball(R, 32), A, { s: HEAD, to: '#b4bccb' }).both(cone(0.15, 0.27, 12), A, { p: [0.27, 0.42, 0], r: [0, 0, -0.38], s: [1, 1, 0.55] }).both(cone(0.09, 0.18, 10), '#ff9db4', { p: [0.27, 0.41, 0.045], r: [0.06, 0, -0.38], s: [1, 1, 0.4] });
    k.add(ball(0.16, 18), B, { p: [0, -0.18, 0.31], s: [1.25, 0.8, 0.72] }).add(ball(0.035, 8), '#ff7d9b', { p: [0, -0.09, 0.432], s: [1.3, 0.8, 0.8] }); for (const y of [-0.13, -0.17, -0.21]) k.both(rod(0.006, 0.006, 0.26, 5), '#ffffff', { p: [0.31, y, 0.33], r: [0, 0.35, 1.57 + (y + 0.17) * 3] }); for (const x of [-0.11, 0, 0.11]) k.add(horn([[x, 0.43, 0.06], [x * 0.9, 0.41, 0.2], [x * 0.7, 0.3, 0.31]], 0.028, 0.01, 5, 5), '#6d7587');
  }
  return k.geometry();
}
function faceGeo(who) { // a thin mask in front of the head; its picture is moved to change the mood
  const a = who > 1 ? 1.02 : 1.16, g = new THREE.SphereGeometry(who > 1 ? 0.437 : 0.434, seg(26), seg(22), Math.PI / 2 - a, a * 2, who > 1 ? 0.86 : 0.8, who > 1 ? 1.5 : 1.7); g.scale(...HEAD);
  if (who > 1) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), q = Math.max(0, 1 - ((x / 0.25) ** 2 + ((y + 0.17) / 0.17) ** 2)); p.setZ(i, p.getZ(i) + Math.sqrt(q) * (who === 2 ? 0.055 : 0.045)); } }
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, 0.5 + uv.getY(i) / 2); g.computeVertexNormals(); return g;
}

// ---------- bodies, sitting at the wheel
const HANDS = [[0.15, 0.62, 0.46]];
function reach(k, sleeve, hand, bare) { const [x, y, z] = HANDS[0]; k.both(horn([[0.21, 0.72, -0.12], [0.34, 0.6, 0.1], [x + 0.05, y + 0.01, z - 0.06]], bare ? 0.062 : 0.088, bare ? 0.055 : 0.075, 8, 9), bare || sleeve, { p: [0, 0, 0] }).both(ball(0.075, 12), hand, { p: [x, y, z] }); if (bare) k.both(horn([[0.17, 0.75, -0.13], [0.28, 0.66, 0], [0.3, 0.62, 0.05]], 0.1, 0.095, 5, 9), sleeve, { p: [0, 0, 0] }); }
function body(who, sit = true) {
  const arms = sit ? reach : () => {}, k = new Kit(), { color } = CAST[who];
  if (who === 0) {
    const B = '#0f62e0'; k.add(ball(0.27, 22), B, { p: [0, 0.58, -0.16], s: [1, 1.15, 0.85], to: '#2b86ff' }).add(ring(0.19, 0.075, 20, 9), '#1a74f2', { p: [0, 0.83, -0.17], r: [1.35, 0, 0] }).both(horn([[0.06, 0.8, 0.05], [0.07, 0.68, 0.09], [0.06, 0.58, 0.085]], 0.013, 0.013, 5, 5), '#ffffff', { p: [0, 0, 0] }); arms(k, B, SKIN);
    k.add(box(0.4, 0.44, 0.2, 0.07), '#ffc21c', { p: [0, 0.6, -0.46] }).add(box(0.42, 0.07, 0.21, 0.03), NAVY, { p: [0, 0.76, -0.46] }).add(box(0.3, 0.22, 0.08, 0.04), '#1d4f91', { p: [0, 0.52, -0.57] }).add(ring(0.06, 0.018, 12, 6), NAVY, { p: [0, 0.85, -0.44] }).both(horn([[0.14, 0.8, -0.38], [0.19, 0.83, -0.12], [0.18, 0.64, 0.06], [0.19, 0.46, -0.05]], 0.03, 0.03, 9, 6), '#ffc21c', { p: [0, 0, 0] });
    k.add(ball(0.085, 14), '#b5723a', { p: [0, 0.53, -0.62], s: [1.1, 1, 0.45] }).both(ball(0.032, 9), '#b5723a', { p: [0.075, 0.605, -0.62], s: [1, 1, 0.6] }).add(ball(0.04, 10), '#f6ddb4', { p: [0, 0.505, -0.655], s: [1.1, 0.8, 0.5] }).add(ball(0.014, 7), '#2b1710', { p: [0, 0.52, -0.675] }).both(ball(0.012, 7), '#2b1710', { p: [0.036, 0.55, -0.655] });
  } else if (who === 1) {
    const J = '#2f6fc4', P1 = '#ff62ad'; k.add(ball(0.255, 22), P1, { p: [0, 0.62, -0.16], s: [1, 1.05, 0.82] }).add(ring(0.12, 0.03, 16, 7), '#ff83bf', { p: [0, 0.85, -0.16], r: [1.45, 0, 0] }).add(ball(0.275, 22), J, { p: [0, 0.46, -0.16], s: [1, 0.85, 0.9], to: '#3f84de' }).add(box(0.27, 0.22, 0.06, 0.03), J, { p: [0, 0.64, 0.055], r: [-0.12, 0, 0] }); arms(k, P1, SKIN, SKIN);
    k.both(horn([[0.11, 0.74, 0.05], [0.14, 0.86, -0.1], [0.12, 0.78, -0.33]], 0.028, 0.028, 8, 6), J, { p: [0, 0, 0] }).both(ball(0.022, 8), '#ffd24a', { p: [0.11, 0.73, 0.085] }); for (let i = 0; i < 6; i++) k.add(ball(0.03, 8), '#ffffff', { p: [Math.cos(i * 1.047) * 0.042, 0.63 + Math.sin(i * 1.047) * 0.042, 0.095], s: [1, 1, 0.45] }); k.add(ball(0.025, 8), '#ffc21c', { p: [0, 0.63, 0.105], s: [1, 1, 0.6] });
    k.add(box(0.36, 0.38, 0.18, 0.07), '#ff5aa6', { p: [0, 0.54, -0.44] }).add(box(0.26, 0.18, 0.07, 0.04), '#e03a86', { p: [0, 0.48, -0.54] }).add(box(0.38, 0.05, 0.19, 0.02), '#ffd0e6', { p: [0, 0.66, -0.44] }); for (let i = 0; i < 5; i++) k.add(ball(0.03, 8), '#ffffff', { p: [Math.cos(i * 1.257 + 0.3) * 0.042, 0.49 + Math.sin(i * 1.257 + 0.3) * 0.042, -0.58], s: [1, 1, 0.4] }); k.add(ball(0.024, 8), '#ffc21c', { p: [0, 0.49, -0.592], s: [1, 1, 0.5] });
  } else {
    const A = who === 2 ? '#a9682f' : '#9aa3b5', B = who === 2 ? '#f0cf9e' : '#f4f5f8', T = who === 2 ? '#e23b3b' : '#7a4ce0'; k.add(ball(0.28, 22), A, { p: [0, 0.57, -0.16], s: [1, 1.12, 0.88] }).add(ball(0.2, 18), B, { p: [0, 0.56, -0.02], s: [1, 1.1, 0.6] }).add(ring(0.17, 0.05, 18, 8), T, { p: [0, 0.83, -0.16], r: [1.5, 0, 0] }); arms(k, A, A);
    k.add(horn([[0.08, 0.83, -0.3], [0.14, 0.78, -0.5], [0.05, 0.7, -0.68]], 0.05, 0.075, 7, 7), T); if (who === 2) k.add(ball(0.09, 12), A, { p: [0, 0.45, -0.44] }); else k.add(horn([[0, 0.42, -0.38], [0.1, 0.5, -0.66], [0.2, 0.8, -0.72], [0.12, 1.02, -0.66]], 0.05, 0.045, 12, 8), A).add(ball(0.052, 9), B, { p: [0.12, 1.03, -0.66] });
  }
  return k.geometry();
}

// ---------- the kart
const bean = (x, y, z, r) => box(x, y, z, r);
function kart(who) {
  const k = new Kit(), { color, trim, dark } = CAST[who], G = '#3a4152', L = '#c9d2de';
  k.add(bean(0.72, 0.16, 1.7, 0.07), dark, { p: [0, 0.2, 0.02] });
  k.add(ball(0.4, 26), color, { p: [0, 0.31, 0.62], s: [0.98, 0.5, 1.05] }).add(ball(0.2, 18), trim, { p: [0, 0.42, 0.8], s: [0.75, 0.42, 0.95], r: [0.42, 0, 0] }).both(ball(0.085, 14), '#fffbe0', { p: [0.25, 0.37, 0.9] }).both(ring(0.088, 0.022, 14, 6), L, { p: [0.25, 0.37, 0.925] });
  k.both(bean(0.26, 0.27, 0.78, 0.1), color, { p: [0.45, 0.32, -0.02] }).both(bean(0.27, 0.05, 0.66, 0.02), trim, { p: [0.455, 0.36, -0.02] });
  k.add(bean(0.66, 0.26, 0.13, 0.06), dark, { p: [0, 0.4, -0.36], r: [-0.18, 0, 0] }).add(bean(0.56, 0.1, 0.5, 0.04), G, { p: [0, 0.33, -0.12] });
  k.add(bean(0.78, 0.26, 0.3, 0.09), color, { p: [0, 0.34, -0.76] }).add(horn([[-0.52, 0.24, -0.86], [-0.4, 0.22, -1], [0.4, 0.22, -1], [0.52, 0.24, -0.86]], 0.045, 0.045, 10, 8), L).add(horn([[-0.46, 0.2, 0.85], [-0.3, 0.19, 1.06], [0.3, 0.19, 1.06], [0.46, 0.2, 0.85]], 0.045, 0.045, 10, 8), L);
  k.both(rod(0.065, 0.055, 0.26, 12), L, { p: [0.24, 0.46, -0.95], r: [-1.25, 0, 0] }).both(rod(0.045, 0.045, 0.02, 10), '#22262f', { p: [0.24, 0.503, -1.075], r: [-1.25, 0, 0] }).both(ball(0.055, 10), '#ff3b30', { p: [0.34, 0.34, -0.905], s: [1.2, 0.8, 0.5] });
  k.add(rod(0.02, 0.02, 0.34, 7), G, { p: [0, 0.5, 0.42], r: [-0.9, 0, 0] }).add(ring(0.15, 0.028, 20, 7), '#22262f', { p: [0, 0.6, 0.4], r: [-0.55, 0, 0] });
  if (who === 0) k.add(box(0.04, 0.2, 0.03), '#ffffff', { p: [-0.035, 0.36, -0.915], r: [0, 0, -0.32] }).add(box(0.04, 0.2, 0.03), '#ffffff', { p: [0.035, 0.36, -0.915], r: [0, 0, 0.32] }).add(box(0.09, 0.035, 0.03), '#ffffff', { p: [0, 0.335, -0.915] }); // A
  if (who === 1) { for (const [z, y] of [[-0.915, 0.35]]) { for (let i = 0; i < 6; i++) k.add(ball(0.045, 9), '#ffffff', { p: [Math.cos(i * 1.047) * 0.065, y + Math.sin(i * 1.047) * 0.065, z], s: [1, 1, 0.35] }); k.add(ball(0.04, 9), '#ffc21c', { p: [0, y, z - 0.012], s: [1, 1, 0.4] }); } } // flower
  if (who === 2) k.add(ball(0.09, 12), '#fff1c9', { p: [0, 0.33, -0.905], s: [1.1, 0.9, 0.3] }).both(ball(0.036, 8), '#fff1c9', { p: [0.1, 0.42, -0.905], s: [1, 1, 0.4] }).add(ball(0.036, 8), '#fff1c9', { p: [0, 0.45, -0.905], s: [1, 1, 0.4] }); // paw
  if (who === 3) k.add(horn([[-0.14, 0.36, -0.91], [0, 0.42, -0.915], [0.1, 0.35, -0.915]], 0.05, 0.05, 6, 7), '#e9ff9a').add(cone(0.075, 0.1, 4), '#e9ff9a', { p: [0.14, 0.35, -0.91], r: [0, 0, 1.57], s: [1, 1, 0.4] }); // fish
  return k.geometry();
}
function wheel(who, r, w) { const k = new Kit(), t = [0, 0, Math.PI / 2]; k.add(rod(r, r, w, 22), '#262a33', { r: t }).add(ring(r - 0.035, 0.05, 22, 8), '#333845', { p: [w / 2 - 0.02, 0, 0], r: [0, SIDE, 0] }).add(ring(r - 0.035, 0.05, 22, 8), '#333845', { p: [-w / 2 + 0.02, 0, 0], r: [0, SIDE, 0] }).add(rod(r * 0.56, r * 0.56, w + 0.04, 16), CAST[who].trim, { r: t }).add(rod(r * 0.2, r * 0.2, w + 0.08, 10), CAST[who].color, { r: t }); for (let i = 0; i < 5; i++) k.add(box(w + 0.05, r * 0.42, 0.045), CAST[who].dark, { r: [i * 1.2566, 0, 0], p: [0, Math.cos(i * 1.2566) * r * 0.33, Math.sin(i * 1.2566) * r * 0.33] }); return k.geometry(); }
const SIDE = Math.PI / 2;

const into = (geo, mat, g) => { const m = new THREE.Mesh(geo, mat); m.castShadow = fine; g.add(m); return m; };
function addHead(who, man, y, z) { // the head and its changing face
  const hd = new THREE.Group(); hd.position.set(0, y, z); hd.scale.setScalar(1.06); man.add(hd); into(head(who), mats.soft, hd);
  const tex = faceMap(who), face = into(faceGeo(who), mats.map(tex, { transparent: true, roughness: 0.45, depthWrite: false }), hd); face.castShadow = false; face.renderOrder = 2;
  let was = 'happy'; const mood = (m) => { if (m === was) return; was = m; const i = MOODS.indexOf(m); tex.offset.set((i % 3) / 3, i < 3 ? 0 : -0.5); }; return { hd, mood };
}
// Sitting with both hands in front: in a kart or a plane
export function sitter(who) { const man = new THREE.Group(); into(body(who), mats.soft, man); const { hd, mood } = addHead(who, man, 1.18, -0.12); return { man, head: hd, mood }; }

export function racer(who) {
  const g = new THREE.Group(), tip = new THREE.Group(), { man, head: hd, mood } = sitter(who); g.add(tip); into(kart(who), mats.shiny, tip); tip.add(man);
  const front = wheel(who, 0.23, 0.2), rear = wheel(who, 0.29, 0.26), wheels = [[0.53, 0.23, 0.62, front], [-0.53, 0.23, 0.62, front], [0.55, 0.29, -0.68, rear], [-0.55, 0.29, -0.68, rear]].map(([x, y, z, q], i) => { const h = new THREE.Group(); h.position.set(x, y, z); g.add(h); const m = into(q, mats.shiny, h); m.steers = i < 2; m.r = y; m.holder = h; return m; });
  const bubble = shell(1.25); bubble.position.y = 0.75; g.add(bubble);
  return Object.assign(g, { tip, man, head: hd, wheels, mood, bubble, who });
}
export function shell(r) { const b = new THREE.Mesh(ball(r, 24), new THREE.MeshBasicMaterial({ color: '#7fe3ff', transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending })); b.visible = false; return b; }

// Standing on two legs, for walking and jumping. The feet are at 0, the hair ends at about 1.8.
export function walker(who) {
  const g = new THREE.Group(), man = new THREE.Group(), boy = who === 0; g.add(man); into(body(who, false), mats.soft, man); man.position.set(0, 0.12, 0.16); const { hd, mood } = addHead(who, man, 1.18, -0.12);
  const limb = (geo, x, y, z) => { const h = new THREE.Group(); h.position.set(x, y, z); g.add(h); into(geo, mats.soft, h); return h; };
  const leg = () => { const k = new Kit(), cloth = boy ? '#2f4766' : '#3f84de', shoe = boy ? '#1673f0' : '#ff4f9a'; k.add(horn([[0, 0.05, 0], [0, -0.16, 0.01], [0, -0.32, 0]], 0.118, 0.105, 5, 10), cloth).add(ring(0.1, 0.03, 14, 7), boy ? '#4a6890' : '#86b8f2', { p: [0, -0.3, 0], r: [Math.PI / 2, 0, 0] }).add(ball(0.12, 14), shoe, { p: [0, -0.39, 0.05], s: [0.95, 0.68, 1.45] }).add(ball(0.09, 12), '#ffffff', { p: [0, -0.4, 0.15], s: [1.02, 0.6, 0.9] }).add(box(0.21, 0.045, 0.33, 0.02), '#ffffff', { p: [0, -0.455, 0.05] }); return k.geometry(); };
  const arm = (s) => { const k = new Kit(), P = [[0, 0, 0], [s * 0.09, -0.14, 0.02], [s * 0.1, -0.29, 0.07]]; if (boy) k.add(horn(P, 0.092, 0.075, 7, 9), '#0f62e0'); else k.add(horn(P, 0.066, 0.055, 7, 9), SKIN).add(horn([[0, 0.01, 0], [s * 0.05, -0.07, 0.01], [s * 0.07, -0.13, 0.02]], 0.1, 0.095, 5, 9), '#ff62ad'); k.add(ball(0.078, 12), SKIN, { p: [s * 0.1, -0.34, 0.09] }); return k.geometry(); };
  const legs = [limb(leg(), 0.115, 0.47, 0.01), limb(leg(), -0.115, 0.47, 0.01)], arms = [limb(arm(1), 0.22, 0.87, 0.02), limb(arm(-1), -0.22, 0.87, 0.02)]; let ph = 0;
  // speed in m/s, up: -1 falls, 0 stands on something, 1 rises, joy: arms up
  const move = (dt, speed, up, joy) => { ph += dt * (4 + speed * 1.5); const w = Math.min(1, speed / 4), q = Math.min(1, dt * 14), s = Math.sin(ph) * w, to = (o, ax, v) => { o.rotation[ax] += (v - o.rotation[ax]) * q; }; if (up) { to(legs[0], 'x', -0.7); to(legs[1], 'x', 0.5); for (const i of [0, 1]) { to(arms[i], 'x', -0.4); to(arms[i], 'z', (i ? -1 : 1) * (up > 0 ? 2.3 : 1.7)); } } else { to(legs[0], 'x', s * 0.95); to(legs[1], 'x', -s * 0.95); for (const i of [0, 1]) { to(arms[i], 'x', joy ? 0 : (i ? 1 : -1) * s * 0.9); to(arms[i], 'z', joy ? (i ? -1 : 1) * (2.4 + Math.sin(ph * 2) * 0.3) : 0); } } man.position.y = 0.12 + (up ? 0 : Math.abs(Math.cos(ph)) * 0.045 * w); hd.rotation.z = up ? 0 : s * 0.05; };
  const bubble = shell(1.15); bubble.position.y = 0.9; g.add(bubble); return Object.assign(g, { man, head: hd, legs, arms, mood, move, bubble, who });
}

// A small open plane with a propeller; the nose is at +z
export function plane(who, guest = null) {
  const g = new THREE.Group(), k = new Kit(), { color, trim, dark } = CAST[who], G = '#3a4152', L = '#dfe6ee';
  k.add(ball(0.62, 26), color, { p: [0, 0.3, 0.25], s: [0.92, 0.82, 1.85] }).add(horn([[0, 0.32, -0.3], [0, 0.4, -1.2], [0, 0.55, -1.95]], 0.46, 0.13, 8, 14), color).add(ball(0.42, 22), trim, { p: [0, 0.32, 1.12], s: [1, 0.95, 0.62] }).add(ring(0.4, 0.05, 22, 8), dark, { p: [0, 0.32, 1.02] });
  k.add(box(4.1, 0.11, 0.86, 0.05), color, { p: [0, 0.16, 0.42] }).both(box(0.5, 0.125, 0.88, 0.05), trim, { p: [1.82, 0.16, 0.42] }).both(ball(0.1, 10), '#fffbe0', { p: [2.06, 0.16, 0.42] }).both(box(0.2, 0.122, 0.87), '#ffffff', { p: [1.05, 0.16, 0.42] });
  k.add(box(1.5, 0.08, 0.46, 0.03), color, { p: [0, 0.58, -1.86] }).add(box(0.09, 0.72, 0.52, 0.04), trim, { p: [0, 0.9, -1.92], r: [-0.25, 0, 0] }).both(rod(0.035, 0.035, 0.5, 6), G, { p: [0.4, -0.2, 0.5], r: [0, 0, 0.35] }).both(rod(0.2, 0.2, 0.13, 16), '#262a33', { p: [0.52, -0.42, 0.5], r: [0, 0, SIDE] }).both(rod(0.09, 0.09, 0.15, 10), trim, { p: [0.52, -0.42, 0.5], r: [0, 0, SIDE] });
  k.add(ring(0.36, 0.055, 22, 8), dark, { p: [0, 0.74, 0.0], r: [SIDE, 0, 0] }).add(ball(0.33, 18), '#c9efff', { p: [0, 0.76, 0.5], s: [1, 0.85, 0.35], r: [-0.5, 0, 0] }).add(ball(0.13, 12), '#ff3b30', { p: [0, 0.32, 1.44], s: [1, 1, 1.3] }); if (guest !== null) k.add(ring(0.34, 0.055, 22, 8), dark, { p: [0, 0.72, -0.85], r: [SIDE, 0, 0] });
  k.both(ball(0.1, 12), '#ffffff', { p: [0.2, 0.52, 1.3] }).both(ball(0.055, 10), '#17264d', { p: [0.21, 0.53, 1.385] }); // friendly eyes
  into(k.geometry(), mats.shiny, g); const p = new Kit(); for (let i = 0; i < 3; i++) p.add(box(0.13, 0.72, 0.035, 0.02), L, { p: [Math.sin(i * 2.094) * 0.38, Math.cos(i * 2.094) * 0.38, 0], r: [0.0, 0.3, -i * 2.094] }); const prop = into(p.geometry(), mats.shiny, g); prop.position.set(0, 0.32, 1.46);
  // with a guest the pilot sits behind, so that you see the one you chose
  const a = sitter(guest ?? who); a.man.position.set(0, 0.22, 0.02); a.man.scale.setScalar(0.92); g.add(a.man); let b = null; if (guest !== null) { b = sitter(who); b.man.position.set(0, 0.2, -0.84); b.man.scale.setScalar(0.88); g.add(b.man); }
  const bubble = shell(1.9); bubble.position.y = 0.6; g.add(bubble); return Object.assign(g, { prop, a, b, mood: (m) => { a.mood(m); b?.mood(m === 'angry' ? 'surprised' : m); }, bubble, who });
}
