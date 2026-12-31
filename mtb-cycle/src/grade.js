import * as THREE from 'three';

// Colour grade, applied inside every material's tone-mapping step.
// No extra render pass, so it costs almost nothing on phones.
export const GRADE = /* glsl */ `
vec3 CustomToneMapping( vec3 color ) {
  vec3 x = max( color * toneMappingExposure, 0.0 );
  // Filmic curve, half per channel and half on luminance, so bright colours keep their hue
  float l = max( dot( x, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-4 );
  vec3 perChannel = ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 );
  float tl = ( l * ( 2.51 * l + 0.03 ) ) / ( l * ( 2.43 * l + 0.59 ) + 0.14 );
  vec3 c = clamp( mix( x * tl / l, perChannel, 0.6 ), 0.0, 1.0 );
  float g = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  // Split tone: cool shadows, warm sunlight
  c *= mix( vec3( 0.93, 1.0, 1.07 ), vec3( 1.045, 1.0, 0.94 ), smoothstep( 0.02, 0.45, g ) );
  // Vibrance: lifts dull colours more than already strong ones
  float sat = max( c.r, max( c.g, c.b ) ) - min( c.r, min( c.g, c.b ) );
  c = mix( vec3( g ), c, 1.0 + 0.34 * ( 1.0 - sat ) );
  return clamp( c, 0.0, 1.0 );
}`;

export function installGrade(renderer) {
  const chunk = THREE.ShaderChunk.tonemapping_pars_fragment;
  const out = chunk.replace(/vec3 CustomToneMapping\(\s*vec3 color\s*\)\s*\{[^}]*\}/, GRADE);
  if (out === chunk) { renderer.toneMapping = THREE.ACESFilmicToneMapping; return; } // three.js changed: fall back
  THREE.ShaderChunk.tonemapping_pars_fragment = out;
  renderer.toneMapping = THREE.CustomToneMapping;
}
