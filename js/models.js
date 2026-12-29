import * as THREE from '../vendor/three.min.js';
import { Vox } from './voxel.js';

export const voxMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });

const rnd = (x, y, z) => { const n = Math.sin(x * 91.7 + y * 47.3 + z * 63.1) * 9631.7; return n - Math.floor(n); };
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];

export function mesh(vox, mat = voxMat) {
  const m = new THREE.Mesh(vox.geometry(), mat);
  m.castShadow = true;
  return m;
}

export function canvasTexture(w, h, draw, nearest = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (nearest) t.magFilter = THREE.NearestFilter;
  return t;
}

// Paleta treta dels píxels del sprite original
const C = {
  white: 0xf9f8f8, white2: 0xe4e5e7, grey: 0xa09f9e, orange: 0xf6842c, redHot: 0xc72b00,
  black: 0x0c0c0d, dark: 0x1d1d1e, mid: 0x303030, light: 0x3c3b3b,
  red: 0xd62d21, redHi: 0xf23c22, redLo: 0x961313, redDk: 0x560d0d,
  purple: 0x4d2f50, purpleHi: 0x5e3d5c, silver: 0xd3d1cf, silverLo: 0x8c8a88,
  tail: 0xf8702c, tailLo: 0xce2827, boot: 0x3a2417,
};

// ── MOTO I PILOT ─────────────────────────────────────
function wheelVox(R, w) {
  const v = new Vox(0.025);
  v.fill(-w, -R, -R, w, R, R, (x, y, z) => {
    const r = Math.hypot(y, z), side = Math.abs(x) / w;
    return r <= R - side * side * 0.035 && r >= R * 0.7;
  }, (x, y, z) => {
    const r = Math.hypot(y, z), a = Math.floor((Math.atan2(y, z) / Math.PI + 1) * 13);
    if (r < R * 0.78) return BIKE.rim;
    if (r < R - 0.045) return C.black;
    const stagger = Math.abs(x) < w * 0.45 ? 0 : 1;
    return (a + stagger) % 2 ? C.light : 0x111112;
  });
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, x = i % 2 ? 0.028 : -0.028;
    v.cap([x, 0, 0], [0, Math.sin(a) * R * 0.72, Math.cos(a) * R * 0.72], 0.0135, 0.0135, C.grey);
  }
  // disc de fre i botó
  v.fill(-w, -0.13, -0.13, w, 0.13, 0.13, (x, y, z) => Math.abs(x) > w - 0.03 && Math.hypot(y, z) < 0.13, (x, y, z) => (Math.hypot(y, z) > 0.07 ? C.silver : null));
  v.cap([-w * 0.8, 0, 0], [w * 0.8, 0, 0], 0.045, 0.045, C.dark);
  return v;
}

// Yamaha XT660Z Ténéré del 2009 en blanc
const BIKE = { white: 0xf4f5f5, white2: 0xdfe2e4, plastic: 0x1b1b1d, frame: 0x101012, rim: 0x19191b, accent: 0xc8201c };

