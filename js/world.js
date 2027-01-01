import * as THREE from '../vendor/three.min.js';
import { ROAD, clamp, lerp, noise, rng, smooth } from './track.js?v=42';
import { DANCERS, canvasTexture, dancerMat, glowBasic, makeBike, mesh, sceneryGeometry, stickerTexture, voxMat } from './models.js?v=42';

const CH = 60, ROW = 3;
const LATS = [-250, -170, -115, -80, -56, -40, -28, -20, -14, -9.5, -6.8, -5.2, 5.2, 6.8, 9.5, 14, 20, 28, 40, 56, 80, 115, 170, 250];
const col = (hex) => new THREE.Color(hex);
const hexes = (...h) => h.map(col);
const PAL = {
  camp: hexes(0x8a7a34, 0xa89440, 0xc0a24c, 0x6f7a30, 0xb47a3c),
  priorat: hexes(0x6c5c5c, 0x877470, 0x54484e, 0x7c7c40, 0x9a8272),
  bosc: hexes(0x44702e, 0x5a8a3a, 0x365c2a, 0x7a8a4a, 0x6c706c, 0x8a8c86, 0xf2f7fc),
  port: hexes(0x4f8a34, 0x6aa342, 0x3f7430, 0x86a85a, 0x7c7f7c, 0x9a9c98, 0xf2f7fc),
  nit: hexes(0x4a6a42, 0x5c7c4c, 0x3c5838, 0x74805c, 0x6c7078, 0x888c94, 0xf2f7fc),
  pic: hexes(0x848c4a, 0x9a9c5a, 0x6c7640, 0xa8a070, 0x7c7f7c, 0x9a9c98, 0xf2f7fc),
};
PAL.bruc = hexes(0x6a7a36, 0x868c46, 0x4c6430, 0x9a9050, 0xa8846c, 0xc4a088, 0xf2f7fc);
PAL.llessui = hexes(0x647a3a, 0x7f8c48, 0x4a6234, 0xa89a5c, 0x6a6058, 0x8a7c6c, 0x54662e);
PAL.lilla = hexes(0x5d6e34, 0x74803e, 0x465a2a, 0xa8925a, 0xb07a50, 0x9c7c5c, 0xc8b484);
PAL.monegros = hexes(0xa87e54, 0xba9268, 0x966e48, 0xd0b088, 0xb4845a, 0xdcc49c, 0x8e6a46);
PAL.viaverda = hexes(0x5c7a34, 0x7a9244, 0x456428, 0xa09a54, 0x9c8e7c, 0xc4b6a0, 0xb08a68);
const DIRT = { viaverda: [186, 166, 134], monegros: [198, 170, 132], llessui: [158, 136, 108], bruc: [172, 112, 74], sendero: [156, 108, 76], camp: [178, 122, 70], bosc: [138, 112, 82], nit: [128, 116, 100], pic: [150, 138, 118] };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color(), _c2 = new THREE.Color();

function pixelNoise(size, lo, hi, seed) {
  const r = rng(seed);
  return canvasTexture(size, size, (g) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const v = Math.floor(lerp(lo, hi, Math.floor(r() * 5) / 4));
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1);
    }
  });
}
// Terra clivellada: polígons d'argila seca que encaixen en repetir-se
function cracks(W, H, n, seed) {
  const r = rng(seed), P = Array.from({ length: n }, () => [r() * W, r() * H, r()]);
  return (x, y) => { let a = 1e9, b = 1e9, id = 0; for (const [px, py, q] of P) { const dx = Math.abs(x - px), dy = Math.abs(y - py), d = Math.hypot(Math.min(dx, W - dx), Math.min(dy, H - dy)); if (d < a) { b = a; a = d; id = q; } else if (d < b) b = d; } return [b - a, id]; };
}
function roadTexture(name, dirt) {
  const cr = name === 'monegros' ? cracks(96, 128, 70, 21) : null;
  const mtn = !dirt, path = name === 'sendero', base = DIRT[name], pale = name === 'priorat' ? 22 : 0;
  const r = rng(77), W = 96, H = 128;
  const t = canvasTexture(W, H, (g) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const q = r();
      let c;
      if (mtn) {
        const v = 74 + pale + Math.floor(q * 4) * 5; c = [v, v, v + 6 - pale * 0.3];
      } else {
        // roderes de la terra: més clares i compactes
        const u = Math.abs(x / W - 0.5) * 2, rut = Math.exp(-(((u - (path ? 0.06 : 0.42)) / (path ? 0.3 : 0.13)) ** 2)), k = Math.floor(q * 4) / 3;
        c = [base[0] + rut * 26 - k * 18, base[1] + rut * 22 - k * 16, base[2] + rut * 16 - k * 13];
        if (u > 0.9) c = c.map((v) => v * 0.86);
        if (path && u > 0.72 && r() < (u - 0.72) * 3) c = q > 0.5 ? [112, 116, 58] : [92, 100, 48]; else if (path && r() > 0.985) c = [196, 170, 148];
        if (cr) { const [e, id] = cr(x, y), k = smooth((u - 0.62) / 0.3) * 0.8 + 0.2 * (1 - rut); c = c.map((v) => v + (id - 0.5) * 16 * k); if (e < 1) c = c.map((v) => v * (1 - 0.5 * k)); if (u > 0.93) c = c.map((v) => v * 0.8); }
        if (q > 0.992) c = base.map((v) => v + 46); else if (q < 0.008) c = base.map((v) => v - 54);
      }
      g.fillStyle = `rgb(${c.map(Math.round)})`; g.fillRect(x, y, 1, 1);
    }
    if (mtn) {
      g.fillStyle = '#e8e8e4';
      g.fillRect(3, 0, 2, H); g.fillRect(W - 5, 0, 2, H); if (!pale) g.fillRect(W / 2 - 1, 0, 2, H * 0.5);
    }
  });
  t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

