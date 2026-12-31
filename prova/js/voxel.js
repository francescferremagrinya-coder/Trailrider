import * as THREE from '../vendor/three.min.js';

const OFF = 512;
const key = (x, y, z) => (x + OFF) + (y + OFF) * 1024 + (z + OFF) * 1048576;
const hash = (x, y, z) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

// Cares amb la base (u, v) orientada perquè u × v = normal
const FACES = [
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
  [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
];
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const AO = [0.52, 0.7, 0.86, 1];

// Model de vòxels. Les mides van en metres; els colors poden ser 0xRRGGBB
// o una funció (x, y, z) => color | null (null = no pintar).
export class Vox {
  constructor(size) { this.s = size; this.m = new Map(); }

  fill(x0, y0, z0, x1, y1, z1, inside, col) {
    const s = this.s, fn = typeof col === 'function';
    for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++)
      for (let j = Math.floor(y0 / s); j <= Math.floor(y1 / s); j++)
        for (let k = Math.floor(z0 / s); k <= Math.floor(z1 / s); k++) {
          const x = (i + 0.5) * s, y = (j + 0.5) * s, z = (k + 0.5) * s;
          if (!inside(x, y, z)) continue;
          const c = fn ? col(x, y, z) : col;
          if (c === null || c === undefined) continue;
          if (c < 0) this.m.delete(key(i, j, k)); else this.m.set(key(i, j, k), c);
        }
    return this;
  }
  box(x0, y0, z0, x1, y1, z1, col) {
    return this.fill(x0, y0, z0, x1, y1, z1, (x, y, z) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1, col);
  }
  box2(x0, y0, z0, x1, y1, z1, col) {
    return this.box(x0, y0, z0, x1, y1, z1, col).box(-x1, y0, z0, -x0, y1, z1, col);
  }
  ell(cx, cy, cz, rx, ry, rz, col) {
    return this.fill(cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz,
      (x, y, z) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1, col);
  }
  cap(a, b, r0, r1, col) {
    const R = Math.max(r0, r1), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1;
    return this.fill(Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.min(a[2], b[2]) - R,
      Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, Math.max(a[2], b[2]) + R, (x, y, z) => {
        const t = Math.max(0, Math.min(1, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / L));
        const r = r0 + (r1 - r0) * t;
        return (x - a[0] - d[0] * t) ** 2 + (y - a[1] - d[1] * t) ** 2 + (z - a[2] - d[2] * t) ** 2 <= r * r;
      }, col);
  }
  cap2(a, b, r0, r1, col) {
    return this.cap(a, b, r0, r1, col).cap([-a[0], a[1], a[2]], [-b[0], b[1], b[2]], r0, r1, col);
  }

  geometry(jitter = 0.07) {
    const { s, m } = this, pos = [], nor = [], colr = [], idx = [], c = new THREE.Color();
    const has = (x, y, z) => m.has(key(x, y, z)) ? 1 : 0;
    for (const [k, hex] of m) {
      const z = Math.floor(k / 1048576) - OFF, r = k % 1048576, y = Math.floor(r / 1024) - OFF, x = (r % 1024) - OFF;
      c.setHex(hex);
      const j = 1 + (hash(x, y, z) - 0.5) * 2 * jitter;
      for (const [n, u, v] of FACES) {
        const ax = x + n[0], ay = y + n[1], az = z + n[2];
        if (has(ax, ay, az)) continue;
        const base = pos.length / 3, ao = [];
        for (const [cu, cv] of CORNERS) {
          const s1 = has(ax + u[0] * cu, ay + u[1] * cu, az + u[2] * cu);
          const s2 = has(ax + v[0] * cv, ay + v[1] * cv, az + v[2] * cv);
          const s3 = has(ax + u[0] * cu + v[0] * cv, ay + u[1] * cu + v[1] * cv, az + u[2] * cu + v[2] * cv);
          const a = s1 && s2 ? 0 : 3 - s1 - s2 - s3;
          ao.push(a);
          pos.push((x + 0.5 + (n[0] + u[0] * cu + v[0] * cv) / 2) * s,
            (y + 0.5 + (n[1] + u[1] * cu + v[1] * cv) / 2) * s,
            (z + 0.5 + (n[2] + u[2] * cu + v[2] * cv) / 2) * s);
          nor.push(n[0], n[1], n[2]);
          const l = AO[a] * j;
          colr.push(c.r * l, c.g * l, c.b * l);
        }
        if (ao[0] + ao[2] >= ao[1] + ao[3]) idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    g.setIndex(idx);
    return g;
  }
}
