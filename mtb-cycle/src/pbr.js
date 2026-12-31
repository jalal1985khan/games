// Procedural PBR materials. Every texture is painted from a height field, so
// colour, normal, roughness and ambient occlusion always agree with each other.
import * as THREE from 'three';
import { flatGround, flatOn } from './flat.js';
import { clamp, lerp, rng, smooth } from './noise.js';

// Gradient noise that repeats every `per` cells, so textures tile
function periodic(seed) {
  const r = rng(seed), G = Array.from({ length: 1024 }, () => { const a = r() * 6.2832; return [Math.cos(a), Math.sin(a)]; });
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const n = (x, y, px, py = px) => {
    const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, u = f(a), v = f(b);
    const g = (i, j, dx, dy) => { const h = G[((((xi + i) % px) + px) % px * 157 + (((yi + j) % py) + py) % py * 113 + px * 7) & 1023]; return h[0] * dx + h[1] * dy; };
    return 1.5 * lerp(lerp(g(0, 0, a, b), g(1, 0, a - 1, b), u), lerp(g(0, 1, a, b - 1), g(1, 1, a - 1, b - 1), u), v);
  };
  const fbm = (u, v, fx, fy = fx, o = 4) => { let s = 0, k = 0.5; for (let i = 0; i < o; i++) { s += k * n(u * fx, v * fy, fx, fy); fx *= 2; fy *= 2; k *= 0.5; } return s; };
  return { n, fbm };
}

let SIZE = 512;
function field(fn) {
  const h = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) h[y * SIZE + x] = fn(x / SIZE, y / SIZE);
  return h;
}
const wrap = (v) => ((v % SIZE) + SIZE) % SIZE;
const get = (h, x, y) => h[wrap(y) * SIZE + wrap(x)];
// Height compared with its neighbourhood: hollows are dark
function cavity(h, x, y, k, R = 4) {
  let s = 0;
  for (const [a, b] of [[R, 0], [-R, 0], [0, R], [0, -R], [R * 2, R * 2], [-R * 2, R * 2], [R * 2, -R * 2], [-R * 2, -R * 2]]) s += get(h, x + a, y + b);
  return clamp(1 + (get(h, x, y) - s / 8) * k, 0.35, 1.15);
}
function texture(data, srgb) {
  const t = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// Ground layer: [albedo rgb + roughness], [normal xy + occlusion + height]
function layer(h, bump, shade) {
  const A = new Uint8Array(SIZE * SIZE * 4), N = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x, dx = (get(h, x + 1, y) - get(h, x - 1, y)) * bump, dy = (get(h, x, y + 1) - get(h, x, y - 1)) * bump, l = Math.hypot(dx, dy, 1);
    const ao = cavity(h, x, y, bump * 0.16), s = shade(x / SIZE, y / SIZE, h[i], ao, i);
    for (let q = 0; q < 3; q++) A[i * 4 + q] = clamp(s[q] * 255, 0, 255);
    A[i * 4 + 3] = clamp(s[3] * 255, 0, 255);
    N[i * 4] = 127.5 - (dx / l) * 127; N[i * 4 + 1] = 127.5 - (dy / l) * 127; N[i * 4 + 2] = clamp(ao, 0, 1) * 255; N[i * 4 + 3] = clamp(h[i], 0, 1) * 255;
  }
  return { a: texture(A, true), n: texture(N, false) };
}
// Object surface: one texture with [tint, roughness, occlusion, height]
function pack(h, k, shade) {
  const A = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const i = y * SIZE + x, ao = clamp(cavity(h, x, y, k), 0, 1), [t, r] = shade(h[i], ao, x / SIZE, y / SIZE);
    A.set([clamp(t * 128, 0, 255), clamp(r * 255, 0, 255), ao * 255, clamp(h[i], 0, 1) * 255], i * 4);
  }
  return texture(A, false);
}
function pebbles(h, n, seed, rMin, rMax, id) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const cx = r() * SIZE | 0, cy = r() * SIZE | 0, R = rMin + Math.pow(r(), 3) * (rMax - rMin), sq = 0.65 + r() * 0.35, t = r() * 3.14, k = 0.12 + 0.3 * (R / rMax), c = Math.cos(t), s = Math.sin(t), tone = 0.7 + r() * 0.6, B = Math.ceil(R / sq);
    for (let y = -B; y <= B; y++) for (let x = -B; x <= B; x++) {
      const a = (x * c + y * s) / R, b = (y * c - x * s) / (R * sq), q = 1 - Math.pow(Math.abs(a), 2.6) - Math.pow(Math.abs(b), 2.6);
      if (q <= 0) continue;
      const j = wrap(cy + y) * SIZE + wrap(cx + x), v = 0.42 + Math.pow(q, 0.4) * k;
      if (v > h[j]) { h[j] = v; id[j] = tone; }
    }
  }
}

