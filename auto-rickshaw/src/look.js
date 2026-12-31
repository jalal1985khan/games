// The rich picture for phones and laptops: painted PBR surfaces, wet road with a mirror image, sunlit haze and a film-like colour grade.
// TVs keep the plain materials in models.js. Everything is one small shader, so a cheap phone can draw it.
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- surfaces: every layer holds [tint, roughness, normal x, normal y], painted from one height field
const N = 256;
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(u, v, f, g, s) { // repeats, so the picture tiles
  const x = u * f, y = v * g, xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), h = (i, j) => hash((((xi + i) % f) + f) % f, (((yi + j) % g) + g) % g, s);
  return lerp(lerp(h(0, 0), h(1, 0), p), lerp(h(0, 1), h(1, 1), p), q);
}
const fbm = (u, v, f, g, s, o = 4) => { let t = 0, k = 0.5, n = 0; for (let i = 0; i < o; i++) { t += k * noise(u, v, f, g, s + i); n += k; f *= 2; g *= 2; k *= 0.5; } return t / n; };
function cells(u, v, f, s) { const x = u * f, y = v * f, xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = (((xi + i) % f) + f) % f, cy = (((yi + j) % f) + f) % f, d = Math.hypot(xi + i + hash(cx, cy, s) - x, yi + j + hash(cx, cy, s + 9) - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [a, b - a]; }
// name: [height(u, v), strength of the bumps, (height, u, v) => [tint, roughness]]
const LAYERS = [
  [(u, v) => fbm(u, v, 4, 4, 1), 0.5, (h, u, v) => [0.95 + h * 0.1, 0.42 + fbm(u, v, 6, 6, 5) * 0.16]], // paint
  [(u, v) => { const crack = smooth(0.0, 0.035, cells(u, v, 3, 21)[1] + fbm(u, v, 16, 16, 3) * 0.05 - 0.02); return fbm(u, v, 24, 24, 2, 3) * 0.35 + 0.65 * lerp(0.75, 1, crack); }, 2, (h, u, v) => [0.7 + 0.3 * smooth(0.3, 0.62, fbm(u, v, 16, 2, 7)) + (fbm(u, v, 5, 5, 8) - 0.5) * 0.3 + (h - 0.8) * 0.5, 0.55]], // old plaster with rain streaks
  [(u, v) => 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 8) + fbm(u, v, 8, 8, 4) * 0.12, 1.6, (h, u, v) => [0.72 + h * 0.3 - smooth(0.6, 0.8, fbm(u, v, 5, 3, 6)) * 0.25, 0.38 + fbm(u, v, 9, 9, 6) * 0.25]], // ribbed shutter
  [(u, v) => { const [a, e] = cells(u, v, 13, 31); return (1 - a) * 0.8 + smooth(0, 0.2, e) * 0.3; }, 3, (h, u, v) => [0.42 + h * 0.6 + (fbm(u, v, 6, 6, 9) - 0.5) * 0.4, 0.5]], // leaves
  [(u, v) => fbm(u, v, 26, 3, 11) * 0.7 + fbm(u, v, 40, 8, 12) * 0.3, 2.6, (h) => [0.62 + h * 0.7, 0.55]], // wood and bark
  [(u, v) => { const [a] = cells(u, v, 34, 41); return 0.55 * smooth(0.65, 0.1, a) + 0.45 * fbm(u, v, 40, 40, 13, 2); }, 0.55, (h, u, v) => [0.74 + h * 0.5 + (fbm(u, v, 3, 3, 14) - 0.5) * 0.35 - (1 - smooth(0, 0.03, cells(u, v, 2, 47)[1] + fbm(u, v, 20, 20, 15) * 0.03)) * 0.18, 0.5]], // asphalt
  [(u, v) => { const y = v * 4, x = u * 2 + (Math.floor(y) % 2) * 0.5, a = Math.abs((x % 1) - 0.5) * 2, b = Math.abs((y % 1) - 0.5) * 2; return Math.min(smooth(1, 0.94, a), smooth(1, 0.88, b)) * 0.8 + fbm(u, v, 30, 30, 16, 2) * 0.2; }, 2.4, (h, u, v) => [0.55 + h * 0.4 + (hash(Math.floor((u * 2 + (Math.floor(v * 4) % 2) * 0.5) % 2), Math.floor(v * 4), 3) - 0.5) * 0.22, 0.52]], // paving
  [(u, v) => fbm(u, v, 5, 5, 51, 5), 1, (h, u, v) => [h, fbm(u, v, 9, 9, 61, 4)]], // soft noise: puddles and clouds
];
function paint() {
  const D = new Uint8Array(N * N * 4 * LAYERS.length), h = new Float32Array(N * N), at = (x, y) => h[((y + N) % N) * N + ((x + N) % N)];
  LAYERS.forEach(([f, bump, shade], l) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = f(x / N, y / N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (l * N * N + y * N + x) * 4, [t, r] = shade(at(x, y), x / N, y / N); D[i] = clamp(t * 128 * (l === 7 ? 1.99 : 1), 0, 255); D[i + 1] = clamp(r * 255, 0, 255); D[i + 2] = clamp(127.5 + (at(x - 1, y) - at(x + 1, y)) * bump * 127, 0, 255); D[i + 3] = clamp(127.5 + (at(x, y - 1) - at(x, y + 1)) * bump * 127, 0, 255); }
  });
  const t = new THREE.DataArrayTexture(D, N, N, LAYERS.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}
