// Shapes of the ATC three-wheeler and the dirt bike. The rider and all movement come from bike.js.
import * as THREE from 'three';
import { Kit, V, at } from './geo.js';

const K = '#17181a', STEEL = '#8b8f95', AX = Math.PI / 2;
const rig = (o) => ({ ...o, AXIS: o.HEAD.clone().sub(o.FRONT).normalize() });
export const RIGS = {
  atc: rig({ R: 0.31, REAR: V(0, 0.31, 0.5), FRONT: V(0, 0.31, -0.74), HEAD: V(0, 0.8, -0.5), HIP: V(0, 0.93, 0.32), tilt: -0.58, pegs: V(0.27, 0.36, 0.0), knee: 0.75, track: 0.47 }),
  moto: rig({ R: 0.36, REAR: V(0, 0.36, 0.74), FRONT: V(0, 0.36, -0.78), HEAD: V(0, 0.98, -0.45), HIP: V(0, 1.13, 0.34), tilt: -0.8, pegs: V(0.2, 0.4, 0.14), knee: 0.35 }),
};

function wheelKits(id) {
  const rubber = new Kit(), metal = new Kit(), turn = at(0, 0, 0, 0, AX);
  if (id === 'atc') { // balloon tyre with paddle blocks
    rubber.add(new THREE.TorusGeometry(0.19, 0.1, 12, 34), '#1f1d1c', at(0, 0, 0, 0, AX, 0, 1, 1, 1.35));
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283, s = i % 2 ? 1 : -1; rubber.box(s * 0.052, Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0.115, 0.034, 0.036, '#2d2926', a, s * 0.45); rubber.box(s * 0.118, Math.cos(a) * 0.255, Math.sin(a) * 0.255, 0.034, 0.05, 0.04, '#2d2926', a); }
    metal.add(new THREE.CylinderGeometry(0.115, 0.115, 0.17, 20), '#d9dce0', at(0, 0, 0, 0, 0, AX)).add(new THREE.CylinderGeometry(0.085, 0.085, 0.18, 18), '#3a3d42', at(0, 0, 0, 0, 0, AX)).add(new THREE.CylinderGeometry(0.034, 0.034, 0.21, 12), STEEL, at(0, 0, 0, 0, 0, AX));
    for (let i = 0; i < 4; i++) { const a = i * AX + 0.4; for (const x of [-0.094, 0.094]) metal.add(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 6), '#e6e8ea', at(x, Math.cos(a) * 0.058, Math.sin(a) * 0.058, 0, 0, AX)); }
    return { rubber, metal, band: [0.235, 0.115] };
  }
  rubber.add(new THREE.TorusGeometry(0.297, 0.052, 12, 48), '#1f1d1c', turn);
  for (let i = 0; i < 32; i++) { const a = (i / 32) * 6.283; if (i % 2) rubber.box(0, Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.06, 0.024, 0.026, '#2d2926', a); else for (const s of [-1, 1]) rubber.box(s * 0.04, Math.cos(a) * 0.336, Math.sin(a) * 0.336, 0.03, 0.026, 0.032, '#2d2926', a, 0, s * -0.6); }
  metal.add(new THREE.TorusGeometry(0.25, 0.017, 8, 40), '#24262a', at(0, 0, 0, 0, AX, 0, 1, 1, 1.6)).add(new THREE.CylinderGeometry(0.036, 0.036, 0.13, 14), '#c9a24a', at(0, 0, 0, 0, 0, AX));
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, s = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? 0.4 : -0.4); metal.tube(V(s * 0.045, Math.cos(b) * 0.034, Math.sin(b) * 0.034), V(0, Math.cos(a) * 0.245, Math.sin(a) * 0.245), 0.0026, '#c3c7cc', 0.0026, 4); }
  metal.add(new THREE.TorusGeometry(0.095, 0.014, 4, 26), '#a5a9ae', at(-0.075, 0, 0, 0, AX, 0, 1, 1, 0.25));
  return { rubber, metal, band: [0.3, 0.07] };
}
const made = {};