export function makeBike() {
  const root = new THREE.Group();      // contacte de la roda del darrere amb el terra
  const pitch = new THREE.Group();     // cavallet
  root.add(pitch);

  const rear = new THREE.Group(); rear.position.set(0, 0.33, 0); rear.add(mesh(wheelVox(0.33, 0.085)));
  const steer = new THREE.Group(); steer.position.set(0, 0, -1.2);
  const front = new THREE.Group(); front.position.set(0, 0.365, -0.3); front.add(mesh(wheelVox(0.365, 0.055)));
  steer.add(front);

  const B = BIKE, b = new Vox(0.025), radial = (y, z) => Math.hypot(y - 0.33, z);
  // basculant, xassís, motor monocilíndric i cubrecàrter
  b.box2(0.1, 0.29, -0.62, 0.14, 0.37, 0.05, B.frame);
  b.box(-0.16, 0.36, -0.98, 0.16, 0.6, -0.5, (x, y) => (Math.abs(x) > 0.13 ? 0x55575a : C.dark));
  b.box2(0.15, 0.4, -0.84, 0.2, 0.56, -0.64, 0x6a6c70);
  b.box(-0.1, 0.6, -0.96, 0.1, 0.8, -0.72, (x, y) => (Math.floor(y / 0.05) % 2 ? C.mid : 0x55575a));
  b.fill(-0.14, 0.2, -1.12, 0.14, 0.52, -0.5, (x, y, z) => { const h = z < -0.98 ? 0.23 + (-0.98 - z) * 1.9 : 0.23; return y > h && y < h + (z < -0.98 ? 0.11 : 0.09); }, C.silver);
  b.cap2([0.13, 0.36, -0.52], [0.12, 0.88, -0.42], 0.03, 0.03, B.frame);
  b.cap2([0.11, 0.42, -1.0], [0.09, 1.0, -1.16], 0.028, 0.028, B.frame);
  b.cap2([0.12, 0.84, -0.42], [0.1, 0.86, 0.2], 0.026, 0.026, B.frame);
  b.box2(0.13, 0.64, -1.14, 0.2, 0.86, -1.08, 0x2c3034);
  // dipòsit de 23 litres: centre negre i costats blancs fins al carenat
  b.fill(-0.14, 0.82, -1.14, 0.14, 1.12, -0.5, (x, y, z) => y < 0.98 + Math.min(0.12, -0.5 - z), B.plastic);
  b.fill(-0.25, 0.68, -1.3, 0.25, 1.12, -0.5, (x, y, z) => {
    const e = Math.abs(x), k = (z + 1.3) / 0.8;                       // 0 davant, 1 seient
    const hi = 1.1 - Math.max(0, k - 0.55) * 0.42, lo = 0.72 + k * 0.14, wide = 0.24 - Math.abs(k - 0.35) * 0.1;
    return e > 0.13 && e < wide && y > lo && y < hi;
  }, (x, y, z) => {
    const k = (z + 1.3) / 0.8, lo = 0.72 + k * 0.14;
    return y < lo + 0.075 ? B.plastic : y < lo + 0.1 ? B.accent : B.white;
  });
  // seient de dos nivells i tapes laterals
  b.box(-0.13, 0.86, -0.56, 0.13, 0.925, -0.12, C.dark);
  b.box(-0.13, 0.88, -0.14, 0.13, 0.975, 0.16, C.dark);
  b.fill(-0.19, 0.72, -0.5, 0.19, 0.9, 0.24, (x, y, z) => { const k = (z + 0.5) / 0.74; return Math.abs(x) > 0.12 && Math.abs(x) < 0.18 - k * 0.03 && y > 0.72 + k * 0.11 && y < 0.87 + k * 0.05; },
    (x, y, z) => (z < -0.38 ? B.plastic : B.white));
  // portapaquets, anses i parafang llarg
  b.box(-0.1, 0.92, 0.16, 0.1, 0.95, 0.34, B.plastic);
  b.cap2([0.15, 0.93, -0.08], [0.15, 0.96, 0.32], 0.018, 0.018, B.plastic);
  b.cap([-0.15, 0.96, 0.32], [0.15, 0.96, 0.32], 0.018, 0.018, B.plastic);
  b.box(-0.1, 0.8, -0.1, 0.1, 0.88, 0.28, B.plastic);
  b.fill(-0.075, 0.42, 0.22, 0.075, 0.84, 0.42, (x, y, z) => radial(y, z) > 0.36 && Math.abs(z - (0.4 - Math.max(0, y - 0.6) * 0.35)) < 0.03, B.plastic);
  b.cap2([0.07, 0.72, 0.36], [0.19, 0.72, 0.35], 0.016, 0.016, B.plastic);
  // dos silenciadors alts, un per banda
  b.cap2([0.08, 0.62, -0.98], [0.16, 0.5, -0.5], 0.026, 0.026, 0x6a5a48);
  b.cap2([0.16, 0.5, -0.5], [0.18, 0.68, -0.28], 0.028, 0.028, 0x6a5a48);
  b.cap2([0.19, 0.69, -0.26], [0.225, 0.83, 0.28], 0.062, 0.066, (x, y, z) => {
    if (z > 0.24) return B.plastic;
    return Math.abs(x) > 0.215 && z < 0.12 && z > -0.2 ? B.plastic : C.silver;
  });
  b.cap2([0.228, 0.84, 0.32], [0.232, 0.85, 0.4], 0.027, 0.027, -1);
  b.box2(0.15, 0.36, -0.58, 0.32, 0.39, -0.53, C.grey);
  // carenat de raid: alt, estret i amb morro
  b.fill(-0.19, 0.93, -1.52, 0.19, 1.34, -1.14, (x, y, z) => {
    const t = (y - 0.93) / 0.41, nose = -1.5 + t * 0.17, w = 0.13 + 0.055 * Math.sin(Math.min(1, t * 1.15) * Math.PI) - Math.max(0, -1.38 - z) * 0.35;
    return Math.abs(x) < w && z > nose && (z < nose + 0.09 || Math.abs(x) > w - 0.045);
  }, (x, y, z) => {
    const t = (y - 0.93) / 0.41, nose = -1.5 + t * 0.17;
    if (Math.abs(x) < 0.09 && z < nose + 0.07) return 0x15181b;
    return t < 0.1 ? B.plastic : B.white;
  });
  b.box(-0.12, 1.16, -1.24, 0.12, 1.3, -1.19, (x, y) => (Math.abs(x) < 0.09 && y > 1.19 && y < 1.27 ? 0x8fa39a : B.plastic));
  b.cap2([0.15, 1.02, -1.3], [0.25, 1.02, -1.29], 0.015, 0.015, B.plastic);

  const lights = new Vox(0.025);
  lights.box(-0.065, 0.81, 0.27, 0.065, 0.875, 0.31, (x, y) => (Math.abs(x) < 0.03 ? C.tail : C.tailLo));
  lights.box2(0.185, 0.695, 0.33, 0.24, 0.745, 0.38, 0xf67917);
  lights.box2(0.24, 0.995, -1.32, 0.29, 1.045, -1.27, 0xf67917);
  const tail = mesh(lights, glowMat);

  // dos fars, un sobre l'altre
  const lamp = new Vox(0.0225);
  for (const [y, z] of [[1.035, -1.475], [1.18, -1.415]]) {
    lamp.fill(-0.07, y - 0.07, z - 0.03, 0.07, y + 0.07, z + 0.02, (x, yy) => Math.hypot(x, yy - y) < 0.064, (x, yy) => (Math.hypot(x, yy - y) < 0.045 ? 0xfff6d8 : 0xb9c4cc));
  }

  // pantalla transparent i alta
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.34, 6, 1), new THREE.MeshLambertMaterial({ color: 0xa9c0cf, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }));
  const gp = glass.geometry.attributes.position;
  for (let i = 0; i < gp.count; i++) { const x = gp.getX(i) * (gp.getY(i) > 0 ? 0.74 : 1); gp.setX(i, x); gp.setZ(i, x * x * 3.4); }
  glass.geometry.computeVertexNormals();
  glass.position.set(0, 1.47, -1.265); glass.rotation.x = -0.36;

  const label = (w, h, draw) => new THREE.MeshLambertMaterial({ map: canvasTexture(w, h, draw), transparent: true, alphaTest: 0.4 });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.18), label(62, 38, (g, w, h) => {
    g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e6e6e4'; g.fillRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#111'; g.font = 'bold 17px monospace'; g.textAlign = 'center';
    g.fillText('TR·CAT', w / 2, 25, w - 8);
  }));
  plate.position.set(0, 0.55, 0.445); plate.rotation.x = -0.1;
  const name = label(128, 26, (g, w) => {
    g.fillStyle = '#17181a'; g.font = 'italic 900 23px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('TÉNÉRÉ', w / 2, 23, w - 6);
  });

  const chassis = new THREE.Group();
  chassis.add(mesh(b), tail, mesh(lamp, glowMat), glass, plate);
  for (const sd of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.09), name);
    t.position.set(sd * 0.253, 0.965, -0.97); t.rotation.y = sd * Math.PI / 2;
    chassis.add(t);
  }

  // direcció: forquilla llarga, parafang blanc baix, manillar ample i retrovisors
  const f = new Vox(0.025);
  f.cap2([0.095, 0.365, -0.3], [0.095, 0.72, -0.17], 0.034, 0.034, B.plastic);
  f.cap2([0.095, 0.72, -0.17], [0.095, 1.06, -0.03], 0.027, 0.027, C.silver);
  f.fill(-0.075, 0.5, -0.75, 0.075, 0.86, 0.14, (x, y, z) => { const r = Math.hypot(y - 0.365, z + 0.3), a = Math.atan2(z + 0.3, y - 0.365); return r > 0.39 && r < 0.425 && a > -1.05 && a < 1.2; }, B.white);
  f.cap2([0, 1.08, 0.04], [0.3, 1.13, 0.13], 0.022, 0.022, B.plastic);
  f.cap2([0.28, 1.125, 0.13], [0.42, 1.13, 0.17], 0.03, 0.03, C.black);
  f.cap2([0.33, 1.13, 0.11], [0.41, 1.35, 0.06], 0.014, 0.014, C.black);
  f.box2(0.35, 1.33, 0.02, 0.51, 1.43, 0.08, (x, y, z) => (z > 0.05 && x > 0.37 && x < 0.49 && y > 1.345 && y < 1.415 ? 0x9fb4c4 : z > 0.05 && x < -0.37 && x > -0.49 && y > 1.345 && y < 1.415 ? 0x9fb4c4 : C.dark));
  steer.add(mesh(f));
  pitch.add(rear, steer, chassis);

  // pilot
  const rider = new THREE.Group();
  const r = new Vox(0.025);
  const pants = (x, y, z) => { const q = rnd(Math.floor(x * 12), Math.floor(y * 12), Math.floor(z * 12)); return q > 0.72 ? C.mid : q > 0.35 ? C.dark : 0x141415; };
  r.ell(0, 1.0, -0.22, 0.2, 0.14, 0.2, pants);
  r.cap2([0.12, 0.99, -0.27], [0.32, 0.87, -0.7], 0.105, 0.085, pants);
  r.cap2([0.32, 0.87, -0.7], [0.27, 0.47, -0.45], 0.08, 0.062, pants);
  r.box2(0.2, 0.37, -0.68, 0.32, 0.48, -0.38, (x, y) => y < 0.4 ? C.black : C.boot);
  const jacket = (x, y, z) => {
    const e = Math.abs(x);
    if (e < 0.02 && z < -0.4) return C.redDk;
    if (y < 1.12) return C.redDk;
    if (y < 1.2) return C.redLo;
    return y > 1.44 ? C.redHi : C.red;
  };
  const spineZ = (y) => -0.22 - (y - 1.0) * 0.42;
  r.fill(-0.26, 1.02, -0.65, 0.26, 1.54, 0, (x, y, z) => {
    const t = (y - 1.02) / 0.52, rx = 0.175 + 0.07 * Math.sin(t * 2.2), rz = 0.115 + 0.02 * Math.sin(t * 3);
    return (x / rx) ** 2 + ((z - spineZ(y)) / rz) ** 2 <= 1;
  }, jacket);
  const sleeve = (x, y, z) => { const q = Math.abs(x); return q > 0.43 ? C.redHi : y > 1.36 ? C.redHi : q > 0.34 ? C.red : C.redLo; };
  r.cap2([0.21, 1.45, -0.42], [0.42, 1.21, -0.62], 0.08, 0.068, sleeve);
  r.cap2([0.42, 1.21, -0.62], [0.375, 1.15, -0.98], 0.066, 0.05, sleeve);
  r.cap2([0.375, 1.15, -1.0], [0.36, 1.14, -1.05], 0.052, 0.045, C.black);
  // motxilla negra amb tires liles
  r.fill(-0.17, 1.06, -0.5, 0.17, 1.53, 0.12, (x, y, z) => {
    const d = z - spineZ(y), round = Math.max(0, Math.abs(x) - 0.11) + Math.max(0, y - 1.46) + Math.max(0, 1.12 - y);
    return d > 0.08 && d < 0.26 - round * 0.9;
  }, (x, y, z) => {
    const e = Math.abs(x), d = z - spineZ(y);
    if (y > 1.485 || (y < 1.115 && d > 0.12)) return C.purpleHi;
    if (e > 0.145) return y < 1.3 ? C.purple : C.dark;
    if (e > 0.115 || (y > 1.27 && y < 1.3)) return C.black;
    if (y < 1.27 && y > 1.24 && e < 0.09) return C.purple;
    return y > 1.3 ? C.light : 0x353435;
  });
  r.cap2([0.15, 1.5, -0.35], [0.14, 1.2, -0.44], 0.028, 0.028, C.purple);
  r.cap([0, 1.5, -0.44], [0, 1.6, -0.46], 0.075, 0.075, C.black);
  rider.add(mesh(r));

  const head = new THREE.Group(); head.position.set(0, 1.56, -0.46);
  const h = new Vox(0.025);
  h.fill(-0.16, -0.06, -0.21, 0.16, 0.32, 0.18, (x, y, z) => {
    const chin = y < 0.08 && z < -0.02 ? 0.02 : 0;
    return (x / 0.152) ** 2 + ((y - 0.13) / 0.172) ** 2 + ((z + 0.01) / (0.18 + chin)) ** 2 <= 1;
  }, (x, y, z) => {
    const e = Math.abs(x);
    if (z < -0.1 && y > 0.07 && y < 0.19 && e < 0.125) return y > 0.16 ? 0x55677a : 0x1a222b;
    if (z > 0.02 && y < 0.14 && e < 0.118) return y < 0.03 ? C.black : y > 0.115 ? C.dark : 0x2c2c2d;
    if (y < 0.0) return C.dark;
    if (e < 0.026) return C.orange;
    if (e < 0.066) return C.redHot;
    if (e > 0.125 && y > 0.06 && y < 0.12) return C.redHot;
    return y < 0.08 ? C.white2 : C.white;
  });
  head.add(mesh(h));
  rider.add(head);
  pitch.add(rider);

  return { root, pitch, rear, front, steer, chassis, rider, head, tail };
}

