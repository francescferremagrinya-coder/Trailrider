import * as THREE from '../vendor/three.min.js';

export const ROAD = 4.6;       // mitja amplada de la calçada (m)
const STEP = 2, S0 = -120, NONE = {};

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
const TARMAC = [0x9a9a9c, 0xb4b4b6, 0x868688], TRAIL = 2.7;

export class Track {
  constructor(stage) {
    this.stage = stage; this.id = stage.id;
    this.theme = THEMES[stage.theme]; this.themeName = stage.theme; this.prof = this.theme.prof;
    this.length = stage.length; this.fords = (stage.fords || []).map((k) => Math.round(k * stage.length));
    this.zones = stage.zones || null;
    const n = Math.ceil((this.length + 520 - S0) / STEP) + 1;
    this.n = n;
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.z = new Float32Array(n); this.h = new Float32Array(n);

    const r = rng(stage.seed), climb = this.theme.climb;
    let rise = 0, from = 0, to = 0, a = S0, b = 90, side = 1;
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
      }
      this.h[i] = lerp(from, to, smooth((s - a) / (b - a)));
      if (i) {
        this.x[i] = this.x[i - 1] + Math.sin(this.h[i]) * STEP;
        this.z[i] = this.z[i - 1] - Math.cos(this.h[i]) * STEP;
      }
      const wave = smooth((s - 40) / 200) * (1 - smooth((s - this.length + 260) / 200));
      rise += climb * STEP * smooth((s + 5) / 90) * (1 - smooth((s - this.length + 90) / 90));
      const dip = this.fords.reduce((q, f) => q + 1.3 * Math.exp(-(((s - f) / 15) ** 2)), 0);
      this.y[i] = rise - dip + wave * (this.prof === 'camp'
        ? Math.sin(s / 88) * 4.2 + Math.sin(s / 37 + 1) * 1.1
        : Math.sin(s / 95) * 3 + Math.sin(s / 41 + 2) * 0.8);
    }
  }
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
    const k = this.curvature(s);
    return k * u > 0 ? Math.sign(u) * Math.min(Math.abs(u), 0.82 / Math.abs(k)) : u;
  }

  // Alçada del terreny respecte a la carretera
  ground(s, u) {
    const a = Math.abs(u), end = 1 - smooth((s - this.length + 60) / 90), p = this.prof;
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
  vineyard(s, u) {
    const a = Math.abs(u);
    if (this.prof === 'terrassa') return a < 95 && noise(Math.floor(s / 60) * 0.73 + 3, u > 0 ? 9.5 : 2.5) > 0.3;
    return this.prof === 'camp' && a < 70 && noise(Math.floor(s / 60) * 0.73 + 3, u > 0 ? 9.5 : 2.5) > 0.52;
  }
}
