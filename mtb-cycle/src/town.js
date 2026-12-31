// Village houses and street dressing for the alley circuit
import * as THREE from 'three';
import { Kit, V, at, slimOn } from './geo.js';
import { rng } from './noise.js';

const WALLS = ['#f3e3c3', '#e8b98a', '#f0cf6b', '#d98a6a', '#a9c9c4', '#f6f0e6', '#c9d6a0', '#e6a8a0', '#8fb7d0'];
const WOOD = ['#2f6f8f', '#3f7a4c', '#8a3b2c', '#6b4a2f', '#2f4f7a', '#c08a2c'];
const TILE = ['#b9502f', '#a5432c', '#c2643a', '#8f4a3a'];

// Local frame: X along the street, +Z out towards the street, Y up from street level
function house(h, fine) {
  const k = new Kit(), r = rng(h.seed + 1), pick = (a) => a[Math.floor(r() * a.length)], W = h.w, D = h.depth, F = D / 2;
  const wall = new THREE.Color(pick(WALLS)), trim = '#efe7d8', wood = pick(WOOD), tile = new THREE.Color(pick(TILE)), stone = '#9d9488';
  const box = (...a) => k.box(...a), smoothPart = () => k.mark(1); // glass and cloth: no plaster texture
  if (!h.floors) { // garden wall with a gate instead of a house
    box(0, -0.4, F - 0.2, W, 4.4, 0.4, stone); box(0, 1.86, F - 0.2, W, 0.14, 0.56, '#b7ada0');
    box(0, 1.0, F + 0.02, 1.7, 2.0, 0.08, wood);
    for (let i = -3; i <= 3; i++) box(i * 0.23, 1.0, F + 0.07, 0.035, 1.9, 0.03, '#2a2018');
    for (const s of [-1, 1]) { box(s * 0.98, 1.1, F, 0.26, 2.5, 0.5, '#b7ada0'); k.ball(s * 0.98, 2.45, F, 0.17, '#c9bfb0'); }
    for (let i = 0; i < 26; i++) k.add(new THREE.OctahedronGeometry(0.3 + r() * 0.3, 0), r() < 0.25 ? '#d6479a' : r() < 0.5 ? '#3c7a2a' : '#5b9a35', at((r() - 0.5) * W, 1.9 + r() * 0.6, F - 0.5 - r() * 1.2, r() * 3, r() * 3, 0)).mark(1);
    return k;
  }
  const FH = 2.75, H = h.floors * FH + 0.3;
  box(0, H / 2 - 1.6, 0, W, H + 3.2, D, wall);
  box(0, -1.1, 0.04, W + 0.06, 3.3, D + 0.06, stone); // plinth reaches below sloping ground
  for (let i = 1; i < h.floors; i++) box(0, i * FH + 0.25, 0.05, W + 0.02, 0.13, D + 0.06, trim);
  if (fine) for (const s of [-1, 1]) for (let y = 0.7; y < H; y += 0.5) box(s * (W / 2 - (Math.round(y * 2) % 2 ? 0.16 : 0.22)), y, F + 0.015, Math.round(y * 2) % 2 ? 0.32 : 0.44, 0.44, 0.05, trim); // quoins
  // Openings on a bay grid
  const bays = Math.max(2, Math.round(W / 2.1)), bw = W / bays, doorBay = Math.floor(r() * bays), balcony = h.floors > 1 && r() < 0.4 ? Math.floor(r() * bays) : -1;
  const pane = (x, y, w, hh, z = F) => {
    box(x, y, z + 0.02, w + 0.2, hh + 0.2, 0.08, trim); box(x, y, z + 0.055, w, hh, 0.03, '#27384a'); smoothPart();
    box(x, y, z + 0.08, 0.05, hh, 0.03, trim); box(x, y + hh * 0.12, z + 0.08, w, 0.05, 0.03, trim); box(x, y - hh / 2 - 0.12, z + 0.1, w + 0.34, 0.09, 0.24, trim);
  };
  for (let f = 0; f < h.floors; f++) for (let b = 0; b < bays; b++) {
    const x = -W / 2 + (b + 0.5) * bw, y = f * FH + 1.65;
    if (f === 0 && b === doorBay) {
      box(x, 1.1, F + 0.03, 1.24, 2.36, 0.12, trim); box(x, 1.05, F + 0.08, 0.98, 2.14, 0.07, wood);
      if (fine) for (const [dx, dy, dh] of [[-0.22, 1.5, 0.8], [0.22, 1.5, 0.8], [-0.22, 0.55, 0.65], [0.22, 0.55, 0.65]]) box(x + dx, dy, F + 0.125, 0.32, dh, 0.03, new THREE.Color(wood).multiplyScalar(0.72));
      k.ball(x + 0.38, 1.05, F + 0.16, 0.045, '#e0b64a', 1, 1, 1, 8); box(x, 0.02, F + 0.2, 1.4, 0.16, 0.42, '#b7ada0');
      if (r() < 0.6) { // striped awning
        const c = pick(['#c93a32', '#2f7a5a', '#e0962c', '#2f5f9a']);
        for (let i = 0; i < 8; i++) { box(x - 0.88 + i * 0.25, 2.62, F + 0.42, 0.25, 0.04, 0.9, i % 2 ? '#f7f1e4' : c, 0.42); smoothPart(); box(x - 0.88 + i * 0.25, 2.36, F + 0.83, 0.25, 0.18, 0.02, i % 2 ? '#f7f1e4' : c); smoothPart(); }
      }
      // wall lamp
      box(x + 0.86, 2.2, F + 0.12, 0.05, 0.05, 0.24, '#1d1f22'); box(x + 0.86, 2.08, F + 0.24, 0.15, 0.24, 0.15, '#ffe2a0'); smoothPart(); box(x + 0.86, 2.23, F + 0.24, 0.2, 0.05, 0.2, '#1d1f22');
      continue;
    }
    if (f === 1 && b === balcony) {
      pane(x, FH + 1.3, 1.0, 2.0); box(x, FH + 0.18, F + 0.38, 1.9, 0.14, 0.78, trim);
      for (const s of [-1, 1]) { box(x + s * 0.7, FH - 0.04, F + 0.28, 0.12, 0.3, 0.5, trim); box(x + s * 0.92, FH + 0.68, F + 0.4, 0.04, 0.05, 0.74, '#1f2225'); }
      for (let i = 0; i <= 12; i++) box(x - 0.92 + i * 0.1533, FH + 0.47, F + 0.74, 0.025, 0.46, 0.025, '#1f2225');
      box(x, FH + 0.71, F + 0.74, 1.88, 0.05, 0.05, '#1f2225'); continue;
    }
    const ww = Math.min(1.0, bw * 0.5), hh = f ? 1.3 : 1.15; pane(x, y, ww, hh);
    for (const s of [-1, 1]) { // shutters with slats
      const sx = x + s * (ww / 2 + 0.3); box(sx, y, F + 0.06, 0.4, hh + 0.1, 0.06, wood);
      if (fine) for (let q = 0; q < 6; q++) box(sx, y - hh / 2 + 0.14 + (q * (hh - 0.18)) / 5, F + 0.1, 0.32, 0.055, 0.03, new THREE.Color(wood).multiplyScalar(0.78), 0.4);
    }
    if (r() < 0.55) { // window box
      box(x, y - hh / 2 - 0.2, F + 0.25, ww + 0.2, 0.2, 0.24, '#7a4a30'); const fc = pick(['#e0352f', '#e65aa0', '#ffc02e', '#ffffff']);
      for (let i = 0; i < (fine ? 12 : 5); i++) k.add(new THREE.OctahedronGeometry(fine ? 0.07 + r() * 0.06 : 0.15, 0), i % 2 ? fc : '#3f8a2f', at(x + (r() - 0.5) * (ww + 0.1), y - hh / 2 - 0.04 + r() * 0.12, F + 0.25 + (r() - 0.5) * 0.24, r() * 3, r() * 3, 0)).mark(1);
    }
  }
  // Gable roof, laid in rows of tiles
  const over = 0.42, rise = D * 0.27, run = F + over, slope = Math.atan(rise / run), rows = fine ? 9 : slimOn ? 3 : 4;
  const tri = new THREE.Shape([new THREE.Vector2(-F, 0), new THREE.Vector2(F, 0), new THREE.Vector2(0, (rise * F) / run)]);
  k.add(new THREE.ExtrudeGeometry(tri, { depth: W, bevelEnabled: false }), wall, at(W / 2, H, 0, 0, -Math.PI / 2));
  for (const s of [-1, 1]) for (let i = 0; i < rows; i++) {
    const t = (i + 0.5) / rows, n = Math.ceil(W / (fine ? 0.75 : slimOn ? 2.6 : 2));
    for (let q = 0; q < n; q++) box(-W / 2 + ((q + 0.5) * W) / n, H + 0.08 + rise * t - (rise * over) / run, s * run * (1 - t), W / n - 0.02, 0.075, run / rows / Math.cos(slope) + 0.07, tile.clone().multiplyScalar(0.8 + r() * 0.42), s * (slope + 0.07)), k.parts.at(-1).keep = true;
  }
  k.tube(V(-W / 2 - 0.05, H + rise - 0.16, 0), V(W / 2 + 0.05, H + rise - 0.16, 0), 0.12, tile, 0.12, 8);
  k.tube(V(-W / 2, H - 0.3, F + over + 0.02), V(W / 2, H - 0.3, F + over + 0.02), 0.06, '#8c8f92', 0.06, 8).tube(V(W / 2 - 0.12, H - 0.3, F + 0.1), V(W / 2 - 0.12, 0.2, F + 0.1), 0.045, '#8c8f92', 0.045, 7);
  const cx = (r() - 0.5) * W * 0.6; box(cx, H + rise, -F * 0.35, 0.6, 1.7, 0.6, '#a5674c'); box(cx, H + rise + 0.88, -F * 0.35, 0.74, 0.12, 0.74, trim);
  for (const s of [-1, 1]) k.tube(V(cx + s * 0.14, H + rise + 0.9, -F * 0.35), V(cx + s * 0.14, H + rise + 1.2, -F * 0.35), 0.09, '#b9502f', 0.08, 8);
  // Things standing against the wall
  for (let i = 0; i < 3; i++) if (r() < 0.55) {
    const x = (r() - 0.5) * (W - 1); if (Math.abs(x - (-W / 2 + (doorBay + 0.5) * bw)) < 1) continue;
    if (r() < 0.6) { k.add(new THREE.CylinderGeometry(0.19, 0.13, 0.34, 12), '#b8623c', at(x, 0.12, F + 0.22)); for (let q = 0; q < 9; q++) k.add(new THREE.OctahedronGeometry(0.13 + r() * 0.08, 0), q % 3 ? '#4b8f33' : pick(['#e8443a', '#f2b632', '#d95aa8']), at(x + (r() - 0.5) * 0.3, 0.42 + r() * 0.3, F + 0.22 + (r() - 0.5) * 0.25, r() * 3, r(), 0)).mark(1); }
    else { k.add(new THREE.CylinderGeometry(0.25, 0.25, 0.75, 14), '#8a5c34', at(x, 0.3, F + 0.27)); for (const y of [0.08, 0.5]) k.add(new THREE.CylinderGeometry(0.262, 0.262, 0.05, 14), '#3a3d40', at(x, y, F + 0.27)); }
  }
  return k;
}

