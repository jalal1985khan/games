// TVs: a slow processor spends more time asking for a drawing than the graphics chip spends drawing it.
// A pool holds every copy of one model on the track, but sends only the stretches in sight, all in one go.
import * as THREE from 'three';

export class Pool {
  // stretches: [{ a, b, m: Float32Array of 4x4 matrices, c: Float32Array of colours }]
  constructor(geo, mat, stretches) {
    const most = stretches.reduce((n, s) => n + s.m.length / 16, 0);
    this.list = stretches; this.on = new Uint8Array(stretches.length);
    this.im = new THREE.InstancedMesh(geo, mat, most);
    this.im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
    this.im.frustumCulled = false; this.im.count = 0; this.im.visible = false; this.im.userData.pool = true;
  }
  // test(stretch) says whether it is in sight. Copies again only when that answer changes.
  show(test) {
    let changed = false;
    this.list.forEach((s, i) => { const v = test(s) ? 1 : 0; if (v !== this.on[i]) { this.on[i] = v; changed = true; } });
    if (!changed) return;
    const { instanceMatrix: M, instanceColor: K } = this.im; let n = 0;
    this.list.forEach((s, i) => { if (this.on[i]) { M.array.set(s.m, n * 16); K.array.set(s.c, n * 3); n += s.m.length / 16; } });
    this.im.count = n; this.im.visible = n > 0;
    for (const [q, z] of [[M, 16], [K, 3]]) { q.clearUpdateRanges(); q.addUpdateRange(0, n * z); q.needsUpdate = true; }
  }
}

// Turns finished instanced meshes into stretches a pool can use
export const stretch = (im, a, b) => ({ a, b, m: im.instanceMatrix.array, c: im.instanceColor.array });
