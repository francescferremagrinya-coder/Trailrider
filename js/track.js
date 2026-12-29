import * as THREE from '../vendor/three.min.js';

export const ROAD = 4.6;       // mitja amplada de la calçada (m)
const STEP = 2, S0 = -120;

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

export const THEMES = {
  terra: {
    name: 'Camí de terra', dest: 'VILA DE MONTBLANC', length: 5300, seed: 987654321, swing: 0.62,
    sky: { top: 0x4a5c80, mid: 0xd98a5c, low: 0xffc27a, sun: 0xffe9b0 }, sunSky: [-0.42, 0.13, -1], sunLight: [-0.9, 0.72, -0.12],
    fog: [90, 780], sun: [0xffc88a, 3.2], hemi: [0xffd8c0, 0x9a6a48, 1.75], fill: [0xffc0a0, 0.75],
    ridges: [0xc98d6c, 0xa36f58, 0x7a5448], cloud: [0xffd9b4, 0xe39a7e],
  },
  muntanya: {
    name: 'Port de muntanya', dest: 'PORT DE LA BONAIGUA', length: 6000, seed: 20720815, swing: 0.95,
    sky: { top: 0x2f74c4, mid: 0x78b2e4, low: 0xcfe4f2, sun: 0xfffbe8 }, sunSky: [0.5, 0.5, -1], sunLight: [0.75, 1.1, 0.35],
    fog: [130, 900], sun: [0xfff4dc, 3.0], hemi: [0xcfe4ff, 0x6a7458, 1.6], fill: [0xffffff, 0.35],
    ridges: [0xa3bdd6, 0x7f9dbb, 0x5f7f98], cloud: [0xffffff, 0xd4e2f0],
  },
};

export class Track {
  constructor(themeName) {
    this.themeName = themeName;
    this.theme = THEMES[themeName];
    this.length = this.theme.length;
    const n = Math.ceil((this.length + 520 - S0) / STEP) + 1;
    this.n = n;
    this.x = new Float32Array(n); this.y = new Float32Array(n); this.z = new Float32Array(n); this.h = new Float32Array(n);

    const r = rng(this.theme.seed), mtn = themeName === 'muntanya';
    let from = 0, to = 0, a = S0, b = 90, side = 1;
    for (let i = 0; i < n; i++) {
      const s = S0 + i * STEP;
      if (s > b) {
        from = to; a = b;
        const last = s > this.length - 260;
        const next = last || r() < 0.2 ? from * (last ? 0 : 1) : side * this.theme.swing * (0.45 + 0.55 * r());
        side = -side; to = next;
        // corbes obertes (radi ~95 m) barrejades amb corbes fortes (~62 m)
        const hard = !last && s > 250 && r() < 0.5;
        b = a + Math.max(hard ? 50 : 70 + r() * 90, Math.abs(to - from) * 1.5 * (hard ? 62 : 95));
        if (last) b = Math.max(b, this.length - 90);
        if (s > this.length - 80) b = 1e9;
      }
      this.h[i] = lerp(from, to, smooth((s - a) / (b - a)));
      if (i) {
        this.x[i] = this.x[i - 1] + Math.sin(this.h[i]) * STEP;
        this.z[i] = this.z[i - 1] - Math.cos(this.h[i]) * STEP;
      }
      const wave = smooth((s - 40) / 200) * (1 - smooth((s - this.length + 260) / 200));
      this.y[i] = mtn
        ? Math.max(0, Math.min(s, this.length)) * 0.055 + wave * (Math.sin(s / 95) * 3 + Math.sin(s / 41 + 2) * 0.8)
        : wave * (Math.sin(s / 88) * 4.2 + Math.sin(s / 37 + 1) * 1.1);
    }
  }
  _at(arr, s) {
    const f = clamp((s - S0) / STEP, 0, this.n - 1.001), i = Math.floor(f);
    return arr[i] + (arr[i + 1] - arr[i]) * (f - i);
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
    const a = Math.abs(u), end = 1 - smooth((s - this.length + 60) / 90);
    if (this.themeName === 'muntanya') {
      const n = noise(s * 0.018 + 7, u * 0.03) * 14 + noise(s * 0.07, u * 0.09) * 4;
      const t = smooth((a - 8) / 26);
      if (u < 0) return t * ((a - 7) * 0.62 + n - 4) * lerp(0.22, 1, end);
      return -smooth((a - 6.4) / 15) * ((a - 6) * 0.62 - n * 0.5 + 5) * lerp(0.1, 1, end);
    }
    const t = smooth((a - 8) / 60) * end;
    const field = this.vineyard(s, u) ? 0.3 : 1;
    return t * ((noise(s * 0.009, u * 0.011 + 40) - 0.32) * 34 * field + noise(s * 0.04, u * 0.04) * 3) + smooth((a - 100) / 140) * 26 * end;
  }
  vineyard(s, u) { return this.themeName === 'terra' && Math.abs(u) < 70 && noise(Math.floor(s / 60) * 0.73 + 3, u > 0 ? 9.5 : 2.5) > 0.52; }
}