let lite = false;
export const setLite = (v) => { lite = v; if (v) SIZE = 256; };
const cache = {}, once = (k, f) => (lite && k.startsWith('p-') ? null : (cache[k] ??= f()));
// Light mode: the same look from vertex colours alone, with a much cheaper shader
export function simple(mat) {
  if (!lite) return mat;
  const o = {};
  for (const k of ['color', 'vertexColors', 'side', 'map', 'emissive', 'emissiveIntensity']) if (mat[k] != null) o[k] = mat[k];
  return new THREE.MeshLambertMaterial(o);
}

export const ground = {
  dirt: () => once('dirt', () => {
    const P = periodic(3), id = new Float32Array(SIZE * SIZE), h = field((u, v) => 0.4 + P.fbm(u, v, 5, 5, 6) * 0.3 - Math.max(0, 0.05 - Math.abs(P.n(u * 9 + P.n(u * 4, v * 4, 4) * 0.8, v * 9, 9))) * 0.5);
    pebbles(h, 1500, 8, 1.5, 5, id); pebbles(h, 170, 9, 5, 15, id);
    return layer(h, 15, (u, v, y, ao, i) => {
      const s = id[i], n = P.fbm(u, v, 24, 24, 3) * 0.3, k = (s ? 0.82 * s : 0.76 + n + (y - 0.4) * 0.7) * (0.5 + 0.5 * ao);
      return s ? [k * 0.98, k * 0.98, k, 0.62 + s * 0.12] : [k * 1.06, k, k * 0.92, 0.93 - y * 0.1];
    });
  }),
  grass: () => once('grass', () => {
    const P = periodic(5), r = rng(6), h = field((u, v) => 0.16 + P.fbm(u, v, 6, 6, 4) * 0.14), tone = new Float32Array(SIZE * SIZE).fill(0.45);
    for (let i = 0; i < 9500; i++) { // individual blades
      let x = r() * SIZE, y = r() * SIZE, a = r() * 6.28; const L = 9 + r() * 20, t = 0.55 + r() * 0.6, b = (r() - 0.5) * 0.08, top = 0.35 + r() * 0.55;
      for (let s = 0; s < L; s++) {
        x += Math.cos(a); y += Math.sin(a); a += b;
        const q = s / L, z = top * Math.sin(0.4 + q * 2.2), j = wrap(y | 0) * SIZE + wrap(x | 0);
        for (const [o, m] of [[0, 1], [1, 0.9], [SIZE, 0.86]]) { const e = (j + o) % h.length; if (z * m > h[e]) { h[e] = z * m; tone[e] = t * (0.65 + q * 0.5); } }
      }
    }
    return layer(h, 5.5, (u, v, y, ao, i) => { const k = tone[i] * (0.45 + 0.55 * ao) * 1.02, d = P.n(u * 12, v * 12, 12) * 0.1; return [k * (1 + d), k * 1.03, k * (0.86 - d), 0.92 - y * 0.24]; });
  }),
  rock: () => once('rock', () => {
    const P = periodic(12);
    const h = field((u, v) => {
      const w = P.fbm(u, v, 4, 4, 4), bed = Math.abs((((v * 9 + w * 1.7) % 1) + 1) % 1 - 0.5) * 2, c1 = Math.abs(P.n(u * 5 + w * 1.2, v * 5, 5)), c2 = Math.abs(P.n(u * 13 + w * 2, v * 13 + 3, 13));
      return 0.52 + w * 0.42 + smooth(0.0, 0.28, bed) * 0.1 - (1 - smooth(0, 0.06, c1)) * 0.3 - (1 - smooth(0, 0.07, c2)) * 0.09 + P.fbm(u, v, 40, 40, 3) * 0.12;
    });
    return layer(h, 13, (u, v, y, ao) => { const k = (0.55 + y * 0.42 + P.n(u * 60, v * 60, 60) * 0.1) * (0.45 + 0.55 * ao), li = smooth(0.12, 0.35, P.fbm(u, v, 7, 7, 4)) * 0.16; return [k * (1.02 + li * 0.4), k * (1 + li), k * (0.97 - li * 0.5), 0.9 - y * 0.2]; });
  }),
  cobble: () => once('cobble', () => {
    const P = periodic(81), r = rng(82), n = 9, id = new Float32Array(SIZE * SIZE), pts = Array.from({ length: n * n }, (_, i) => [(i % n) + 0.5 + (((i / n) | 0) % 2) * 0.5 + (r() - 0.5) * 0.36, ((i / n) | 0) + 0.5 + (r() - 0.5) * 0.3, r()]);
    const h = new Float32Array(SIZE * SIZE);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const u = (x / SIZE) * n, v = (y / SIZE) * n; let a = 9, b = 9, t = 0;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const cx = Math.floor(u) + i, cy = Math.floor(v) + j, q = pts[(((cy % n) + n) % n) * n + (((cx % n) + n) % n)], ox = cx - (((cx % n) + n) % n), oy = cy - (((cy % n) + n) % n), e = Math.hypot(u - q[0] - ox, (v - q[1] - oy) * 1.12);
        if (e < a) { b = a; a = e; t = q[2]; } else if (e < b) b = e;
      }
      const k = y * SIZE + x, gap = smooth(0.03, 0.26, b - a);
      h[k] = 0.12 + gap * (0.5 + t * 0.14) - a * 0.12 + P.fbm(u / n, v / n, 30, 30, 3) * 0.12; id[k] = gap > 0.25 ? 0.72 + t * 0.4 : 0;
    }
    return layer(h, 11, (u, v, y, ao, i) => { const s = id[i], k = (s || 0.5) * (0.45 + 0.55 * ao) * (1 + P.fbm(u, v, 40, 40, 2) * 0.3); return s ? [k, k * 0.985, k * 0.96, 0.7 - y * 0.18] : [k * 0.9, k * 0.95, k * 0.75, 0.96]; });
  }),
  snow: () => once('snow', () => {
    const P = periodic(21), r = rng(22), h = field((u, v) => 0.5 + P.fbm(u, v, 3, 5, 5) * 0.42 + P.n(u * 90, v * 90, 90) * 0.02);
    return layer(h, 7, (u, v, y, ao) => { const k = 0.9 * (0.72 + 0.28 * ao), g = r() > 0.985; return [k * 0.98, k, k * 1.03, g ? 0.12 : 0.62 - y * 0.18]; });
  }),
};

