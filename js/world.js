import * as THREE from '../vendor/three.min.js';
import { ROAD, clamp, lerp, noise, rng, smooth } from './track.js';
import { canvasTexture, mesh, sceneryGeometry, voxMat } from './models.js';

const CH = 60, ROW = 3;
const LATS = [-250, -170, -115, -80, -56, -40, -28, -20, -14, -9.5, -6.8, -5.2, 5.2, 6.8, 9.5, 14, 20, 28, 40, 56, 80, 115, 170, 250];
const col = (hex) => new THREE.Color(hex);
const PAL = {
  terra: ['0x8a7a34', '0xa89440', '0xc0a24c', '0x6f7a30', '0xb47a3c'].map((h) => col(+h)),
  muntanya: ['0x4f8a34', '0x6aa342', '0x3f7430', '0x86a85a', '0x7c7f7c', '0x9a9c98', '0xf2f7fc'].map((h) => col(+h)),
};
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
function roadTexture(mtn) {
  const r = rng(77), W = 96, H = 128;
  const t = canvasTexture(W, H, (g) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const q = r();
      let c;
      if (mtn) {
        const v = 74 + Math.floor(q * 4) * 5; c = [v, v, v + 6];
      } else {
        // roderes de la terra: més clares i compactes
        const u = Math.abs(x / W - 0.5) * 2, rut = Math.exp(-(((u - 0.42) / 0.13) ** 2)), k = Math.floor(q * 4) / 3;
        c = [178 + rut * 26 - k * 18, 122 + rut * 22 - k * 16, 70 + rut * 16 - k * 13];
        if (u > 0.9) c = c.map((v) => v * 0.86);
        if (q > 0.992) c = [214, 184, 146]; else if (q < 0.008) c = [112, 72, 40];
      }
      g.fillStyle = `rgb(${c.map(Math.round)})`; g.fillRect(x, y, 1, 1);
    }
    if (mtn) {
      g.fillStyle = '#e8e8e4';
      g.fillRect(3, 0, 2, H); g.fillRect(W - 5, 0, 2, H); g.fillRect(W / 2 - 1, 0, 2, H * 0.5);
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
  gl_FragColor = vec4(c, 1.0); }`;
const raw = (hex) => new THREE.Vector3((hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255);

export class World {
  constructor(scene, track) {
    this.scene = scene; this.track = track; this.t = track.theme; this.mtn = track.themeName === 'muntanya';
    this.group = new THREE.Group(); this.far = new THREE.Group();
    scene.add(this.group, this.far);
    this.chunks = new Map(); this.own = []; this.crowd = [];

    const map = pixelNoise(32, 205, 255, 5); map.wrapS = map.wrapT = THREE.RepeatWrapping;
    this.groundMat = new THREE.MeshLambertMaterial({ vertexColors: true, map, flatShading: true });
    this.roadMat = new THREE.MeshLambertMaterial({ map: roadTexture(this.mtn) });
    this.railMat = new THREE.MeshLambertMaterial({ color: 0xc4ccd2, side: THREE.DoubleSide });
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

    const haze = col(sky.low), ridgeMat = basic({ vertexColors: true });
    ridges.forEach((hex, k) => {
      const R = 1900 - k * 330, N = 150, pos = [], cs = [], base = col(hex);
      const top = (i) => {
        const a = i % N, n = noise(a * 0.16 + k * 31, k * 9) * 0.65 + noise(a * 0.6 + k * 7, k) * 0.35;
        return (this.mtn ? 120 + n * (430 - k * 70) : 50 + n * (230 - k * 45)) * (1 - k * 0.12);
      };
      for (let i = 0; i < N; i++) {
        const p = (j, y) => { const a = j / N * Math.PI * 2; return [Math.sin(a) * R, y, Math.cos(a) * R]; };
        const h0 = top(i), h1 = top(i + 1), lit = 0.92 + (h1 - h0) * 0.0022;
        const push = (v, c) => { pos.push(...v); cs.push(c.r, c.g, c.b); };
        const cT = base.clone().multiplyScalar(clamp(lit, 0.75, 1.15)), snow = this.mtn && k < 2;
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
    this.far.add(this.pedraforca(basic({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false })));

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
    this.people(4, 40, 12, 6.2);
  }

  buildFinish() {
    const L = this.track.length;
    if (this.mtn) {
      this.banner(L, 'PORT DE LA BONAIGUA 2.072 m', '#0f4c8a', '#ffffff', '#ffffff');
      this.place('refugi', L + 48, -17, 0);
      this.place('refugi', L + 92, -19, 0.12, 0.85);
      this.people(L - 24, L + 70, 24, 6.4);
      for (let i = 0; i < 6; i++) this.place('firSnow', L + 20 + i * 24, i % 2 ? -34 : 15 + i, i, 1 + (i % 3) * 0.2);
    } else {
      this.place('porta', L + 6, 0);
      for (let i = 0; i < 7; i++) {
        const s = L + 24 + i * 11.5;
        this.place('casa' + (1 + i % 3), s, -11.5, 0); this.place('casa' + (1 + (i + 1) % 3), s, 11.5, Math.PI);
      }
      this.place('esglesia', L + 150, 0);
      for (const x of [-15, 15]) this.place('xiprer', L + 122, x, 0, 1.2);
      this.people(L - 30, L - 4, 10, 6); this.people(L + 20, L + 110, 26, 5.6);
      this.banner(L - 34, 'VILA DE MONTBLANC', '#8a1c1c', '#ffe9b8', '#f0b830');
    }
  }

  // ── TROSSOS DE CIRCUIT ─────────────────────────────
  buildChunk(i) {
    const s0 = i * CH, rows = CH / ROW, tr = this.track, W = LATS.length;
    const chunk = { group: new THREE.Group(), geos: [], inst: [], s: s0 };
    const pos = [], cs = [], uv = [], idx = [], pal = PAL[tr.themeName];
    for (let j = 0; j <= rows; j++) {
      const s = s0 + j * ROW, y = tr.elevation(s), climb = clamp(s / tr.length, 0, 1);
      for (let k = 0; k < W; k++) {
        const u = tr.reach(s, LATS[k] + (Math.abs(LATS[k]) > 8 ? (noise(s * 0.3, k * 3) - 0.5) * 2.5 : 0)), h = tr.ground(s, u);
        tr.pos(s, u, _p); pos.push(_p.x, y + h - 0.07, _p.z); uv.push(u / 5, s / 5);
        const n = noise(s * 0.05 + 11, u * 0.06), n2 = noise(s * 0.21, u * 0.23 + 5);
        if (this.mtn) {
          _c.copy(pal[0]).lerp(pal[1], n).lerp(pal[2], n2 * 0.5).lerp(pal[3], climb * 0.6);
          _c.lerp(pal[n2 > 0.5 ? 5 : 4], smooth((Math.abs(h) - 9 - n * 14) / 8) * 0.85);
          _c.lerp(pal[6], smooth((climb - 0.62 + (n2 - 0.5) * 0.3) / 0.22) * (Math.abs(u) < 7 ? 0.75 : 1));
        } else if (tr.vineyard(s, u) && Math.abs(u) > 9) _c.copy(pal[4]).lerp(pal[2], n2 * 0.6);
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
      const p = [], t = [], ix = [], n = rows * 2;
      for (let j = 0; j <= n; j++) {
        const s = s0 + j * ROW / 2;
        list.forEach((u, k) => { tr.pos(s, u, _p); p.push(_p.x, _p.y + (height ? height[k] : 0), _p.z); t.push(k / (list.length - 1), s / vs); });
        if (j < n) for (let k = 0; k < list.length - 1; k++) { const a = j * list.length + k, b = a + list.length; ix.push(a, a + 1, b, a + 1, b + 1, b); }
      }
      return add(p, null, t, ix, mat);
    };
    strip([-ROAD, 0, ROAD], 9, this.roadMat);
    if (this.mtn && s0 < tr.length) { strip([5.75, 5.68, 5.75], 1, this.railMat, [0.5, 0.65, 0.8]); this.posts(chunk, s0); }

    this.scatter(chunk, i);
    this.group.add(chunk.group);
    this.chunks.set(i, chunk);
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
    if (this.mtn) {
      const climb = s0 / L, trees = town ? 0 : Math.round(lerp(24, 9, climb));
      for (let k = 0; k < trees; k++) {
        const left = r() < 0.6;
        put(climb > 0.55 + r() * 0.2 ? 'firSnow' : 'fir', s0 + r() * CH, left ? -away(10, 120) : away(15, 100), 0.75 + r() * 0.7);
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
        const u = k > 0 ? -6.3 : 6.3;
        tr.pos(s, u, _p); _p.y += 1.15;
        im.setMatrixAt(n, _m.compose(_p, _q.setFromEuler(_e.set(0, -tr.heading(s), k > 0 ? 0 : Math.PI)), _s.setScalar(1)));
      });
      chunk.group.add(im); chunk.inst.push(im);
    }
  }

  update(s, camera, time, ahead) {
    const c = Math.floor(s / CH), a = c - 1, b = c + ahead, lim = Math.floor((this.track.length + 400) / CH);
    let made = 0;
    for (let i = Math.max(-1, a); i <= Math.min(b, lim); i++) if (!this.chunks.has(i) && (made < 1 || i < c + 4)) { this.buildChunk(i); made++; }
    for (const [i, ch] of this.chunks) {
      if (i < a || i > b) this.drop(i, ch);
      else for (const m of ch.inst) m.castShadow = i <= c + 1;
    }
    this.far.position.copy(camera.position); this.far.position.y -= 14;
    this.clouds.rotation.y = time * 0.0035;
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
