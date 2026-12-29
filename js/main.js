import * as THREE from '../vendor/three.min.js';
import { ROAD, Track, clamp, lerp, rng, smooth } from './track.js?v=7';
import { World } from './world.js?v=7';
import { makeBike, obstacleGeometries, voxMat } from './models.js?v=7';
import { Particles } from './fx.js?v=7';
import { audio, sfx } from './audio.js?v=7';
import { Post } from './post.js?v=7';

const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('trailrider.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('trailrider.' + k, JSON.stringify(v)); } catch { /* mode privat */ } },
};
const opts = { quality: 'auto', pixel: false, tilt: false, motor: true, muted: false, ...store.get('opts', {}), tilt: false };
const saveOpts = () => store.set('opts', opts);

// ── RENDER ───────────────────────────────────────────
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('fatal').hidden = false; $('fatal').textContent = 'Aquest navegador no pot mostrar gràfics 3D (WebGL). Prova-ho amb la versió més recent de Chrome, Safari o Firefox.'; throw e; }
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const post = new Post(renderer);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.3, 3200);
const sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight(), fill = new THREE.DirectionalLight();
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 10, far: 220 });
sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0006;
scene.add(sun, sun.target, hemi, fill, fill.target);

let autoLevel = 1;               // 1 = alta, 0.5 = baixa (només en mode automàtic)
const touch = matchMedia('(pointer: coarse)').matches;
const isHigh = () => opts.quality === 'alta' || (opts.quality === 'auto' && autoLevel > 0.6);
function resize() {
  const w = innerWidth, h = innerHeight, high = isHigh();
  const ratio = opts.pixel ? Math.min(1, 300 / Math.min(w, h)) : Math.min(devicePixelRatio || 1, high ? 2 : 1) * (opts.quality === 'auto' ? Math.max(0.75, autoLevel) : 1);
  renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
  camera.aspect = w / h;
  post.resize();
  document.body.classList.toggle('pixel', opts.pixel);
  const sm = high ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== sm) { sun.shadow.mapSize.set(sm, sm); sun.shadow.map?.dispose(); sun.shadow.map = null; }
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 200));