export const packs = {
  rock: () => once('p-rock', () => {
    const P = periodic(14), h = field((u, v) => { const w = P.fbm(u, v, 4, 4, 4), c = Math.abs(P.n(u * 5 + w, v * 5, 5)), d = Math.abs(P.n(u * 12 + w * 2, v * 12, 12)); return 0.55 + w * 0.45 - (1 - smooth(0, 0.09, c)) * 0.13 - (1 - smooth(0, 0.07, d)) * 0.04 + P.fbm(u, v, 24, 24, 4) * 0.3; });
    return pack(h, 3, (y, ao, u, v) => [(0.62 + y * 0.66 + P.n(u * 70, v * 70, 70) * 0.18) * (0.55 + ao * 0.45), 0.95 - y * 0.2]);
  }),
  bark: () => once('p-bark', () => { // grain runs along v
    const P = periodic(31), h = field((u, v) => { const w = P.fbm(u, v, 4, 3, 3), g = Math.abs(P.n(u * 11 + w * 2.6, v * 3 + w, 11, 3)), c = Math.abs(P.n(u * 6 + w, v * 12, 6, 12)); return 0.18 + smooth(0, 0.3, g) * 0.62 - (1 - smooth(0, 0.06, c)) * 0.15 + P.fbm(u, v, 40, 14, 3) * 0.22; });
    return pack(h, 2.6, (y, ao) => [(0.45 + y * 0.9) * (0.5 + ao * 0.5), 0.97 - y * 0.12]);
  }),
  wood: () => once('p-wood', () => { // grain runs along u
    const P = periodic(41), r = rng(42), knots = Array.from({ length: 5 }, () => [r(), r(), 0.02 + r() * 0.02]);
    const h = field((u, v) => {
      let y = v, k = 0;
      for (const [a, b, s] of knots) { const dx = (((u - a + 1.5) % 1) - 0.5) * 0.45, dy = ((v - b + 1.5) % 1) - 0.5, q = Math.exp(-(dx * dx + dy * dy) / (s * s * 2)); y += dy * q * 0.8; k = Math.max(k, q); }
      const w = P.fbm(u, y, 2, 7, 3), ring = Math.sin((y * 15 + w * 1.6) * 6.2832);
      return 0.62 + ring * 0.09 + P.fbm(u, y, 5, 120, 2) * 0.26 - smooth(0.62, 0.95, k) * 0.2 - (1 - smooth(0, 0.035, Math.abs(P.n(u * 2, y * 26, 2, 26)))) * 0.24;
    });
    return pack(h, 2.4, (y, ao) => [(0.4 + y * 0.92) * (0.5 + ao * 0.5), 0.93 - y * 0.28]);
  }),
  plaster: () => once('p-plaster', () => {
    const P = periodic(91), h = field((u, v) => 0.5 + P.fbm(u, v, 7, 7, 6) * 0.5);
    return pack(h, 1.2, (y, ao, u, v) => [0.94 + P.fbm(u, v, 3, 3, 5) * 0.4 + (y - 0.5) * 0.25, 0.94 - y * 0.1]);
  }),
  cloth: () => once('p-cloth', () => {
    const P = periodic(51), h = field((u, v) => { const a = Math.sin(u * 64 * 6.2832), b = Math.sin(v * 64 * 6.2832); return 0.5 + (Math.sin((u + v) * 32 * 6.2832) > 0 ? a : b) * 0.24 + P.fbm(u, v, 8, 8, 3) * 0.2; });
    return pack(h, 0.7, (y, ao, u, v) => [0.86 + (y - 0.5) * 0.36 + P.fbm(u, v, 5, 5, 4) * 0.3, 0.88 - (y - 0.5) * 0.2]);
  }),
  rubber: () => once('p-rubber', () => { // black rubber with dried mud caught in it
    const P = periodic(61), h = field((u, v) => 0.5 + P.fbm(u, v, 14, 14, 5) * 0.55);
    return pack(h, 1.4, (y, ao, u, v) => [0.8 + smooth(0.02, 0.34, P.fbm(u, v, 5, 5, 4)) * 1.1, 0.72 + smooth(0, 0.3, P.fbm(u, v, 5, 5, 4)) * 0.26]);
  }),
  metal: () => once('p-metal', () => {
    const P = periodic(71), r = rng(72), h = field((u, v) => 0.6 + P.n(u * 6, v * 200, 6, 200) * 0.1);
    for (let i = 0; i < 260; i++) { let x = r() * SIZE, y = r() * SIZE; const a = r() * 6.28, L = 10 + r() * 70; for (let s = 0; s < L; s++) h[wrap((y += Math.sin(a)) | 0) * SIZE + wrap((x += Math.cos(a)) | 0)] = 0.35; }
    return pack(h, 0.8, (y, ao, u, v) => { const g = smooth(0.05, 0.35, P.fbm(u, v, 4, 4, 5)); return [1.04 - g * 0.32, 0.26 + g * 0.42 + (y < 0.45 ? 0.15 : 0)]; });
  }),
};

