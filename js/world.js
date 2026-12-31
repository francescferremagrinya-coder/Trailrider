import * as THREE from '../vendor/three.min.js';
import { ROAD, clamp, lerp, noise, rng, smooth } from './track.js?v=32';
import { canvasTexture, glowBasic, mesh, sceneryGeometry, stickerTexture, voxMat } from './models.js?v=32';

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
const DIRT = { bruc: [172, 112, 74], sendero: [156, 108, 76], camp: [178, 122, 70], bosc: [138, 112, 82], nit: [128, 116, 100], pic: [150, 138, 118] };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();

function pixelNoise(size, lo, hi, seed) {
  const r = rng(seed);
  return canvasTexture(size, size, (g) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const v = Math.floor(lerp(lo, hi, Math.floor(r() * 5) / 4));
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1);
    }
  });
}
function roadTexture(name, dirt) {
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
const raw = (hex) => new THREE.Vector3((hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255);

export class World {
  constructor(scene, track) {
    this.scene = scene; this.track = track; this.t = track.theme; this.name = track.themeName; this.mtn = track.prof === 'alta' || track.prof === 'riu';
    this.group = new THREE.Group(); this.far = new THREE.Group();
    scene.add(this.group, this.far);
    this.chunks = new Map(); this.own = []; this.crowd = [];

    const map = pixelNoise(32, 205, 255, 5); map.wrapS = map.wrapT = THREE.RepeatWrapping;
    this.groundMat = new THREE.MeshLambertMaterial({ vertexColors: true, map, flatShading: true });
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
    const skyline = { pedraforca: 'pedraforca', montsant: 'montsant', montserrat: 'montserrat' }[this.t.far];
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

  people(s0, s1, n, lat) {
    const r = rng(s0 | 0);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, s = lerp(s0, s1, r());
      const m = this.place('gent' + (1 + Math.floor(r() * 3)), s, side * (lat + r() * 1.2), side > 0 ? Math.PI / 2 : -Math.PI / 2);
      m.userData = { y: m.position.y, f: 5 + r() * 4, p: r() * 6 };
      this.crowd.push(m);
    }
  }

  buildStart() {
    this.banner(26, 'TRAILRIDER.CAT', '#111114', '#ffffff', '#d6600f');
    const L = this.track.length, st = this.track.stage;
    if (st.mode !== 'fuga') this.people(4, 40, 12, 6.2);
    if (st.mode === 'crono') for (const k of [1 / 3, 2 / 3]) this.banner(Math.round(L * k), 'CONTROL', '#f0c020', '#111114', '#111114');
    if (this.name === 'port' || this.name === 'bosc') for (const k of [0.22, 0.55]) this.waterfall(L * k);
    if (this.track.zones) { this.banner(1260, 'PISTA FORESTAL', '#5a3c20', '#ffe9b8', '#c79a3a'); this.banner(2280, 'SENDERÓ', '#2f5a30', '#ffffff', '#f0e040'); }
    for (const f of this.track.fords) this.ford(f);
    if (this.name === 'camp') {
      for (const [k, u] of [[0.24, 48], [0.6, -52]]) this.place('xemeneia', L * k, u, u > 0 ? -1.2 : 1.2);
      this.glider = new THREE.Mesh(sceneryGeometry('parapent'), voxMat); this.glider.scale.setScalar(2.2); this.far.add(this.glider);
    }
    if (this.name === 'priorat') for (const [k, u] of [[0.2, -26], [0.5, 24], [0.75, -30]]) this.place('casa' + (1 + (k * 10 | 0) % 3), L * k, u, u > 0 ? Math.PI : 0);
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
        } else if (this.name === 'priorat') _c.copy(pal[0]).lerp(pal[1], n).lerp(pal[2], n2 * 0.6).lerp(pal[3], tr.vineyard(s, u) ? 0 : 0.65).lerp(pal[4], smooth((noise(s * 0.03, u * 0.05 + 30) - 0.6) * 5) * 0.6);
        else if (tr.vineyard(s, u) && Math.abs(u) > 9) _c.copy(pal[4]).lerp(pal[2], n2 * 0.6);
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
    } else strip([-ROAD, 0, ROAD], 9, this.roadMat);
    const rail = tr.rail(s0 + 30);
    if (s0 < tr.length && rail === 'metall') { strip([5.75, 5.68, 5.75], 1, this.railMat, [0.5, 0.65, 0.8]); this.posts(chunk, s0); }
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
    const road = this.track.road(s); if (Math.abs(u) <= road) return 0;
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
      const sd = r() < 0.5 ? -1 : 1, far = r() ** 2.2 * 17, s = s0 + r() * CH, u = sd * (tr.road(s) + 0.35 + far);
      tr.pos(s, u, _p); _p.y += this.height(s, u);
      im.setMatrixAt(k, _m.compose(_p, _q.setFromEuler(_e.set(0, r() * 6.28, 0)), _s.set(1, 1, 1).multiplyScalar(0.7 + r() * 0.9)));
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

  posts(chunk, s0) {
    const g = this.postGeo ||= new THREE.BoxGeometry(0.12, 1.1, 0.16), im = new THREE.InstancedMesh(g, this.railMat, CH / 4);
    for (let k = 0; k < CH / 4; k++) {
      this.track.pos(s0 + k * 4, 5.82, _p); _p.y += 0.2;
      im.setMatrixAt(k, _m.compose(_p, _q.setFromEuler(_e.set(0, -this.track.heading(s0 + k * 4), 0)), _s.setScalar(1)));
    }
    chunk.group.add(im); chunk.inst.push(im);
  }

  scatter(chunk, i) {
    const tr = this.track, r = rng(i * 7919 + 13), s0 = i * CH, lists = {}, L = tr.length;
    const put = (name, s, u, sc = 1, rot = r() * 6.28) => Math.abs(tr.reach(s, u) - u) < 0.01 && (lists[name] ||= []).push([s, u, sc, rot]);
    const side = () => (r() < 0.5 ? -1 : 1), away = (min, max) => min + (max - min) * r() ** 1.6;
    const town = s0 + CH > L - 20;
    if (this.name === 'priorat') {
      if (!town) for (const sd of [-1, 1]) {
        if (tr.vineyard(s0 + 1, sd * 20)) {
          for (let u = 10.5; u < 46; u += 4.6) for (let q = 1; q < CH; q += 3.2) if (r() > 0.05) put('vinyaT', s0 + q, sd * u, 0.92, null);
          if (r() < 0.5) put('olivera', s0 + r() * CH, sd * 9, 0.7);
        } else for (let k = 0; k < 9; k++) put(r() < 0.6 ? 'pi' : 'olivera', s0 + r() * CH, sd * away(9.5, 100), 0.7 + r() * 0.6);
        for (let k = 0; k < 6; k++) put('mata', s0 + r() * CH, sd * away(6.8, 40), 0.4 + r() * 0.7);
        for (let k = 0; k < 3; k++) put('rocaGris', s0 + r() * CH, sd * away(7, 40), 0.2 + r() * r() * 0.8);
        if (r() < 0.3) put('xiprer', s0 + r() * CH, sd * away(9, 40), 0.8);
      }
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
      list.forEach(([s, u, sc, rot], k) => {
        tr.pos(s, u, _p); _p.y += tr.ground(s, u) - 0.1;
        im.setMatrixAt(k, _m.compose(_p, _q.setFromEuler(_e.set(0, -tr.heading(s) + (rot ?? 0), 0)), _s.setScalar(sc)));
      });
      const hard = { fir: 1.1, firSnow: 1.1, pi: 0.45, olivera: 0.5, xiprer: 0.6 }[name], soft = { vinya: 0.45, vinyaT: 0.45, mata: 0.6, flor: 0.5 }[name];
      list.forEach(([s, u, sc], k) => {
        if (Math.abs(u) > 48) return;
        if (hard) chunk.solids.push({ kind: 'tree', s, u, r: hard * sc, rs: 1, h: 6, im, k });
        else if (soft) chunk.solids.push({ kind: name === 'vinyaT' ? 'vinya' : name, s, u, r: soft * sc, rs: name.startsWith('vinya') ? 1.7 : 0.9, h: 1, im, k });
        else if (name.startsWith('roca') && sc > 0.35) chunk.solids.push({ kind: 'rock', s, u, r: 0.85 * sc, rs: 0.6 + sc * 0.6, h: sc * 0.9, im, k });
      });
      im.receiveShadow = false;
      chunk.group.add(im); chunk.inst.push(im);
    }

    // panells de corba al costat exterior
    const signs = [];
    for (let s = s0; s < s0 + CH; s += 14) { const k = tr.curvature(s); if (Math.abs(k) > 0.0062 && s > 60 && s < L - 60) signs.push([s, k]); }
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
    this.far.position.copy(camera.position); this.far.position.y -= 14;
    this.clouds.rotation.y = time * 0.0035;
    if (this.wind) this.wind.value = time;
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
