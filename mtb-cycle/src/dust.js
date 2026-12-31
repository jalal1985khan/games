import * as THREE from 'three';

const N = 420;
export class Dust {
  constructor(scene) {
    const g = (this.g = new THREE.BufferGeometry());
    this.pos = new Float32Array(N * 3); this.vel = new Float32Array(N * 3); this.info = new Float32Array(N * 2); this.col = new Float32Array(N * 3);
    this.life = new Float32Array(N); this.max = new Float32Array(N).fill(1); this.size = new Float32Array(N); this.grav = new Float32Array(N);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('info', new THREE.BufferAttribute(this.info, 2)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { h: { value: 800 } },
      vertexShader: 'attribute vec2 info; attribute vec3 color; varying float a; varying vec3 c; uniform float h; void main(){ a=info.y; c=color; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(info.x*h/max(-p.z,.3),h*.45)*smoothstep(.35,1.1,-p.z); }',
      fragmentShader: `varying float a; varying vec3 c; void main(){ float r=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,.1,r)*a; if(k<.004) discard; gl_FragColor=vec4(c,k);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
    });
    this.p = new THREE.Points(g, this.mat); this.p.frustumCulled = false; scene.add(this.p); this.i = 0;
  }
  emit(x, y, z, vx, vy, vz, size, life, color, grav = 0.4) {
    const i = (this.i = (this.i + 1) % N);
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.col.set([color.r, color.g, color.b], i * 3);
    this.size[i] = size; this.life[i] = this.max[i] = life; this.grav[i] = grav;
  }
  update(dt) {
    const drag = Math.exp(-1.6 * dt);
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) { this.info[i * 2 + 1] = 0; continue; }
      this.life[i] -= dt;
      const t = 1 - this.life[i] / this.max[i], grit = this.grav[i] > 2;
      for (let q = 0; q < 3; q++) { this.vel[i * 3 + q] *= drag; this.pos[i * 3 + q] += this.vel[i * 3 + q] * dt; }
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.info[i * 2] = this.size[i] * (grit ? 1 : 0.5 + t * 2.4);
      this.info[i * 2 + 1] = grit ? 1 - t * t : 0.34 * Math.min(1, t * 9) * (1 - t);
    }
    for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
  }
}