// What things are made of: [layer, repeats per metre, roughness, metal, own light]
export const SURF = {
  paint: [0, 0.7, 0.3, 0, 0], body: [0, 0.7, 0.16, 0, 0], metal: [0, 1.5, 0.3, 0.9, 0], coin: [0, 1, 0.22, 0.75, 0.12], chrome: [0, 1, 0.1, 1, 0], glass: [0, 0.2, 0.03, 0.25, 0], rubber: [0, 2, 0.75, 0, 0], cloth: [0, 2, 0.85, 0, 0], skin: [0, 2, 0.6, 0, 0], matt: [0, 1, 0.8, 0, 0],
  wall: [1, 0.25, 0.85, 0, 0], shutter: [2, 0.8, 0.45, 0.35, 0], leaf: [3, 0.9, 0.7, 0, 0], wood: [4, 0.9, 0.75, 0, 0], road: [5, 2 / 3, 0.75, 0, 0], pave: [6, 0.5, 0.75, 0, 0], glow: [0, 1, 0.5, 0, 1.6], lamp: [0, 1, 0.3, 0, 0.5],
};

// ---------- light, shared by every shader
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const SUN = v3(-0.45, 0.8, -0.5).normalize(); // also decides where the house shadows fall
export const U = {
  tex: { value: null }, mirror: { value: null }, wet: { value: 1 }, view: { value: new THREE.Vector2(1, 1) }, time: { value: 0 }, travel: { value: 0 },
  sunDir: { value: SUN }, glowDir: { value: v3(-0.2, 0.2, -0.95).normalize() }, sunCol: { value: new THREE.Color() }, top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, amb: { value: new THREE.Color() }, bend: null,
};
const COMMON = /* glsl */ `
precision mediump sampler2DArray;
uniform sampler2DArray tex; uniform vec3 sunDir, glowDir, sunCol, top, low, amb; uniform float time, travel;
vec3 haze(vec3 d) { float g = max(dot(d, glowDir), 0.); g *= g; return low * .8 + sunCol * (.08 * g + .22 * g * g * g * g); }
vec3 air(vec3 d) { return mix(haze(d), top, smoothstep(-.02, .55, d.y)); }
// Light through haze that is thickest near the ground, solved along the whole line of sight
float murk(vec3 p, vec3 c, float L) {
  float dy = p.y - c.y, k = .22, a = abs(dy) < .01 ? .01 : dy, w = travel - p.z;
  float drift = 1. + .3 * sin(p.x * .21 + w * .06 + time * .35) + .22 * sin(w * .13 - p.x * .1 - time * .25);
  float ground = exp(-k * c.y) * (1. - exp(-k * a)) / (k * a) * L * .0044 * drift, all = L * .0014;
  return max(1. - exp(-ground - all), smoothstep(140., 200., L));
}`;
const VERT = /* glsl */ `
${COMMON}
attribute vec4 surf; uniform vec2 bend; uniform float flip;
varying vec3 vP; varying mediump vec3 vN, vC; varying vec2 vU; varying mediump vec4 vS, vF;
#ifdef MAP
varying vec2 vM;
#endif
void main() {
  vec4 p = vec4(position, 1.); vec3 n = normal; vC = vec3(1.);
#ifdef USE_COLOR
  vC = color.rgb;
#endif
#ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
#endif
#ifdef USE_INSTANCING_COLOR
  vC *= instanceColor;
#endif
  p = modelMatrix * p; vP = p.xyz; vN = mat3(modelMatrix) * n; vU = uv; vS = surf * vec4(1., .01, .01, .02); // packed in models.js
#ifdef MAP
  vM = uv; vU = uv * 3.;
#endif
  vec3 e = p.xyz - cameraPosition; float L = length(e), f = murk(p.xyz, cameraPosition, L); vF = vec4(haze(e / L) * f, 1. - f); // the haze is worked out at the corners: smooth enough and far cheaper
  vec4 mv = viewMatrix * vec4(p.x, p.y * flip, p.z, 1.); float q = mv.z * mv.z; mv.y -= q * bend.y; mv.x += q * bend.x; gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
${COMMON}
varying vec3 vP; varying mediump vec3 vN, vC; varying vec2 vU; varying mediump vec4 vS, vF;
#ifdef MAP
uniform mediump sampler2D map; varying vec2 vM;
#endif
#ifdef LAND
uniform mediump sampler2D mirror; uniform vec2 view; uniform float wet;
#endif
void main() {
  mediump vec3 n = normalize(vN), alb = vC, sc = sunCol, am = amb, sd = sunDir;
#ifdef MAP
  alb = texture2D(map, vM).rgb;
#endif
#ifdef MIRROR
  // The mirror image is small and soft, so plain light is enough
  mediump vec3 c = alb * (max(dot(n, sd), 0.) * sc + am * (.75 + .35 * n.y) + vS.w) * vF.a + vF.rgb;
  gl_FragColor = vec4(sqrt(clamp(c * .5, 0., 1.)), 1.);
#else
  mediump vec4 t = texture(tex, vec3(vU, floor(vS.x + .5))); alb *= t.r * 2.;
  vec3 e = vP - cameraPosition; float L = length(e); mediump vec3 v = e / L; mediump float near = 1. - smoothstep(15., 45., L);
  mediump float rough = clamp(vS.y + (t.g - .5) * .5, .04, 1.), metal = vS.z, occ = .5 + .5 * clamp(vP.y * .8 + .1, 0., 1.);
#ifdef LAND
  mediump vec2 dn = (t.ba - .5) * near; mediump float puddle = 0.; occ = 1.;
  if (vS.w < -.5) { // road: puddles lie in the hollows and the rest is damp
    mediump float w = texture(tex, vec3(vP.x / 24., vU.y / 32., 7.)).r, damp = smoothstep(.36, .56, w) * wet; puddle = smoothstep(.53, .6, w) * wet;
    alb *= 1. - .5 * damp; rough = mix(rough, .38, damp); rough = mix(rough, .04, puddle); dn *= 1. - puddle * .94;
  }
  if (n.y > .5) n = normalize(vec3(dn.x, 1., -dn.y));
#else
  if (near > 0.) { // bumps without stored tangents: the slope of the picture on the screen gives the directions
    vec3 px = dFdx(vP), py = dFdy(vP), N = n; vec2 ux = dFdx(vU), uy = dFdy(vU); vec3 a = cross(py, N), b = cross(N, px), T = a * ux.x + b * uy.x, B = a * ux.y + b * uy.y; float m = max(dot(T, T), dot(B, B));
    if (m > 0.) n = normalize(N + (T * (t.b - .5) + B * (t.a - .5)) * inversesqrt(m) * near * 1.3);
  }
#endif
  mediump float ndv = -dot(n, v); if (ndv < 0.) { n = normalize(n + v * ndv * 1.02); ndv = .01; }
  mediump float ndl = max(dot(n, sd), 0.);
  mediump vec3 sky = am * (.72 + .42 * n.y) + low * .1 * max(n.z, 0.); // light from the sky, the street and the open road behind
  mediump vec3 c = alb * (1. - metal) * (ndl * sc * (.6 + .4 * occ) + sky * occ);
  if (rough < .7) { // shine
    mediump vec3 f0 = mix(vec3(.04), alb, metal), r = reflect(v, n); mediump float k = 1. - ndv, k2 = k * k; mediump vec3 fres = f0 + (max(vec3(1. - rough), f0) - f0) * k2 * k2 * k;
    mediump vec3 env = mix(low * .28 + .025, mix(low * .85, top, smoothstep(0., .55, abs(r.y))), smoothstep(-.05, .3 + rough * .4, r.y)); env = mix(env, sky, rough);
#ifdef LAND
    if (wet > 0. && vS.w < -.5) { vec2 s = gl_FragCoord.xy / view + vec2(n.x, n.z * .6) * (.12 - .1 * puddle); mediump vec4 m = texture2D(mirror, s, rough * 5.); env = mix(env, m.rgb * m.rgb * 2., m.a); fres += puddle * .13 + .02; }
#endif
    vec3 h = normalize(sunDir - v); float a2 = rough * rough; a2 = max(a2 * a2, .0004); float nh = max(dot(n, h), 0.), q = nh * nh * (a2 - 1.) + 1.;
    c += fres * (min(a2 / (q * q) * ndl * .35, 5.) * sc + env * occ) * smoothstep(.7, .5, rough);
  }
  c = (c + vC * max(vS.w, 0.)) * vF.a + vF.rgb;
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
#endif
}`;
const shader = (o) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, vertexColors: true, ...o, uniforms: { ...U, flip: { value: 1 }, ...o.uniforms } });
const glass = (frag, vert, o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: `${COMMON} uniform vec2 bend; varying float vL, vF; varying vec2 vU; ${vert}
void main() { vec4 p = vec4(position, 1.);
#ifdef USE_INSTANCING
  p = instanceMatrix * p;
#endif
  p = modelMatrix * p; vL = length(p.xyz - cameraPosition); vF = murk(p.xyz, cameraPosition, vL); vU = pick(); vec4 mv = viewMatrix * p; float q = mv.z * mv.z; mv.y -= q * bend.y; mv.x += q * bend.x; gl_Position = projectionMatrix * mv; }`, fragmentShader: `${COMMON}
varying float vL, vF; varying vec2 vU;
void main() { float L = vL, f = vF; ${frag} }`, ...o });

