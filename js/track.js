import * as THREE from '../vendor/three.min.js';
import LILLA from './lilla.js?v=45';
import LLESSUI from './llessui.js?v=45';

export const ROAD = 4.6;       // mitja amplada de la calçada (m)
const V = new THREE.Vector3(), STEP = 2, S0 = -120, NONE = {};

export const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const h2 = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v);
}

// Aspecte i relleu de cada escenari.
// prof: forma del terreny · climb: desnivell per metre · rail: què hi ha al costat del barranc · snow: punt on comença la neu
const PORT = {
  sky: { top: 0x2f74c4, mid: 0x78b2e4, low: 0xcfe4f2, sun: 0xfffbe8 }, sunSky: [0.5, 0.5, -1], sunLight: [0.75, 1.1, 0.35],
  fog: [130, 900], sun: [0xfff4dc, 3.0], hemi: [0xcfe4ff, 0x6a7458, 1.6], fill: [0xffffff, 0.35],
  ridges: [0xa3bdd6, 0x7f9dbb, 0x5f7f98], cloud: [0xffffff, 0xd4e2f0], rays: 0.3,
};
export const THEMES = {
  camp: {
    dirt: true, prof: 'camp', climb: 0, far: 'pedraforca', rays: 0.5,
    sky: { top: 0x4a5c80, mid: 0xd98a5c, low: 0xffc27a, sun: 0xffe9b0 }, sunSky: [-0.42, 0.13, -1], sunLight: [-0.9, 0.72, -0.12],
    fog: [90, 780], sun: [0xffc88a, 3.2], hemi: [0xffd8c0, 0x9a6a48, 1.75], fill: [0xffc0a0, 0.75],
    ridges: [0xc98d6c, 0xa36f58, 0x7a5448], cloud: [0xffd9b4, 0xe39a7e],
    grass: [620, 0xc2a24a, 0xa8963c, 0x8a8a38, 0xd8b45c], dust: [0xb98350, 0xcf9c66, 0x9c6a3c],
  },
  priorat: {
    dirt: false, prof: 'terrassa', climb: -0.012, far: 'montsant', rail: 'pedra', rays: 0.4,
    sky: { top: 0x3a78b8, mid: 0x9cc4dc, low: 0xf6dfb4, sun: 0xfff2cc }, sunSky: [-0.75, 0.32, -1], sunLight: [-0.8, 0.85, 0.3],
    fog: [140, 1000], sun: [0xffe2b0, 3.3], hemi: [0xdfe6f4, 0x7a5a50, 1.6], fill: [0xffe0c0, 0.5],
    ridges: [0xb8b4bc, 0x94909c, 0x6e6a70], cloud: [0xffffff, 0xf0d8bc],
    grass: [420, 0x9a9a48, 0xb8a452, 0x76803a, 0xc8b468], dust: [0xa8a098, 0xc0b8ae, 0x8a827c],
  },
  bosc: {
    dirt: true, prof: 'riu', climb: 0.022, far: 'alta', rays: 0.55,
    sky: { top: 0x4c88b4, mid: 0xa8c8d4, low: 0xe6ecdc, sun: 0xfffbe0 }, sunSky: [0.4, 0.36, -1], sunLight: [0.7, 0.95, 0.2],
    fog: [45, 430], sun: [0xfff0c8, 2.8], hemi: [0xd8ecf0, 0x4a5a3a, 1.75], fill: [0xf0ffe8, 0.4],
    ridges: [0x9ab4bc, 0x6e929a, 0x48706c], cloud: [0xffffff, 0xdce8e8],
    grass: [900, 0x4f8a34, 0x6aa840, 0x3f7430, 0x9ab050], dust: [0x8a7252, 0xa48a66, 0x6a563c],
  },
  port: { ...PORT, dirt: false, prof: 'alta', climb: 0.055, far: 'pedraforca', rail: 'metall', snow: 0.62, grass: [900, 0x5f9a3a, 0x7fb24a, 0x4b8432, 0xa8bc5a], dust: [0x9a9a9c, 0xb4b4b6, 0x868688] },
  nit: {
    dirt: true, prof: 'alta', climb: -0.05, far: 'alta', night: true, rays: 0.12,
    sky: { top: 0x060b1e, mid: 0x10204a, low: 0x2a4470, sun: 0xdce8ff }, sunSky: [-0.45, 0.42, -1], sunLight: [-0.7, 1, 0.1],
    fog: [50, 520], sun: [0x9ab8ff, 2.1], hemi: [0x7090d0, 0x2c3850, 1.6], fill: [0x90b0ff, 0.35],
    ridges: [0x24365c, 0x1a2848, 0x101a32], cloud: [0x3a4c78, 0x1c2848],
    grass: [500, 0x5f8a4a, 0x7a9a54, 0x4b7432, 0x98a860], dust: [0x7a746c, 0x948c80, 0x5e5850],
  },
  pic: {
    ...PORT, dirt: true, prof: 'alta', climb: 0.21, far: 'alta', snow: 0.72, bare: true,
    sky: { top: 0x1c5cb0, mid: 0x6aa6dc, low: 0xdde8ee, sun: 0xffffff }, fog: [70, 620],
    ridges: [0xb4c8dc, 0x90a8c0, 0x7088a0], grass: [420, 0x98a04c, 0xb0ac60, 0x7c8840, 0xc0b878], dust: [0x9a9284, 0xb0a898, 0x7c756a],
  },
};

