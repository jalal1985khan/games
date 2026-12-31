import * as THREE from 'three';
import { Kit, V, at, canvasTex, slim, slimOn } from './geo.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { packs, surface, simple } from './pbr.js';
import { GAME } from './game.js';
import { buildMachine, RIGS } from './machine.js';
import { clamp, damp, lerp, makeNoise } from './noise.js';

const FOLD = makeNoise(31);

export const SKINS = [
  { id: 'red', name: 'Red Rock', price: 0, frame: '#d5101c', jersey: '#cf141d', dark: '#1b1718' },
  { id: 'blue', name: 'Blue Line', price: 150, frame: '#1465e0', jersey: '#1558c8', dark: '#12161f' },
  { id: 'lime', name: 'Lime Trail', price: 300, frame: '#86cf12', jersey: '#6fb70f', dark: '#161b12' },
  { id: 'gold', name: 'Gold Rush', price: 600, frame: '#ffb400', jersey: '#f2a100', dark: '#1d1710' },
];

const R = 0.37, REAR = V(0, R, 0.58), FRONT = V(0, R, -0.62), BB = V(0, 0.34, 0.12);
const HEAD = V(0, 0.9, -0.375), AXIS = HEAD.clone().sub(FRONT).normalize();
const CRANK = 0.165, HIP = V(0, 1.06, 0.4);
const PEDALS = { R, HEAD, AXIS, HIP, tilt: -0.86, knee: 0.28 }, RIG = RIGS[GAME.id] || PEDALS, keep = new Set(); // keep: shapes shared by all riders
const THIGH = 0.47, CALF = 0.47, UPPER = 0.3, FORE = 0.29;

// Full model, with a version without its smallest parts attached
const CELL = 0.03;
const both = (kit) => {
  if (slimOn) { const k = new Kit(), s = V(0, 0, 0); k.parts = kit.parts.filter((g) => { g.computeBoundingBox(); return Math.max(...g.boundingBox.getSize(s).toArray()) >= 0.07; }).map((g) => slim(g, CELL)).filter((g) => g.index.count); const g = (k.parts.length ? k : kit).geo(); g.userData.slim = true; return g; }
  const g = kit.geo(); g.userData.low = kit.lite({ max: 0.05 }); return g; };
function wheelParts() {
  const rubber = new Kit(), metal = new Kit();
  const turn = at(0, 0, 0, 0, Math.PI / 2);
  rubber.add(new THREE.TorusGeometry(0.322, 0.042, 14, 64), '#23201e', turn);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const knob = (x, r, w, l, h, tilt, off) => {
      const b = a + off;
      rubber.add(new THREE.BoxGeometry(w, h, l), i % 2 ? '#2b2724' : '#352e29', at(x, Math.cos(b) * r, Math.sin(b) * r, b, 0, 0).multiply(at(0, 0, 0, 0, 0, tilt)));
    };
    if (i % 2) { knob(0.011, 0.364, 0.017, 0.026, 0.014, 0, 0); knob(-0.011, 0.364, 0.017, 0.026, 0.014, 0, 0); }
    else knob(0, 0.364, 0.03, 0.02, 0.014, 0, 0);
    knob(0.032, 0.35, 0.02, 0.028, 0.015, -0.85, 0.04);
    knob(-0.032, 0.35, 0.02, 0.028, 0.015, 0.85, 0.04);
  }
  metal.add(new THREE.TorusGeometry(0.283, 0.012, 8, 44), '#8d9196', at(0, 0, 0, 0, Math.PI / 2, 0, 1, 1, 1.7));
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2, s = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? 0.45 : -0.45);
    metal.tube(V(s * 0.03, Math.cos(b) * 0.025, Math.sin(b) * 0.025), V(0, Math.cos(a) * 0.278, Math.sin(a) * 0.278), 0.0016, '#b9bdc2', 0.0016, 4);
  }
  metal.add(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 12), '#2a2c30', at(0, 0, 0, 0, 0, Math.PI / 2));
  // Brake rotor on the left
  metal.add(new THREE.TorusGeometry(0.083, 0.009, 4, 28), '#a5a9ae', at(-0.052, 0, 0, 0, Math.PI / 2, 0, 1, 1, 0.25));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    metal.tube(V(-0.052, Math.cos(a) * 0.02, Math.sin(a) * 0.02), V(-0.052, Math.cos(a + 0.5) * 0.078, Math.sin(a + 0.5) * 0.078), 0.0035, '#55585d', 0.0035, 4);
  }
  metal.tube(V(0, 0.27, 0), V(0, 0.235, 0), 0.003, '#d5d8dc', 0.003, 6);
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; metal.tube(V(0, Math.cos(a) * 0.276, Math.sin(a) * 0.276), V(0, Math.cos(a) * 0.262, Math.sin(a) * 0.262), 0.0032, '#d8a21c', 0.0026, 5); } // spoke nipples
  for (const x of [-1, 1]) for (const r of [0.302, 0.337]) rubber.add(new THREE.TorusGeometry(r, 0.0018, 4, 56), '#4a4541', at(x * Math.sqrt(0.042 ** 2 - (r - 0.322) ** 2), 0, 0, 0, Math.PI / 2));
  return { rubber: both(rubber), metal: both(metal) };
}
function cassette() {
  const k = new Kit();
  for (let i = 0; i < 7; i++) {
    const r = 0.088 - i * 0.009, x = 0.034 + i * 0.0045;
    k.add(new THREE.CylinderGeometry(r, r, 0.0022, 26), i % 2 ? '#85888d' : '#55585d', at(x, 0, 0, 0, 0, Math.PI / 2));
    for (let q = 0; q < 14; q++) { const a = (q / 14) * 6.283; k.box(x, Math.cos(a) * r, Math.sin(a) * r, 0.0022, 0.009, 0.007, '#6c6f74', a); }
  }
  return both(k);
}
let shared;
const parts = () => (shared ||= { wheel: wheelParts(), cassette: cassette() });