// The mirror image: the city drawn upside down below the road, small and soft
const MIRROR = 0.27; // share of the picture's size
export class Mirror {
  constructor() { this.mat = shader({ defines: { MIRROR: 1 }, side: THREE.DoubleSide, uniforms: { flip: { value: -1 } } }); this.rt = new THREE.WebGLRenderTarget(2, 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); U.mirror.value = this.rt.texture; }
  size(w, h) { U.view.value.set(w, h); this.rt.setSize(Math.max(8, Math.round(w * MIRROR)), Math.max(8, Math.round(h * MIRROR))); }
  draw(renderer, scene, cam) {
    if (!U.wet.value) return; const far = cam.far; cam.far = 62; cam.updateProjectionMatrix(); cam.layers.set(0); scene.overrideMaterial = this.mat; renderer.setClearColor(0, 0); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, cam);
    renderer.setRenderTarget(null); scene.overrideMaterial = null; cam.layers.enable(1); cam.far = far; cam.updateProjectionMatrix();
  }
}
export const HIDDEN = 1; // things on this layer are not in the mirror image

export function rich(bend) {
  U.bend = bend; U.tex.value = paint(); const lift = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };
  const soft = `float a = 1. - smoothstep(.25, 1., length(vU)); gl_FragColor = vec4(low * .02, a * .62 * (1. - f));`;
  return {
    solid: shader({}), both: shader({ side: THREE.DoubleSide }), land: shader({ defines: { LAND: 1 } }), map: (t) => shader({ defines: { MAP: 1 }, uniforms: { map: { value: t } } }),
    shade: glass(soft, 'vec2 pick() { return position.xz; }', lift), // under vehicles
    cast: glass('gl_FragColor = vec4(top * .012, .5 * (1. - f));', 'vec2 pick() { return uv; }', lift), // shadows of the houses
    ray: glass('float a = sin(vU.x * 3.1416); a *= a * smoothstep(0., .35, vU.y) * smoothstep(1., .55, vU.y) * smoothstep(6., 22., L) * smoothstep(90., 50., L); gl_FragColor = vec4(sunCol * a * .06, 1.);', 'vec2 pick() { return uv; }', { blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  };
}
export function skyDome() {
  return new THREE.Mesh(new THREE.SphereGeometry(380, 20, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `${COMMON}
varying vec3 d;
void main() {
  vec3 v = normalize(d), c = air(v); float g = max(dot(v, glowDir), 0.);
  vec2 q = v.xz / (max(v.y, 0.) + .16) * .2; float n = texture(tex, vec3(q + time * .0012, 7.), 1.).r * .65 + texture(tex, vec3(q * 2.7 - time * .002, 7.), 1.).g * .35;
  float k = smoothstep(.5, .72, n) * smoothstep(.03, .2, v.y); c = mix(c, low * 1.05 + sunCol * (.12 + .3 * pow(g, 6.)), k * .8);
  c += sunCol * (smoothstep(.9985, .9994, g) * 2. + pow(g, 60.) * .35);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` }));
}

