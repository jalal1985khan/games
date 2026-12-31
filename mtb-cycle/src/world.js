import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Pool, stretch } from './pool.js';
import { Kit, V, at, canvasTex, slim, slimOn } from './geo.js';
import { buildTown, crate } from './town.js';
import { buildPickups } from './pickups.js';
import { groundMaterial, packs, simple, surface as pbrSurface } from './pbr.js';
import { flatLit, flatOn, flatSky, setLight, setTime, shadeAt } from './flat.js';
import { clamp, lerp, makeNoise, rng, smooth } from './noise.js';
import { RAMP_W, TAIL } from './track.js';
import { arrowSign, featherFlag, fern, flowers, log, pineDetailed, rockDetailed, stump } from './flora.js';

const C = (h) => new THREE.Color(h);
const surface = (mat, tex, o) => (flatOn ? flatLit(mat, o) : pbrSurface(mat, tex, o));
const OFFS = [0, 0.3, 0.6, 0.75, 0.9, 1.05, 1.25, 1.6, 2, 2.4, 2.8, 3.1, 3.4, 3.7, 4, 4.5, 5.2, 6.2, 7.6, 9.4, 11.6, 14.4, 18, 22, 27, 33, 40, 49, 60, 73, 89, 108, 131, 158, 190, 228, 270];
const TV_OFFS = [0, 0.6, 0.9, 1.25, 2, 2.4, 2.8, 3.1, 3.4, 3.7, 4.5, 6.2, 9.4, 14.4, 22, 33, 49, 73, 108, 158, 270];
const COLS = [...OFFS.slice(1).reverse().map((v) => -v), ...OFFS];