const bike = makeBike();
const riderHome = bike.rider.position.clone();
bike.root.rotation.order = 'YXZ';
scene.add(bike.root);
// Fantasma de la millor partida: la mateixa moto, com un holograma
const ghost = bike.root.clone(true), ghostMat = new THREE.MeshLambertMaterial({ color: 0x9adcff, emissive: 0x0f4c78, vertexColors: true, transparent: true, opacity: 0.5 });
ghost.traverse((m) => { if (m.isMesh) { m.material = ghostMat; m.castShadow = m.receiveShadow = false; } });
ghost.visible = false; ghost.rotation.order = 'YXZ'; scene.add(ghost);
const glow = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), new THREE.MeshBasicMaterial({ color: 0xff5020, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
glow.position.set(0, 0.91, 0.38); bike.chassis.add(glow);
const solid = new Particles(scene, 260, new THREE.MeshLambertMaterial());
const fire = new Particles(scene, 120, new THREE.MeshBasicMaterial());

// ── ESTAT ────────────────────────────────────────────
let track, world, G, state = 'load', time = 0, theme = 'terra';
const obsGeo = obstacleGeometries(ROAD);
const V = () => new THREE.Vector3(), v1 = V(), v2 = V(), v3 = V(), camPos = V(), camLook = V();

function setState(s) { state = s; document.body.dataset.state = s; }

function loadTheme(name) {
  if (track?.themeName === name) return;
  world?.dispose();
  theme = name; track = new Track(name); world = new World(scene, track);
  const t = track.theme;
  scene.fog = new THREE.Fog(t.sky.low, ...t.fog);
  sun.color.setHex(t.sun[0]); sun.intensity = t.sun[1];
  hemi.color.setHex(t.hemi[0]); hemi.groundColor.setHex(t.hemi[1]); hemi.intensity = t.hemi[2];
  fill.color.setHex(t.fill[0]); fill.intensity = t.fill[1];
}

const usePost = () => post.ok && (opts.quality === 'alta' || (opts.quality === 'auto' && autoLevel > 0.8));
const sunDir = new THREE.Vector3();
function draw() {
  if (!usePost()) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  post.render(scene, camera, sunDir.set(...track.theme.sunSky).normalize(), theme === 'terra' ? 0.5 : 0.3, state === 'play' && G.nitro > 0 ? 0.03 : 0.006);
}
// Posició al món seguint el terreny quan se surt del camí
function spot(s, lat, out) { track.pos(s, lat, out); out.y += world.height(s, lat); return out; }

let markN = 0;
function freshRun() {
  G?.obs?.forEach(removeObs);
  solid.clear(); fire.clear(); if (markN) { markN = 0; clearMarks(); }
  bike.rider.position.copy(riderHome); bike.rider.rotation.set(0, 0, 0);
  bike.root.rotation.set(0, 0, 0); bike.pitch.rotation.set(0, 0, 0);
  world.mend();
  const saved = store.get('ghost.' + theme, null);
  G = {
    boost: 0, charged: false, multSeen: 1, rec: [], recT: 0, res: null, best: store.get('best2.' + theme, 0), ghost: saved?.len === track.length ? saved.d : null, passed: false, beaten: false, wheelT: 0,
    s: 8, lat: 0, vlat: 0, v: 0, y: 0, vy: 0, air: false, airT: 0, wheelie: 0, stamina: 1, tired: false, lean: 0,
    hp: 7, inv: 0, nitro: 0, score: 0, combo: 0, comboT: 0, maxCombo: 0, jumps: 0, psi: 0, hold: 1, assist: 1, slide: 0, slideV: 0, push: 0, driftM: 0, driftT: 0, markS: 0, wheelieM: 0, t: 0, shake: 0, flash: 0, heal: 0,
    obs: [], next: 0, plan: planObstacles(), endT: 0, count: 0, off: false, crash: null,
  };
  camPos.set(0, 0, 0);
}

// ── OBSTACLES ────────────────────────────────────────
const KIND = {
  cow: { w: 0.62, l: 0.95, h: 1.45, deadly: 'vaca', label: 'VACA!', color: '#ff5a40' },
  cotxe: { w: 0.88, l: 2.0, h: 1.35, deadly: 'cotxe', label: 'COTXE!', color: '#ff5a40' },
  bush: { w: 0.7, l: 0.5, h: 0.75, hurt: true, label: 'MATOLL', color: '#8be05a' },
  ciclista: { w: 0.3, l: 0.8, h: 1.6, hurt: true, label: 'CICLISTA', color: '#ffb050' },
  water: { w: 1.1, l: 0.9, h: 0.5, heal: true, label: '+1 VIDA', color: '#7dff8e' },
  cabirol: { w: 0.7, l: 0.8, h: 3, heal: true, label: '+1 VIDA', color: '#7dff8e' },
  nitro: { w: 0.7, l: 0.6, h: 2.2, nitro: true, label: 'RED BULL!', color: '#ffe040' },
  bump: { w: 99, l: 0.7, h: 0.3, ramp: true, label: 'WHEELIE = SALT!', color: '#ffc040' },
  bado: { w: 99, l: 0.5, h: 0.2, ramp: true, label: 'WHEELIE = SALT!', color: '#ffc040' },
};
const SET = { terra: ['cow', 'water', 'bump', 'bush'], muntanya: ['cotxe', 'cabirol', 'bado', 'ciclista'] };

// Mateix recorregut a cada partida, com a l'original
function planObstacles() {
  const r = rng(555555555), set = SET[theme], out = [];
  let s = 210, last = '';
  while (s < track.length - 110) {
    let q = r(), type;
    const p = s / track.length;
    do { type = q < (s < 520 ? 0 : (theme === 'muntanya' ? 0.06 : 0.09) + p * 0.13) ? set[0] : q < 0.32 ? set[1] : q < 0.55 ? set[2] : q < 0.82 ? set[3] : 'nitro'; q = r(); } while (type === last && type !== set[3]);
    if (type === 'nitro' && last === 'nitro') continue;
    last = type;
    const o = { type, s, lat: KIND[type].ramp ? 0 : lerp(-3.4, 3.4, r()) };
    out.push(o);
    // alguns Red Bull són fora del camí, per qui s'hi atreveixi
    if (type === 'nitro' && r() < 0.45) o.lat = theme === 'muntanya' ? -7.5 - r() * 2.5 : (r() < 0.5 ? -1 : 1) * (7.5 + r() * 3);
    // a mesura que avances, matolls i ciclistes surten en parella
    if (type === set[3] && r() < p * 0.8) out.push({ type, s: s + 1.5 + r() * 2, lat: o.lat > 0 ? o.lat - 3 - r() * 0.6 : o.lat + 3 + r() * 0.6 });
    if (type === set[0] && theme === 'muntanya') { o.oncoming = r() < 0.65; o.lat = o.oncoming ? -2.3 : 2.3; o.v = o.oncoming ? -13 : 13; o.skin = Math.floor(r() * 3); }
    if (type === set[0] && theme === 'terra') o.vlat = (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.8);
    if (type === 'ciclista') { o.v = 6; o.lat = lerp(-0.6, 3.6, r()); }
    s += lerp(92, 52, Math.min(1, p * 1.25)) + r() * 32;
  }
  return out;
}

const waterMat = new THREE.MeshLambertMaterial({ color: 0x6fb4dc, emissive: 0x2a5a78, transparent: true, opacity: 0.92 });
const mudMat = new THREE.MeshLambertMaterial({ color: 0x6b4322 });
const glint = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
const ringMats = { heal: new THREE.MeshBasicMaterial({ color: 0x62ff80, transparent: true, opacity: 0.6, depthWrite: false }), nitro: new THREE.MeshBasicMaterial({ color: 0xffd83a, transparent: true, opacity: 0.65, depthWrite: false }) };
const ringGeo = new THREE.RingGeometry(0.95, 1.12, 28).rotateX(-Math.PI / 2);
function blob(r0, seed) {
  const g = new THREE.CircleGeometry(r0, 22), r = rng(seed), p = g.attributes.position;
  for (let i = 1; i < p.count - 1; i++) { const k = 0.78 + r() * 0.34; p.setXY(i, p.getX(i) * k * 1.15, p.getY(i) * k * 0.85); }
  p.setXY(p.count - 1, p.getX(1), p.getY(1));
  return g.rotateX(-Math.PI / 2);
}
const puddleGeo = blob(1.25, 4), mudGeo = blob(1.55, 4), glintGeo = blob(0.3, 9);

function spawn(plan) {
  const k = KIND[plan.type], g = new THREE.Group(), o = { ...plan, k, g, v: plan.v || 0, vlat: plan.vlat || 0, hit: false, done: false, dead: 0 };
  const add = (geo, mat = voxMat, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = mat === voxMat; g.add(m); return m; };
  if (plan.type === 'water') { add(mudGeo, mudMat, 0.03); add(puddleGeo, waterMat, 0.05); o.glint = add(glintGeo, glint, 0.065); }
  else o.body = add(plan.type === 'cotxe' ? obsGeo[['cotxe', 'cotxe2', 'cotxe3'][plan.skin]] : obsGeo[plan.type]);
  if (k.heal) { o.float = add(obsGeo.heart, voxMat, plan.type === 'water' ? 0.9 : 2.3); }
  if (k.nitro) o.float = o.body;
  if (k.heal || k.nitro) o.ring = add(ringGeo, ringMats[k.heal ? 'heal' : 'nitro'], 0.08);
  scene.add(g); G.obs.push(o);
}
function removeObs(o) { scene.remove(o.g); }

function updateObstacles(dt) {
  while (G.next < G.plan.length && G.plan[G.next].s < G.s + 270) {
    const p = { ...G.plan[G.next++] };
    // els vehicles arrenquen desplaçats perquè es creuin amb tu al seu punt
    if (p.v) p.s += p.v * 4.9;
    if (p.s > G.s + 30) spawn(p);
  }
  let near = null;
  for (let i = G.obs.length - 1; i >= 0; i--) {
    const o = G.obs[i], ds = o.s - G.s;
    if (ds < -12 || o.dead > 2.2) { removeObs(o); G.obs.splice(i, 1); continue; }
    if (o.dead) {
      o.dead += dt; o.fly.y -= 16 * dt; o.g.position.addScaledVector(o.fly, dt); o.g.rotation.x += 5 * dt; o.g.rotation.z += 4 * dt;
      continue;
    }
    if (state === 'play' || state === 'menu') {
      o.s += o.v * dt; o.lat += o.vlat * dt;
      if (Math.abs(o.lat) > 3.7 && o.vlat) { o.lat = clamp(o.lat, -3.7, 3.7); o.vlat *= -1; }
    }
    const yaw = -track.heading(o.s);
    spot(o.s, o.lat, o.g.position); o.g.rotation.set(Math.atan(track.slope(o.s)), yaw, 0, 'YXZ');
    if (o.type === 'cow') { o.body.rotation.y = o.vlat > 0 ? -Math.PI / 2 : Math.PI / 2; o.body.rotation.z = Math.sin(time * 6 + o.s) * 0.03; }
    if (o.type === 'cotxe' && o.oncoming) o.body.rotation.y = Math.PI;
    if (o.type === 'cabirol') { o.body.rotation.y = 0.9; o.body.position.y = Math.max(0, Math.sin(time * 7 + o.s)) * 0.12; }
    if (o.type === 'ciclista') o.body.rotation.z = Math.sin(time * 7 + o.s) * 0.05;
    if (o.float) { o.float.rotation.y = time * 2.4; o.float.position.y = (o.k.nitro ? 0.35 : o.type === 'water' ? 0.75 : 2.15) + Math.sin(time * 4) * 0.12; }
    if (o.ring) o.ring.scale.setScalar(1 + Math.sin(time * 5) * 0.1);
    if (o.glint) o.glint.position.x = Math.sin(time * 1.5 + o.s) * 0.4;
    if (state !== 'play' || o.done) continue;

    const dx = Math.abs(o.lat - G.lat), reach = o.k.l + 0.75;
    if (ds > 6 && ds < Math.max(34, G.v * 1.25) && (!near || o.s < near.s)) near = o;
    if (Math.abs(ds) < reach && dx < o.k.w + 0.3) {
      if (G.y > o.k.h) { if (!o.over && !o.k.ramp) { o.over = true; if (o.k.deadly || o.k.hurt) { chain(3, 0.25); award(60, 'PER SOBRE!'); } } } else if (!o.over) { o.done = true; hit(o); if (state !== 'play') return; }
    } else if (ds < -reach) {
      o.done = true;
      if (!o.over && (o.k.deadly || o.k.hurt)) {
        const close = dx < o.k.w + 1.15;
        chain(close ? 2 : 1, close ? 0.14 : 0.05);
        award(close ? 25 : 10, close ? 'PELS PÈLS!' : '');
        sfx.dodge(G.combo);
      }
    }
  }
  warn(near);
}

// Cada acció arriscada allarga el combo (fins a x10) i carrega el turbo
const multOf = () => clamp(1 + Math.floor(G.combo / 2), 1, 10);
function chain(n, charge) {
  G.combo = Math.min(20, G.combo + n); G.comboT = 5; addBoost(charge);
  const m = multOf(); G.maxCombo = Math.max(G.maxCombo, m);
  if (m > G.multSeen) { sfx.mult(m); $('combo').classList.remove('bump'); void $('combo').offsetWidth; $('combo').classList.add('bump'); if (m === 5 || m === 10) big('x' + m + '!'); }
  G.multSeen = m;
}
function breakCombo() { if (multOf() > 2 && G.hp > 0) { pop('COMBO PERDUT', 'bad'); sfx.lose(); } G.combo = 0; G.multSeen = 1; }
function addBoost(x) {
  if (G.nitro > 0) return;
  G.boost = Math.min(1, G.boost + x);
  if (G.boost >= 1 && !G.charged) { G.charged = true; sfx.full(); pop('TURBO A PUNT!', 'good'); }
}
function fireBoost() {
  if (state !== 'play' || G.nitro > 0 || G.boost < 0.3) return;
  G.nitro = G.boost; G.boost = 0; G.charged = false; sfx.nitro(); big('TURBO!');
}

function award(base, label, cls = '') {
  const pts = base * multOf();
  G.score += pts;
  pop((label ? label + ' ' : '') + '+' + pts, cls);
}

function hit(o) {
  const k = o.k;
  if (k.deadly) {
    // de refiló et costa dues vides; de ple, la partida
    if (G.inv > 0) return;
    if (Math.abs(o.lat - G.lat) < k.w * 0.6 || G.hp <= 2) return crash(o);
    G.hp -= 2; G.inv = 1.6; G.shake = 0.9; G.flash = 1; G.v *= 0.62; G.vlat = o.lat > G.lat ? -8 : 8; G.hold = 1; breakCombo();
    sfx.hit(); if (o.type === 'cow') sfx.moo(); navigator.vibrate?.(120); spray(18, 0xf0f0f0, 7, 0.1);
    return pop('DE REFILÓ! -2 VIDES', 'bad');
  }
  if (k.heal) {
    G.heal = 1; sfx.heal();
    if (G.hp < 7) { G.hp++; pop('+1 VIDA', 'good'); } else { G.score += 50; pop('VIDA PLENA +50', 'good'); }
    if (o.type === 'water') spray(40, 0x7fc4ec, 5, 0.13); else { launch(o, 0.8); spray(14, 0xff5a5a, 4, 0.12); }
    o.float.visible = o.ring.visible = false;
  } else if (k.nitro) {
    o.g.visible = false; pop('RED BULL!'); if (G.nitro > 0) G.nitro = 1; else addBoost(1); sfx.heal();
    spray(16, 0xffe040, 5, 0.1);
  } else if (k.ramp) {
    if (G.wheelie > 0.45) {
      G.vy = 6.5 + G.v * 0.03; G.air = true; G.airT = 0; G.jumps++; chain(2, 0.2);
      award(25, 'SALT!'); sfx.jump(); dust(14, true);
    } else { G.shake = 0.7; G.v *= 0.72; G.vy = 2.2; G.air = true; G.airT = 0; sfx.land(); pop('SOTRAC!', 'bad'); dust(14, true); }
  } else if (G.nitro > 0 && o.type === 'bush') {
    award(20, 'TRITURAT!'); spray(26, 0x4f8026, 7, 0.16); o.g.visible = false; sfx.hit();
  } else if (G.inv <= 0) {
    G.hp--; G.inv = 1.1; G.shake = 0.6; G.flash = 1; breakCombo(); G.v *= 0.7;
    sfx.hit(); if (o.type === 'ciclista') { sfx.bell(); launch(o, 0.7); } else { spray(26, 0x4f8026, 6, 0.16); o.g.visible = false; }
    navigator.vibrate?.(80);
    if (G.hp <= 0) return crash(o); pop('-1 VIDA', 'bad');
  }
}
function launch(o, k) {
  o.dead = 0.01; const h = track.heading(G.s), sd = o.lat >= G.lat ? 1 : -1;
  o.fly = new THREE.Vector3(Math.cos(h) * sd * 7, 7 * k, Math.sin(h) * sd * 7).addScaledVector(v1.set(Math.sin(h), 0, -Math.cos(h)), G.v * 0.6);
}

function crash(o) {
  $('retry').classList.remove('on'); setState('crash'); audio.stop(); sfx.crash(); navigator.vibrate?.([120, 60, 200]);
  if (o.type === 'cow') sfx.moo();
  G.hp = 0; G.flash = 1; G.shake = 1.4; G.endT = 0; G.reason = o.k.deadly || 'vida'; G.nitro = 0; ghost.visible = false;
  $('retryGoal').textContent = goal(settle());
  const h = track.heading(G.s), keep = o.k.deadly ? 0.3 : 0.55;
  G.crash = { vb: G.v * keep, spin: o.lat >= G.lat ? 1 : -1, rv: new THREE.Vector3(0, 6.5, -(5 + G.v * 0.16)), h };
  spray(34, 0x8a6a48, 8, 0.18); spray(16, 0xd62d21, 7, 0.12); spray(16, 0xf0f0f0, 7, 0.1);
}

// ── PARTÍCULES ───────────────────────────────────────
const RND = (a) => (Math.random() - 0.5) * 2 * a;
function spray(n, color, pow, size) {
  const h = track.heading(G.s);
  for (let i = 0; i < n; i++) {
    spot(G.s + 0.8, G.lat + RND(0.5), v1); v1.y += G.y + 0.4;
    v2.set(RND(pow) + Math.sin(h) * G.v * 0.7, 1.5 + Math.random() * pow, RND(pow) - Math.cos(h) * G.v * 0.7);
    solid.emit(v1, v2, { life: 0.5 + Math.random() * 0.6, size: size * (0.6 + Math.random() * 0.8), color, grav: 15 });
  }
}
const DUST = { terra: [0xb98350, 0xcf9c66, 0x9c6a3c], muntanya: [0x9a9a9c, 0xb4b4b6, 0x868688], herba: [0x7c8a3c, 0x9a7a44, 0x6a5a34] };
function dust(n, strong) {
  const c = DUST[G.off ? 'herba' : theme], h = track.heading(G.s);
  for (let i = 0; i < n; i++) {
    spot(G.s - 0.25, G.lat + RND(0.14), v1); v1.y += 0.12;
    v2.set(RND(1.1) + Math.sin(h) * G.v * 0.35, 0.7 + Math.random() * (strong ? 3.4 : 1.5), RND(1.1) - Math.cos(h) * G.v * 0.35);
    solid.emit(v1, v2, { life: 0.4 + Math.random() * 0.45, size: 0.06 + Math.random() * 0.08, grow: strong ? 0.26 : 0.17, grav: 1.6, drag: 2.2, color: c[Math.floor(Math.random() * 3)] });
  }
}
function flames() {
  const h = track.heading(G.s);
  for (const x of [-0.23, 0.23]) {
    v1.set(x, 0.93, 0.45); bike.pitch.localToWorld(v1);
    v2.set(RND(0.5) + Math.sin(h) * G.v * 0.86, RND(0.5) + 0.2, RND(0.5) - Math.cos(h) * G.v * 0.86);
    fire.emit(v1, v2, { life: 0.16 + Math.random() * 0.14, size: 0.13, grow: 0.05, grav: -2, color: [0xfff6c0, 0xffd040, 0xff8a1e, 0xf04414][Math.floor(Math.random() * 4)] });
  }
}
function confetti() {
  const c = [0xd6600f, 0xffd84a, 0xd01818, 0xffffff, 0x4aa0ff];
  track.pos(G.s + RND(9), RND(6), v1); v1.y += 7 + Math.random() * 3;
  solid.emit(v1, v2.set(RND(1.5), -0.5, RND(1.5)), { life: 3, size: 0.13, grav: 1.4, drag: 0.7, spin: 7, color: c[Math.floor(Math.random() * c.length)] });
}

// ── SIMULACIÓ ────────────────────────────────────────
const IN = { left: false, right: false, wheelie: false, boost: false };
let tiltValue = 0, tiltBase = null;

function step(dt) {
  G.t += dt;
  const L = track.length;
  let steer = (IN.right ? 1 : 0) - (IN.left ? 1 : 0);
  if (!steer && opts.tilt && Math.abs(tiltValue) > 0.08) steer = tiltValue;

  // wheelie amb resistència: cal fer-lo servir en el moment just
  const want = IN.wheelie && !G.tired && !G.air;
  G.wheelie = clamp(G.wheelie + (want ? 4.2 : G.air ? -0.5 : -3.6) * dt, 0, 1);
  if (want) { G.stamina -= dt / 2.6; if (G.wheelie > 0.5) { G.wheelieM += G.v * dt; G.score += dt * 25 * multOf(); addBoost(dt * 0.13); G.wheelT += dt; if (G.wheelT > 0.9) { G.wheelT = 0; chain(1, 0); } } if (G.stamina <= 0) { G.stamina = 0; G.tired = true; } } else {
    G.stamina = Math.min(1, G.stamina + dt / 1.9);
    if (G.tired && G.stamina > 0.45) G.tired = false;
  }

  G.off = Math.abs(G.lat) > ROAD + 0.1 && !G.air;
  const turbo = G.nitro > 0;
  if (turbo) G.nitro = Math.max(0, G.nitro - dt / 4.6);
  let top = lerp(42, 59, smooth(G.t / 60));
  if (turbo) top = 70; if (G.off) top *= 0.72;
  G.v += clamp(top - G.v, -(turbo ? 10 : 20) * dt, (turbo ? 36 : 15) * dt);
  // La moto té direcció pròpia (psi = angle respecte al camí). Mentre gires, el manillar t'ajuda a
  // seguir la corba; si no toques res, manté el rumb i va en línia recta, surti on surti.
  const L2 = track.length, guided = G.s < 45 || G.s > L2 - 230;
  G.hold = steer || guided ? 1 : G.air ? G.hold : Math.max(0, G.hold - dt / lerp(1.15, 0.75, smooth(G.t / 45)));
  G.assist = smooth(G.hold * 1.25);
  const curv = track.curvature(G.s), A = G.assist, grip = G.air ? 0.25 : 1;
  const ds = G.v * Math.cos(G.psi) / Math.max(0.45, 1 - curv * G.lat) * dt;
  G.s += ds;
  G.vlat += (steer * lerp(8.6, 12.5, clamp(G.v / 60, 0, 1)) * (1 - G.wheelie * 0.25) - G.vlat) * Math.min(1, 9 * grip * dt);
  const load = curv * G.v * G.v * A, cent = G.air || guided ? 0 : clamp(load * 0.17, -8, 8);
  const back = Math.abs(G.lat) > 7 && G.vlat * G.lat < 0 ? 2.2 : 1;   // per tornar al camí es pot girar més
  const aim = Math.asin(clamp((G.vlat * back - cent) / Math.max(G.v, 14), -0.75, 0.75));
  G.psi += -curv * ds * (1 - A) + clamp((aim - G.psi) * 9 * grip, -2.4, 2.4) * A * dt;
  G.psi = clamp(G.psi, -1.35, 1.35);
  G.push = G.v * Math.sin(G.psi);
  G.lat += G.push * dt;
  // la cua derrapa a les corbes fortes i fa la culejada en redreçar-se
  const bend = Math.sign(curv), into = steer * bend > 0 ? 1 : 0.35, loose = theme === 'terra' || G.off ? 1 : 0.8;
  const slideT = G.air || G.wheelie > 0.3 ? 0 : bend * smooth((Math.abs(load) - 13) / 20) * 0.62 * into * loose + (G.off ? steer * 0.16 : 0);
  G.slideV += ((slideT - G.slide) * 70 - G.slideV * 5.2) * dt; G.slide = clamp(G.slide + G.slideV * dt, -0.75, 0.75);
  const sl = Math.abs(G.slide), sliding = sl > 0.2 && !G.air;
  if (sliding) {
    G.v -= G.v * sl * 0.045 * dt; G.driftM += G.v * dt; G.driftT += dt; G.score += dt * 60 * sl * multOf(); addBoost(dt * 0.4 * sl); G.driftC = (G.driftC || 0) + dt; if (G.driftC > 0.8) { G.driftC = 0; chain(1, 0); }
    if (Math.random() < dt * 90 * sl) dust(2, true);
    if (G.s - G.markS > 0.55) { G.markS = G.s; skid(); }
  } else if (G.driftT && sl < 0.12) { if (G.driftT > 0.7) { const p = Math.round(G.driftT * 40) * multOf(); G.score += p; pop('DERRAPADA! +' + p); } G.driftT = 0; }
  roam(dt); if (state !== 'play') return;

  if (G.air) {
    G.airT += dt; G.vy -= 15 * dt; G.y += G.vy * dt;
    if (G.y <= 0) { G.y = 0; G.air = false; if (G.airT > 0.5) { G.shake = 0.35; sfx.land(); dust(12, true); } G.vy = 0; }
  }
  G.score += G.v * dt * 0.4 * multOf();
  G.inv -= dt; G.comboT -= dt; if (G.comboT <= 0 && G.combo > 0) { G.combo = 0; G.multSeen = 1; }
  G.offT = G.off ? (G.offT || 0) + dt : 0; if (G.offT > 0.5 && G.combo) breakCombo();
  if (IN.boost) { IN.boost = false; fireBoost(); }
  record(dt);

  if (!G.air && Math.random() < dt * (theme === 'terra' || G.off ? 55 : 9)) dust(turbo ? 3 : 1, turbo);
  if (turbo && Math.random() < dt * 90) flames();
  updateObstacles(dt);
  if (state === 'play' && G.s >= L) win();
}

// T'has allunyat massa: tornes a la pista, amb una vida menys
function rescue(pay) {
  if (pay) { G.hp--; if (G.hp <= 0) return crash({ type: 'lost', lat: G.lat, k: {} }); pop("T'HAS PERDUT! -1 VIDA", 'bad'); sfx.hit(); }
  G.lat = 0; G.vlat = 0; G.psi = 0; G.hold = 1; G.slide = G.slideV = 0; G.v = Math.min(G.v, 16); G.y = 0; G.vy = 0; G.air = false; G.inv = 2.2; G.flash = 1; breakCombo(); G.wasOff = G.off = false;
}

// Fora del camí: marges, barrera, arbres, roques i vinyes
function roam(dt) {
  const L = track.length, open = smooth((G.s - 45) / 30) * (1 - smooth((G.s - L + 190) / 110)), wide = open > 0.02 ? 60 : 5.3;
  const lost = Math.min(theme === 'terra' ? 44 : 27, Math.abs(track.reach(G.s, Math.sign(G.lat) * 60)) * 0.95);
  if (Math.abs(G.lat) > (open > 0.02 ? lost : 7)) return rescue(open > 0.02);
  const hi = theme === 'muntanya' ? 5.2 : wide;
  if (theme === 'muntanya' && G.lat > hi && G.push > 17) return crash({ type: 'rail', lat: G.lat + 1, k: { deadly: 'barranc' } });
  if (G.lat > hi || G.lat < -wide) {
    const rail = G.lat > hi && theme === 'muntanya', push = Math.abs(G.push);
    G.lat = clamp(G.lat, -wide, hi); if (G.vlat * G.lat > 0) G.vlat = 0; if (G.psi * G.lat > 0) G.psi = 0;
    if (rail && push > 5 && G.inv <= 0) {
      G.hp--; G.inv = 1.4; G.shake = 0.8; G.flash = 1; breakCombo(); G.v *= 0.72; G.vlat = -7; G.psi = -0.1; G.hold = 1; sfx.hit(); navigator.vibrate?.(80);
      if (G.hp <= 0) return crash({ type: 'rail', lat: 5.6, k: {} });
      pop('-1 VIDA', 'bad');
    }
    if (rail && push > 2) {
      G.v *= 1 - 0.5 * dt; G.shake = Math.max(G.shake, 0.25);
      for (let i = 0; i < 2; i++) { track.pos(G.s + RND(0.6), 5.6, v1); v1.y += 0.6; const h = track.heading(G.s); fire.emit(v1, v2.set(RND(3) + Math.sin(h) * G.v * 0.6, 1 + Math.random() * 3, RND(3) - Math.cos(h) * G.v * 0.6), { life: 0.35, size: 0.06, grav: 12, color: i ? 0xffe9a0 : 0xffa030 }); }
    }
  }
  if (G.off && !G.wasOff && G.s > 60) { pop('FORA PISTA!'); G.shake = Math.max(G.shake, 0.2); }
  G.wasOff = G.off;
  if (!G.told && G.s > 75) { G.told = true; pop('GIRA O SORTIRÀS RECTE!'); }
  if (G.told && !G.told2 && G.s > 150) { G.told2 = true; if (!G.best) pop('ARRISCA I OMPLE EL TURBO!'); }
  if (Math.abs(G.lat) < ROAD + 0.4) return;
  const o = world.touch(G.s, G.lat, G.y);
  if (!o) return;
  if (o.kind === 'tree') return crash({ type: 'tree', lat: o.u, k: { deadly: 'arbre' } });
  if (o.kind === 'rock') {
    if (G.inv > 0) return;
    G.hp--; G.inv = 1.1; G.shake = 0.8; G.flash = 1; breakCombo(); G.v *= 0.6; G.vy = 3.5; G.air = true; G.airT = 0;
    sfx.hit(); spray(20, 0x96866e, 6, 0.14); navigator.vibrate?.(80);
    if (G.hp <= 0) return crash({ type: 'rock', lat: o.u, k: {} });
    return pop('-1 VIDA', 'bad');
  }
  world.flatten(o); sfx.brush();
  if (o.kind === 'sign') { G.v *= 0.9; G.shake = 0.35; spray(12, 0x17202c, 7, 0.14); G.score += 15; } else { G.v *= o.kind === 'vinya' ? 0.985 : 0.97; spray(9, o.kind === 'vinya' ? 0x7c9a2c : theme === 'terra' ? 0x98863a : 0x558838, 5, 0.15); G.score += 5; }
}

// Marques de roda de les derrapades
const MARKS = 260, marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.75).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1c120c, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), MARKS);
const markM = new THREE.Matrix4(), markQ = new THREE.Quaternion(), markE = new THREE.Euler(), markS = new THREE.Vector3(1, 1, 1);
marks.frustumCulled = false; scene.add(marks); clearMarks();
function clearMarks() { markM.makeScale(0, 0, 0); for (let i = 0; i < MARKS; i++) marks.setMatrixAt(i, markM); marks.instanceMatrix.needsUpdate = true; }
function skid() {
  spot(G.s, G.lat - Math.sin(G.slide) * 0.75, v1); v1.y += 0.035;
  markQ.setFromEuler(markE.set(Math.atan(track.slope(G.s)), -track.heading(G.s) - G.slide * 0.25, 0, 'YXZ'));
  marks.setMatrixAt(markN++ % MARKS, markM.compose(v1, markQ, markS)); marks.instanceMatrix.needsUpdate = true;
}