// Give a material without UVs a triplanar PBR surface.
// scale: repeats per metre, depth: relief in metres, s0/s1: strength where the vertex mask is 0/1
export function surface(mat, tex, { scale = 1, depth = 0.01, s0 = 1, s1 = 1, grain = false } = {}) {
  if (lite) return simple(mat);
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { pTex: { value: tex }, pK: { value: new THREE.Vector4(scale, depth, s0, s1) } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float mask;\nvarying vec3 pPos; varying vec3 pNor; varying float pMask;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        pPos = position; pNor = normal; pMask = mask;
        #ifdef USE_INSTANCING
          vec3 pS = vec3( length( instanceMatrix[0].xyz ), length( instanceMatrix[1].xyz ), length( instanceMatrix[2].xyz ) );
          pPos *= pS;
          ${grain ? 'if ( pS.y > pS.x && pS.y > pS.z ) { pPos = pPos.yxz; pNor = pNor.yxz; } else if ( pS.z > pS.x ) { pPos = pPos.zyx; pNor = pNor.zyx; }' : ''}
          pPos += fract( instanceMatrix[3].xyz * 7.31 ) * 3.0;
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D pTex; uniform vec4 pK; varying vec3 pPos; varying vec3 pNor; varying float pMask;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 pW = pow( abs( normalize( pNor ) ), vec3( 4.0 ) ); pW /= pW.x + pW.y + pW.z;
        vec3 pQ = pPos * pK.x;
        vec4 pD = texture2D( pTex, pQ.zy ) * pW.x + texture2D( pTex, pQ.xz ) * pW.y + texture2D( pTex, pQ.xy ) * pW.z;
        float pS = mix( pK.z, pK.w, pMask );
        diffuseColor.rgb *= mix( 1.0, pD.r * 1.99, pS );`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( roughness, clamp( pD.g, 0.05, 1.0 ), pS );')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float pH = pD.a * pK.y * pS; vec2 pG = vec2( dFdx( pH ), dFdy( pH ) );
          vec3 sX = dFdx( - vViewPosition ), sY = dFdy( - vViewPosition ), r1 = cross( sY, normal ), r2 = cross( normal, sX );
          float det = dot( sX, r1 ) * faceDirection;
          normal = normalize( abs( det ) * normal - sign( det ) * ( pG.x * r1 + pG.y * r2 ) );
        }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float pAO = mix( 1.0, pD.b, pS * 0.8 ); reflectedLight.indirectDiffuse *= pAO; reflectedLight.indirectSpecular *= pAO; }`);
  };
  mat.customProgramCacheKey = () => 'pbr-surface-' + grain;
  return mat;
}