export function crate() {
  const k = new Kit();
  k.box(0, 0.62, 0, 1.2, 1.2, 1.2, '#a8743f');
  for (const y of [0.09, 1.15]) for (const [w, l, x, z] of [[1.32, 0.12, 0, 0.6], [1.32, 0.12, 0, -0.6], [0.12, 1.32, 0.6, 0], [0.12, 1.32, -0.6, 0]]) k.box(x, y, z, w, 0.18, l, '#c99150');
  for (const [x, z] of [[0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]]) k.box(x, 0.62, z, 0.16, 1.24, 0.16, '#c99150');
  for (const s of [-1, 1]) k.box(0, 0.62, s * 0.61, 0.14, 1.35, 0.05, '#b57f45', 0, 0, 0.78).box(s * 0.61, 0.62, 0, 0.05, 1.35, 0.14, '#b57f45', 0.78);
  return k.geo();
}

// Bunting or washing strung across the street
function line(l) {
  const k = new Kit(), r = rng(l.seed), a = V(l.a.x, l.y, l.a.z), b = V(l.b.x, l.y + (r() - 0.5) * 0.5, l.b.z), n = 14, wash = r() < 0.4;
  const pt = (t) => a.clone().lerp(b, t).add(V(0, -0.55 * Math.sin(t * Math.PI), 0)), yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
  const cols = wash ? ['#ffffff', '#9fc4e0', '#e8b0a8', '#f0e3b8'] : ['#e8382f', '#ffc21a', '#2a7fd8', '#35a853', '#ffffff'];
  for (let i = 0; i < n; i++) {
    k.tube(pt(i / n), pt((i + 1) / n), 0.013, '#33302c', 0.013, 4); const m = pt((i + 0.5) / n), c = cols[i % cols.length];
    if (wash) { if (i % 3 !== 2) k.box(m.x, m.y - 0.34, m.z, 0.36, 0.64 + r() * 0.2, 0.02, c, (r() - 0.5) * 0.3, yaw).mark(1); }
    else k.add(new THREE.ConeGeometry(0.17, 0.36, 3), c, at(m.x, m.y - 0.18, m.z, Math.PI, yaw, 0, 1, 1, 0.12)).mark(1);
  }
  return k;
}