// m: the model being built; loft and both are its helpers from bike.js
export function buildMachine(m, id, skin, { loft, both, keep }) {
  const P = RIGS[id], F = skin.frame, { mats, bike } = m, W = '#f4f4f2';
  const w = (made[id] ||= (() => { const k = wheelKits(id), r = { rubber: both(k.rubber), metal: both(k.metal), band: k.band }; for (const g of [r.rubber, r.metal]) { keep.add(g); if (g.userData.low) keep.add(g.userData.low); } return r; })());
  const wheel = (parent, pos) => {
    const g = new THREE.Group(); g.position.copy(pos); parent.add(g);
    (m.rubber ||= []).push(m.mesh(w.rubber, mats.rubber, g)); m.mesh(w.metal, mats.metal, g);
    const b = new Kit(); for (const s of [-1, 1]) b.add(new THREE.TorusGeometry(w.band[0], 0.012, 6, 40), '#4fe04a', at(s * w.band[1], 0, 0, 0, AX));
    const bm = m.mesh(b, mats.gloss, g); bm.visible = false; (m.bands ||= []).push(bm);
    return g;
  };
  m.fork = new THREE.Group(); m.fork.position.copy(P.HEAD); bike.add(m.fork);
  const body = new Kit(), hard = new Kit(), seat = new Kit(), o = (x, y, z) => V(x, y, z).sub(P.HEAD), front = new Kit(), shell = new Kit();
  // Bodywork along the bike: rings run from front to back, positive z in a ring is down
  const skinned = (kit, rings, col, y, z, rx = 0) => kit.add(loft(rings, 16), col, at(0, y, z, AX + rx));
  const engine = (y, z, s) => {
    hard.box(0, y, z, 0.2 * s, 0.2 * s, 0.26 * s, '#4a4d52').add(new THREE.CylinderGeometry(0.085 * s, 0.085 * s, 0.25 * s, 18), '#6b6f75', at(0, y - 0.02, z + 0.04, 0, 0, AX)).add(new THREE.CylinderGeometry(0.06 * s, 0.06 * s, 0.27 * s, 16), '#c9a24a', at(0, y - 0.02, z + 0.04, 0, 0, AX));
    for (let i = 0; i < 6; i++) hard.box(0, y + (0.12 + i * 0.028) * s, z - 0.06, 0.17 * s, 0.012, 0.17 * s, i % 2 ? '#8b8f95' : '#6b6f75', -0.18);
    hard.box(0, y + 0.3 * s, z - 0.09, 0.14 * s, 0.05, 0.13 * s, '#2a2c30', -0.18);
  };
  const bars = (y, z, wide) => {
    m.grips = [];
    front.tube(V(0, 0, 0), o(0, y - 0.02, z), 0.022, K);
    for (const s of [-1, 1]) {
      const a = o(s * 0.03, y - 0.02, z), b = o(s * 0.15, y + 0.03, z + 0.01), e = o(s * wide, y + 0.045, z + 0.08);
      front.tube(a, b, 0.016, '#b9bcc1').tube(b, e, 0.014, '#b9bcc1').tube(b.clone().lerp(e, 0.62), e, 0.02, F);
      front.tube(b.clone().lerp(e, 0.5), b.clone().lerp(e, 0.95).add(V(0, -0.02, -0.07)), 0.006, '#c3c6ca', 0.005, 6);
      front.box(e.x - s * 0.06, e.y + 0.02, e.z - 0.09, 0.15, 0.09, 0.02, F, 0.2, s * -0.2); // hand guards
      m.grips.push(b.clone().lerp(e, 0.8).add(V(0, 0.012, 0)));
    }
    front.tube(o(-0.14, y + 0.03, z), o(0.14, y + 0.03, z), 0.022, W);
  };

  if (id === 'atc') {
    for (const s of [-1, 1]) {
      hard.tube(V(s * 0.1, 0.74, -0.42), V(s * 0.13, 0.27, -0.3), 0.02, K).tube(V(s * 0.13, 0.27, -0.3), V(s * 0.13, 0.27, 0.34), 0.02, K).tube(V(s * 0.1, 0.74, -0.4), V(s * 0.12, 0.66, 0.42), 0.018, K).tube(V(s * 0.12, 0.66, 0.42), V(s * 0.13, 0.31, 0.46), 0.018, K);
      hard.box(s * 0.27, 0.335, 0.0, 0.2, 0.025, 0.15, '#3a3d42').tube(V(s * 0.12, 0.31, 0.02), V(s * 0.34, 0.325, 0.02), 0.016, K);
      // Wide rear mudguards, bent down at the ends
      shell.box(s * 0.44, 0.71, 0.5, 0.36, 0.022, 0.44, F, 0, 0, s * -0.06).box(s * 0.44, 0.665, 0.255, 0.36, 0.022, 0.13, F, -0.8).box(s * 0.44, 0.665, 0.745, 0.36, 0.022, 0.13, F, 0.8).box(s * 0.44, 0.725, 0.5, 0.05, 0.006, 0.4, W, 0, 0, s * -0.06);
      hard.tube(V(s * 0.13, 0.8, 0.5), V(s * 0.13, 0.8, 0.86), 0.011, K).tube(V(s * 0.13, 0.8, 0.86), V(s * 0.13, 0.68, 0.7), 0.011, K);
      body.box(s * 0.105, 0.83, 0.72, 0.06, 0.05, 0.02, '#e02418');
    }
    hard.tube(V(-0.13, 0.8, 0.86), V(0.13, 0.8, 0.86), 0.011, K).tube(V(-0.42, 0.31, 0.5), V(0.42, 0.31, 0.5), 0.028, STEEL).box(0, 0.4, 0.36, 0.05, 0.05, 0.36, K, 0.2);
    engine(0.43, -0.06, 1.05);
    hard.tube(V(0.1, 0.6, -0.2), V(0.19, 0.5, -0.05), 0.022, '#9b8f80').tube(V(0.19, 0.5, -0.05), V(0.2, 0.55, 0.25), 0.024, '#9b8f80').tube(V(0.2, 0.55, 0.22), V(0.23, 0.6, 0.6), 0.05, '#c3c6ca', 0.05, 14);
    skinned(shell, [[-0.26, 0.05, 0.04], [-0.2, 0.12, 0.09], [-0.05, 0.155, 0.12], [0.1, 0.13, 0.1, 0.01], [0.16, 0.07, 0.06, 0.02]], F, 0.83, -0.2, 0.08);
    body.add(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 14), K, at(0, 0.965, -0.22));
    skinned(seat, [[-0.2, 0.07, 0.03], [-0.15, 0.12, 0.055], [0.1, 0.15, 0.065], [0.36, 0.155, 0.06], [0.43, 0.09, 0.03]], '#1c1c1e', 0.81, 0.22, -0.02);
    seat.box(0, 0.79, 0.62, 0.2, 0.03, 0.03, F);
    m.mesh(seat, mats.matte, bike);
    for (const s of [-1, 1]) { front.tube(o(s * 0.13, 0.86, -0.46), o(s * 0.15, 0.31, -0.74), 0.026, '#c3c6ca').tube(o(s * 0.14, 0.62, -0.58), o(s * 0.15, 0.31, -0.74), 0.034, K); }
    front.box(0, 0.86 - P.HEAD.y, 0.03, 0.32, 0.035, 0.09, K).box(0, 0.67 - P.HEAD.y, -0.055, 0.32, 0.035, 0.09, K).tube(o(-0.16, 0.31, -0.74), o(0.16, 0.31, -0.74), 0.018, STEEL);
    const fs = new Kit(); // front mudguard, number board and lamp
    for (const [z, y, rx] of [[-0.95, 0.66, -0.55], [-0.78, 0.725, 0], [-0.6, 0.66, 0.6]]) fs.box(0, y - P.HEAD.y, z - P.HEAD.z, 0.3, 0.022, 0.21, F, rx);
    fs.box(0, 0.93 - P.HEAD.y, -0.66 - P.HEAD.z, 0.26, 0.24, 0.025, W, -0.25).box(0, 0.93 - P.HEAD.y, -0.675 - P.HEAD.z, 0.04, 0.15, 0.02, K, -0.25).add(new THREE.CylinderGeometry(0.06, 0.05, 0.05, 18), '#fff3c4', at(0, 0.76 - P.HEAD.y, -0.7 - P.HEAD.z, AX));
    m.mesh(fs, mats.paint, m.fork); bars(1.06, -0.36, 0.42);
    m.wheels = [-1, 1].map((s) => wheel(bike, V(s * P.track, P.REAR.y, P.REAR.z))).concat(wheel(m.fork, o(0, P.FRONT.y, P.FRONT.z)));
  } else {
    for (const s of [-1, 1]) {
      hard.tube(V(s * 0.03, 0.95, -0.42), V(s * 0.1, 0.66, 0.16), 0.024, '#c3c6ca').tube(V(s * 0.1, 0.66, 0.16), V(s * 0.1, 0.38, 0.2), 0.026, '#c3c6ca').tube(V(s * 0.03, 0.88, -0.44), V(s * 0.08, 0.32, -0.2), 0.02, '#c3c6ca').tube(V(s * 0.08, 0.32, -0.2), V(s * 0.09, 0.34, 0.16), 0.018, '#c3c6ca');
      hard.tube(V(s * 0.09, 0.42, 0.2), V(s * 0.095, 0.36, 0.74), 0.026, '#b4b8bd', 0.02).box(s * 0.095, 0.36, 0.74, 0.03, 0.06, 0.07, K).tube(V(s * 0.09, 0.66, 0.16), V(s * 0.06, 0.84, 0.62), 0.014, '#c3c6ca').tube(V(s * 0.1, 0.36, 0.14), V(s * 0.25, 0.375, 0.14), 0.017, STEEL);
      // Radiator shrouds and side number boards
      shell.box(s * 0.135, 0.8, -0.2, 0.02, 0.2, 0.36, F, 0.35, s * 0.18).box(s * 0.148, 0.79, -0.18, 0.012, 0.05, 0.24, W, 0.35, s * 0.18).box(s * 0.12, 0.77, 0.46, 0.018, 0.19, 0.34, W, -0.12, s * -0.1).box(s * 0.131, 0.78, 0.44, 0.01, 0.11, 0.03, K, -0.12, s * -0.1);
    }
    engine(0.45, -0.02, 1);
    hard.tube(V(0.02, 0.63, -0.16), V(0.13, 0.5, -0.24), 0.02, '#b08d57').tube(V(0.13, 0.5, -0.24), V(0.15, 0.56, 0.2), 0.022, '#b08d57').tube(V(0.15, 0.6, 0.2), V(0.16, 0.8, 0.74), 0.05, '#d3d6da', 0.046, 14).tube(V(0.16, 0.8, 0.74), V(0.163, 0.815, 0.78), 0.03, K);
    hard.tube(V(0, 0.42, 0.24), V(0, 0.7, 0.18), 0.035, '#e8b21c').tube(V(-0.1, 0.42, 0.2), V(-0.105, 0.42, 0.72), 0.007, '#77716a').tube(V(-0.1, 0.36, 0.2), V(-0.105, 0.31, 0.72), 0.007, '#77716a').add(new THREE.CylinderGeometry(0.075, 0.075, 0.008, 22), STEEL, at(-0.1, 0.36, 0.74, 0, 0, AX));
    skinned(shell, [[-0.22, 0.04, 0.04], [-0.15, 0.1, 0.08], [0, 0.125, 0.1], [0.14, 0.085, 0.07, 0.02], [0.2, 0.05, 0.04, 0.03]], F, 0.93, -0.16, 0.06);
    body.add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 14), K, at(0, 1.035, -0.2));
    skinned(seat, [[-0.24, 0.04, 0.02, 0.01], [-0.18, 0.075, 0.045], [0.1, 0.095, 0.05], [0.42, 0.09, 0.045, -0.01], [0.5, 0.045, 0.02, -0.02]], '#1c1c1e', 0.955, 0.22);
    m.mesh(seat, mats.matte, bike);
    shell.box(0, 0.965, 0.84, 0.19, 0.022, 0.36, F, -0.2).box(0, 1.01, 1.08, 0.15, 0.02, 0.16, F, -0.28).box(0, 0.93, 0.62, 0.17, 0.05, 0.14, F);
    for (const s of [-1, 1]) front.tube(o(s * 0.1, 1.04, -0.42), o(s * 0.1, 0.66, -0.61), 0.031, '#c9a24a').tube(o(s * 0.1, 0.7, -0.6), o(s * 0.1, 0.36, -0.78), 0.022, '#d5d8dc').box(s * 0.105, 0.44 - P.HEAD.y, -0.76 - P.HEAD.z, 0.03, 0.24, 0.05, W, -0.45);
    front.box(0, 1.03 - P.HEAD.y, 0.02, 0.25, 0.035, 0.09, K).box(0, 0.86 - P.HEAD.y, -0.06, 0.25, 0.035, 0.09, K).tube(o(-0.11, 0.36, -0.78), o(0.11, 0.36, -0.78), 0.016, STEEL);
    const fs = new Kit();
    fs.box(0, 0.8 - P.HEAD.y, -0.86 - P.HEAD.z, 0.16, 0.022, 0.42, F, 0.12).box(0, 0.765 - P.HEAD.y, -1.12 - P.HEAD.z, 0.11, 0.02, 0.14, F, -0.1).box(0, 0.82 - P.HEAD.y, -0.58 - P.HEAD.z, 0.14, 0.022, 0.2, F, -0.1);
    fs.box(0, 1.02 - P.HEAD.y, -0.55 - P.HEAD.z, 0.2, 0.24, 0.022, W, -0.35).box(0, 1.02 - P.HEAD.y, -0.565 - P.HEAD.z, 0.035, 0.14, 0.018, K, -0.35);
    m.mesh(fs, mats.paint, m.fork); bars(1.17, -0.37, 0.41);
    m.wheels = [wheel(bike, P.REAR), wheel(m.fork, o(0, P.FRONT.y, P.FRONT.z))];
  }
  m.mesh(shell, mats.paint, bike); m.mesh(body, mats.gloss, bike); m.mesh(hard, mats.metal, bike); m.mesh(front, mats.metal, m.fork);
}