// ── OBSTACLES ────────────────────────────────────────
const cowVox = () => {
  const v = new Vox(0.07), hide = (x, y, z) => { const q = rnd(Math.floor(x * 5), Math.floor(y * 4), Math.floor(z * 5)); return q > 0.7 ? 0xe08a3c : q > 0.3 ? 0xc06a26 : 0x9c4c18; };
  v.ell(0, 1.02, 0, 0.42, 0.42, 0.88, hide);
  v.box(-0.32, 0.95, -0.7, 0.32, 1.38, 0.72, hide);
  v.box2(0.12, 0, -0.62, 0.3, 0.75, -0.42, (x, y) => y < 0.12 ? 0x24160e : y < 0.4 ? 0xd9a566 : 0x9c4c18);
  v.box2(0.12, 0, 0.46, 0.3, 0.75, 0.66, (x, y) => y < 0.12 ? 0x24160e : y < 0.4 ? 0xd9a566 : 0x9c4c18);
  v.cap([0, 1.25, -0.75], [0, 1.45, -1.02], 0.2, 0.17, hide);
  v.box(-0.17, 1.2, -1.42, 0.17, 1.62, -0.98, (x, y, z) => z < -1.3 ? 0xe9cda4 : y > 1.55 ? 0x7a3a12 : 0xc06a26);
  v.box2(0.03, 1.28, -1.46, 0.12, 1.34, -1.42, 0x3a1c10);
  v.box2(0.15, 1.45, -1.26, 0.2, 1.53, -1.18, 0x0c0808);
  v.box2(0.17, 1.42, -1.1, 0.42, 1.52, -1.02, 0x9c4c18);
  v.cap2([0.14, 1.62, -1.08], [0.32, 1.7, -1.1], 0.05, 0.045, 0xe6dcc6);
  v.cap2([0.32, 1.7, -1.1], [0.34, 1.88, -1.12], 0.045, 0.036, 0x4b3a2c);
  v.ell(0, 0.62, 0.4, 0.16, 0.12, 0.18, 0xe8a38e);
  v.cap([0, 1.3, 0.86], [0, 0.6, 0.98], 0.036, 0.036, 0x7a3a12);
  v.box(-0.07, 0.48, 0.92, 0.07, 0.62, 1.04, 0x3a1c10);
  v.box(-0.07, 1.0, -1.0, 0.07, 1.14, -0.86, 0xd8b23a);
  return v;
};

