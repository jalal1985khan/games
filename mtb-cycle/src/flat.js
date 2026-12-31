// TV look: light, colour grade and fog are worked out per corner instead of per pixel.
// A weak TV chip draws a million pixels but only a hundred thousand corners, so this is far cheaper, and it looks the same.
import * as THREE from 'three';
import { GRADE } from './grade.js';
import { shadeAt } from './bake.js';

export let flatOn = false; export const setFlat = (v) => { flatOn = v; };
const C = (h) => new THREE.Color(h), srgb = (c) => { const o = {}; c.getRGB(o, THREE.SRGBColorSpace); return new THREE.Vector3(o.r, o.g, o.b); };
const L = { fSun: { value: new THREE.Vector3(0, 1, 0) }, fSunC: { value: C('#fff') }, fSky: { value: C('#fff') }, fGround: { value: C('#fff') }, fFog: { value: new THREE.Vector3() }, fGlow: { value: new THREE.Vector3() }, fDens: { value: 0.0016 }, fTime: { value: 0 } };

// Same strengths as the lights in world.js, divided by pi as three.js does
export function setLight(pal, sunDir, sun, sky, ground, density) {
  L.fSun.value.copy(sunDir); L.fSunC.value.copy(sun).multiplyScalar(4.1 / Math.PI); L.fSky.value.copy(sky).multiplyScalar(1.75 / Math.PI); L.fGround.value.copy(ground).multiplyScalar(1.75 / Math.PI);
  L.fFog.value.copy(srgb(C(pal.fog))); L.fGlow.value.copy(srgb(C(pal.fog).lerp(C(pal.sun), 0.6))); L.fDens.value = density;
}
export const setTime = (t) => { L.fTime.value = t; };

const HEAD = /* glsl */ `
uniform vec3 fSun, fSunC, fSky, fGround, fFog, fGlow; uniform float fDens, fTime;
${GRADE.replace('CustomToneMapping', 'fGrade').replace('toneMappingExposure', '1.02')}
vec3 toScreen( vec3 c ) { c = fGrade( c ); return mix( c * 12.92, 1.055 * pow( max( c, vec3( 0.0 ) ), vec3( 0.41666 ) ) - 0.055, step( 0.0031308, c ) ); }`;

// Takes the settings of an ordinary material and returns the cheap twin
export function flatLit(from, { leaf = false, unlit = false, fog = !unlit } = {}) {
  return new THREE.ShaderMaterial({
    vertexColors: !!from.vertexColors, side: from.side ?? THREE.FrontSide,
    uniforms: { ...L, fCol: { value: from.color || C('#fff') } },
    vertexShader: `${HEAD}
      uniform vec3 fCol; varying vec3 vC;
      void main() {
        vec3 c = fCol, n = normal; vec4 p = vec4( position, 1.0 );
        #ifdef USE_COLOR
          c *= color;
        #endif
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3( instanceMatrix ) * n;
        #endif
        #ifdef USE_INSTANCING_COLOR
          c *= instanceColor;
        #endif
        p = modelMatrix * p;
        ${leaf ? 'float up = max( position.y, 0.0 ); p.xz += vec2( 0.9, 0.5 ) * sin( fTime * 1.7 + p.x * 0.35 + p.z * 0.23 ) * min( up * up * 0.004 + up * 0.012, 0.16 );' : ''}
        ${unlit ? '' : `n = normalize( mat3( modelMatrix ) * n ); float d = dot( n, fSun );
        ${leaf ? 'd = max( d, 0.0 ) * 0.72 + ( d * 0.5 + 0.5 ) * 0.3; // light passes through leaves' : 'd = max( d, 0.0 );'}
        c *= fSunC * d + mix( fGround, fSky, n.y * 0.5 + 0.5 );`}
        vec4 v = viewMatrix * p; gl_Position = projectionMatrix * v;
        vC = toScreen( c );
        ${fog ? 'float k = 1.0 - exp( - fDens * fDens * v.z * v.z ), g = max( dot( normalize( p.xyz - cameraPosition ), fSun ), 0.0 ); vC = mix( vC, mix( fFog, fGlow, g * g * 0.8 ), k );' : ''}
      }`,
    fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4( vC, 1.0 ); }',
  });
}

export function flatGround(grassTex, dirtTex, snow, paved) {
  return new THREE.ShaderMaterial({
    vertexColors: true, uniforms: { ...L, dA: { value: dirtTex }, gA: { value: grassTex } },
    vertexShader: `${HEAD}
      attribute vec2 splat; varying vec3 vC, vF; varying vec2 gU, gS;
      void main() {
        vec4 p = modelMatrix * vec4( position, 1.0 ), v = viewMatrix * p; gl_Position = projectionMatrix * v;
        vec3 c = toScreen( color * ( fSunC * max( dot( normal, fSun ), 0.0 ) + mix( fGround, fSky, normal.y * 0.5 + 0.5 ) ) );
        float k = 1.0 - exp( - fDens * fDens * v.z * v.z ), g = max( dot( normalize( p.xyz - cameraPosition ), fSun ), 0.0 );
        vC = c * ( 1.0 - k ); vF = mix( fFog, fGlow, g * g * 0.8 ) * k; gU = position.xz; gS = splat;
      }`,
    fragmentShader: `uniform sampler2D dA, gA; varying vec3 vC, vF; varying vec2 gU, gS;
      void main() {
        vec3 t = mix( texture2D( gA, gU / ${snow ? '4.5' : '1.7'} ).rgb, texture2D( dA, gU / ${paved ? '1.9' : '2.6'} ).rgb, smoothstep( 0.35, 0.65, gS.x ) );
        gl_FragColor = vec4( vC * mix( min( sqrt( t * 1.5 ), vec3( 1.12 ) ) * 0.8 + 0.17, vec3( 0.9 ), gS.y ) + vF, 1.0 );
      }`,
  });
}

// The sky is one smooth gradient, so its corners are enough. The sun is a small glowing picture on top
export function flatSky(pal, sunDir) {
  return new THREE.Mesh(new THREE.SphereGeometry(3600, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...L, top: { value: C(pal.skyTop) }, low: { value: C(pal.skyLow) }, sc: { value: C(pal.sun) } },
    vertexShader: `${HEAD} uniform vec3 top, low, sc; varying vec3 vC;
      void main() { vec3 n = normalize( position ); float s = max( dot( n, fSun ), 0.0 );
        vC = toScreen( mix( low, top, pow( smoothstep( 0.0, 0.62, clamp( n.y, 0.0, 1.0 ) ), 0.62 ) ) + sc * ( pow( s, 10.0 ) * 0.16 + pow( s, 60.0 ) * 0.35 ) );
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4( vC, 1.0 ); }',
  }));
}
export { shadeAt };