function cruise(dt, vTarget) {
  G.v += clamp(vTarget - G.v, -14 * dt, 6 * dt); G.s += G.v * dt;
  G.vlat = lerp(G.vlat, -G.lat * 1.2, Math.min(1, 4 * dt)); G.lat += G.vlat * dt;
  G.psi *= Math.exp(-4 * dt); G.wheelie = Math.max(0, G.wheelie - 3 * dt); G.nitro = 0;
  if (G.air) { G.vy -= 15 * dt; G.y += G.vy * dt; if (G.y <= 0) { G.y = 0; G.air = false; } }
}

// ── FANTASMA ─────────────────────────────────────────
const GSTEP = 0.1;
function record(dt) {
  G.recT -= dt;
  if (G.recT <= 0) { G.recT += GSTEP; G.rec.push(Math.round(G.s * 20), Math.round(G.lat * 50), Math.round(G.y * 50), Math.round(-(G.psi + G.slide) * 100), Math.round(G.lean * 100), Math.round(G.wheelie * 50)); }
  if (G.best && !G.beaten && G.score > G.best) { G.beaten = true; big('RÈCORD!'); sfx.full(); }
}
function poseGhost(t) {
  const d = G.ghost, n = d ? d.length / 6 : 0;
  ghost.visible = false; G.gap = null;
  if (!n || (state !== 'play' && state !== 'pause' && state !== 'count')) return;
  const f = clamp(t / GSTEP, 0, n - 1.001), i = Math.max(0, Math.floor(f)), k = f - i, at = (j, q) => lerp(d[i * 6 + j], d[Math.min(n - 1, i + 1) * 6 + j], k) / q;
  const s = at(0, 20), lat = at(1, 50), over = t / GSTEP > n - 1; G.gap = G.s - s;
  if (state === 'play' && G.t > 4) {
    if (over && s < track.length - 5 && G.gap > 5 && !G.farther) { G.farther = true; pop('MÉS LLUNY QUE MAI!', 'good'); sfx.full(); }
    else if (!over && G.gap > 3 && !G.passed) { G.passed = true; pop('AVANÇES EL FANTASMA!', 'good'); }
    else if (G.gap < -12) G.passed = false;
  }
  if (over || G.gap > 6 || G.gap < -240) return;
  ghost.visible = true;
  spot(s, lat, ghost.position); ghost.position.y += at(2, 50) + 0.02;
  ghost.rotation.set(Math.atan(track.slope(s)) + at(5, 50) * 0.62, -track.heading(s) + at(3, 100), -at(4, 100));
  ghostMat.opacity = 0.1 + 0.6 * smooth((Math.abs(G.gap) - 1) / 7);
}