const carVox = (body) => () => {
  const v = new Vox(0.08), glass = 0x8fb4d8, dk = 0x1a1a1c;
  v.box(-0.86, 0.32, -1.9, 0.86, 0.9, 1.9, body);
  v.box(-0.74, 0.9, -0.9, 0.74, 1.52, 1.5, (x, y, z) => {
    if (y > 1.44) return body;
    const post = Math.abs(x) > 0.66 && (Math.abs(z - 0.32) < 0.06 || z < -0.82 || z > 1.42);
    return post ? body : z > 1.42 && Math.abs(x) < 0.3 && y < 1.0 ? body : glass;
  });
  v.box(-0.9, 0.3, -2.0, 0.9, 0.48, -1.88, 0xbfc4c8).box(-0.9, 0.3, 1.88, 0.9, 0.48, 2.0, 0xbfc4c8);
  v.box(-0.3, 0.55, -1.98, 0.3, 0.8, -1.9, dk);
  v.box2(0.48, 0.55, -1.98, 0.8, 0.84, -1.88, 0xfff2b8).box2(0.6, 0.55, 1.88, 0.82, 0.8, 1.98, 0xd62020);
  v.box(-0.3, 0.55, 1.9, 0.3, 0.7, 1.98, 0xf0f0ee);
  v.box2(0.88, 1.0, -0.8, 1.04, 1.16, -0.68, dk);
  for (const z of [-1.2, 1.2]) v.fill(-0.92, 0, z - 0.36, 0.92, 0.72, z + 0.36, (x, y, zz) => Math.abs(x) > 0.62 && Math.hypot(y - 0.35, zz - z) < 0.36,
    (x, y, zz) => Math.hypot(y - 0.35, zz - z) < 0.17 ? 0xb8bcc0 : dk);
  return v;
};