// Trail, vegetation and rock layers, mixed by height so stones poke through the grass
export function groundMaterial(snow, paved) {
  if (lite) {
    const D = paved ? ground.cobble() : ground.dirt(), G = snow ? ground.snow() : ground.grass(), m = new THREE.MeshLambertMaterial({ vertexColors: true });
    if (flatOn) return flatGround(G.a, D.a, snow, paved);
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { dA: { value: D.a }, gA: { value: G.a } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 splat; varying vec2 gU; varying vec2 gS;').replace('#include <begin_vertex>', '#include <begin_vertex>\ngU = position.xz; gS = splat;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D dA, gA; varying vec2 gU; varying vec2 gS;')
        .replace('#include <map_fragment>', `
          vec3 gC = mix( texture2D( gA, gU / ${snow ? '4.5' : '1.7'} ).rgb, texture2D( dA, gU / ${paved ? '1.9' : '2.6'} ).rgb, smoothstep( 0.35, 0.65, gS.x ) );
          diffuseColor.rgb *= mix( gC * 1.55, vec3( 0.8 ), gS.y );`);
    };
    m.customProgramCacheKey = () => 'lite-ground-' + snow + paved;
    return m;
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const D = paved ? ground.cobble() : ground.dirt(), G = snow ? ground.snow() : ground.grass(), K = ground.rock();
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { dA: { value: D.a }, dN: { value: D.n }, gA: { value: G.a }, gN: { value: G.n }, kA: { value: K.a }, kN: { value: K.n } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 splat;\nvarying vec3 gP; varying vec3 gW; varying vec2 gS;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ngP = position; gW = normal; gS = splat;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D dA, dN, gA, gN, kA, kN; varying vec3 gP; varying vec3 gW; varying vec2 gS;')
      .replace('#include <map_fragment>', `
        vec3 wN = normalize( gW );
        vec2 u1 = gP.xz / ${paved ? '1.9' : '2.6'}, u2 = gP.xz / ${snow ? '4.5' : '1.7'}, u3 = gP.xz / 5.0, u4 = gP.zy / 5.0;
        float side = smoothstep( 0.25, 0.6, abs( wN.x ) );
        vec4 a1 = texture2D( dA, u1 ), n1 = texture2D( dN, u1 ), a2 = texture2D( gA, u2 ), n2 = texture2D( gN, u2 );
        vec4 a3 = texture2D( kA, u3 ), n3 = texture2D( kN, u3 ), a4 = texture2D( kA, u4 ), n4 = texture2D( kN, u4 );
        vec3 w = vec3( gS.x, max( 0.0, 1.0 - gS.x - gS.y ), gS.y );
        vec3 hh = w + vec3( n1.a, n2.a, mix( n3.a, n4.a, side ) ) * 0.55 * step( 0.001, w );
        w = max( hh - max( hh.x, max( hh.y, hh.z ) ) + 0.22, 0.0 ) * step( 0.001, w ); w /= w.x + w.y + w.z;
        vec4 gC = a1 * w.x + a2 * w.y + mix( a3, a4, side ) * w.z;
        // Large-scale variation hides the tiling
        float big = texture2D( dN, gP.xz / 23.0 ).a - 0.45, big2 = texture2D( kN, gP.zx / 61.0 ).a - 0.5;
        diffuseColor.rgb *= gC.rgb * 1.72 * ( 1.0 + big * 0.55 + big2 * 0.3 );
        float damp = smoothstep( 0.02, 0.2, big2 ) * w.x; // moist earth is darker and shinier
        diffuseColor.rgb *= 1.0 - damp * 0.2;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( gC.a - damp * 0.3, 0.05, 1.0 );')
      .replace('#include <normal_fragment_maps>', `{
          vec2 t1 = n1.xy * 2.0 - 1.0, t2 = n2.xy * 2.0 - 1.0, t3 = n3.xy * 2.0 - 1.0, t4 = n4.xy * 2.0 - 1.0;
          vec2 flat2 = t1 * w.x + t2 * w.y + t3 * w.z * ( 1.0 - side ); vec2 up = t4 * w.z * side;
          normal = normalize( ( viewMatrix * vec4( normalize( wN + vec3( flat2.x, up.y, flat2.y + up.x ) * 1.15 ), 0.0 ) ).xyz );
        }`)
      .replace('#include <aomap_fragment>', '{ float gAO = n1.b * w.x + n2.b * w.y + mix( n3.b, n4.b, side ) * w.z; reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO; }');
  };
  mat.customProgramCacheKey = () => 'pbr-ground-' + snow + paved;
  return mat;
}
