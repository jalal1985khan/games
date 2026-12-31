// Colour and depth for all the Appu Appi games. Done while each point is drawn, so it costs next to nothing, on a TV too.
import * as THREE from 'three';
export function grade(renderer) {
  const a = THREE.ShaderChunk.tonemapping_pars_fragment, b = a.replace(/vec3 CustomToneMapping\(\s*vec3 color\s*\)\s*\{[^}]*\}/, /* glsl */ `vec3 CustomToneMapping( vec3 color ) {
  vec3 x = max( color * toneMappingExposure, 0. ); float l = dot( x, vec3( .2126, .7152, .0722 ) );
  x = max( mix( vec3( l ), x, 1.05 ), 0. );                                   // richer colours
  x *= mix( vec3( .93, .98, 1.09 ), vec3( 1.05, .985, .95 ), smoothstep( .02, .6, l ) ); // cool shade, warm light
  vec3 g = sqrt( x ); g = mix( g, g * g * ( 3. - 2. * g ), .34 * step( g, vec3( 1. ) ) ); // deeper darks, clearer lights
  g = mix( g, 1. - .14 * exp( - ( g - .86 ) / .14 ), step( .86, g ) );         // very bright parts roll off softly
  return g * g; }`);
  if (a === b) { renderer.toneMapping = THREE.NoToneMapping; return; } // three.js changed: plain colours
  THREE.ShaderChunk.tonemapping_pars_fragment = b; renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1;
}