const cyclistVox = () => {
  const v = new Vox(0.045), dk = 0x161618;
  for (const z of [-0.52, 0.5]) v.fill(-0.03, 0, z - 0.35, 0.03, 0.7, z + 0.35, (x, y, zz) => { const q = Math.hypot(y - 0.35, zz - z); return (q < 0.35 && q > 0.28) || q < 0.06; }, dk);
  v.cap([0, 0.35, 0.5], [0, 0.4, 0.05], 0.03, 0.03, 0xf2f2f2).cap([0, 0.4, 0.05], [0, 0.88, -0.42], 0.035, 0.035, 0xd02020);
  v.cap([0, 0.4, 0.05], [0, 0.95, 0.2], 0.03, 0.03, 0xf2f2f2).cap([0, 0.88, -0.42], [0, 0.35, -0.52], 0.03, 0.03, 0xf2f2f2).cap([0, 0.85, 0.2], [0, 0.88, -0.4], 0.03, 0.03, 0xd02020);
  v.cap([-0.2, 0.95, -0.5], [0.2, 0.95, -0.5], 0.03, 0.03, dk);
  v.cap([0.1, 0.98, 0.18], [0.12, 0.72, -0.18], 0.085, 0.07, dk).cap([0.12, 0.72, -0.18], [0.1, 0.32, 0.05], 0.06, 0.045, 0xe0a880);
  v.cap([-0.1, 0.98, 0.18], [-0.12, 0.62, -0.08], 0.085, 0.07, dk).cap([-0.12, 0.62, -0.08], [-0.1, 0.18, 0.02], 0.06, 0.045, 0xe0a880);
  v.box2(0.06, 0.16, -0.08, 0.15, 0.24, 0.1, 0xf2f2f2);
  v.cap([0, 1.02, 0.14], [0, 1.4, -0.16], 0.16, 0.17, (x, y) => y > 1.2 && y < 1.29 ? 0xf4f4f4 : Math.abs(x) > 0.13 ? dk : 0xd62020);
  v.cap2([0.17, 1.4, -0.18], [0.21, 1.12, -0.34], 0.055, 0.05, 0xd62020).cap2([0.21, 1.12, -0.34], [0.18, 0.99, -0.5], 0.045, 0.04, 0xe0a880);
  v.ell(0, 1.62, -0.28, 0.11, 0.13, 0.13, 0xe0a880);
  v.ell(0, 1.69, -0.26, 0.135, 0.11, 0.18, (x, y) => y < 1.64 ? null : Math.abs(x) < 0.03 ? 0xd62020 : 0xf6f6f6);
  return v;
};

const deerVox = () => {
  const v = new Vox(0.055), fur = (x, y, z) => { const q = rnd(Math.floor(x * 9), Math.floor(y * 9), Math.floor(z * 9)); return q > 0.6 ? 0xb87840 : 0x9a5828; };
  v.ell(0, 0.88, 0, 0.2, 0.23, 0.5, fur);
  v.ell(0, 0.92, 0.42, 0.14, 0.15, 0.12, (x, y, z) => z > 0.42 ? 0xf3ead2 : null);
  v.cap2([0.1, 0.78, -0.34], [0.1, 0.03, -0.36], 0.05, 0.036, (x, y) => y < 0.09 ? 0x1c1410 : 0x8a4820);
  v.cap2([0.1, 0.78, 0.34], [0.1, 0.03, 0.38], 0.06, 0.036, (x, y) => y < 0.09 ? 0x1c1410 : 0x8a4820);
  v.cap([0, 1.0, -0.4], [0, 1.4, -0.62], 0.12, 0.09, fur);
  v.cap([0, 1.46, -0.62], [0, 1.4, -0.88], 0.1, 0.07, (x, y, z) => z < -0.9 ? 0x2a1810 : z < -0.82 ? 0xe8c88a : 0xb87840);
  v.box2(0.08, 1.46, -0.74, 0.12, 1.52, -0.68, 0x110a04);
  v.cap2([0.08, 1.54, -0.56], [0.22, 1.66, -0.54], 0.05, 0.03, 0xb87840);
  v.cap2([0.05, 1.55, -0.6], [0.11, 1.9, -0.56], 0.028, 0.028, 0x3a1e08).cap2([0.09, 1.75, -0.58], [0.16, 1.84, -0.7], 0.028, 0.028, 0x3a1e08);
  return v;
};

