// Shadows painted into the ground colours, for devices without real-time shadows. Costs nothing while riding.
import { clamp, smooth } from './noise.js';

// How dark a spot is (0 to 1), `dx, dz` metres away from the foot of a thing `s` in size. `sun` points to the sun
export function shadeAt(kind, s, dx, dz, sun) {
  const flat = Math.hypot(sun.x, sun.z), ux = -sun.x / flat, uz = -sun.z / flat, run = flat / sun.y;
  const along = dx * ux + dz * uz, side = Math.abs(dx * uz - dz * ux);
  if (kind === 'tree') { // a cone's shadow, starting at the trunk
    const h = along / run / s, w = h < 0 ? 0.5 : h < 1 ? 0.5 + h * 1.2 : 1.8 * (1 - (h - 1) / 7.6), foot = 1 - smooth(0.3, 1.5, Math.hypot(dx, dz) / s);
    return Math.max(h > -0.2 && h < 8.6 ? clamp((w * s - side) / 0.7 + 0.5, 0, 1) * (1 - 0.35 * clamp(h / 8.6, 0, 1)) : 0, foot * 0.8);
  }
  return (1 - smooth(0.75, 1.55, Math.hypot(along - 0.35 * s, side) / s)) * 0.85;
}
