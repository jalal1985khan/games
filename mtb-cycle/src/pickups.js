// Floating power-up models
import * as THREE from 'three';
import { Kit, V, at, slim, slimOn } from './geo.js';
import { GAME } from './game.js';
import { simple } from './pbr.js';

export const POWER = {
  nitro: { color: '#19c8ff', label: 'NITRO!' },
  gear: { color: '#ff8a1a', label: 'GEAR UP' },
  tyre: { color: '#4fe04a', label: 'GRIP TYRES' },
  energy: { color: '#ff3d6e', label: `${GAME.energy.toUpperCase()} +45` },
};

function icon(type) {
  const k = new Kit(), c = POWER[type].color, w = '#ffffff';
  k.add(new THREE.TorusGeometry(0.62, 0.05, 10, 44), c).add(new THREE.TorusGeometry(0.62, 0.02, 8, 44), w, at(0, 0, 0.045)).add(new THREE.TorusGeometry(0.62, 0.02, 8, 44), w, at(0, 0, -0.045));
  if (type === 'nitro') { // bolt
    const s = new THREE.Shape([[0.1, 0.42], [-0.24, -0.05], [-0.03, -0.05], [-0.1, -0.42], [0.24, 0.08], [0.03, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)));
    k.add(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 }), '#ffe23a', at(0, 0, -0.06));
  } else if (type === 'gear') {
    k.add(new THREE.TorusGeometry(0.24, 0.075, 10, 32), c, at(0, 0, 0, 0, 0, 0, 1, 1, 0.9)).add(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 16), w, at(0, 0, 0, Math.PI / 2));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; k.box(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0, 0.11, 0.09, 0.11, c, 0, 0, a); }
    for (let i = 0; i < 5; i++) { const a = i * 1.2566; k.tube(V(0, 0, 0), V(Math.cos(a) * 0.23, Math.sin(a) * 0.23, 0), 0.028, w, 0.028, 6); }
  } else if (type === 'tyre') {
    k.add(new THREE.TorusGeometry(0.3, 0.095, 12, 40), '#26282b').add(new THREE.TorusGeometry(0.3, 0.02, 6, 40), c, at(0, 0, 0.09)).add(new THREE.TorusGeometry(0.3, 0.02, 6, 40), c, at(0, 0, -0.09));
    for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; for (const z of [-0.05, 0.05]) k.box(Math.cos(a + z) * 0.395, Math.sin(a + z) * 0.395, z, 0.035, 0.06, 0.07, '#3a3d41', 0, 0, a + z); }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; k.tube(V(0, 0, 0), V(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0), 0.008, w, 0.008, 5); }
  } else { // battery
    k.add(new THREE.CapsuleGeometry(0.19, 0.36, 6, 20), c).add(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 14), w, at(0, 0.41, 0));
    for (const z of [-0.18, 0.18]) k.box(0, 0, z, 0.22, 0.065, 0.05, w).box(0, 0, z, 0.065, 0.22, 0.05, w);
  }
  return k.geo();
}
let halo;
function haloTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(0.45, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function buildPickups(track) {
  const group = new THREE.Group(), geo = {}, mat = simple(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.2, roughness: 0.3, emissive: '#ffffff', emissiveIntensity: 0.22 }));
  halo ||= haloTex();
  const items = track.pickups.map((p) => {
    const g = new THREE.Group(), m = new THREE.Mesh((geo[p.type] ||= slimOn ? slim(icon(p.type), 0.06) : icon(p.type)), mat); m.castShadow = true;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: POWER[p.type].color, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.75, fog: false })); s.scale.setScalar(2.7);
    g.add(m, s); g.position.set(p.x, p.y, p.z); group.add(g);
    return { g, m, p, taken: false };
  });
  return { group, items };
}