const bushVox = () => new Vox(0.11)
  .ell(0, 0.32, 0, 0.72, 0.5, 0.55, bushCol).ell(0.32, 0.5, 0.1, 0.4, 0.4, 0.4, bushCol).ell(-0.34, 0.45, -0.1, 0.42, 0.42, 0.4, bushCol)
  .fill(-1, -1, -1, 1, -0.01, 1, () => true, -1);
const bushCol = (x, y, z) => { const q = rnd(x, y, z); return q < 0.1 ? null : q > 0.93 ? 0xc8d455 : pick([0x2c4a16, 0x3c651d, 0x4f8026, 0x639a30], y * 0.8 + q * 0.35); };

const canVox = () => new Vox(0.045)
  .fill(-0.24, 0, -0.24, 0.24, 0.92, 0.24, (x, y, z) => Math.hypot(x, z) < (y < 0.05 || y > 0.86 ? 0.17 : 0.215), (x, y, z) => {
    if (y < 0.05 || y > 0.86) return 0xaeb2ba;
    const a = Math.atan2(x, z), side = Math.abs(a) < 0.7 || Math.abs(a) > 2.44;
    if (side && Math.hypot((Math.abs(x)) * 1.1, y - 0.5) < 0.09) return 0xf4b820;
    if (side && Math.abs(y - 0.46) < 0.09) return 0xd01f30;
    return (x > 0) === (y > 0.46) ? 0x1f49a8 : 0xd8dbe2;
  });

const heartVox = () => new Vox(0.07).fill(-0.4, 0, -0.1, 0.4, 0.7, 0.1, (x, y) => {
  const p = Math.abs(x) / 0.36, q = (y - 0.36) / 0.34;
  return p * p + (q - Math.sqrt(p) * 0.72) ** 2 < 0.92;
}, (x, y) => x < -0.1 && y > 0.45 ? 0xff9a90 : 0xff2b2b);

function bumpGeometry(width, stripes) {
  const v = new Vox(stripes ? 0.08 : 0.1), W = width, L = stripes ? 0.55 : 0.95, H = stripes ? 0.2 : 0.42;
  return v.fill(-W, 0, -L, W, H, L, (x, y, z) => y < H * Math.cos(z / L * Math.PI / 2) + 0.01, stripes
    ? (x) => Math.floor((x + 100) / 0.64) % 2 ? 0xf0c000 : 0x1c1c1e
    : (x, y, z) => { const q = rnd(x, y, z); return y > H - 0.12 ? (q > 0.5 ? 0xd98a3e : 0xc47630) : q > 0.93 ? 0x9a8a78 : pick([0x8a4c1c, 0xa65f27, 0xb86c2c], q); }).geometry();
}

let cache = null;
export function obstacleGeometries(roadHalf) {
  if (!cache) {
    const g = (f) => f().geometry();
    cache = {
      cow: g(cowVox), cotxe: g(carVox(0xc81c1c)), cotxe2: g(carVox(0x2d62a8)), cotxe3: g(carVox(0xe8e4d8)), ciclista: g(cyclistVox), cabirol: g(deerVox),
      bush: g(bushVox), nitro: g(canVox), heart: g(heartVox),
      bump: bumpGeometry(roadHalf, false), bado: bumpGeometry(roadHalf, true),
    };
  }
  return cache;
}

// ── PAISATGE ─────────────────────────────────────────
const NEEDLES = [0x2e4143, 0x3c5a48, 0x4f6f4e, 0x6b8a5c];
const cone = (v, y0, y1, r0, col) => v.fill(-r0, y0, -r0, r0, y1, r0, (x, y, z) => Math.hypot(x, z) < r0 * (1 - (y - y0) / (y1 - y0)) + 0.08, col);
const trunk = (v, h, r, c = 0x5b3c22) => v.box(-r, -0.6, -r, r, h, r, c);