// Tanca la partida un sol cop: rècord i fantasma nou
function settle() {
  if (G.res) return G.res;
  const pts = Math.round(G.score), rec = pts > G.best;
  if (rec) { store.set('best2.' + theme, pts); store.set('ghost.' + theme, { len: track.length, d: G.rec }); }
  return (G.res = { pts, rec, best: G.best, miss: G.best - pts });
}
const goal = (r) => (r.rec ? 'NOU RÈCORD: ' + r.pts + '!' : r.miss === 0 ? 'HAS EMPATAT EL TEU RÈCORD!' : (r.miss === 1 ? "T'ha faltat 1 punt" : "T'han faltat " + r.miss + ' punts') + ' per al rècord');

function win() {
  setState('win'); audio.stop(); sfx.win(); G.endT = 0; G.nitro = 0;
  G.score += G.hp * 100; settle();
  big('ARRIBADA!');
}

function finish(won) {
  const r = settle(), pts = r.pts;
  $('endTitle').textContent = won ? 'HAS ARRIBAT!' : G.reason === 'vaca' ? "T'HA ENVESTIT UNA VACA!" : G.reason === 'barranc' ? 'HAS CAIGUT AL BARRANC!' : G.reason === 'arbre' ? "T'HAS MENJAT UN ARBRE!" : G.reason === 'cotxe' ? "T'HA ENVESTIT UN COTXE!" : 'GAME OVER';
  $('endSub').textContent = won ? track.theme.dest : 'Et faltaven ' + Math.max(1, Math.round(track.length - G.s)) + ' m';
  const rows = [['Punts', pts], ['Temps', Math.floor(G.t / 60) + ':' + String(Math.floor(G.t % 60)).padStart(2, '0')], ['Millor combo', 'x' + Math.max(1, G.maxCombo)], ['Salts', G.jumps], ['Wheelie', Math.round(G.wheelieM) + ' m'], ['Derrapades', Math.round(G.driftM) + ' m']];
  $('endStats').replaceChildren(...rows.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
  $('endBest').textContent = goal(r);
  setState('end');
}

// ── POSA EN ESCENA LA MOTO I LA CÀMERA ───────────────
function poseBike(dt) {
  const h = track.heading(G.s), c = G.crash;
  if (c) return poseCrash(dt, c);
  const slide = state === 'play' ? G.slide : (G.slide *= Math.exp(-5 * dt));
  spot(G.s, G.lat - Math.sin(slide) * 0.75, bike.root.position); bike.root.position.y += G.y + 0.02;
  // inclinacions del terreny fora del camí
  const gh = world.height(G.s, G.lat), away = Math.abs(G.lat) > ROAD - 0.5 && !G.air;
  const side = away ? Math.atan((world.height(G.s, G.lat + 0.5) - world.height(G.s, G.lat - 0.5))) : 0, rise = away ? Math.atan((world.height(G.s + 1.4, G.lat) - gh) / 1.4) : 0;
  G.side = lerp(G.side || 0, side, Math.min(1, 10 * dt)); G.rise = lerp(G.rise || 0, rise, Math.min(1, 10 * dt));
  const curv = track.curvature(G.s);
  const leanT = clamp(Math.atan(curv * G.assist * G.v * G.v / 22) + G.vlat * 0.055, -0.72, 0.72);
  G.lean += (leanT - G.lean) * Math.min(1, 9 * dt);
  const rough = G.air ? 0 : (G.off ? 0.05 : theme === 'terra' ? 0.02 : 0.005) * Math.min(1, G.v / 20);
  bike.root.rotation.set(Math.atan(track.slope(G.s)) * (G.air ? 0.4 : 1) + G.rise, -h - G.psi - slide, -G.lean + G.side * 0.6);
  const flight = G.air ? clamp(G.vy * 0.035, -0.22, 0.3) : 0;
  bike.pitch.rotation.x = Math.max(G.wheelie * 0.62, 0) + flight + Math.sin(time * 31) * rough * 0.5;
  bike.pitch.position.y = Math.abs(Math.sin(time * 23)) * rough;
  bike.rear.rotation.x -= G.v * dt / 0.33; bike.front.rotation.x -= G.v * dt / 0.35;
  bike.steer.rotation.y = clamp(-G.vlat * 0.022 - curv * G.assist * 9 + slide * 1.15, -0.55, 0.55);
  bike.rider.rotation.z = -clamp(G.vlat * 0.012, -0.12, 0.12);
  bike.rider.position.y = riderHome.y + (G.air ? 0.07 : 0);
  bike.head.rotation.set(-bike.pitch.rotation.x * 0.7, -clamp(curv * G.assist * 28 + G.vlat * 0.03 - slide * 0.7, -0.55, 0.55), G.lean * 0.55);
  bike.root.visible = !(G.inv > 0 && state === 'play' && Math.floor(G.inv * 14) % 2);
  glow.scale.setScalar(state === 'win' || G.v < 5 ? 2.2 : 1.2);
}
function poseCrash(dt, c) {
  bike.root.visible = true;
  c.vb = Math.max(0, c.vb - 17 * dt); G.s += c.vb * dt; G.v = c.vb; G.lat += G.reason === 'barranc' ? Math.min(c.vb, 12) * 0.9 * dt : -c.spin * c.vb * 0.05 * dt;
  spot(G.s, G.lat, bike.root.position); bike.root.position.y += 0.12;
  const k = smooth(G.endT / 0.45);
  bike.root.rotation.set(0, -c.h + c.spin * smooth(G.endT / 1.1) * 1.9, c.spin * k * 1.4);
  bike.pitch.rotation.x = Math.max(0, 0.5 * (1 - G.endT * 2));
  const r = bike.rider;
  if (c.t === undefined) { scene.attach(r); c.t = 0; c.p0 = r.position.clone(); const fh = c.h + (G.reason === 'barranc' ? 0.45 : 0); c.fwd = new THREE.Vector3(Math.sin(fh), 0, -Math.cos(fh)); c.s0 = G.s; }
  c.t += dt;
  const land = 1.05, tt = Math.min(c.t, land), slide = Math.min(Math.max(0, c.t - land), 0.6), d = -c.rv.z * (tt + slide * (1 - slide * 0.7) * 0.8);
  const floor = track.elevation(c.s0 + d) + world.height(c.s0 + d, G.lat);
  r.position.copy(c.p0).addScaledVector(c.fwd, d);
  r.position.y = Math.max(c.p0.y + c.rv.y * tt - 8.4 * tt * tt, floor + 0.12);
  r.rotation.set(-tt / land * Math.PI * 1.5, -c.h, 0, 'YXZ');
  if (c.t >= land) r.position.y = floor + 0.12;   // acaba estirat d'esquena, sobre la motxilla
  if (c.vb > 2 && Math.random() < dt * 60) dust(2, true);
}

function poseCamera(dt) {
  const land = camera.aspect > 1;
  let fov = 60, stiff = 12;
  if (state === 'menu' || state === 'options') {
    const a = 1.55 + Math.cos(time * 0.2) * 1.0, d = land ? 4.3 : 5.2, h = track.heading(G.s);
    track.pos(G.s, G.lat, v1);
    v2.set(Math.sin(h + a) * d, 1.35 + Math.sin(time * 0.31) * 0.35, -Math.cos(h + a) * d).add(v1);
    // mirem al costat perquè la moto quedi a la dreta del menú
    v3.subVectors(v1, v2).setY(0).normalize();
    v1.addScaledVector(v3.set(v3.z, 0, -v3.x), land ? 1.35 : 0); v1.y += land ? 1.0 : 0.75;
    camPos.copy(v2); camLook.copy(v1); fov = land ? 46 : 58;
  } else if (state === 'win' || (state === 'end' && !G.crash)) {
    const k = smooth(G.endT / 2.6), a = Math.PI + k * (2.3 + G.endT * 0.07), d = lerp(5, 5.6, k), h = track.heading(G.s);
    track.pos(G.s, G.lat, v1);
    camPos.set(Math.sin(h + a) * d, lerp(2.4, 1.7, k), -Math.cos(h + a) * d).add(v1); camLook.copy(v1); camLook.y += 1.1;
  } else {
    const back = lerp(5.6, 6.8, G.nitro > 0 ? 1 : 0);
    if (G.crash) { spot(G.s - 6, G.lat * 0.75, v1); v1.y += 3; spot(G.s + 3, G.lat, v2); v2.y += 0.5; stiff = 5; } else {
      const cl = Math.abs(G.lat) > 5 ? G.lat - Math.sign(G.lat) * 0.9 : G.lat * 0.82;
      spot(G.s - back, cl, v1); v1.y = Math.max(v1.y, bike.root.position.y - G.y - 0.6) + 3.15 + G.y * 0.45;
      const far = Math.abs(G.lat) > 5 ? G.lat * 0.8 - Math.sign(G.lat) * 1.25 : G.lat * 0.55;
      track.pos(G.s + 13, far, v2); v2.y += world.height(G.s + 13, far) * 0.6; v2.y += 0.35 + G.y * 0.25;
      // quan la moto va per lliure, la càmera la segueix a ella i no al camí
      G.cam = lerp(G.cam || 0, Math.max(1 - G.assist, smooth((Math.abs(G.psi) - 0.3) / 0.4)), Math.min(1, 5 * dt));
      G.camA = lerp(G.camA || 0, G.psi, Math.min(1, 7 * dt));
      if (G.cam > 0.001) {
        const a = track.heading(G.s) + G.camA, p = bike.root.position, sx = Math.sin(a), sz = -Math.cos(a);
        const bx = G.lat - Math.sin(G.camA) * back, gy = track.elevation(G.s - back * Math.cos(G.camA)) + world.height(G.s - back * Math.cos(G.camA), bx);
        v3.set(p.x - sx * back, Math.max(gy, p.y - G.y - 0.6) + 3.15 + G.y * 0.45, p.z - sz * back); v1.lerp(v3, G.cam);
        v3.set(p.x + sx * 13, p.y - G.y + 0.35 + G.y * 0.25, p.z + sz * 13); v2.lerp(v3, G.cam);
      }
    }
    // no seguim la pendent bruscament
    if (camPos.lengthSq() === 0) { camPos.copy(v1); camLook.copy(v2); }
    camPos.x = v1.x; camPos.z = v1.z; camPos.y += (v1.y - camPos.y) * Math.min(1, stiff * dt);
    camLook.lerp(v2, G.crash ? Math.min(1, stiff * dt) : 1);
    fov = 61 + clamp((G.v - 40) * 0.6, 0, 18);
  }
  camera.position.copy(camPos);
  if (G.shake > 0) { camera.position.x += RND(G.shake * 0.16); camera.position.y += RND(G.shake * 0.12); }
  camera.lookAt(camLook);
  if (state === 'play') camera.rotateZ(-G.lean * 0.1);
  if (camera.aspect < 1) fov = Math.min(88, fov * 1.22);
  if (camera.fov !== fov) camera.fov = (state === 'menu' || state === 'options') ? fov : lerp(camera.fov, fov, Math.min(1, 5 * dt));
  camera.updateProjectionMatrix();

  // el sol segueix la moto, alineat a la graella del mapa d'ombres
  spot(G.s + (state === 'play' ? 11 : 1), G.lat * 0.7, v1);
  const g = 52 / sun.shadow.mapSize.x * 8; v1.x = Math.round(v1.x / g) * g; v1.y = Math.round(v1.y / g) * g; v1.z = Math.round(v1.z / g) * g;
  sun.target.position.copy(v1); sun.position.copy(v1).addScaledVector(v2.set(...track.theme.sunLight).normalize(), 100);
  fill.target.position.copy(camLook); fill.position.copy(camera.position); fill.position.y += 3;
}

// ── HUD ──────────────────────────────────────────────
const HEART = '<svg viewBox="0 0 7 6" shape-rendering="crispEdges"><path d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z"/><path class="h" d="M1 1h1v1H1z"/></svg>';
$('hearts').innerHTML = HEART.repeat(7);
const hud = {}, setText = (id, t) => { if (hud[id] !== t) { hud[id] = t; $(id).textContent = t; } };
function drawHud(dt) {
  if (hud.hp !== G.hp) { hud.hp = G.hp; [...$('hearts').children].forEach((h, i) => h.classList.toggle('off', i >= G.hp)); $('hearts').classList.toggle('low', G.hp <= 2); }
  const p = clamp(G.s / track.length, 0, 1), mult = multOf();
  setText('pts', String(Math.round(G.score)).padStart(6, '0'));
  setText('kmh', String(Math.round(G.v * 3.6)));
  setText('mult', mult > 1 ? 'x' + mult : ''); $('combo').style.setProperty('--h', mult); $('comboFill').style.width = (mult > 1 ? clamp(G.comboT / 5, 0, 1) * 100 : 0) + '%';
  $('combo').classList.toggle('on', mult > 1);
  setText('gap', G.gap === null || G.gap === undefined ? '' : 'FANTASMA ' + (G.gap >= 0 ? '+' : '−') + Math.abs(Math.round(G.gap)) + ' m'); $('gap').classList.toggle('neg', G.gap < 0);
  $('progGhost').hidden = G.gap === null || G.gap === undefined; if (G.gap !== null && G.gap !== undefined) $('progGhost').style.left = clamp((G.s - G.gap) / track.length, 0, 1) * 100 + '%';
  setText('progTxt', track.theme.dest + ' · ' + (Math.max(0, track.length - G.s) / 1000).toFixed(1).replace('.', ',') + ' km');
  $('progFill').style.width = p * 100 + '%'; $('progBike').style.left = p * 100 + '%';
  $('turboFill').style.width = (G.nitro || G.boost) * 100 + '%'; $('bT').classList.toggle('ready', G.boost >= 0.3 && !G.nitro); $('bT').classList.toggle('full', G.boost >= 1 && !G.nitro);
  $('wheelieFill').style.transform = `scaleY(${G.stamina.toFixed(3)})`; $('bW').classList.toggle('tired', G.tired);
  document.body.classList.toggle('nitro', G.nitro > 0 && state === 'play');
  G.flash = Math.max(0, G.flash - dt * 2.6); G.heal = Math.max(0, G.heal - dt * 2.2); G.shake = Math.max(0, G.shake - dt * 1.6);
  const t = $('tint').style; t.opacity = Math.max(G.flash * 0.5, G.heal * 0.34).toFixed(2); t.background = G.flash > 0 ? '#ff2a14' : '#3ce06a';
}
let warned = null;
function warn(o) {
  if (o === warned) return; warned = o;
  const w = $('warn'); w.classList.toggle('on', !!o);
  if (o) { w.textContent = o.k.label; w.style.color = o.k.color; if (o.type === 'cotxe') sfx.horn(); }
}
function pop(text, cls = '') {
  const s = document.createElement('span'); s.textContent = text; s.className = cls;
  while ($('pops').childElementCount > 2) $('pops').firstChild.remove();
  [...$('pops').children].forEach((c, i, a) => { c.style.top = 52 - (a.length - i) * 7 + '%'; });
  s.addEventListener('animationend', () => s.remove()); $('pops').append(s);
}
function big(text) { const s = document.createElement('span'); s.textContent = text; $('big').replaceChildren(s); s.addEventListener('animationend', () => s.remove()); }

// ── FLUX DEL JOC ─────────────────────────────────────
function startGame(name, quick) {
  audio.unlock(); loadTheme(name); freshRun(); warn(null); $('pops').replaceChildren(); $('big').replaceChildren();
  bike.pitch.add(bike.rider); bike.rider.position.copy(riderHome); bike.rider.rotation.set(0, 0, 0, 'XYZ');
  IN.left = IN.right = IN.wheelie = false; IN.boost = false; tiltBase = null;
  if (quick) { G.quick = true; G.count = 2.2; big('SOM-HI!'); }
  setState('count'); audio.start();
}
function toMenu() {
  audio.stop(); loadTheme('terra'); freshRun(); warn(null); $('pops').replaceChildren(); $('big').replaceChildren();
  bike.pitch.add(bike.rider); bike.rider.position.copy(riderHome); bike.rider.rotation.set(0, 0, 0, 'XYZ');
  G.s = 200; G.v = 14; G.plan = [];
  for (const n of ['terra', 'muntanya']) { const b = store.get('best2.' + n, 0); $('best' + n[0].toUpperCase() + n.slice(1)).textContent = b ? 'Rècord ' + b : ''; }
  setState('menu');
}
let resumeTo = 'play';
function pause() { if (state !== 'play' && state !== 'count') return; resumeTo = state; setState('pause'); audio.pause(); }
function resume() { if (state !== 'pause') return; setState(resumeTo); audio.resume(); }

function tick(dt) {
  time += dt;
  if (state === 'count') {
    const a = Math.ceil(3 - G.count); G.count += dt * 1.25; const b = Math.ceil(3 - G.count);
    if (G.count - dt * 1.25 === 0 || (b !== a && b > 0)) { big(String(b)); sfx.tick(); }
    updateObstacles(0);
    if (G.count >= 3) { setState('play'); if (!G.quick) big('SOM-HI!'); sfx.go(); G.v = G.quick ? 16 : 6; }
  } else if (state === 'play') step(dt);
  else if (state === 'menu' || state === 'options') {
    cruise(dt, 14); if (G.s > track.length - 300) { G.s = 200; }
  } else if (state === 'crash') { G.endT += dt; updateObstacles(dt); $('retry').classList.toggle('on', G.endT > 0.55); if (G.endT > 3.4) finish(false); }
  else if (state === 'win' || state === 'end') {
    G.endT += dt;
    if (!G.crash) {
      cruise(dt, clamp((track.length + 98 - G.s) * 0.42, 0, 26));
      if (Math.random() < dt * 45) confetti();
      if (state === 'win' && G.endT > 5.2) finish(true);
    } else updateObstacles(0);
  }
  poseBike(dt); poseGhost(G.t); solid.update(dt); fire.update(dt);
  poseCamera(dt);
  world.update(G.s, camera, time, isHigh() ? (touch ? 9 : 12) : 7);
  if (state === 'play' || state === 'count') audio.engine(state === 'count' ? 3 + Math.abs(Math.sin(time * 5)) * 5 : G.v, (G.nitro > 0 ? 1 : 0) + G.wheelie * 0.3);
  if (state === 'play') audio.skid(G.air ? 0 : smooth((Math.abs(G.slide) - 0.12) / 0.4), theme === 'muntanya' && !G.off);
  else if (state === 'win') audio.engine(G.v, 0, G.v > 2);
  drawHud(dt);
}

let last = 0, slow = 0, frames = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const real = (now - last) / 1000; last = now;
  if (state === 'load') return;
  const dt = Math.min(real, 0.05);
  if (state !== 'pause') {
    const n = Math.max(1, Math.ceil(dt / (1 / 60) - 0.05));
    for (let i = 0; i < n; i++) tick(dt / n);
  }
  draw();
  // qualitat automàtica: baixa un graó si el dispositiu no arriba a ~40 fps
  if (opts.quality === 'auto' && state === 'play' && real < 0.25) {
    frames++; if (real > 0.025) slow++;
    if (frames >= 90) { if (slow > 45 && autoLevel > 0.5) { autoLevel -= 0.25; resize(); } frames = slow = 0; }
  }
}

