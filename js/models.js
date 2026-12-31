import * as THREE from '../vendor/three.min.js';
import { Vox } from './voxel.js?v=39';

export const voxMat = new THREE.MeshLambertMaterial({ vertexColors: true });
// de lluny, la suavització pot donar colors fora de rang: sense això surten puntets negres
voxMat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= clamp(vColor.rgb, 0.0, 1.0);'); };
export const glowBasic = new THREE.MeshBasicMaterial({ vertexColors: true });
const glossMat = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x5a5550, shininess: 38 });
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
function wheelVox(R, w, rim = BIKE.rim) {
  const v = new Vox(0.025);
  v.fill(-w, -R, -R, w, R, R, (x, y, z) => {
    const r = Math.hypot(y, z), side = Math.abs(x) / w;
    return r <= R - side * side * 0.035 && r >= R * 0.7;
  }, (x, y, z) => {
    const r = Math.hypot(y, z), a = Math.floor((Math.atan2(y, z) / Math.PI + 1) * 13);
    if (r < R * 0.78) return rim;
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

// Yamaha XT660Z Ténéré blanca del 2009, feta a partir de fotos de la moto real
const BIKE = { white: 0xf4f5f5, grey: 0x4d5258, greyHi: 0x5c6167, plastic: 0x1b1b1d, frame: 0x101012, rim: 0x19191b, red: 0xc01f2a, alu: 0xb9bdc1 };

// ── ROBA ── c: colors [principal, clar, fosc, molt fosc, detall]; pat: dibuix
const chk = (a, s) => ((Math.floor(a / s) % 2) + 2) % 2;
function jacketOf({ c = [C.red, C.redHi, C.redLo, C.redDk, C.redDk], pat } = {}, arm = false) {
  const [m, hi, lo, dk, x5] = c;
  return (x, y, z) => {
    const e = Math.abs(x), zip = !arm && e < 0.02 && z < -0.4;
    if (pat === 'quadres') { const a = chk(arm ? x + z : x + 0.013, 0.05), b = chk(y, 0.05); return zip ? dk : a && b ? lo : a || b ? m : x5; }
    if (pat === 'barres') { if (arm) return chk(y + e * 0.4, 0.045) ? m : x5; return zip ? dk : chk(x + 0.0225, 0.045) ? x5 : m; }
    if (pat === 'reflectant') { const q = arm ? Math.abs(e - 0.36) < 0.03 : (y > 1.17 && y < 1.22) || (y > 1.31 && y < 1.36) || (e > 0.1 && e < 0.14 && y > 1.22); return zip ? dk : q ? x5 : y < 1.1 ? lo : y > 1.44 ? hi : m; }
    if (pat === 'cross') { const d = arm ? e - 0.3 : y - 1.24 + Math.abs(x) * 0.9; return d > 0.12 ? x5 : d > 0.06 ? hi : d < -0.12 ? lo : m; }
    if (pat === 'etiqueta') { if (arm) return e > 0.38 && z < -0.93 ? hi : m; if (z < -0.36 && y > 1.45 && y < 1.5 && e < 0.09) return x5; if (z < -0.36 && e < 0.09 - Math.max(0, 1.3 - y) * 0.35) return e < 0.013 && chk(y, 0.05) ? m : hi; return m; }
    if (pat === 'serrells' && arm) return chk(x + z, 0.05) && y < 1.24 ? x5 : y > 1.36 ? hi : m;
    if (zip) return x5;
    if (arm) return e > 0.43 || y > 1.36 ? hi : e > 0.34 ? m : lo;
    return y < 1.12 ? dk : y < 1.2 ? lo : y > 1.44 ? hi : m;
  };
}
function pantsOf({ c = [C.dark, C.mid, 0x141415], pat } = {}) {
  const [m, hi, lo] = c;
  return (x, y, z) => {
    const q = rnd(Math.floor(x * 12), Math.floor(y * 12), Math.floor(z * 12)), e = Math.abs(x), knee = z < -0.62 && y > 0.74;
    if (pat === 'genolls' && knee) return 0x18191b;
    if (pat === 'cross') return knee ? hi : e > 0.32 ? lo : chk(z + y, 0.12) ? m : hi;
    if (pat === 'quadres') { const a = chk(z + x, 0.05), b = chk(y, 0.05); return a && b ? lo : a || b ? m : hi; }
    if (pat === 'xaps') return e < 0.1 ? 0x31507c : e > 0.36 && chk(y + z, 0.05) ? hi : q > 0.6 ? lo : m;
    return q > 0.72 ? hi : q > 0.35 ? m : lo;
  };
}

// Suzuki Intruder dels 90: custom baixa i llarga, motor en V i molt de cromat
function intruder(B) {
  const CR = 0xd6dadd, chrome = (x, y, z) => (Math.floor((y + z * 0.4) / 0.025) % 3 ? CR : 0xaeb4b9), b = new Vox(0.025), f = new Vox(0.025), lamp = new Vox(0.0125), lights = new Vox(0.025);
  // bressol, cardan i motor
  b.cap2([0.1, 0.24, -1.02], [0.05, 0.9, -1.24], 0.026, 0.026, B.frame).cap2([0.12, 0.23, -1.02], [0.12, 0.23, -0.34], 0.026, 0.026, B.frame).cap2([0.12, 0.23, -0.34], [0.1, 0.66, -0.2], 0.026, 0.026, B.frame);
  b.cap2([0.12, 0.34, -0.36], [0.12, 0.33, 0.0], 0.045, 0.04, chrome).cap2([0.14, 0.36, -0.02], [0.15, 0.68, 0.06], 0.032, 0.032, (x, y) => (Math.floor(y / 0.025) % 2 ? CR : 0x3a3d40));
  b.box(-0.16, 0.25, -0.96, 0.16, 0.48, -0.42, 0x8d9398);
  b.fill(-0.2, 0.25, -0.96, 0.2, 0.49, -0.42, (x, y, z) => Math.abs(x) > 0.15 && (Math.hypot(y - 0.37, z + 0.8) < 0.11 || Math.hypot(y - 0.37, z + 0.57) < 0.1), CR);
  for (const z of [-0.98, -0.46]) b.cap([0, 0.46, -0.72], [0, 0.75, z], 0.12, 0.13, (x, y) => (y > 0.71 ? CR : Math.floor(y / 0.025) % 2 ? 0xb9bfc3 : 0x3b3f43));
  b.cap2([0.13, 0.66, -0.72], [0.17, 0.66, -0.72], 0.075, 0.075, CR);
  // dipòsit en forma de gota amb filet clar
  b.fill(-0.2, 0.74, -1.24, 0.2, 1.0, -0.5, (x, y, z) => { const k = (z + 1.24) / 0.74, w = 0.185 * Math.sin(Math.PI * Math.min(1, 0.2 + k * 0.85)) ** 0.6, h = 0.125 * (1 - k * 0.45), c = 0.87 - k * 0.05; return k < 1 && (x / w) ** 2 + ((y - c) / h) ** 2 < 1; },
    (x, y, z) => { const d = y - 0.865 + (z + 1.24) * 0.07; return Math.abs(x) < 0.025 ? CR : Math.abs(d) < 0.013 && z > -1.16 ? 0xe6d2a0 : B.white; });
  b.box(-0.04, 0.97, -1.02, 0.04, 1.0, -0.94, CR);
  // seient de dos nivells, respatller i tapes laterals
  b.fill(-0.18, 0.64, -0.56, 0.18, 0.76, 0.02, (x, y, z) => Math.abs(x) < 0.17 - Math.max(0, -0.36 - z) * 0.35 && y < 0.7 + Math.max(0, z + 0.14) * 0.4, 0x18181a);
  b.box(-0.11, 0.74, -0.02, 0.11, 0.82, 0.24, 0x18181a);
  b.cap2([0.1, 0.72, 0.2], [0.085, 1.12, 0.33], 0.016, 0.016, CR).cap([-0.085, 1.12, 0.33], [0.085, 1.12, 0.33], 0.016, 0.016, CR).box(-0.09, 0.95, 0.26, 0.09, 1.1, 0.31, 0x18181a);
  b.box2(0.1, 0.5, -0.36, 0.15, 0.64, -0.16, (x, y) => (y > 0.61 ? CR : B.white));
  // parafang del darrere, ample i embolcallat
  b.fill(-0.13, 0.4, -0.3, 0.13, 0.78, 0.44, (x, y, z) => { const r = Math.hypot(y - 0.33, z), a = Math.atan2(z, y - 0.33), e = Math.abs(x); return a > -0.55 && a < 1.42 && (e < 0.105 ? r > 0.365 && r < 0.4 : r > 0.31 && r < 0.4); }, (x, y) => (Math.abs(x) < 0.012 ? 0xe6d2a0 : B.white));
  // dos tubs cromats a la dreta
  b.cap([0.13, 0.62, -1.06], [0.21, 0.3, -0.86], 0.035, 0.035, CR).cap([0.21, 0.3, -0.86], [0.225, 0.29, 0.38], 0.04, 0.052, (x, y, z) => (z > 0.36 ? 0x1b1b1d : chrome(x, y, z)));
  b.cap([0.14, 0.62, -0.5], [0.23, 0.43, -0.34], 0.035, 0.035, CR).cap([0.23, 0.43, -0.34], [0.235, 0.42, 0.3], 0.038, 0.048, (x, y, z) => (z > 0.28 ? 0x1b1b1d : chrome(x, y, z)));
  // estreps avançats i far rodó
  b.cap2([0.12, 0.3, -1.06], [0.32, 0.3, -1.06], 0.018, 0.018, CR);
  b.cap([0, 0.93, -1.36], [0, 0.93, -1.46], 0.085, 0.105, CR);
  lamp.fill(-0.1, 0.83, -1.6, 0.1, 1.03, -1.5, (x, y, z) => Math.hypot(x, y - 0.93) < 0.088 && z > -1.575 && z < -1.55, (x, y) => (Math.hypot(x, y - 0.93) < 0.04 ? 0xffffff : Math.floor(x / 0.025) % 2 ? 0xe8dfc0 : 0xf6efd4));
  lights.box(-0.06, 0.57, 0.38, 0.06, 0.63, 0.43, C.tailLo).box2(0.15, 0.68, 0.24, 0.2, 0.73, 0.29, 0xf67917).box2(0.17, 0.86, -1.42, 0.22, 0.91, -1.37, 0xffa040);
  // forquilla llarga i inclinada, manillar enrere i parafang prim
  f.cap2([0.085, 0.365, -0.5], [0.085, 1.0, -0.12], 0.027, 0.03, chrome).box(-0.12, 0.78, -0.26, 0.12, 0.82, -0.18, CR).box(-0.12, 0.98, -0.16, 0.12, 1.02, -0.06, CR);
  f.fill(-0.08, 0.4, -0.92, 0.08, 0.82, -0.06, (x, y, z) => { const r = Math.hypot(y - 0.365, z + 0.5), a = Math.atan2(z + 0.5, y - 0.365), e = Math.abs(x); return a > -0.75 && a < 1.15 && (e < 0.06 ? r > 0.385 && r < 0.42 : r > 0.34 && r < 0.42); }, B.white);
  f.cap2([0.05, 1.0, -0.1], [0.16, 1.15, -0.04], 0.018, 0.018, CR).cap2([0.16, 1.15, -0.04], [0.33, 1.08, 0.08], 0.018, 0.018, CR).cap2([0.33, 1.08, 0.08], [0.4, 0.97, 0.27], 0.024, 0.026, (x, y, z) => (z > 0.13 ? 0x141416 : CR));
  f.cap2([0.3, 1.1, 0.05], [0.38, 1.27, 0.0], 0.012, 0.012, CR);
  f.fill(-0.46, 1.22, -0.03, 0.46, 1.33, 0.03, (x, y) => ((Math.abs(x) - 0.38) / 0.07) ** 2 + ((y - 1.28) / 0.05) ** 2 < 1, (x, y, z) => (z > 0 ? 0x9fb4c4 : CR));
  return { b, f, lamp, lights };
}

export function makeBike({ paint = {}, kit = '', look = {}, jaqueta = {}, pantalons = {} } = {}) {
  const ktm = kit === 'ktm', tuareg = kit === 'tuareg', africa = kit === 'africa', cf = kit === 'cf', dr = kit === 'dr', custom = kit === 'custom', rim = custom || dr ? 0xc9ced2 : undefined, twin = ktm || tuareg || africa || cf || dr, adv = !twin && !custom;
  const root = new THREE.Group();      // contacte de la roda del darrere amb el terra
  const pitch = new THREE.Group();     // cavallet
  root.add(pitch);

  const rear = new THREE.Group(); rear.position.set(0, 0.33, 0); rear.add(mesh(wheelVox(0.33, custom ? 0.105 : 0.085, rim)));
  const steer = new THREE.Group(); steer.position.set(0, 0, -1.2);
  const front = new THREE.Group(); front.position.set(0, 0.365, custom ? -0.5 : -0.3); front.add(mesh(wheelVox(0.365, 0.055, rim)));
  steer.add(front);

  const B = { ...BIKE, ...paint }, cus = custom && intruder(B), b = new Vox(0.025), radial = (y, z) => Math.hypot(y - 0.33, z);
  // basculant, xassís, motor monocilíndric i cubrecàrter gris
  b.box2(0.1, 0.28, -0.62, 0.145, 0.375, 0.06, (x, y, z) => (z > 0 ? B.alu : B.greyHi));
  b.box(-0.15, 0.36, -0.98, 0.15, 0.6, -0.5, C.dark);
  b.fill(-0.2, 0.36, -0.84, 0.2, 0.6, -0.54, (x, y, z) => Math.abs(x) > 0.14 && Math.hypot(y - 0.47, z + 0.69) < 0.115, (x, y, z) => (Math.hypot(y - 0.47, z + 0.69) < 0.06 ? 0x85898d : 0x64686c));
  b.box2(0.13, 0.6, -0.96, 0.19, 0.74, -0.7, B.grey);
  b.fill(-0.14, 0.2, -1.12, 0.14, 0.52, -0.5, (x, y, z) => { const h = z < -0.98 ? 0.23 + (-0.98 - z) * 1.9 : 0.23; return y > h && y < h + (z < -0.98 ? 0.11 : 0.09); }, B.greyHi);
  b.box(-0.12, 0.6, -1.1, 0.12, 0.88, -1.06, 0x25282b);
  b.cap2([0.13, 0.36, -0.52], [0.12, 0.86, -0.42], 0.034, 0.034, B.frame);
  b.cap2([0.12, 0.84, -0.42], [0.1, 0.9, 0.2], 0.03, 0.03, B.frame);
  b.fill(-0.15, 0.6, -0.5, 0.15, 0.88, -0.2, (x, y, z) => y > 0.6 + (z + 0.5) * 0.7, B.plastic);
  // franja "speedblock" de Yamaha: blocs vermells entre línies negres
  const band = (z) => 0.915 + (z + 1.4) * 0.3;
  const speed = (y, z) => {
    const d = Math.floor((y - band(z)) / 0.025);
    if (d === 0 || d === 4) return C.black;
    return d > 0 && d < 4 ? (((Math.floor(z / 0.025) % 4) + 4) % 4 === 0 ? B.white : B.red) : null;
  };
  // plàstics laterals del carenat, foscos a sota i blancs a dalt
  if (adv) b.fill(-0.27, 0.72, -1.4, 0.27, 1.1, -0.92, (x, y, z) => {
    const e = Math.abs(x), w = 0.255 - Math.max(0, -1.3 - z) * 0.8, lo = 0.73 + Math.max(0, -1.22 - z) * 0.9;
    return e > 0.13 && e < w && y > lo && y < band(z) + 0.2;
  }, (x, y, z) => speed(y, z) ?? (y > band(z) ? B.white : B.grey));
  // dipòsit blanc de 23 litres, baixant en punta fins al seient
  b.fill(-0.24, 0.74, -1.14, 0.24, 1.16, -0.44, (x, y, z) => {
    const k = (z + 1.14) / 0.7, hi = 1.17 - 0.23 * k * k, lo = 0.98 - 0.25 * k, w = 0.237 - Math.max(0, k - 0.45) * 0.11 - Math.max(0, y - hi + 0.09) * 0.9;
    return Math.abs(x) < w && y > lo && y < hi;
  }, ktm ? (x, y, z) => (Math.abs(x) < 0.07 ? C.dark : y < 1.0 - (z + 1.14) * 0.22 ? B.red : B.white) : dr ? B.white : twin ? (x, y, z) => (Math.abs(x) < 0.06 || y < 0.94 - (z + 1.14) * 0.2 ? C.dark : tuareg ? (y > 1.06 ? 0x9a9d9c : 0x1c1d20) : cf && y < 1.03 - (z + 1.14) * 0.2 ? B.grey : B.white) : B.white);
  b.box(-0.05, 1.14, -0.94, 0.05, 1.19, -0.84, B.plastic);
  // seient i cua fosca
  b.box(-0.13, 0.87, -0.54, 0.13, 0.93, -0.12, C.dark);
  b.box(-0.13, 0.88, -0.14, 0.13, 0.985, 0.2, C.dark);
  b.fill(-0.16, 0.8, -0.42, 0.16, 0.97, 0.3, (x, y, z) => { const k = (z + 0.42) / 0.72; return Math.abs(x) > 0.11 && y > 0.79 + k * 0.09 && y < 0.88 + k * 0.09; }, dr ? B.white : B.greyHi);
  b.box(-0.11, 0.84, 0.14, 0.11, 0.97, 0.33, B.plastic);
  // portapaquets d'alumini
  if (adv) b.fill(-0.13, 1.0, 0.04, 0.13, 1.025, 0.44, (x, y, z) => Math.abs(x) > 0.1 || ((Math.floor(z / 0.025) % 4) + 4) % 4 < 2, B.alu);
  if (adv) b.box2(0.08, 0.96, 0.24, 0.11, 1.0, 0.3, B.plastic);
  if (kit === 'maletes') {
    b.box2(0.3, 0.5, -0.22, 0.52, 0.92, 0.3, (x, y, z) => (y > 0.88 || Math.abs(Math.abs(x) - 0.3) < 0.02 || z > 0.27 || z < -0.19 ? 0xd4d8da : 0xaab0b4));
    b.fill(-0.26, 1.02, 0.02, 0.26, 1.2, 0.36, (x, y, z) => ((y - 1.1) / 0.1) ** 2 + ((z - 0.19) / 0.16) ** 2 < 1, (x) => (Math.abs(Math.abs(x) - 0.12) < 0.02 ? 0x23262a : 0x86c43a));
  }
  // portamatrícules penjat
  b.cap([0, 0.86, 0.32], [0, 0.66, 0.45], 0.035, 0.035, B.plastic);
  b.box(-0.09, 0.71, 0.4, 0.09, 0.8, 0.44, B.plastic);
  b.cap2([0.07, 0.79, 0.42], [0.2, 0.79, 0.42], 0.016, 0.016, B.plastic);
  // dos silenciadors alts, negres amb la puntera platejada
  b.cap2([0.1, 0.62, -0.98], [0.16, 0.52, -0.52], 0.026, 0.026, 0x6a5038);
  b.cap2([0.16, 0.52, -0.52], [0.17, 0.78, -0.24], 0.028, 0.028, 0x4a3a2c);
  if (!twin) {
  b.cap2([0.19, 0.8, -0.18], [0.215, 0.925, 0.27], 0.068, 0.078, B.plastic);
  b.fill(-0.31, 0.83, 0.25, 0.31, 1.03, 0.37, (x, y) => { const e = Math.abs(Math.abs(x) - 0.217), h = Math.abs(y - 0.932); return e < 0.085 && h < 0.085 && e + h < 0.125; },
    (x, y, z) => (z > 0.33 && Math.hypot(Math.abs(x) - 0.217, y - 0.932) < 0.04 ? -1 : B.alu));
  b.fill(-0.3, 0.88, 0.3, 0.3, 0.99, 0.335, (x, y) => Math.hypot(Math.abs(x) - 0.217, y - 0.932) < 0.04, C.black);
  }
  b.box2(0.15, 0.36, -0.58, 0.32, 0.39, -0.53, C.grey);
  if (ktm) {
    // KTM 1290 Super Adventure R: xassís multitubular taronja i motor en V
    for (const [p, q] of [[[0.16, 0.92, -1.08], [0.17, 0.62, -0.78]], [[0.17, 0.62, -0.78], [0.16, 0.86, -0.62]], [[0.16, 0.86, -0.62], [0.17, 0.5, -0.44]], [[0.16, 0.92, -1.08], [0.16, 0.86, -0.4]], [[0.15, 0.86, -0.4], [0.12, 0.92, 0.16]], [[0.16, 0.6, -0.4], [0.12, 0.88, 0.08]]]) b.cap2(p, q, 0.024, 0.024, B.red);
    b.cap([0, 0.5, -0.76], [0, 0.78, -0.98], 0.13, 0.12, (x, y) => (Math.floor(y / 0.025) % 2 ? 0x5a5e62 : 0x2a2c2e)).cap([0, 0.5, -0.66], [0, 0.8, -0.5], 0.12, 0.11, (x, y) => (Math.floor(y / 0.025) % 2 ? 0x5a5e62 : 0x2a2c2e));
    // dipòsit de sella: dues bosses que baixen fins al costat del motor
    b.fill(-0.32, 0.4, -1.3, 0.32, 1.06, -0.7, (x, y, z) => {
      const e = Math.abs(x), k = (1.06 - y) / 0.66, c = -1.04 + k * 0.08, half = 0.25 - k * 0.09;
      return e > 0.15 && e < 0.3 - Math.max(0, k - 0.75) * 0.35 - Math.max(0, 0.25 - k) * 0.22 && Math.abs(z - c) < half;
    }, (x, y, z) => { const d = y - 0.74 - (z + 1.04) * 0.55; const t = (z + 1.3) / 0.6, zig = 0.965 - t * 0.02 + (Math.floor(t * 4) % 2 ? 0.02 : -0.012);
      if (d < 0.02 && z > -1.0 && y > 0.5) return B.white;
      if (d < 0.0) return 0x1a1b1e;
      if (d < 0.1 && z < -0.94) return y < 0.8 - (z + 1.3) * 0.1 && z > -1.24 ? 0x1a1b1e : 0xeef0f1;
      return Math.abs(y - zig + 0.035) < 0.055 - Math.abs(t - 0.45) * 0.05 && t > 0.12 && t < 0.85 ? B.red : B.white; });
    // morro i galtes del carenat
    b.fill(-0.24, 0.92, -1.54, 0.24, 1.36, -1.08, (x, y, z) => {
      const e = Math.abs(x), n = -1.5 + (y - 0.96) * 0.42, w = 0.11 + (z - n) * 0.32 - Math.max(0, y - 1.2) * 0.2;
      return z > n && e < Math.min(0.235, w) && (z < n + 0.1 || e > w - 0.05) && z < -1.12 - Math.max(0, y - 1.05) * 0.5;
    }, (x, y, z) => (y > 1.04 + (z + 1.5) * 0.25 || Math.abs(x) < 0.09 ? 0x17181b : 0xeef0f1));
    b.box(-0.13, 1.18, -1.22, 0.13, 1.34, -1.18, (x, y) => (Math.abs(x) < 0.11 && y > 1.2 && y < 1.32 ? 0x6fa8e0 : B.plastic));
    // cua, seient de dues peces, portapaquets i silenciador gros a la dreta
    b.fill(-0.17, 0.84, -0.4, 0.17, 1.0, 0.36, (x, y, z) => { const k = (z + 0.4) / 0.76; return Math.abs(x) > 0.11 && Math.abs(x) < 0.165 - k * 0.04 && y > 0.84 + k * 0.07 && y < 0.93 + k * 0.07; }, (x, y, z) => { const k = (z + 0.4) / 0.76; return y > 0.9 + k * 0.07 ? B.white : z > 0.0 && z < 0.16 ? B.red : 0xeef0f1; });
    b.fill(-0.16, 0.62, -0.42, 0.16, 0.86, 0.06, (x, y, z) => { const k = (z + 0.42) / 0.48; return Math.abs(x) > 0.12 && Math.abs(x) < 0.155 && y > 0.6 + k * 0.22 && y < 0.86; }, (x, y, z) => (y < 0.645 + (z + 0.42) / 0.48 * 0.22 ? 0xeef0f1 : 0x24262a));
    b.box2(0.09, 1.0, 0.0, 0.125, 1.03, 0.4, B.plastic).box(-0.12, 1.0, 0.34, 0.12, 1.03, 0.4, B.plastic);
    b.cap([0.19, 0.64, -0.26], [0.235, 0.88, 0.3], 0.09, 0.104, (x, y, z) => (z < -0.12 ? 0x1c1d20 : z > 0.26 ? 0x6e7276 : y > 0.82 + z * 0.4 ? 0xc6cacd : 0xa4a8ac));
    for (const [p, q] of [[[0.2, 0.42, -0.8], [0.31, 0.44, -1.2]], [[0.31, 0.44, -1.2], [0.33, 0.62, -1.3]], [[0.33, 0.62, -1.3], [0.34, 0.66, -1.0]], [[0.34, 0.66, -1.0], [0.22, 0.62, -0.72]], [[0.32, 0.44, -1.06], [0.34, 0.65, -1.16]]]) b.cap2(p, q, 0.021, 0.021, B.red);
    b.box(-0.14, 0.24, -1.12, 0.14, 0.3, -0.6, 0xb8b2a4);
  } else if (dr) {
    // Suzuki DR 650 RSE del 1994, a partir d'una foto: tota blava, amb pinzellades blanques i roses
    const md = (a, n) => ((a % n) + n) % n, splash = (y, z, y0) => (md(z + (y - y0) * 0.55, 0.125) < 0.034 ? 0xf2eef4 : md(z - (y - y0) * 0.55 + 0.03, 0.125) < 0.03 ? 0xe8788c : null);
    b.fill(-0.15, 0.5, -0.96, 0.15, 0.84, -0.62, (x, y, z) => Math.abs(z + 0.8 - (y - 0.5) * -0.12) < 0.14, (x, y) => (Math.floor(y / 0.025) % 2 ? 0x44484c : 0x1b1c1e));
    b.cap2([0.13, 0.5, -0.5], [0.12, 0.42, -0.06], 0.026, 0.026, B.alu).cap2([0.13, 0.62, -0.42], [0.12, 0.42, -0.1], 0.022, 0.022, B.alu);
    // dipòsit i carenat d'una peça que baixen fins al motor
    b.fill(-0.28, 0.62, -1.42, 0.28, 1.12, -0.6, (x, y, z) => {
      const e = Math.abs(x), k = (z + 1.42) / 0.82, lo = k < 0.24 ? 0.94 - k * 1.3 : k < 0.42 ? 0.63 + (k - 0.24) * 0.3 : 0.68 + (k - 0.42) * 0.5, hi = 1.12 - k * 0.12;
      return e > 0.13 && e < 0.245 - Math.max(0, 0.22 - k) * 0.35 - Math.max(0, k - 0.7) * 0.25 - Math.max(0, y - hi + 0.05) * 0.8 && y > lo && y < hi;
    }, (x, y, z) => (y < 0.84 && y > 0.68 && z < -0.98 && z > -1.28 ? splash(y, z, 0.68) ?? B.white : B.white));
    b.fill(-0.22, 0.96, -1.54, 0.22, 1.34, -1.1, (x, y, z) => {
      const e = Math.abs(x), n = -1.51 + (y - 0.98) * 0.5, w = 0.13 + (z - n) * 0.22 - Math.max(0, y - 1.2) * 0.4 - Math.max(0, 1.05 - y) * 0.7;
      return z > n && e < w && (z < n + 0.1 || e > w - 0.045) && z < -1.13 - Math.max(0, y - 1.1) * 0.35;
    }, (x, y, z) => (Math.abs(x) < 0.105 && y > 1.03 && y < 1.2 && z < -1.3 ? 0x141517 : y > 1.29 ? C.dark : B.white));
    b.box(-0.11, 1.16, -1.2, 0.11, 1.31, -1.16, (x, y) => (Math.hypot(Math.abs(x) - 0.05, y - 1.24) < 0.04 ? 0xdfe6ea : B.plastic));
    // tapes laterals amb el dibuix, cua blava i portapaquets gris
    b.fill(-0.17, 0.6, -0.44, 0.17, 0.9, 0.16, (x, y, z) => { const k = (z + 0.44) / 0.6, e = Math.abs(x); return e > 0.12 && e < 0.165 && y > 0.6 + k * 0.17 && y < 0.8 + k * 0.1; }, (x, y, z) => (z > -0.3 && y < 0.79 + (z + 0.3) * 0.3 ? splash(y, z, 0.65) ?? B.white : B.white));
    b.fill(-0.15, 0.86, -0.1, 0.15, 1.02, 0.42, (x, y, z) => { const k = (z + 0.1) / 0.52, e = Math.abs(x); return e < 0.15 - k * 0.05 && (e > 0.1 || y < 0.9 + k * 0.08) && y > 0.86 + k * 0.05 && y < 0.93 + k * 0.05; }, B.white);
    b.cap2([0.13, 0.86, -0.02], [0.12, 1.07, 0.16], 0.016, 0.016, 0x8a8f94).cap2([0.12, 1.0, -0.04], [0.1, 1.1, 0.44], 0.018, 0.018, 0x8a8f94);
    for (const z of [0.16, 0.3, 0.43]) b.cap([-0.11, 1.03 + (z + 0.04) * 0.19, z], [0.11, 1.03 + (z + 0.04) * 0.19, z], 0.015, 0.015, 0x8a8f94);
    b.cap([0.2, 0.7, -0.2], [0.225, 0.84, 0.28], 0.066, 0.07, (x, y, z) => (z > 0.24 || z < -0.16 ? C.dark : 0xb4b8bb));
  } else if (twin) {
    // Aprilia Tuareg 660 i Honda Africa Twin 1100: bicilíndrics en línia
    const w0 = africa ? 0.3 : 0.255;
    b.fill(-0.17, 0.42, -0.98, 0.17, 0.84, -0.56, (x, y, z) => Math.abs(z + 0.8 - (y - 0.42) * -0.25) < 0.15, (x, y) => (y > 0.6 && Math.floor(y / 0.025) % 2 ? 0x54585c : 0x2c2e31));
    for (const [p, q] of [[[0.15, 0.94, -1.08], [0.165, 0.5, -0.94]], [[0.16, 0.92, -1.0], [0.16, 0.56, -0.44]], [[0.14, 0.88, -0.42], [0.11, 0.94, 0.2]], [[0.15, 0.56, -0.42], [0.11, 0.9, 0.1]]]) b.cap2(p, q, 0.024, 0.024, B.frame);
    // galtes: panell gran de color amb la part de baix negra i entrada d'aire
    b.fill(-0.32, africa ? 0.6 : 0.66, -1.44, 0.32, 1.14, -0.68, (x, y, z) => {
      const e = Math.abs(x), k = (z + 1.44) / 0.76, lo = africa ? 0.64 + Math.abs(k - 0.42) * 0.62 : 0.72 + Math.max(0, k - 0.3) * 0.3 + Math.max(0, 0.3 - k) * 0.9, hi = 1.12 - k * (africa ? 0.12 : 0.17);
      return e > 0.14 && e < w0 - Math.max(0, 0.25 - k) * 0.35 - Math.max(0, k - 0.75) * 0.3 - Math.max(0, y - hi + 0.05) * 0.8 && y > lo && y < hi;
    }, (x, y, z) => {
      const k = (z + 1.44) / 0.76, d = y - (africa ? 0.86 - k * 0.1 : 0.88 - k * 0.02);
      if (africa) return k > 0.12 && k < 0.42 && d < -0.02 ? (Math.floor(y / 0.025) % 2 ? 0x101113 : 0x34373b) : d < -0.06 ? 0x1b1c1f : Math.abs(d - 0.015 - (k - 0.5) * 0.1) < 0.013 ? B.red : B.white;
      if (cf) { const q = y - 0.78 - k * 0.24; return q < 0 ? 0x17181b : q < 0.1 && k < 0.62 ? B.white : q < 0.125 && k < 0.7 ? B.red : B.grey; }
      return k < 0.5 && y > 0.93 + k * 0.1 && y < 1.075 - k * 0.02 ? B.red : d < -0.02 && k > 0.1 && k < 0.5 && Math.floor(y / 0.025) % 2 ? 0x303338 : 0x15161a;
    });
    // morro
    b.fill(-0.24, 0.96, -1.54, 0.24, 1.38, -1.1, (x, y, z) => {
      const e = Math.abs(x), n = -1.51 + (y - 0.98) * (africa ? 0.5 : 0.3), w = (africa ? 0.17 : 0.125) + (z - n) * 0.2 - Math.max(0, y - 1.22) * 0.35 - Math.max(0, 1.06 - y) * 0.7;
      return z > n && e < w && (z < n + 0.1 || e > w - 0.045) && z < -1.13 - Math.max(0, y - 1.1) * 0.35;
    }, (x, y, z) => (africa ? (y < 1.18 && Math.abs(x) < 0.17 && z < -1.3 ? 0x141517 : y > 1.3 ? C.dark : B.white) : cf ? (y > 1.27 ? C.dark : Math.abs(x) < 0.1 && z < -1.3 && y > 1.04 ? 0x141517 : y < 1.05 ? 0x17181b : B.white) : y < 1.05 ? B.red : 0x15161a));
    b.box(-0.12, 1.17, -1.21, 0.12, 1.35, -1.17, (x, y) => (Math.abs(x) < 0.1 && y > 1.19 && y < 1.33 ? 0x6fa8e0 : B.plastic));
    // cua, portapaquets, cubrecàrter i un sol silenciador a la dreta
    b.fill(-0.17, 0.84, -0.42, 0.17, 1.0, 0.36, (x, y, z) => { const k = (z + 0.42) / 0.78; return Math.abs(x) > 0.11 && Math.abs(x) < 0.165 - k * 0.04 && y > 0.83 + k * 0.08 && y < 0.93 + k * 0.07; }, (x, y, z) => (z < -0.12 ? 0x17181a : B.white));
    b.box2(0.09, 1.0, 0.02, 0.125, 1.03, 0.42, africa ? B.alu : B.plastic).box(-0.12, 1.0, 0.36, 0.12, 1.03, 0.42, africa ? B.alu : B.plastic);
    b.cap([0.19, 0.66, -0.26], [0.23, 0.92, 0.3], africa ? 0.09 : 0.072, africa ? 0.098 : 0.08, (x, y, z) => (z > 0.23 || z < -0.17 ? C.dark : africa ? 0xa9adb1 : z > 0.02 ? 0x9b9fa3 : 0x1b1c1f));
    if (cf) for (const [p, q] of [[[0.16, 0.4, -0.94], [0.28, 0.62, -1.02]], [[0.28, 0.62, -1.02], [0.29, 0.82, -1.14]], [[0.29, 0.82, -1.14], [0.17, 0.86, -1.36]]]) b.cap2(p, q, 0.02, 0.02, B.frame);
    if (tuareg) {
      for (const [p, q] of [[[0.17, 0.46, -0.86], [0.29, 0.6, -1.0]], [[0.29, 0.6, -1.0], [0.3, 1.02, -0.98]], [[0.3, 1.02, -0.98], [0.28, 1.05, -1.2]], [[0.28, 1.05, -1.2], [0.17, 0.94, -1.47]], [[0.295, 0.8, -0.99], [0.26, 0.82, -1.3]], [[0.26, 0.82, -1.3], [0.17, 0.93, -1.46]]]) b.cap2(p, q, 0.021, 0.021, B.frame);
      b.cap([-0.18, 0.94, -1.47], [0.18, 0.94, -1.47], 0.02, 0.02, B.frame).box2(0.225, 0.9, -1.45, 0.315, 0.99, -1.38, 0x121214);
    }
    if (africa) {
      b.cap2([0.15, 0.4, -1.0], [0.27, 0.62, -1.12], 0.02, 0.02, B.alu).cap2([0.27, 0.62, -1.12], [0.3, 0.9, -1.2], 0.02, 0.02, B.alu).cap2([0.3, 0.9, -1.2], [0.2, 0.92, -1.38], 0.02, 0.02, B.alu);
    }
  } else {
  // defenses tubulars amb bossetes
  const bar = [[0.13, 0.36, -0.96], [0.255, 0.58, -1.04], [0.285, 0.8, -1.12], [0.28, 0.87, -1.28], [0.2, 0.86, -1.42]];
  for (let n = 0; n < bar.length - 1; n++) b.cap2(bar[n], bar[n + 1], 0.02, 0.02, B.frame);
  b.cap([-0.2, 0.86, -1.42], [0.2, 0.86, -1.42], 0.02, 0.02, B.frame);
  b.fill(-0.32, 0.68, -1.2, 0.32, 0.87, -0.94, (x, y, z) => Math.abs(x) > 0.25 && y > 0.68 + Math.abs(z + 1.06) * 0.9 && y < 0.87, (x, y, z) => {
    const edge = y - 0.68 - Math.abs(z + 1.06) * 0.9 < 0.03 || y > 0.85;
    return Math.abs(x) > 0.295 && edge ? 0xc9ccd0 : 0x131315;
  });
  // carenat del far: morro blanc en V, tapa gris i laterals foscos
  }
  const nose = (y) => -1.52 + (y - 0.98) * 0.46, lensW = (y) => 0.058 + (y - 1.04) * 0.17;
  if (adv) {
  b.fill(-0.2, 0.98, -1.53, 0.2, 1.38, -1.12, (x, y, z) => {
    const w = Math.min(0.165, 0.075 + (y - 0.98) * 0.42), d = z - nose(y);
    if (d < 0.03 && y > 1.05 && y < 1.31 && Math.abs(x) < lensW(y)) return false;
    return Math.abs(x) < w && d > 0 && (d < 0.1 || (Math.abs(x) > w - 0.045 && z < -1.14 - (1.38 - y) * 0.1));
  }, (x, y, z) => {
    if (y > 1.05 && y < 1.31 && Math.abs(x) < lensW(y) + 0.012 && z < nose(y) + 0.09) return C.black;
    if (z > nose(y) + 0.12) return B.grey;
    return y > 1.3 ? 0x9a9fa5 : B.white;
  });
  b.box(-0.13, 1.14, -1.24, 0.13, 1.3, -1.19, (x, y) => (Math.hypot(x + 0.03, y - 1.225) < 0.05 ? 0x8fb4d8 : B.plastic));
  b.cap2([0.13, 1.04, -1.36], [0.24, 1.05, -1.36], 0.015, 0.015, B.plastic);
  }

  const lights = new Vox(0.025);
  lights.box(-0.075, 0.87, 0.325, 0.075, 0.955, 0.36, (x) => (Math.abs(x) < 0.026 ? 0x5a1014 : Math.abs(x) < 0.05 ? C.tail : C.tailLo));
  lights.box2(0.19, 0.765, 0.4, 0.245, 0.815, 0.45, 0xf67917);
  if (adv || dr) lights.box2(0.23, 1.025, -1.39, 0.3, 1.075, -1.34, 0xffa040);
  if (tuareg) lights.box2(0.24, 0.915, -1.462, 0.3, 0.975, -1.45, 0xfff4d8);
  const tail = mesh(cus ? cus.lights : lights, glowMat);

  // òptica trapezoïdal amb dues làmpades i graella protectora
  const lamp = new Vox(0.0125);
  // KTM: dues òptiques verticals de LED separades per una franja negra
  if (ktm) lamp.fill(-0.1, 0.98, -1.53, 0.1, 1.24, -1.36, (x, y, z) => { const e = Math.abs(x); return e > 0.016 && e < 0.092 - Math.abs(y - 1.12) * 0.2 && Math.abs(z + 1.5 - (y - 0.96) * 0.42 + 0.008) < 0.014; },
    (x, y) => { const e = Math.abs(x); return e > 0.062 || y < 1.0 || y > 1.215 ? 0xffffff : Math.floor((y - 0.98) / 0.05) % 2 ? 0xdfe8f0 : 0x5a6672; });
  // Africa Twin: dos ulls inclinats · Tuareg: dues òptiques a dalt, una a baix i marc de llum
  else if (africa) lamp.fill(-0.17, 1.02, -1.54, 0.17, 1.18, -1.36, (x, y, z) => { const e = Math.abs(x); return e > 0.022 && e < 0.155 && Math.abs(y - 1.085 - (e - 0.08) * 0.35) < 0.044 - Math.max(0, 0.05 - e) * 0.5 && Math.abs(z + 1.51 - (y - 0.98) * 0.5 + 0.01) < 0.016; },
    (x, y) => { const e = Math.abs(x), c = y - 1.085 - (e - 0.08) * 0.35; return c > 0.022 || e > 0.138 ? 0xffffff : Math.abs(e - 0.085) < 0.03 ? 0xe4eef8 : 0x55606c; });
  else if (dr) lamp.fill(-0.1, 1.05, -1.55, 0.1, 1.18, -1.34, (x, y, z) => Math.abs(x) < 0.09 && y > 1.055 && y < 1.175 && Math.abs(z + 1.51 - (y - 0.98) * 0.5 + 0.012) < 0.016, (x, y) => (Math.hypot(x, y - 1.115) < 0.032 ? 0xfffbe6 : ((Math.floor(x / 0.0125) % 3) + 3) % 3 ? 0xe2e4da : 0xb8beb8));
  // CFMOTO: òptica central doble entre dues urpes de LED
  else if (cf) lamp.fill(-0.13, 1.05, -1.55, 0.13, 1.27, -1.36, (x, y, z) => { const e = Math.abs(x), on = Math.abs(z + 1.51 - (y - 0.98) * 0.3 + 0.012) < 0.015; return on && ((e < 0.05 && y > 1.07 && y < 1.2) || (e > 0.066 && e < 0.092 && y > 1.07 && y < 1.25) || (e > 0.04 && e < 0.092 && y > 1.225 && y < 1.25)); },
    (x, y) => (Math.abs(x) > 0.055 || y > 1.21 ? 0xffffff : Math.hypot(x, y - 1.105) < 0.027 || Math.hypot(x, y - 1.165) < 0.027 ? 0xe4eef8 : 0x30363c));
  else if (tuareg) lamp.fill(-0.15, 1.05, -1.55, 0.15, 1.24, -1.36, (x, y, z) => { const e = Math.abs(x); return y > 1.055 + e * 0.62 && y < 1.15 + e * 0.5 && e < 0.135 && Math.abs(z + 1.51 - (y - 0.98) * 0.3 + 0.012) < 0.015; },
    (x, y) => { const e = Math.abs(x), d = y - 1.055 - e * 0.62; return d < 0.022 ? 0xffffff : e < 0.014 ? 0x9aa4ac : Math.floor((y + e * 0.4) / 0.025) % 2 ? 0x2a2e33 : 0x6c767e; });
  else lamp.fill(-0.12, 1.05, -1.53, 0.12, 1.31, -1.33, (x, y, z) => Math.abs(x) < lensW(y) && Math.abs(z - nose(y) + 0.012) < 0.016, (x, y) => {
    if (((Math.floor(x / 0.0125) % 5) + 5) % 5 === 0 || Math.floor(y / 0.0125) % 5 === 0) return 0x101113;
    const r = Math.min(Math.hypot(x, y - 1.105), Math.hypot(x, y - 1.225));
    return r < 0.03 ? 0xfffbe6 : r < 0.05 ? 0xf3ead0 : 0x8b979f;
  });

  // pantalla alta transparent
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.38, 6, 1), new THREE.MeshLambertMaterial({ color: 0xc4d3dc, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }));
  const gp = glass.geometry.attributes.position;
  for (let i = 0; i < gp.count; i++) { const x = gp.getX(i) * (gp.getY(i) > 0 ? 0.68 : 1); gp.setX(i, x); gp.setZ(i, x * x * 3.6); }
  glass.geometry.computeVertexNormals();
  glass.position.set(0, 1.5, -1.3); glass.rotation.x = -0.4;
  if (tuareg) { glass.scale.set(1, 1.2, 1); glass.position.set(0, 1.5, -1.3); glass.rotation.x = -0.36; }
  if (dr) { glass.scale.set(0.8, 0.62, 1); glass.position.set(0, 1.39, -1.27); glass.rotation.x = -0.6; }
  if (cf) { glass.scale.set(0.95, 1.05, 1); glass.position.set(0, 1.48, -1.3); glass.rotation.x = -0.34; }
  if (africa) { glass.scale.set(1.05, 0.95, 1); glass.position.set(0, 1.48, -1.24); glass.rotation.x = -0.45; }
  if (ktm) { glass.scale.set(0.95, 0.72, 1); glass.position.set(0, 1.42, -1.27); glass.rotation.x = -0.5; }

  const label = (w, h, draw) => new THREE.MeshLambertMaterial({ map: canvasTexture(w, h, draw), transparent: true, alphaTest: 0.4 });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.19), label(62, 42, (g, w, h) => {
    g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e6e6e4'; g.fillRect(2, 2, w - 4, h - 4);
    g.fillStyle = '#111'; g.font = 'bold 17px monospace'; g.textAlign = 'center';
    g.fillText('TR·CAT', w / 2, 27, w - 8);
  }));
  plate.position.set(0, custom ? 0.45 : 0.63, custom ? 0.48 : 0.53); plate.rotation.x = -0.32;
  const name = label(128, 26, (g, w) => {
    g.fillStyle = custom ? '#f0dca8' : '#17181a'; g.font = 'italic 900 23px Arial, sans-serif'; g.textAlign = 'center';
    if (custom) g.fillText('Intruder', w / 2, 21, w - 6); else if (twin) { g.fillStyle = africa ? '#17181a' : '#ffffff'; g.fillText(ktm ? 'KTM' : dr ? 'DR' : cf ? '450MT' : africa ? 'Africa Twin' : 'aprilia', w / 2, 21, w - 6); } else g.fillText('TÉNÉRÉ', w / 2, 23, w - 6);
  });

  const chassis = new THREE.Group();
  chassis.add(mesh(cus ? cus.b : b, glossMat), tail, mesh(cus ? cus.lamp : lamp, glowMat), plate); if (!custom) chassis.add(glass);
  for (const sd of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.05), name);
    t.position.set(sd * (africa ? 0.308 : ktm ? 0.305 : cf ? 0.28 : dr ? 0.255 : tuareg ? 0.268 : custom ? 0.192 : 0.245), africa ? 0.955 : ktm ? 0.735 : tuareg ? 0.9 : cf ? 0.94 : custom ? 0.82 : 1.0, tuareg || ktm ? -1.17 : custom ? -0.98 : twin ? -1.03 : -0.77); if (twin) t.scale.setScalar(dr ? 2.3 : 1.35); t.rotation.set(0, sd * Math.PI / 2, 0);
    chassis.add(t);
  }

  // direcció: forquilla negra amb manxes, parafang blanc, paramans i retrovisors
  const f = new Vox(0.025);
  f.cap2([0.095, 0.365, -0.3], [0.095, 0.66, -0.19], 0.036, 0.036, (x, y) => (y > 0.47 && y < 0.55 && Math.abs(x) > 0.105 ? (dr ? 0x9aa0a5 : 0xe8402c) : dr ? 0xb4b9bd : B.plastic));
  f.cap2([0.095, 0.66, -0.19], [0.095, 0.98, -0.07], 0.036, 0.036, (x, y) => (dr ? 0x1b1b1d : tuareg ? (Math.floor(y / 0.05) % 2 && x > 0 ? B.red : 0xc4c6c8) : ktm ? 0xa8a49a : Math.floor(y / 0.025) % 2 ? C.mid : C.black));
  f.box(-0.14, 0.98, -0.1, 0.14, 1.02, -0.02, B.alu);
  f.fill(-0.1, 0.5, -0.8, 0.1, 0.86, 0.14, (x, y, z) => {
    const r = Math.hypot(y - 0.365, z + 0.3), a = Math.atan2(z + 0.3, y - 0.365), e = Math.abs(x);
    if (e < 0.075) return r > 0.39 && r < 0.425 && a > -0.95 && a < 1.0;
    return r > 0.29 && r < 0.425 && a > -0.3 && a < 0.42;
  }, ktm ? 0xeef0f1 : tuareg ? (x, y, z) => (Math.abs(x) > 0.075 && z > -0.3 ? (y < 0.62 ? 0xd8dadb : B.red) : 0x17181b) : B.white);
  f.cap2([0, 1.08, 0.04], [0.3, 1.13, 0.13], 0.022, 0.022, B.plastic);
  f.cap2([0.28, 1.125, 0.13], [0.46, 1.13, 0.17], 0.03, 0.03, C.black);
  f.fill(-0.5, 1.04, 0.0, 0.5, 1.23, 0.09, (x, y, z) => { const e = Math.abs(x); return e > 0.27 && e < 0.49 && y > 1.05 + (e - 0.27) * 0.12 && y < 1.215 - Math.abs(e - 0.36) * 0.35 && z > 0.01 + (e - 0.27) * 0.16 && z < 0.055 + (e - 0.27) * 0.16; },
    (x, y) => (y > 1.17 ? C.mid : C.dark));
  f.cap2([0.3, 1.13, 0.1], [0.4, 1.36, 0.06], 0.014, 0.014, C.black);
  f.fill(-0.54, 1.33, 0.02, 0.54, 1.46, 0.085, (x, y) => ((Math.abs(x) - 0.44) / 0.09) ** 2 + ((y - 1.395) / 0.062) ** 2 < 1,
    (x, y, z) => (z > 0.055 && ((Math.abs(x) - 0.44) / 0.068) ** 2 + ((y - 1.395) / 0.044) ** 2 < 1 ? 0x9fb4c4 : C.dark));
  steer.add(mesh(cus ? cus.f : f, glossMat));
  pitch.add(rear, steer, chassis);

  // pilot
  const rider = new THREE.Group();
  const r = new Vox(0.025), pants = pantsOf(pantalons), jacket = jacketOf(jaqueta), sleeve = jacketOf(jaqueta, true);
  // a la custom es va més avall i amb els peus endavant
  const knee = custom ? [0.29, 1.06, -0.68] : [0.32, 0.87, -0.7], foot = custom ? [0.27, 0.66, -1.0] : [0.27, 0.47, -0.45];
  r.ell(0, 1.0, -0.22, 0.2, 0.14, 0.2, pants);
  r.cap2([0.12, 0.99, -0.27], knee, 0.105, 0.085, pants);
  r.cap2(knee, foot, 0.08, 0.062, pants);
  r.box2(0.2, foot[1] - 0.1, foot[2] - 0.23, 0.32, foot[1] + 0.01, foot[2] + 0.07, (x, y) => y < foot[1] - 0.07 ? C.black : C.boot);
  const spineZ = (y) => -0.22 - (y - 1.0) * 0.42;
  r.fill(-0.26, 1.02, -0.65, 0.26, 1.54, 0, (x, y, z) => {
    const t = (y - 1.02) / 0.52, rx = 0.175 + 0.07 * Math.sin(t * 2.2), rz = 0.115 + 0.02 * Math.sin(t * 3);
    return (x / rx) ** 2 + ((z - spineZ(y)) / rz) ** 2 <= 1;
  }, jacket);
  r.cap2([0.21, 1.45, -0.42], [0.42, 1.21, -0.62], 0.08, 0.068, sleeve);
  r.cap2([0.42, 1.21, -0.62], [0.375, 1.15, -0.98], 0.066, 0.05, sleeve);
  r.cap2([0.375, 1.15, -1.0], [0.36, 1.14, -1.05], 0.052, 0.045, C.black);
  // motxilla negra amb tires liles: només amb la jaqueta de la casa, que les altres s'han de veure
  if (!jaqueta.c) r.fill(-0.17, 1.06, -0.5, 0.17, 1.53, 0.12, (x, y, z) => {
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
  if (!jaqueta.c) r.cap2([0.15, 1.5, -0.35], [0.14, 1.2, -0.44], 0.028, 0.028, C.purple);
  r.cap([0, 1.5, -0.44], [0, 1.6, -0.46], 0.075, 0.075, C.black);
  rider.add(mesh(r)); if (custom) rider.position.y = -0.17;

  const head = new THREE.Group(); head.position.set(0, 1.56, -0.46);
  // casc trail negre, vermell i taronja, amb visera i ulleres de vidre taronja
  const { base: HB = 0x141416, a: HR = 0xd3202a, b: HO = 0xf4641e, lens = [0xffb21c, 0xff7a18], strap = 0x232326, bars } = look, h = new Vox(0.02);
  h.fill(-0.17, -0.07, -0.26, 0.17, 0.33, 0.2, (x, y, z) => {
    const shell = (x / 0.152) ** 2 + ((y - 0.14) / 0.172) ** 2 + ((z + 0.005) / 0.182) ** 2 <= 1;
    const chin = z < -0.04 && y > -0.05 && y < 0.075 && (x / (0.128 + (z + 0.26) * 0.09)) ** 2 + ((z + 0.05) / 0.205) ** 2 <= 1;
    return shell || chin;
  }, (x, y, z) => {
    const e = Math.abs(x), t = z + 0.18;
    if (z < -0.085 && y > 0.075 && y < 0.2 && e < 0.118) return e > 0.1 || y < 0.092 || y > 0.183 ? HB : y > 0.14 ? lens[0] : lens[1];
    if (y < 0.075 && z < -0.05) return e > 0.05 && y > 0.0 && y < 0.05 && z < -0.12 ? HR : HB;
    if (y < 0.0) return HB;
    // cinta de les ulleres
    if (y > 0.115 && y < 0.155) return e > 0.115 && z > -0.03 && z < 0.05 ? 0xe9e9ea : strap;
    if (bars && (y > 0.155 || z > 0)) return Math.floor((x + 0.21) / 0.042) % 2 ? HR : HB;
    // ones vermelles i taronges que pugen cap enrere
    const w = y - 0.155 - t * 0.2;
    if (y > 0.155 && e > 0.035 && w > -0.02 && w < 0.034) return HO;
    if (y > 0.155 && e > 0.05 && w >= 0.034 && w < 0.075) return HR;
    if (y > 0.03 && y < 0.09 && z > -0.02) return y > 0.07 ? HO : HR;
    return HB;
  });
  h.fill(-0.12, 0.2, -0.36, 0.12, 0.31, -0.08, (x, y, z) => {
    const c = 0.262 + (z + 0.12) * -0.1 - x * x * 2.6;
    return Math.abs(x) < 0.112 - Math.max(0, -0.28 - z) * 0.5 && Math.abs(y - c) < 0.014;
  }, (x) => (Math.abs(x) > 0.05 && Math.abs(x) < 0.08 ? HR : HB));
  head.add(mesh(h, glossMat));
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

// Senglar: cos fosc i baix, cua dreta, morro llarg i ullals
const boarVox = () => {
  const v = new Vox(0.06), fur = (x, y, z) => { const q = rnd(x, y, z); return y > 0.86 ? pick([0x2a2019, 0x3a2c20], q) : pick([0x4a382a, 0x5a4432, 0x3c2e22], q); };
  v.ell(0, 0.62, 0.05, 0.27, 0.31, 0.6, fur).ell(0, 0.7, -0.3, 0.27, 0.32, 0.36, fur);
  v.cap([0, 0.68, -0.5], [0, 0.5, -0.86], 0.2, 0.12, fur).cap([0, 0.5, -0.86], [0, 0.44, -1.04], 0.1, 0.08, 0x2a1e18);
  v.box(-0.07, 0.38, -1.12, 0.07, 0.52, -1.04, 0x9a6a5c).cap2([0.09, 0.42, -0.92], [0.13, 0.56, -0.97], 0.03, 0.03, 0xf0ead8);
  v.box2(0.12, 0.62, -0.76, 0.18, 0.68, -0.7, 0x0c0808).box2(0.1, 0.84, -0.56, 0.22, 1.0, -0.46, 0x32261c);
  v.box2(0.08, 0, -0.42, 0.2, 0.45, -0.28, 0x2a2019).box2(0.08, 0, 0.36, 0.2, 0.45, 0.5, 0x2a2019);
  return v.cap([0, 0.75, 0.62], [0, 0.95, 0.74], 0.03, 0.03, 0x2a2019);
};

// Cabra salvatge dels Ports, amb les banyes enrere
const goatVox = () => {
  const v = new Vox(0.055), fur = (x, y, z) => { const q = rnd(x, y, z); return y < 0.62 ? pick([0xd8c4a0, 0xc4ac84], q) : pick([0x9c7850, 0x8a6840, 0xac885c], q); };
  v.ell(0, 0.82, 0.05, 0.23, 0.25, 0.52, fur).cap([0, 0.92, -0.36], [0, 1.22, -0.62], 0.15, 0.11, fur).cap([0, 1.26, -0.64], [0, 1.16, -0.9], 0.12, 0.075, fur).box(-0.05, 0.94, -0.84, 0.05, 1.1, -0.76, 0x3a2a1c);
  v.box2(0.09, 1.24, -0.76, 0.13, 1.3, -0.7, 0x0c0808).cap2([0.06, 1.36, -0.6], [0.16, 1.66, -0.42], 0.05, 0.045, 0x4a3c30).cap2([0.16, 1.66, -0.42], [0.24, 1.66, -0.12], 0.045, 0.03, 0x3a2e24);
  v.box2(0.07, 0, -0.36, 0.17, 0.68, -0.25, (x, y) => (y < 0.4 ? 0x2c2018 : 0x8a6840)).box2(0.07, 0, 0.34, 0.17, 0.68, 0.46, (x, y) => (y < 0.4 ? 0x2c2018 : 0x8a6840));
  return v.box(-0.05, 0.92, 0.54, 0.05, 1.04, 0.66, 0x3a2a1c);
};
// Vagoneta rovellada, plena de rocs
const OXID = [0x7a4426, 0x8c5230, 0x683a20, 0x9c6238];
const rusty = (x, y, z) => pick(OXID, rnd(Math.floor(x * 6), Math.floor(y * 6), Math.floor(z * 6)));
const cartVox = () => new Vox(0.075).fill(-0.68, 0.34, -0.95, 0.68, 1.08, 0.95, (x, y, z) => { const w = 0.46 + (y - 0.34) * 0.3, l = 0.72 + (y - 0.34) * 0.3; return Math.abs(x) < w && Math.abs(z) < l && (y < 0.44 || Math.abs(x) > w - 0.1 || Math.abs(z) > l - 0.1); }, (x, y, z) => (y > 1 ? 0xb07a4c : rusty(x, y, z)))
  .fill(-0.55, 0.7, -0.85, 0.55, 1.25, 0.85, (x, y, z) => y < 0.86 + rnd(Math.floor(x * 4), 1, Math.floor(z * 4)) * 0.34 && Math.abs(x) < 0.5 && Math.abs(z) < 0.76, (x, y, z) => pick([0x9a9488, 0x827c70, 0xb0a898], rnd(Math.floor(x * 4), Math.floor(y * 5), Math.floor(z * 4))))
  .box2(0.4, 0.24, -0.8, 0.5, 0.36, 0.8, 0x2e2a28).fill(-0.6, 0, -0.75, 0.6, 0.42, 0.75, (x, y, z) => Math.abs(x) > 0.42 && Math.abs(x) < 0.54 && Math.hypot(y - 0.21, Math.abs(z) - 0.5) < 0.22, 0x3c3430);
// Vagó de mercaderies de fusta, oblidat en una via morta
const wagonVox = () => new Vox(0.16).fill(-1.4, 0.9, -3.4, 1.4, 3.3, 3.4, (x, y, z) => (Math.abs(x) > 1.2 || Math.abs(z) > 3.2 || y < 1.1) && !(Math.abs(z) < 0.8 && x > 0 && y > 1.1 && y < 3) && !(y > 2.4 && z > 1.6 && z < 2.6 && x > 0), (x, y, z) => (Math.abs(Math.abs(z) - 1.7) < 0.1 || y > 3.15 || y < 1.05 ? 0x4a3226 : pick([0x8a4a34, 0x7a4030, 0x965a40, 0x6e5244], rnd(1, Math.floor(y * 3), Math.floor(z / 1.7)))))
  .fill(-1.6, 3.2, -3.6, 1.6, 3.8, 3.6, (x, y, z) => y < 3.75 - x * x * 0.2 && !(z > 1 && x > 0.2 && rnd(Math.floor(x * 2), 3, Math.floor(z * 2)) > 0.6), 0x4c4844).box2(0.75, 0.6, -3.5, 0.95, 0.9, 3.5, 0x2c2826)
  .fill(-1, 0, -3, 1, 0.95, 3, (x, y, z) => Math.abs(x) > 0.7 && Math.abs(x) < 0.9 && Math.hypot(y - 0.45, Math.abs(z) - 2.1) < 0.46, 0x3a302a);
// Estació abandonada de la Val de Zafán (mira cap a +X)
const haltVox = (wall, seed) => () => {
  const W = 6.6, H = 7.4, hole = (y, q) => { const p = Math.abs(((q + 9) % 3) - 1.5), up = y > 4.4; return p < (up ? 0.55 : 0.7) && (up ? y < 6.2 : y < 2.7 && y > (Math.abs(q) < 1.5 || Math.abs(Math.abs(q) - 3) < 0.1 ? 0 : 0.9)); };
  return new Vox(0.24).fill(-3.4, -1.5, -W, 3.4, H, W, (x, y, z) => (Math.abs(x) > 2.9 || Math.abs(z) > W - 0.5) && !(y > 0 && (Math.abs(x) > 2.9 ? hole(y, z) : hole(y, x))) && !(y > 5.6 && z > 2.6 && y > 8.2 - (z - 2.6) * 0.8 + rnd(Math.floor(z * 2), 1, seed)), (x, y, z) => {
    const c = Math.abs(x) > 2.9 ? z : x, p = Math.abs(((c + 9) % 3) - 1.5); if (Math.abs(Math.abs(z) - W) < 0.6 && Math.abs(Math.abs(x) - 3.2) < 0.7 || (p < 1 && p > 0.5 && y > 0 && (y < 3.1 || y > 4.1) && y < 6.6) || Math.abs(y - 3.7) < 0.16) return pick([0xa85a3c, 0x984e34, 0xb86a48], rnd(x, y, z));
    const w = Math.sin(y * 1.3 + z * 0.9 + seed) + Math.sin(z * 2.1 + x + seed * 2) * 0.7; return w > 1.15 || y < 0.7 ? pick([0x9a8a72, 0x877862, 0xac9c84], rnd(Math.floor(x * 2), Math.floor(y * 3), Math.floor(z * 2))) : pick(wall, rnd(Math.floor(x * 3), Math.floor(y * 3), Math.floor(z * 3)));
  }).fill(-4, 7.2, -W - 0.5, 4, 9.6, 2.8, (x, y, z) => { const q = 9.4 - Math.abs(x) * 0.52; return y < q && y > q - 0.4 && !(z > 0 && rnd(Math.floor(x), 4, Math.floor(z)) > 0.62 + (2.8 - z) * 0.12); }, (x, y, z) => pick([0xa4583a, 0x94492e, 0xb46c48, 0x7c5a44], rnd(Math.floor(x * 3), seed, Math.floor(z * 3))))
    .box(-3.2, -0.6, -W - 3, 5.2, 0.12, W + 3, (x, y, z) => pick([0x9c968a, 0x8a8478, 0xaaa498], rnd(Math.floor(x), 0, Math.floor(z))));
};
const railFence = () => new Vox(0.1).box(-1.25, 0.45, -0.05, 1.25, 0.6, 0.05, 0x8a6238).box(-1.25, 0.9, -0.05, 1.25, 1.05, 0.05, 0x9c7244).box(-0.1, -0.5, -0.1, 0.1, 1.2, 0.1, 0x6e4c2a);
const orangeVox = () => trunk(new Vox(0.24), 1.2, 0.16, 0x5a4430).ell(0, 2.3, 0, 1.5, 1.35, 1.5, (x, y, z) => { const q = rnd(x, y, z); return q > 0.9 && Math.hypot(x, y - 2.3, z) > 1.05 ? 0xff8a1a : pick([0x2f6a2c, 0x3d7c34, 0x265a26], q * 1.1 % 1); });

// Camió amb remolc de lona, dels que pugen el coll
const truckVox = () => {
  const v = new Vox(0.12), dk = 0x1a1a1c, cab = 0x2458a8, glass = 0x8fb4d8;
  v.box(-1.15, 0.5, -4.6, 1.15, 3, -2.9, (x, y, z) => (y > 1.75 && y < 2.6 && (z < -4.48 ? Math.abs(x) < 1 : z < -3.6) ? glass : y > 2.85 ? 0x1c4688 : cab));
  v.box(-1.15, 0.45, -4.72, 1.15, 0.8, -4.6, 0xbfc4c8).box2(0.7, 0.9, -4.72, 1.02, 1.2, -4.6, 0xfff2b8);
  v.box(-1.2, 1.05, -2.65, 1.2, 3.5, 4.6, (x, y, z) => (y < 1.2 ? 0x55585c : (Math.floor((z + 3) / 0.9) & 1) && y < 3.4 ? 0xe4e2d8 : 0xf4f2ea)).box(-0.6, 0.6, -2.9, 0.6, 1.05, 4.4, dk);
  v.box2(0.7, 0.85, 4.5, 1.1, 1.05, 4.68, 0xd62020);
  for (const z of [-3.8, 1.9, 3.1]) v.fill(-1.2, 0, z - 0.52, 1.2, 1.04, z + 0.52, (x, y, zz) => Math.abs(x) > 0.8 && Math.hypot(y - 0.52, zz - z) < 0.52, (x, y, zz) => (Math.hypot(y - 0.52, zz - z) < 0.24 ? 0xb8bcc0 : dk));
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
// Tot terreny quadrat, amb fang a baix, roda de recanvi i baca
const offroadVox = (body, { roof = body, rack = true, pickup = false } = {}) => () => {
  const v = new Vox(0.08), glass = 0x7c98ac, dk = 0x18181a, mud = [0x7a5a3a, 0x8c6a46, 0x6a4c30];
  const paint = (x, y, z) => { const q = rnd(Math.floor(x * 9), Math.floor(y * 9), Math.floor(z * 9)); return y < 0.66 + q * 0.3 ? pick(mud, q) : y > 1.2 && y < 1.26 ? dk : body; };
  v.box(-0.88, 0.5, -2.0, 0.88, 1.24, 1.95, paint);
  v.box(-0.78, 1.24, -2.0, 0.78, 1.32, -0.75, body);
  const back = pickup ? 0.35 : 1.9;
  v.box(-0.82, 1.24, -0.72, 0.82, 2.0, back, (x, y, z) => {
    if (y > 1.9) return roof;
    const side = Math.abs(x) > 0.74, post = side ? Math.abs(z + 0.66) < 0.07 || Math.abs(z - 0.2) < 0.07 || Math.abs(z - 1.05) < 0.07 || z > back - 0.1 : Math.abs(x) > 0.7;
    return post || y < 1.32 ? body : glass;
  });
  if (pickup) v.fill(-0.8, 0.9, 0.45, 0.8, 1.3, 1.88, () => true, -1);
  v.box(-0.92, 0.5, -2.16, 0.92, 0.68, -2.0, dk).box(-0.92, 0.5, 1.95, 0.92, 0.68, 2.08, dk);
  v.box(-0.5, 0.72, -2.06, 0.5, 1.12, -2.0, (x) => (Math.floor((x + 5) / 0.08) % 2 ? dk : 0x44484c));
  v.box2(0.56, 0.84, -2.08, 0.8, 1.1, -2.0, 0xfff2b8).box2(0.7, 0.8, 1.95, 0.86, 1.08, 2.02, 0xd62020);
  v.box2(0.88, 1.26, -0.72, 1.1, 1.48, -0.6, dk);
  v.cap([0.9, 1.1, -0.9], [0.9, 2.05, -0.7], 0.05, 0.05, dk);
  if (!pickup) v.fill(-0.4, 0.75, 1.95, 0.4, 1.55, 2.2, (x, y) => Math.hypot(x, y - 1.15) < 0.38, (x, y) => (Math.hypot(x, y - 1.15) < 0.18 ? 0x9a9ea2 : dk));
  if (rack) v.fill(-0.78, 2.0, -0.5, 0.78, 2.12, back - 0.2, (x, y, z) => Math.abs(x) > 0.7 || Math.floor((z + 9) / 0.08) % 5 === 0, dk);
  for (const z of [-1.28, 1.22]) {
    v.fill(-0.96, 0.3, z - 0.55, 0.96, 1.0, z + 0.55, (x, y, w) => Math.abs(x) > 0.86 && Math.hypot(y - 0.44, w - z) < 0.55 && Math.hypot(y - 0.44, w - z) > 0.45, dk);
    v.fill(-0.98, 0, z - 0.46, 0.98, 0.9, z + 0.46, (x, y, w) => Math.abs(x) > 0.64 && Math.hypot(y - 0.44, w - z) < 0.45, (x, y, w) => (Math.hypot(y - 0.44, w - z) < 0.2 ? 0xa8acb0 : dk));
  }
  return v;
};
const patrolVox = () => {
  const v = offroadVox(0xeef0ee, { rack: false })();
  v.box(-0.88, 0.92, -1.9, 0.88, 1.16, 1.9, (x) => (Math.abs(x) > 0.8 ? 0x1f7a44 : 0xeef0ee));
  return v.box2(0.12, 2.0, -0.3, 0.6, 2.18, -0.04, 0x2a6cff).box(-0.12, 2.0, -0.28, 0.12, 2.12, -0.06, 0x1c1c20);
};
const horseVox = () => {
  const v = new Vox(0.065), hide = (x, y, z) => { const q = rnd(Math.floor(x * 6), Math.floor(y * 6), Math.floor(z * 6)); return q > 0.6 ? 0x7c4526 : 0x6a381e; }, mane = 0x1a120e;
  v.ell(0, 1.28, 0, 0.33, 0.36, 0.86, hide);
  const leg = (x, y) => (y < 0.1 ? 0x18120e : y < 0.36 ? 0xe8e0d4 : 0x5e3018);
  v.cap2([0.18, 1.1, -0.6], [0.2, 0.62, -0.72], 0.1, 0.07, hide).cap2([0.2, 0.62, -0.72], [0.19, 0.04, -0.58], 0.065, 0.06, leg);
  v.cap2([0.18, 1.12, 0.6], [0.2, 0.62, 0.78], 0.13, 0.075, hide).cap2([0.2, 0.62, 0.78], [0.19, 0.04, 0.68], 0.065, 0.06, leg);
  v.cap([0, 1.42, -0.68], [0, 2.02, -1.14], 0.22, 0.14, hide).cap([0, 2.06, -1.14], [0, 1.84, -1.58], 0.14, 0.09, (x, y, z) => (z < -1.6 ? 0x2a1812 : Math.abs(x) < 0.05 && y > 1.92 ? 0xf0e8dc : 0x703c20));
  v.cap([0, 1.68, -0.6], [0, 2.24, -1.04], 0.07, 0.08, mane).box2(0.05, 2.16, -1.16, 0.12, 2.32, -1.06, 0x5e3018).box2(0.1, 2.0, -1.32, 0.15, 2.07, -1.25, 0x0a0606);
  return v.cap([0, 1.45, 0.82], [0, 1.2, 1.12], 0.08, 0.1, mane).cap([0, 1.2, 1.12], [0, 0.6, 1.16], 0.1, 0.06, mane);
};
// Home amb barret de cowboy i escopeta apuntant al cel
const gunmanVox = () => {
  const v = new Vox(0.06), skin = 0xd09870, coat = (x, y, z) => (Math.abs(x) < 0.05 && z < -0.1 ? 0xb8a888 : y < 0.62 ? 0x5a3a20 : 0x6e482a);
  v.box2(0.04, 0, -0.16, 0.2, 0.22, 0.1, 0x2a1a10).box2(0.05, 0.22, -0.09, 0.19, 0.85, 0.09, 0x34466a);
  v.fill(-0.3, 0.55, -0.2, 0.3, 1.45, 0.2, (x, y, z) => Math.abs(x) < 0.3 - (y - 0.55) * 0.06 && Math.abs(z) < 0.18 && !(y < 0.85 && Math.abs(x) < 0.12 && z < 0), coat);
  v.box(-0.13, 1.45, -0.14, 0.13, 1.76, 0.14, (x, y, z) => (z < -0.08 && y > 1.52 && y < 1.6 ? 0x3a2a20 : y > 1.62 && y < 1.68 && z < -0.1 && Math.abs(x) > 0.03 && Math.abs(x) < 0.1 ? 0x100a08 : skin));
  v.fill(-0.42, 1.74, -0.36, 0.42, 2.06, 0.36, (x, y, z) => (y < 1.8 + Math.max(0, Math.abs(x) - 0.26) * 0.5 && y > 1.73 + Math.max(0, Math.abs(x) - 0.26) * 0.5 ? (x / 0.42) ** 2 + (z / 0.35) ** 2 < 1 : y >= 1.8 && Math.hypot(x, z) < 0.19 - (y - 1.8) * 0.1), (x, y) => (y > 1.79 && y < 1.85 ? 0x1c120c : 0xa87a48));
  v.cap([0.28, 1.36, 0], [0.32, 1.32, -0.34], 0.08, 0.07, 0x6e482a).cap([-0.28, 1.36, 0], [0.06, 1.42, -0.46], 0.08, 0.07, 0x6e482a);
  return v.cap([0.3, 1.12, -0.2], [0.24, 1.5, -0.42], 0.06, 0.05, 0x5a3218).cap([0.24, 1.5, -0.42], [0.1, 2.3, -0.86], 0.035, 0.035, 0x2c3034);
};
// La Volkswagen T1 abandonada al cim: rovell, vidres trencats, rodes desinflades i enganxines pertot
const STICK = [0xf4d020, 0xe83a2a, 0x2a7ad8, 0xf6f6f4, 0x2aa85a, 0xf07a1c, 0x1a1a1e, 0xe85a9a, 0x7ad0e8];
const kombiVox = () => {
  const v = new Vox(0.07), rust = [0x6a3418, 0x84421e, 0x9a5428, 0x4a2614], cream = [0xc8c0a8, 0xb8ae94, 0xd4ccb6], blue = [0x6a8c94, 0x5c7c86, 0x7a9aa0];
  const skin = (x, y, z) => {
    const c = rnd(Math.floor(x * 3.2 + 9), Math.floor(y * 3.6), Math.floor(z * 3.2 + 3)), q = rnd(x, y, z), belt = z < -1.9 ? 0.5 + Math.abs(x) * 0.95 : 1.12;
    if (c + q * 0.35 > 0.86 || y < 0.42 + q * 0.2) return q > 0.95 && y < 1 ? null : pick(rust, q);
    const cu = Math.floor((Math.abs(x) > 0.8 ? z : x) / 0.21), cv = Math.floor(y / 0.14), k = rnd(cu, cv, Math.abs(x) > 0.8 ? Math.sign(x) * 5 : z > 0 ? 11 : 17);
    if (k > 0.5 && y > 0.45 && y < 1.75) return STICK[Math.floor(k * 997) % STICK.length];
    return pick(y > belt ? cream : blue, q);
  };
  const shape = (x, y, z, o) => { const top = Math.max(0, y - 1.3), w = 0.88 - top * 0.16 - o, f = 2.1 - top * 0.32 - o; return Math.abs(x) < w && Math.abs(z) < f && Math.abs(x) + Math.abs(z) < w + f - 0.2 && y > 0.3 + o && y < 1.95 - (x / 0.88) ** 2 * 0.14 - o; };
  const win = (x, y, z) => {
    if (y < 1.2 || y > 1.62) return false;
    if (Math.abs(z) > 1.8) return Math.abs(x) > 0.05 && Math.abs(x) < 0.7;
    return Math.abs(x) > 0.7 && Math.abs(((z + 1.75) % 0.88 + 0.88) % 0.88 - 0.44) < 0.35 && Math.abs(z) < 1.76;
  };
  v.fill(-0.9, 0.25, -2.12, 0.9, 2.0, 2.12, (x, y, z) => shape(x, y, z, 0) && !shape(x, y, z, 0.1) && !win(x, y, z) && !(x > 0.7 && y > 0.45 && y < 1.7 && z > -0.55 && z < 0.4), skin);
  v.box(-0.8, 0.34, -1.95, 0.8, 0.44, 1.95, 0x2c1c14).box(-0.7, 0.44, -1.2, 0.7, 0.95, -0.9, 0x3a2a22).box(-0.7, 0.44, 0.9, 0.7, 0.9, 1.4, 0x33241c);
  // vidres trencats, fars buits i insígnia
  v.fill(-0.72, 1.2, -2.08, -0.05, 1.62, -1.94, (x, y) => rnd(Math.floor(x * 9), Math.floor(y * 9), 4) > 0.62, 0x9ab4b8);
  for (const sd of [-1, 1]) v.fill(sd * 0.55 - 0.16, 0.66, -2.2, sd * 0.55 + 0.16, 0.98, -2.05, (x, y) => Math.hypot(x - sd * 0.55, y - 0.82) < 0.15, (x, y) => (Math.hypot(x - sd * 0.55, y - 0.82) > 0.1 ? 0xa8a49a : sd > 0 ? 0x14100e : 0xc8d0c8));
  v.fill(-0.22, 0.76, -2.17, 0.22, 1.18, -2.05, (x, y) => { const d = Math.hypot(x, y - 0.97); return d < 0.2 && (d > 0.15 || Math.abs(Math.abs(x) - 0.07 - Math.abs(y - 0.97) * 0.35) < 0.035); }, 0xd8d4c8);
  v.box(-0.92, 0.36, -2.24, 0.5, 0.48, -2.12, (x, y, z) => pick([0xb0a898, 0x84421e, 0x9a5428], rnd(x, y, z)));
  // tres rodes desinflades; la quarta no hi és
  for (const [sx, z] of [[-1, -1.25], [-1, 1.25], [1, 1.25]]) v.fill(sx * 0.76 - 0.12, 0, z - 0.4, sx * 0.76 + 0.12, 0.66, z + 0.4, (x, y, w) => Math.hypot((y - 0.27) * 1.12, w - z) < 0.34, (x, y, w) => (Math.hypot(y - 0.27, w - z) < 0.16 ? 0x8a4a24 : 0x1c1a18));
  v.ell(0.72, 0.05, -1.25, 0.24, 0.26, 0.26, 0x77787a);
  return v;
};
// Enganxines amb text per als costats, de la gent que hi ha pujat
export function stickerTexture(seed) {
  let k = seed; const r = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
  const W = ['PIC NEGRE', 'ANDORRA', 'TRAIL', '4x4', 'I ♥ PIRINEUS', 'GAS!', 'ENDURO', 'TR·CAT', 'OFF ROAD', '2T', 'MOTO', 'RUTA', 'TRAILRIDER.CAT', 'FANG', 'VISCA!'], css = (h) => '#' + h.toString(16).padStart(6, '0');
  return canvasTexture(768, 140, (g, w, h) => {
    for (let i = 0; i < 74; i++) {
      const c = Math.floor(r() * STICK.length), t = W[Math.floor(r() * W.length)], sz = 11 + r() * 11;
      g.save(); g.translate(20 + r() * (w - 40), 14 + r() * (h - 28)); g.rotate((r() - 0.5) * 0.9); g.font = `900 ${sz}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const tw = g.measureText(t).width / 2 + 5; g.fillStyle = css(STICK[c]); g.beginPath();
      if (r() < 0.3) g.ellipse(0, 0, tw, tw * 0.62, 0, 0, 7); else g.rect(-tw, -sz * 0.8, tw * 2, sz * 1.6); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = [0, 3, 8, 5].includes(c) ? '#141416' : '#fff'; g.fillText(t, 0, 1); g.restore();
    }
    // esgarrapades i rovell per sobre
    for (let i = 0; i < 240; i++) { g.globalCompositeOperation = i % 3 ? 'destination-out' : 'source-atop'; g.fillStyle = '#7a3c1c'; g.fillRect(r() * w, r() * h, 1 + r() * 9, 1 + r() * 3); }
  });
}
const baleVox = () => new Vox(0.08).box(-0.42, 0, -0.3, 0.42, 0.56, 0.3, (x, y, z) => (Math.abs(Math.abs(x) - 0.2) < 0.05 || Math.abs(y - 0.28) < 0.04 ? 0xffd860 : (Math.floor(x / 0.08) + Math.floor(y / 0.08)) % 2 ? 0xb8965e : 0xa27f4a));

export function obstacleGeometries(roadHalf) {
  if (!cache) {
    const g = (f) => f().geometry();
    cache = {
      cow: g(cowVox), cotxe: g(carVox(0xc81c1c)), cotxe2: g(carVox(0x2d62a8)), cotxe3: g(carVox(0xe8e4d8)), ciclista: g(cyclistVox), cabirol: g(deerVox),
      tot1: g(offroadVox(0x4a5a3a, { roof: 0xe8e4d4 })), tot2: g(offroadVox(0xb8a47c)), tot3: g(offroadVox(0x9a2a20, { pickup: true, rack: false })), cavall: g(horseVox), home: g(gunmanVox),
      bush: g(bushVox), patrulla: g(patrolVox), fardell: g(baleVox), senglar: g(boarVox), camio: g(truckVox), roc: g(rockVox([0x55585c, 0x6e7276, 0x8a8e90, 0xa8acac])), nitro: g(canVox), heart: g(heartVox),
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
const houseVox = (W, H, D, wall, seed, roof) => () => {
  const R1 = roof || [0xc8622e, 0xb85424], R2 = roof || [0x9a3f1c, 0xa8481f], R3 = roof ? roof[1] : 0xa8481f;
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
    (x, y, z) => { const e = Math.floor(z * 4) & 1, q = rnd(x, y, z); return Math.abs(z) < hd - 0.2 || q > 0.4 ? pick(e ? R1 : R2, q) : R3; });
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
// Santuari de Montgarri: pedra i campanar punxegut de llosa
const sanctuaryVox = () => {
  const v = new Vox(0.5), st = (x, y, z) => pick(STONE_GREY, rnd(Math.floor(x), Math.floor(y * 2), Math.floor(z))), sl = (x, y, z) => pick([0x3c4450, 0x4a5462, 0x586270], rnd(x, y, z));
  v.box(-7, -3, -20, 7, 9, 0, st);
  v.fill(-7.6, 9, -20.5, 7.6, 16, 0.5, (x, y) => y - 9 < (7.6 - Math.abs(x)) * 0.95, sl);
  v.box(-3.5, -3, -3, 3.5, 19, 4, st);
  v.fill(-4, 19, -3.5, 4, 34, 4.5, (x, y, z) => Math.abs(x) + Math.abs(z - 0.5) * 0.9 < 5.2 * (1 - (y - 19) / 15), sl);
  v.fill(-1.5, -3, 3.4, 1.5, 4.5, 4.1, (x, y) => y < 3 || Math.hypot(x, y - 3) < 1.5, 0x4a2a14);
  return v.box(-0.7, 13, 3.4, 0.7, 16, 4.1, 0x181a20);
};
// Portal i murs enrunats de la Cartoixa
const charterVox = () => {
  const v = new Vox(0.5), st = (x, y, z) => pick([0xc8a878, 0xd8bc90, 0xb8946a, 0xe0c8a0], rnd(Math.floor(x), Math.floor(y * 2), Math.floor(z)));
  v.fill(-46, -4, -1, 46, 10, 1, (x, y) => y < 6 + Math.sin(x * 0.4) * 1.6 + Math.sin(x * 1.1) * 1.2 && Math.abs(x) > 8, st);
  v.box(-9.5, -4, -2, 9.5, 13, 2, st);
  v.fill(-9.5, 13, -2, 9.5, 18.5, 2, (x, y) => y - 13 < (9.5 - Math.abs(x)) * 0.55, st);
  for (const x of [-7.5, 7.5]) v.box(x - 0.8, -4, 2, x + 0.8, 12, 2.8, 0xe8d8b4);
  v.box(-9.5, 12, 1.6, 9.5, 13, 3, 0xe8d8b4);
  v.fill(-1.3, 13.5, 1.6, 1.3, 16.5, 2.4, (x, y) => Math.hypot(x, y - 15) < 1.3, 0x3a5a88);
  return v.fill(-5.5, -4, -3, 5.5, 9, 3.2, (x, y) => Math.abs(x) < 5.3 && (y < 4 || Math.hypot(x, y - 4) < 5.1), -1);
};
const SLATE = [0x3c4450, 0x566070];
const lightsVox = () => { const v = new Vox(0.25); for (const z of [-2.4, 2]) v.box(4.02, 3.7, z - 0.5, 4.27, 5.4, z + 0.5, 0xffc45a); return v.box(4.02, 1.1, 1.9, 4.27, 2.3, 3, 0xffb040); };
// Fita del cim amb la bandera d'Andorra
const summitVox = () => new Vox(0.25)
  .fill(-3, -1, -3, 3, 3, 3, (x, y, z) => Math.hypot(x, z) < 2.8 - y * 0.75, (x, y, z) => pick([0x6e7276, 0x8a8e90, 0x55585c], rnd(x, y, z)))
  .box(-0.12, 2, -0.12, 0.12, 9, 0.12, 0xd8d8d8).box(0.13, 6.2, -0.1, 4.2, 8.9, 0.1, (x) => (x < 1.5 ? 0x1a3a9c : x < 2.85 ? 0xf8d020 : 0xd01c30));
// El Timbaler del Bruc: pedestal de pedra i el noi amb barretina i timbal
const drummerVox = () => {
  const v = new Vox(0.12), st = (x, y, z) => pick([0xb8ac98, 0xa89c88, 0xc8bca8], rnd(Math.floor(x * 2), Math.floor(y * 3), Math.floor(z * 2))), fig = (x, y, z) => pick([0x8c8272, 0x9c9282, 0x7e7466], rnd(x, y, z));
  v.box(-1.5, -1.5, -1.5, 1.5, 0.4, 1.5, st).box(-1.05, 0.4, -1.05, 1.05, 2.7, 1.05, st).box(-1.25, 2.7, -1.25, 1.25, 3, 1.25, st).box(-0.75, 1.1, 1.05, 0.75, 2.1, 1.15, 0x5a4630);
  v.cap([-0.25, 3, 0], [-0.2, 4.2, 0], 0.19, 0.2, fig).cap([0.32, 3, 0.3], [0.2, 4.2, 0], 0.19, 0.2, fig);
  v.ell(0, 4.75, 0, 0.5, 0.75, 0.36, fig).ell(0, 5.8, 0.02, 0.34, 0.38, 0.34, fig);
  v.fill(-0.45, 5.9, -0.45, 0.6, 6.7, 0.45, (x, y, z) => Math.hypot(x - (y - 5.9) * 0.35, z) < 0.42 - (y - 5.9) * 0.3, 0x9c3428);
  v.fill(-0.62, 3.85, 0.3, 0.42, 4.6, 1.3, (x, y, z) => Math.hypot(x + 0.1, z - 0.8) < 0.48, (x, y) => (y > 4.48 ? 0xe8dcc0 : y < 3.97 || y > 4.36 ? 0x6a4a28 : 0xb88a3c));
  v.cap([-0.45, 5.15, 0], [-0.75, 4.75, 0.5], 0.14, 0.12, fig).cap([-0.75, 4.75, 0.5], [-0.3, 4.95, 0.85], 0.12, 0.1, fig).cap([-0.3, 4.95, 0.85], [0, 4.62, 1.05], 0.06, 0.06, 0x5a3c20);
  return v.cap([0.45, 5.15, 0], [0.8, 5.5, 0.35], 0.14, 0.12, fig).cap([0.8, 5.5, 0.35], [0.5, 5.9, 0.7], 0.12, 0.1, fig).cap([0.5, 5.9, 0.7], [0.2, 5.6, 1], 0.06, 0.06, 0x5a3c20);
};
const chimneyVox = () => new Vox(0.4)
  .fill(-2, -2, -2, 2, 24, 2, (x, y, z) => Math.hypot(x, z) < 1.7 - y * 0.032 + (y > 23 ? 0.3 : 0), (x, y, z) => (Math.floor(y / 0.4) % 9 === 0 ? 0x8a5a44 : pick([0xa8583a, 0x96492e, 0xb86a48], rnd(x, y, z))))
  .box(-9, -2, 3, 5, 4.2, 9, (x, y, z) => pick(STONE_WARM, rnd(Math.floor(x), Math.floor(y * 2), Math.floor(z))))
  .fill(-9.6, 4.2, 2.4, 5.6, 7, 9.6, (x, y, z) => y - 4.2 < (3.6 - Math.abs(z - 6)) * 0.6, (x, y, z) => pick([0xb85424, 0xa8481f, 0xc8622e], rnd(x, y, z)));
const gliderVox = () => new Vox(0.3)
  .fill(-6, 0, -1.2, 6, 4, 1.2, (x, y) => { const r = Math.hypot(x, y + 4.2); return r > 7 && r < 7.7; }, (x) => (Math.abs(x) > 5.2 ? 0x2a2a2e : Math.floor(Math.abs(x) / 1.4) % 3 === 2 ? 0xf6f2ee : 0xe0403c))
  .cap2([5, 2, 0], [0.2, -5.5, 0], 0.1, 0.1, 0x55504c).box(-0.45, -6.8, -0.45, 0.45, -5.2, 0.45, 0x1c1c20);
const personVox = (shirt, hair) => () => new Vox(0.09)
  .box2(0.02, 0, -0.08, 0.17, 0.75, 0.08, 0x2c3a58).box(-0.2, 0.75, -0.12, 0.2, 1.35, 0.12, shirt)
  .cap2([0.25, 1.28, 0], [0.38, 1.78, 0.05], 0.065, 0.06, (x, y) => y > 1.5 ? 0xe0a880 : shirt)
  .box(-0.14, 1.38, -0.13, 0.14, 1.68, 0.13, 0xe0a880).box(-0.16, 1.62, -0.15, 0.16, 1.76, 0.15, hair);

// Públic que balla: cadascú amb una postura, i el moviment el fa la targeta gràfica (dancerMat)
const dancerVox = (shirt, hair, pant, pose, skin = 0xe0a880) => () => {
  const v = new Vox(0.115), hand = (x, y, z) => (y > 1.5 || Math.abs(z) > 0.25 ? skin : pose === 3 ? skin : shirt);
  v.box2(0.02, 0, -0.08, 0.17, 0.75, 0.08, pant).box2(0.02, 0, -0.08, 0.19, 0.09, 0.17, 0xf2f2f2).box(-0.2, 0.75, -0.12, 0.2, 1.35, 0.12, shirt);
  if (pose === 0) v.cap2([0.25, 1.28, 0], [0.38, 1.82, 0.05], 0.065, 0.06, hand);
  if (pose === 1) v.cap([0.25, 1.28, 0], [0.36, 1.86, 0.08], 0.065, 0.06, hand).cap([-0.25, 1.28, 0], [-0.42, 0.98, 0.18], 0.065, 0.06, skin);
  if (pose === 2) v.cap2([0.25, 1.28, 0], [0.5, 1.12, 0.12], 0.065, 0.06, shirt).cap2([0.5, 1.12, 0.12], [0.44, 1.5, 0.32], 0.06, 0.06, skin);
  if (pose === 3) v.cap2([0.25, 1.28, 0], [0.72, 1.42, 0], 0.065, 0.06, hand);
  v.box(-0.14, 1.38, -0.13, 0.14, 1.68, 0.13, skin).box(-0.16, 1.62, -0.15, 0.16, 1.76, 0.15, hair);
  if (pose === 1) v.box(-0.17, 1.52, 0.1, 0.17, 1.6, 0.17, 0x141416);
  if (pose === 2) v.box(-0.24, 1.7, -0.24, 0.24, 1.75, 0.24, 0xd8b878).box(-0.13, 1.74, -0.13, 0.13, 1.87, 0.13, 0xd8b878);
  if (pose === 3) v.box(-0.17, 1.2, -0.2, 0.17, 1.62, -0.13, hair);
  return v;
};
export const DANCERS = ['ball1', 'ball2', 'ball3', 'ball4', 'ball5', 'ball6', 'ball7'];
export function dancerMat(time) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.beat = time;
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= clamp(vColor.rgb, 0.0, 1.0);');
    sh.vertexShader = 'uniform float beat;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float q1 = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5), q2 = fract(q1 * 17.31), q3 = fract(q1 * 91.7);
      float b = (beat + floor(q1 * 2.0) * 0.5 + q2 * 0.08) * 3.14159, py = position.y, sb = sin(b);
      float arm = smoothstep(0.22, 0.3, abs(position.x)) * smoothstep(0.85, 1.15, py), leg = 1.0 - smoothstep(0.1, 0.8, py);
      transformed.x += arm * sin(b + q3 * 6.0) * 0.2 * max(0.0, py - 0.9); transformed.y += arm * sin(b * 2.0 + q2 * 6.0) * 0.09;
      transformed.z += arm * cos(b + q3 * 6.0) * 0.14;
      float lift = max(0.0, sb * sign(position.x)); transformed.y += leg * lift * 0.24; transformed.z += leg * lift * 0.16;
      transformed.x += sb * 0.13 * smoothstep(0.3, 1.0, py) + sin(b + 0.8) * 0.07 * smoothstep(1.3, 1.6, py);
      transformed.y += abs(sb) * (q2 > 0.55 ? 0.34 : 0.07) - 0.03;
      float tw = sin(b * 0.5 + q3 * 6.0) * (0.35 + q2 * 0.5), ct = cos(tw), st = sin(tw);
      transformed.xz = vec2(ct * transformed.x + st * transformed.z, ct * transformed.z - st * transformed.x);`);
  };
  return m;
}
const ballVox = () => new Vox(0.16).fill(-0.9, -0.9, -0.9, 0.9, 0.9, 0.9, (x, y, z) => { const r = Math.hypot(x, y, z); return r < 0.88 && r > 0.6; }, (x, y, z) => pick([0xffffff, 0xb8c8e0, 0x7888a8, 0xe8f0ff, 0xff9ae0, 0x9af0ff], rnd(x, y, z)));

// Estació d'esquí abandonada: formigó, finestres trencades i pintades (la façana mira cap a +X)
const stationVox = () => {
  const v = new Vox(0.25), wall = [0xb4aea2, 0xa49e92, 0xc0baae, 0x989286], H = 9.5;
  v.box(-4.5, -3, -13, 4.5, H, 13, (x, y, z) => { const q = rnd(Math.floor(x * 2), Math.floor(y * 3), Math.floor(z * 2)), drip = rnd(Math.floor(z * 4), 3, 1) > 0.8 && y > H - 3; return drip ? 0x7a6e60 : y < 0.8 && q > 0.4 ? 0x7c7668 : pick(wall, q); });
  for (let f = 0; f < 3; f++) for (let k = 0; k < 8; k++) {
    const z = -11.2 + k * 3.2, y = 0.9 + f * 3, q = rnd(k, f, 5); if (!f && k === 3) continue;
    v.box(4.2, y, z - 1.05, 4.5, y + 1.7, z + 1.05, (x, yy, zz) => (q < 0.35 && yy - y > (zz - z) * 0.9 + 0.7 ? 0x9ab4bc : q > 0.82 ? 0x7a5a38 : 0x101214)).box(4.5, y - 0.25, z - 1.2, 4.75, y, z + 1.2, 0x86807a);
  }
  v.box(4.2, 0, -2.9, 4.5, 2.6, -0.3, 0x0c0d0f).box(4.5, 2.7, -4, 6.6, 3, 0.8, 0x8c867a).box(6.2, 0, -3.8, 6.5, 2.7, -3.5, 0x6a4a34).box(6.2, 0, 0.3, 6.5, 2.7, 0.6, 0x6a4a34);
  // pintades
  for (const [z, w, c] of [[2.1, 2.6, 0xd83a78], [5.4, 2, 0x2a9ad0], [-8.6, 2.6, 0xe8b820], [9.4, 2, 0x5ab040]]) v.fill(4.5, 0.1, z, 4.75, 1.9, z + w, (x, y, q) => Math.abs(Math.sin((q - z) * 4.2) * 0.7 + 1 - y) < 0.42, c);
  // teulada mig ensorrada
  v.fill(-5, H, -13.5, 5, H + 2.6, 13.5, (x, y, z) => { const t = y - H, r = (5 - Math.abs(x)) * 0.5; return t < r && t > r - 0.55 && !(z > 4 && z < 10 && x > -1 + rnd(Math.floor(z), 1, 2) * 2); }, (x, y, z) => (rnd(Math.floor(x * 2), 1, Math.floor(z * 2)) > 0.6 ? 0x8a4a2c : 0x5c5450));
  return v;
};
const RUST = [0x8a4a2a, 0x9c5a34, 0x74401f, 0x6f6a5e];
// Capçal del telecadira: la roda grossa rovellada i la caseta del motor
const terminalVox = () => {
  const v = new Vox(0.2), c = (x, y, z) => pick(RUST, rnd(Math.floor(x * 3), Math.floor(y * 2), Math.floor(z * 3)));
  v.box(-0.5, -1.5, -0.5, 0.5, 5.4, 0.5, c).box(-1.4, -1.5, -1.4, 1.4, 0.4, 1.4, 0x9a958a).box(-0.4, 5.2, -3.2, 0.4, 5.7, 3.2, c);
  v.fill(-2.4, 4.4, -2.4, 2.4, 4.9, 2.4, (x, y, z) => { const r = Math.hypot(x, z); return r > 1.9 && r < 2.4 || r < 0.6 || r < 2 && (Math.abs(x) < 0.16 || Math.abs(z) < 0.16); }, (x, y, z) => (Math.hypot(x, z) > 2.2 ? 0x2a2a2c : 0xb8902a));
  return v;
};
const pylonVox = () => {
  const v = new Vox(0.16), c = (x, y, z) => pick(RUST, rnd(Math.floor(x * 4), Math.floor(y * 2), Math.floor(z * 4)));
  v.box(-0.24, -2, -0.24, 0.24, 9, 0.24, c).box(-2.4, 8.7, -0.16, 2.4, 9.05, 0.16, c).box(-0.7, -2, -0.7, 0.7, 0.25, 0.7, 0x8e8a80);
  for (const x of [-2.2, 2.2]) for (const z of [-0.45, 0.45]) v.box(x - 0.1, 9.05, z - 0.22, x + 0.1, 9.45, z + 0.22, 0x2a2a2c);
  for (let y = 0.8; y < 8.4; y += 0.64) v.box(0.24, y, -0.24, 0.42, y + 0.12, 0.24, 0x4a4640);
  return v;
};
const chairVox = () => new Vox(0.08).box(-0.06, 0.9, 0.3, 0.06, 3.4, 0.42, 0x7a4a2c).box(-0.06, 3.3, -0.1, 0.06, 3.42, 0.42, 0x7a4a2c)
  .box(-1.05, 0.42, -0.42, 1.05, 0.54, 0.36, (x) => (Math.floor((x + 2) * 4) % 2 ? 0x8a3020 : 0xa83c24)).box(-1.05, 0.54, 0.3, 1.05, 1.4, 0.42, 0xc05030)
  .box(-1.16, 0.1, -0.46, -1.05, 1.44, 0.44, 0x5c4a3c).box(1.05, 0.1, -0.46, 1.16, 1.44, 0.44, 0x5c4a3c).box(-1.16, 0.9, -0.5, 1.16, 1, -0.42, 0x6a5444).box(-0.9, 0, -0.62, 0.9, 0.1, -0.44, 0x6a5444);
// ── MONEGROS ──
const SAND = [0xc9a87a, 0xb8946a, 0xd8bc90, 0xa88460], WOOD = [0x8a6238, 0x9c7244, 0x74502c, 0xa8804e];
// Tossal d'argila a capes, amb el cap de roca dura; el de la Cobeta és el prim i alt
const mesaVox = (R, H, seed, cap = 0.12) => () => {
  const v = new Vox(1), bands = [0xc8a678, 0xb48a60, 0xd6ba90, 0xa47650, 0xc29a6c, 0xdcc49c];
  return v.fill(-R * 1.5, -4, -R * 1.5, R * 1.5, H, R * 1.5, (x, y, z) => {
    const t = Math.max(0, y) / H, a = Math.atan2(z, x), w = 1 + Math.sin(a * 5 + seed) * 0.09 + Math.sin(a * 11 + seed * 3) * 0.06;
    return Math.hypot(x, z * 1.15) < R * w * (t > 1 - cap ? 0.62 : 0.55 + 0.75 * (1 - t) ** 2.2);
  }, (x, y, z) => { const t = y / H; return t > 1 - cap ? pick([0x9a7450, 0x86643f], rnd(x, y, z)) : bands[((Math.floor(y / 1.6 + rnd(1, Math.floor(y), seed) * 0.8) % 6) + 6) % 6]; });
};
const spireVox = () => {
  const v = new Vox(0.6), bands = [0xc8a678, 0xb48a60, 0xd6ba90, 0xa47650, 0xdcc49c];
  return v.fill(-13, -3, -13, 13, 27, 13, (x, y, z) => { const a = Math.atan2(z, x), w = 1 + Math.sin(a * 4 + y * 0.12) * 0.1 + Math.sin(a * 9) * 0.05, r = y < 9 ? 12 - y * 0.95 : y < 22 ? 3.4 - (y - 9) * 0.1 : 4.1 - (y - 22) * 0.25; return Math.hypot(x, z) < r * w; },
    (x, y, z) => (y > 22 ? pick([0x8c6844, 0x7a5a3a], rnd(x, y, z)) : bands[((Math.floor(y / 1.3) % 5) + 5) % 5]));
};
const tumbleVox = () => new Vox(0.13).fill(-0.7, -0.7, -0.7, 0.7, 0.7, 0.7, (x, y, z) => { const r = Math.hypot(x, y, z); return r < 0.68 && r > 0.3 && rnd(x, y, z) > 0.56; }, (x, y, z) => pick([0x8a6a34, 0xa88444, 0xc09c58, 0x6e5228], rnd(z, x, y)));
const strawVox = () => new Vox(0.12).fill(-1.1, 0, -0.62, 1.1, 1.24, 0.62, (x, y, z) => Math.hypot(y - 0.62, z) < 0.62, (x, y, z) => (Math.abs(Math.abs(x) - 0.5) < 0.07 ? 0x8a6a2c : pick([0xd8b450, 0xc8a040, 0xe6c866], rnd(x, y, z))));
const tyreVox = () => { const v = new Vox(0.1); for (let k = 0; k < 4; k++) v.fill(-0.45, k * 0.26, -0.45, 0.45, k * 0.26 + 0.24, 0.45, (x, y, z) => { const r = Math.hypot(x, z); return r < 0.45 && r > 0.18; }, k % 2 ? 0xe8e4da : 0xc82820); return v; };
// Rampa: puja cap endavant (-z). Terra i fustes per al cros, taulons i fletxes per saltar el tren
const rampVox = (W, L, H, fusta) => () => new Vox(0.12).fill(-W, -0.3, -L, W, H + 0.12, L, (x, y, z) => y < H * ((L - z) / (2 * L)) ** 1.25 + 0.04, (x, y, z) => {
  const top = y > H * ((L - z) / (2 * L)) ** 1.25 - 0.1, q = rnd(x, y, z);
  if (z < -L + 0.2) return Math.floor((x + 50) / 0.6) % 2 ? 0xf0c000 : 0x1c1c1e;
  if (top && Math.abs(x) > W - 0.3) return Math.floor((z + 50) / 0.6) % 2 ? 0xd82820 : 0xf4f0e8;
  if (top && Math.abs(((z + 50 - Math.abs(x) * 0.8) % 2.4) - 0.4) < 0.36 && Math.abs(x) < W - 0.6) return fusta ? 0xf4f0e8 : 0xf0c830;
  return fusta ? pick(WOOD, rnd(Math.floor(x * 3), 0, Math.floor(z / 0.5)) * 0.7 + q * 0.3) : pick([0xa8764a, 0x946440, 0xb88858], q);
});
const crackVox = (half) => () => new Vox(0.1).fill(-half, -0.1, -0.75, half, 0.12, 0.75, (x, y, z) => { const c = Math.sin(x * 1.7) * 0.2 + Math.sin(x * 4.3) * 0.08, w = 0.36 + Math.sin(x * 2.9 + 1) * 0.1, d = Math.abs(z - c); return d < w ? y < 0 : d < w + 0.2 && y < 0.1; }, (x, y, z) => { const c = Math.sin(x * 1.7) * 0.2 + Math.sin(x * 4.3) * 0.08, w = 0.36 + Math.sin(x * 2.9 + 1) * 0.1; return Math.abs(z - c) < w ? 0x140c08 : pick([0xa27a50, 0xe0c494, 0x8a6440], rnd(x, 1, z)); });
// Tren de vapor: va cap a +X; la màquina davant i tres vagons
const trainVox = () => {
  const v = new Vox(0.2), blk = 0x1e1f22, red = 0xa8241c, gold = 0xd8a830, wheel = (x, r) => { for (const s of [-1, 1]) v.fill(x - r, 0.1, s * 1.05 - 0.15, x + r, 0.1 + r * 2, s * 1.05 + 0.15, (a, y) => Math.hypot(a - x, y - 0.1 - r) < r, (a, y) => (Math.hypot(a - x, y - 0.1 - r) > r - 0.22 ? red : blk)); };
  // màquina
  v.box(9.2, 0.7, -0.9, 17, 1.1, 0.9, red); v.fill(10.8, 1, -1, 17.2, 3, 1, (x, y, z) => Math.hypot(y - 2, z) < 0.98, (x, y, z) => (Math.floor(x * 5) % 9 === 0 ? gold : blk));
  v.fill(17.2, 1.2, -0.9, 17.5, 2.8, 0.9, (x, y, z) => Math.hypot(y - 2, z) < 0.86, 0x3a3c42); v.box(17.4, 2.7, -0.25, 17.9, 3.2, 0.25, 0xffe9a0);
  v.fill(15.4, 2.9, -0.7, 16.8, 4.3, 0.7, (x, y, z) => Math.hypot(x - 16.1, z) < 0.26 + Math.max(0, y - 3.4) * 0.45, (x, y) => (y > 4.05 ? gold : blk)); v.fill(13.2, 2.8, -0.5, 14.2, 3.5, 0.5, (x, y, z) => Math.hypot(x - 13.7, z) < 0.46, gold);
  v.box(8.4, 1, -1.2, 10.8, 3.4, 1.2, (x, y, z) => (y > 2.1 && y < 2.9 && Math.abs(x - 9.6) < 0.7 ? 0x2c3a48 : red)); v.box(8, 3.4, -1.4, 11.1, 3.65, 1.4, blk);
  v.fill(16.9, 0.1, -1.2, 18.4, 1, 1.2, (x, y, z) => x < 18.4 - y * 0.8 - Math.abs(z) * 0.5, (x, y, z) => (Math.floor((z + 9) * 2.5) % 2 ? gold : red));
  for (const x of [9.6, 11.4, 13.2]) wheel(x, 0.6); for (const x of [15, 16.3]) wheel(x, 0.4);
  // tènder i vagons
  v.box(4.6, 0.7, -1.1, 7.8, 2.2, 1.1, blk).fill(4.8, 2.2, -0.9, 7.6, 2.8, 0.9, (x, y, z) => y < 2.3 + rnd(x, 0, z) * 0.5, 0x0e0e10);
  const car = (a, b, c, open) => {
    v.box(a, 0.7, -1.2, b, 1, 1.2, blk);
    if (open) v.box(a, 1, -1.2, b, 1.9, 1.2, (x, y, z) => (Math.abs(z) > 1 || x < a + 0.25 || x > b - 0.25 || y < 1.2 ? pick(WOOD, rnd(Math.floor(x * 2), Math.floor(y * 4), 1)) : null)).fill(a + 0.4, 1.2, -1, b - 0.4, 2.5, 1, (x, y, z) => y < 1.7 + rnd(Math.floor(x), 0, Math.floor(z)) * 0.7, (x, y, z) => pick(SAND, rnd(x, y, z)));
    else { v.box(a, 1, -1.2, b, 3, 1.2, (x, y, z) => (y > 1.9 && y < 2.6 && ((x - a) % 1.4) > 0.5 && Math.abs(z) > 1 ? 0xffd890 : y > 2.7 || y < 1.2 ? gold : c)); v.box(a - 0.2, 3, -1.35, b + 0.2, 3.25, 1.35, 0x5a4630); }
    for (const x of [a + 0.9, a + 1.9, b - 1.9, b - 0.9]) wheel(x, 0.38);
  };
  car(-3, 4, 0x7a2018); car(-10.6, -3.6, 0x24503a); car(-18, -11.2, 0, true);
  for (const x of [7.8, 4.1, -3.5, -11.1]) v.box(x, 0.8, -0.2, x + 0.6, 1, 0.2, blk);
  return v;
};
const tankVox = () => { // dipòsit d'aigua del ferrocarril
  const v = new Vox(0.25), w = (x, y, z) => pick(WOOD, rnd(Math.floor(Math.atan2(z, x) * 6), 0, 3));
  for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) v.cap([x * 1.25, -1, z * 1.25], [x, 6.5, z], 0.18, 0.18, 0x6a4626);
  v.box(-2.4, 6.4, -2.4, 2.4, 6.8, 2.4, 0x6a4626).fill(-2.5, 6.8, -2.5, 2.5, 10, 2.5, (x, y, z) => Math.hypot(x, z) < 2.4, (x, y, z) => (Math.abs(y - 7.5) < 0.13 || Math.abs(y - 9.2) < 0.13 ? 0x3a3a3c : w(x, y, z)));
  return v.fill(-2.8, 10, -2.8, 2.8, 12, 2.8, (x, y, z) => Math.hypot(x, z) < 2.8 * (1 - (y - 10) / 2), 0x7a4a2c).cap([2.4, 7.2, 0], [4.4, 5.4, 0], 0.18, 0.18, 0x3a3a3c);
};
const westVox = () => { // baixador amb porxo i façana falsa (mira cap a +X)
  const v = new Vox(0.25), p = (x, y, z) => pick(WOOD, rnd(0, Math.floor(y * 3), Math.floor(z / 3)));
  v.box(-4, -1, -5, 2, 4.4, 5, p).box(1.8, 4.4, -5.4, 2.3, 7, 5.4, (x, y, z) => (y > 6.7 || Math.abs(z) > 5.1 ? 0xe8dcc0 : 0xb0503a)).box(-4.2, 4.4, -5.2, 1.8, 4.8, 5.2, 0x5a4630);
  v.box(2, 3.2, -5.2, 5, 3.5, 5.2, 0x7a4a2c).box(2, -1, -5.2, 5, 0.2, 5.2, 0xa88454); for (const z of [-5, -1.7, 1.7, 5]) v.box(4.6, 0, z - 0.14, 4.9, 3.2, z + 0.14, 0xe8dcc0);
  return v.box(1.8, 0.2, -0.7, 2.1, 2.5, 0.7, 0x3a2414).box(1.8, 1.1, -3.8, 2.1, 2.4, -2.2, 0x2c3a48).box(1.8, 1.1, 2.2, 2.1, 2.4, 3.8, 0xffcf6a);
};
const poleVox = () => new Vox(0.14).box(-0.13, -1, -0.13, 0.13, 6.4, 0.13, 0x6a4a2c).box(-1.1, 5.6, -0.1, 1.1, 5.82, 0.1, 0x5a3c22).box2(0.8, 5.8, -0.1, 0.98, 6.1, 0.1, 0xd8ecec);
const ruinVox = () => new Vox(0.3).fill(-4, -1, -3, 4, 4, 3, (x, y, z) => (Math.abs(x) > 3.4 || Math.abs(z) > 2.4) && y < 1.2 + noise3(x, z) * 3 && !(z > 2 && Math.abs(x) < 0.8), (x, y, z) => pick(SAND, rnd(Math.floor(x * 2), Math.floor(y * 3), Math.floor(z * 2))));
const noise3 = (x, z) => 0.5 + Math.sin(x * 0.9 + 1) * 0.28 + Math.sin(z * 1.3 + x * 0.4) * 0.22;
const tentVox = (a, b) => () => new Vox(0.25).fill(-3, 0, -3, 3, 5, 3, (x, y, z) => { const r = Math.max(Math.abs(x), Math.abs(z)); return y < 2.4 ? r > 2.6 && Math.abs(x) > 2.5 && Math.abs(z) > 2.5 : r < 3 * (1 - (y - 2.4) / 2.6) ** 1.4 + 0.12; }, (x, y, z) => (y < 2.4 ? 0xd8d8d8 : Math.floor((Math.atan2(z, x) + 4) * 2.55) % 2 ? a : b));
const speakerVox = () => new Vox(0.2).box(-1.2, 0, -0.9, 1.2, 7, 0.9, (x, y, z) => { if (z < 0.7) return 0x18181b; const q = Math.hypot(x, ((y % 1.75) - 0.87)); return q < 0.28 ? 0x8a8c94 : q < 0.7 ? 0x3a3c42 : 0x101012; });
const SCENERY = {
  ball1: (dancerVox(0xff4a8a, 0x2a1a10, 0x2c3a58, 0)), ball2: (dancerVox(0x38c8e0, 0xc89040, 0x1c1c20, 1)), ball3: (dancerVox(0xf4f0e8, 0x40281a, 0x8a6a44, 2)), ball4: (dancerVox(0x9a5ae0, 0x8a3a1c, 0x24242a, 3)),
  ball5: (dancerVox(0xb8f040, 0x141416, 0x3a5a88, 0, 0x8a5a3c)), ball6: (dancerVox(0xff8a20, 0x2a1a10, 0x4a4a50, 3, 0xa8744c)), ball7: (dancerVox(0x1c1c20, 0xe8c860, 0xc83048, 1)), bolaDisco: ballVox,
  tossal1: (mesaVox(17, 16, 1)), tossal2: (mesaVox(12, 21, 4)), tossal3: (mesaVox(24, 12, 7, 0.16)), cobeta: spireVox, bola: tumbleVox, bala: strawVox, pneus: tyreVox, rampaG: (rampVox(4.2, 3.8, 1.7, true)),
  cabra: goatVox, vagoneta: cartVox, vagoVell: wagonVox, baixador1: (haltVox([0xd8b47c, 0xcca670, 0xe0c08c], 1)), baixador2: (haltVox([0xd4c8b0, 0xc8baa0, 0xe0d6c0], 2)), talanquera: railFence, taronger: orangeVox, rocaPorts: (rockVox([0x8c8478, 0xa49a8a, 0xb8ae9c, 0xcac0ae])),
  escletxa: (crackVox(4.5)), tren: trainVox, diposit: tankVox, baixador: westVox, pal: poleVox, ruina: ruinVox, carpa1: (tentVox(0xe83a7a, 0xf4f0e8)), carpa2: (tentVox(0x2ab0c8, 0xf8d030)), altaveu: speakerVox, rocaSorra: (rockVox([0x9a7450, 0xb48c62, 0xc8a478, 0xdcc096])),
  estacio: stationVox, pilona: pylonVox, capcal: terminalVox, cadira: chairVox, rocaPissarra: (rockVox([0x544e4c, 0x6c6460, 0x857a70, 0x9c9082])),
  fir: (firVox(false)), firSnow: (firVox(true)), pi: (umbrellaVox), olivera: (oliveVox), xiprer: (cypressVox),
  vinya: (vineVox), mata: (shrubVox), flor: (alpineVox),
  roca: (rockVox([0x7a5a3a, 0x96724a, 0xb08a5c, 0xc8a472])), rocaGris: (rockVox([0x55585c, 0x6e7276, 0x8a8e90, 0xa8acac])),
  casa1: (houseVox(8, 6.5, 9, STONE_WARM, 1)), casa2: (houseVox(7, 7.5, 8, [0xe2cfa4, 0xd8bc92, 0xe8d8b4], 2)), casa3: (houseVox(9, 6, 10, STONE_WARM, 3)),
  refugi: (houseVox(10, 6.5, 14, STONE_GREY, 5)), porta: (gateVox), esglesia: (churchVox),
  timbaler: (drummerVox), rocaBruc: (rockVox([0x8c6c5c, 0xa8846c, 0xbc9880, 0xd0b098])),
  xemeneia: (chimneyVox), parapent: (gliderVox),
  casaLlosa1: (houseVox(8, 5.8, 9, STONE_GREY, 7, SLATE)), casaLlosa2: (houseVox(8, 6.8, 9, [0x9a8a74, 0xae9c84, 0x847664], 8, SLATE)), llums: (lightsVox),
  montgarri: (sanctuaryVox), cartoixa: (charterVox), cim: (summitVox), kombi: (kombiVox),
  vinyaT: (() => { const v = new Vox(0.31).box(-0.15, -0.4, -0.15, 0.15, 0.5, 0.15, 0x4b3020); return v.fill(-0.4, 0.4, -1.3, 0.4, 1.2, 1.3, (x, y) => Math.abs(x) < 0.4 - Math.abs(y - 0.8) * 0.3, (x, y, z) => { const q = rnd(x, y, z); return q < 0.1 ? null : pick([0x8a9a2c, 0xb8902c, 0xc8602a, 0xa8342c], q); }); }),
  gent1: (personVox(0xd6600f, 0x2a1a10)), gent2: (personVox(0x2d8a5a, 0xc89040)), gent3: (personVox(0xe8c020, 0x40281a)),
};
const built = {};
export const sceneryGeometry = (name) => built[name] || (built[name] = SCENERY[name]().geometry());