function pine(pal, layers, seg, seed, thin = false) { // thin: no hidden undersides, for trees far away
  const k = new Kit(), r = rng(seed), lo = C(pal.tree), hi = C(pal.tree2), c = C('#fff');
  k.add(slimOn ? new THREE.CylinderGeometry(0.06, 0.2, 6.4, thin ? 3 : 5, 1, true) : new THREE.CylinderGeometry(0.06, 0.2, 6.4, 6), '#54402f', at(0, 3.1, 0)).mark();
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1), y = lerp(1.2, 7.3, t), R = lerp(1.75, 0.28, Math.pow(t, 0.9)) * (0.9 + r() * 0.2), h = lerp(1.7, 1.15, t) * (8 / (layers + 1.5));
    const pos = [], col = [], turn = r() * 6;
    for (let s = 0; s < seg; s++) {
      const a0 = turn + (s / seg) * 6.283, a1 = turn + ((s + 1) / seg) * 6.283, am = (a0 + a1) / 2, R1 = R * (0.8 + r() * 0.4), Ri = R * 0.55, dy = -0.18 * R - r() * 0.15;
      const tip = [Math.cos(am) * R1, y + dy, Math.sin(am) * R1], a = [Math.cos(a0) * Ri, y + 0.16 * R, Math.sin(a0) * Ri], b = [Math.cos(a1) * Ri, y + 0.16 * R, Math.sin(a1) * Ri], top = [0, y + h, 0], under = [0, y + 0.1, 0];
      pos.push(...top, ...tip, ...a, ...top, ...b, ...tip); if (!thin) pos.push(...a, ...tip, ...under, ...tip, ...b, ...under);
      const shade = 0.8 + r() * 0.35, q = (m, f) => { c.copy(lo).lerp(hi, m).multiplyScalar(shade * f); return [c.r, c.g, c.b]; };
      const T = q(0.75, 1.1), M = q(0.2, 0.85), P = q(0.35, 0.8), U = q(0, 0.45);
      col.push(...P, ...T, ...M, ...P, ...M, ...T, ...U, ...U, ...U, ...U, ...U, ...U);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    // Bend normals outward so the foliage shades softly
    const n = g.attributes.normal, p = g.attributes.position, v = V(0, 0, 0);
    for (let q = 0; q < n.count; q++) { v.set(p.getX(q), 0.7 * R, p.getZ(q)).normalize().multiplyScalar(1.4).add(V(n.getX(q), n.getY(q), n.getZ(q))).normalize(); n.setXYZ(q, v.x, v.y, v.z); }
    const kk = new Kit().add(g, '#fff');
    kk.parts[0].setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    k.parts.push(kk.parts[0]);
  }
  return k.geo();
}
const rockShape = (seed) => {
  const N = makeNoise(seed);
  return (v) => 1 + N.n2(v.x * 1.3 + 5, v.y * 1.3 + v.z * 1.7) * 0.42 + N.n2(v.x * 3 + v.z * 2, v.y * 3) * 0.14;
};
function rock(pal, seed, detail) {
  const shape = rockShape(seed), g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(shape(v)); v.y = Math.max(v.y * 0.78, -0.35);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const a = C(pal.rock), b = C(pal.rock).multiplyScalar(0.55), top = pal.snow ? C('#f2f6fb') : C(pal.rock).lerp(C(pal.dirt), 0.35).multiplyScalar(1.2), c = C('#fff');
  return new Kit().add(g, (q) => { c.copy(b).lerp(a, smooth(-0.3, 0.3, q.y)); return c.lerp(top, smooth(0.35, 0.7, q.y) * 0.8); }).geo();
}
function bush(pal, seed, clumps) {
  const k = new Kit(), r = rng(seed), lo = C(pal.bush).multiplyScalar(0.45), hi = C(pal.bush).multiplyScalar(1.25), c = C('#fff');
  for (let i = 0; i < clumps; i++) { // leaf clumps
    const a = r() * 6.283, e = Math.pow(r(), 0.7) * 1.45, R = 0.75 + r() * 0.25, x = Math.cos(a) * Math.sin(e) * R, z = Math.sin(a) * Math.sin(e) * R, y = Math.cos(e) * R * 0.85;
    k.add(new THREE.OctahedronGeometry((0.17 + r() * 0.12) * (clumps < 20 ? 2 : clumps < 50 ? 1.5 : 1), 0), (q) => c.copy(lo).lerp(hi, clamp(y * 0.8 + q.y * 1.5 + 0.1, 0, 1)), at(x, y, z, r() * 3, r() * 3, r() * 3, 1, 0.55, 1.2));
    if (slimOn) { const g = k.parts.at(-1), n = g.attributes.normal, p = g.attributes.position, v = V(0, 0, 0); for (let q = 0; q < n.count; q++) { v.set(p.getX(q), p.getY(q) + 0.35, p.getZ(q)).normalize().multiplyScalar(1.6).add(V(n.getX(q), n.getY(q), n.getZ(q))).normalize(); n.setXYZ(q, v.x, v.y, v.z); } } // round shading for few leaves
  }
  return k.geo();
}
function tuft(pal, seed) {
  const r = rng(seed), pos = [], col = [], a = C(pal.grass).multiplyScalar(0.55), b = C(pal.grass2).multiplyScalar(1.15);
  for (let i = 0; i < 11; i++) {
    const t = r() * 6.283, d = r() * 0.16, x = Math.cos(t) * d, z = Math.sin(t) * d, h = 0.2 + r() * 0.28, w = 0.018 + r() * 0.012, q = r() * 6.283, l = 0.06 + r() * 0.12;
    const wx = Math.cos(q) * w, wz = Math.sin(q) * w;
    pos.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x + Math.cos(t) * l, h, z + Math.sin(t) * l);
    col.push(a.r, a.g, a.b, a.r, a.g, a.b, b.r, b.g, b.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

export function checkerTex(text) {
  return canvasTex(1024, 128, (c, w, h) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#0b0c0e';
    const s = 32;
    for (let y = 0; y < 4; y++) for (let x = 0; x < w / s; x++) if ((x + y) % 2) c.fillRect(x * s, y * s, s, s);
    if (text) {
      c.fillRect(256, 0, 512, h);
      c.fillStyle = '#ffd400'; c.font = 'italic 700 104px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(text, w / 2, h / 2 + 6);
    }
  });
}
function neonArch(width, height, text) {
  const g = new THREE.Group(), w = width / 2, cut = 0.9;
  const pts = [V(-w, -0.4, 0), V(-w, height - cut, 0), V(-w + cut, height, 0), V(w - cut, height, 0), V(w, height - cut, 0), V(w, -0.4, 0)];
  const frame = new Kit(), glow = new Kit(), halo = new Kit();
  for (let i = 0; i < 5; i++) {
    frame.tube(pts[i], pts[i + 1], 0.13, '#1c2a33', 0.13, 6);
    for (const z of [-0.14, 0.14]) { const o = V(0, 0, z); glow.tube(pts[i].clone().add(o), pts[i + 1].clone().add(o), 0.05, '#7df3ff', 0.05, 6); }
    for (const h of slimOn ? [0.3] : [0.2, 0.32, 0.46]) halo.tube(pts[i], pts[i + 1], h, '#14b4ff', h, slimOn ? 7 : 14);
  }
  g.add(new THREE.Mesh(frame.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.4 })));
  g.add(new THREE.Mesh(glow.geo(), new THREE.MeshBasicMaterial({ color: '#8ff6ff', toneMapped: false })));
  g.add(new THREE.Mesh(halo.geo(), new THREE.MeshBasicMaterial({ color: '#12a8ff', transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
  const tex = checkerTex(text), bm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
  for (const s of [1, -1]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(width - cut * 2.1, 0.72), bm);
    b.position.set(0, height - 0.5, s * 0.02); if (s < 0) b.rotation.y = Math.PI; g.add(b);
  }
  g.children[0].castShadow = true;
  return g;
}

function sky(pal, sunDir) {
  return new THREE.Mesh(new THREE.SphereGeometry(3600, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: C(pal.skyTop) }, low: { value: C(pal.skyLow) }, sun: { value: sunDir }, sc: { value: C(pal.sun) } },
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top,low,sun,sc; varying vec3 d;
      void main(){ vec3 n=normalize(d); float h=clamp(n.y,0.,1.); vec3 c=mix(low,top,pow(smoothstep(0.,.62,h),.62));
      float s=max(dot(n,sun),0.); c+=sc*(pow(s,900.)*2.+pow(s,10.)*.16);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  }));
}
function cloudTex(seed) {
  const r = rng(seed);
  return canvasTex(512, 256, (c) => {
    const puffs = [];
    for (let i = 0; i < 95; i++) { const x = 256 + (r() + r() - 1) * 200, k = 1 - Math.abs(x - 256) / 215, y = 200 - r() * 135 * k; puffs.push([x, y, 16 + r() * 34 * (0.4 + k)]); }
    const layer = (dx, dy, col, a) => { for (const [x, y, R] of puffs) { const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, R); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.55, `rgba(${col},${a * 0.6})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(0, 0, 512, 256); } };
    layer(0, 6, '176,200,226', 0.5); layer(-4, -7, '255,255,255', 0.5);
  });
}

// Everything far away. Follows the camera so it never gets closer.
function backdrop(pal, seed, massifSeg) {
  const g = new THREE.Group(), N = makeNoise(seed + 900), haze = C(pal.fog), sun = V(-0.55, 0.6, 0.35).normalize();
  const mat = flatOn ? flatLit({ vertexColors: true }, { unlit: true }) : new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const valleyC = C(pal.valley), snowC = C('#ffffff'), shade = C('#5f8fd0'), rockC = C('#587196'), c = C('#fff');

  // Valley floor with forests and a lake
  const disc = new THREE.PlaneGeometry(6400, 6400, massifSeg < 40 ? 32 : 128, massifSeg < 40 ? 32 : 128).rotateX(-Math.PI / 2), dp = disc.attributes.position, dc = [];
  const lake = (x, z) => { const a = (x - 620) / 430, b = (z + 900 + 90 * Math.sin(x / 130)) / 150; return a * a + b * b; };
  for (let i = 0; i < dp.count; i++) {
    const x = dp.getX(i), z = dp.getZ(i), R = Math.hypot(x, z), l = lake(x, z);
    dp.setY(i, (N.fbm(x / 420, z / 420, 4) * 80 + 14) * smooth(1.1, 2.6, l) * smooth(150, 500, R));
    const f = N.fbm(x / 90, z / 90, 3);
    c.copy(valleyC).multiplyScalar(0.72 + f * 0.55).lerp(haze, clamp(0.28 + smooth(300, 2700, R) * 0.72, 0, 1));
    dc.push(c.r, c.g, c.b);
  }
  disc.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3));
  const floor = new THREE.Mesh(disc, mat); g.add(floor);
  const water = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C('#4fb0e6').lerp(haze, 0.2), fog: false }));
  water.scale.set(560, 1, 290); water.position.set(620, 4, -900); g.add(water);

  // Mountain massifs. TVs draw them all in one go
  const land = [];
  const massif = (x, z, size, height, ox, hazeK, sharp) => {
    const seg = Math.abs(x) < 1000 && z < 0 ? massifSeg : massifSeg >> 1, m = new THREE.PlaneGeometry(size * 2, size * 2, seg, seg).rotateX(-Math.PI / 2), p = m.attributes.position, col = [], nn = seg + 1;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i) / size, pz = p.getZ(i) / size, R = Math.hypot(px, pz);
      const rd = N.ridge(px * 2.3 + ox, pz * 2.3 + ox * 0.7, 5), cone = Math.pow(Math.max(0, 1 - R), sharp);
      p.setY(i, height * (cone * (0.55 + 0.62 * rd) + 0.2 * rd * Math.max(0, 1 - R * 1.05)) - 30);
    }
    m.computeVertexNormals();
    const n = m.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / height, lit = clamp(n.getX(i) * sun.x + n.getY(i) * sun.y + n.getZ(i) * sun.z, 0, 1), steep = n.getY(i);
      const sn = smooth(0.26, 0.44, y + N.n2((i % nn) / nn * 18, i / nn / nn * 18) * 0.12 + (steep - 0.6) * 0.45);
      c.copy(valleyC).multiplyScalar(0.8).lerp(rockC, smooth(0.1, 0.25, y)).lerp(snowC, sn);
      c.multiplyScalar(0.3 + lit * 0.85); if (lit < 0.6) c.lerp(shade, (0.6 - lit) * 0.7);
      c.lerp(haze, clamp(hazeK + (1 - smooth(0, 0.5, y)) * 0.45, 0, 1));
      col.push(c.r, c.g, c.b);
    }
    m.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (slimOn) { m.translate(x, 0, z); m.deleteAttribute('uv'); m.deleteAttribute('normal'); land.push(m); return; }
    const mesh = new THREE.Mesh(m, mat); mesh.position.set(x, 0, z); g.add(mesh);
  };
  massif(130, -1950, 1000, 1010, 1.7, 0.14, 1.5);
  massif(-900, -2100, 950, 690, 5.2, 0.32, 1.3);
  massif(1250, -2350, 950, 620, 8.4, 0.38, 1.3);
  massif(-2050, -1500, 900, 560, 12.1, 0.42, 1.2);
  massif(2300, -1300, 900, 480, 15.3, 0.45, 1.2);
  massif(2400, 700, 1000, 480, 19.9, 0.45, 1.2);
  massif(-2300, 700, 1000, 520, 23.3, 0.45, 1.2);
  massif(200, 2400, 1100, 560, 27.3, 0.45, 1.2);

  if (land.length) { const one = new THREE.Mesh(mergeGeometries(land), mat); one.frustumCulled = false; g.add(one); for (const m of land) m.dispose(); }

  const r = rng(seed), tex = [1, 2, 3].map((i) => cloudTex(seed + i)), puffs = [];
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * 6.283 + r() * 0.3, R = 2500 + r() * 600, s = 620 + r() * 620;
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[i % 3], fog: false, depthWrite: false, transparent: true, opacity: 0.95 }));
    m.position.set(Math.sin(a) * R, 420 + r() * 760, -Math.cos(a) * R); m.scale.set(s, s * 0.5, 1); if (!slimOn) { g.add(m); continue; }
    const q = new THREE.PlaneGeometry(s, s * 0.5); q.lookAt(m.position.clone().negate()); q.translate(m.position.x, m.position.y, m.position.z); (puffs[i % 3] ||= []).push(q); m.material.dispose();
  }
  puffs.forEach((list, i) => { const one = new THREE.Mesh(mergeGeometries(list), new THREE.MeshBasicMaterial({ map: tex[i], fog: false, depthWrite: false, transparent: true, opacity: 0.95 })); one.frustumCulled = false; g.add(one); });
  return g;
}

export class World {
  constructor(scene, renderer, track, quality) {
    this.track = track; this.scene = scene; this.quality = quality;
    this.group = new THREE.Group(); scene.add(this.group);
    const pal = track.def.pal;
    this.pal = pal;
    scene.fog = new THREE.FogExp2(C(pal.fog), 0.00165);
    this.sunDir = V(-0.55, 0.72, 0.42).normalize();

    this.sun = new THREE.DirectionalLight(C(pal.sun), 4.1);
    this.sun.castShadow = renderer.shadowMap.enabled;
    const sh = this.sun.shadow; sh.mapSize.setScalar(quality > 0 ? 2048 : 1024);
    Object.assign(sh.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 190 });
    sh.bias = -0.0004; sh.normalBias = 0.035;
    this.group.add(this.sun, this.sun.target, new THREE.HemisphereLight(C(pal.skyTop).lerp(C('#fff'), 0.45), C(pal.dirt), quality ? 1.0 : 1.75));

    if (flatOn) setLight(pal, this.sunDir, C(pal.sun), C(pal.skyTop).lerp(C('#fff'), 0.45), C(pal.dirt), scene.fog.density);
    this.sky = (flatOn ? flatSky : sky)(pal, this.sunDir); this.sky.renderOrder = 10; this.group.add(this.sky);
    scene.environment = null;
    if (quality) {
    const env = new THREE.Scene(); env.add(sky(pal, this.sunDir));
    const ground = new THREE.Mesh(new THREE.CircleGeometry(3000, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C(pal.dirt).multiplyScalar(0.7) })); ground.position.y = -60; env.add(ground);
    const pm = new THREE.PMREMGenerator(renderer); this.env = pm.fromScene(env, 0, 1, 5000); pm.dispose();
    scene.environment = this.env.texture; scene.environmentIntensity = 0.45;
    }

    this.far = backdrop(pal, track.def.seed, quality ? 120 : slimOn ? 30 : 56); this.group.add(this.far);
    this.buildTerrain(); this.buildProps(); this.buildWood(); this.buildGates(); this.buildCoins(); if (track.puddles.length) this.buildPuddles();
    this.pickups = buildPickups(track); this.group.add(this.pickups.group);
    this.streets = track.houses.length ? buildTown(track, surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.7 }), packs.plaster(), { scale: 0.35, depth: 0.02, s0: 1, s1: 0.1 }), !!quality) : [];
    for (const s of this.streets) this.group.add(s.m);
    for (const m of [...this.chunks.map((c) => c.m), ...this.props.map((p) => p.im), ...this.wood.map((p) => p.im), ...this.streets.map((s) => s.m)]) m.matrixAutoUpdate = false; // these never move
  }

  buildTerrain() {
    const T = this.track, pal = this.pal, nc = COLS.length, STEP = 60;
    const d0 = -96, rows = Math.floor((T.length + TAIL + 90) / STEP) * STEP + 1;
    const pos = new Float32Array(rows * nc * 3), nor = new Float32Array(rows * nc * 3), col = new Float32Array(rows * nc * 3), splat = new Float32Array(rows * nc * 2), ao = new Float32Array(rows * nc);
    for (let i = 0; i < rows; i++) {
      const d = d0 + i, p = T.at(d), q = Math.hypot(1, p.s);
      for (let j = 0; j < nc; j++) {
        const k = i * nc + j, x = p.x + COLS[j] * q, l = COLS[j], hw = T.half(d);
        // Visual relief only (a few cm): worn wheel ruts, a ridge between them, a crumbly lip at the edge
        const inTrail = 1 - smooth(hw - 0.4, hw, Math.abs(l)), rut = Math.exp(-(((Math.abs(l) - 0.9) / 0.24) ** 2));
        const edge = Math.exp(-(((Math.abs(l) - hw - 0.1) / 0.4) ** 2));
        const y = T.terrain(x, -d) + inTrail * (T.def.town ? 0.3 : 1) * (-0.05 * rut - 0.012 + T.noise.n2(x / 2.2, d / 3.4) * 0.018) + edge * (0.05 + T.noise.n2(x, d / 3) * 0.05);
        pos.set([x, y, -d], k * 3);
        ao[k] = clamp(1 - (T.base(x, -d) - y) * 0.045, 0.45, 1);
      }
    }
    const a = V(0, 0, 0), b = V(0, 0, 0), get = (v, i, j) => v.fromArray(pos, (clamp(i, 0, rows - 1) * nc + clamp(j, 0, nc - 1)) * 3), t = V(0, 0, 0);
    const mudC = C(pal.dirt2).multiplyScalar(0.3), dirt = C(pal.dirt), dirt2 = C(pal.dirt2), g1 = C(pal.grass), g2 = C(pal.grass2), rk = C(pal.rock), rk2 = C(pal.rock).multiplyScalar(0.62), c = C('#fff'), e = C('#fff'), N = T.noise;
    for (let i = 0; i < rows; i++) {
      const half = T.half(d0 + i), street = T.town(d0 + i);
      for (let j = 0; j < nc; j++) {
        const k = i * nc + j;
        get(a, i, j + 1).sub(get(t, i, j - 1)); get(b, i + 1, j).sub(get(t, i - 1, j));
        a.cross(b).normalize(); a.toArray(nor, k * 3);
        const x = pos[k * 3], z = pos[k * 3 + 2], lat = COLS[j], w = half + street * 17.5 + N.n2(x / 3, z / 3) * 0.7 + N.n2(x / 14, z / 14) * 0.7;
        // dirt trail with worn ruts
        c.copy(dirt).lerp(dirt2, clamp(0.35 + N.fbm(x / 6, z / 6, 3) * 0.9, 0, 1));
        if (street) c.multiplyScalar(1 - 0.25 * street * smooth(half - 0.5, half + 1, Math.abs(lat))); // grime along the walls
        const rut = Math.min(Math.abs(lat - 0.9), Math.abs(lat + 0.9)); c.multiplyScalar(1 + 0.12 * (1 - smooth(0.2, 1, rut)));
        // grass, bare soil patches and rock on the slopes
        e.copy(g1).lerp(g2, clamp(0.5 + N.fbm(x / 22, z / 22, 3) * 1.1, 0, 1)).multiplyScalar(0.8 + N.n2(x / 4, z / 4) * 0.14);
        e.lerp(dirt2, smooth(0.12, 0.42, N.fbm(x / 17 + 9, z / 17, 3)) * (pal.snow ? 0.25 : 0.75));
        const rocky = smooth(0.8, 0.62, a.y) + smooth(0.15, 0.4, N.fbm(x / 30 - 4, z / 30, 3)) * (lat < 0 ? 0.7 : 0.25);
        e.lerp(N.n2(x / 5, z / 2.5) > 0 ? rk : rk2, clamp(rocky, 0, 1));
        const wild = smooth(w - 0.5, w + 0.7, Math.abs(lat)), cut = ao[k] < 0.97 ? 1 : 0;
        splat[k * 2 + 1] = Math.max(cut, wild * clamp(rocky, 0, 1)); splat[k * 2] = (1 - wild) * (1 - cut);
        c.lerp(e, wild);
        const wet = T.mud(x, z); if (wet) c.lerp(mudC, wet * (0.86 + N.n2(x / 1.3, z / 1.8) * 0.2));
        if (cut) c.lerp(rk2, 0.7);
        c.multiplyScalar(ao[k]).toArray(col, k * 3);
      }
    }
    if (flatOn) this.paintShadows(pos, col, rows, nc, d0);
    const mat = groundMaterial(!!pal.snow, !!T.def.town);
    // Index sets at 3 detail levels. Chunk borders share rows, so no cracks along the trail.
    // TVs also skip columns: the trail keeps its shape, the hillsides get wider steps.
    const keep = slimOn ? COLS.map((v, j) => [Math.abs(v), j]).filter(([v]) => TV_OFFS.includes(v)).map(([, j]) => j) : COLS.map((_, j) => j);
    const levels = (slimOn ? [1, 2, 5, 10] : [1, 2, 4]).map((s) => { const ix = []; for (let i = 0; i < STEP; i += s) for (let n = 0; n < keep.length - 1; n++) { const q = i * nc + keep[n], r = i * nc + keep[n + 1], u = q + s * nc, w = r + s * nc; ix.push(q, r, u, r, w, u); } return new THREE.BufferAttribute(new Uint16Array(ix), 1); });
    this.chunks = [];
    for (let i = 0; i + STEP < rows; i += STEP) {
      const s = i * nc, n = (STEP + 1) * nc, mk = (arr, z) => new THREE.BufferAttribute(arr.slice(s * z, (s + n) * z), z);
      const at0 = { position: mk(pos, 3), normal: mk(nor, 3), color: mk(col, 3), splat: mk(splat, 2) };
      const geos = levels.map((ix) => { const g = new THREE.BufferGeometry(); for (const q in at0) g.setAttribute(q, at0[q]); g.setIndex(ix); g.computeBoundingSphere(); return g; });
      const m = new THREE.Mesh(geos[0], mat); m.receiveShadow = true; this.group.add(m);
      this.chunks.push({ m, geos, a: d0 + i, b: d0 + i + STEP });
    }
    this.plains = []; // TVs: distant ground is drawn five stretches at a time
    if (slimOn) for (let q = 0; q < this.chunks.length; q += 5) {
      const part = this.chunks.slice(q, q + 5), s = 10, ra = q * STEP, lines = (part.length * STEP) / s + 1, w = keep.length, g = new THREE.BufferGeometry(), ix = [];
      for (const [name, arr, z] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['splat', splat, 2]]) {
        const out = new Float32Array(lines * w * z);
        for (let i = 0; i < lines; i++) for (let n = 0; n < w; n++) { const k = ((ra + i * s) * nc + keep[n]) * z; for (let e = 0; e < z; e++) out[(i * w + n) * z + e] = arr[k + e]; }
        g.setAttribute(name, new THREE.BufferAttribute(out, z));
      }
      for (let i = 0; i < lines - 1; i++) for (let n = 0; n < w - 1; n++) { const k = i * w + n; ix.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
      g.setIndex(ix); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.visible = false; m.receiveShadow = true; this.group.add(m); this.plains.push({ m, part, a: part[0].a });
    }
  }

  // Trees, rocks and bushes darken the ground corners behind them, cooler like real shade
  paintShadows(pos, col, rows, nc, d0) {
    const T = this.track, dark = new Float32Array(rows * nc), things = [...T.trees.map((o) => ['tree', o, o.s, 9 * o.s]), ...T.rocks.filter((o) => o.s > 0.3).map((o) => ['rock', o, o.s, 2 * o.s]), ...T.bushes.map((o) => ['rock', o, o.s * 0.9, 2 * o.s])];
    for (const [kind, o, s, reach] of things) {
      const i0 = Math.max(0, Math.floor(-o.z - reach - d0)), i1 = Math.min(rows - 1, Math.ceil(-o.z + reach - d0));
      for (let i = i0; i <= i1; i++) for (let j = 0; j < nc; j++) {
        const k = i * nc + j, dx = pos[k * 3] - o.x; if (dx > reach || dx < -reach) continue;
        const gap = Math.abs(COLS[Math.min(nc - 1, j + 1)] - COLS[Math.max(0, j - 1)]) / 2; // hillside columns are wide apart: softer there
        dark[k] = Math.max(dark[k], shadeAt(kind, s, dx, pos[k * 3 + 2] - o.z, this.sunDir) / (1 + Math.max(0, gap - 1) * 0.35));
      }
    }
    dark.forEach((v, k) => { if (v) { col[k * 3] *= 1 - v * 0.6; col[k * 3 + 1] *= 1 - v * 0.55; col[k * 3 + 2] *= 1 - v * 0.42; } });
  }

  // Water standing in the mud: bright sky in the middle, fading softly into the ground
  buildPuddles() {
    const T = this.track, pos = [], col = [], n = 14, deep = C('#fff'), rim = C(this.pal.dirt2).multiplyScalar(0.22);
    for (const p of T.puddles) {
      const y = Math.max(...[[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].map(([a, b]) => T.terrain(p.x + a * p.s, p.z + b * p.s))) + 0.01;
      const put = (i, f, c, a) => { const t = (i / n) * 6.283, k = f * p.s * (0.8 + 0.13 * Math.sin(t * 3 + p.r) + 0.1 * Math.sin(t * 2 - p.r)); pos.push(p.x + Math.cos(t) * k * 0.8, y, p.z - Math.sin(t) * k * 1.35); col.push(c.r, c.g, c.b, a); };
      const rings = [[0, deep, 0.95], [0.72, deep, 0.92], [0.9, rim, 0.65], [1.15, rim, 0]];
      for (let q = 0; q < 3; q++) for (let i = 0; i < n; i++) { const [a, b] = [rings[q], rings[q + 1]]; put(i, ...a); put(i, ...b); put(i + 1, ...b); if (q) { put(i, ...a); put(i + 1, ...b); put(i + 1, ...a); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.computeBoundingSphere();
const px = (c) => { const q = c.clone().convertLinearToSRGB(); return new THREE.Vector3(q.r, q.g, q.b); };
    // Muddy brown seen from above, blue sky and dancing light at a shallow angle
    this.water = { value: 0 };
    this.group.add(new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { t: this.water, mud: { value: px(C(this.pal.dirt2).multiplyScalar(0.3)) }, top: { value: px(C(this.pal.skyTop)) }, low: { value: px(C(this.pal.skyLow)) } },
      vertexShader: 'attribute vec4 color; varying vec4 vC; varying vec3 vP; void main() { vC = color; vec4 p = modelMatrix * vec4( position, 1.0 ); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `uniform float t; uniform vec3 mud, top, low; varying vec4 vC; varying vec3 vP;
        void main() {
          vec3 e = normalize( cameraPosition - vP );
          float w = sin( vP.x * 5.0 + vP.z * 3.0 + t * 2.0 ) + sin( vP.z * 7.0 - vP.x * 2.0 - t * 1.6 ), y = clamp( e.y + w * 0.035, 0.0, 1.0 );
          vec3 sky = mix( low, top, clamp( y * 2.2, 0.0, 0.85 ) );
          gl_FragColor = vec4( mix( mud, sky, 0.2 + 0.55 * pow( 1.0 - y, 3.0 ) ) + smoothstep( 1.7, 2.0, w ) * 0.16, vC.a );
        }`,
    })));
  }

  buildProps() {
    const T = this.track, pal = this.pal, STEP = slimOn ? 30 : 60, Q = this.quality;
    const mat = surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, envMapIntensity: 0.6 }), packs.bark(), { scale: 0.9, depth: 0.05, s0: 0.22, s1: 1 });
    const leafMat = flatOn ? flatLit({ vertexColors: true, side: THREE.DoubleSide }, { leaf: true }) : mat;
    const rockMat = surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true }), packs.rock(), { scale: 1.6, depth: 0.03 });
    const boulderMat = surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), packs.rock(), { scale: 0.55, depth: 0.12 });
    const kinds = [];
    const sorts = slimOn ? 2 : 3; // fewer different models mean fewer calls to the graphics chip
    for (let v = 0; v < sorts; v++) kinds.push({ list: T.trees.filter((o) => (o.t * sorts | 0) === v), near: Q ? pineDetailed(pal, 40 + v, pine(pal, 9, 11, 40 + v)) : slimOn ? pine(pal, 7, 7, 40 + v) : pine(pal, 7, 9, 40 + v), mid: Q ? pine(pal, 9, 11, 40 + v) : null, far: slimOn ? pine(pal, 4, 4, 40 + v, true) : pine(pal, 4, 6, 40 + v), midAt: 45, swap: Q ? 110 : slimOn ? 8 : 35, max: 900, mat: leafMat, shadow: true, tilt: 0.05 });
    for (let v = 0; v < sorts; v++) {
      const big = T.rocks.filter((o) => (o.t * sorts | 0) === v && o.s > 0.3), small = T.rocks.filter((o) => (slimOn ? !v : (o.t * 3 | 0) === v) && o.s <= 0.3);
      kinds.push({ list: big, near: rockDetailed(pal, 60 + v, Q ? 11 : slimOn ? 2 : 4, rockShape(60 + v)), mid: rockDetailed(pal, 60 + v, slimOn ? 2 : 4, rockShape(60 + v)), far: rock(pal, 60 + v, 1), midAt: 45, swap: Q ? 110 : slimOn ? 8 : 30, max: 420, mat: boulderMat, shadow: true, tilt: 0.3 });
      kinds.push({ list: small, near: rock(pal, 60 + v, Q ? 2 : 0), swap: 1e9, max: 90, mat: rockMat, shadow: true, minor: true, tilt: 0.6 });
    }
    kinds.push({ list: T.bushes, near: bush(pal, 3, Q ? 70 : slimOn ? 11 : 30), swap: 1e9, max: Q ? 190 : 110, mat: leafMat, shadow: true, minor: true, tilt: 0.1 });
    kinds.push({ list: T.tufts, near: tuft(pal, 8), swap: 1e9, max: Q ? 85 : 45, mat: leafMat, shadow: false, tilt: 0.15 });
    if (T.crates.length) kinds.push({ list: T.crates.map((o) => ({ ...o, s: o.s * 1.15, flat: true })), near: crate(), swap: 1e9, max: 220, mat: surface(new THREE.MeshStandardMaterial({ vertexColors: true }), packs.wood(), { scale: 0.8, depth: 0.02 }), shadow: true, tilt: 0 });
    if (!T.def.town) kinds.push({ list: slimOn ? T.gravel.filter((_, i) => i % 3 === 0) : T.gravel, near: rock(pal, 71, 0), swap: 1e9, max: Q ? 50 : 25, mat: rockMat, shadow: false, tilt: 2 });
    kinds.push({ list: T.ferns, near: slimOn ? fern(pal, 5, 8, 4) : fern(pal, 5), swap: 1e9, max: Q ? 100 : 50, mat: leafMat, shadow: !!Q, tilt: 0.2 });
    ['#ffffff', '#ffd23c', '#b86bff'].forEach((c, v) => kinds.push({ list: T.flowers.filter((o) => (o.t * 3 | 0) === v), near: flowers(pal, 20 + v, c), swap: 1e9, max: Q ? 75 : 40, mat: leafMat, shadow: false, tilt: 0.2 }));
    kinds.push({ list: T.logs, near: log(pal, 9), swap: 1e9, max: 170, mat, shadow: true, tilt: 0 });
    kinds.push({ list: T.stumps, near: stump(pal, 10), swap: 1e9, max: 140, mat, shadow: true, tilt: 0.05 });
    kinds.push({ list: T.signs, near: arrowSign(), whole: true, swap: 1e9, max: 320, mat, shadow: true, tilt: 0 });
    ['#e01f2a', '#ffc400', '#1769e8'].forEach((c, v) => kinds.push({ list: T.flags.filter((_, i) => (i >> 1) % 3 === v), near: featherFlag(c), swap: 1e9, max: 320, mat, shadow: true, tilt: 0 }));
    if (slimOn) for (const k of kinds) if (!k.whole && k.near.index?.count > 1000) k.near = slim(k.near, 0.09); // logs, stumps, signs
    this.props = []; this.pools = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), col = C('#fff');
    for (const k of kinds) {
      const buckets = new Map();
      for (const o of k.list) { const b = Math.floor(-o.z / STEP); buckets.has(b) || buckets.set(b, []); buckets.get(b).push(o); }
      const parts = [];
      for (const [b, list] of buckets) {
        const im = new THREE.InstancedMesh(k.near, k.mat, list.length);
        list.forEach((o, i) => {
          q.setFromEuler(eu.set((o.t * 7 % 1 - 0.5) * k.tilt, o.r, (o.t * 13 % 1 - 0.5) * k.tilt));
          m4.compose(V(o.x, o.y - 0.04 * o.s, o.z), q, V(o.s, o.flat ? o.s : o.s * (0.85 + (o.t * 17 % 1) * 0.35), o.s));
          im.setMatrixAt(i, m4); im.setColorAt(i, col.setScalar(o.flat ? 1 : 0.8 + (o.t * 29 % 1) * 0.35));
        });
        if (slimOn) { parts.push(stretch(im, b * STEP, (b + 1) * STEP)); continue; }
        im.castShadow = k.shadow && (!!Q || !k.minor); im.receiveShadow = k.shadow;
        im.computeBoundingSphere();
        this.group.add(im);
        this.props.push({ im, k, a: b * STEP, b: (b + 1) * STEP });
      }
      if (parts.length) for (const [geo, from, to] of k.far ? [[k.mid || k.near, 0, k.swap], [k.far, k.swap, 1e9]] : [[k.near, 0, 1e9]]) {
        const p = new Pool(geo, k.mat, parts); p.im.castShadow = k.shadow && !k.minor; p.im.receiveShadow = k.shadow;
        this.group.add(p.im); this.pools.push({ p, k, from, to });
      }
    }
  }

  buildWood() {
    const T = this.track, r = rng(4), planks = [], beams = [];
    for (const j of T.jumps) if (!j.mega) {
      const at2 = (u, v) => [j.x + j.tx * u - j.tz * v, j.z + j.tz * u + j.tx * v];
      const top = (u) => { const [x, z] = at2(clamp(u, 0, j.L), 0); return T.base(x, z) + T.rampProfile(j, clamp(u, 0, j.L)); };
      for (let u = 0.12; u < j.L; u += 0.27) {
        const [x, z] = at2(u, 0), s = Math.atan((top(u + 0.15) - top(u - 0.15)) / 0.3);
        planks.push({ x, y: top(u) + 0.02, z, sx: RAMP_W + r() * 0.35, sy: 0.075, sz: 0.25, rx: s, ry: j.yaw, rz: (r() - 0.5) * 0.008, c: 0.75 + r() * 0.4 });
        for (const v of [-2.3, 0, 2.3]) { const [nx, nz] = at2(u, v + (r() - 0.5) * 0.04); if (this.quality) planks.push({ x: nx, y: top(u) + 0.058, z: nz, sx: 0.045, sy: 0.02, sz: 0.045, rx: s, ry: j.yaw, rz: 0, c: 0.22 }); } // bolt heads
      }
      for (let u = 1.6; u <= j.L; u += (j.L - 1.75) / Math.round(j.L / 2.6)) for (const v of [-2.25, 2.25]) {
        const [x, z] = at2(u - 0.15, v), h = top(u - 0.15), g = T.terrain(x, z) - 0.5;
        if (h - g > 0.7) beams.push({ x, y: (h + g) / 2 - 0.05, z, sx: 0.18, sy: h - g, sz: 0.18, rx: 0, ry: j.yaw, rz: 0, c: 0.6 + r() * 0.2 });
      }
      for (const v of [-2.3, 0, 2.3]) for (let u = 0; u < j.L - 0.5; u += 1) { // stringers
        const [x, z] = at2(u + 0.5, v), s = Math.atan(top(u + 1) - top(u));
        if (v) { const [ex, ez] = at2(u + 0.5, v * 1.04); beams.push({ x: ex, y: (top(u) + top(u + 1)) / 2 + 0.1, z: ez, sx: 0.1, sy: 0.1, sz: 1 / Math.cos(s) + 0.02, rx: s, ry: j.yaw, rz: 0, c: 0.95 }); } // kerb
        beams.push({ x, y: (top(u) + top(u + 1)) / 2 - 0.13, z, sx: 0.12, sy: 0.2, sz: 1 / Math.cos(s) + 0.03, rx: s, ry: j.yaw, rz: 0, c: 0.62 });
      }
      for (const v of [-2.25, 2.25]) { // cross brace at the lip
        const [x, z] = at2(j.L - 0.15, 0), h = j.H * 0.45; if (v > 0) continue;
        beams.push({ x, y: top(j.L) - h - 0.15, z, sx: 4.6, sy: 0.14, sz: 0.07, rx: 0, ry: j.yaw, rz: 0.32, c: 0.7 }, { x, y: top(j.L) - h - 0.15, z, sx: 4.6, sy: 0.14, sz: 0.07, rx: 0, ry: j.yaw, rz: -0.32, c: 0.7 });
      }
    }
    for (const run of T.fences) run.forEach((p, i) => {
      beams.push({ x: p.x, y: p.y + 0.45, z: p.z, sx: 0.13, sy: 1.3, sz: 0.13, rx: (r() - 0.5) * 0.1, ry: r(), rz: (r() - 0.5) * 0.1, c: 0.62 + r() * 0.15 });
      const n = run[i + 1]; if (!n) return;
      const dx = n.x - p.x, dz = n.z - p.z, L = Math.hypot(dx, dz);
      for (const h of [0.45, 0.88]) beams.push({ x: (p.x + n.x) / 2, y: (p.y + n.y) / 2 + h, z: (p.z + n.z) / 2, sx: 0.07, sy: 0.12, sz: Math.hypot(L, n.y - p.y) + 0.25, rx: Math.atan2(n.y - p.y, L) + (r() - 0.5) * 0.03, ry: Math.atan2(-dx, -dz), rz: 0, c: 0.7 + r() * 0.2 });
    });
    const mat = surface(new THREE.MeshStandardMaterial({ roughness: 0.85 }), packs.wood(), { scale: 0.7, depth: 0.012, grain: true }), all = [...planks, ...beams];
    const box = new Kit().box(0, 0, 0, 1, 1, 1, '#fff').geo(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), c = C('#fff'), parts = new Map();
    for (const o of all) { const b = Math.floor(-o.z / 50); parts.has(b) || parts.set(b, []); parts.get(b).push(o); }
    const planksets = [];
    this.wood = [...parts].map(([b, list]) => {
      const im = new THREE.InstancedMesh(box, mat, list.length);
      list.forEach((o, i) => { m.compose(V(o.x, o.y, o.z), q.setFromEuler(e.set(o.rx, o.ry, o.rz)), V(o.sx, o.sy, o.sz)); im.setMatrixAt(i, m); im.setColorAt(i, c.set('#c48b50').multiplyScalar(o.c)); });
      if (slimOn) { planksets.push(stretch(im, b * 50, b * 50 + 50)); return null; }
      im.castShadow = !!this.quality; im.receiveShadow = true; im.computeBoundingSphere(); this.group.add(im);
      return { im, a: b * 50 };
    }).filter(Boolean);
    if (planksets.length) { const p = new Pool(box, mat, planksets); p.im.receiveShadow = true; this.group.add(p.im); this.pools.push({ p, wood: true }); }
  }

  buildGates() {
    const T = this.track;
    const gate = (d, w, h, text) => {
      const p = T.at(d), g = neonArch(w, h, text);
      g.position.set(p.x, T.surface(p.x, -d), -d); g.rotation.y = Math.atan2(-p.s, 1); arches.push(g);
    }, arches = [];
    gate(17, 11, 5.6, 'START'); gate(T.length, 11, 5.2, 'FINISH');
    for (const d of T.checkpoints) gate(d, T.jumps.some((j) => j.mega && j.d - 6 === d) ? 11.4 : 5.7, T.def.game ? 4.6 : 4, '');
    if (!slimOn) return void this.group.add(...arches);
    // TVs: all arches share a handful of drawings
    const sets = new Map();
    arches.forEach((g, i) => { g.updateMatrixWorld(true); g.children.forEach((m, n) => { const key = n < 3 ? n : i < 2 ? `text${i}` : 'plain'; sets.has(key) || sets.set(key, { mat: m.material, list: [] }); sets.get(key).list.push(m.geometry.applyMatrix4(m.matrixWorld)); }); });
    for (const { mat, list } of sets.values()) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.geometry.computeBoundingSphere(); this.group.add(m); for (const g of list) g.dispose(); }
  }

  buildCoins() {
    const T = this.track, k = new Kit(), t = at(0, 0, 0, Math.PI / 2);
    k.add(new THREE.CylinderGeometry(0.3, 0.3, 0.06, slimOn ? 14 : 26), '#ffc21a', t).add(new THREE.TorusGeometry(0.3, 0.04, slimOn ? 4 : 8, slimOn ? 14 : 28), '#ffdf5a');
    for (const s of [1, -1]) k.add(new THREE.ConeGeometry(0.17, 0.02, 3), '#fff0a8', at(0, -0.02, s * 0.035, (s * Math.PI) / 2));
    this.coins = new THREE.InstancedMesh(k.geo(), simple(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.25, emissive: '#b06a00', emissiveIntensity: 0.45 })), T.coins.length);
    this.coins.frustumCulled = false; this.coins.castShadow = true; this.group.add(this.coins);
    this.taken = new Uint8Array(T.coins.length);
    this.coinM = new THREE.Matrix4();
  }

  update(cam, focus, time, tier) {
    setTime(time); if (this.water) this.water.value = time;
    const d = -focus.z;
    for (const c of this.chunks) {
      const dist = Math.max(c.a - d, d - c.b, 0);
      c.m.visible = c.b > d - (slimOn ? 30 : 130); c.m.geometry = c.geos[slimOn ? (dist < 6 ? 0 : dist < 70 ? 1 : dist < 200 ? 2 : 3) : dist < 110 ? 0 : dist < 330 ? 1 : 2];
    }
    for (const g of this.plains) {
      g.m.visible = g.a - d > 200; if (g.m.visible) for (const c of g.part) c.m.visible = false;
    }
    for (const { p, k, from, to, wood } of this.pools) {
      if (wood) { p.show((s) => s.a > d - 65 && s.a < d + 170); continue; }
      const max = k.max * (k.max < 200 ? tier.small : tier.far);
      p.show((s) => { const dist = Math.max(s.a - d, d - s.b, 0); return dist < max && s.b > d - 25 && dist >= from && dist < to; });
    }
    for (const p of this.props) {
      const dist = Math.max(p.a - d, d - p.b, 0);
      p.im.visible = dist < p.k.max * (p.k.max < 200 ? tier.small : tier.far) && p.b > d - (tier.close ? 90 : 40);
      if (p.k.far) p.im.geometry = dist > p.k.swap ? p.k.far : p.k.mid && (!tier.close || dist > p.k.midAt) ? p.k.mid : p.k.near;
    }
    for (const w of this.wood) w.im.visible = w.a > d - 65 && w.a < d + (this.quality ? 400 : 170);
    for (const s of this.streets) { s.m.visible = s.b > d - 12 && s.a < d + 260; s.m.geometry = s.a - d > (tier.close ? 28 : 8) ? s.far : s.near; }
    for (const o of this.pickups.items) { o.g.visible = !o.taken && o.p.d > d - 1.5 && o.p.d < d + (slimOn ? 130 : 230); o.m.rotation.y = time * 1.8 + o.p.d; o.g.position.y = o.p.y + Math.sin(time * 2.2 + o.p.d) * 0.1; }
    const m = this.coinM, s = Math.sin(time * 3), c = Math.cos(time * 3);
    let n = 0; // only the coins in sight are sent to the graphics chip
    this.track.coins.forEach((o, i) => {
      if (this.taken[i] || -o.z - d > (slimOn ? 110 : 170) || -o.z - d < -12) return;
      m.set(c, 0, s, o.x, 0, 1, 0, o.y + Math.sin(time * 2.4 + i) * 0.07, -s, 0, c, o.z, 0, 0, 0, 1); this.coins.setMatrixAt(n++, m);
    });
    this.coins.count = n;
    this.coins.instanceMatrix.needsUpdate = true;
    this.sky.position.copy(cam.position);
    this.far.position.set(cam.position.x, focus.y - 104, cam.position.z);
    // Snap the shadow frustum to whole texels so shadows do not shimmer
    const f = 68 / this.sun.shadow.mapSize.x, t = this.sun.target.position.set(focus.x - Math.sin(focus.yaw) * 14, focus.y, focus.z - Math.cos(focus.yaw) * 14);
    t.x = Math.round(t.x / f) * f; t.y = Math.round(t.y / f) * f; t.z = Math.round(t.z / f) * f;
    this.sun.position.copy(t).addScaledVector(this.sunDir, 95);
  }

  // Send every model, texture and shader to the graphics chip now, not in the middle of a race
  warm(renderer, cam) {
    const seen = [], size = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio();
    this.group.traverse((o) => { seen.push([o, o.visible, o.frustumCulled, o.count, o.geometry]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh) o.count = o.userData.pool ? 1 : Math.min(1, o.count); });
    const pose = [cam.position.clone(), cam.quaternion.clone()], p = this.track.point(5, 0);
    cam.position.set(p.x, this.track.surface(p.x, p.z) + 2, p.z);
    renderer.setPixelRatio(1); renderer.setSize(64, 64, false);
    for (let v = 0; v < 4; v++) {
      for (const c of this.chunks) c.m.geometry = c.geos[Math.min(v, c.geos.length - 1)];
      for (const { im, k } of this.props) im.geometry = [k.near, k.mid, k.far][v] || k.near;
      for (const s of this.streets) s.m.geometry = v ? s.far : s.near;
      renderer.shadowMap.needsUpdate = true; renderer.render(this.scene, cam);
    }
    for (const [o, vis, cull, count, geo] of seen) { o.visible = vis; o.frustumCulled = cull; if (o.isInstancedMesh) o.count = count; if (geo) o.geometry = geo; }
    cam.position.copy(pose[0]); cam.quaternion.copy(pose[1]);
    renderer.setPixelRatio(ratio); renderer.setSize(size.x, size.y, false);
  }

  dispose() {
    for (const s of this.streets) { s.near.dispose(); s.far.dispose(); }
    this.group.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [].concat(o.material || [])) { m.map?.dispose(); m.dispose(); }
      if (o.isInstancedMesh) o.dispose();
    });
    this.chunks.forEach((c) => c.geos.forEach((g) => g.dispose()));
    for (const { k } of this.props) for (const g of [k.near, k.mid, k.far]) g?.dispose();
    this.sun.shadow.map?.dispose(); this.env?.dispose(); this.group.removeFromParent();
  }
}