THEMES.bruc = {
  dirt: false, prof: 'alta', climb: 0.05, far: 'montserrat', low: true, rays: 0.4,
  sky: { top: 0x3a7cc0, mid: 0x9cc8e0, low: 0xfbe2bc, sun: 0xfff2cc }, sunSky: [-0.85, 0.5, -1], sunLight: [-0.7, 1, 0.35],
  fog: [130, 950], sun: [0xffe6b8, 3.2], hemi: [0xdce8f6, 0x74604a, 1.6], fill: [0xffe4c8, 0.45],
  ridges: [0xaebcc0, 0x86987e, 0x5f7650], cloud: [0xffffff, 0xf0dcc4],
  grass: [620, 0x7a8a3c, 0xa09a4c, 0x5f7432, 0xc0b060], dust: [0xb0764c, 0xc8906a, 0x8e5c3a],
};
THEMES.lilla = {
  dirt: false, prof: 'real', climb: 0, far: 'real', rail: 'metall', low: true, rays: 0.35,
  sky: { top: 0x2f78c8, mid: 0x86bce6, low: 0xf4e2c4, sun: 0xfff4d0 }, sunSky: [-1, 0.5, 0.35], sunLight: [-0.9, 1, 0.35],
  fog: [260, 3400], sun: [0xffe8bc, 3.2], hemi: [0xd8e6f8, 0x74664a, 1.6], fill: [0xffe8cc, 0.45],
  ridges: [0xb4c4d0, 0x98aeb8, 0x8aa09c], cloud: [0xffffff, 0xf0e0cc],
  grass: [560, 0x8a8a44, 0xa89c50, 0x66763a, 0xc4b468], dust: [0x9a9a9c, 0xb4b4b6, 0x868688],
};
// pista d'alta muntanya tallada al vessant: paret a una banda i timba a l'altra
THEMES.llessui = {
  ...PORT, dirt: true, prof: 'tallat', climb: 0, far: 'real', low: true, rays: 0.35, sunSky: [-0.6, 0.55, -0.7], sunLight: [0.45, 1.1, 0.65],
  sky: { top: 0x1f62bc, mid: 0x6cace4, low: 0xd4e6f0, sun: 0xfffbe8 }, fog: [240, 3300], hemi: [0xcfe4ff, 0x7a7258, 1.55],
  ridges: [0xb4c8da, 0x9cb2c6, 0x8aa2b4], grass: [820, 0x6f8f3a, 0x8fa24a, 0x5a7a34, 0xb8a862], dust: [0xa89478, 0xc0ac90, 0x8a785e],
};
// desert d'argila: pla, amb tossals i terra esquerdada
THEMES.monegros = {
  dirt: true, prof: 'desert', climb: 0, far: 'mesa', low: true, rays: 0.3,
  sky: { top: 0x3f74ac, mid: 0xc8b8a4, low: 0xfcd8a8, sun: 0xffeec4 }, sunSky: [-0.7, 0.3, -1], sunLight: [-0.9, 0.7, 0.1],
  fog: [150, 1050], sun: [0xffdca0, 3.3], hemi: [0xffe8cc, 0xa87c50, 1.7], fill: [0xffd0a0, 0.6],
  ridges: [0xd8b08c, 0xc4946c, 0xa87850], cloud: [0xffecd0, 0xf0bc90],
  grass: [170, 0xb89c58, 0xa08848, 0xc8b070, 0x8a7c44], dust: [0xc8a478, 0xdcbc90, 0xb08c60],
};
// antiga via de tren vora el riu: congost de calcària, pins i aigua verda
THEMES.viaverda = {
  dirt: true, prof: 'verda', climb: -0.012, far: 'benet', low: true, rays: 0.45,
  sky: { top: 0x2f7cc4, mid: 0x8cc4e4, low: 0xf4ecd0, sun: 0xfffae0 }, sunSky: [-0.55, 0.5, -1], sunLight: [-0.6, 1.1, 0.25],
  fog: [110, 780], sun: [0xfff0cc, 3.2], hemi: [0xd8eaf4, 0x6c7050, 1.65], fill: [0xfff0dc, 0.45],
  ridges: [0xaec0c4, 0x86a08c, 0x5f7c58], cloud: [0xffffff, 0xe8e6dc],
  grass: [760, 0x6f9038, 0x93a648, 0x557a30, 0xc0b464], dust: [0xc4ac84, 0xd8c49c, 0xa08a68],
};
const bytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
const relief = {}; // cada relleu es descodifica un sol cop
function decode(id) {
  if (relief[id]) return relief[id];
  const d = id === 'llessui' ? LLESSUI : LILLA, [S, nx, ny, x0, y0] = d.g, dn = new Int16Array(bytes(d.n).buffer), n = dn.length / 3 + 1, nod = new Float32Array(n * 3), first = new Int16Array(bytes(d.f0).buffer), dh = new Int8Array(bytes(d.h).buffer), H = new Float32Array(nx * ny);
  let c = d.n0.slice(); for (let i = 0; i < n; i++) { if (i) c = c.map((v, k) => v + dn[(i - 1) * 3 + k]); for (let k = 0; k < 3; k++) nod[i * 3 + k] = c[k] / 100; }
  for (let j = 0; j < ny; j++) { let q = first[j]; for (let i = 0; i < nx; i++) { q += dh[j * nx + i]; H[j * nx + i] = q / 4; } }
  return (relief[id] = { S, nx, ny, x0, y0, H, nod, n, wood: bytes(d.w), far: { S: d.l[0], nx: d.l[1], ny: d.l[2], x0: d.l[3], y0: d.l[4], h: new Int16Array(bytes(d.lh).buffer), c: new Uint16Array(bytes(d.lc).buffer) }, houses: d.c, km: d.km, coll: d.coll, est: d.est && 1789 }); // l'estació, a mig port, en una recta
}
const TARMAC = [0x9a9a9c, 0xb4b4b6, 0x868688], TRAIL = 2.7;