// Limb along +Y from the origin, radius by profile
function limb(len, prof, color, folds = 0, extra) {
  const pts = refine(prof, 4).map(([t, r]) => new THREE.Vector2(Math.max(0.001, r), t * len)), g = new THREE.LatheGeometry(pts, 24);
  if (folds) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + folds * (FOLD.n2(x * 22 + y * 30, z * 22 - y * 14) + 0.5 * FOLD.n2(x * 45 - y * 50, z * 45));
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    g.computeVertexNormals();
  }
  const kit = new Kit().add(g, color);
  extra?.(kit, len);
  return kit.geo();
}
// Smooth subdivision of a ring or profile list (Catmull-Rom)
function refine(list, n) {
  const out = [], g = (i, q) => list[clamp(i, 0, list.length - 1)][q] ?? 0, dim = Math.max(...list.map((r) => r.length));
  for (let i = 0; i < list.length - 1; i++) for (let s = 0; s < n; s++) {
    const t = s / n;
    out.push(Array.from({ length: dim }, (_, q) => { const a = g(i - 1, q), b = g(i, q), c = g(i + 1, q), d = g(i + 2, q); return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }));
  }
  out.push(Array.from({ length: dim }, (_, q) => g(list.length - 1, q)));
  return out;
}
// Skin through elliptical rings, along +Y
function loft(rings, seg, uv, fold = 0) {
  if (fold) rings = refine(rings, 5);
  const pos = [], uvs = [], idx = [];
  rings.forEach(([y, w, d, z = 0], i) => {
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2; // seam at the chest (-Z), back in the middle
      // Creases run diagonally and fade out at both ends of the garment
      const e = fold && fold * Math.min(1, i / 3, (rings.length - 1 - i) / 6) * (FOLD.n2(Math.sin(a) * 2.2 + y * 9, Math.cos(a) * 2.2 - y * 13) + 0.6 * FOLD.n2(Math.sin(a) * 5 + y * 22, Math.cos(a) * 5 + y * 8));
      pos.push(-Math.sin(a) * (w + e), y, -Math.cos(a) * (d + e) + z);
      uvs.push(s / seg, i / (rings.length - 1));
    }
  });
  const n = seg + 1;
  for (let i = 0; i < rings.length - 1; i++) for (let s = 0; s < seg; s++) {
    const a = i * n + s, b = a + 1, c = a + n, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('mask', new THREE.BufferAttribute(new Float32Array(pos.length / 3), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function jerseyTex(skin) {
  return canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = skin.jersey; c.fillRect(0, 0, w, h);
    c.fillStyle = skin.dark;
    const slash = (x, dir) => { c.beginPath(); c.moveTo(x, h); c.lineTo(x + dir * 50, h); c.lineTo(x + dir * 78, h * 0.55); c.lineTo(x + dir * 40, h * 0.42); c.lineTo(x + dir * 58, 0); c.lineTo(x - dir * 40, 0); c.lineTo(x - dir * 30, h); c.fill(); };
    slash(102, 1); slash(410, -1);
    c.beginPath(); c.moveTo(150, 0); c.lineTo(362, 0); c.lineTo(330, 50); c.lineTo(256, 26); c.lineTo(182, 50); c.fill();
    c.fillStyle = '#fff'; // mountain mark + word on the back
    c.beginPath(); c.moveTo(196, 128); c.lineTo(232, 74); c.lineTo(248, 98); c.lineTo(268, 64); c.lineTo(316, 128); c.lineTo(290, 128); c.lineTo(268, 94); c.lineTo(250, 124); c.lineTo(233, 100); c.lineTo(216, 128); c.fill();
    c.font = 'italic 700 42px "Barlow Condensed", sans-serif'; c.textAlign = 'center';
    c.fillText(GAME.back, 256, 172);
    c.globalAlpha = 0.07; // fabric + dust
    for (let i = 0; i < 900; i++) { c.fillStyle = i % 2 ? '#000' : '#c89a62'; c.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 16, 2); }
  });
}

const tmpA = V(0, 0, 0), tmpB = V(0, 0, 0), tmpC = V(0, 0, 0), UP = V(0, 1, 0);
function solveIK(a, c, l1, l2, pole, out) {
  const ac = tmpA.subVectors(c, a);
  const len = Math.min(ac.length(), (l1 + l2) * 0.999);
  ac.normalize();
  const cos = clamp((l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), -1, 1);
  const side = tmpB.copy(pole).addScaledVector(ac, -pole.dot(ac)).normalize();
  return out.copy(a).addScaledVector(ac, cos * l1).addScaledVector(side, Math.sqrt(1 - cos * cos) * l1);
}
function aim(mesh, a, b) {
  mesh.position.copy(a);
  mesh.quaternion.setFromUnitVectors(UP, tmpC.subVectors(b, a).normalize());
}

// TVs: every vertex follows exactly one part, so one matrix is enough (three.js normally blends four)
function rigid(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <skinbase_vertex>', 'mat4 partM = bindMatrixInverse * getBoneMatrix( skinIndex.x );')
      .replace('#include <skinnormal_vertex>', 'objectNormal = ( partM * vec4( objectNormal, 0.0 ) ).xyz;')
      .replace('#include <skinning_vertex>', 'transformed = ( partM * vec4( transformed, 1.0 ) ).xyz;');
  };
  mat.customProgramCacheKey = () => 'rigid-parts';
  return mat;
}

