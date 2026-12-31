import * as THREE from '../vendor/three.min.js';
import { ROAD, clamp, lerp, rng, smooth } from './track.js?v=34';
import { World } from './world.js?v=34';
import { load, material } from './real.js?v=34';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();
const F = (x) => x.toFixed(4);

// ── TEXTURES FETES AMB CODI ──
const lattice = (seed, P) => { const r = rng(seed), g = Float32Array.from({ length: P * P }, r); return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), q = (m, n) => g[((n % P) + P) % P * P + ((m % P) + P) % P]; return lerp(lerp(q(i, j), q(i + 1, j), u), lerp(q(i, j + 1), q(i + 1, j + 1), u), v); }; };
const fbm = (seed, P, oct) => { const L = Array.from({ length: oct }, (_, k) => lattice(seed + k * 17, P << k)); return (u, v) => { let s = 0, a = 0.5, t = 0; L.forEach((f, k) => { s += f(u * (P << k), v * (P << k)) * a; t += a; a *= 0.55; }); return s / t; }; };
function data(N, fn, srgb) {
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = fn(x / N, y / N, x, y); for (let k = 0; k < 4; k++) d[(y * N + x) * 4 + k] = clamp(c[k], 0, 1) * 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// terreny: R herba seca · G terra i graveta · B pinassa · A alçada
function groundTex() {
  const a = fbm(3, 8, 5), b = fbm(9, 16, 4), c = fbm(21, 6, 5), N = 512, st = new Float32Array(N * N), r = rng(5);
  for (let k = 0; k < 1500; k++) { const X = r() * N, Y = r() * N, R = 1.2 + r() * r() * 7, h = 0.5 + r() * 0.5; for (let y = -Math.ceil(R); y <= R; y++) for (let x = -Math.ceil(R); x <= R; x++) { const d = Math.hypot(x, y * 1.2) / R; if (d < 1) { const q = ((Math.floor(Y + y) + N) % N) * N + (Math.floor(X + x) + N) % N; st[q] = Math.max(st[q], h * Math.sqrt(1 - d * d)); } } }
  const nd = new Float32Array(N * N);
  for (let k = 0; k < 9000; k++) { let x = r() * N, y = r() * N, an = r() * 6.28, h = 0.35 + r() * 0.65; for (let q = 0; q < 14; q++) { nd[((Math.floor(y) + N) % N) * N + (Math.floor(x) + N) % N] = h; x += Math.cos(an); y += Math.sin(an); an += (r() - 0.5) * 0.2; } }
  return data(N, (u, v, x, y) => { const A = a(u, v), B = b(u, v), C = c(u, v), s = st[y * N + x], n = nd[y * N + x]; return [0.22 + A * 0.4 + n * 0.32 + (B - 0.5) * 0.3, 0.36 + B * 0.42 + s * 0.26, 0.18 + C * 0.35 + n * 0.45, clamp(A * 0.35 + s * 0.6 + n * 0.2, 0, 1)]; });
}
// asfalt: RG relleu · B gra · A esquerdes
function roadTex() {
  const N = 512, h = new Float32Array(N * N).fill(0.25), g = new Float32Array(N * N), r = rng(31), f = fbm(41, 32, 3);
  for (let k = 0; k < 15000; k++) { const X = r() * N, Y = r() * N, R = 1.3 + r() * 2.6, t = 0.45 + r() * 0.55, o = r(); for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.hypot(x, y) / R; if (d < 1) { const q = ((Math.floor(Y + y) + N) % N) * N + (Math.floor(X + x) + N) % N, z = t * (1 - d * d * 0.5); if (z > h[q]) { h[q] = z; g[q] = o; } } } }
  const cr = new Float32Array(N * N);
  for (let k = 0; k < 7; k++) { let x = r() * N, y = r() * N, a0 = r() * 6.28, a = a0; for (let q = 0; q < 300; q++) { for (const [i, j, w] of [[0, 0, 1], [1, 0, 0.6], [0, 1, 0.6], [-1, 0, 0.35], [0, -1, 0.35]]) { const z = ((Math.floor(y + j) + N) % N) * N + (Math.floor(x + i) + N) % N; cr[z] = Math.max(cr[z], w); } a = a0 + (a - a0) * 0.86 + (r() - 0.5) * 1.1; x += Math.cos(a); y += Math.sin(a); } }
  const H = (x, y) => h[((y + N) % N) * N + (x + N) % N];
  return data(N, (u, v, x, y) => [0.5 + (H(x - 1, y) - H(x + 1, y)) * 0.42, 0.5 + (H(x, y - 1) - H(x, y + 1)) * 0.42, h[y * N + x] * 0.45 + g[y * N + x] * 0.38 + f(u, v) * 0.17, cr[y * N + x]]);
}
// atles de vegetació 1024: [0] branca de pi · [1] fulla d'alzina · [2] herba · [3] escorça
function plantTex() {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S * 2; const g = cv.getContext('2d'), r = rng(77), hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
  const cell = (i, j, f) => { g.save(); g.beginPath(); g.rect(i * S, j * S, S, S); g.clip(); g.translate(i * S, j * S); f(); g.restore(); };
  cell(0, 0, () => {
    g.lineCap = 'round'; const T = [];
    for (let k = 0; k < 7; k++) { const a = -2.6 + k * 0.72 + r() * 0.3; g.strokeStyle = hsl(24, 24, 20); g.lineWidth = 5; g.beginPath(); g.moveTo(256, 300); let x = 256, y = 300; for (let q = 0; q < 6; q++) { x += Math.cos(a + (r() - 0.5) * 0.5) * 30; y += Math.sin(a + (r() - 0.5) * 0.5) * 27; g.lineTo(x, y); T.push([x, y]); } g.stroke(); }
    for (let k = 0; k < 17; k++) { const a = r() * 6.28, d = 60 + Math.sqrt(r()) * 135; T.push([256 + Math.cos(a) * d, 262 + Math.sin(a) * d * 0.92]); }
    T.sort((a, b) => b[1] - a[1]);
    T.forEach(([x, y], i) => { const l = 15 + (1 - y / S) * 15 + (i / T.length) * 12, da = r() * 6.28; for (let k = 0; k < 58; k++) { const a = da + (r() + r() - 1) * 2.5, d = 24 + r() * 32; g.strokeStyle = hsl(70 + r() * 24, 27 + r() * 16, l + r() * 17); g.lineWidth = 1.6 + r() * 1.5; g.beginPath(); g.moveTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3); g.quadraticCurveTo(x + Math.cos(a) * d * 0.5, y + Math.sin(a) * d * 0.5 - 3, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9 - 6); g.stroke(); } });
  });
  cell(1, 0, () => { const CL = Array.from({ length: 22 }, () => { const a = r() * 6.28, d = Math.sqrt(r()) * 165; return [256 + Math.cos(a) * d, 256 + Math.sin(a) * d]; }); for (let k = 0; k < 1500; k++) { const cl = CL[k % 22], a = r() * 6.28, d = Math.sqrt(r()) * 66, x = cl[0] + Math.cos(a) * d, y = cl[1] + Math.sin(a) * d, t = k / 1500; g.fillStyle = hsl(68 + r() * 26, 20 + r() * 16, 14 + t * 18 + (1 - (y - cl[1] + 66) / 132) * 13 + r() * 7); g.beginPath(); g.ellipse(x, y, 9 + r() * 7, 4.5 + r() * 3.5, r() * 3.1, 0, 7); g.fill(); } });
  cell(0, 1, () => { g.lineCap = 'round'; for (let k = 0; k < 150; k++) { const x = 256 + (r() + r() - 1) * 170, h = 190 + r() * 285, b = (x - 256) * (0.35 + r() * 0.5) + (r() - 0.5) * 90, dry = r(); const gr = g.createLinearGradient(0, S, 0, S - h); gr.addColorStop(0, hsl(60 + r() * 20, 26, 16)); gr.addColorStop(1, dry < 0.62 ? hsl(40 + r() * 12, 24 + r() * 16, 44 + r() * 20) : hsl(62 + r() * 20, 24, 32 + r() * 14)); g.strokeStyle = gr; g.lineWidth = 2.2 + r() * 2.6; g.beginPath(); g.moveTo(x, S + 4); g.quadraticCurveTo(x + b * 0.25, S - h * 0.65, x + b, S - h); g.stroke(); if (dry < 0.25) { g.fillStyle = hsl(40, 42, 62); g.beginPath(); g.ellipse(x + b, S - h, 5, 16, b * 0.004, 0, 7); g.fill(); } } });
  cell(1, 1, () => { g.fillStyle = hsl(22, 17, 24); g.fillRect(0, 0, S, S); for (let k = 0; k < 1500; k++) { const x = r() * S, y = r() * S; g.fillStyle = hsl(18 + r() * 14, 12 + r() * 20, 12 + r() * 34); g.beginPath(); g.ellipse(x, y, 6 + r() * 14, 14 + r() * 30, (r() - 0.5) * 0.3, 0, 7); g.fill(); g.strokeStyle = 'rgba(16,10,6,.55)'; g.lineWidth = 2; g.stroke(); } });
  // el color s'escampa sota la transparència perquè les vores no surtin negres
  const im = g.getImageData(0, 0, S * 2, S * 2), d = im.data, avg = [[84, 92, 48], [72, 80, 42], [150, 136, 92], [70, 58, 48]];
  for (let y = 0; y < S * 2; y++) for (let x = 0; x < S * 2; x++) { const q = (y * S * 2 + x) * 4, a = d[q + 3] / 255, c = avg[(y >= S ? 2 : 0) + (x >= S ? 1 : 0)]; if (a < 1) { for (let k = 0; k < 3; k++) d[q + k] = d[q + k] * a + c[k] * (1 - a); } }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), S * 2, S * 2); t.flipY = true; const flip = new Uint8Array(d.length), W = S * 8; for (let y = 0; y < S * 2; y++) flip.set(d.subarray(y * W, y * W + W), (S * 2 - 1 - y) * W); t.image.data = flip; t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function houseTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const g = cv.getContext('2d'), r = rng(8), sp = (x0, y0, w, h, n, f) => { for (let k = 0; k < n; k++) f(x0 + r() * w, y0 + r() * h); };
  const wall = (X, Y, base, stone) => {
    g.fillStyle = base; g.fillRect(X, Y, 512, 340);
    if (stone) { for (let y = Y; y < Y + 340; y += 17) for (let x = X - r() * 30; x < X + 512;) { const w = 20 + r() * 32; const v = 128 + r() * 62; g.fillStyle = `rgb(${v + 14},${v},${v - 24})`; g.fillRect(Math.max(X, x) + 1, y + 1, Math.min(w - 2, X + 511 - Math.max(X, x)), 15); x += w; } }
    sp(X, Y, 512, 340, 900, (x, y) => { g.fillStyle = `rgba(${r() < 0.5 ? '60,44,30' : '255,246,226'},${0.03 + r() * 0.05})`; g.beginPath(); g.ellipse(x, y, 6 + r() * 26, 5 + r() * 18, 0, 0, 7); g.fill(); });
    const gr = g.createLinearGradient(0, Y + 230, 0, Y + 340); gr.addColorStop(0, 'rgba(70,52,34,0)'); gr.addColorStop(1, 'rgba(70,52,34,.45)'); g.fillStyle = gr; g.fillRect(X, Y, 512, 340);
    const win = (x, y, w, h, sh) => { g.fillStyle = '#b9a78c'; g.fillRect(x - 7, y - 9, w + 14, h + 17); g.fillStyle = '#15181c'; g.fillRect(x, y, w, h); if (sh) { g.fillStyle = sh; g.fillRect(x, y, w * 0.5 - 1, h); g.fillRect(x + w * 0.5 + 1, y, w * 0.5 - 1, h); g.fillStyle = 'rgba(0,0,0,.28)'; for (let q = y + 4; q < y + h; q += 7) g.fillRect(x + 3, q, w - 6, 2); } else { g.fillStyle = 'rgba(150,180,205,.35)'; g.fillRect(x + 3, y + 3, w * 0.42, h * 0.45); g.strokeStyle = '#3a2c20'; g.lineWidth = 4; g.strokeRect(x + 1, y + 1, w - 2, h - 2); g.fillStyle = '#3a2c20'; g.fillRect(x + w / 2 - 2, y, 4, h); } };
    const c = stone ? '#4b3524' : ['#3f5b46', '#5c3b28'][X ? 1 : 0]; for (let k = 0; k < 4; k++) { win(X + 48 + k * 122, Y + 48, 50, 74, k % 3 ? c : null); if (k !== 1) win(X + 48 + k * 122, Y + 200, 50, 74, k % 2 ? c : null); } g.fillStyle = '#b9a78c'; g.fillRect(X + 158, Y + 196, 78, 144); g.fillStyle = '#4a3020'; g.fillRect(X + 167, Y + 206, 60, 134); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X + 196, Y + 206, 2, 134);
  };
  wall(0, 0, '#d9c6a2'); wall(512, 0, '#cbb394'); wall(0, 342, '#8d7d66', true); wall(512, 342, '#e4dbc8');
  g.fillStyle = '#7a4630'; g.fillRect(0, 684, 1024, 340);
  for (let x = 0; x < 1024; x += 20) for (let y = 684; y < 1024; y += 26) { const v = r(), c = [150 + v * 60, 84 + v * 42 + (r() < 0.15 ? 26 : 0), 54 + v * 34], gr = g.createLinearGradient(x, 0, x + 20, 0); gr.addColorStop(0, `rgb(${c.map((q) => q * 0.42 | 0)})`); gr.addColorStop(0.5, `rgb(${c.map((q) => q | 0)})`); gr.addColorStop(1, `rgb(${c.map((q) => q * 0.36 | 0)})`); g.fillStyle = gr; g.fillRect(x, y, 20, 26); g.fillStyle = 'rgba(20,8,4,.5)'; g.fillRect(x, y + 23, 20, 3); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function houseGeo(v) {
  const w = 4.2, d = 5.4, h = v ? 5.6 : 6.4, t = h + 1.7, p = [], n = [], u = [], U0 = (v % 2) * 0.5, V0 = v < 2 ? 1 : 1 - 342 / 1024, V1 = V0 - 340 / 1024 + 0.002;
  const quad = (a, b, c, e, N, uv) => { for (const [q, z] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [e, 3]]) { p.push(...q); n.push(...N); u.push(...uv[z]); } };
  const W = [[U0 + 0.004, V1], [U0 + 0.496, V1], [U0 + 0.496, V0], [U0 + 0.004, V0]], R = (k) => [[0, 0.003], [k, 0.003], [k, 0.33], [0, 0.33]];
  quad([-w, -1.5, d], [w, -1.5, d], [w, h, d], [-w, h, d], [0, 0, 1], W); quad([w, -1.5, -d], [-w, -1.5, -d], [-w, h, -d], [w, h, -d], [0, 0, -1], W); quad([w, -1.5, d], [w, -1.5, -d], [w, h, -d], [w, h, d], [1, 0, 0], W); quad([-w, -1.5, -d], [-w, -1.5, d], [-w, h, d], [-w, h, -d], [-1, 0, 0], W);
  for (const s of [1, -1]) { p.push(-w, h, d * s, w, h, d * s, 0, t, d * s); n.push(0, 0, s, 0, 0, s, 0, 0, s); for (const q of [[U0 + 0.01, V0 - 0.03], [U0 + 0.03, V0 - 0.03], [U0 + 0.02, V0 - 0.005]]) u.push(...q); }
  const o = 0.45, k = o * (t - h) / w, l = Math.hypot(w, t - h); for (const s of [1, -1]) { const N = [s * (t - h) / l, w / l, 0]; quad([s * (w + o), h - k, d + o], [s * (w + o), h - k, -d - o], [0, t + 0.12, -d - o], [0, t + 0.12, d + o], N, R(0.98)); quad([s * (w + o), h - k - 0.16, d + o], [s * (w + o), h - k - 0.16, -d - o], [s * (w + o), h - k, -d - o], [s * (w + o), h - k, d + o], [s, 0, 0], R(0.4)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g;
}
// ── ARBRES ── tronc i branques de debò, i capçada feta de rams amb la llum d'un volum rodó
function plant(seed, o) {
  const r = rng(seed), p = [], n = [], u = [], c = [], ix = [];
  const tube = (P, r0, r1, sides) => { const b = p.length / 3; P.forEach(([x, y, z], i) => { const t = i / (P.length - 1), R = lerp(r0, r1, t); for (let k = 0; k <= sides; k++) { const a = k / sides * 6.283; p.push(x + Math.cos(a) * R, y, z + Math.sin(a) * R); n.push(Math.cos(a), 0.1, Math.sin(a)); u.push(0.51 + 0.48 * k / sides, 0.01 + 0.48 * ((y * 0.22) % 1)); const q = lerp(0.75, 0.42, t); c.push(q, q, q); } }); for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < sides; k++) { const a = b + i * (sides + 1) + k, d = a + sides + 1; ix.push(a, d, a + 1, a + 1, d, d + 1); } };
  const card = (x, y, z, w, C, cellX, low) => { const N0 = [(x - C[0]) / o.rx, (y - C[1]) / o.ry + 0.35, (z - C[2]) / o.rx], l = Math.hypot(...N0) || 1; const yaw = r() * 6.28, pit = (r() - 0.5) * 1.1, ro = (r() - 0.5) * 0.8; for (let q = 0; q < o.x; q++) { const b = p.length / 3, a = yaw + q * 1.57; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = (i * Math.cos(ro) - j * Math.sin(ro)) * w, Y = (i * Math.sin(ro) + j * Math.cos(ro)) * w, Z = Y * Math.sin(pit), YY = Y * Math.cos(pit); const vx = X * Math.cos(a) + Z * Math.sin(a), vz = -X * Math.sin(a) + Z * Math.cos(a); p.push(x + vx, y + YY, z + vz); const m = [N0[0] / l + vx / w * 0.35, N0[1] / l + YY / w * 0.35, N0[2] / l + vz / w * 0.35], L = Math.hypot(...m); n.push(m[0] / L, m[1] / L, m[2] / L); u.push(cellX * 0.5 + 0.25 + i * 0.245, 0.75 + j * 0.245); const k = clamp(0.5 + 0.55 * ((y + YY - C[1]) / o.ry) * 0.5 + 0.28 * Math.min(1, l) , 0.28, 1.15) * low; c.push(k, k, k); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } };
  const lean = (r() - 0.5) * 0.9, top = [lean, o.h * 0.86, (r() - 0.5) * 0.7], tr = [[0, -0.6, 0], [lean * 0.15, o.h * 0.25, 0], [lean * 0.55, o.h * 0.55, top[2] * 0.4], top]; tube(tr, o.r, o.r * 0.32, o.sides);
  const lobes = []; for (let k = 0; k < o.lobes; k++) { const a = k * 2.4 + r(), d = o.rx * (0.28 + r() * 0.42), y = lerp(o.base, o.h * 0.96, (k + 0.4) / o.lobes); lobes.push([lean * y / o.h + Math.cos(a) * d * (1.15 - 0.6 * (y - o.base) / (o.h - o.base)), y, Math.sin(a) * d * (1.15 - 0.6 * (y - o.base) / (o.h - o.base)), o.rl * (0.8 + r() * 0.45)]); if (o.sides > 4 && k % 2 === 0) { const b = tr[k % 3 === 0 ? 1 : 2]; tube([[b[0], Math.min(b[1], y - 0.3), b[2]], [lobes[k][0] * 0.55, lerp(b[1], y, 0.6), lobes[k][2] * 0.55], [lobes[k][0], y, lobes[k][2]]], o.r * 0.36, o.r * 0.12, 4); } }
  const C = [lean * 0.6, (o.base + o.h) / 2, 0]; for (let k = 0; k < o.n; k++) { const L = lobes[k % lobes.length], a = r() * 6.28, y = r() * 1.7 - 0.7, q = Math.sqrt(Math.max(0, 1 - y * y)), R = L[3] * (0.45 + 0.55 * r()); card(L[0] + Math.cos(a) * q * R, L[1] + y * R * 0.7, L[2] + Math.sin(a) * q * R, o.w * (0.8 + r() * 0.4), C, o.cell, lerp(0.82, 1.08, r())); }
  const g = new THREE.BufferGeometry(); for (const [k, v, s] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); g.setIndex(ix); return g;
}
const PI_ = { h: 8.6, base: 3.6, rx: 2.7, ry: 2.9, rl: 1.45, r: 0.2, cell: 0 }, AL = { h: 5.4, base: 1.5, rx: 2.3, ry: 2.2, rl: 1.35, r: 0.17, cell: 1 };
const HI = { n: 44, x: 2, w: 1.02, lobes: 9, sides: 7 }, MID = { n: 17, x: 2, w: 1.55, lobes: 7, sides: 4 };
function bush(seed, cell) { return plant(seed, { h: 1.0, base: 0.25, rx: 0.75, ry: 0.65, rl: 0.42, r: 0.02, cell, n: 9, x: 2, w: 0.44, lobes: 4, sides: 3 }); }
function tuft() {
  const p = [], n = [], u = [], c = [], ix = []; for (let q = 0; q < 3; q++) { const a = q * 1.05, b = p.length / 3, X = Math.cos(a) * 0.42, Z = Math.sin(a) * 0.42; for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(X * i + (j ? 0.06 : 0), j * 0.62 - 0.03, Z * i); n.push(0, 1, 0); u.push(0.25 + i * 0.245, 0.005 + j * 0.488); const k = j ? 1.1 : 0.55; c.push(k, k, k); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); for (const [k, v, s] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); g.setIndex(ix); return g;
}
function rock(seed) {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, f = [0, 1, 2].map((k) => lattice(seed + k, 16)), c = []; const N = (x, y, z, s) => (f[0](x * s + 5, y * s + 5) + f[1](y * s + 3, z * s + 8) + f[2](z * s + 1, x * s + 2)) / 3;
  const pl = Array.from({ length: 9 }, (_, k) => { const r = rng(seed * 9 + k), a = r() * 6.28, y = r() * 1.5 - 0.5, q = Math.sqrt(Math.max(0, 1 - y * y)); return [Math.cos(a) * q, y, Math.sin(a) * q, 0.62 + r() * 0.25]; });
  for (let i = 0; i < p.count; i++) { _p.fromBufferAttribute(p, i); let k = 1; for (const [x, y, z, d] of pl) { const t = _p.x * x + _p.y * y + _p.z * z; if (t > 0.01) k = Math.min(k, d / t); } k *= 0.9 + N(_p.x, _p.y, _p.z, 3) * 0.28; const h = N(_p.x, _p.y, _p.z, 5), q = 0.55 + h * 0.65; _p.multiplyScalar(k); p.setXYZ(i, _p.x * 0.95, _p.y * 0.72 + 0.25, _p.z * 0.85); c.push(q * 0.62, q * 0.57, q * 0.49); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}

// ── MATERIALS ──
const HAZE = { sol: { value: new THREE.Vector3() }, boira: { value: new THREE.Vector3(0.52, 0.62, 0.74) }, boiraSol: { value: new THREE.Vector3(1.0, 0.86, 0.66) }, vent: { value: 0 } };
const haze = (sh) => { Object.assign(sh.uniforms, HAZE); sh.fragmentShader = 'uniform vec3 sol, boira, boiraSol;\n' + sh.fragmentShader.replace('#include <fog_fragment>', `float hd = length(vViewPosition); float hz = 1.0 - exp(-pow(hd / 3300.0, 1.25)); float hs_ = pow(max(dot(normalize(-vViewPosition), normalize((viewMatrix * vec4(sol, 0.0)).xyz)), 0.0), 5.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(boira, boiraSol, hs_ * 0.8), hz);`); };
const NOISE = `float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
function leafMat(tex, sway, extra = '') {
  const m = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42 });
  m.onBeforeCompile = (sh) => { haze(sh); sh.vertexShader = 'uniform float vent;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n float gw = vent * 1.7 + instanceMatrix[3].x * .21 + instanceMatrix[3].z * .17; transformed.xz += vec2(sin(gw + position.y * .6), cos(gw * .8 + position.x)) * position.y * ${F(sway)};\n#endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;').replace('#include <map_fragment>', '#include <map_fragment>\n vec2 dx = dFdx(vMapUv * 1024.), dy = dFdy(vMapUv * 1024.); float lod = .5 * log2(max(dot(dx, dx), dot(dy, dy)) + 1e-6); diffuseColor.a *= 1. + max(lod, 0.) * .16; diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, .74) * vec3(1.06, .97, .86);')
      // llum que travessa les fulles quan el sol ve de cara
      .replace('#include <opaque_fragment>', `float bk = pow(max(dot(normalize(-vViewPosition), normalize((viewMatrix * vec4(sol, 0.0)).xyz)), 0.0), 4.0); outgoingLight += diffuseColor.rgb * vec3(1., .9, .5) * bk * .30; ${extra}\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'fulla' + sway + extra.length; return m;
}

// ── CÀRREGA ──
let ready = null; export let kit = null;
export const prepare = (renderer) => ready ||= (async () => {
  const B = './models/', img = async (f) => { const t = await new THREE.TextureLoader().loadAsync(B + f); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const [moto, pilot, traf, terra, lluny, mapa, dem] = await Promise.all([load(B + 'moto.bin'), load(B + 'pilot.bin'), load(B + 'trafic.bin'), img('terra.jpg'), img('lluny.jpg'), fetch(B + 'mapa.json').then((r) => r.json()), fetch(B + 'lluny.bin').then((r) => r.arrayBuffer())]);
  const k = { moto, pilot, traf, terra, lluny, mapa, dem: new Int16Array(dem), det: groundTex(), road: roadTex(), leaf: plantTex(), house: houseTex() };
  k.pins = [11, 23, 37].map((s) => [plant(s, { ...PI_, ...HI, h: 7.6 + (s % 5) * 0.5 }), plant(s, { ...PI_, ...MID, h: 7.6 + (s % 5) * 0.5 })]); k.alzines = [51, 67].map((s) => [plant(s, { ...AL, ...HI, w: 0.86 }), plant(s, { ...AL, ...MID, w: 1.3 })]);
  k.mates = [bush(5, 1), bush(8, 1), bush(9, 0)]; k.herba = tuft(); k.roques = [rock(3), rock(7), rock(12)]; k.cases = [0, 1, 2].map(houseGeo);
  for (const [n, c] of [['cotxe', 0xb01c1c], ['cotxe2', 0x2a4d7c], ['cotxe3', 0xd8d8d4]]) { const g = n === 'cotxe' ? traf.cotxe : traf.cotxe.clone(), a = g.attributes.color, t = g.attributes.tipus, q = new THREE.Color(c); if (n !== 'cotxe') g.setAttribute('color', a.clone()); k[n] = [g, q, t]; }
  for (const n of ['cotxe3', 'cotxe2', 'cotxe']) { const [g, q, t] = k[n], a = g.attributes.color; for (let i = 0; i < a.count; i++) if (t.array[i] === 20) a.setXYZ(i, q.r, q.g, q.b); traf[n] = g; }
  // targeta dels arbres de lluny: una foto de cada arbre
  const R = new THREE.WebGLRenderTarget(1280, 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.SRGBColorSpace }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-25, 25, 10, 0, -20, 20), bm = new THREE.MeshBasicMaterial({ map: k.leaf, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.35 });
  [...k.pins, ...k.alzines].forEach(([g], i) => { const m = new THREE.Mesh(g, bm); m.position.set(-20 + i * 10, 0.2, 0); sc.add(m); }); const old = renderer.getClearColor(new THREE.Color()).clone(), oa = renderer.getClearAlpha(); renderer.setClearColor(0x2e3a1a, 0); renderer.setRenderTarget(R); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(null); renderer.setClearColor(old, oa); k.foto = R.texture;
  return kit = k;
})();

// ── CEL ── es pinta un sol cop en un panorama amb núvols
const SKY = `varying vec2 v; uniform vec3 sol; ${NOISE}
float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += vn(p) * a; p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
void main(){ float a = (v.x - .5) * 6.28318, e = (v.y - .5) * 3.14159; vec3 d = vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e)); float y = max(d.y, 0.), m = max(dot(d, sol), 0.);
  vec3 c = mix(vec3(.58, .70, .84), vec3(.20, .40, .74), pow(smoothstep(0., .42, y), .75)); c = mix(c, vec3(.075, .19, .46), smoothstep(.25, 1., y));
  c = mix(c, vec3(1., .84, .62), exp(-y * 9.) * (.18 + .62 * pow(m, 3.))); c += vec3(1., .82, .55) * (pow(m, 24.) * .35 + pow(m, 220.) * 1.3);
  vec2 q = d.xz / (y + .16) * 1.25; float w = fb(q * .55 + 3.), n = fb(q * 1.5 + w * 1.6 + 7.), k = smoothstep(.50, .74, n * .75 + w * .38 - .035), k2 = smoothstep(.36, .9, fb(vec2(q.x * .35, q.y * 1.9) + 20.)) * .32;
  float lit = clamp((n - fb((q + normalize(sol.xz) * .16) * 1.5 + w * 1.6 + 7.)) * 3.2 + .62, 0., 1.); vec3 cl = mix(vec3(.50, .54, .62), vec3(1.25, 1.17, 1.05), lit) * (1. + .5 * pow(m, 8.)); float hor = smoothstep(.015, .16, y);
  c = mix(c, vec3(1.05, 1.03, 1.), k2 * hor); c = mix(c, cl, k * hor * .93); c += vec3(9., 7.6, 5.4) * smoothstep(.99945, .99975, m) * (1. - k * .8);
  c = mix(c, vec3(.60, .68, .76), smoothstep(.0, -.03, d.y)); gl_FragColor = vec4(c, 1.); }`;

export class RealWorld extends World {
  constructor(scene, track, renderer) { RealWorld.r = renderer; super(scene, track); }
  get K() { return kit; }
  buildFar() {
    const r = RealWorld.r, sol = new THREE.Vector3(...this.t.sunSky).normalize(); HAZE.sol.value.copy(sol);
    // cel i llum d'entorn
    const T = this.skyRT = new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.HalfFloatType, depthBuffer: false }), qs = new THREE.Scene(), qm = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: SKY, uniforms: { sol: { value: sol } }, depthTest: false });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), qm); q.frustumCulled = false; qs.add(q); r.setRenderTarget(T); r.render(qs, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); r.setRenderTarget(null);
    const dm = (fs) => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 d; uniform sampler2D t; void main(){ vec3 n = normalize(d); vec3 c = texture2D(t, vec2(atan(n.x, n.z) / 6.28318 + .5, asin(clamp(n.y, -1., 1.)) / 3.14159 + .5)).rgb; ${fs} gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`, uniforms: { t: { value: T.texture } } });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 32), dm('')); dome.renderOrder = -10; dome.frustumCulled = false; this.far.add(dome);
    const es = new THREE.Scene(), ed = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), dm('c = min(c, vec3(3.5)); c = mix(c, vec3(.17, .15, .10), smoothstep(.0, -.06, n.y));')); es.add(ed); const pg = new THREE.PMREMGenerator(r); this.env = pg.fromScene(es, 0.01).texture; pg.dispose();
    this.own.push(T, qm, q.geometry, dome.geometry, dome.material, ed.geometry, ed.material, this.env);
    this.clouds = { rotation: {}, dispose() {} };
    this.materials(); this.relleu();
  }
  materials() {
    const { det, road, terra, mapa, leaf, house } = kit, M = mapa.terra, L = mapa.lluny;
    const std = ({ nom, ...o }, f) => { const m = new THREE.MeshStandardMaterial(o); m.onBeforeCompile = (sh) => { haze(sh); f?.(sh); }; m.customProgramCacheKey = () => 'std' + nom; return m; };
    const GROUND = (far) => `
      vec2 X = vX.xz; vec2 mu = ${far ? `vec2((X.x - ${F(L[0])}) / ${F(L[2] * L[3])}, (-X.y - ${F(L[1])}) / ${F(L[2] * L[4])})` : `vec2((X.x - ${F(M[0])}) / ${F(M[2])}, (-X.y - ${F(M[1])}) / ${F(M[3])})`};
      vec3 ma = texture2D(terra, mu).rgb; float dist = length(vViewPosition); float lum = dot(ma, vec3(.3, .6, .1)), green = smoothstep(-.012, .018, ma.g - ma.r * .98) ;
      vec4 d1 = texture2D(det, X * .31), d2 = texture2D(det, X * .057 + .37), d3 = texture2D(det, X * .0113 + .11); float near = 1. - smoothstep(35., 260., dist), n1 = vn(X * .13), n2 = vn(X * .031 + 9.);
      float wood = green * (1. - smoothstep(.06, .11, lum)); vec3 alb = ma * 1.22;
      vec3 herba = mix(vec3(.245, .195, .098), vec3(.135, .140, .055), smoothstep(.35, .75, n1 * .6 + n2 * .5)) * (.45 + d1.r * 1.15) * (.65 + d2.r * .7), terraC = mix(vec3(.30, .205, .125), vec3(.36, .265, .17), n2) * (.4 + d1.g * 1.1) * (.7 + d2.g * .6), pin = mix(vec3(.125, .085, .045), vec3(.085, .095, .035), smoothstep(.4, .7, n1)) * (.4 + d1.b * 1.5) * (.7 + d2.b * .7);
      vec3 ap = mix(mix(herba, terraC, smoothstep(.12, .3, lum) * .5), pin, wood * .85);
      ${far ? 'alb *= .72 + d3.r * .65;' : `alb = mix(alb * (.62 + d2.r * .85), mix(ap, ap * (.4 + lum * 5.), .25), max(near * .86, 1. - smoothstep(9., 24., abs(vU)) ));
      float marge = 1. - smoothstep(6.0, 7.6 + n1 * 1.6, abs(vU)); alb = mix(alb, mix(vec3(.25, .215, .165), terraC, .5) * (.5 + d1.g * .95), marge * .8);
      float pen = 1. - smoothstep(.70, .86, normalize(vWn).y + (d2.a - .4) * .18); alb = mix(alb, mix(vec3(.34, .22, .13), vec3(.40, .33, .24), d2.g) * (.35 + texture2D(det, vec2(X.x + X.y, vX.y) * .21).g * 1.2), pen * .9);`}
      diffuseColor.rgb = alb;`;
    const ground = (far) => { const m = new THREE.MeshLambertMaterial({}); m.onBeforeCompile = (sh) => { haze(sh); Object.assign(sh.uniforms, { terra: { value: far ? kit.lluny : terra }, det: { value: det } }); if (far) sh.uniforms.near = this.near;
      sh.vertexShader = 'varying vec3 vX, vWn; varying float vU; ' + (far ? 'attribute vec2 rd; uniform vec2 near;\n' : 'attribute float au;\n') + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vX = position; vWn = normal; ${far ? 'vU = 99.; transformed.y -= 16. * (1. - smoothstep(150., 235., rd.x)) * step(near.x, rd.y) * step(rd.y, near.y);' : 'vU = au;'}`);
      sh.fragmentShader = 'varying vec3 vX, vWn; varying float vU; uniform sampler2D terra, det;\n' + NOISE + sh.fragmentShader.replace('#include <map_fragment>', GROUND(far)).replace('#include <normal_fragment_maps>', far ? '' : `{ float hh = texture2D(det, vX.xz * .31).a * .055 + texture2D(det, vX.xz * .057 + .37).a * .22; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gr = sign(dt) * (dFdx(hh) * r1 + dFdy(hh) * r2); normal = normalize(abs(dt) * normal - gr * (1. - smoothstep(25., 90., length(vViewPosition)))); }`); }; m.customProgramCacheKey = () => 'terra' + far; return m; };
    this.groundMat = ground(false); this.near = { value: new THREE.Vector2(0, 600) }; this.farMat = ground(true);
    this.roadMat = std({ nom: 'asfalt', roughness: 1, metalness: 0, envMapIntensity: 0.75 }, (sh) => {
      sh.uniforms.rt = { value: road }; sh.vertexShader = 'varying vec3 vX; varying vec2 vR;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vX = position; vR = uv;');
      sh.fragmentShader = 'varying vec3 vX; varying vec2 vR; uniform sampler2D rt; float ro_; vec3 bn_;\n' + NOISE + sh.fragmentShader.replace('#include <map_fragment>', `
        float u = (vR.x - .5) * ${F(ROAD * 2)}, s = vR.y * 9.; vec2 X = vX.xz; vec4 g1 = texture2D(rt, X * .72), g2 = texture2D(rt, X * .137 + .3); float n1 = vn(X * .22), n2 = vn(X * 1.7), n3 = vn(vec2(u * .8, s * .045));
        float gra = mix(g1.b, g2.b, .3); vec3 a = vec3(.098, .097, .096) * (.45 + gra * 1.05) * (.82 + n1 * .34);
        float lane = abs(abs(u) - 2.35), tr = exp(-pow((lane - .82) / .34, 2.)), oli = exp(-pow(lane / .38, 2.)); a *= 1. - tr * .20 * (.6 + n3 * .6) - oli * .13 * n3; ro_ = .93 - tr * .16 - gra * .06;
        // pedaços i junta
        float ce = floor(s / 21.), h1 = h21(vec2(ce, 3.)), h2 = h21(vec2(ce, 8.)), h3 = h21(vec2(ce, 5.)); if (h1 > .55) { vec2 pc = vec2(mix(-3.2, 3.2, h2), (ce + .5) * 21.), hw = vec2(.7 + h3 * 1.1, 1.6 + h2 * 6.); vec2 e = abs(vec2(u, s) - pc) - hw; float dd = max(e.x, e.y) + (n2 - .5) * .05; float in_ = 1. - smoothstep(-.02, .02, dd); a = mix(a, vec3(.052, .052, .054) * (.5 + gra), in_ * .75); a = mix(a, vec3(.012), smoothstep(.055, .02, abs(dd)) * .8); ro_ = mix(ro_, .82, in_); }
        float ju = abs(u - .22 - (vn(vec2(s * .35, 2.)) - .5) * .12); a = mix(a, vec3(.014), smoothstep(.035, .012, ju) * .75 * smoothstep(.3, .5, n3)); float ck = g2.a * smoothstep(.58, .8, n1); a = mix(a, vec3(.02), ck * .55);
        // línies pintades i gastades
        float w = fwidth(u) * .7 + .004, vo = smoothstep(.065 + w, .065 - w, abs(abs(u) - 4.52)), ds = fract(s / 9.), ce2 = smoothstep(.06 + w, .06 - w, abs(u)) * smoothstep(.0, .01, ds) * smoothstep(.5, .49, ds); float pint = max(vo, ce2) * smoothstep(.16, .42, gra + n2 * .28 - ck); a = mix(a, vec3(.62, .61, .57) * (.8 + gra * .3), pint * .93); ro_ = mix(ro_, .62, pint);
        // graveta a la vora
        float ed = smoothstep(4.72, 5.18, abs(u) + (n2 - .5) * .5 + (n1 - .5) * .3); a = mix(a, vec3(.27, .225, .165) * (.4 + g2.b * 1.1), ed * .88);
        bn_ = vec3(g1.x - .5, 0., g1.y - .5) * (1. - smoothstep(6., 34., length(vViewPosition))) + vec3(g2.x - .5, 0., g2.y - .5) * .5 * (1. - smoothstep(20., 80., length(vViewPosition))); diffuseColor.rgb = a;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ro_;').replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(bn_ * 1.5, 0.)).xyz);'); });
    this.railMat = std({ nom: 'tanca', color: 0xa4a9ac, roughness: 0.42, metalness: 0.85, side: THREE.DoubleSide });
    this.leafMat = leafMat(leaf, 0.006); this.grassMat2 = leafMat(leaf, 0.16); this.bushMat = leafMat(leaf, 0.02); this.fotoMat = leafMat(kit.foto, 0);
    this.houseMat = new THREE.MeshLambertMaterial({ map: house, side: THREE.DoubleSide }); this.houseMat.onBeforeCompile = haze; this.houseMat.customProgramCacheKey = () => 'casa';
    this.rockMat = new THREE.MeshLambertMaterial({ vertexColors: true }); this.rockMat.onBeforeCompile = (sh) => { haze(sh); sh.uniforms.det = { value: det }; sh.vertexShader = 'varying vec3 vL;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vL = position;'); sh.fragmentShader = 'varying vec3 vL; uniform sampler2D det;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'vec4 k = texture2D(det, vL.xy * .33 + vL.z * .2); vec4 k2 = texture2D(det, vL.zx * .7); diffuseColor.rgb *= .45 + k.g * .6 + k2.a * .55;'); }; this.rockMat.customProgramCacheKey = () => 'roca';
    // plafons de revolt blaus amb fletxa blanca, com els de veritat
    { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#e9ecee'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#123f86'; g.fillRect(9, 9, 238, 238); g.fillStyle = '#f2f4f4'; g.beginPath(); g.moveTo(66, 28); g.lineTo(132, 28); g.lineTo(200, 128); g.lineTo(132, 228); g.lineTo(66, 228); g.lineTo(134, 128); g.fill(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.signMat = new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }); this.own.push(t, this.signMat); }
    this.traffic = trafficMat(); this.own.push(this.traffic);
    this.own.push(this.groundMat, this.farMat, this.roadMat, this.railMat, this.leafMat, this.grassMat2, this.bushMat, this.fotoMat, this.houseMat, this.rockMat);
  }
  // Muntanyes de veritat de lluny, amb la foto aèria, i la pineda en targetes
  relleu() {
    const tr = this.track, [X0, Y0, S, nx, ny] = kit.mapa.lluny, H = kit.dem, N = nx * ny, pos = new Float32Array(N * 3), rd = new Float32Array(N * 2), ix = [], R = [];
    for (let s = -110; s < tr.length + 400; s += 20) { tr.pos(s, 0, _p); R.push([_p.x, _p.y, _p.z, s]); }
    const cell = new Map(), key = (a, b) => a * 1000 + b; R.forEach((p, i) => { const a = Math.floor(p[0] / 300), b = Math.floor(p[2] / 300); for (let x = -1; x < 2; x++) for (let z = -1; z < 2; z++) { const k = key(a + x, b + z); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(i); } });
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = X0 + i * S, z = -(Y0 + j * S); let best = 9e4, q = null; for (const c of cell.get(key(Math.floor(x / 300), Math.floor(z / 300))) || []) { const p = R[c], e = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (e < best) { best = e; q = p; } }
      const d = Math.sqrt(best); pos[k * 3] = x; pos[k * 3 + 1] = q ? lerp(q[1] - 1.5, H[k] / 10 - 1.5, smooth((d - 12) / 40)) : H[k] / 10 - 1.5; pos[k * 3 + 2] = z; rd[k * 2] = d; rd[k * 2 + 1] = q ? q[3] : -999;
      if (i < nx - 1 && j < ny - 1) ix.push(k, k + 1, k + nx, k + 1, k + nx + 1, k + nx);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('rd', new THREE.BufferAttribute(rd, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.farMat); m.frustumCulled = false; this.group.add(m); this.own.push(g);
    // arbres de lluny
    const cv = document.createElement('canvas'), im = kit.lluny.image; cv.width = im.width; cv.height = im.height; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0); const D = c.getImageData(0, 0, cv.width, cv.height).data, r = rng(240), T = [], G = tr.real;
    const wide = 14000, TOT = 46000;
    for (let k = 0; k < 150000 && T.length < TOT; k++) {
      let x, z, seg = -1; if (T.length < wide) { x = X0 + r() * (nx - 1) * S; z = -(Y0 + r() * (ny - 1) * S); } else { const p = R[Math.floor(r() * R.length)], a = r() * 6.28, d = 85 + r() ** 1.5 * 720; x = p[0] + Math.cos(a) * d; z = p[2] + Math.sin(a) * d; seg = Math.floor((p[3] + 110) / 450); }
      const a = (x - X0) / S, b = (-z - Y0) / S, i = Math.floor(a), j = Math.floor(b), q = j * nx + i; if (i < 0 || j < 0 || i >= nx - 1 || j >= ny - 1 || rd[q * 2] < 92) continue;
      const px = (Math.floor((1 - b / ny) * cv.height) * cv.width + Math.floor(a / nx * cv.width)) * 4, lum = D[px] * 0.3 + D[px + 1] * 0.6 + D[px + 2] * 0.1; if (lum > 96 || D[px + 1] < D[px] * 0.97) continue;
      const u = a - i, v = b - j, inG = x > G.x0 && x < G.x0 + (G.nx - 1) * G.S && -z > G.y0 && -z < G.y0 + (G.ny - 1) * G.S; T.push([x, inG ? tr.relief(x, z) : lerp(lerp(H[q], H[q + 1], u), lerp(H[q + nx], H[q + nx + 1], u), v) / 10, z, seg, lum]);
    }
    this.fotos = [0, 1, 2, 3, 4].map((v) => { const p = [], n = [], u = [], cc = [], id = []; for (let q = 0; q < 2; q++) { const b = p.length / 3; for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(q ? 0 : i * 5, j * 10 - 0.2, q ? i * 5 : 0); n.push((q ? 0 : i * 0.5), 0.55 + j * 0.45, (q ? i * 0.5 : 0)); u.push((v + 0.5 + i * 0.498) / 5, j * 0.995 + 0.002); const k = 0.8 + j * 0.25; cc.push(k, k, k); } id.push(b, b + 1, b + 2, b, b + 2, b + 3); } const e = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', cc, 3]]) e.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); e.setIndex(id); this.own.push(e); return e; });
    const groups = new Map(); T.forEach((t, k) => { const g = t[3] * 5 + k % 5; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(t); });
    for (const [gk, L] of groups) { const o = new THREE.InstancedMesh(this.fotos[((gk % 5) + 5) % 5], this.fotoMat, L.length); L.forEach(([x, y, z, , lum], k) => { const w = 0.7 + r() * 0.55; o.setMatrixAt(k, _m.compose(_p.set(x, y - 1.2, z), _q.setFromEuler(_e.set(0, r() * 6, 0)), _s.set(w * 1.3, w, w * 1.3))); const q = 0.42 + r() * 0.3 + lum * 0.0022; o.setColorAt(k, _c.setRGB(q, q, q * 0.95)); }); if (gk < 0) o.frustumCulled = false; else o.computeBoundingSphere(); this.group.add(o); this.own.push(o); }
  }
  skin(name, i) {
    const K = kit; if (name === 'pi') { const v = K.pins[i % 3]; return { lod: [v[0], v[1], this.fotos[i % 3]], mat: this.leafMat }; }
    if (name === 'olivera' || name === 'xiprer') { const v = K.alzines[i % 2]; return { lod: [v[0], v[1], this.fotos[3 + i % 2]], mat: this.leafMat }; }
    if (name === 'mata') return { geo: K.mates[i % 3], mat: this.bushMat }; if (name === 'vinya') return { geo: K.mates[i % 2], mat: this.bushMat, tint: 0xb8b060 }; if (name.startsWith('roca')) return { geo: K.roques[i % 3], mat: this.rockMat };
    if (name.startsWith('casa')) return { geo: K.cases[(+name[4] - 1) % 3], mat: this.houseMat }; if (K.traf[name]) return { geo: K.traf[name], mat: this.traffic }; return null;
  }
  grass(chunk, s0, i) {
    const tr = this.track, r = rng(i * 331 + 5), n = 1150; if (s0 > tr.length + 20) return;
    const im = new THREE.InstancedMesh(kit.herba, this.grassMat2, n);
    for (let k = 0; k < n; k++) { const sd = r() < 0.5 ? -1 : 1, far = r() ** 1.9 * 24, s = s0 + r() * 60, u = sd * (tr.road(s) + 0.75 + far), w = tr.wood(s, u) ? 0.55 : 1; tr.pos(s, u, _p); _p.y += this.height(s, u); const z = (0.34 + r() * r() * 0.95) * lerp(0.6, 1.15, Math.min(1, far / 3)); im.setMatrixAt(k, _m.compose(_p, _q.setFromEuler(_e.set((r() - 0.5) * 0.2, r() * 6.28, 0)), _s.set(z * (0.8 + r() * 0.7), z * w * 1.15, z * (0.8 + r() * 0.7)))); const q = 0.55 + r() * 0.5, gr = r() < 0.4 ? 0.8 : 1; im.setColorAt(k, _c.setRGB(q * gr, q * (gr < 1 ? 0.95 : 0.93), q * 0.86)); }
    im.receiveShadow = true; im.userData.noShadow = true; chunk.group.add(im); chunk.inst.push(im);
  }
  update(s, camera, time, ahead) {
    super.update(s, camera, time, ahead); HAZE.vent.value = time; const c = Math.floor(s / 60);
    for (const [i, ch] of this.chunks) for (const m of ch.inst) if (m.userData.lod) { const k = i <= c + 1 ? 0 : i <= c + 3 ? 1 : 2; if (m.userData.k !== k) { m.userData.k = k; m.geometry = m.userData.lod[k]; m.material = k === 2 ? this.fotoMat : this.leafMat; } }
  }
}
// cotxe i camió: vidres, llums i juntes dibuixats per posició
const TRAF = `
void decor2(int kind, vec3 p, vec3 n, inout vec3 c, inout float ro, inout float me, inout vec3 glow){ float a = abs(p.x), z = p.z, y = p.y; vec3 V = vec3(.010, .013, .017);
  if (kind == 20) { float up1 = up(.985, y), t = 1. - up(1.40 - .12 * step(n.y, .5) * 0., y); float sd = step(.45, abs(n.x)) * sg(-.98 + (y - .98) * 1.45, 1.62 - (y - .98) * .95, z) * up1 * t; sd *= 1. - sg(-.03, .03, z - .33) - sg(-.03, .03, z - 1.18) * .0; float fr = step(n.z, -.25) * step(z, -.3) * up1 * (1. - up(1.445, y)) * (1. - up(.69 - (y - 1.) * .25, a)), rr = step(.3, n.z) * step(1.2, z) * up(1.06, y) * (1. - up(1.42, y)) * (1. - up(.62, a)); float gl = clamp(max(sd, max(fr, rr)), 0., 1.); c = mix(c, V, gl); ro = mix(ro, .04, gl); me = mix(me, .5, gl);
    float dk = 1. - up(.42 + .05 * step(1.7, abs(z)), y); c = mix(c, vec3(.016), dk); ro = mix(ro, .7, dk); float j = max(sg(.0, .006, abs(z - .33)), max(sg(.0, .006, abs(z + .72)), sg(.0, .006, abs(z - 1.22)))) * step(.5, abs(n.x)) * (1. - gl); c *= 1. - .75 * j * step(y, 1.02); c = mix(c, vec3(.02), sg(.0, .006, abs(y - .93 - .0)) * step(z, -1.0) * step(.4, abs(n.x)) * .8);
    float hl = step(z, -1.72) * sg(.42, .80, a) * sg(.66, .80, y); c = mix(c, vec3(.7), hl); me = mix(me, .8, hl); ro = mix(ro, .08, hl); glow = vec3(1., .95, .82) * hl * 2.2 * smoothstep(.12, .0, abs(a - .62)); float gr = step(z, -1.8) * (1. - up(.40, a)) * sg(.52, .74, y); c = mix(c, vec3(.012), gr); float tl = step(1.78, z) * up(.60, a) * sg(.74, .94, y); c = mix(c, vec3(.25, .004, .006), tl); glow += vec3(.55, .01, .01) * tl; float mt = step(1.8, z) * step(a, .27) * sg(.56, .68, y); c = mix(c, vec3(.75), mt); }
  else if (kind == 21) { float fr = step(n.z, -.4) * sg(1.72, 2.62, y) * (1. - up(1.02, a)), sd = step(.5, abs(n.x)) * sg(1.75, 2.55, y) * sg(-4.42, -3.55, z), gl = max(fr, sd); c = mix(c, V, gl); ro = mix(ro, .05, gl); me = mix(me, .4, gl); float g2 = step(n.z, -.4) * sg(.95, 1.5, y) * (1. - up(.72, a)); c = mix(c, vec3(.015) + .03 * step(.5, fract(y * 14.)), g2); float hl = step(n.z, -.3) * sg(.78, 1.06, a) * sg(.80, 1.02, y); c = mix(c, vec3(.8), hl); glow = vec3(1., .95, .85) * hl * 2.; float j = sg(.0, .012, abs(z + 3.42)) * step(.5, abs(n.x)) * step(y, 2.6); c *= 1. - .7 * j; }
  else if (kind == 22) { float r = step(.5, abs(n.x)); c = mix(c, vec3(.05, .16, .36), r * sg(1.55, 2.05, y + z * .06)); c = mix(c, vec3(.62, .10, .05), r * sg(1.42, 1.49, y + z * .06)); float rv = fract(z / .61); c *= 1. - .30 * r * sg(.0, .018, abs(rv - .5)); c = mix(c, vec3(.35), r * step(length(vec2((rv - .5) * .61 + .03, fract(y / .16) * .16 - .08)), .012) * .8); c = mix(c, vec3(.4), sg(.0, .05, abs(y - 3.5)) * .7); float b = 1. - up(1.18, y); c = mix(c, vec3(.05), b); float dr = step(.5, n.z) * max(sg(.0, .012, p.x), max(sg(.0, .02, abs(a - .75)), sg(.0, .014, abs(a - 1.14)))); c = mix(c, vec3(.12), dr * .8); float tl = step(.5, n.z) * step(y, 1.32) * up(.85, a); c = mix(c, vec3(.3, .004, .004), tl); glow = vec3(.5, .01, .01) * tl; float s = ns(vec2(z * 2., y * 9.)); c *= .86 + .14 * s; c *= 1. - .3 * smoothstep(1.9, 1.1, y) * s; } }`;
function trafficMat() { const m = material({ userData: { decor: TRAF } }), f = m.onBeforeCompile; m.onBeforeCompile = (sh) => { f(sh); haze(sh); }; m.customProgramCacheKey = () => 'transit'; return m; }
export function bikeMat(decor) { const m = material(decor ? { userData: { decor } } : {}), f = m.onBeforeCompile; m.onBeforeCompile = (sh) => { f(sh); haze(sh); }; m.customProgramCacheKey = () => 'moto' + (decor || '').length; return m; }