// ── CONTROLS ─────────────────────────────────────────
const KEYS = { Shift: 'boost', ArrowDown: 'boost', s: 'boost', S: 'boost', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'wheelie', w: 'wheelie', W: 'wheelie', ' ': 'wheelie' };
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (state === 'pause') resume(); else if (state === 'options') closeOptions(); else pause(); return; }
  if (state === 'menu' && !e.repeat && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    const b = [...document.querySelectorAll('#menu button')], i = b.indexOf(document.activeElement);
    b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus(); e.preventDefault(); return;
  }
  if (!e.repeat && (e.key === ' ' || e.key === 'Enter') && (state === 'crash' || (state === 'end' && document.activeElement?.tagName !== 'BUTTON'))) { retry(); e.preventDefault(); return; }
  if (KEYS[e.key] === 'boost' && e.repeat) return;
  if ((state === 'play' || state === 'count') && KEYS[e.key]) { IN[KEYS[e.key]] = true; e.preventDefault(); }
});
// Reintent instantani: toca la pantalla (o espai) i tornes a córrer
function retry() { if (state === 'end' || (state === 'crash' && G.endT > 0.55)) startGame(theme, true); }
$('retry').addEventListener('pointerdown', (e) => { e.preventDefault(); retry(); });
$('bT').addEventListener('pointerdown', (e) => { e.preventDefault(); IN.boost = true; $('bT').classList.add('on'); });
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('bT').addEventListener(n, () => $('bT').classList.remove('on'));
$('bT').addEventListener('contextmenu', (e) => e.preventDefault()); $('bT').tabIndex = -1;
addEventListener('keyup', (e) => { if (KEYS[e.key] && KEYS[e.key] !== 'boost') IN[KEYS[e.key]] = false; });
for (const [id, k] of [['bL', 'left'], ['bR', 'right'], ['bW', 'wheelie']]) {
  const el = $(id), up = () => { IN[k] = false; el.classList.remove('on'); };
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch { /* punter ja alliberat */ } IN[k] = true; el.classList.add('on'); });
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  el.addEventListener('contextmenu', (e) => e.preventDefault()); el.tabIndex = -1;
}

