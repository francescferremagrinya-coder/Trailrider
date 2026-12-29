import * as THREE from '../vendor/three.min.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();

// Partícules en forma de vòxel
export class Particles {
  constructor(scene, n, mat) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3() }));
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) { this.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.mesh.setColorAt(i, _c.setHex(0xffffff)); }
    scene.add(this.mesh);
  }
  emit(pos, vel, o) {
    const i = this.i = (this.i + 1) % this.n, p = this.p[i];
    p.pos.copy(pos); p.vel.copy(vel);
    p.max = p.life = o.life; p.size = o.size; p.grav = o.grav ?? 9; p.grow = o.grow ?? 0; p.drag = o.drag ?? 0; p.spin = o.spin ?? 3;
    this.mesh.setColorAt(i, _c.setHex(o.color)); this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      p.vel.y -= p.grav * dt; p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt)); p.pos.addScaledVector(p.vel, dt);
      const k = Math.max(0, p.life / p.max), sz = p.life <= 0 ? 0 : (p.size + p.grow * (1 - k)) * Math.min(1, k * 2.5);
      const a = p.life * p.spin + i;
      this.mesh.setMatrixAt(i, _m.compose(p.pos, _q.setFromEuler(_e.set(a, a * 1.3, 0)), _s.setScalar(sz)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { for (let i = 0; i < this.n; i++) { this.p[i].life = 0; this.mesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); } this.mesh.instanceMatrix.needsUpdate = true; }
}