// TVs: small parts lose the faces nobody sees, at the back against the wall and underneath
function facesOnly(kit) {
  const s = new THREE.Vector3();
  for (const g of kit.parts) {
    g.computeBoundingBox(); if (g.boundingBox.getSize(s).toArray().sort((p, q) => p - q)[1] > 2.4) continue;
    const n = g.attributes.normal, ix = [...g.index.array], out = [];
    for (let i = 0; i < ix.length; i += 3) { const a = ix[i], b = ix[i + 1], c = ix[i + 2], z = n.getZ(a) + n.getZ(b) + n.getZ(c), y = n.getY(a) + n.getY(b) + n.getY(c); if (z > -2.7 && (y > -2.7 || g.keep)) out.push(a, b, c); }
    g.setIndex(out);
  }
  return kit;
}

// One merged mesh per stretch of street
export function buildTown(track, mat, fine) {
  const buckets = new Map(), STEP = 45, far2 = new Map(), add = (d, kit, m, to = buckets) => { const b = Math.floor(d / STEP); if (!to.has(b)) to.set(b, []); for (const g of kit.parts) { if (m) g.applyMatrix4(m); to.get(b).push(g); } };
  // Weak devices reuse a handful of houses, stretched to fit, so the street builds quickly
  const stock = {};
  for (const h of track.houses) {
    if (fine) { add(h.d, house(h, fine), at(h.x, h.y, h.z, 0, h.yaw)); continue; }
    const seed = h.seed % 7, whole = () => house({ ...h, w: 7, depth: 7, seed }, fine), m = at(h.x, h.y, h.z, 0, h.yaw, 0, h.w / 7, 1, h.depth / 7);
    // TVs: walls, windows and roofs, without the thin bars; further away only the big shapes
    const s = (stock[`${h.floors}-${seed}`] ||= slimOn ? { near: facesOnly(whole()).lite({ mid: 0.31 }), far: facesOnly(whole()).lite({ mid: 0.7 }) } : { near: whole().geo() });
    const put = (geo, to) => { const k = new Kit(); k.parts = [geo.clone()]; add(h.d, k, m, to); };
    put(s.near); if (s.far) put(s.far, far2);
  }
  for (const l of track.lines) add(l.d, line(l));
  return [...buckets].map(([b, parts]) => {
    const k = new Kit(); k.parts = parts;
    const f = new Kit(); f.parts = far2.get(b) || [];
    const near = k.geo(), far = (fine && k.lite({ mid: 0.45 })) || (f.parts.length ? f.geo() : near), m = new THREE.Mesh(near, mat); m.castShadow = m.receiveShadow = true;
    return { m, near, far, a: b * STEP, b: (b + 1) * STEP };
  });
}