export class BikeModel {
  constructor(skin, { shadows = true, rival = false } = {}) {
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.flipper = new THREE.Group(); this.root.add(this.flipper); // backflips spin about the centre of mass
    this.bike = new THREE.Group(); this.flipper.add(this.bike);
    this.man = new THREE.Group(); this.flipper.add(this.man);
    this.shadows = shadows;
    this.crank = 0; this.spin = 0; this.crouch = 0; this.bob = 0;
    this.mats = {
      paint: simple(new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.2 })),
      metal: surface(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.34 }), packs.metal(), { scale: 5, depth: 0.0004 }),
      matte: surface(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.62 }), packs.cloth(), { scale: 4.5, depth: 0.0018, s0: 1, s1: 0.12 }),
      rubber: surface(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.8 }), packs.rubber(), { scale: 3.5, depth: 0.004 }),
      gloss: simple(new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0, roughness: 0.3, clearcoat: 0.7 })),
    };
    this.build(skin);
    if (slimOn) this.join(rival ? 0.05 : 0.032, rival);
  }
  // TVs: draws the whole bike and rider in two calls instead of about twenty. The parts stay as invisible handles that move it.
  join(cell, rival) {
    const sets = [[], []];
    this.root.traverse((m) => { if (m.isMesh && !this.bands.includes(m)) sets[m.material === this.jerseyMat ? 1 : 0].push(m); });
    // Both share one skeleton, so the moves of all parts go to the graphics chip once per bike
    const every = [...sets[0], ...sets[1]], bones = new THREE.Skeleton(every, every.map(() => new THREE.Matrix4()));
    this.joined = sets.map((list, k) => {
      const build = (cell) => mergeGeometries(list.map((m, i) => {
        const src = cell ? slim(m.geometry, cell) : m.geometry, g = new THREE.BufferGeometry(), n = src.attributes.position.count;
        for (const a of k ? ['position', 'normal', 'uv'] : ['position', 'normal', 'color']) g.setAttribute(a, src.attributes[a].clone());
        g.setIndex(src.index ? src.index.clone() : Array.from({ length: n }, (_, q) => q));
        g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).fill(i + (k ? sets[0].length : 0)), 4));
        return g;
      }));
      const geo = build(cell), s = new THREE.SkinnedMesh(geo, rigid(k ? this.jerseyMat : (this.mats.all = simple(new THREE.MeshStandardMaterial({ vertexColors: true })))));
      s.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 3); s.castShadow = s.receiveShadow = this.shadows;
      s.bind(bones, new THREE.Matrix4());
      for (const m of list) m.visible = false;
      if (rival) s.userData.geos = [geo, build(cell * 2)]; // rivals further away
      return s;
    });
    this.root.add(...this.joined);
  }
  far(on) { for (const s of this.joined || []) if (s.userData.geos) s.geometry = s.userData.geos[on ? 1 : 0]; }
  // Takes a Kit (gets a light version too) or a ready geometry
  mesh(src, mat, parent) {
    if (slimOn && !(src instanceof Kit) && !src.userData.slim) src = src.userData.small ||= Object.assign(slim(src, CELL), { userData: { slim: true } });
    const geo = src instanceof Kit ? both(src) : src, m = new THREE.Mesh(geo, mat), low = geo.userData.low;
    if (low) (this.lods ||= []).push([m, geo, low]);
    m.castShadow = this.shadows; m.receiveShadow = this.shadows;
    parent.add(m);
    return m;
  }

  build(skin) {
    if (GAME.engine) buildMachine(this, GAME.id, skin, { loft, both, keep }); else this.cycle(skin);
    this.person(skin);
  }
  cycle(skin) {
    const { mats, bike } = this, P = parts(), F = skin.frame, K = '#17181a';
    // --- frame
    const f = new Kit(), seatTop = V(0, 0.76, 0.24), headLow = V(0, 0.8, -0.42), headTop = V(0, 0.93, -0.36);
    f.tube(headLow, V(0, 0.36, 0.06), 0.03, F, 0.034).tube(headTop.clone().setY(0.9), V(0, 0.7, 0.21), 0.023, F, 0.02);
    f.tube(BB, seatTop, 0.023, F).tube(headLow, headTop, 0.031, F).ball(0, 0.35, 0.1, 0.05, F);
    for (const s of [-1, 1]) {
      const ax = V(s * 0.068, REAR.y, REAR.z);
      f.tube(V(s * 0.045, 0.37, 0.18), ax, 0.016, F, 0.012, 8).tube(V(s * 0.055, 0.68, 0.27), ax, 0.012, F, 0.011, 8);
      f.box(s * 0.068, REAR.y, REAR.z, 0.012, 0.06, 0.06, F);
    }
    f.tube(V(-0.055, 0.68, 0.27), V(0.055, 0.68, 0.27), 0.013, F, 0.013, 8);
    f.tube(V(0, 0.75, -0.33), V(0, 0.83, -0.24), 0.012, F).tube(V(0, 0.71, 0.13), V(0, 0.79, 0.248), 0.012, F); // gussets
    for (const p of [headLow, headTop, seatTop]) f.ball(p.x, p.y, p.z, 0.0345, F, 1, 0.45, 1, 16);
    for (const s of [-1, 1]) { // white stripes on the main tubes
      f.box(s * 0.0325, 0.58, -0.18, 0.004, 0.022, 0.26, '#f4f4f4', 0.74); f.box(s * 0.0225, 0.8, -0.08, 0.004, 0.012, 0.3, '#f4f4f4', 0.35);
      f.tube(V(s * 0.05, 0.4, 0.3), V(s * 0.058, 0.63, 0.31), 0.009, F, 0.009, 8);
    }
    for (const p of [headLow, headTop]) f.add(new THREE.TorusGeometry(0.032, 0.005, 6, 20), '#141516', new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), AXIS), V(1, 1, 1)));
    this.mesh(f, mats.paint, bike);
    const g = new Kit();
    g.tube(seatTop, V(0, 0.95, 0.31), 0.015, K).tube(V(0, 0.62, 0.17), V(0, 0.56, -0.1), 0.019, '#25272a').tube(V(0, 0.61, 0.13), V(0, 0.575, -0.02), 0.027, '#d8a21c');
    for (const [a, b] of [[V(0.042, 0.423, 0.12), V(0.05, 0.43, 0.58)], [V(0.042, 0.257, 0.12), V(0.055, 0.225, 0.6)], [V(0.055, 0.2, 0.585), V(0.055, 0.28, 0.61)]]) {
      const n = Math.round(a.distanceTo(b) / 0.0135), rx = -Math.atan2(b.y - a.y, b.z - a.z);
      for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, (i + 0.5) / n); for (const e of i % 2 ? [-0.0045, 0.0045] : [-0.0022, 0.0022]) g.box(p.x + e, p.y, p.z, 0.0014, 0.0095, 0.015, i % 2 ? '#8b8e93' : '#5c5f64', rx); }
    }
    // Jockey wheels, thru-axles, pivots and bolts
    for (const y of [0.2, 0.275]) for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; g.box(0.055, y + Math.cos(a) * 0.024, 0.607 + Math.sin(a) * 0.024, 0.005, 0.009, 0.006, '#17181a', a); }
    const bolt = (x, y, z, r = 0.009, c = '#c3c6ca') => g.add(new THREE.CylinderGeometry(r, r, 0.008, 6), c, at(x, y, z, 0, 0, Math.PI / 2)).add(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.009, 6), '#1a1b1d', at(x + Math.sign(x) * 0.001, y, z, 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) { bolt(s * 0.08, REAR.y, REAR.z, 0.017, '#d8a21c'); bolt(s * 0.066, 0.68, 0.27, 0.014); bolt(s * 0.058, 0.375, 0.2, 0.014); bolt(s * 0.028, 0.61, 0.13); bolt(s * 0.024, 0.56, -0.1); bolt(s * 0.026, 0.745, 0.235, 0.007); }
    // Coil spring around the shock
    const sa = V(0, 0.612, 0.14), sb = V(0, 0.57, -0.055), helix = Array.from({ length: 73 }, (_, i) => { const t = i / 72, a = t * Math.PI * 14; return sa.clone().lerp(sb, t).add(V(Math.cos(a) * 0.032, Math.sin(a) * 0.032, Math.sin(a) * 0.007)); });
    g.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix), 130, 0.0052, 6), '#f0f0f0');
    // Bottle in its cage, seat clamp, saddle rails, hoses along the frame
    g.tube(V(0, 0.52, 0.03), V(0, 0.665, -0.15), 0.03, '#e9eef2', 0.03, 16).tube(V(0, 0.665, -0.15), V(0, 0.69, -0.181), 0.02, F, 0.012, 12);
    g.add(new THREE.TorusGeometry(0.02, 0.007, 6, 16), '#b9bcc1', at(0, 0.77, 0.243, Math.PI / 2 + 0.2));
    for (const s of [-1, 1]) g.tube(V(s * 0.022, 0.945, 0.23), V(s * 0.022, 0.945, 0.4), 0.004, '#b9bcc1', 0.004, 6);
    g.box(0, 0.944, 0.31, 0.055, 0.016, 0.045, '#1b1c1e');
    for (const s of [-1, 1]) g.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * 0.03, 0.84, -0.38), V(s * 0.036, 0.6, -0.2), V(s * 0.045, 0.4, 0.05), V(s * 0.06, 0.36, 0.3), V(s * 0.075, s > 0 ? 0.32 : 0.42, 0.56)]), 24, 0.0036, 5), '#0d0e0f');
    g.tube(V(0.075, 0.35, 0.6), V(0.065, 0.2, 0.61), 0.013, '#2b2d30').ball(0.055, 0.2, 0.61, 0.026, '#3a3c40', 0.4).ball(0.055, 0.275, 0.6, 0.022, '#3a3c40', 0.4);
    g.box(-0.056, 0.43, 0.51, 0.03, 0.05, 0.035, '#26282b', -0.6);
    this.mesh(g, mats.metal, bike);
    const saddle = new Kit();
    saddle.add(loft([[-0.14, 0.018, 0.018], [-0.08, 0.026, 0.024], [0.02, 0.045, 0.026], [0.09, 0.075, 0.03], [0.13, 0.07, 0.026], [0.145, 0.02, 0.01]], 14), '#1a1a1b', at(0, 0.965, 0.31, Math.PI / 2 - 0.05));
    this.mesh(saddle, mats.matte, bike);

    // --- fork, bar and front wheel (steers)
    this.fork = new THREE.Group(); this.fork.position.copy(HEAD); bike.add(this.fork);
    const o = (x, y, z) => V(x, y, z).sub(HEAD), k = new Kit();
    const ax = AXIS;
    for (const s of [-1, 1]) {
      const top = V(s * 0.062, 0, 0).addScaledVector(ax, -0.09), mid = V(s * 0.062, 0, 0).addScaledVector(ax, -0.32), low = V(s * 0.062, 0, 0).add(FRONT).sub(HEAD);
      k.tube(top, mid, 0.016, '#c9a24a').tube(mid, low, 0.023, '#1c1d20', 0.02).box(low.x, low.y, low.z, 0.03, 0.05, 0.04, '#1c1d20');
      k.tube(mid.clone().addScaledVector(ax, 0.012), mid.clone().addScaledVector(ax, -0.006), 0.0215, '#0c0c0d', 0.0215, 14).ball(top.x, top.y, top.z, 0.0175, s > 0 ? '#d8342a' : '#2f7fd6', 1, 0.6, 1, 10);
      k.add(new THREE.CylinderGeometry(0.014, 0.014, 0.014, 6), '#c3c6ca', at(low.x + s * 0.016, low.y, low.z, 0, 0, Math.PI / 2)).box(s * 0.083, (mid.y + low.y) / 2, (mid.z + low.z) / 2, 0.003, 0.13, 0.018, '#f2f2f2', 0.42);
    }
    const c = V(0, 0, 0).addScaledVector(ax, -0.1), bar = o(0, 1.03, -0.36);
    k.tube(V(-0.07, c.y, c.z), V(0.07, c.y, c.z), 0.026, '#1c1d20').tube(V(-0.055, low0(ax).y, low0(ax).z), V(0.055, low0(ax).y, low0(ax).z), 0.02, '#1c1d20');
    k.tube(V(0, 0, 0), o(0, 1.0, -0.335), 0.018, K).box(0, bar.y - 0.012, bar.z + 0.01, 0.05, 0.045, 0.07, K);
    this.grips = [];
    for (const s of [-1, 1]) {
      const a = V(s * 0.02, bar.y, bar.z), b = V(s * 0.12, bar.y + 0.035, bar.z + 0.005), e = V(s * 0.385, bar.y + 0.045, bar.z + 0.06);
      k.tube(a, b, 0.0155, K).tube(b, e, 0.0125, K, 0.011).tube(V(s * 0.27, b.y + 0.004, bar.z + 0.034), e, 0.017, '#111');
      k.tube(V(s * 0.24, b.y, bar.z + 0.02), V(s * 0.34, b.y - 0.02, bar.z - 0.03), 0.005, '#9a9da2', 0.004, 6).box(s * 0.235, b.y - 0.01, bar.z, 0.03, 0.026, 0.05, '#222');
      this.grips.push(V(s * 0.335, b.y + 0.012, bar.z + 0.048));
      for (let q = 0; q < 9; q++) k.add(new THREE.TorusGeometry(0.0172, 0.0022, 5, 14), q % 3 ? '#1c1c1e' : F, at(s * (0.28 + q * 0.0115), b.y + 0.005 + q * 0.0009, bar.z + 0.036 + q * 0.0026, 0, Math.PI / 2 - s * 0.2)); // grip ribs
      k.add(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 14), '#c3c6ca', at(s * 0.387, e.y, e.z, 0, 0, Math.PI / 2)).add(new THREE.TorusGeometry(0.0155, 0.0045, 6, 14), '#3a3c40', at(s * 0.235, b.y, bar.z + 0.016, 0, Math.PI / 2));
      for (const y of [-0.012, 0.012]) k.add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 6), '#d5d8dc', at(s * 0.018, bar.y + y, bar.z - 0.027, Math.PI / 2));
      const cable = new THREE.CatmullRomCurve3([V(s * 0.23, b.y, bar.z - 0.02), V(s * 0.13, b.y - 0.02, bar.z - 0.12), V(s * 0.05, -0.02, -0.1), V(s * 0.03, -0.12, 0.02)]);
      k.add(new THREE.TubeGeometry(cable, 12, 0.0035, 5), '#101010');
    }
    this.mesh(k, mats.metal, this.fork);
    const wheel = (parent, pos, rear) => {
      const w = new THREE.Group(); w.position.copy(pos); parent.add(w);
      (this.rubber ||= []).push(this.mesh(P.wheel.rubber, mats.rubber, w));
      const band = new Kit(); for (const x of [-0.058, 0.058]) band.add(new THREE.TorusGeometry(0.322, 0.011, 6, 48), '#4fe04a', at(x, 0, 0, 0, Math.PI / 2));
      const bm = this.mesh(band, mats.gloss, w); bm.visible = false; (this.bands ||= []).push(bm); this.mesh(P.wheel.metal, mats.metal, w);
      if (rear) this.mesh(P.cassette, mats.metal, w);
      return w;
    };
    this.wheels = [wheel(bike, REAR, true), wheel(this.fork, FRONT.clone().sub(HEAD))];

    // --- cranks
    this.cranks = new THREE.Group(); this.cranks.position.copy(BB); bike.add(this.cranks);
    const cr = new Kit();
    cr.add(new THREE.TorusGeometry(0.083, 0.006, 5, 30), '#4b4e53', at(0.042, 0, 0, 0, Math.PI / 2));
    for (let i = 0; i < 5; i++) { const a = i * 1.2566; cr.tube(V(0.042, 0, 0), V(0.042, Math.cos(a) * 0.082, Math.sin(a) * 0.082), 0.007, '#2a2c2f', 0.005, 5); }
    cr.tube(V(-0.07, 0, 0), V(0.07, 0, 0), 0.017, K).tube(V(0.075, 0, 0), V(0.085, CRANK, 0), 0.015, '#222427', 0.012).tube(V(-0.075, 0, 0), V(-0.085, -CRANK, 0), 0.015, '#222427', 0.012);
    this.mesh(cr, mats.metal, this.cranks);
    const pg = new Kit().box(0, 0, 0, 0.095, 0.016, 0.09, '#2c2e31').geo();
    this.pedals = [this.mesh(pg, mats.metal, bike), this.mesh(pg, mats.metal, bike)];

  }
  person(skin) {
    const { mats, man } = this;
    const D = '#26211f', J = skin.jersey, B = skin.dark, SKIN = '#b97a50';
    this.torso = new THREE.Group(); this.torso.position.copy(RIG.HIP); man.add(this.torso);
    const shorts = new Kit().add(loft([[-0.15, 0.05, 0.05], [-0.12, 0.125, 0.11], [-0.04, 0.172, 0.145], [0.05, 0.168, 0.138], [0.1, 0.155, 0.125], [0.12, 0.1, 0.09]], 40, false, 0.007), D);
    shorts.add(new THREE.TorusGeometry(0.1, 0.011, 8, 40), '#0f0f10', at(0, 0.062, 0, Math.PI / 2, 0, 0, 1.68, 1.4, 1)).box(0, 0.0, 0.147, 0.11, 0.004, 0.006, '#4a4340').box(0, -0.055, 0.14, 0.004, 0.1, 0.006, '#3b3532');
    for (const s of [-1, 1]) shorts.box(s * 0.1, -0.02, 0.118, 0.07, 0.055, 0.012, '#312a28', -0.12, s * 0.75).box(s * 0.1, 0.006, 0.122, 0.074, 0.016, 0.014, J, -0.12, s * 0.75);
    this.mesh(shorts, mats.matte, this.torso);
    this.jerseyMat = surface(new THREE.MeshStandardMaterial({ map: jerseyTex(skin), roughness: 0.8 }), packs.cloth(), { scale: 4.5, depth: 0.0018 });
    this.mesh(loft([[0.05, 0.176, 0.146], [0.1, 0.17, 0.138], [0.2, 0.17, 0.132, 0.01], [0.3, 0.188, 0.135, 0.018], [0.38, 0.2, 0.132, 0.02], [0.45, 0.185, 0.115, 0.012], [0.5, 0.12, 0.09, 0], [0.54, 0.062, 0.062, -0.01]], 64, true, 0.0055), this.jerseyMat, this.torso);
    const trim = new Kit().add(new THREE.TorusGeometry(0.062, 0.011, 8, 28), B, at(0, 0.54, -0.008, Math.PI / 2)).add(new THREE.CylinderGeometry(0.052, 0.058, 0.09, 18), SKIN, at(0, 0.56, -0.012));
    trim.add(new THREE.TorusGeometry(0.1, 0.006, 6, 48), B, at(0, 0.055, 0, Math.PI / 2, 0, 0, 1.77, 1.47, 1));
    this.mesh(trim, mats.matte, this.torso);
    this.head = new THREE.Group(); this.head.position.set(0, 0.6, -0.02); this.torso.add(this.head);
    const h = new Kit();
    // Full-face helmet: shell, chin bar, visor, goggles
    const shell = (p) => { const x = Math.abs(p.x), s = p.y + p.z * 0.25; return x < 0.018 && p.y > 0 ? '#f3f3f3' : x > 0.045 && x < 0.078 && s > 0.02 ? J : p.z > 0.06 && s < -0.03 ? J : '#19191b'; };
    h.add(new THREE.SphereGeometry(0.14, 48, 36), shell, at(0, 0.06, 0.0, 0, 0, 0, 0.9, 0.98, 1.12));
    h.add(loft([[-0.11, 0.05, 0.03], [-0.1, 0.1, 0.075], [-0.03, 0.105, 0.09], [0.01, 0.1, 0.085]], 20), (p) => (p.y < -0.07 ? J : '#1d1d1f'), at(0, 0.02, -0.085));
    h.box(0, 0.075, -0.13, 0.19, 0.075, 0.06, '#101215').box(0, 0.08, -0.155, 0.165, 0.055, 0.025, '#e08a1c');
    h.box(0, 0.165, -0.19, 0.18, 0.012, 0.17, '#17171a', 0.22).box(0, 0.173, -0.19, 0.05, 0.012, 0.165, J, 0.22);
    for (const s of [-1, 1]) h.box(s * 0.092, 0.15, -0.15, 0.012, 0.035, 0.13, '#17171a', 0.22);
    h.add(new THREE.TorusGeometry(0.123, 0.012, 6, 32), '#eee', at(0, 0.07, 0.0, Math.PI / 2 + 0.05, 0, 0, 1, 1.22, 1.6));
    for (const x of [-0.05, 0, 0.05]) for (const [y, z, rx] of [[0.187, 0.035, 0.22], [0.15, 0.1, 0.8]]) h.add(new THREE.CapsuleGeometry(0.011, 0.035, 4, 8), '#050506', at(x * (y > 0.17 ? 1 : 1.2), y - Math.abs(x) * 0.42, z, Math.PI / 2 + rx, 0, 0, 1, 1, 0.55)); // vents
    for (const s of [-1, 1]) {
      h.box(s * 0.045, -0.055, -0.168, 0.05, 0.02, 0.012, '#050506', 0, s * -0.4).box(s * 0.045, -0.025, -0.172, 0.05, 0.014, 0.012, '#050506', 0, s * -0.4);
      h.add(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 12), '#c3c6ca', at(s * 0.117, 0.12, -0.075, 0, 0, Math.PI / 2)).box(s * 0.045, 0.186, -0.2, 0.03, 0.006, 0.1, '#050506', 0.22);
    }
    h.box(0, 0.074, 0.166, 0.05, 0.03, 0.01, '#17171a').add(new THREE.TorusGeometry(0.105, 0.009, 6, 32), '#0b0b0c', at(0, -0.062, 0.0, Math.PI / 2, 0, 0, 1, 1.2, 1));
    this.mesh(h, mats.gloss, this.head);

    const L = (len, prof, col, folds, extra) => { const geo = limb(len, prof, col, folds, extra); return [0, 1].map(() => this.mesh(geo, mats.matte, man)); };
    const band = (k, y, r, c, t = 0.006) => k.add(new THREE.TorusGeometry(r, t, 6, 26), c, at(0, y, 0, Math.PI / 2));
    this.thighs = L(THIGH, [[-0.1, 0.03], [-0.05, 0.085], [0.1, 0.104], [0.45, 0.095], [0.86, 0.084], [0.9, 0.07]], D, 0.075, (k, l) => { band(k, l * 0.865, 0.085, '#0f0f10', 0.005); band(k, l * 0.83, 0.087, J, 0.003); });
    this.calves = L(CALF, [[-0.13, 0.02], [-0.1, 0.055], [-0.02, 0.071], [0.1, 0.068], [0.17, 0.058], [0.2, 0.05], [0.32, 0.06], [0.45, 0.056], [0.6, 0.043], [0.62, 0.046], [0.9, 0.037], [1, 0.035]],
      (p) => (p.y < 0.095 ? '#19191b' : p.y < 0.285 ? SKIN : p.y > 0.31 && p.y < 0.33 ? J : '#1c1c1e'), 0, (k, l) => {
        band(k, 0.012, 0.071, '#3a3a3d', 0.005); band(k, 0.085, 0.0585, '#3a3a3d', 0.005); band(k, 0.287, 0.0455, '#2c2c2f', 0.005);
        for (let i = 0; i < 6; i++) band(k, 0.345 + i * 0.012, 0.0395 - i * 0.0004, '#29292c', 0.0018);
      });
    { // bare skin gets almost no weave
      const g = this.calves[0].geometry, p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.095 && p.getY(i) < 0.285) g.attributes.mask.setX(i, 1);
    }
    this.uppers = L(UPPER, [[-0.22, 0.02], [-0.17, 0.055], [0, 0.077], [0.3, 0.069], [0.8, 0.058], [1.05, 0.05]], (p) => (p.y > 0.11 && p.y < 0.17 ? B : J), 0.075);
    this.fores = L(FORE, [[-0.16, 0.02], [-0.12, 0.048], [0, 0.063], [0.3, 0.058], [0.45, 0.05], [0.8, 0.037], [1, 0.034]], (p) => (p.y < 0.1 ? '#18181a' : p.y < 0.2 ? J : '#1a1a1c'), 0.045, (k) => { band(k, 0.012, 0.064, '#3a3a3d', 0.005); band(k, 0.098, 0.054, '#0d0d0e', 0.005); band(k, 0.24, 0.0365, '#3a3a3d', 0.006); });
    const hand = new Kit().ball(0, 0, 0.008, 0.045, '#1b1b1d', 1, 0.72, 1.05);
    for (let i = 0; i < 4; i++) hand.add(new THREE.CapsuleGeometry(0.011, 0.045, 3, 6), i % 2 ? '#262628' : '#1b1b1d', at(-0.03 + i * 0.02, 0.0, -0.032, 0.5));
    for (let i = 0; i < 4; i++) hand.ball(-0.03 + i * 0.02, 0.026, -0.012, 0.0115, J, 0.9, 0.6, 1.2, 8).add(new THREE.CapsuleGeometry(0.0098, 0.026, 3, 7), '#1b1b1d', at(-0.03 + i * 0.02, -0.02, -0.047, 1.5));
    hand.add(new THREE.CapsuleGeometry(0.0125, 0.035, 3, 8), '#262628', at(0, -0.022, 0.0, 0, 0, 1.3)).box(0, 0.031, 0.02, 0.05, 0.004, 0.03, '#f0f0f0');
    const hg = both(hand);
    this.hands = [0, 1].map(() => this.mesh(hg, mats.matte, man));
    const shoe = new Kit()
      .add(loft([[-0.13, 0.03, 0.02, 0.01], [-0.11, 0.044, 0.036, 0], [0, 0.05, 0.05, -0.012], [0.08, 0.043, 0.062, -0.022], [0.13, 0.036, 0.055, -0.018], [0.145, 0.015, 0.02, 0]], 14), (p) => (p.z > 0.02 ? '#cdbb9a' : '#3a3634'), at(0, 0.05, 0.02, Math.PI / 2))
      .box(0, 0.017, 0.02, 0.09, 0.024, 0.26, '#a97a48');
    for (let i = 0; i < 9; i++) for (const x of [-0.027, 0.027]) shoe.box(x, 0.003, -0.09 + i * 0.027, 0.032, 0.01, 0.015, '#6f4c2a');
    for (let i = 0; i < 5; i++) shoe.box(0, 0.104 - Math.abs(i - 2) * 0.001 - i * 0.004, 0.03 - i * 0.02, 0.055, 0.006, 0.007, '#f2f2f2', 0.2, i % 2 ? 0.25 : -0.25);
    shoe.box(0, 0.075, 0.146, 0.022, 0.05, 0.008, J).box(0, 0.032, 0.02, 0.094, 0.006, 0.264, '#efe6d6');
    const sg = both(shoe);
    this.shoes = [0, 1].map(() => this.mesh(sg, mats.rubber, man));
  }

  // state: {v, steer, lean, pitch, yaw, pedal(0..1), air(bool), flip(0..1|-1), brake}
  pose(s, dt) {
    const { root } = this;
    root.position.set(s.x, s.y, s.z);
    root.rotation.set(s.pitch, s.yaw, s.lean * GAME.lean);
    const fl = s.flip > 0 ? s.flip * s.flip * (3 - 2 * s.flip) * Math.PI * 2 : 0;
    this.flipper.position.set(0, 0.8, 0); this.flipper.rotation.x = fl;
    this.bike.position.set(0, -0.8, 0); this.man.position.set(0, -0.8, 0);

    this.spin -= (s.v / RIG.R) * dt;
    for (const w of this.wheels) w.rotation.x = this.spin;
    this.fork.quaternion.setFromAxisAngle(RIG.AXIS, s.steer * 0.3);

    const wantCrouch = s.air ? 0.75 : clamp(Math.abs(s.lean) * 1.1 + (s.brake ? 0.35 : 0), 0, 0.6);
    this.crouch += (wantCrouch - this.crouch) * damp(9, dt);
    if (GAME.engine) this.crank = 0;
    else if (!s.air && s.pedal > 0.05) this.crank -= dt * lerp(5, 9.5, clamp(s.v / 20, 0, 1)) * s.pedal;
    else { // coast with level pedals
      const level = Math.round((this.crank - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2;
      this.crank += (level - this.crank) * damp(8, dt);
    }
    if (this.cranks) this.cranks.rotation.x = this.crank;
    this.limbs(s);
  }

  limbs(s) {
    const c = this.crouch, bob = Math.sin(this.crank * 2) * 0.012;
    this.torso.position.set(-s.lean * 0.12 + Math.sin(this.crank) * 0.018, RIG.HIP.y + (GAME.engine && s.air ? 0.07 : -c * 0.07) + bob, RIG.HIP.z + c * 0.07);
    this.torso.rotation.set(RIG.tilt - c * 0.13, 0, -s.lean * 0.25 + Math.sin(this.crank) * 0.03);
    this.head.rotation.set(-RIG.tilt - 0.16 + c * 0.13 - s.pitch * 0.4, s.steer * 0.35, 0);
    this.torso.updateMatrix(); this.fork.updateMatrix();
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, a = this.crank + (i ? 0 : Math.PI);
      const ped = RIG.pegs ? V(side * RIG.pegs.x, RIG.pegs.y, RIG.pegs.z) : V(side * 0.135, BB.y + Math.cos(a) * CRANK, BB.z + Math.sin(a) * CRANK);
      this.pedals?.[i].position.copy(ped);
      const tilt = RIG.pegs ? 0 : Math.sin(a) * 0.12 - 0.08;
      this.shoes[i].position.set(ped.x, ped.y + 0.008, ped.z + 0.01); this.shoes[i].rotation.x = tilt;
      const ankle = V(ped.x, ped.y + 0.1, ped.z + 0.1), hip = V(side * 0.085, -0.05, 0.01).applyMatrix4(this.torso.matrix), knee = V(0, 0, 0);
      solveIK(hip, ankle, THIGH, CALF, V(side * RIG.knee, 0.1, -1), knee);
      aim(this.thighs[i], hip, knee); aim(this.calves[i], knee, ankle);
      const sh = V(side * 0.185, 0.425, 0).applyMatrix4(this.torso.matrix), grip = this.grips[i].clone().applyMatrix4(this.fork.matrix);
      const wrist = grip.clone().add(V(0, 0.018, 0.045)), elbow = V(0, 0, 0);
      solveIK(sh, wrist, UPPER, FORE, V(side * 1, 0.25, 0.35), elbow);
      aim(this.uppers[i], sh, elbow); aim(this.fores[i], elbow, wrist);
      this.hands[i].position.copy(grip);
    }
  }

  // Tumble: bike slides out, rider rolls clear
  crashPose(t, dt) {
    const k = Math.min(1, t * 2.2);
    this.bike.rotation.z = k * 1.35; this.bike.position.y = -0.8 + 0.12 * k;
    this.man.rotation.set(-Math.min(1, t * 1.1) * 5.2, 0, -k * 0.5);
    const up = Math.max(0, 1.5 * t - 2.4 * t * t);
    this.man.position.set(0.5 * k, -0.8 + 0.1 * k + up, -1.6 * Math.min(1, t));
    // spin the body about its middle rather than its feet
    const off = V(0, 0.9, 0).applyEuler(this.man.rotation);
    this.man.position.y += 0.9 * (1 - 0.45 * k) - off.y; this.man.position.z -= off.z; this.man.position.x -= off.x;
    this.spin -= dt * 8 * (1 - k);
  }
  // Rivals further away do without bolts, chain links and tyre knobs
  detail(on) {
    if (this.fine === on) return;
    this.fine = on; for (const [m, hi, low] of this.lods || []) m.geometry = on ? hi : low;
  }
  castShadows(on) {
    if (this.shade === on) return;
    this.shade = on; this.root.traverse((m) => { if (m.isMesh) m.castShadow = on; });
  }
  // Fat, colour-banded tyres while the grip power-up is active
  setTyre(on) {
    if (this.fat === on) return;
    this.fat = on;
    for (const m of this.rubber) m.scale.x = on ? 1.55 : 1;
    for (const m of this.bands) m.visible = on;
  }
  resetCrash() { this.bike.rotation.set(0, 0, 0); this.man.rotation.set(0, 0, 0); }

  dispose() {
    this.detail(true); for (const s of this.joined || []) { s.skeleton.dispose(); s.userData.geos?.forEach((g) => g.dispose()); }
    if (shared) for (const g of [shared.wheel.rubber, shared.wheel.metal, shared.cassette]) keep.add(g);
    for (const [, hi, low] of this.lods || []) if (!keep.has(hi)) low.dispose();
    this.root.traverse((m) => { if (m.isMesh && !keep.has(m.geometry)) m.geometry.dispose(); });
    Object.values(this.mats).forEach((m) => m.dispose());
    this.jerseyMat.map.dispose(); this.jerseyMat.dispose();
    this.root.removeFromParent();
  }
}
const low0 = (ax) => V(0, 0, 0).addScaledVector(ax, -0.36 + 0.24);