// ---------- colour grade: film curve, cool shadows, warm light, richer dull colours. It runs inside each material, so there is no extra pass.
export function grade(renderer, short = false) {
  const a = THREE.ShaderChunk.tonemapping_pars_fragment, b = a.replace(/vec3 CustomToneMapping\(\s*vec3 color\s*\)\s*\{[^}]*\}/, short ? /* glsl */ `vec3 CustomToneMapping(vec3 color) { // a TV: contrast, warm light and cool shade in a few sums
  vec3 g = sqrt(clamp(color, 0., 1.)); float l = dot(g, vec3(.3, .59, .11)); g = mix(vec3(l), g, 1.1); g = mix(g, g * g * (3. - 2. * g), .38) * mix(vec3(.94, .99, 1.07), vec3(1.03, 1., .96), l); return g * g; }` : /* glsl */ `vec3 CustomToneMapping(vec3 color) {
  vec3 x = max(color * toneMappingExposure, 0.); float l = max(dot(x, vec3(.2126, .7152, .0722)), 1e-4), t = (l * (2.51 * l + .03)) / (l * (2.43 * l + .59) + .14);
  vec3 p = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), c = clamp(mix(x * t / l, p, .65), 0., 1.); float g = dot(c, vec3(.2126, .7152, .0722));
  c *= mix(vec3(.9, .99, 1.1), vec3(1.05, 1., .93), smoothstep(.02, .5, g)); c = mix(c, c * c * (3. - 2. * c), .45); float s = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  return clamp(mix(vec3(g), c, 1. + .38 * (1. - s)), 0., 1.); }`);
  THREE.ShaderChunk.tonemapping_pars_fragment = b; renderer.toneMapping = a === b ? THREE.ACESFilmicToneMapping : THREE.CustomToneMapping; renderer.toneMappingExposure = 1;
}