const SKY_VS = 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const SKY_FS = `varying vec3 d; uniform vec3 top, mid, low, sun, sunDir;
void main(){ vec3 n = normalize(d); float y = max(n.y, 0.0);
  vec3 c = mix(low, mid, smoothstep(0.0, 0.16, y)); c = mix(c, top, smoothstep(0.1, 0.62, y));
  float a = max(dot(n, sunDir), 0.0);
  c += sun * (pow(a, 6.0) * 0.16 + pow(a, 60.0) * 0.28); c = mix(c, sun, smoothstep(0.99885, 0.9991, a));
  c = pow(clamp(c, 0.0, 1.0), vec3(2.2)) * (1.0 + smoothstep(0.99885, 0.9991, a) * 1.6);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
const voxMat2 = (w) => { const m = w.ironMat ||= new THREE.MeshLambertMaterial({ color: 0x74503a }); w.own.push(m); return m; };
const rnd01 = (a, b, c) => { const n = Math.sin(a * 12.9 + b * 78.2 + c * 37.7) * 43758.5; return n - Math.floor(n); };
const raw = (hex) => new THREE.Vector3((hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255);

export class World {
  constructor(scene, track, cars) {
    this.cars = cars;
    this.scene = scene; this.track = track; this.t = track.theme; this.name = track.themeName; this.mtn = track.prof === 'alta' || track.prof === 'riu';
    this.group = new THREE.Group(); this.far = new THREE.Group();
    scene.add(this.group, this.far);
    this.chunks = new Map(); this.own = []; this.crowd = [];

    const map = this.name === 'monegros' ? this.dryMap() : pixelNoise(32, 205, 255, 5); map.wrapS = map.wrapT = THREE.RepeatWrapping;
    this.groundMat = new THREE.MeshLambertMaterial({ vertexColors: true, map, flatShading: true, side: track.ponts ? THREE.DoubleSide : 0 });
    this.roadMat = new THREE.MeshLambertMaterial({ map: roadTexture(this.name, this.t.dirt) });
    // fases amb més d'un terreny: un ferm per a cada tram
    if (track.zones) { this.roads = { asfalt: this.roadMat, pista: new THREE.MeshLambertMaterial({ map: roadTexture(this.name, true) }), sendero: new THREE.MeshLambertMaterial({ map: roadTexture('sendero', true) }) }; for (const k of ['pista', 'sendero']) this.own.push(this.roads[k], this.roads[k].map); }
    this.railMat = new THREE.MeshLambertMaterial({ color: this.t.rail === 'pedra' ? 0x8c7c74 : 0xc4ccd2, map: this.t.rail === 'pedra' ? map : null, side: THREE.DoubleSide });
    this.signMat = new THREE.MeshLambertMaterial({
      map: canvasTexture(32, 32, (g) => {
        g.fillStyle = '#17202c'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#ffffff';
        for (let y = 0; y < 26; y++) g.fillRect(8 + (y < 13 ? y : 25 - y) * 0.9, 3 + y, 8, 1);
      }), side: THREE.DoubleSide,
    });
    this.own.push(this.groundMat, map, this.roadMat, this.roadMat.map, this.railMat, this.signMat, this.signMat.map);
    this.buildFar();
    this.buildStart();
    this.buildFinish();
  }

  dryMap() {
    const c = cracks(96, 96, 34, 8), r = rng(6);
    return canvasTexture(96, 96, (g) => { for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) { const [e, id] = c(x, y), v = Math.round(e < 1.3 ? 128 : 214 + id * 30 + r() * 11); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1); } });
  }

  buildFar() {
    const { sky, ridges, cloud, sunSky } = this.t, basic = (o) => { const m = new THREE.MeshBasicMaterial({ fog: false, ...o }); this.own.push(m); return m; };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: SKY_VS, fragmentShader: SKY_FS,
      uniforms: { top: { value: raw(sky.top) }, mid: { value: raw(sky.mid) }, low: { value: raw(sky.low) }, sun: { value: raw(sky.sun) }, sunDir: { value: new THREE.Vector3(...sunSky).normalize() } },
    }));
    dome.renderOrder = -10; dome.frustumCulled = false;
    this.far.add(dome); this.own.push(dome.geometry, dome.material);

    const high = this.mtn && !this.t.low, haze = col(sky.low), ridgeMat = basic({ vertexColors: true });
    ridges.forEach((hex, k) => {
      const R = 1900 - k * 330, N = 150, pos = [], cs = [], base = col(hex);
      const top = (i) => {
        const a = i % N, n = noise(a * 0.16 + k * 31, k * 9) * 0.65 + noise(a * 0.6 + k * 7, k) * 0.35;
        if (this.t.far === 'mesa') return (24 + smooth((n - 0.42) / 0.07) * 62 + smooth((n - 0.6) / 0.05) * 40) * (1 - k * 0.2);
        return (high ? 120 + n * (430 - k * 70) : 50 + n * (230 - k * 45)) * (1 - k * 0.12);
      };
      for (let i = 0; i < N; i++) {
        const p = (j, y) => { const a = j / N * Math.PI * 2; return [Math.sin(a) * R, y, Math.cos(a) * R]; };
        const h0 = top(i), h1 = top(i + 1), lit = 0.92 + (h1 - h0) * 0.0022;
        const push = (v, c) => { pos.push(...v); cs.push(c.r, c.g, c.b); };
        const cT = base.clone().multiplyScalar(clamp(lit, 0.75, 1.15)), snow = high && k < 2 && !this.t.night;
        const m0 = h0 * 0.68, m1 = h1 * 0.74, hi = snow ? _c.setHex(k ? 0xe2edf6 : 0xeaf3fa).clone().multiplyScalar(clamp(lit, 0.85, 1.04)) : cT;
        const isHi0 = snow && h0 > 250 ? hi : cT, isHi1 = snow && h1 > 250 ? hi : cT;
        push(p(i, m0), cT); push(p(i + 1, m1), cT); push(p(i + 1, h1), isHi1); push(p(i, m0), cT); push(p(i + 1, h1), isHi1); push(p(i, h0), isHi0);
        push(p(i, -420), haze); push(p(i + 1, -420), haze); push(p(i + 1, m1), cT); push(p(i, -420), haze); push(p(i + 1, m1), cT); push(p(i, m0), cT);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
      const m = new THREE.Mesh(g, ridgeMat.clone()); m.material.side = THREE.DoubleSide; this.own.push(g, m.material);
      m.renderOrder = -9 + k; m.material.depthWrite = false; m.frustumCulled = false;
      this.far.add(m);
    });
    if (this.track.real) this.valley(this.track.real);
    const skyline = { benet: 'benet', pedraforca: 'pedraforca', montsant: 'montsant', montserrat: 'montserrat' }[this.t.far];
    if (skyline) this.far.add(this[skyline](basic({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false })));
    if (this.t.night) this.stars(basic({ vertexColors: true, depthWrite: false }));

    // núvols de vòxels
    const r = rng(12), boxes = [];
    for (let i = 0; i < 16; i++) {
      const a = r() * Math.PI * 2, R = 1100 + r() * 250, y = 330 + r() * 330, n = 4 + Math.floor(r() * 5);
      for (let j = 0; j < n; j++) boxes.push([a + (j - n / 2) * 0.042, R + r() * 40, y + r() * 26, 46 + r() * 50, 16 + r() * 24, 40]);
    }
    const g = new THREE.BoxGeometry(1, 1, 1), cc = new Float32Array(72), hi = col(cloud[0]), lo = col(cloud[1]);
    for (let i = 0; i < 24; i++) { const c = g.attributes.position.getY(i) > 0 ? hi : lo; cc.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    this.clouds = new THREE.InstancedMesh(g, basic({ vertexColors: true, transparent: true, opacity: 0.9 }), boxes.length);
    boxes.forEach(([a, R, y, w, h, d], i) => this.clouds.setMatrixAt(i, _m.compose(_p.set(Math.sin(a) * R, y, Math.cos(a) * R), _q.setFromEuler(_e.set(0, a, 0)), _s.set(w, h, d))));
    this.clouds.frustumCulled = false; this.clouds.renderOrder = -5;
    this.far.add(this.clouds); this.own.push(g);
  }

  // Estels i lluna
  stars(mat) {
    const r = rng(9), n = 420, im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, n + 1), dir = new THREE.Vector3(), m = new THREE.Matrix4(), O = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    im.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12).fill(1), 3));
    for (let i = 0; i <= n; i++) {
      if (i === n) dir.set(...this.t.sunSky).normalize(); else { const a = r() * 6.28, y = 0.1 + r() * 0.85, q = Math.sqrt(1 - y * y); dir.set(Math.sin(a) * q, y, Math.cos(a) * q); }
      m.lookAt(O, dir, UP); _q.setFromRotationMatrix(m);
      im.setMatrixAt(i, _m.compose(_p.copy(dir).multiplyScalar(2200), _q, _s.setScalar(i === n ? 150 : 5 + r() * r() * 11)));
      im.setColorAt(i, _c.setHex(i === n ? 0xf4f6ff : [0xffffff, 0xbcd0ff, 0xffe8c0][Math.floor(r() * 3)]));
    }
    mat.side = THREE.DoubleSide; im.renderOrder = -9.5; im.frustumCulled = false; this.far.add(im); this.own.push(im.geometry, im);
  }

  // El Montsant: serra llarga i plana amb cingleres
  montsant(mat) {
    const pos = [], cs = [], tone = (h, k = 0.32) => _c.setHex(h).lerp(col(this.t.sky.low), k).clone(), N = 90, X = (i) => (i / N - 0.5) * 2500;
    const top = (i) => 215 + Math.floor(noise(i * 0.12, 4) * 5) * 13 - smooth((Math.abs(i / N - 0.5) - 0.36) / 0.14) * 170, foot = (i) => top(i) * (0.46 + noise(i * 0.35, 8) * 0.16);
    const quad = (x0, y0, x1, y1, X0, Y0, X1, Y1, c0, c1) => { for (const [x, y, c] of [[x0, y0, c0], [x1, y1, c0], [X1, Y1, c1], [x0, y0, c0], [X1, Y1, c1], [X0, Y0, c1]]) { pos.push(x, y, 0); cs.push(c.r, c.g, c.b); } };
    const wood = tone(0x4a5a34, 0.36), wood2 = tone(0x6a6a44, 0.4), rock = [0xd0a67c, 0xbe9068, 0xdab48c, 0xb28662].map((h) => tone(h)), cap = tone(0x5c6a3c, 0.34);
    for (let i = 0; i < N; i++) {
      const f0 = foot(i), f1 = foot(i + 1), t0 = top(i), t1 = top(i + 1), c = rock[(i * 7) % 4], m0 = lerp(f0, t0, 0.55), m1 = lerp(f1, t1, 0.55);
      quad(X(i), -200, X(i + 1), -200, X(i), f0, X(i + 1), f1, wood2, wood);
      quad(X(i), f0, X(i + 1), f1, X(i), m0, X(i + 1), m1, c.clone().multiplyScalar(0.86), c);
      quad(X(i), m0, X(i + 1), m1, X(i), t0, X(i + 1), t1, rock[(i * 7 + 2) % 4], rock[(i * 7 + 2) % 4]);
      quad(X(i), t0, X(i + 1), t1, X(i), t0 + 9, X(i + 1), t1 + 9, cap, cap);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); this.own.push(g);
    const m = new THREE.Mesh(g, mat); m.position.set(150, -10, -1260); m.rotation.y = -0.1; m.renderOrder = -7.5; m.frustumCulled = false;
    return m;
  }

  // Les muntanyes de veritat, amb els colors de la foto aèria, i la carretera sencera vista de lluny.
  // rd = (distància a la carretera, metre de la carretera): on ja hi ha el terreny de prop, s'enfonsa
  valley(d) {
    const f = d.far, tr = this.track, N = f.nx * f.ny, pos = new Float32Array(N * 3), cs = new Float32Array(N * 3), rd = new Float32Array(N * 2), dark = new Float32Array(N), ix = [], R = [];
    for (let s = -110; s < tr.length + 400; s += 20) { tr.pos(s, 0, _p); R.push([_p.x, _p.y, _p.z, s]); }
    for (let j = 0; j < f.ny; j++) for (let i = 0; i < f.nx; i++) {
      const k = j * f.nx + i, x = f.x0 + i * f.S, z = -(f.y0 + j * f.S), c = f.c[k]; let best = 1e12, q = R[0];
      for (const p of R) { const e = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (e < best) { best = e; q = p; } }
      const dist = Math.sqrt(best); pos.set([x, lerp(q[1] - 1.5, f.h[k] / 10 - 1.5, smooth((dist - 12) / 40)), z], k * 3); rd.set([dist, q[3]], k * 2);
      const w = 0.92 + noise(i * 0.9, j * 0.9) * 0.3; _c.setRGB(Math.min(1, (c >> 11) / 31 * 1.12 * w), Math.min(1, (c >> 5 & 63) / 63 * 1.2 * w), Math.min(1, (c & 31) / 31 * 0.92 * w), THREE.SRGBColorSpace); dark[k] = (c >> 11) + (c >> 6 & 31) + (c & 31) < 38 ? dist : 0; cs.set([_c.r, _c.g, _c.b], k * 3);
      if (i < f.nx - 1 && j < f.ny - 1) ix.push(k, k + 1, k + f.nx, k + 1, k + f.nx + 1, k + f.nx);
    }
    this.near = { value: new THREE.Vector2(0, 600) };
    const make = (p, c, r, index, side) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('rd', new THREE.BufferAttribute(r, 2)); g.setIndex(index); g.computeVertexNormals();
      const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: side || 0 });
      m.onBeforeCompile = (sh) => { sh.uniforms.near = this.near; sh.vertexShader = 'attribute vec2 rd; uniform vec2 near;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y -= 16.0 * (1.0 - smoothstep(150.0, 235.0, rd.x)) * step(near.x, rd.y) * step(rd.y, near.y);'); };
      const o = new THREE.Mesh(g, m); o.frustumCulled = false; this.group.add(o); this.own.push(g, m); return o;
    };
    make(pos, cs, rd, ix);
    const n = R.length, rp = new Float32Array(n * 6), rc = new Float32Array(n * 6), rr = new Float32Array(n * 4), ri = [];
    R.forEach(([, , , s], i) => { for (const e of [0, 1]) { tr.pos(s, e ? 5.5 : -5.5, _p); const k = i * 2 + e; rp.set([_p.x, _p.y + 0.6, _p.z], k * 3); rc.set(tr.side ? [0.42, 0.33, 0.23] : [0.2, 0.2, 0.21], k * 3); rr.set([0, s], k * 2); } if (i < n - 1) { const a = i * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    make(rp, rc, rr, ri, tr.side ? 0 : THREE.DoubleSide);
    // la pineda de lluny: copes senzilles on la foto és fosca
    const r = rng(240), T = [], G = tr.real;
    for (let k = 0; k < 60000 && T.length < 9000; k++) {
      const i = Math.floor(r() * (f.nx - 1)), j = Math.floor(r() * (f.ny - 1)), q = j * f.nx + i, D = dark[q]; if (!D || D < 115 || D > 1500 || r() < D / 2200) continue;
      const x = f.x0 + (i + r()) * f.S, z = -(f.y0 + (j + r()) * f.S), inG = x > G.x0 && x < G.x0 + (G.nx - 1) * G.S && -z > G.y0 && -z < G.y0 + (G.ny - 1) * G.S;
      const u = (x - f.x0) / f.S - i, v = (-z - f.y0) / f.S - j, y = inG ? tr.relief(x, z) : lerp(lerp(f.h[q], f.h[q + 1], u), lerp(f.h[q + f.nx], f.h[q + f.nx + 1], u), v) / 10;
      T.push([x, y, z]);
    }
    const tg = new THREE.BufferGeometry(), tm = new THREE.MeshLambertMaterial({ flatShading: true }), im = new THREE.InstancedMesh(tg, tm, T.length);
    const P = [[1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, 0, 1]], tv = P.flatMap((v, q) => [...v, ...P[(q + 1) % 4], 0, 1, 0, ...P[(q + 1) % 4], ...v, 0, -1, 0]);
    tg.setAttribute('position', new THREE.Float32BufferAttribute(tv, 3)); tg.computeVertexNormals();
    T.forEach(([x, y, z], k) => { const w = 3.4 + r() * 2.6; im.setMatrixAt(k, _m.compose(_p.set(x, y + w * 0.35 - 1.5, z), _q.setFromEuler(_e.set(0, r() * 6, 0)), _s.set(w, w * (0.8 + r() * 0.4), w))); im.setColorAt(k, _c.setHex([0x35522a, 0x44632f, 0x2c4726, 0x52703a][Math.floor(r() * 4)])); });
    im.frustumCulled = false; this.group.add(im); this.own.push(tg, tm, im);
  }

  // Senyal amb text en un pal, a la dreta
  post(s, u, lines, w, h, bg, fg, y = 1.6, font = 26) {
    const tex = canvasTexture(Math.round(w * 64), Math.round(h * 64), (c, W, H) => { c.fillStyle = fg; c.fillRect(0, 0, W, H); c.fillStyle = bg; c.fillRect(4, 4, W - 8, H - 8); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; lines.forEach((t, i) => { c.font = (i && lines.length > 1 && font > 20 ? font * 0.8 : font) + 'px "Press Start 2P", monospace'; c.fillText(t, W / 2, H * (i + 0.5) / lines.length + 3, W - 16); }); }, false);
    const g = new THREE.Group(), pg = new THREE.BoxGeometry(0.1, y + h / 2, 0.1), pm = new THREE.MeshLambertMaterial({ color: 0x8a9094 }), bm = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25, side: THREE.DoubleSide }), bgeo = new THREE.PlaneGeometry(w, h);
    for (const x of w > 1.5 ? [-w * 0.35, w * 0.35] : [0]) { const p = new THREE.Mesh(pg, pm); p.position.set(x, (y + h / 2) / 2, -0.07); g.add(p); }
    const b = new THREE.Mesh(bgeo, bm); b.position.y = y; g.add(b); this.own.push(tex, pg, pm, bm, bgeo);
    this.track.pos(s, u, g.position); g.position.y += this.track.ground(s, u); g.rotation.y = -this.track.heading(s); this.group.add(g);
  }

  // Les Roques de Benet: blocs enormes de conglomerat, de parets dretes, sobre un sòcol de bosc
  benet(mat) {
    const pos = [], cs = [], r = rng(77), hz = (h, k = 0.26) => _c.setHex(h).lerp(col(this.t.sky.low), k).clone();
    const quad = (x0, y0, x1, y1, X0, Y0, X1, Y1, c0, c1) => { for (const [x, y, c] of [[x0, y0, c0], [x1, y1, c0], [X1, Y1, c1], [x0, y0, c0], [X1, Y1, c1], [X0, Y0, c1]]) { pos.push(x, y, 0); cs.push(c.r, c.g, c.b); } };
    // serra dels Ports al darrere
    const far = hz(0x7c94a0, 0.45), M = 60, T = (i) => 120 + noise(i * 0.22, 3) * 210 - smooth((Math.abs(i / M - 0.5) - 0.34) / 0.16) * 190; for (let i = 0; i < M; i++) quad((i / M - 0.5) * 2600, -200, ((i + 1) / M - 0.5) * 2600, -200, (i / M - 0.5) * 2600, T(i), ((i + 1) / M - 0.5) * 2600, T(i + 1), far, far);
    for (const [x, w, h, tilt] of [[-250, 62, 190, 20], [-128, 88, 330, -26], [32, 74, 392, 34], [150, 58, 300, -30], [252, 78, 214, 26]]) {
      const N = 9; for (let j = 0; j < N; j++) {
        const a = j / N * 2 - 1, b = (j + 1) / N * 2 - 1, top = (q) => h + tilt * q - 34 * Math.abs(q) ** 5 + Math.sin(q * 7 + x) * 7, k = (j < 3 ? 1.08 : j < 6 ? 0.92 : 0.7) * (0.93 + r() * 0.14), c = hz([0xc8a890, 0xb89880, 0xd4b89e][j % 3]).multiplyScalar(k), L = 7;
        for (let l = 0; l < L; l++) { const y = (q, m) => 60 + (top(q) - 60) * m / L, g = l % 2 ? 1 : 0.9; quad(x + a * w * 1.05, y(a, l), x + b * w * 1.05, y(b, l), x + a * w * 1.05, y(a, l + 1), x + b * w * 1.05, y(b, l + 1), c.clone().multiplyScalar(g), c.clone().multiplyScalar(g * 1.05)); }
        const cap = hz(0x5c7440, 0.2); quad(x + a * w * 1.05, top(a) - 3, x + b * w * 1.05, top(b) - 3, x + a * w * 0.9, top(a) + 9, x + b * w * 0.9, top(b) + 9, cap, cap);
      }
    }
    const w0 = hz(0x4c6834, 0.18), w1 = hz(0x728848, 0.24), F = (i) => 74 + noise(i * 0.4, 12) * 62 + 40 * Math.cos((i / M - 0.5) * 3.1) - 150 * smooth((Math.abs(i / M - 0.5) - 0.36) / 0.14); for (let i = 0; i < M; i++) quad((i / M - 0.5) * 1900, -200, ((i + 1) / M - 0.5) * 1900, -200, (i / M - 0.5) * 1900, F(i), ((i + 1) / M - 0.5) * 1900, F(i + 1), w1, w0);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); this.own.push(g);
    const m = new THREE.Mesh(g, mat); m.position.set(150, 0, -1250); m.renderOrder = -6.5; m.frustumCulled = false; return m;
  }

  // Montserrat: agulles de roca arrodonides, una al costat de l'altra
  montserrat(mat) {
    const pos = [], cs = [], r = rng(1025), tone = (h, k) => _c.setHex(h).lerp(col(this.t.sky.low), k).clone();
    const tri = (...v) => { for (const [x, y, c] of v) { pos.push(x, y, 0); cs.push(c.r, c.g, c.b); } };
    const quad = (x0, y0, x1, y1, X0, Y0, X1, Y1, c0, c1) => { tri([x0, y0, c0], [x1, y1, c0], [X1, Y1, c1]); tri([x0, y0, c0], [X1, Y1, c1], [X0, Y0, c1]); };
    const ROCK = [0xc6a698, 0xb8968a, 0xd2b4a4, 0xac8c82];
    for (const [haze, k, n, seed] of [[0.42, 1, 30, 3], [0.24, 0.8, 26, 17]]) {
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1) - 0.5, env = Math.max(0, 1 - Math.abs(u * 2) ** 2.6), x = u * 1500 + (r() - 0.5) * 26, w = 27 + r() * 24, h = (60 + env * (190 + noise(i * 0.55, seed) * 190)) * k, c = ROCK[Math.floor(r() * 4)], D = w * (0.8 + r() * 0.7);
        const lit = tone(c, haze), mid = tone(c, haze).multiplyScalar(0.86), dark = tone(c, haze).multiplyScalar(0.66), N = 8;
        // cos de l'agulla i cúpula; el sol ve de l'esquerra
        for (let j = 0; j < N; j++) {
          const a0 = -1 + j * 2 / N, a1 = -1 + (j + 1) * 2 / N, y0 = h - D + D * Math.sqrt(1 - a0 * a0), y1 = h - D + D * Math.sqrt(1 - a1 * a1), q = j < 3 ? lit : j < 5 ? mid : dark;
          quad(x + a0 * w * 1.12, -60, x + a1 * w * 1.12, -60, x + a0 * w, y0 - D * 0.4, x + a1 * w, y1 - D * 0.4, q.clone().multiplyScalar(0.9), q);
          quad(x + a0 * w, y0 - D * 0.4, x + a1 * w, y1 - D * 0.4, x + a0 * w, y0, x + a1 * w, y1, q, q.clone().multiplyScalar(1.08));
        }
        // esquerdes horitzontals del conglomerat
        for (let j = 0; j < 3; j++) { const y = h * (0.35 + r() * 0.4); quad(x - w, y, x + w * 0.7, y + 3, x - w, y + 4, x + w * 0.7, y + 7, dark, dark); }
      }
      const g0 = tone(0x4c6434, haze + 0.06), g1 = tone(0x74804a, haze + 0.06), M = 60, top = (i) => (48 + noise(i * 0.3, seed + 5) * 74 + 40 * Math.cos((i / M - 0.5) * 3)) * k * smooth((0.5 - Math.abs(i / M - 0.5)) / 0.16) - 160 * (1 - smooth((0.5 - Math.abs(i / M - 0.5)) / 0.16));
      for (let i = 0; i < M; i++) quad((i / M - 0.5) * 2300, -200, ((i + 1) / M - 0.5) * 2300, -200, (i / M - 0.5) * 2300, top(i), ((i + 1) / M - 0.5) * 2300, top(i + 1), g1, g0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); this.own.push(g);
    const m = new THREE.Mesh(g, mat); m.position.set(210, 10, -1240); m.scale.set(1.05, 1.25, 1); m.renderOrder = -6.5; m.frustumCulled = false;
    return m;
  }

  // El Pedraforca: dos pollegons amb l'enforcadura al mig
  pedraforca(mat) {
    const prof = [[-46, 0], [-38, 12], [-30, 24], [-20, 38], [-12, 50], [-5, 58], [2, 62], [8, 56], [13, 43], [19, 37], [25, 38], [31, 48], [36, 56], [41, 59], [46, 52], [51, 33], [57, 14], [64, 0]];
    const pos = [], cs = [], S = 6.6, warm = !this.mtn;
    const tone = (h) => _c.setHex(h).lerp(col(this.t.sky.low), warm ? 0.38 : 0.3).clone();
    const rockL = tone(warm ? 0xa88a78 : 0x8c9c9c), rockD = tone(warm ? 0x5c4a4c : 0x4c5c68), snow = tone(0xf4f8fc), wood = tone(warm ? 0x5a4a30 : 0x35553a);
    const tri = (a, b, c, k) => { for (const v of [a, b, c]) { pos.push(v[0] * S, v[1] * S - 10, (v[2] || 0) * S); cs.push(k.r, k.g, k.b); } };
    for (let i = 0; i < prof.length - 1; i++) {
      const [x0, y0] = prof[i], [x1, y1] = prof[i + 1], up = y1 >= y0;
      const foot0 = [x0 * 1.08, -40, 12], foot1 = [x1 * 1.08, -40, 12], mid0 = [x0 + 2, y0 * 0.55, 4], mid1 = [x1 + 2, y1 * 0.55, 4];
      const k = up ? rockL : rockD, k2 = k.clone().multiplyScalar(i % 2 ? 0.92 : 1.05), hi = Math.max(y0, y1) > 42 ? snow.clone().multiplyScalar(up ? 1 : 0.86) : k;
      tri(mid0, mid1, [x1, y1], k2); tri(mid0, [x1, y1], [x0, y0], k);
      const s0 = [lerp(x0, mid0[0], 0.4), lerp(y0, mid0[1], 0.3 + (i % 2) * 0.25), 2], s1 = [lerp(x1, mid1[0], 0.4), lerp(y1, mid1[1], 0.55 - (i % 2) * 0.25), 2];
      if (hi !== k) { tri(s0, s1, [x1, y1], hi); tri(s0, [x1, y1], [x0, y0], hi); }
      tri(foot0, foot1, mid1, wood); tri(foot0, mid1, mid0, wood);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3));
    this.own.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(430, 0, -1330); m.rotation.y = -0.3; m.renderOrder = -7.5; m.frustumCulled = false;
    return m;
  }

  place(name, s, lat, rot = 0, scale = 1, dy = 0) {
    const m = new THREE.Mesh(sceneryGeometry(name), voxMat);
    this.track.pos(s, lat, m.position); m.position.y += this.track.ground(s, lat) + dy;
    m.rotation.y = -this.track.heading(s) + rot; m.scale.setScalar(scale);
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
    return m;
  }

  banner(s, lines, bg, fg, accent) {
    const g = new THREE.Group(), post = new THREE.BoxGeometry(0.35, 7, 0.35), pm = new THREE.MeshLambertMaterial({ color: 0x2a2a2e });
    for (const x of [-6.2, 6.2]) { const p = new THREE.Mesh(post, pm); p.position.set(x, 3, 0); p.castShadow = true; g.add(p); }
    const tex = canvasTexture(512, 80, (c, w, h) => {
      c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = accent; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6);
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '24px "Press Start 2P", monospace'; c.fillText(lines, w / 2, h / 2 + 2, w - 40);
    }, false);
    const bm = new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 }), bg3 = new THREE.BoxGeometry(12.6, 1.95, 0.25);
    const b = new THREE.Mesh(bg3, bm); b.position.y = 5.6; b.castShadow = true; g.add(b);
    this.own.push(post, pm, tex, bm, bg3);
    this.track.pos(s, 0, g.position); g.rotation.y = -this.track.heading(s);
    this.group.add(g);
  }

  parked(name, s, u) { const m = new THREE.Mesh(this.cars[name], voxMat); this.track.pos(s, u, m.position); m.position.y += this.track.ground(s, u); m.rotation.y = -this.track.heading(s) + (u > 0 ? 1.2 : -1.2); m.castShadow = m.receiveShadow = true; this.group.add(m); }
  people(s0, s1, n, lat, only = 0) {
    const r = rng(s0 | 0);
    for (let i = 0; i < n; i++) {
      const s = lerp(s0, s1, r()); let side = i % 2 ? 1 : -1; if (this.track.side && this.track.drop(s, side)) side = -side; if (only) side = only; // ningú a la timba
      const m = this.place('gent' + (1 + Math.floor(r() * 3)), s, side * (lat + r() * 1.2), side > 0 ? Math.PI / 2 : -Math.PI / 2);
      m.userData = { y: m.position.y, f: 5 + r() * 4, p: r() * 6 };
      this.crowd.push(m);
    }
  }

  buildStart() {
    this.banner(26, 'TRAILRIDER.CAT', '#111114', '#ffffff', '#d6600f');
    const L = this.track.length, st = this.track.stage;
    if (st.mode !== 'fuga') this.people(4, 40, 12, 6.2);
    if (st.mode === 'crono') for (const [i, k] of (st.cps || [1 / 3, 2 / 3]).entries()) this.banner(Math.round(L * k), st.cpNames?.[i] || 'CONTROL', '#f0c020', '#111114', '#111114');
    if (this.name === 'port' || this.name === 'bosc') for (const k of [0.22, 0.55]) this.waterfall(L * k);
    if (this.track.zones) { this.banner(1260, 'PISTA FORESTAL', '#5a3c20', '#ffe9b8', '#c79a3a'); this.banner(2280, 'SENDERÓ', '#2f5a30', '#ffffff', '#f0e040'); }
    for (const f of this.track.fords) this.ford(f);
    if (this.track.stage.tren) this.monegros();
    if (this.track.ponts) this.viaverda();
    if (this.track.side) this.llessui();
    else if (this.track.real) {
      for (const [k, s] of this.track.real.km) if (s > 60 && s < L) this.post(s, 6.6, ['N-240', '' + k], 0.9, 1, '#b01818', '#ffffff', 1.3, 13);
      this.post(180, 7.4, ['MONTBLANC', 'LLEIDA'], 3.4, 1.5, '#f4f4f0', '#17202c', 2.4); this.post(640, -7.4, ['FONTSCALDES'], 3.4, 0.8, '#f4f4f0', '#17202c', 2);
      this.post(this.track.real.coll + 12, 7.6, ['COLL DE LILLA', '581 m'], 3.8, 1.5, '#6a3c1c', '#ffffff', 2.4); this.post(5080, -7.4, ['LILLA'], 2.2, 0.8, '#f4f4f0', '#17202c', 2);
      this.people(this.track.real.coll - 40, this.track.real.coll + 40, 14, 6.4);
    }
    if (this.name === 'camp') {
      for (const [k, u] of [[0.24, 48], [0.6, -52]]) this.place('xemeneia', L * k, u, u > 0 ? -1.2 : 1.2);
      this.glider = new THREE.Mesh(sceneryGeometry('parapent'), voxMat); this.glider.scale.setScalar(2.2); this.far.add(this.glider);
    }
    if (this.name === 'priorat') for (const [k, u] of [[0.2, -26], [0.5, 24], [0.75, -30]]) this.place('casa' + (1 + (k * 10 | 0) % 3), L * k, u, u > 0 ? Math.PI : 0);
  }

  // Monegros: circuit de cros, pas a nivell i festival
  monegros() {
    const tr = this.track, st = tr.stage, T = st.tren, L = tr.length, r = rng(44), mat = (o, B = THREE.MeshLambertMaterial) => { const m = new B(o); this.own.push(m); return m; }, geo = (x, y, z) => { const g = new THREE.BoxGeometry(x, y, z); this.own.push(g); return g; };
    const put = (g, m, s, u, y, ry = 0) => { const o = new THREE.Mesh(g, m); tr.pos(s, u, o.position); o.position.y += y; o.rotation.y = -tr.heading(s) + ry; this.group.add(o); return o; };
    const many = (g, m, list) => { const im = new THREE.InstancedMesh(g, m, list.length); list.forEach(([s, u, y, ry = 0, k = 1], i) => { tr.pos(s, u, _p); _p.y += y; im.setMatrixAt(i, _m.compose(_p, _q.setFromEuler(_e.set(0, -tr.heading(s) + ry, 0)), _s.setScalar(k))); }); im.frustumCulled = false; im.castShadow = true; this.group.add(im); this.own.push(im); return im; };
    // cros: alguna bala de palla als salts i marges de terra; les rampes són munts de terra (mound)
    const [c0, c1] = st.cros, balesA = []; for (const [q, , t] of st.rampes) if (q > c0 && q < c1 && !t) for (const sd of [-1, 1]) for (const d of [-7, -4.4]) balesA.push([q + d, sd * 7.6, 0, sd > 0 ? Math.PI / 2 : -Math.PI / 2]);
    many(sceneryGeometry('bala'), voxMat, balesA);
    { // marges de terra irregulars a banda i banda
      const p = [], c = [], ix = [], n = Math.round((c1 - c0) / 1.5);
      for (const sd of [-1, 1]) { const o0 = p.length / 3; for (let j = 0; j <= n; j++) { const s = c0 + j * 1.5, H = (0.25 + noise(s * 0.09, sd * 4 + 9) * 1.5) * smooth(j / 8) * smooth((n - j) / 8); [[5, 0], [5.9, 0.6], [6.7, 1], [7.7, 0.8], [9.2, 0]].forEach(([u, y], q) => { tr.pos(s, sd * (u + (noise(s * 0.4, q + 3) - 0.5) * 0.5), _p); p.push(_p.x, _p.y + y * H - (y ? 0 : 0.15), _p.z); _c.setHex(0xc4ac88).lerp(_c2.setHex(0x927650), noise(s * 0.6, q * 2.1 + sd)).multiplyScalar(0.86 + rnd01(j, q, sd) * 0.24); c.push(_c.r, _c.g, _c.b); if (j && q) { const e = o0 + j * 5 + q; ix.push(e - 6, e - 5, e, e - 6, e, e - 1); } }); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
      const o = new THREE.Mesh(g, mat({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })); o.receiveShadow = true; o.castShadow = true; this.group.add(o); this.own.push(g);
    }
    this.banner(c0 - 14, 'CIRCUIT DE CROS', '#1c1c1e', '#f0c830', '#d82820'); this.people(c0, c1, 26, 9.6);
    // via recta que creua la pista, amb balast i travesses
    const W = 330, ballast = mat({ color: 0x8c8074 }), iron = mat({ color: 0x8a5a40 }), tie = mat({ color: 0x5a3e28 });
    put(geo(W * 2, 0.24, 3.4), ballast, T, 0, -0.1); for (const z of [-0.72, 0.72]) put(geo(W * 2, 0.16, 0.12), iron, T + z, 0, 0.16);
    many(geo(0.26, 0.12, 2.3), tie, Array.from({ length: W * 2 / 1.1 | 0 }, (_, k) => [T, -W + k * 1.1, 0.06])); put(geo(9.2, 0.06, 1.2), mat({ color: 0x7a5636 }), T, 0, 0.2);
    many(sceneryGeometry('pal'), voxMat, Array.from({ length: 16 }, (_, k) => [T + 6.5, (k - 7.5) * 38, 0, Math.PI / 2]));
    this.place('baixador', T - 15, 19, Math.PI / 2 + Math.PI); this.place('diposit', T - 9, -17, 0); this.people(T - 40, T - 14, 6, 9, 1);
    this.post(T - 17.6, 19, ['ESTACIÓ', 'MONEGROS'], 6.4, 1.6, '#e8dcc0', '#7a2018', 5.7);
    for (const sd of [-1, 1]) { this.post(T - 130, sd * 7, ['TREN!'], 2.6, 0.9, '#d82820', '#ffffff', 2.2); for (const a of [-0.7, 0.7]) { const o = put(geo(2.4, 0.34, 0.08), mat({ color: a > 0 ? 0xf4f0e8 : 0xd82820 }), T - 5, sd * 6.6, 3.1); o.rotation.z = a; } put(geo(0.16, 3.4, 0.16), mat({ color: 0xe8e4da }), T - 5.1, sd * 6.6, 1.5); }
    this.post(T - 92, 7, ['A LA', 'RAMPA!'], 2.8, 1.5, '#f0c830', '#1c1c1e', 2.4);
    this.smoke = [];
    // FESTIVAL: carpes grans que es travessen, escenaris a fora, tanques i gent que balla
    const first = this.group.children.length, [f0, f1] = st.fest, tents = st.carpes; this.fest = { screens: [], beams: [], spots: [], balls: [], roofs: [], beat: { value: 0 }, on: 0 };
    const F = this.fest, truss = mat({ color: 0x3a3c44 }), deck = mat({ color: 0x141418 }), NEON = [0xff3ac8, 0x38e8f0, 0x80ff50, 0xffb020, 0x7a5cff];
    const glow = (c, o) => mat({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }, THREE.MeshBasicMaterial);
    this.banner(f0 - 8, 'FESTIVAL DEL DESERT', '#1a0c34', '#ff4ad0', '#38e8f0'); this.banner(f1 + 14, 'FINS A LA PROPERA!', '#1a0c34', '#38e8f0', '#ff4ad0');
    const screen = (n) => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 28; const tex = new THREE.CanvasTexture(cv); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.colorSpace = THREE.SRGBColorSpace; this.own.push(tex); const m = mat({ map: tex, fog: false }, THREE.MeshBasicMaterial); F.screens.push({ g: cv.getContext('2d'), tex, n }); return m; };
    const plane = (w, h) => { const g = new THREE.PlaneGeometry(w, h); this.own.push(g); return g; }, scr = [screen(0), screen(1)], bg = new THREE.BoxGeometry(0.26, 60, 0.26).translate(0, 30, 0); this.own.push(bg);
    [[f0 + 48, -1], [f0 + 198, 1]].forEach(([s, sd], n) => {
      const face = sd < 0 ? Math.PI / 2 : -Math.PI / 2, u = sd * 36;
      put(geo(26, 1.6, 9), deck, s, u, 0.8, face); put(geo(27, 0.7, 10), truss, s, u, 13.2, face); for (const q of [-13, 13]) for (const w of [-4.4, 4.4]) put(geo(0.6, 13, 0.6), truss, s + q, u + w, 6.5);
      put(plane(22, 9.4), scr[n], s, u + sd * 3.4, 7.4, face); for (const q of [-17, 17]) this.place('altaveu', s + q, sd * 37, face, 1.35);
      for (let k = 0; k < 6; k++) { const o = put(bg, glow(NEON[(k + n) % 3], 0.4), s - 11 + k * 4.4, u, 13.4); o.userData = { sd, p: k * 1.1 + n, h: o.rotation.y }; o.rotation.order = 'YXZ'; F.beams.push(o); }
    });
    tents.forEach(([a, b], n) => this.bigTop(a, b, n, { put, many, geo, plane, truss, deck, glow, NEON, scr }));
    // tanques a banda i banda de tot el recinte
    const fence = []; for (let s = f0; s < f1; s += 2.5) for (const sd of [-1, 1]) fence.push([s, sd * 5.75, 0, Math.PI / 2]); const ft = canvasTexture(50, 22, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#b4b8c0'; g.fillRect(0, 0, w, 2); g.fillRect(0, h - 5, w, 2); g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h); for (let x = 5; x < w - 2; x += 4) g.fillRect(x, 0, 1, h - 4); });
    const fm = mat({ map: ft, alphaTest: 0.5, side: THREE.DoubleSide }); this.own.push(ft); many(plane(2.5, 1.1), fm, fence.map(([s, u, , q]) => [s, u, 0.55, q]));
    // públic: dins les carpes, davant dels escenaris i al llarg de les tanques. La majoria mira cap a la música, alguns et miren a tu
    const fans = DANCERS.map(() => []), add = (s, u, ry) => fans[Math.floor(r() * fans.length)].push([s, u, 0, ry + (r() - 0.5) * 0.9, 0.92 + r() * 0.2]);
    for (const [a, b] of tents) for (let k = 0; k < 170; k++) { const sd = r() < 0.5 ? -1 : 1, u = sd * (6.5 + r() ** 1.25 * 11); add(a + 2 + r() * (b - a - 4), u, r() < 0.4 ? -sd * Math.PI / 2 : r() < 0.6 ? Math.PI : sd * Math.PI / 2); }
    for (const [s0, sd] of [[f0 + 48, -1], [f0 + 198, 1]]) for (let k = 0; k < 60; k++) add(s0 + (r() + r() - 1) * 24, sd * (7 + r() * 21), r() < 0.3 ? -sd * Math.PI / 2 : sd * Math.PI / 2);
    for (let k = 0; k < 60; k++) { const sd = r() < 0.5 ? -1 : 1; add(f0 + 4 + r() * (f1 - f0 - 6), sd * (6.5 + r() * 3.5), -sd * Math.PI / 2); }
    const dm = dancerMat(F.beat); this.own.push(dm); fans.forEach((l, n) => { many(sceneryGeometry(DANCERS[n]), dm, l).castShadow = false; });
    [[f0 + 14, 26], [f0 + 26, 34], [f0 + 10, 42], [f0 + 78, 30], [f0 + 152, -28], [f0 + 166, -36], [f0 + 180, -27], [f1 - 28, 27], [f1 - 14, 35], [f1 - 24, -29], [f1 - 8, -37]].forEach(([s, u], k) => this.place('carpa' + (1 + k % 2), s, u, 0.4 * k));
    F.parts = this.group.children.slice(first); // de lluny no es dibuixa
    // el Tozal de la Cobeta vigila la meta; pel camí, algun corral enrunat
    for (const [k, u] of [[0.12, 30], [0.2, -34], [0.47, -30], [0.88, 33]]) this.place('ruina', L * k, u, k * 20);
  }
  // Carpa gran de festival, oberta pels dos extrems: la pista hi passa per dins
  bigTop(a, b, n, { put, many, geo, plane, truss, deck, glow, NEON, scr }) {
    const tr = this.track, F = this.fest, W = 19, len = b - a, N = Math.round(len / 2), M = 24, p = [], c = [], ix = [], cols = n ? [0x18a8b8, 0xf6e6c0] : [0xd82a78, 0xf8ead8];
    // teulada de lona: dues fileres de pals, amb la tela que baixa entremig
    const roof = (d, u) => { const q = Math.abs(u), pk = 0.5 + 0.5 * Math.cos((d - 10) / 20 * Math.PI * 2), x = q > 7 ? (q - 7) / (W - 7) : (7 - q) / 7 * 0.3; return 5.6 + 9.2 * Math.max(0, 1 - x) ** 1.35 * (0.74 + 0.26 * pk); };
    const vert = (s, u, y, k, dk = 1) => { tr.pos(s, u, _p); p.push(_p.x, _p.y + y, _p.z); _c.setHex(cols[k]).multiplyScalar(dk); c.push(_c.r, _c.g, _c.b); };
    const quad = (q, k, dk) => { const o = p.length / 3; q.forEach(([s, u, y]) => vert(s, u, y, k, dk)); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) { const d0 = j * len / N, d1 = d0 + len / N, u0 = -W + i * 2 * W / M, u1 = u0 + 2 * W / M; quad([[a + d0, u0, roof(d0, u0)], [a + d0, u1, roof(d0, u1)], [a + d1, u1, roof(d1, u1)], [a + d1, u0, roof(d1, u0)]], Math.floor(j / 2.5) % 2, 1); }
    // serrell que penja de les vores
    for (let j = 0; j < N * 2; j++) for (const sd of [-1, 1]) { const d0 = j * len / N / 2, d1 = d0 + len / N / 2; quad([[a + d0, sd * W, 5.6], [a + d1, sd * W, 5.6], [a + d1, sd * W, 4.3 - (j % 2) * 0.35], [a + d0, sd * W, 4.3 - (j % 2) * 0.35]], j % 2, 0.9); }
    for (const d of [0, len]) for (let i = 0; i < M; i++) { const u0 = -W + i * 2 * W / M, u1 = u0 + 2 * W / M; quad([[a + d, u0, roof(d, u0)], [a + d, u1, roof(d, u1)], [a + d, u1, roof(d, u1) - 1.3 + (i % 2) * 0.35], [a + d, u0, roof(d, u0) - 1.3 + (i % 2) * 0.35]], i % 2, 0.95); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true, emissive: 0x2a1020 }), o = new THREE.Mesh(g, m); o.castShadow = true; this.group.add(o); this.own.push(g, m); F.roofs.push(m);
    // pals, estructura de llums, focus que escombren la pista i boles de miralls
    const A = [], B = [], C = [], D = []; for (let d = 10; d < len; d += 20) for (const u of [-7, 7]) A.push([a + d, u, 7.3]);
    for (let d = 0; d <= len; d += 10) for (const u of [-W, W]) B.push([a + d, u, 2.8]);
    const ray = this.rayGeo ||= new THREE.BoxGeometry(0.2, 14, 0.2).translate(0, -7, 0), dot = this.dotGeo ||= new THREE.CircleGeometry(1.7, 16).rotateX(-Math.PI / 2); this.own.push(ray, dot);
    for (let d = 5; d < len; d += 10) {
      const k = d / 10 | 0; C.push([a + d, 0, 8.6], [a + d, 0, 9.1]);
      for (const u of [-6.5, -4, 4, 6.5]) { D.push([a + d, u, 8.35]); const l = put(ray, glow(NEON[(k + u * 2 + 13 + n) % 5 | 0], 0.3), a + d, u, 8.3); l.rotation.order = 'YXZ'; l.userData = { p: k * 0.9 + u * 0.35, h: l.rotation.y, u }; F.spots.push(l); }
      for (const u of [-3.4, 3.4]) { const q = put(dot, glow(NEON[(k * 2 + (u > 0 ? 1 : 0) + n) % 5], 0.3), a + d, u, 0.06); q.userData = { s: a + d, u, p: k * 1.7 + u }; F.balls.push(q); }
    }
    many(geo(0.34, 15, 0.34), truss, A); many(geo(0.24, 5.6, 0.24), truss, B); many(geo(15, 0.3, 0.3), truss, C); many(geo(0.55, 0.5, 0.5), deck, D);
    for (const d of [20, 40]) { const q = this.place('bolaDisco', a + d, 0, 0, 1.1); q.position.y = tr.elevation(a + d) + 8; q.castShadow = false; F.balls.push(q); }
    // cabina del DJ a un costat, amb pantalla i torres de so; al fons, pantalles de cara a qui entra
    const sd = n ? 1 : -1, s = a + len / 2, face = -sd * Math.PI / 2;
    put(geo(14, 1.5, 4), deck, s, sd * 16.4, 0.75, face); put(plane(13, 5.4), scr[n], s, sd * 18.2, 4.6, face); put(geo(4, 1.2, 1), truss, s, sd * 15, 2.1, face); for (const q of [-9, 9]) this.place('altaveu', s + q, sd * 16.6, face, 0.72);
    const dj = this.place('gent' + (n + 1), s, sd * 16.2, face, 1.15, 1.5); dj.userData = { y: dj.position.y, f: 6.9, p: 0 }; this.crowd.push(dj);
    for (const u of [-12.5, 12.5]) for (const q of [len * 0.36, len - 1]) { put(geo(7.5, 4.2, 0.3), deck, a + q, u, 4.4 + (q > len / 2 ? 0.6 : 0)); put(plane(7, 3.7), scr[1 - n], a + q - 0.2, u, 4.4 + (q > len / 2 ? 0.6 : 0)); }
  }
  // Pantalles, focus i públic al ritme de la música
  party(s, time) {
    const F = this.fest, [a, b] = this.track.stage.fest; const on = s > a - 420 && s < b + 40; if (on !== F.shown) { F.shown = on; for (const o of F.parts) o.visible = on; } if (!on) return;
    const beat = time * 2.2, k = Math.abs(Math.sin(beat * Math.PI)); F.beat.value = beat;
    for (const o of F.beams) { const { sd, p, h } = o.userData; o.rotation.set(Math.sin(time * 1.1 + p) * 0.7, h, sd * (0.55 + Math.sin(time * 1.7 + p * 2) * 0.45)); o.material.opacity = 0.18 + k * 0.4; }
    for (const o of F.spots) { const { p, h, u } = o.userData; o.rotation.set(Math.sin(time * 1.6 + p) * 0.5, h, Math.sign(u) * (0.32 + Math.sin(time * 2.1 + p * 1.7) * 0.42)); o.material.opacity = Math.sin(beat * Math.PI / 2 + p * 3) > -0.2 ? 0.12 + (1 - k) * 0.25 : 0.03; }
    for (const o of F.balls) { const q = o.userData; if (q.s === undefined) { o.rotation.y = time * 1.3; continue; } this.track.pos(q.s + Math.sin(time * 1.4 + q.p) * 4, q.u + Math.sin(time * 1.9 + q.p * 2) * 2.4, o.position); o.position.y += 0.07; o.material.opacity = 0.1 + (1 - k) * 0.3; }
    F.roofs.forEach((m, n) => m.emissive.setHSL((time * 0.09 + n * 0.45) % 1, 0.85, 0.05 + (1 - k) * 0.09));
    const f = Math.floor(time * 12); if (f === F.on) return; F.on = f;
    for (const { g, tex, n } of F.screens) {
      const q = Math.floor(beat / 8 + n) % 3, hue = (time * 60 + n * 140) % 360; g.fillStyle = '#08040f'; g.fillRect(0, 0, 64, 28);
      if (q === 0) for (let x = 0; x < 16; x++) { const h = 3 + Math.abs(Math.sin(x * 1.7 + time * 7) * Math.cos(x * 0.6 + time * 3)) * 24; g.fillStyle = `hsl(${hue + x * 11},100%,58%)`; g.fillRect(x * 4, 28 - h, 3, h); }
      else if (q === 1) for (let c = 6; c > 0; c--) { const w = ((c * 6 + time * 26) % 36); g.strokeStyle = `hsl(${hue + c * 30},100%,60%)`; g.lineWidth = 2; g.strokeRect(32 - w, 14 - w * 0.45, w * 2, w * 0.9); }
      else { g.fillStyle = `hsl(${hue},100%,${40 + k * 25}%)`; g.fillRect(0, 0, 64, 28); g.fillStyle = '#fff'; g.font = '8px "Press Start 2P", monospace'; g.textAlign = 'center'; g.fillText(n ? 'A FONS' : 'GAS!!', 32, 18); }
      tex.needsUpdate = true;
    }
  }

  // Via verda: el riu, els ponts, els túnels, les baranes i les estacions velles
  viaverda() {
    const tr = this.track, st = tr.stage, L = tr.length, r = rng(41), mat = (o, B = THREE.MeshLambertMaterial) => { const m = new B(o); this.own.push(m); return m; };
    const inst = (g, m, list, shade = true) => { // [s, u, y, ry, sx, sy, sz, rx]: amb y respecte a la via; trossos de 240 m per no dibuixar el que no es veu
      const by = {}; for (const e of list) (by[Math.floor(e[0] / 240)] ||= []).push(e);
      for (const l of Object.values(by)) { const im = new THREE.InstancedMesh(g, m, l.length); l.forEach(([s, u, y, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0], i) => { tr.pos(s, u, _p); _p.y += y; im.setMatrixAt(i, _m.compose(_p, _q.setFromEuler(_e.set(rx, -tr.heading(s) + ry, 0, 'YXZ')), _s.set(sx, sy, sz))); }); _e.order = 'XYZ'; im.castShadow = shade; im.computeBoundingSphere(); this.group.add(im); this.own.push(im); }
    };
    const box = new THREE.BoxGeometry(1, 1, 1); this.own.push(box);
    for (const t of st.tunnels) this.tunnel(...t, 0.73);
    { // el riu Canaletes i, al final, l'Ebre
      const p = [], t = [], ix = [], n = Math.ceil((L + 380) / 4); let v = 0;
      for (let j = 0; j <= n; j++) { const s = j * 4 - 60, R = tr.river(s), w = R.w * (1.25 + R.P * 0.5); [-1, 0, 1].forEach((q) => { tr.pos(s, R.u + q * w, _p); p.push(_p.x, _p.y - R.D + 0.75, _p.z); t.push((q + 1) * w / 9, v); }); v += 0.22; if (j < n) for (const k of [0, 1]) { const a = j * 3 + k; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals();
      this.waterMat ||= this.riverMaterial(); this.waterMat.color.setHex(0x9adcb8); const m = new THREE.Mesh(g, this.waterMat); m.receiveShadow = true; m.frustumCulled = false; this.group.add(m); this.own.push(g);
    }
    // ponts: viaductes de pedra amb arcs, i un de ferro
    const stone = mat({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), iron = mat({ color: 0x8a4a30 }), iron2 = mat({ color: 0x6c3a28 }), W = 3.75, bars = [];
    for (const [a, b, kind] of st.ponts) {
      const p = [], c = [], fe = kind === 'ferro', TONE = fe ? [0x7a6a58, 0x6a5c4c, 0x86745e] : [0xb8a88c, 0xa89878, 0xc6b89c, 0x988a70];
      const quad = (A, B, C, D, k = 1) => { _c.setHex(TONE[Math.floor(r() * TONE.length)]).multiplyScalar(k * (0.9 + r() * 0.2)); for (const [s, u, y] of [A, B, C, A, C, D]) { tr.pos(s, u, _p); p.push(_p.x, _p.y + y, _p.z); c.push(_c.r, _c.g, _c.b); } };
      const deep = (s) => -tr.river(s).D - 3, SP = 15, PI = 2.6, x0 = a - 5, n = Math.round((b + 5 - x0) / SP), sp = (b + 5 - x0) / n;
      if (fe) { for (let s = x0; s < b + 5; s += 2.5) { quad([s, -W, -0.1], [s, W, -0.1], [s + 2.5, W, -0.1], [s + 2.5, -W, -0.1]); for (const u of [-W, W]) quad([s, u, -0.1], [s + 2.5, u, -0.1], [s + 2.5, u, -0.7], [s, u, -0.7], 0.8); } }
      else for (let k = 0; k < n; k++) {
        const q0 = x0 + k * sp, R = (sp - PI) / 2, m = q0 + sp / 2, N = 10, arch = (s) => -1.5 - (R - Math.sqrt(Math.max(0, R * R - (s - m) ** 2)));
        const seg = (s0, s1, y0, y1) => { const H = 8; for (const u of [-W, W]) for (let h = 0; h < H; h++) quad([s0, u, lerp(-0.12, y0, h / H)], [s1, u, lerp(-0.12, y1, h / H)], [s1, u, lerp(-0.12, y1, (h + 1) / H)], [s0, u, lerp(-0.12, y0, (h + 1) / H)]); };
        seg(q0, q0 + PI / 2, deep(q0), deep(q0)); seg(q0 + sp - PI / 2, q0 + sp, deep(q0 + sp), deep(q0 + sp));
        for (const [s, y] of [[m - R, arch(m - R)], [m + R, arch(m + R)]]) for (let h = 0; h < 4; h++) quad([s, -W, lerp(y, deep(s), h / 4)], [s, W, lerp(y, deep(s), h / 4)], [s, W, lerp(y, deep(s), (h + 1) / 4)], [s, -W, lerp(y, deep(s), (h + 1) / 4)], 0.8);
        for (let j = 0; j < N; j++) { const f = (t) => m - R * Math.cos(t / N * Math.PI), s0 = f(j), s1 = f(j + 1); seg(s0, s1, arch(s0), arch(s1)); quad([s0, -W, arch(s0)], [s0, W, arch(s0)], [s1, W, arch(s1)], [s1, -W, arch(s1)], 0.62); }
        quad([q0, -W, -0.12], [q0, W, -0.12], [q0 + sp, W, -0.12], [q0 + sp, -W, -0.12]);
        for (const u of [-W - 0.18, W + 0.18]) { quad([q0, u, -0.5], [q0 + sp, u, -0.5], [q0 + sp, u, -0.02], [q0, u, -0.02], 1.12); quad([q0, u, -0.02], [q0 + sp, u, -0.02], [q0 + sp, u * 0.93, -0.02], [q0, u * 0.93, -0.02], 1.15); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, stone); m.castShadow = m.receiveShadow = true; this.group.add(m); this.own.push(g);
      if (fe) { // gelosia de ferro a banda i banda i dos pilars de pedra
        const list = [], P = 5; for (let s = a - 2; s < b + 2; s += P) for (const u of [-W - 0.1, W + 0.1]) {
          for (const [y, w] of [[1.9, 0.24], [-0.4, 0.4], [-2.9, 0.3]]) list.push([s + P / 2, u, y, 0, 0.22, w, P + 0.1]); list.push([s, u, -0.5, 0, 0.2, 4.9, 0.2]);
          const l = Math.hypot(P, 4.7), an = Math.atan2(4.7, P); for (const e of [-1, 1]) list.push([s + P / 2, u, -0.5, 0, 0.1, 0.16, l, e * an]);
        }
        inst(box, iron, list); inst(box, iron2, Array.from({ length: Math.floor((b - a) / P) }, (_, k) => [a + k * P, 0, -2.9, 0, 7.6, 0.2, 0.2]));
        const D = tr.river((a + b) / 2).D; inst(box, mat({ color: 0xa89878 }), [0.28, 0.72].map((k) => [lerp(a, b, k), 0, -3 - D / 2, 0, 8.6, D + 1, 3]));
      } else for (let s = x0; s < b + 5; s += 2.5) for (const u of [-W, W]) bars.push([s + 1.25, u, 0.5, Math.PI / 2]);
    }
    const ft = canvasTexture(50, 22, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#5a4638'; g.fillRect(0, 0, w, 3); g.fillRect(0, h - 4, w, 2); g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h); for (let x = 7; x < w - 2; x += 5) g.fillRect(x, 0, 1, h); }), pg = new THREE.PlaneGeometry(2.5, 1.15); this.own.push(ft, pg);
    inst(pg, mat({ map: ft, alphaTest: 0.5, side: THREE.DoubleSide }), bars);
    const wood = []; for (let s = 120; s < L - 60; s += 2.5) if (tr.fence(s) && !tr.pontAt(s, 5) && !tr.pontAt(s - 5) && !tr.tunnelAt(s + 3) && !tr.tunnelAt(s - 3)) { const sd = tr.river(s).sd; wood.push([s, sd * 4.5, 0, Math.PI / 2]); } inst(sceneryGeometry('talanquera'), voxMat, wood);
    // estacions velles, amb el rètol, la via morta i el vagó
    const sleepers = [], rails = [];
    st.estacions.forEach(([e, name], k) => {
      const sd = -tr.river(e).sd, rot = sd > 0 ? Math.PI : 0; this.place('baixador' + (1 + k % 2), e, sd * 17, rot); this.post(e + 16, sd * 7.6, [name], Math.min(5.4, 1 + name.length * 0.27), 0.95, '#f4efe0', '#17427c', 2.3, 22);
      this.place('vagoVell', e - 22, sd * 9.6, 0, 1, 0.1); for (let q = -30; q < 4; q += 0.9) sleepers.push([e + q, sd * 9.6, 0.02, 0, 2.3, 0.14, 0.26]); for (const u of [-0.75, 0.75]) for (let q = -30; q < 4; q += 4) rails.push([e + q + 2, sd * 9.6 + u, 0.14, 0, 0.1, 0.14, 4.05]);
      if (k) this.people(e - 8, e + 12, 5, 7.4, sd);
    });
    this.place('diposit', 1140, -tr.river(1140).sd * 12, 0, 0.8); inst(box, mat({ color: 0x5a3e28 }), sleepers); inst(box, mat({ color: 0x7c4c34 }), rails);
    { const s = st.santuari, R = tr.river(s); this.place('esglesia', s, R.u + R.sd * 24, R.sd > 0 ? Math.PI / 2 : -Math.PI / 2, 0.8); this.place('casa1', s - 17, R.u + R.sd * 23, R.sd > 0 ? Math.PI : 0); this.place('casa2', s + 17, R.u + R.sd * 24, R.sd > 0 ? Math.PI : 0); this.post(s - 40, R.sd * 6, ['LA FONTCALDA'], 3.6, 0.8, '#6a3c1c', '#ffffff', 1.9, 20); }
    // ratpenats als túnels i voltors sobre el congost
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.16, 0, 0, 0.18, 1, 0.3, 0.1, 0, 0, 0.18, 0, 0, -0.16, -1, 0.3, 0.1], 3)); const wm = mat({ color: 0x120e10, side: THREE.DoubleSide, fog: false }, THREE.MeshBasicMaterial);
    this.bats = new THREE.InstancedMesh(wg, wm, 26); this.bats.frustumCulled = false; this.group.add(this.bats); this.own.push(wg, this.bats);
  }
  fly(s, time) {
    const tr = this.track, t = tr.stage.tunnels.find(([a, b]) => s > a - 60 && s < b && b - a > 75);
    for (let k = 0; k < 26; k++) {
      const f = Math.sin(time * (k < 20 ? 22 : 1.6) + k * 2); let w = 0.3;
      if (k < 20) { if (t) { const q = ((k * 37.7 + time * (5 + k % 4)) % (t[1] - t[0])), e = t[1] - q; tr.pos(e, Math.sin(time * 2.3 + k * 1.7) * 2.4, _p); _p.y += 4.3 + Math.sin(time * 3.1 + k) * 0.7; } else { _p.set(0, -999, 0); w = 0; } _e.set(0, time + k, 0); }
      else { const a = time * 0.16 + k * 1.05, R = 34 + (k % 3) * 14; tr.pos(Math.floor(s / 400) * 400 + 330, 20, _p); _p.x += Math.sin(a) * R; _p.z += Math.cos(a) * R; _p.y += 46 + (k % 4) * 6; w = 2.3; _e.set(0, a + Math.PI / 2, 0.25); }
      this.bats.setMatrixAt(k, _m.compose(_p, _q.setFromEuler(_e), _s.set(w, w * (0.4 + f * (k < 20 ? 2.4 : 0.5)), w)));
    }
    this.bats.instanceMatrix.needsUpdate = true;
  }

  // Llessui: túnels, estació abandonada amb el telecadira i rètols
  llessui() {
    const tr = this.track, { est, coll } = tr.real, up = tr.tilt(est, 1) > 0 ? 1 : -1, out = -up, S = est + 6;
    for (const t of tr.tunnels || []) this.tunnel(...t);
    this.post(212, 8, ['ESTACIÓ', "D'ESQUÍ"], 3.6, 1.5, '#1c4a8c', '#ffffff', 2.4); this.post(S - 46, out * 7.6, ['TANCAT'], 2.4, 0.8, '#b01818', '#ffffff', 1.9); this.post(coll + 6, -8, ['COLL DEL', 'TRIADOR'], 3.6, 1.5, '#6a3c1c', '#ffffff', 2.4);
    const casa = this.place('estacio', S, out * 23, out > 0 ? Math.PI : 0); casa.position.y = tr.elevation(S);
    // panells pintats: el cartell de la teulada i el mural de la façana lateral
    const panel = (s, u, y, w, h, ry, draw, both) => {
      const t = canvasTexture(Math.round(w * 48), Math.round(h * 48), draw), m = new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.4, side: both ? THREE.DoubleSide : 0 }), g = new THREE.PlaneGeometry(w, h), o = new THREE.Mesh(g, m);
      tr.pos(s, u, o.position); o.position.y = tr.elevation(S) + y; o.rotation.y = -tr.heading(s) + ry; this.group.add(o); this.own.push(t, m, g); return o;
    };
    const face = out < 0 ? Math.PI / 2 : -Math.PI / 2, old = (bg, fg, txt, size) => (g, W, H) => {
      const r = rng(W + H); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); } g.fillStyle = fg; g.font = `bold ${size}px "Press Start 2P", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
      txt.forEach((l, k) => g.fillText(l, W / 2, H * (k + 0.5) / txt.length + size * 0.1, W * 0.94));
      for (let k = 0; k < W * H / 900; k++) { g.fillStyle = bg ? ['#8a4a2a', '#b8b0a4', '#6a5a4c'][k % 3] : '#b4aea2'; if (bg || k % 3) { g.globalAlpha = 0.75; g.fillRect(r() * W, r() * H, 3 + r() * 9, 2 + r() * 6); } } g.globalAlpha = 1;
    };
    panel(S, out * 18.1, 11, 21, 2.5, face, old('#17427c', '#f4efe0', ['ESTACIÓ DE LLESSUI'], 50));
    for (const z of [-9, -3, 3, 9]) { const g = new THREE.BoxGeometry(0.2, 2.6, 0.2), m = new THREE.Mesh(g, voxMat2(this)); tr.pos(S + z, out * 18.4, m.position); m.position.y = tr.elevation(S) + 10.6; this.group.add(m); this.own.push(g); }
    const mural = panel(S, 0, 0, 8.2, 4.4, 0, old('', '#b8321e', ['LLESSUI', 'ESQUÍ'], 76)); casa.add(mural); mural.position.set(0, 5.4, out < 0 ? 13.08 : -13.08); mural.rotation.y = out < 0 ? 0 : Math.PI;
    const wire = new THREE.BoxGeometry(0.07, 0.07, 1), wm = new THREE.MeshLambertMaterial({ color: 0x2e2a28 }); this.own.push(wire, wm);
    // enganxines de motoristes
    const WORDS = ['TRAIL', 'GAS!', 'LLESSUI', '660', 'PALLARS', 'A FONS', 'FANG', 'RUTA', 'TRIADOR', 'CIMS', 'MOTO', 'PIRINEU', 'VINT-I-U', 'KM 0', 'RODA'], COLS = ['#e8c020', '#d83a2a', '#f4f0e6', '#2a86c8', '#3aa050', '#141416', '#f07820', '#d84a90'];
    const stickers = (seed) => (g, W, H) => {
      const r = rng(seed); g.clearRect(0, 0, W, H);
      for (let k = 0; k < 15; k++) {
        const c = Math.floor(r() * 8), w = W * (0.17 + r() * 0.17), h = H * (0.2 + r() * 0.12); g.save(); g.translate(W * (0.12 + (k % 5) * 0.19 + (r() - 0.5) * 0.06), H * (0.2 + Math.floor(k / 5) * 0.3 + (r() - 0.5) * 0.08)); g.rotate((r() - 0.5) * 0.7);
        g.fillStyle = '#ffffff'; const round = r() < 0.3; if (round) { g.beginPath(); g.arc(0, 0, h * 0.72, 0, 7); g.fill(); g.fillStyle = COLS[c]; g.beginPath(); g.arc(0, 0, h * 0.6, 0, 7); g.fill(); } else { g.fillRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4); g.fillStyle = COLS[c]; g.fillRect(-w / 2, -h / 2, w, h); }
        g.fillStyle = c === 0 || c === 2 ? '#141416' : '#ffffff'; g.font = `bold ${Math.round(h * 0.5)}px "Press Start 2P", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(round ? ['66', '21', '4T', '1º'][k % 4] : WORDS[Math.floor(r() * WORDS.length)], 0, 1, (round ? h : w) * 0.88); g.restore();
      }
    };
    // cadira aturada, amb el respatller ple d'enganxines cap a qui arriba
    let nc = 0;
    this.seat = (n, long) => {
      const o = new THREE.Mesh(sceneryGeometry('cadira'), voxMat); o.castShadow = true;
      const T = (this.stick ||= [1, 2, 3, 4].map((k) => { const t = canvasTexture(320, 136, stickers(k * 77)), m = new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.4 }); this.own.push(t, m); return m; })), g = this.stickGeo ||= new THREE.PlaneGeometry(2.04, 0.84);
      for (const [z, ry] of [[0.45, 0], [0.27, Math.PI]]) { const q = new THREE.Mesh(g, T[n]); q.position.set(0, 0.97, z); q.rotation.y = ry; o.add(q); } this.own.push(g);
      const G = new THREE.Group(); o.rotation.y = Math.PI; o.scale.setScalar(1.12); o.position.y = 0.35; G.add(o);
      const pole = this.poleGeo ||= new THREE.BoxGeometry(0.12, 1, 0.12), pm = this.poleMat ||= new THREE.MeshLambertMaterial({ color: 0x7a4a2c }), P = new THREE.Mesh(pole, pm), len = long ? 2.4 : 0.6; P.scale.y = len; P.position.set(0, 4 + len / 2, 0); G.add(P); this.own.push(pole, pm);
      return G;
    };
    const chair = (s, u, y, rot = 0, tilt = 0) => { const o = this.seat(nc++ % 4); tr.pos(s, u, o.position); o.position.y = tr.elevation(s) + y - 0.35; o.rotation.set(0, rot - tr.heading(s), tilt); o.children[1].visible = false; this.group.add(o); return o; };
    // cable que creua la pista, amb un pal a cada banda, d'on pengen les cadires que cal passar
    const span = (s, H) => {
      const ends = [-1, 1].map((sd) => { const u = sd * 8.2, m = this.place('pilona', s, u, 0, H / 9.2); m.position.y = tr.elevation(s); m.scale.set(0.75, H / 9.2, 0.9); const v = new THREE.Vector3(); tr.pos(s, u, v); v.y += H; return v; });
      const m = new THREE.Mesh(wire, wm); m.position.lerpVectors(ends[0], ends[1], 0.5); m.lookAt(ends[1]); m.scale.set(1.4, 1.4, ends[0].distanceTo(ends[1])); this.group.add(m);
    };
    for (const [s] of this.track.stage.rows) span(s, 4.7); for (const s of this.track.stage.swings) span(s, 6.6);
    // el poble: cases de pissarra a banda i banda i l'església
    for (let k = 0; k < 20; k++) { const s = -34 + Math.floor(k / 2) * 23 + (k % 2) * 9, sd = k % 2 ? 1 : -1; if (k === 13) this.place('montgarri', s + 6, 17, -0.25, 0.75); else if (k !== 15) this.place('casaLlosa' + (1 + (k * 7 + 3) % 5 % 2), s, sd * (12 + (k * 5) % 3), sd > 0 ? Math.PI : 0, 0.85 + (k * 3 % 4) * 0.07, -0.3); }
    // capçal a la plaça i cable que travessa la pista i puja muntanya amunt
    const h0 = tr.heading(S + 24), A = new THREE.Vector3(), B = new THREE.Vector3(), P = [], cap = this.place('capcal', S + 22, out * 15, Math.PI / 2); P.push(cap.position.clone().setY(cap.position.y - 4.3));
    for (let k = 0; k < 7; k++) { const u = up * (12 + k * 20); if (Math.abs(tr.reach(S + 22, u) - u) > 0.1) break; P.push(this.place('pilona', S + 22, u, Math.PI / 2, 1.15).position.clone()); }
    for (let k = 0; k + 1 < P.length; k++) for (const sd of [-2.4, 2.4]) for (let q = 0; q < 6; q++) {
      const at = (t, o) => { o.lerpVectors(P[k], P[k + 1], t); o.y += (k ? 10.6 : lerp(9, 10.6, t)) - Math.sin(t * Math.PI) * 1.2; o.x += Math.sin(h0) * sd; o.z -= Math.cos(h0) * sd; return o; };
      at(q / 6, A); at((q + 1) / 6, B); const m = new THREE.Mesh(wire, wm); m.position.lerpVectors(A, B, 0.5); m.lookAt(B); m.scale.z = A.distanceTo(B); this.group.add(m);
      if (k && q === 2 + (k % 3) && (k + (sd > 0 ? 1 : 0)) % 2) { const c = chair(S + 22, up * 20, 0, 0.1 * sd, 0.08 * sd); c.position.copy(A); c.position.y -= 4.25; }
    }
    // cadires desades a tocar de la pista, una de caiguda, i les motos dels que han parat a fer la foto
    for (const [d, u, r] of [[-25, 8.8, 0.25], [-20, 9.4, -0.12], [-15, 8.9, 0.1], [17, 9, -0.2], [30, 9.2, 0.3]]) chair(S + d, out * u, 0, r * out); chair(S - 9, out * 11.5, 0.9, 0.5, 1.35);
    const kits = [{ paint: { white: 0xe8a21c, red: 0x1c1c1e }, look: {} }, { paint: { white: 0x2f6cc0, red: 0xf07820 }, look: {} }];
    kits.forEach((k, n) => { const b = makeBike(k); b.rider.visible = false; for (const d of n ? [6] : [2]) { tr.pos(S + d, out * 9.6, b.root.position); b.root.rotation.set(0, -tr.heading(S + d) + out * 0.9, 0.16); this.group.add(b.root); } b.root.traverse((m) => { if (m.geometry) this.own.push(m.geometry); }); });
    this.people(S - 4, S + 16, 7, 11, out);
  }
  // Túnel excavat a la roca de s=a a s=b. En una galeria, la banda de la timba queda oberta i s'aguanta amb pilars
  tunnel(a, b, K = 1, kind = null) {
    const tr = this.track, gal = kind === 'galeria', out = gal && tr.tilt((a + b) / 2, 1) >= 0 ? -1 : 1, Y = K < 1 ? 0.88 : 1, s0 = a - 3, s1 = b + 3, n = Math.round((s1 - s0) / 1.5), r = rng(a);
    const mesh3 = (rows, tint, mat) => { // rows(s, j) -> [[u, y], ...]
      const p = [], c = [], ix = []; let w = 0;
      for (let j = 0; j <= n; j++) { const s = s0 + j * 1.5, L = rows(s, j); w = L.length; L.forEach(([u, y], k) => { tr.pos(s, u, _p); p.push(_p.x, _p.y + y, _p.z); const q = tint(s, u, y, k); c.push(q.r, q.g, q.b); }); if (j < n) for (let k = 0; k < w - 1; k++) { const i = j * w + k, d = i + w; ix.push(i, i + 1, d, i + 1, d + 1, d); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(p.length / 3 * 2).fill(0.5), 2)); g.setIndex(ix); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; this.group.add(m); this.own.push(g); return m;
    };
    const rock = this.rockMat ||= new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), dark = this.vaultMat ||= new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); this.own.push(rock, dark);
    const pal = PAL[this.name], top = (s, u) => 11.2 + noise(s * 0.2, u * 0.2) * 1.8 - Math.max(0, Math.abs(u) - 4) * 0.45;
    // volta per dins: fosca al mig i més clara a les boques
    const ARC = Array.from({ length: 13 }, (_, k) => { const t = k / 12 * Math.PI; return [-Math.cos(t) * 5.6 * K, (3.4 + Math.sin(t) * 3.9) * Y]; }), full = [[-5.6 * K, -0.3], [-5.7 * K, 1.6], ...ARC, [5.7 * K, 1.6], [5.6 * K, -0.3]];
    const prof = gal ? (out > 0 ? full.slice(0, 11).concat([[6.6, 6.6]]) : [[-6.6, 6.6], ...full.slice(6)]) : full;
    mesh3((s) => prof.map(([u, y]) => { const q = (noise(s * 0.7 + 3, u * 0.9 + y * 0.8) - 0.5) * 0.7; return [u + Math.sign(u) * Math.max(0, q), y + (y > 3 ? Math.max(-0.1, q) : 0)]; }), (s, u, y) => {
      const e = Math.min(s - s0, s1 - s), l = (gal ? 0.55 : 0.2) + 0.65 * Math.exp(-e / 7), q = 0.75 + noise(s * 1.3, u * 2 + y * 1.7) * 0.5, lamp = gal ? 0 : 0.42 * Math.exp(-(((((s - s0) % 15) - 7.5) / 3) ** 2)) * smooth((y - 1) / 5);
      return _c.setRGB((0.17 * l + lamp * 0.3) * q, (0.15 * l + lamp * 0.2) * q, (0.135 * l + lamp * 0.1) * q);
    }, dark);
    // sostre: la muntanya per sobre
    const ue = gal ? 6.9 : 12.5, list = gal ? (out > 0 ? [-12.5, -9, -5, 0, 4, ue, ue] : [-ue, -ue, -4, 0, 5, 9, 12.5]) : [-13.2, -12.5, -8, -3, 3, 8, 12.5, 13.2], lip = (k) => (gal ? (out > 0 ? k === 6 : k === 0) : k === 0 || k === list.length - 1);
    mesh3((s) => list.map((u, k) => [u, lip(k) ? (gal ? 6.5 : -9) : top(s, u) + (Math.abs(u) < 6 ? 0.9 : 0)]), (s, u, y, k) => { const v = noise(s * 0.3, u * 0.3); return lip(k) || Math.abs(u) > 11 ? _c.copy(pal[4]).lerp(pal[5], v) : _c.copy(pal[0]).lerp(pal[3], v); }, rock);
    // boques: roca irregular i un arc de pedra picada
    const face = (s, sgn) => {
      const p = [], c = [], M = 6, O = prof.map(([u, y], k) => {
        const ang = Math.PI * k / (prof.length - 1), x = clamp(-Math.cos(ang) * 17, gal && out < 0 ? -ue : -12.9, gal && out > 0 ? ue : 12.9);
        const open = gal && x * out > 5; return [x, open ? 7.4 : y < 0 ? -7 : Math.min(top(s, x) + 0.9, 2 + Math.sin(ang) * 14)];
      });
      const at = (k, m) => { const P = prof[k], Q = O[k], t = m / M, e = Math.sin(t * Math.PI) * (0.5 + noise(k * 1.7 + s, m * 1.3) * 1.5); tr.pos(s - sgn * e, lerp(P[0], Q[0], t), _p); return [_p.x, _p.y + lerp(P[1], Q[1], t), _p.z]; };
      for (let k = 0; k < prof.length - 1; k++) for (let m = 0; m < M; m++) {
        const A = at(k, m), B = at(k + 1, m), C = at(k + 1, m + 1), D = at(k, m + 1), v = rnd01(k, m, s); _c.copy(pal[5]).lerp(pal[4], v).multiplyScalar(0.8 + rnd01(m, k, s) * 0.45);
        for (const e of [A, B, C, A, C, D]) { p.push(...e); c.push(_c.r, _c.g, _c.b); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, rock); m.castShadow = m.receiveShadow = true; this.group.add(m); this.own.push(g);
      const bg = this.stoneGeo ||= new THREE.BoxGeometry(0.95, 0.9, 1.1), h = tr.heading(s); this.own.push(bg);
      const ring = []; for (let k = 0; k < 19; k++) { const a = k / 18 * Math.PI; ring.push([-Math.cos(a) * (5.6 * K + 0.35), (3.4 + Math.sin(a) * 3.9) * Y + Math.sin(a) * 0.35, a]); } for (const y of [0.3, 1.2, 2.1]) ring.push([-5.6 * K - 0.35, y, 0], [5.6 * K + 0.35, y, 0]);
      const R = ring.filter(([u, y]) => !gal || u * out < 5), im = new THREE.InstancedMesh(bg, this.stoneMat ||= new THREE.MeshLambertMaterial({ color: 0xffffff }), R.length); this.own.push(this.stoneMat, im);
      R.forEach(([u, y, a], k) => { tr.pos(s - sgn * 0.35, u, _p); _p.y += y; _q.setFromEuler(_e.set(0, -h, 0)); _q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -a)); im.setMatrixAt(k, _m.compose(_p, _q, _s.setScalar(0.94 + rnd01(k, 1, s) * 0.12))); im.setColorAt(k, _c.setHex([0x9a9286, 0x857d72, 0xaba294, 0x8f877a][Math.floor(rnd01(k, 2, s) * 4)])); });
      im.castShadow = true; im.computeBoundingSphere(); this.group.add(im);
    };
    face(s0 - 0.05, 1); face(s1 + 0.05, -1);
    // ombra a terra, perquè a dins sigui fosc
    const sh = { p: [], c: [], ix: [] }; for (let j = 0; j <= n; j++) { const s = s0 + j * 1.5, e = Math.min(s - s0, s1 - s), al = (gal ? 0.18 : 0.66) * smooth(e / 12); for (const u of [-5.8 * K, 5.8 * K]) { tr.pos(s, u, _p); sh.p.push(_p.x, _p.y + 0.035, _p.z); sh.c.push(0.02, 0.02, 0.025, al); } if (j < n) { const i = j * 2; sh.ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); } }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sh.p, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sh.c, 4)); sg.setIndex(sh.ix); const sm = this.shadeMat ||= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }); this.group.add(new THREE.Mesh(sg, sm)); this.own.push(sg, sm);
    if (gal) for (let s = a + 3; s < b; s += 10.5) this.pillar(s, out * 6.1, r); else for (let s = s0 + 7.5; s < s1; s += 15) { const g = this.bulbGeo ||= new THREE.BoxGeometry(0.5, 0.16, 0.9), m = new THREE.Mesh(g, this.bulbMat ||= new THREE.MeshBasicMaterial({ color: 0xffd890 })); tr.pos(s, 0, m.position); m.position.y += 7 * Y; m.rotation.y = -tr.heading(s); this.group.add(m); this.own.push(g, this.bulbMat); }
  }
  pillar(s, u, r) {
    const g = new THREE.BoxGeometry(1, 9.5, 1.5, 1, 4, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (noise(p.getY(i) * 0.9 + s, p.getX(i) + p.getZ(i)) - 0.4) * 0.6; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, this.pilMat ||= new THREE.MeshLambertMaterial({ color: 0x7c7064, flatShading: true })); this.track.pos(s, u, m.position); m.position.y += 2.2; m.rotation.y = -this.track.heading(s) + (r() - 0.5) * 0.3; m.castShadow = true; this.group.add(m); this.own.push(g, this.pilMat);
  }

  // Gual: el torrent travessa la pista i omple el sot
  ford(f) {
    const tr = this.track, p = [], t = [], ix = [], y0 = tr.elevation(f); this.waterMat ||= this.riverMaterial();
    for (let j = 0; j <= 24; j++) {
      const u = -10 + j * 1.5, w = Math.abs(u) < 7 ? 10 : 10 - Math.min(6.5, (Math.abs(u) - 7) * 1.6), y = y0 + tr.ground(f, u) + 0.36;
      for (const d of [-w, w]) { tr.pos(f + d, u, _p); p.push(_p.x, y, _p.z); t.push(d > 0 ? 1.4 : 0, -j * 0.16); }
      if (j < 24) { const a = j * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.waterMat); m.receiveShadow = true; this.group.add(m); this.own.push(g); this.waterfall(f);
    for (const [d, u, k] of [[-11, -7.5, 0.7], [11, -8, 1], [-10, 7.4, 0.8], [10, 7, 0.6], [3, 9, 0.7]]) this.place('rocaGris', f + d, u, d, k);
  }

  // La furgoneta del cim, amb les enganxines als costats i al darrere
  kombi(s, u, rot, scale) {
    const m = this.place('kombi', s, u, rot, scale); m.rotation.z = 0.05;
    for (const [sd, seed] of [[-1, 77], [1, 4242]]) {
      const tex = stickerTexture(seed), mat = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, transparent: true }), geo = new THREE.PlaneGeometry(sd > 0 ? 1.6 : 3.7, 0.7), q = new THREE.Mesh(geo, mat);
      if (sd > 0) { geo.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * 0.43; }); }
      q.position.set(sd * 0.92, 0.82, sd > 0 ? 1.2 : 0); q.rotation.y = sd * Math.PI / 2; m.add(q); this.own.push(tex, mat, geo);
    }
    return m;
  }

  // Carrer de cases a banda i banda, amb les finestres enceses si és de nit
  street(names, n, u = 11.5) {
    const L = this.track.length;
    for (let i = 0; i < n; i++) for (const sd of [-1, 1]) {
      const s = L + 24 + i * 11.5, rot = sd > 0 ? Math.PI : 0;
      this.place(names[(i + (sd > 0 ? 1 : 0)) % names.length], s, sd * u, rot);
      if (this.t.night && (i + sd) % 3) this.place('llums', s, sd * u, rot).material = glowBasic;
    }
  }

  buildFinish() {
    const L = this.track.length, W = '#ffffff';
    const sign = (t, bg, fg = W, ac = W, s = L) => this.banner(s, t, bg, fg, ac);
    switch (this.track.stage.finish) {
      case 'pla':
        sign('EL PLA DE SANTA MARIA', '#8a1c1c', '#ffe9b8', '#f0b830'); this.street(['casa1', 'casa3', 'casa2'], 6);
        this.place('xemeneia', L + 70, -36, 1.2); this.place('esglesia', L + 135, 0, 0, 0.8); this.people(L - 30, L + 60, 26, 5.8); break;
      case 'montblanc':
        this.place('porta', L + 6, 0); this.street(['casa1', 'casa2', 'casa3'], 7); this.place('esglesia', L + 150, 0);
        for (const x of [-15, 15]) this.place('xiprer', L + 122, x, 0, 1.2);
        this.people(L - 30, L - 4, 10, 6); this.people(L + 20, L + 110, 26, 5.6); sign('VILA DE MONTBLANC', '#8a1c1c', '#ffe9b8', '#f0b830', L - 34); break;
      case 'poboleda':
        sign('POBOLEDA', '#4a1c34', '#f6dcc0', '#c0a050'); this.street(['casa3', 'casa2', 'casa1'], 7, 11); this.place('esglesia', L + 140, 0, 0, 1.3); this.people(L - 20, L + 80, 30, 5.8); break;
      case 'cartoixa':
        sign('SCALA DEI', '#4a1c34', '#f6dcc0', '#c0a050'); this.place('cartoixa', L + 62, 0); this.place('cartoixa', L + 120, 0, 0, 1.15);
        for (let i = 0; i < 6; i++) this.place('xiprer', L + 16 + i * 8, i % 2 ? 9.5 : -9.5, 0, 1.1);
        this.place('casa1', L + 88, -18); this.place('casa3', L + 96, 19, Math.PI); this.people(L - 20, L + 50, 26, 6.2); break;
      case 'montgarri':
        sign('MONTGARRI', '#1f4a34'); this.place('montgarri', L + 104, 15, -0.5); this.place('casaLlosa1', L + 60, -15); this.place('casaLlosa2', L + 88, -17, 0.15); this.people(L - 20, L + 60, 22, 6.2);
        for (let i = 0; i < 6; i++) this.place('fir', L + 20 + i * 24, i % 2 ? -34 : 30 + i, i, 1 + (i % 3) * 0.2); break;
      case 'bonaigua':
        sign('PORT DE LA BONAIGUA 2.072 m', '#0f4c8a'); this.place('refugi', L + 48, -17, 0); this.place('refugi', L + 92, -19, 0.12, 0.85); this.people(L - 24, L + 70, 24, 6.4);
        for (let i = 0; i < 6; i++) this.place('firSnow', L + 20 + i * 24, i % 2 ? -34 : 15 + i, i, 1 + (i % 3) * 0.2); break;
      case 'tor':
        sign('TOR', '#17181c', '#ffd870', '#c79a3a'); this.street(['casaLlosa1', 'casaLlosa2'], 7, 11.5); this.place('montgarri', L + 140, 10, -0.2, 0.7); this.people(L + 20, L + 90, 12, 5.8); break;
      case 'lilla':
        sign('LILLA', '#8a1c1c', '#ffe9b8', '#f0b830'); this.people(L - 70, L + 40, 30, 6.2); break;
      case 'mainera':
        sign('PAS DE LA MAINERA', '#6a3c1c', '#ffe9b8', '#f0b830'); this.people(L - 20, L + 56, 22, 6.2);
        for (const [q, u, n] of [[24, -10, 'tot1'], [34, -10.5, 'tot3'], [46, 11, 'tot2']]) this.parked(n, L + q, u); for (let i = 0; i < 8; i++) this.place('rocaPissarra', L + 8 + i * 12, i % 2 ? -13 - i : 13 + i, i, 0.6 + (i % 4) * 0.4); break;
      case 'monegros':
        sign('TOZAL DE LA COBETA', '#7a3c1c', '#ffe9b8', '#f0b830'); this.place('cobeta', L + 74, 25, 0.6, 1.25); this.people(L - 20, L + 56, 24, 6.2);
        for (const [q, u, n] of [[24, -10, 'tot1'], [34, -10.5, 'tot3'], [44, 11, 'tot2']]) this.parked(n, L + q, u); this.place('tossal1', L + 130, -52, 1); this.place('tossal2', L + 170, 22, 2); break;
      case 'xerta': {
        const sd = -this.track.river(L).sd; sign('XERTA', '#1f5a3a', '#ffffff', '#f0c030'); this.place('baixador1', L + 34, sd * 18, sd > 0 ? Math.PI : 0); this.post(L + 14, sd * 8, ['XERTA'], 2.6, 0.95, '#f4efe0', '#17427c', 2.3, 22); this.people(L - 24, L + 60, 26, 6.2);
        for (const [q, u, n] of [[62, 13, 'casa2'], [78, 14, 'casa1'], [96, 13, 'casa3']]) this.place(n, L + q, sd * u, sd > 0 ? Math.PI : 0); this.place('esglesia', L + 122, sd * 16); break;
      }
      case 'bruc':
        sign('COLL DEL BRUC', '#8a1c1c', '#ffe9b8', '#f0b830'); this.place('timbaler', L + 34, -9.5, 0.5, 1.5); this.people(L - 24, L + 64, 26, 6.2);
        this.place('casa1', L + 62, -17); this.place('casa3', L + 78, 17, Math.PI); this.place('casa2', L + 96, -18);
        for (let i = 0; i < 6; i++) this.place('pi', L + 18 + i * 20, i % 2 ? -26 - i : 15 + i, i, 1 + (i % 3) * 0.2); break;
      default:
        sign('PIC NEGRE', '#1a3a9c', '#ffffff', '#f8d020'); this.place('cim', L + 124, 0, 0.3, 1.7); this.kombi(L + 70, -6.4, -2.3, 1.2); this.people(L - 10, L + 64, 18, 6);
        for (let i = 0; i < 12; i++) this.place('rocaGris', L + 10 + i * 9, i % 2 ? -9 - i : 10 + i, i, 0.8 + (i % 4) * 0.5);
    }
  }

  // ── TROSSOS DE CIRCUIT ─────────────────────────────
  buildChunk(i) {
    const s0 = i * CH, rows = CH / ROW, tr = this.track, W = LATS.length;
    const chunk = { group: new THREE.Group(), geos: [], inst: [], solids: [], s: s0 };
    const pos = [], cs = [], uv = [], idx = [], pal = PAL[this.name], snow = this.t.snow;
    for (let j = 0; j <= rows; j++) {
      const s = s0 + j * ROW, y = tr.elevation(s), climb = clamp(s / tr.length, 0, 1);
      for (let k = 0; k < W; k++) {
        const u = this.latAt(s, k), h = tr.ground(s, u);
        tr.pos(s, u, _p); pos.push(_p.x, y + h - 0.07, _p.z); uv.push(u / 5, s / 5);
        const n = noise(s * 0.05 + 11, u * 0.06), n2 = noise(s * 0.21, u * 0.23 + 5);
        if (this.mtn) {
          _c.copy(pal[0]).lerp(pal[1], n).lerp(pal[2], n2 * 0.5).lerp(pal[3], climb * 0.6);
          _c.lerp(pal[n2 > 0.5 ? 5 : 4], smooth((Math.abs(h) - 9 - n * 14) / 8) * 0.85);
          if (snow) _c.lerp(pal[6], smooth((climb - snow + (n2 - 0.5) * 0.3) / 0.22) * (Math.abs(u) < 7 ? 0.75 : 1));
        } else if (tr.side) {
          // prats d'alta muntanya, bosc fosc a baix i pissarra on el camí està tallat
          const au = Math.abs(u), e = au < 12 ? 1 : Math.abs(tr.ground(s, u + Math.sign(u) * 3) - h) / 3;
          if (tr.wood(s, u)) _c.copy(pal[2]).lerp(pal[6], n2); else _c.copy(pal[0]).lerp(pal[1], n).lerp(pal[3], clamp(climb * 0.55 + (n2 - 0.4) * 0.5, 0, 0.8));
          const rock = au < 5.4 ? 0.9 : au < 12 ? smooth((Math.abs(h) - 0.7) / 1.4) : smooth((e - 0.95 + (n - 0.5) * 0.5) / 0.35);
          _c.lerp(_c2.copy(pal[4]).lerp(pal[5], n2), rock * 0.92);
        } else if (tr.ponts) {
          // bosc i matolls; roca clara on el pendent és fort, i graves vora l'aigua
          const au = Math.abs(u), e = Math.abs(tr.ground(s, u + (u > 0 ? 3 : -3)) - h) / 3, R = tr.river(s);
          _c.copy(pal[0]).lerp(pal[1], n).lerp(pal[2], n2 * 0.7).lerp(pal[3], smooth((noise(s * 0.02, u * 0.02 + 70) - 0.5) * 4) * 0.7);
          _c.lerp(_c2.copy(pal[4]).lerp(pal[5], n2).lerp(pal[6], smooth((n - 0.55) * 4) * 0.6), Math.max(smooth((e - 0.62) / 0.4), tr.tunnelAt(s) && au < 12 ? 0.7 : 0, smooth((R.w * 1.8 - Math.abs(u - R.u)) / 4) * 0.7) * 0.95);
        } else if (tr.real) {
          // bosc, camps i marges tal com són
          if (tr.wood(s, u)) _c.copy(pal[0]).lerp(pal[2], n2).lerp(pal[1], n * 0.4);
          else _c.copy(pal[3]).lerp(pal[noise(s * 0.012, u * 0.016 + 9) > 0.5 ? 4 : 1], n * 0.8).lerp(pal[6], n2 * 0.35);
          if (Math.abs(u) < 10) _c.lerp(pal[5], 0.35);
        } else if (this.name === 'priorat') _c.copy(pal[0]).lerp(pal[1], n).lerp(pal[2], n2 * 0.6).lerp(pal[3], tr.vineyard(s, u) ? 0 : 0.65).lerp(pal[4], smooth((noise(s * 0.03, u * 0.05 + 30) - 0.6) * 5) * 0.6);
        else if (tr.vineyard(s, u) && Math.abs(u) > 9) _c.copy(pal[4]).lerp(pal[2], n2 * 0.6);
        else if (this.name === 'monegros') { _c.copy(pal[0]).lerp(pal[1], n).lerp(pal[2], n2 * 0.6); const y = Math.abs(h); if (y > 3) _c.lerp(pal[3 + Math.floor(y / 1.7) % 4], 0.65); }
        else _c.copy(pal[0]).lerp(pal[1], n).lerp(pal[2], n2 * 0.7).lerp(pal[3], smooth((noise(s * 0.02, u * 0.02 + 70) - 0.5) * 4) * 0.8);
        cs.push(_c.r, _c.g, _c.b);
        if (j < rows && k < W - 1) { const a = j * W + k; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
      }
    }
    const add = (p, c, t, ix, mat) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      if (c) g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      if (t) g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
      g.setIndex(ix); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true;
      chunk.group.add(m); chunk.geos.push(g);
      return m;
    };
    add(pos, cs, uv, idx, this.groundMat);

    const strip = (list, vs, mat, height) => {
      const p = [], t = [], ix = [], n = rows * 2, w = list.n || list.length;
      for (let j = 0; j <= n; j++) {
        const s = s0 + j * ROW / 2;
        (typeof list === 'function' ? list(s) : list).forEach((u, k) => { tr.pos(s, u, _p); p.push(_p.x, _p.y + (height ? height[k] : 0), _p.z); t.push(k / (w - 1), s / vs); });
        if (j < n) for (let k = 0; k < w - 1; k++) { const a = j * w + k, b = a + w; ix.push(a, a + 1, b, a + 1, b + 1, b); }
      }
      return add(p, null, t, ix, mat);
    };
    if (tr.zones) {
      const kind = tr.zone(s0 + 30).kind, edge = (s, sd) => sd * (tr.road(s) + (kind === 'sendero' ? (noise(s * 0.22, sd * 7 + 20) - 0.5) * 0.7 : 0)), line = (s) => [edge(s, -1), 0, edge(s, 1)];
      line.n = 3; strip(line, 9, this.roads[kind]);
    } else if (tr.stage.wide) { const f = (s) => [-tr.road(s), 0, tr.road(s)]; f.n = 3; strip(f, 9, this.roadMat); } else strip([-ROAD, 0, ROAD], 9, this.roadMat);
    const rail = tr.wall(s0 + 30, 1);
    for (const sd of [1, -1]) if (s0 < tr.length && tr.wall(s0 + 30, sd) === 'metall') { strip([5.75 * sd, 5.68 * sd, 5.75 * sd], 1, this.railMat, [0.5, 0.65, 0.8]); this.posts(chunk, s0, sd); }
    if (s0 < tr.length && rail === 'pedra') strip([5.6, 5.6, 6.05, 6.05], 1.5, this.railMat, [-0.3, 0.72, 0.72, -0.6]);
    if (this.name === 'bosc') { this.waterMat ||= this.riverMaterial(); strip([15, 21, 28], 14, this.waterMat, [-2.55, -2.5, -2.55]); }

    this.scatter(chunk, i);
    this.grass(chunk, s0, i);
    this.group.add(chunk.group);
    this.chunks.set(i, chunk);
  }

  latAt(s, k) { return this.track.reach(s, LATS[k] + (Math.abs(LATS[k]) > 8 ? (noise(s * 0.3, k * 3) - 0.5) * 2.5 : 0)); }

  // Alçada de la malla del terreny respecte a la calçada, per poder-hi circular per sobre
  height(s, u) {
    const road = this.track.road(s); if (Math.abs(u) <= road || (Math.abs(u) < 4.2 && this.track.pontAt(s))) return 0;
    const row = (r) => {
      let k = 0; while (k < LATS.length - 2 && this.latAt(r, k + 1) < u) k++;
      const a = this.latAt(r, k), b = this.latAt(r, k + 1), f = clamp((u - a) / (b - a || 1), 0, 1);
      return lerp(this.track.ground(r, a), this.track.ground(r, b), f);
    };
    const s0 = Math.floor(s / ROW) * ROW, h = lerp(row(s0), row(s0 + ROW), (s - s0) / ROW) - 0.05;
    return h * smooth((Math.abs(u) - road) / 0.8);
  }

  // Objectes del paisatge que toca la moto
  touch(s, u, y) {
    for (const i of [Math.floor(s / CH), Math.floor((s + 1) / CH)]) for (const o of this.chunks.get(i)?.solids || []) {
      if (o.off || y > o.h || Math.abs(o.s - s) > o.rs || Math.abs(o.u - u) > o.r + 0.28) continue;
      o.off = true; return o;
    }
    return null;
  }
  mend() { for (const [o, m] of this.flat || []) { o.off = false; o.im.setMatrixAt(o.k, m); o.im.instanceMatrix.needsUpdate = true; } this.flat = []; }
  flatten(o) { const m = new THREE.Matrix4(); o.im.getMatrixAt(o.k, m); (this.flat ||= []).push([o, m]); o.im.setMatrixAt(o.k, _m.makeScale(0, 0, 0)); o.im.instanceMatrix.needsUpdate = true; }

  // Herba amb vent a banda i banda del camí
  grass(chunk, s0, i) {
    const tr = this.track, r = rng(i * 331 + 5), climb = s0 / tr.length, [count, ...tint] = this.t.grass, n = Math.round(count * (this.t.snow ? 1 - smooth((climb - this.t.snow + 0.07) / 0.25) : 1));
    if (!n || s0 > tr.length + 20) return;
    if (!this.grassGeo) {
      const p = [], c = [], nn = [];
      for (let b = 0; b < 5; b++) {
        const a = b * 1.26, x = Math.cos(a) * 0.13, z = Math.sin(a) * 0.13, h = 0.3 + (b % 3) * 0.12, w = 0.05, dx = Math.sin(a) * w, dz = Math.cos(a) * w;
        p.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x * 1.9, h, z * 1.9); c.push(0.55, 0.55, 0.55, 0.55, 0.55, 0.55, 1.15, 1.15, 1.15); nn.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      }
      const g = this.grassGeo = new THREE.BufferGeometry();
      for (const [k, v] of [['position', p], ['color', c], ['normal', nn]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3));
      this.wind = { value: 0 };
      this.grassMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      this.grassMat.onBeforeCompile = (sh) => {
        sh.uniforms.wind = this.wind;
        sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
        sh.vertexShader = 'uniform float wind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          float gw = wind * 2.6 + instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.22;
          transformed.x += (sin(gw) + sin(gw * 2.7) * 0.4) * position.y * 0.32;`);
      };
      this.own.push(g, this.grassMat);
    }
    const im = new THREE.InstancedMesh(this.grassGeo, this.grassMat, n);
    for (let k = 0; k < n; k++) {
      const sd = r() < 0.5 ? -1 : 1, far = r() ** 2.2 * 17 + (tr.side ? 1.6 : 0), s = s0 + r() * CH, u = sd * (tr.road(s) + 0.35 + far);
      tr.pos(s, u, _p); _p.y += this.height(s, u);
      im.setMatrixAt(k, _m.compose(_p, _q.setFromEuler(_e.set(0, r() * 6.28, 0)), _s.set(1, 1, 1).multiplyScalar((tr.tunnels && tr.tunnelAt(s)) || tr.pontAt(s, 5) ? 0 : 0.7 + r() * 0.9)));
      im.setColorAt(k, _c.setHex(tint[Math.floor(r() * 4)]));
    }
    im.receiveShadow = true; im.userData.noShadow = true;
    chunk.group.add(im); chunk.inst.push(im);
  }

  // Cascada que baixa per la muntanya fins a la cuneta
  waterfall(s) {
    const tr = this.track, p = [], t = [], ix = [], n = 40, r = rng(3);
    if (!this.fallMat) {
      const tex = canvasTexture(16, 64, (g, w, h) => {
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { g.fillStyle = ['#e4eef4', '#a9cde0', '#78aecb', '#4f8fb4'][Math.floor(r() * 4)]; g.fillRect(x, y, 1, 1 + r() * 5); }
      });
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      this.fallMat = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }); this.own.push(tex, this.fallMat);
    }
    for (let j = 0; j <= n; j++) {
      const u = -7.4 - j * 1.9, c = s + Math.sin(j * 0.5) * 1.6, w = 2.5 - j * 0.03 + Math.sin(j * 1.7) * 0.45;
      for (const d of [-w, w]) { tr.pos(c + d, u, _p); p.push(_p.x, _p.y + Math.max(this.height(c + d, u), this.height(c, u), this.height(c + d, u - 1), this.height(c + d, u + 1)) + 0.35, _p.z); t.push(d > 0 ? 1 : 0, j * 0.2); }
      if (j < n) { const a = j * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals();
    this.group.add(new THREE.Mesh(g, this.fallMat)); this.own.push(g);
    for (let k = 0; k < 16; k++) this.place('rocaGris', s + (k % 2 ? 1 : -1) * (3 + r() * 1.4), -8 - k * 3.4, r() * 6, 0.7 + r() * 0.9, -0.2);
  }

  riverMaterial() {
    const r = rng(8), tex = canvasTexture(48, 64, (g, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { g.fillStyle = ['#3f7f94', '#4a90a4', '#5aa2b4', '#4a90a4', '#a8d4dc'][Math.floor(r() ** 1.4 * 5)]; g.fillRect(x, y, 1, 1 + r() * 4); } });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshPhongMaterial({ map: tex, specular: 0x8a9aa0, shininess: 60, side: THREE.DoubleSide }); this.own.push(tex, m); return m;
  }

  posts(chunk, s0, sd = 1) {
    const g = this.postGeo ||= new THREE.BoxGeometry(0.12, 1.1, 0.16), im = new THREE.InstancedMesh(g, this.railMat, CH / 4);
    for (let k = 0; k < CH / 4; k++) {
      this.track.pos(s0 + k * 4, 5.82 * sd, _p); _p.y += 0.2;
      im.setMatrixAt(k, _m.compose(_p, _q.setFromEuler(_e.set(0, -this.track.heading(s0 + k * 4), 0)), _s.setScalar(1)));
    }
    chunk.group.add(im); chunk.inst.push(im);
  }

  scatter(chunk, i) {
    const tr = this.track, r = rng(i * 7919 + 13), s0 = i * CH, lists = {}, L = tr.length;
    const put = (name, s, u, sc = 1, rot = r() * 6.28, dy) => Math.abs(tr.reach(s, u) - u) < 0.01 && (lists[name] ||= []).push(dy ? [s, u, sc, rot, dy] : [s, u, sc, rot]);
    const side = () => (r() < 0.5 ? -1 : 1), away = (min, max) => min + (max - min) * r() ** 1.6;
    const town = s0 + CH > L - 20;
    if (tr.side) {
      // avets on hi ha bosc de debò; més amunt, prat, pissarra i flors
      const clear = (s, u) => !tr.tunnelAt(s - 4) && !tr.tunnelAt(s + 4) || Math.abs(u) > 20, ok = (n, s, u, k, q) => clear(s, u) && !(Math.abs(s - tr.real.est) < 48 && Math.abs(u) < 34) && put(n, s, u, k, undefined, q), alt = s0 / L;
      if (!town) for (let k = 0; k < 46; k++) { const s = s0 + r() * CH, u = side() * away(10.5, 120); if (tr.wood(s, u) ? r() < 0.85 : r() < 0.10 * (1 - alt * 1.3)) ok(r() < 0.85 ? 'fir' : 'pi', s, u, 0.6 + r() * 0.65); }
      for (let k = 0; k < 14; k++) { const s = s0 + r() * CH, u = side() * away(8.4, 70), z = 0.25 + r() * r() * 1.7; ok('rocaPissarra', s, u, z, -0.55 * z); }
      for (let k = 0; k < 10; k++) ok(r() < 0.6 ? 'flor' : 'mata', s0 + r() * CH, side() * away(8, 30), 0.4 + r() * 0.5, -0.3);
      for (const [x, z, size, ang, hs] of tr.real.houses) if (Math.floor(hs / CH) === i && hs > 240 && Math.abs(hs - tr.real.est) > 60) {
        tr.pos(hs, 0, _p); const h = tr.heading(hs), dx = x - _p.x, dz = z - _p.z, u = dx * Math.cos(h) + dz * Math.sin(h), s = hs + dx * Math.sin(h) - dz * Math.cos(h), t = 'casaLlosa' + (1 + Math.abs(size + hs) % 2), w = Math.sign(u) * Math.max(Math.abs(u), 12.5);
        for (const l of Object.values(lists)) for (let k = l.length - 1; k >= 0; k--) if (Math.abs(l[k][0] - s) < 9 && Math.abs(l[k][1] - w) < 9) l.splice(k, 1);
        (lists[t] ||= []).push([s, w, clamp(size / 11, 0.8, 1.15), w > 0 ? Math.PI : 0, -0.8]);
      }
    } else if (tr.real) {
      // pins on hi ha bosc de debò; a la resta, vinyes, oliveres i marges
      for (let k = 0; k < 56; k++) { const s = s0 + r() * CH, u = side() * away(9.5, 98), w = tr.wood(s, u); if (w) put(r() < 0.8 ? 'pi' : 'olivera', s, u, 0.7 + r() * 0.65); else if (r() < 0.07 && Math.abs(u) > 13) put(r() < 0.7 ? 'olivera' : 'xiprer', s, u, 0.6 + r() * 0.4); }
      const flat = (sd) => [5, 30, 55].every((q) => !tr.wood(s0 + q, sd * 20) && !tr.wood(s0 + q, sd * 36) && Math.abs(tr.ground(s0 + q, sd * 45) - tr.ground(s0 + q, sd * 18)) < 5);
      for (const sd of [-1, 1]) if (noise(i * 0.7, sd * 5 + 9) > 0.42 && flat(sd) && !tr.wall(s0 + 30, sd) && s0 > 0) for (let u = 17; u < 52; u += 4.6) for (let q = 1; q < CH; q += 3.3) if (!tr.wood(s0 + q, sd * u) && !tr.wood(s0 + q, sd * (u + 9))) put('vinya', s0 + q, sd * u, 0.95, null);
      for (let k = 0; k < 16; k++) put('mata', s0 + r() * CH, side() * away(6.9, 40), 0.4 + r() * 0.7);
      for (let k = 0; k < 5; k++) put('rocaGris', s0 + r() * CH, side() * away(7.4, 50), 0.25 + r() * r() * 1.1);
      for (const [x, z, size, ang, hs] of tr.real.houses) if (Math.floor(hs / CH) === i) {
        tr.pos(hs, 0, _p); const h = tr.heading(hs), dx = x - _p.x, dz = z - _p.z, u = dx * Math.cos(h) + dz * Math.sin(h), t = 'casa' + (1 + (size + hs) % 3), s = hs + dx * Math.sin(h) - dz * Math.cos(h);
        for (const l of Object.values(lists)) for (let k = l.length - 1; k >= 0; k--) if (Math.abs(l[k][0] - s) < 9 && Math.abs(l[k][1] - u) < 9) l.splice(k, 1);
        (lists[t] ||= []).push([s, u, clamp(size / 11, 0.75, 1.25), h - ang / 100, -0.5]);
      }
    } else if (this.name === 'priorat') {
      if (!town) for (const sd of [-1, 1]) {
        if (tr.vineyard(s0 + 1, sd * 20)) {
          for (let u = 10.5; u < 46; u += 4.6) for (let q = 1; q < CH; q += 3.2) if (r() > 0.05) put('vinyaT', s0 + q, sd * u, 0.92, null);
          if (r() < 0.5) put('olivera', s0 + r() * CH, sd * 9, 0.7);
        } else for (let k = 0; k < 9; k++) put(r() < 0.6 ? 'pi' : 'olivera', s0 + r() * CH, sd * away(9.5, 100), 0.7 + r() * 0.6);
        for (let k = 0; k < 6; k++) put('mata', s0 + r() * CH, sd * away(6.8, 40), 0.4 + r() * 0.7);
        for (let k = 0; k < 3; k++) put('rocaGris', s0 + r() * CH, sd * away(7, 40), 0.2 + r() * r() * 0.8);
        if (r() < 0.3) put('xiprer', s0 + r() * CH, sd * away(9, 40), 0.8);
      }
    } else if (tr.ponts) {
      // pineda als vessants, xops vora el riu i tarongers arribant a Xerta
      const ok = (n, s, u, k, q) => { const R = tr.river(s), E = tr.stage; if (Math.abs(u - R.u) < R.w * 1.35 + 1 || R.P > 0.15 && Math.abs(u) < 16 || tr.halt(s) && u * R.sd < 0 && Math.abs(u) < 28 || ((tr.tunnelAt(s - 5) || tr.tunnelAt(s + 5)) && Math.abs(u) < 14) || (Math.abs(s - E.santuari) < 40 && u * R.sd > 28)) return; put(n, s, u, k, undefined, q); };
      const plain = tr.wild(s0 + 30) < 0.3;
      if (!town) for (let k = 0; k < (plain ? 14 : 46); k++) { const u = side() * away(8.5, 105); ok(plain && s0 > L / 2 ? 'taronger' : r() < 0.82 ? 'pi' : 'olivera', s0 + r() * CH, u, 0.7 + r() * 0.65, -0.3); }
      for (let k = 0; k < 20; k++) ok('mata', s0 + r() * CH, side() * away(5.2, 42), 0.4 + r() * 0.75);
      for (let k = 0; k < 12; k++) { const z = 0.35 + r() * r() * 2.3; ok('rocaPorts', s0 + r() * CH, side() * away(7.6, 46), z, -0.35 * z); }
    } else if (this.name === 'monegros') {
      const st = tr.stage, clear = (s, u) => Math.abs(s - st.tren) > 24 && !(s > st.fest[0] - 20 && s < st.fest[1] + 30 && Math.abs(u) < 48) && !(s > st.cros[0] - 20 && s < st.cros[1] + 10 && Math.abs(u) < 14), ok = (n, s, u, k, q) => clear(s, u) && put(n, s, u, k, undefined, q);
      for (let k = 0; k < 14; k++) ok('mata', s0 + r() * CH, side() * away(6.6, 60), 0.35 + r() * 0.6);
      for (let k = 0; k < 8; k++) { const z = 0.25 + r() * r() * 1.5; ok('rocaSorra', s0 + r() * CH, side() * away(8, 70), z, -0.2 * z); }
      if (!town) { if (r() < 0.6) ok('olivera', s0 + r() * CH, side() * away(11, 60), 0.6 + r() * 0.4); for (const sd of [-1, 1]) if (r() < 0.62) { const s = s0 + r() * CH; if (Math.abs(s - st.tren) > 50) ok('tossal' + (1 + Math.floor(r() * 3)), s, sd * (s > L * 0.8 ? 40 + r() * 60 : 72 + r() * 110), 0.6 + r() * 0.9, -1); } }
    } else if (this.name === 'pic') {
      if (!town) for (let k = 0; k < 26; k++) put('rocaGris', s0 + r() * CH, side() * away(6.6, 80), 0.3 + r() * r() * 2.6);
      if (s0 / L < 0.6) for (let k = 0; k < 8; k++) put('flor', s0 + r() * CH, side() * away(6.6, 20), 0.5 + r() * 0.5);
    } else if (this.name === 'bruc') {
      // pineda i alzinar; al senderó, el bosc s'acosta
      const path = tr.zone(s0 + 30).kind === 'sendero', near = path ? 5.6 : 9;
      if (!town) for (let k = 0; k < (path ? 34 : 22); k++) { const left = r() < 0.62; put(r() < 0.62 ? 'pi' : 'olivera', s0 + r() * CH, left ? -away(near, 95) : away(near + (path ? 1 : 3), 90), 0.75 + r() * 0.6); }
      for (let k = 0; k < (path ? 26 : 12); k++) put('mata', s0 + r() * CH, side() * away(path ? 3.9 : 6.6, 32), 0.4 + r() * 0.7);
      for (let k = 0; k < 9; k++) put('rocaBruc', s0 + r() * CH, r() < 0.7 ? -away(path ? 5 : 7.4, 50) : away(path ? 5.4 : 8, 40), 0.35 + r() * r() * 2);
    } else if (this.name === 'bosc') {
      if (!town) for (let k = 0; k < 40; k++) { const left = r() < 0.66; put('fir', s0 + r() * CH, left ? -away(8.5, 100) : 31 + r() * 60, 0.8 + r() * 0.8); }
      for (let k = 0; k < 8; k++) put('rocaGris', s0 + r() * CH, r() < 0.4 ? -away(7, 40) : 10 + r() * 20, 0.4 + r() * r() * 1.6);
      for (let k = 0; k < 12; k++) put('flor', s0 + r() * CH, side() * away(6.4, 14), 0.5 + r() * 0.6);
    } else if (this.mtn) {
      const climb = s0 / L, trees = town ? 0 : Math.round(lerp(24, this.t.night ? 22 : 9, climb));
      for (let k = 0; k < trees; k++) {
        const left = r() < 0.6;
        put(this.t.snow && climb > 0.55 + r() * 0.2 ? 'firSnow' : 'fir', s0 + r() * CH, left ? -away(10, 120) : away(15, 100), 0.75 + r() * 0.7);
      }
      for (let k = 0; k < 7; k++) put('rocaGris', s0 + r() * CH, r() < 0.7 ? -away(7.4, 60) : away(8, 50), 0.4 + r() * r() * 2);
      if (climb < 0.65) for (let k = 0; k < 14; k++) put('flor', s0 + r() * CH, side() * away(6.6, 22), 0.5 + r() * 0.6);
    } else if (!town) {
      for (const sd of [-1, 1]) {
        if (tr.vineyard(s0 + 1, sd * 20)) {
          for (let u = 11; u < 34; u += 4.4) for (let q = 1; q < CH; q += 3.1) put('vinya', s0 + q, sd * u, 1, null);
          if (r() < 0.6) put('xiprer', s0 + 2, sd * 9.4, 0.8);
          if (r() < 0.35) put('casa' + (1 + Math.floor(r() * 3)), s0 + 30, sd * 56, 1, sd > 0 ? Math.PI : 0);
        } else {
          for (let k = 0; k < 6; k++) put(r() < 0.55 ? 'pi' : 'olivera', s0 + r() * CH, sd * away(9.5, 110), 0.8 + r() * 0.7);
          if (r() < 0.4) for (let k = 0; k < 4; k++) put('xiprer', s0 + 6 + k * 8, sd * 10, 0.65 + r() * 0.3);
        }
        for (let k = 0; k < 9; k++) put('mata', s0 + r() * CH, sd * away(6.3, 30), 0.5 + r() * 0.9);
        for (let k = 0; k < 3; k++) put('roca', s0 + r() * CH, sd * away(6.4, 40), 0.25 + r() * r());
      }
    }
    for (const [name, list] of Object.entries(lists)) {
      const im = new THREE.InstancedMesh(sceneryGeometry(name), voxMat, list.length);
      list.forEach(([s, u, sc, rot, dy = 0], k) => {
        tr.pos(s, u, _p); _p.y += tr.ground(s, u) - 0.1 + dy;
        im.setMatrixAt(k, _m.compose(_p, _q.setFromEuler(_e.set(0, -tr.heading(s) + (rot ?? 0), 0)), _s.setScalar(sc)));
      });
      const hard = { fir: 1.1, firSnow: 1.1, pi: 0.45, olivera: 0.5, xiprer: 0.6 }[name], soft = { vinya: 0.45, vinyaT: 0.45, mata: 0.6, flor: 0.5 }[name];
      list.forEach(([s, u, sc], k) => {
        if (Math.abs(u) > 48) return;
        if (hard) chunk.solids.push({ kind: 'tree', s, u, r: hard * sc, rs: 1, h: 6, im, k });
        else if (soft) chunk.solids.push({ kind: name === 'vinyaT' ? 'vinya' : name, s, u, r: soft * sc, rs: name.startsWith('vinya') ? 1.7 : 0.9, h: 1, im, k });
        else if (name.startsWith('casa')) chunk.solids.push({ kind: 'rock', s, u, r: 3.4 * sc, rs: 4, h: 6, im, k });
        else if (name.startsWith('roca') && sc > 0.35) chunk.solids.push({ kind: 'rock', s, u, r: 0.85 * sc, rs: 0.6 + sc * 0.6, h: sc * 0.9, im, k });
      });
      im.receiveShadow = false;
      chunk.group.add(im); chunk.inst.push(im);
    }

    // panells de corba al costat exterior
    const signs = [];
    for (let s = s0; s < s0 + CH; s += 14) { const k = tr.curvature(s); if (Math.abs(k) > 0.0062 && s > 60 && s < L - 60 && !tr.tunnelAt(s) && !tr.pontAt(s, 4) && !(tr.ponts && tr.wall(s, k > 0 ? -1 : 1)) && !(tr.side && tr.tilt(s, k > 0 ? -1 : 1) > 1.4)) signs.push([s, k]); }
    if (signs.length) {
      const g = this.signGeo ||= new THREE.PlaneGeometry(1.1, 1.1);
      const im = new THREE.InstancedMesh(g, this.signMat, signs.length);
      signs.forEach(([s, k], n) => {
        const u = (k > 0 ? -1 : 1) * (tr.road(s) + 1.9);
        tr.pos(s, u, _p); _p.y += 1.15;
        im.setMatrixAt(n, _m.compose(_p, _q.setFromEuler(_e.set(0, -tr.heading(s), k > 0 ? 0 : Math.PI)), _s.setScalar(1)));
      });
      signs.forEach(([s, k], n) => chunk.solids.push({ kind: 'sign', s, u: (k > 0 ? -1 : 1) * (tr.road(s) + 1.7), r: 0.5, rs: 0.8, h: 1.8, im, k: n }));
      chunk.group.add(im); chunk.inst.push(im);
    }
  }

  update(s, camera, time, ahead) {
    const c = Math.floor(s / CH), a = c - 1, b = c + ahead, lim = Math.floor((this.track.length + 400) / CH);
    let made = 0;
    for (let i = Math.max(-1, a); i <= Math.min(b, lim); i++) if (!this.chunks.has(i) && (made < 1 || i < c + 4)) { this.buildChunk(i); made++; }
    for (const [i, ch] of this.chunks) {
      if (i < a || i > b) this.drop(i, ch);
      else for (const m of ch.inst) m.castShadow = i <= c + 1 && !m.userData.noShadow;
    }
    if (this.near) this.near.value.set(a * CH, (Math.max(...this.chunks.keys()) + 1) * CH);
    this.far.position.copy(camera.position); this.far.position.y -= 14;
    this.clouds.rotation.y = time * 0.0035;
    if (this.wind) this.wind.value = time;
    if (this.fest) this.party(s, time);
    if (this.bats) this.fly(s, time);
    if (this.fallMat) this.fallMat.map.offset.y = time * 1.1;
    if (this.waterMat) this.waterMat.map.offset.y = time * 0.25;
    if (this.glider) { const a = time * 0.05; this.glider.position.set(-150 + Math.sin(a) * 60, 88 + Math.sin(a * 3) * 5, -330 + Math.cos(a) * 40); this.glider.rotation.set(0, Math.sin(a) * 0.5, Math.sin(a * 2) * 0.12); }
    for (const p of this.crowd) p.position.y = p.userData.y + Math.abs(Math.sin(time * p.userData.f + p.userData.p)) * 0.35;
  }
  drop(i, ch) {
    this.group.remove(ch.group);
    ch.geos.forEach((g) => g.dispose()); ch.inst.forEach((m) => m.dispose());
    this.chunks.delete(i);
  }
  dispose() {
    for (const [i, ch] of this.chunks) this.drop(i, ch);
    this.own.forEach((o) => o.dispose()); this.signGeo?.dispose(); this.postGeo?.dispose(); this.clouds.dispose();
    this.scene.remove(this.group, this.far);
  }
}