addEventListener('deviceorientation', (e) => {
  if (!opts.tilt || e.gamma === null) return;
  const a = screen.orientation?.angle ?? window.orientation ?? 0;
  const raw = a === 90 ? e.beta : a === 270 || a === -90 ? -e.beta : e.gamma;
  if (tiltBase === null) tiltBase = raw;
  tiltValue = clamp((raw - tiltBase) / 22, -1, 1);
});
async function toggleTilt() {
  if (!opts.tilt) {
    const D = window.DeviceOrientationEvent;
    if (!D) return;
    if (D.requestPermission) { try { if (await D.requestPermission() !== 'granted') return; } catch { return; } }
  }
  opts.tilt = !opts.tilt; tiltBase = null; tiltValue = 0; showOpts();
}

function showOpts() {
  const v = { quality: { auto: 'AUTO', alta: 'ALTA', baixa: 'BAIXA' }[opts.quality], pixel: opts.pixel ? 'SÍ' : 'NO', tilt: opts.tilt ? 'SÍ' : 'NO', motor: opts.motor ? 'SÍ' : 'NO' };
  document.querySelectorAll('.opt').forEach((b) => { b.querySelector('b').textContent = v[b.dataset.opt]; });
  $('snd').classList.toggle('muted', opts.muted);
}
const closeOptions = () => setState('menu');
document.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => {
  const k = b.dataset.opt;
  if (k === 'tilt') return void toggleTilt();
  if (k === 'quality') { opts.quality = { auto: 'alta', alta: 'baixa', baixa: 'auto' }[opts.quality]; autoLevel = 1; } else opts[k] = !opts[k];
  audio.setMotor(opts.motor); saveOpts(); showOpts(); resize();
}));
$('optBtn').addEventListener('click', () => setState('options'));
$('optBack').addEventListener('click', closeOptions);
document.querySelectorAll('[data-theme]').forEach((b) => b.addEventListener('click', () => startGame(b.dataset.theme)));
document.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => (b.dataset.act === 'menu' ? toMenu() : startGame(theme, true))));
$('pauseBtn').addEventListener('click', pause);
$('resumeBtn').addEventListener('click', resume);
$('snd').addEventListener('click', () => { opts.muted = !opts.muted; audio.setMuted(opts.muted); if (!opts.muted && state !== 'pause') audio.resume(); saveOpts(); showOpts(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.pause(); } });
addEventListener('pagehide', () => audio.pause());

// ── ARRENCADA ────────────────────────────────────────
audio.setMotor(opts.motor); audio.setMuted(opts.muted);
showOpts(); resize();
Promise.race([document.fonts?.load('24px "Press Start 2P"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}).then(() => {
  toMenu();
  requestAnimationFrame(loop);
});

if (new URLSearchParams(location.search).has('debug')) {
  window.TR = { get G() { return G; }, get state() { return state; }, get track() { return track; }, get world() { return world; }, IN, tick, renderer, scene, camera, startGame, toMenu, audio, KIND, draw, post, hold: () => { state = 'load'; } };
}