export class Track {
  constructor(stage) {
    this.stage = stage; this.id = stage.id;
    this.theme = THEMES[stage.theme]; this.themeName = stage.theme; this.prof = this.theme.prof;
    this.length = stage.length; this.fords = (stage.fords || []).map((k) => Math.round(k * stage.length));
    this.zones = stage.zones || null; this.tunnels = stage.tunnels || null; this.ponts = stage.ponts || null;
    const n = Math.ceil((this.length + 520 - S0) / STEP) + 1;
    this.n = n;
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.z = new Float32Array(n); this.h = new Float32Array(n);

    if (stage.real) return this.trace(decode(stage.id));
    const r = rng(stage.seed), climb = this.theme.climb;
    let rise = 0, from = 0, to = 0, a = S0, b = 90, side = 1;
    const flats = stage.straights || []; this.open = this.prof === 'camp' || this.prof === 'desert';
    for (let i = 0; i < n; i++) {
      const s = S0 + i * STEP;
      if (s > b) {
        from = to; a = b; const z = this.zone(s);
        const last = s > this.length - 260;
        const next = last || r() < 0.12 ? from * (last ? 0 : 1) : side * (z.swing || stage.swing) * (0.5 + 0.5 * r());
        side = -side; to = next;
        // corbes obertes barrejades amb les fortes, segons la fase
        const hard = !last && s > 200 && r() < stage.hard;
        b = a + Math.max(hard ? 46 : 70 + r() * 80, Math.abs(to - from) * 1.5 * (hard ? z.R || stage.R : 95));
        if (last) b = Math.max(b, this.length - 90);
        if (s > this.length - 80) b = 1e9;
        // rectes obligades: rampes, tren i festival
        const on = flats.find((f) => a >= f[0] - 1 && a < f[1]), soon = flats.find((f) => a < f[0] - 1 && b > f[0]);
        if (on) { to = from; b = on[1]; } else if (soon) { const k = (soon[0] - a) / (b - a); to = k < 0.35 ? from : from + (to - from) * k; b = soon[0]; }
      }
      this.h[i] = lerp(from, to, smooth((s - a) / (b - a)));
      if (i) {
        this.x[i] = this.x[i - 1] + Math.sin(this.h[i]) * STEP;
        this.z[i] = this.z[i - 1] - Math.cos(this.h[i]) * STEP;
      }
      const wave = smooth((s - 40) / 200) * (1 - smooth((s - this.length + 260) / 200));
      rise += climb * STEP * smooth((s + 5) / 90) * (1 - smooth((s - this.length + 90) / 90));
      const dip = this.fords.reduce((q, f) => q + 1.3 * Math.exp(-(((s - f) / 15) ** 2)), 0);
      this.y[i] = rise - dip + wave * (this.prof === 'desert' ? (Math.sin(s / 105) * 3.2 + Math.sin(s / 46 + 1) * 0.9) * this.rough(s) : this.prof === 'camp'
        ? Math.sin(s / 88) * 4.2 + Math.sin(s / 37 + 1) * 1.1 : this.prof === 'verda' ? Math.sin(s / 140) * 1.4
        : Math.sin(s / 95) * 3 + Math.sin(s / 41 + 2) * 0.8);
    }
  }
  // Carretera real: nodes cada 8 m, amb corba suau entremig
  trace(d) {
    this.real = d; const { nod, n: m } = d, P = (i, k) => nod[clamp(i, 0, m - 1) * 3 + k];
    const cr = (i, t, k) => { const a = P(i - 1, k), b = P(i, k), c = P(i + 1, k), e = P(i + 2, k); return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - e + t * (3 * (b - c) + e - a))); };
    for (let i = 0; i < this.n; i++) { const f = i * STEP / 8, j = Math.floor(f); this.x[i] = cr(j, f - j, 0); this.z[i] = cr(j, f - j, 1); this.y[i] = cr(j, f - j, 2); }
    let last = 0;
    for (let i = 0; i < this.n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(this.n - 1, i + 1); let h = Math.atan2(this.x[b] - this.x[a], this.z[a] - this.z[b]);
      while (h - last > Math.PI) h -= Math.PI * 2; while (h - last < -Math.PI) h += Math.PI * 2; this.h[i] = last = h;
    }
    // fins on arriba el terreny de cada tram abans de trobar-se amb el d'un altre revolt
    const K = 8, N = Math.floor(this.n / K), v = new THREE.Vector3(); this.lim = [new Float32Array(N + 2).fill(260), new Float32Array(N + 2).fill(260)]; this.limK = K * STEP;
    for (let i = 0; i < N; i++) for (const e of [0, 1]) for (let a = 16; a < 260; a += 12) {
      const s = S0 + i * K * STEP; this.pos(s, e ? a : -a, v); let hit = false;
      for (let j = 0; j < N && !hit; j++) if (Math.abs(j - i) > 6) { const dx = this.x[j * K] - v.x, dz = this.z[j * K] - v.z; hit = dx * dx + dz * dz < (a - 5) * (a - 5); }
      if (hit) { this.lim[e][i] = a; break; }
    }
    if (this.prof === 'tallat') {
      // desnivell del vessant a cada banda: diu on hi ha paret i on hi ha timba
      const raw = [-1, 1].map((sd) => Array.from({ length: N + 2 }, (_, i) => { const s = S0 + i * K * STEP; return this.relief(this.pos(s, sd * 16, v).x, v.z) - this.elevation(s); }));
      this.side = raw.map((a) => a.map((_, i) => { let q = 0; for (let k = -2; k <= 2; k++) q += a[clamp(i + k, 0, a.length - 1)] / 5; const s = S0 + i * K * STEP; return (q < 0 ? q * (1 - this.yard(s)) : q) * (1 - this.town(s)); })); return;
    }
    // barrera on el terreny cau
    this.walls = [-1, 1].map((sd) => Array.from({ length: Math.ceil(this.length / 60) + 9 }, (_, c) => { let q = 0; for (let k = 5; k < 60; k += 10) q += this.ground(c * 60 + k, sd * 17) / 6; return c > 0 && c * 60 < this.length - 200 && q < -1.6 && this.reachAt(c * 60 + 30, sd) > 24; }));
  }
  reachAt(s, sd) { const f = clamp((s - S0) / this.limK, 0, this.lim[0].length - 2), i = Math.floor(f), l = this.lim[sd > 0 ? 1 : 0]; return lerp(l[i], l[i + 1], f - i); }
  // Alçada i bosc reals en un punt del mapa
  relief(x, z) {
    const d = this.real, a = clamp((x - d.x0) / d.S, 0, d.nx - 1.001), b = clamp((-z - d.y0) / d.S, 0, d.ny - 1.001), i = Math.floor(a), j = Math.floor(b), k = j * d.nx + i, u = a - i, v = b - j;
    return lerp(lerp(d.H[k], d.H[k + 1], u), lerp(d.H[k + d.nx], d.H[k + d.nx + 1], u), v);
  }
  wood(s, u) {
    const d = this.real, p = this.pos(s, u, V), i = Math.round((p.x - d.x0) / d.S), j = Math.round((-p.z - d.y0) / d.S), k = j * d.nx + i;
    return i >= 0 && j >= 0 && i < d.nx && j < d.ny && !!(d.wood[k >> 3] >> (7 - (k & 7)) & 1);
  }
  // Barrera o mur a un costat (sd: -1 esquerra, 1 dreta)
  wall(s, sd) {
    if (this.stage.fest) return s > this.stage.fest[0] - 60 && s < this.stage.fest[1] ? 'tanca' : null;
    if (this.ponts) {
      if (this.pontAt(s, 30)) return 'barana'; if (this.tunnelAt(s) || this.tunnelAt(s + 30)) return 'roca';
      return sd * this.river(s).sd < 0 ? (this.wild(s) > 0.6 && !this.halt(s) ? 'roca' : null) : this.fence(s) ? 'barana' : null;
    }
    if (this.side) return this.tunnelAt(s) || (this.tilt(s, sd) > 2.2 && s > 60 && s < this.length - 50) ? 'roca' : null;
    return this.walls ? (this.walls[sd > 0 ? 1 : 0][Math.floor(s / 60)] ? 'metall' : null) : sd > 0 ? this.rail(s) : null;
  }
  tilt(s, sd) { const f = clamp((s - S0) / this.limK, 0, this.side[0].length - 2), i = Math.floor(f), a = this.side[sd > 0 ? 1 : 0]; return lerp(a[i], a[i + 1], f - i); }
  tunnelAt(s) { return this.tunnels?.find((t) => s >= t[0] && s <= t[1]); }
  // ── Via verda ──
  pontAt(s, before = 0) { return this.ponts?.find((t) => s >= t[0] - before && s <= t[1]); }
  // El riu canvia de banda a cada pont. u: on és · w: mitja amplada · D: fondària · sd: banda · P: som al pont
  river(s) {
    let q = 1, P = 0; for (const [a, b] of this.ponts) { q *= 1 - 2 * smooth((s - a - 8) / (b - a - 16)); P = Math.max(P, smooth((s - a + 4) / 24) * smooth((b + 4 - s) / 24)); }
    const e = smooth((s - this.length + 330) / 200); // al final, l'Ebre
    return { u: q * lerp(23, 62, e), w: lerp(6, 30, e), D: lerp(lerp(3, 13, smooth((s - 80) / 130)) + 13 * P, 5, e), sd: q < 0 ? -1 : 1, P };
  }
  // 1 al congost, 0 a les planes d'Horta i de Xerta
  wild(s) { return smooth((s - 110) / 120) * (1 - smooth((s - this.length + 330) / 130)); }
  halt(s) { let k = 0; for (const [e] of this.stage.estacions) k = Math.max(k, 1 - smooth((Math.abs(s - e) - 20) / 18)); return k; }
  fence(s) { return this.wild(s) > 0.4 && !this.tunnelAt(s) && noise(Math.floor(s / 60) * 1.7 + 4, 8.5) > 0.36; }
  // fins on es pot anar abans de tocar la paret o la barana; s'estreny a poc a poc en arribar a un pont o a un túnel
  edge(s, kind) {
    const t = this.pontAt(s, 30) || this.tunnelAt(s) || this.tunnelAt(s + 30);
    return t ? lerp(kind === 'roca' ? 6 : 9, this.pontAt(s, 30) ? 3.25 : 3.45, smooth((s - t[0] + 30) / 27)) : kind === 'roca' ? 4.8 : 3.95;
  }
  gorge(s, u) {
    const a = Math.abs(u), R = this.river(s), dr = Math.abs(u - R.u), over = u * R.sd > 0, E = this.wild(s), tn = this.tunnelAt(s);
    let h = -R.D * (1 - smooth((dr - R.w) / (10 + 30 * R.P))), k = over && a < Math.abs(R.u) ? -1 : over ? dr - R.w - 4 : a - 5.4 - this.halt(s) * 24;
    if (over && this.stage.santuari) k -= 26 * (1 - smooth((Math.abs(s - this.stage.santuari) - 24) / 24));
    if (k > 0) {
      const n = noise(s * 0.014, u > 0 ? 5 : 9), f = (smooth(k / 2.6) * (1.6 + noise(s * 0.06, u > 0 ? 7 : 3) * 4.5) + Math.min(k, 90) * (0.34 + n * 0.62) + noise(s * 0.05, u * 0.06) * 4 * smooth(k / 12)) / 6.5, g = Math.floor(f);
      h += (g + smooth((f - g - 0.5) / 0.5)) * 6.5 * lerp(0.07, 1, E) * (1 - R.P * (1 - smooth((dr - 34) / 50)));
    }
    let t = smooth((a - 5.3) / 1.4); if (R.P > 0.02) t = Math.max(t, smooth(R.P * 4));
    if (tn) { h = Math.max(h, 11 + noise(s * 0.2, u * 0.2) * 1.8 - Math.max(0, a - 4) * 0.45 - Math.max(0, a - 12) * 1.2); t = smooth((a - 5.2) / 1.2); }
    return t * h;
  }
  // Timba sense barrera: qui hi cau, cau de debò
  drop(s, sd) { if (this.ponts) return this.wild(s) > 0.4 && !this.pontAt(s, 30) && !this.tunnelAt(s) && sd * this.river(s).sd > 0; return this.side ? !this.tunnelAt(s) && this.tilt(s, sd) < -2.5 : this.prof === 'alta' && !this.rail(s) && sd > 0; }
  // Esplanada plana davant de l'estació d'esquí
  yard(s) { return 1 - smooth((Math.abs(s - this.real.est - 6) - 26) / 24); }
  // Terrassa del poble de Llessui, plana a banda i banda
  town(s) { return 1 - smooth((s - 185) / 40); }
  // Vessant tallat: marge de roca a la banda de dalt i caiguda a la de baix
  cut(s, u) {
    const a = Math.abs(u), sd = Math.sign(u), d = this.tilt(s, sd), rel = this.relief(this.pos(s, u, V).x, V.z) - this.elevation(s), tn = this.tunnelAt(s);
    const flat = smooth((s - this.length + 40) / 50) * (1 - smooth((a - 20) / 22)), soft = smooth(Math.abs(d) / 2);
    let h, t;
    if (d >= 0) { const w = (0.7 + d * 0.38) * (0.75 + noise(s * 0.11, sd * 9) * 0.5); h = Math.max(rel, (Math.min(5.2, w) + Math.max(0, a - 6.8) * 0.3) * soft * (1 - smooth((a - 11) / 16))); t = smooth((a - 6.1) / 1.35); }
    else { h = Math.min(rel * 1.3, (-1 + d * 0.25) * soft) - 6 * soft * smooth((a - 8) / 7) * (1 - smooth((a - 45) / 70)); t = smooth((a - 7.8) / 2.6); } // marge per poder corregir abans de la timba
    h *= 1 - Math.max(flat, d > 0.2 ? 0 : this.yard(s) * (1 - smooth((a - 30) / 26)), this.town(s) * (1 - smooth((a - 20) / 22)));
    if (tn && (tn[2] !== 'galeria' || d >= 0)) { h = Math.max(h, 11 + noise(s * 0.2, u * 0.2) * 1.8 - Math.max(0, a - 4) * 0.45 - Math.max(0, a - 12) * 1.2); t = smooth((a - 5.3) / 1.3); }
    return t * h;
  }
  // 0 fora, 1 a dins d'una carpa del festival
  tent(s) { let k = 0; for (const [a, b] of this.stage.carpes || []) k = Math.max(k, smooth((s - a + 5) / 12) * smooth((b + 3 - s) / 12)); return k; }
  _at(arr, s) {
    const f = clamp((s - S0) / STEP, 0, this.n - 1.001), i = Math.floor(f);
    return arr[i] + (arr[i + 1] - arr[i]) * (f - i);
  }
  // Terreny a cada punt: la majoria de fases en tenen un de sol
  zone(s) { return this.zones ? this.zones.find((z) => s < z.to) : NONE; }
  dirt(s) { return this.zones ? this.zone(s).kind !== 'asfalt' : this.theme.dirt; }
  rail(s) { return this.zones ? (this.dirt(s) ? null : 'metall') : this.theme.rail; }
  dust(s) { return this.zones && !this.dirt(s) ? TARMAC : this.theme.dust; }
  // mitja amplada: el senderó és estret, i s'eixampla per arribar a meta
  road(s) {
    if (this.stage.wide) return lerp(ROAD, this.stage.wide, smooth((s - 60) / 70) * (1 - smooth((s - this.length + 110) / 70)));
    if (!this.zones) return ROAD;
    const k = this.zones.findIndex((z) => z.kind === 'sendero'), from = k > 0 ? this.zones[k - 1].to : 0;
    return k < 0 ? ROAD : lerp(ROAD, TRAIL, smooth((s - from) / 50) * (1 - smooth((s - this.length + 70) / 60)));
  }
  heading(s) { return this._at(this.h, s); }
  elevation(s) { return this._at(this.y, s); }
  curvature(s) { return (this.heading(s + 3) - this.heading(s - 3)) / 6; }
  slope(s) { return (this.elevation(s + 2) - this.elevation(s - 2)) / 4; }
  pos(s, lat, out = new THREE.Vector3()) {
    const h = this.heading(s);
    return out.set(this._at(this.x, s) + Math.cos(h) * lat, this.elevation(s), this._at(this.z, s) + Math.sin(h) * lat);
  }

  // Evita que el terreny es plegui sobre si mateix a l'interior de les corbes
  reach(s, u) {
    if (this.lim) u = Math.sign(u) * Math.min(Math.abs(u), this.reachAt(s, Math.sign(u)));
    const k = this.curvature(s);
    return k * u > 0 ? Math.sign(u) * Math.min(Math.abs(u), 0.82 / Math.abs(k)) : u;
  }

  // Alçada del terreny respecte a la carretera
  ground(s, u) {
    const a = Math.abs(u), end = 1 - smooth((s - this.length + 60) / 90), p = this.prof;
    if (p === 'verda') return this.gorge(s, u);
    if (p === 'tallat') return a < 5.3 ? 0 : this.cut(s, u);
    if (p === 'real') { const t = smooth((a - 6) / 9); return t && t * (this.relief(this.pos(s, u, V).x, V.z) - this.elevation(s)); }
    if (p === 'desert') {
      const t = smooth((a - 8) / 45) * end * this.rough(s), q = noise(s * 0.012 + 5, u * 0.013 + 60);
      return t * ((noise(s * 0.02, u * 0.02 + 40) - 0.4) * 7 + noise(s * 0.06, u * 0.06) * 1.6 + smooth((q - 0.6) / 0.07) * 9 * smooth((a - 30) / 25));
    }
    if (p === 'camp') {
      const t = smooth((a - 8) / 60) * end, field = this.vineyard(s, u) ? 0.3 : 1;
      return t * ((noise(s * 0.009, u * 0.011 + 40) - 0.32) * 34 * field + noise(s * 0.04, u * 0.04) * 3) + smooth((a - 100) / 140) * 26 * end;
    }
    const n = noise(s * 0.018 + 7, u * 0.03) * 14 + noise(s * 0.07, u * 0.09) * 4, flat = lerp(0.22, 1, end);
    if (p === 'terrassa') {
      // bancals: el pendent puja o baixa a graons
      const h = smooth((a - 7.5) / 10) * (a - 7) * (0.34 + noise(s * 0.006, 3) * 0.2) * flat * smooth((190 - a) / 80 + 0.6) + (n - 6) * smooth((a - 60) / 60) * end;
      const f = h / 2.3, g = Math.floor(f), st = (g + smooth((f - g - 0.68) / 0.32)) * 2.3;
      return u < 0 ? st : -st * 0.8;
    }
    if (p === 'riu' && u > 0) {
      const bank = -3.4 * smooth((a - 8) / 7) * lerp(0.3, 1, end);
      return bank + smooth((a - 27) / 14) * ((a - 27) * 0.5 + n * 0.8 + 2) * flat;
    }
    const steep = p === 'riu' ? 0.46 : 0.62;
    if (u < 0) return smooth((a - 8) / 26) * ((a - 7) * steep + n - 4) * flat;
    return -smooth((a - 6.4) / 15) * ((a - 6) * steep - n * 0.5 + 5) * lerp(0.1, 1, end);
  }
  // el terreny s'aplana a tocar de la via del tren i del recinte del festival
  rough(s) { let k = 1; for (const [a, b] of this.stage.plans || []) k = Math.min(k, smooth((Math.max(a - s, s - b)) / 60)); return k; }
  vineyard(s, u) {
    const a = Math.abs(u);
    if (this.prof === 'terrassa') return a < 95 && noise(Math.floor(s / 60) * 0.73 + 3, u > 0 ? 9.5 : 2.5) > 0.3;
    return this.prof === 'camp' && a < 70 && noise(Math.floor(s / 60) * 0.73 + 3, u > 0 ? 9.5 : 2.5) > 0.52;
  }
}