const firVox = (snow) => () => {
  const v = trunk(new Vox(0.42), 1.6, 0.25, 0x4a2f1c);
  for (let i = 0; i < 4; i++) cone(v, 1.1 + i * 1.5, 3.9 + i * 1.55, 2.1 - i * 0.42, (x, y, z) => {
    const q = rnd(x, y, z), rr = Math.hypot(x, z) / 2.1;
    if (snow && q > 0.35 && (y - 1.1 - i * 1.5) < 0.6) return 0xeef4fa;
    return q < 0.06 ? null : pick(NEEDLES, rr * 0.5 + q * 0.5);
  });
  return v;
};
const umbrellaVox = () => {
  const v = new Vox(0.42), leaf = (x, y, z) => { const q = rnd(x, y, z); return q < 0.08 ? null : pick([0x39501f, 0x4c6a28, 0x638233, 0x809a3e], (y - 4.4) * 0.35 + q * 0.4); };
  v.cap([0, -0.6, 0], [0.4, 4.8, 0.2], 0.3, 0.22, 0x7a4e30);
  v.cap([0.3, 3.4, 0.2], [1.3, 4.8, -0.3], 0.18, 0.18, 0x7a4e30).cap([0.2, 3.2, 0.1], [-1.1, 4.7, 0.5], 0.18, 0.18, 0x7a4e30);
  return v.ell(0.2, 5.3, 0, 2.7, 0.95, 2.5, leaf).ell(1.1, 5.7, 0.5, 1.4, 0.8, 1.3, leaf).ell(-0.9, 5.6, -0.4, 1.4, 0.8, 1.3, leaf);
};
const oliveVox = () => {
  const v = new Vox(0.36), leaf = (x, y, z) => { const q = rnd(x, y, z); return q < 0.14 ? null : pick([0x55633f, 0x6f7f52, 0x8b9a68, 0xa9b585], (y - 1.4) * 0.3 + q * 0.4); };
  v.cap([0, -0.5, 0], [0.15, 1.5, 0], 0.32, 0.24, 0x6b5a48);
  return v.ell(0, 2.5, 0, 1.6, 1.15, 1.5, leaf).ell(0.8, 2.1, 0.6, 0.95, 0.8, 0.9, leaf).ell(-0.8, 2.3, -0.5, 1.0, 0.85, 0.95, leaf);
};
const cypressVox = () => {
  const v = trunk(new Vox(0.34), 0.8, 0.18);
  return v.fill(-0.8, 0.5, -0.8, 0.8, 7, 0.8, (x, y, z) => Math.hypot(x, z) < 0.78 * Math.sin(Math.min(1, (y - 0.2) / 6.8) * Math.PI) ** 0.6 + 0.04,
    (x, y, z) => pick([0x24391c, 0x304a22, 0x3f5e2a], rnd(x, y, z)));
};
const vineVox = () => {
  const v = new Vox(0.31).box(-0.15, -0.4, -0.15, 0.15, 0.5, 0.15, 0x5b3c22);
  return v.fill(-0.4, 0.4, -1.3, 0.4, 1.3, 1.3, (x, y, z) => Math.abs(x) < 0.42 - Math.abs(y - 0.85) * 0.3,
    (x, y, z) => { const q = rnd(x, y, z); return q < 0.08 ? null : q > 0.95 ? 0x5a2348 : pick([0x5a7a22, 0x7c9a2c, 0xa8a838, 0xc88a2e], q); });
};
const shrubVox = () => new Vox(0.26).ell(0, 0.2, 0, 0.8, 0.6, 0.7, (x, y, z) => { const q = rnd(x, y, z); return q < 0.1 ? null : pick([0x5e5a26, 0x7c7430, 0x98863a, 0xb89a48], y * 0.6 + q * 0.5); });
const alpineVox = () => new Vox(0.18).ell(0, 0.1, 0, 0.7, 0.45, 0.6, (x, y, z) => { const q = rnd(x, y, z); return q < 0.2 ? null : q > 0.9 ? 0xd85a8a : pick([0x3c6a2c, 0x558838, 0x72a548], q); });

const rockVox = (cols) => () => new Vox(0.28)
  .ell(0, 0.25, 0, 1.1, 0.85, 0.85, (x, y, z) => pick(cols, y * 0.6 + rnd(Math.floor(x * 2), y, Math.floor(z * 2)) * 0.5))
  .ell(0.6, 0.1, 0.5, 0.7, 0.6, 0.6, (x, y, z) => pick(cols, y * 0.5 + rnd(x, y, z) * 0.5));

// Casa de pedra com la del sprite: façana ocre, balcó i teulada de teules
const houseVox = (W, H, D, wall, seed) => () => {
  const v = new Vox(0.25), hw = W / 2, hd = D / 2;
  const stone = (x, y, z) => pick(wall, rnd(Math.floor(x * 2 + seed), Math.floor(y * 4), Math.floor(z * 2)));
  v.box(-hw, -1.5, -hd, hw, H, hd, stone);
  // la façana mira cap a +X (el carrer)
  const hole = (z, y, w, h, c) => v.box(hw - 0.26, y, z - w / 2, hw, y + h, z + w / 2, c).box(hw - 0.01, y - 0.25, z - w / 2 - 0.2, hw + 0.24, y - 0.01, z + w / 2 + 0.2, 0xe2cfa4);
  hole(-hd * 0.45, 0, 1.4, 2.3, 0x5a3218);
  hole(hd * 0.5, 1.1, 1.1, 1.2, 0x2e3a48);
  for (const z of [-hd * 0.5, hd * 0.45]) {
    hole(z, 3.7, 1.1, 1.7, (seed + z) % 2 > 1 ? 0xffcf6a : 0x2e3a48);
    v.box(hw, 3.7, z - 1.0, hw + 0.22, 5.2, z - 0.6, 0x3f6a4a).box(hw, 3.7, z + 0.6, hw + 0.22, 5.2, z + 1.0, 0x3f6a4a);
  }
  v.box(hw, 3.3, -hd * 0.5 - 1.2, hw + 0.8, 3.6, -hd * 0.5 + 1.2, 0x8a6a48).box(hw + 0.55, 3.6, -hd * 0.5 - 1.2, hw + 0.8, 4.3, -hd * 0.5 + 1.2, (x, y, z) => Math.floor(z * 4) % 2 ? 0x1c1c1e : y > 4.05 ? 0x1c1c1e : null);
  v.fill(-hw - 0.5, H, -hd - 0.5, hw + 0.5, H + W * 0.3, hd + 0.5, (x, y, z) => { const t = y - H, r = (hw + 0.5 - Math.abs(x)) * 0.48; return t < r; },
    (x, y, z) => { const e = Math.floor(z * 4) & 1, q = rnd(x, y, z); return Math.abs(z) < hd - 0.2 || q > 0.4 ? pick(e ? [0xc8622e, 0xb85424] : [0x9a3f1c, 0xa8481f], q) : 0xa8481f; });
  v.box(-1, H + 0.4, hd * 0.3, 0, H + W * 0.3 + 0.8, hd * 0.3 + 0.9, stone);
  return v;
};
const STONE_WARM = [0xb98a4c, 0xcf9f5a, 0xdcb06a, 0xc4935a], STONE_GREY = [0x8a8378, 0x9d958a, 0x77716a, 0xb0a89a];

// Muralla amb portal i dues torres (Montblanc)
const gateVox = () => {
  const v = new Vox(0.5), st = (x, y, z) => pick(STONE_WARM, rnd(Math.floor(x), Math.floor(y * 2), Math.floor(z)));
  v.box(-60, -5, -1, 60, 8, 1, st);
  v.fill(-60, 8, -1, 60, 9, 1, (x, y, z) => Math.floor((x + 100) / 1.5) % 2 === 0 && z > 0, st);
  for (const cx of [-9.5, 9.5, -34, 34]) {
    v.box(cx - 3.5, -5, -3.5, cx + 3.5, 13, 3.5, st);
    v.fill(cx - 4, 13, -4, cx + 4, 15, 4, (x, y, z) => { const e = Math.max(Math.abs(x - cx), Math.abs(z)); return e > 3 && (y < 14 || Math.floor((x + z + 100) / 1.5) % 2 === 0); }, st);
    v.box(cx - 0.5, 7, 3.4, cx + 0.5, 9.5, 3.9, 0x1c1410);
  }
  v.box(-6, 8, -1.5, 6, 11, 1.5, st);
  v.fill(-6, 11, -1.5, 6, 12, 1.5, (x) => Math.floor((x + 100) / 1.5) % 2 === 0, st);
  v.fill(-5.5, -5, -4, 5.5, 8, 4, (x, y) => Math.abs(x) < 5.3 && (y < 4 || Math.hypot(x, (y - 4) * 1.45) < 5.3), -1);
  // senyera
  for (const cx of [-9.5, 9.5]) v.box(cx - 1.5, 2, 3.5, cx + 1.5, 6.5, 4, (x) => Math.floor((x - cx + 1.5) / 0.5) % 2 ? 0xd01818 : 0xf8c820);
  return v;
};
const churchVox = () => {
  const v = new Vox(0.5), st = (x, y, z) => pick(STONE_WARM, rnd(Math.floor(x), Math.floor(y * 2), Math.floor(z)));
  v.box(-9, -3, -22, 9, 13, 0, st);
  v.fill(-9.5, 13, -22.5, 9.5, 18, 0.5, (x, y) => y - 13 < (9.5 - Math.abs(x)) * 0.5, (x, y, z) => pick([0xb85424, 0xa8481f, 0xc8622e], rnd(x, y, z)));
  v.box(5, -3, -4, 12, 25, 2.5, st);
  v.fill(4.5, 25, -4.5, 12.5, 32, 3, (x, y, z) => Math.max(Math.abs(x - 8.5), Math.abs(z + 0.75)) < 4 * (1 - (y - 25) / 7), 0xa8481f);
  v.box(7.5, 18, 2, 9.5, 22, 3, 0x20160e);
  v.fill(-2.5, -3, -0.5, 2.5, 6, 0.6, (x, y) => y < 3 || Math.hypot(x, y - 3) < 2.5, 0x4a2a14);
  v.fill(-3, 7, -0.5, 3, 12, 0.6, (x, y) => Math.hypot(x, y - 9.5) < 2.4, (x, y) => Math.floor(Math.atan2(y - 9.5, x) * 4) % 2 ? 0xffc860 : 0x5a86b8);
  return v;
};
const personVox = (shirt, hair) => () => new Vox(0.09)
  .box2(0.02, 0, -0.08, 0.17, 0.75, 0.08, 0x2c3a58).box(-0.2, 0.75, -0.12, 0.2, 1.35, 0.12, shirt)
  .cap2([0.25, 1.28, 0], [0.38, 1.78, 0.05], 0.065, 0.06, (x, y) => y > 1.5 ? 0xe0a880 : shirt)
  .box(-0.14, 1.38, -0.13, 0.14, 1.68, 0.13, 0xe0a880).box(-0.16, 1.62, -0.15, 0.16, 1.76, 0.15, hair);

const SCENERY = {
  fir: (firVox(false)), firSnow: (firVox(true)), pi: (umbrellaVox), olivera: (oliveVox), xiprer: (cypressVox),
  vinya: (vineVox), mata: (shrubVox), flor: (alpineVox),
  roca: (rockVox([0x7a5a3a, 0x96724a, 0xb08a5c, 0xc8a472])), rocaGris: (rockVox([0x55585c, 0x6e7276, 0x8a8e90, 0xa8acac])),
  casa1: (houseVox(8, 6.5, 9, STONE_WARM, 1)), casa2: (houseVox(7, 7.5, 8, [0xe2cfa4, 0xd8bc92, 0xe8d8b4], 2)), casa3: (houseVox(9, 6, 10, STONE_WARM, 3)),
  refugi: (houseVox(10, 6.5, 14, STONE_GREY, 5)), porta: (gateVox), esglesia: (churchVox),
  gent1: (personVox(0xd6600f, 0x2a1a10)), gent2: (personVox(0x2d8a5a, 0xc89040)), gent3: (personVox(0xe8c020, 0x40281a)),
};
const built = {};
export const sceneryGeometry = (name) => built[name] || (built[name] = SCENERY[name]().geometry());
