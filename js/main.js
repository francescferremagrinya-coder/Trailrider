import * as THREE from '../vendor/three.min.js';
import { ROAD, Track, clamp, lerp, rng, smooth } from './track.js?v=45';
import { World } from './world.js?v=45';
import { makeBike, obstacleGeometries, sceneryGeometry, voxMat } from './models.js?v=45';
import { Particles } from './fx.js?v=45';
import { audio, sfx } from './audio.js?v=45';
import { Post } from './post.js?v=45';
import { COMA, LOCALE, lang, missing, tr, trPage } from './i18n.js?v=45';
import { CASCS, JAQUETES, MOTOS, PANTALONS, SPEED, STAGES, goalText } from './stages.js?v=45';
import { THEMES } from './track.js?v=45';
import { answerDare, flush, forget, loadProg, makeDare, myRun, online, openDare, player, ranking, send, openGhost, putProg, rename, saveGhost, topGhosts, why } from './online.js?v=45';

trPage();

// Mode festa: aquesta pàgina és el tros de pantalla d'un jugador. La sala (festa.js) mana els comandaments i el ritme; aquí no es desa res
const slot = +(new URLSearchParams(location.search).get('festa') ?? -1), hall = slot >= 0 && parent !== window ? parent.FESTA : null;
if (hall) { document.body.classList.add('festa'); try { navigator.vibrate = (p) => hall.vibra(slot, p); } catch { /* sense vibració */ } }

const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('trailrider.' + k)) ?? d; } catch { return d; } },
  set(k, v) { if (hall) return; try { localStorage.setItem('trailrider.' + k, JSON.stringify(v)); } catch { /* mode privat */ } },
};
const VERSIO = 45;
const opts = { quality: 'auto', pixel: false, tilt: false, motor: true, muted: false, ...store.get('opts', {}), tilt: false };
const saveOpts = () => store.set('opts', opts);

// ── PROGRÉS ──────────────────────────────────────────
const blank = () => ({ pts: 0, stars: {}, best: {}, time: {}, motos: ['tenere'], cascs: ['teu'], jaquetes: ['teva'], pantalons: ['teus'], moto: 'tenere', casc: 'teu', jaqueta: 'teva', pantalo: 'teus', seen: 0 });
const prog = { ...blank(), ...store.get('prog', {}) };
if (!(prog.v >= 9)) { prog.best = {}; prog.time = {}; }
if (!(prog.v >= 10)) { for (const k of ['tor', 'picnegre']) { delete prog.best[k]; delete prog.time[k]; } } // les pistes han canviat: rècords nous
// motos que ja no hi són: es tornen els punts que van costar
for (const [id, cost] of [['rally', 15000], ['enduro', 60000], ['contra', 90000]]) if (prog.motos.includes(id)) { prog.pts += cost; prog.motos = prog.motos.filter((m) => m !== id); if (prog.moto === id) prog.moto = 'tenere'; }
if (prog.motos.includes('expe') && !(prog.v >= 11)) prog.pts += 23000; // ara costa menys
if (prog.v === 11) for (const [id, dif] of [['dr', 4000], ['intruder', 23000]]) if (prog.motos.includes(id)) prog.pts += dif; // ara costen menys
if ((prog.v === 11 || prog.v === 12) && prog.motos.includes('cf')) prog.pts += 12000;
if (!(prog.v >= 14)) { delete prog.best.llessui; delete prog.time.llessui; } // la pista és una altra: rècords nous
prog.v = 14;
const saveProg = () => { store.set('prog', prog); syncSoon(); };
store.set('prog', prog);
// Ajunta el progrés d'un altre lloc: es queda el millor de cada cosa. Els punts són els guanyats en total menys el que costa el que tens
const SHELF = [['motos', 'moto', MOTOS], ['cascs', 'casc', CASCS], ['jaquetes', 'jaqueta', JAQUETES], ['pantalons', 'pantalo', PANTALONS]];
const worth = (p) => SHELF.reduce((n, [k, , all]) => n + all.reduce((q, x) => q + (Array.isArray(p[k]) && p[k].includes(x.id) ? x.cost || 0 : 0), 0), 0);
function mergeProg(o, wear) {
  if (!o || typeof o !== 'object') return;
  const num = (x) => (Number.isFinite(x) && x > 0 ? x : 0), mine = num(prog.pts) + worth(prog), theirs = num(o.pts) + worth(o), won = wear ? mine + theirs : Math.max(mine, theirs); // en entrar per primer cop, el que s'ha guanyat aquí se suma
  for (const { id } of STAGES) {
    const s = o.stars?.[id], b = num(o.best?.[id]), t = num(o.time?.[id]);
    if (Array.isArray(s)) prog.stars[id] = [0, 1, 2].map((i) => !!(prog.stars[id]?.[i] || s[i]));
    if (b > (prog.best[id] || 0)) prog.best[id] = b;
    if (t && (!prog.time[id] || t < prog.time[id])) prog.time[id] = t;
  }
  for (const [k, one, all] of SHELF) {
    prog[k] = all.map((x) => x.id).filter((id) => prog[k].includes(id) || (Array.isArray(o[k]) && o[k].includes(id)));
    if (wear && prog[k].includes(o[one])) prog[one] = o[one];
  }
  prog.pts = Math.max(0, won - worth(prog)); store.set('prog', prog);
}
// Sempre llegeix, ajunta i desa: així un lloc que feia dies que no s'obria no trepitja el que has fet a l'altre
let syncT = 0, syncing = null;
function syncSoon() { clearTimeout(syncT); if (online && player()) syncT = setTimeout(sync, 1500); }
function sync(wear = false) {
  clearTimeout(syncT); if (!online || !player()) return Promise.resolve();
  return syncing = (syncing || Promise.resolve()).then(async () => {
    const id = player()?.id, far = id && await loadProg(); if (!id || player()?.id !== id) return;
    mergeProg(far, wear); if (JSON.stringify(far) !== JSON.stringify(prog)) await putProg(prog);
  }).catch(() => { /* sense connexió: es tornarà a provar */ }).then(() => { syncing = null; if (state === 'menu' || state === 'map') showWallet(); });
}
const starsOf = (id) => (prog.stars[id] || []).filter(Boolean).length, starTotal = () => STAGES.reduce((n, t) => n + starsOf(t.id), 0);
const before = (i) => { do i--; while (i > 0 && STAGES[i].extra); return STAGES[i]; }; // la fase que cal haver acabat
const unlocked = (i) => i === 0 || (!!prog.stars[before(i).id]?.[0] && starTotal() >= (STAGES[i].need || 0));
const fmt = (n) => Math.round(n).toLocaleString(LOCALE);

// ── RENDER ───────────────────────────────────────────
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('fatal').hidden = false; $('fatal').textContent = tr('Aquest navegador no pot mostrar gràfics 3D (WebGL). Prova-ho amb la versió més recent de Chrome, Safari o Firefox.'); throw e; }
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const post = new Post(renderer);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.3, 3200);
const sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight(), fill = new THREE.DirectionalLight();
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 10, far: 220 });
sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0006;
scene.add(sun, sun.target, hemi, fill, fill.target);

let autoLevel = hall && (hall.n > 2 || matchMedia('(pointer: coarse)').matches) ? 0.75 : 1;               // 1 = alta, 0.5 = baixa (només en mode automàtic)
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

// La moto, el casc i la roba triats es construeixen un sol cop i es guarden
let bike, ghost, moto = MOTOS[0], duel = null, foe = null; // duel: el repte que s'està corrent; foe: el rival que es veu a la pista (el del repte o el número 1)
const garage = new Map(), riderHome = new THREE.Vector3();
const ghostMat = new THREE.MeshLambertMaterial({ color: 0x9adcff, emissive: 0x0f4c78, vertexColors: true, transparent: true, opacity: 0.5 });
const glow = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), new THREE.MeshBasicMaterial({ color: 0xff5020, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
const lamp = new THREE.SpotLight(0xffe6b0, 2600, 120, 0.55, 0.7, 1.7);
function build(motoId, cascId, jaqId, panId) {
  const moto = MOTOS.find((m) => m.id === motoId) || MOTOS[0];
  const casc = CASCS.find((c) => c.id === cascId) || CASCS[0], jaq = JAQUETES.find((c) => c.id === jaqId) || JAQUETES[0], pan = PANTALONS.find((c) => c.id === panId) || PANTALONS[0], key = [moto, casc, jaq, pan].map((o) => o.id).join('|');
  let e = garage.get(key);
  if (!e) {
    const b = makeBike({ paint: moto.paint, kit: moto.kit, look: casc.look, jaqueta: jaq.look, pantalons: pan.look }), g = b.root.clone(true);
    b.root.rotation.order = g.rotation.order = 'YXZ';
    g.traverse((m) => { if (m.isMesh) { m.material = ghostMat; m.castShadow = m.receiveShadow = false; } });
    if (hall) for (const k of ['pitch', 'rear', 'front']) b[k].name = k;
    const s = hall ? b.root.clone(true) : null; // còpia amb els colors de veritat, per als rivals de la festa
    garage.set(key, e = { b, g, s });
    // no en guardem més de 8: allibera la més antiga que no es faci servir
    if (garage.size > (hall ? 40 : 8)) for (const [k, o] of garage) if (o.b !== bike && o.g !== ghost && k !== key) { for (const q of [o.b.root, o.b.rider]) q.traverse((m) => { if (m.isMesh && m !== glow) { m.geometry.dispose(); m.material.map?.dispose(); } }); garage.delete(k); break; }
  }
  return e;
}
function setBike(motoId, cascId, jaqId = prog.jaqueta, panId = prog.pantalo) {
  moto = MOTOS.find((m) => m.id === motoId) || MOTOS[0];
  if (hall?.igual) moto = { ...MOTOS[0], id: moto.id, kit: moto.kit, so: moto.so }; // motos igualades: només canvia l'aspecte
  const e = build(motoId, cascId, jaqId, panId);
  if (bike) scene.remove(bike.root, ghost);
  bike = e.b; ghost = foe ? build(foe.moto, foe.casc, foe.jaqueta, foe.pantalo).g : e.g; ghost.visible = false;
  ghostMat.color.set(foe ? 0xffffff : 0x9adcff); ghostMat.emissive.set(foe ? 0x141a20 : 0x0f4c78); riderHome.copy(bike.riderHome ||= bike.rider.position.clone());
  glow.position.set(0, moto.kit === 'custom' ? 0.6 : 0.91, moto.kit === 'custom' ? 0.45 : 0.38); bike.chassis.add(glow);
  lamp.position.set(0, 1.35, -1.5); lamp.target.position.set(0, 0.2, -16); bike.root.add(lamp.target);
  audio.setTone(moto.so); if (lamp.parent) bike.root.add(lamp);
  scene.add(bike.root, ghost);
}
setBike(prog.moto, prog.casc);
const solid = new Particles(scene, 260, new THREE.MeshLambertMaterial());
const aigua = new Particles(scene, 560, new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.8, emissive: 0x24404c }));
const fire = new Particles(scene, 120, new THREE.MeshBasicMaterial());

// ── ESTAT ────────────────────────────────────────────
let track, world, G, stage = STAGES[1], state = 'load', time = 0;
const obsGeo = obstacleGeometries(ROAD);
const V = () => new THREE.Vector3(), v1 = V(), v2 = V(), v3 = V(), camPos = V(), camLook = V();

const FRONT = new Set(['duel', 'menu', 'options', 'map', 'garage', 'rank']);
function setState(s) { state = s; document.body.dataset.state = s; }

function loadStage(st) {
  stage = st;
  if (track?.id === st.id) return;
  world?.dispose();
  track = new Track(st); world = new World(scene, track, obsGeo);
  const t = track.theme;
  if (t.night || track.tunnels) bike.root.add(lamp); else lamp.removeFromParent();
  scene.fog = new THREE.Fog(t.sky.low, ...t.fog);
  sun.color.setHex(t.sun[0]); sun.intensity = t.sun[1];
  hemi.color.setHex(t.hemi[0]); hemi.groundColor.setHex(t.hemi[1]); hemi.intensity = t.hemi[2];
  fill.color.setHex(t.fill[0]); fill.intensity = t.fill[1];
}

const usePost = () => post.ok && (opts.quality === 'alta' || (opts.quality === 'auto' && autoLevel > 0.8));
const sunDir = new THREE.Vector3();
// A dins dels túnels la llum baixa i s'encén el far
let gloom = -1;
function dim() {
  if (!track.tunnels && !stage.carpes) { gloom = -1; return; }
  if (stage.carpes) { const k = track.tent(G.s + 3); if (Math.abs(k - gloom) < 0.004) return; gloom = k; const t = track.theme; hemi.intensity = t.hemi[2] * (1 - 0.55 * k); fill.intensity = t.fill[1] * (1 - 0.5 * k); sun.intensity = t.sun[1] * (1 - 0.72 * k); return; }
  let k = 0; for (const [a, b, q] of track.tunnels) k = Math.max(k, smooth((G.s - a + 6) / 14) * smooth((b + 4 - G.s) / 12) * (q ? 0.35 : 1));
  if (Math.abs(k - gloom) < 0.004) return; gloom = k; const t = track.theme;
  hemi.intensity = t.hemi[2] * (1 - 0.42 * k); fill.intensity = t.fill[1] * (1 - 0.6 * k); lamp.intensity = 900 * smooth(k * 1.6);
}
function draw() {
  dim();
  if (!usePost()) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  post.render(scene, camera, sunDir.set(...track.theme.sunSky).normalize(), track.theme.rays, state === 'play' && G.nitro > 0 ? 0.03 : 0.006);
}
// Posició al món seguint el terreny quan se surt del camí
function spot(s, lat, out) { track.pos(s, lat, out); out.y += world.height(s, lat); return out; }

let markN = 0;
function freshRun() {
  G?.obs?.forEach(removeObs);
  solid.clear(); fire.clear(); aigua.clear(); if (markN) { markN = 0; clearMarks(); }
  bike.rider.position.copy(riderHome); bike.rider.rotation.set(0, 0, 0);
  bike.root.rotation.set(0, 0, 0); bike.pitch.rotation.set(0, 0, 0);
  world.mend();
  const saved = store.get('rapid.' + stage.id, null) || store.get('ghost10.' + stage.id, null), hp = moto.vides;
  if ($('hearts').childElementCount !== hp) { $('hearts').innerHTML = HEART.repeat(hp); hud.hp = null; }
  G = {
    boost: 0, charged: false, multSeen: 1, rec: [], recT: 0, res: null, best: prog.best[stage.id] || 0, lost: 0, close: 0, bales: 0, clock: stage.limit * slack() || 0, cp: 0, pat: 34, hint: 0, ghost: hall ? null : foe ? foe.gravacio : saved?.len === track.length ? saved.d : null, passed: false, wheelT: 0,
    s: 8, lat: 0, vlat: 0, v: 0, y: 0, vy: 0, air: false, airT: 0, wheelie: 0, stamina: 1, tired: false, lean: 0,
    hp, inv: 0, nitro: 0, score: 0, combo: 0, comboT: 0, maxCombo: 0, jumps: 0, psi: 0, hold: 1, assist: 1, slide: 0, slideV: 0, push: 0, driftM: 0, driftT: 0, markS: 0, wheelieM: 0, t: 0, shake: 0, flash: 0, heal: 0,
    obs: [], next: 0, plan: planObstacles(), endT: 0, count: 0, off: false, crash: null,
  };
  camPos.set(0, 0, 0);
}

// ── OBSTACLES ────────────────────────────────────────
const KIND = {
  patrulla: { w: 0.88, l: 2.0, h: 1.4, deadly: 'cotxe', label: 'PATRULLA!', color: '#6aa8ff' },
  senglar: { w: 0.42, l: 0.75, h: 1, hurt: true, label: 'SENGLAR!', color: '#ff8a50' },
  cavall: { w: 0.62, l: 0.95, h: 1.7, deadly: 'cavall', label: 'CAVALL!', color: '#ff5a40' },
  home: { w: 0.4, l: 0.4, h: 2, passive: true },
  fardell: { w: 0.85, l: 0.7, h: 1.6, bale: true, label: 'FARDELL', color: '#ffd860' },
  roc: { w: 0.75, l: 0.6, h: 0.8, hurt: true, label: 'ROCA', color: '#c8ccd0' },
  cow: { w: 0.62, l: 0.95, h: 1.45, deadly: 'vaca', label: 'VACA!', color: '#ff5a40' },
  camio: { w: 1.2, l: 4.7, h: 3.5, deadly: 'cotxe', label: 'CAMIÓ!', color: '#ff5a40' },
  cotxe: { w: 0.88, l: 2.0, h: 1.35, deadly: 'cotxe', label: 'COTXE!', color: '#ff5a40' },
  bush: { w: 0.7, l: 0.5, h: 0.75, hurt: true, label: 'MATOLL', color: '#8be05a' },
  ciclista: { w: 0.3, l: 0.8, h: 1.6, hurt: true, label: 'CICLISTA', color: '#ffb050' },
  water: { w: 1.1, l: 0.9, h: 0.5, heal: true, label: '+1 VIDA', color: '#7dff8e' },
  cabirol: { w: 0.7, l: 0.8, h: 3, heal: true, label: '+1 VIDA', color: '#7dff8e' },
  nitro: { w: 0.7, l: 0.6, h: 2.2, nitro: true, label: 'RED BULL!', color: '#ffe040' },
  bump: { w: 99, l: 0.7, h: 0.3, ramp: true, label: 'WHEELIE = SALT!', color: '#ffc040' },
  bado: { w: 99, l: 0.5, h: 0.2, ramp: true, label: 'WHEELIE = SALT!', color: '#ffc040' },
};
const SEAT = { cadira: 1, balanci: 1 };
Object.assign(KIND, {
  cadira: { w: 1.12, l: 0.45, h: 3.2, hurt: true, label: 'PEL MIG!', color: '#ffc040' },
  balanci: { w: 1.05, l: 0.45, h: 3.2, hurt: true, label: 'COMPTE, ES MOU!', color: '#ff8a50' },
  toll: { w: 2, l: 1.7, h: 0.12, toll: true, label: 'TOLL!', color: '#7fc4ec' },
});
Object.assign(KIND, {
  // munts de terra: w mitja amplada, sk talús, l mitja pujada, top replà, fall baixada
  rampa: { w: 2.3, sk: 1.7, l: 4, top: 4, fall: 8, h: 1.5, kick: 5.2, v: 0.055, label: 'SALT!', color: '#7dff8e' },
  salt: { w: 3.6, sk: 1.8, l: 4.5, top: 6, fall: 9, h: 1.8, kick: 5.5, v: 0.07, label: 'SALT!', color: '#7dff8e' },
  dubbies: { w: 4.4, sk: 1.6, l: 9, h: 0.72, dubs: 3, label: 'DUBBIES! WHEELIE!', color: '#ffc040' },
  rampaG: { w: 4.2, l: 3.8, h: 1.7, kick: 6.2, v: 0.1, fusta: true, label: 'A LA RAMPA!', color: '#7dff8e' },
  cabra: { w: 0.42, l: 0.75, h: 1.3, hurt: true, label: 'CABRA!', color: '#ff8a50' },
  vagoneta: { w: 0.62, l: 0.95, h: 1.2, hurt: true, label: 'VAGONETA!', color: '#ff8a50' },
  tren: { w: 18, l: 1.3, h: 2.9, deadly: 'tren', label: 'TREN!', color: '#ff5a40' },
  escletxa: { w: 99, l: 0.6, h: 0.2, ramp: true, label: 'WHEELIE = SALT!', color: '#ffc040' },
  bola: { w: 0.6, l: 0.6, h: 1.1, hurt: true, label: 'MATOLL RODANT', color: '#e0b860' },
});
const SET = {
  viaverda: ['cabra', 'water', 'ciclista', 'roc'],
  monegros: ['cotxe', 'water', 'escletxa', 'bola'],  camp: ['cow', 'water', 'bump', 'bush'], priorat: ['cotxe', 'water', 'bado', 'ciclista'], bosc: ['cow', 'water', 'bump', 'roc'],
  lilla: ['cotxe', 'water', 'cotxe', 'ciclista'], llessui: ['cotxe', 'water', 'bump', 'roc'],
  port: ['cotxe', 'cabirol', 'bado', 'ciclista'], nit: ['cotxe', 'cabirol', 'bump', 'roc'], pic: ['cotxe', 'cabirol', 'bump', 'roc'],
};
const TUTORIAL = [['bush', 540, -1.6], ['bush', 594, 1.6], ['bump', 864, 0], ['nitro', 1148, 0], ['water', 1350, 1.5], ['bump', 1526, 0], ['bush', 1654, 0], ['bush', 1721, -2]];
const HINTS = [[50, 'GIRA AMB ◀ ▶|GIRA AMB ← →'], [405, 'ESQUIVA ELS MATOLLS'], [729, 'MANTÉN WHEELIE I SALTA EL SOT|MANTÉN ESPAI (WHEELIE) I SALTA'], [1026, 'EL RED BULL OMPLE EL TURBO'], [1177, 'ARA PREM TURBO!|ARA PREM ↓ (TURBO)!'], [1418, 'PREM TURBO UN ALTRE COP PER PARAR-LO']];

// Mateix recorregut a cada partida, com a l'original
function planObstacles() {
  if (stage.tutorial) return TUTORIAL.map(([type, s, lat]) => ({ type, s, lat }));
  const r = rng(stage.seed + 5), out = [], cliff = !track.open;
  let s = 210, last = '';
  while (s < track.length - 110) {
    let q = r(), type;
    const p = s / track.length, zone = track.zone(s), set = zone.set || SET[stage.theme], cars = set[0] === 'cotxe', k = track.road(s) / ROAD, path = zone.kind === 'sendero' || !!stage.wide;
    do { type = q < (s < 420 ? 0 : stage.deadly + p * 0.08) ? set[0] : q < 0.32 ? set[1] : q < 0.55 ? set[2] : q < 0.82 ? set[3] : 'nitro'; q = r(); } while (type === last && type !== set[3]);
    if (type === 'nitro' && last === 'nitro') continue;
    last = type;
    const o = { type, s, lat: KIND[type].ramp ? 0 : lerp(-3.4, 3.4, r()) * k };
    out.push(o);
    // alguns Red Bull són fora del camí, per qui s'hi atreveixi
    if (type === 'nitro' && r() < 0.45) o.lat = track.side || track.ponts ? o.lat : cliff ? -7.5 - r() * 2.5 : (r() < 0.5 ? -1 : 1) * (7.5 + r() * 3);
    // a mesura que avances, matolls i ciclistes surten en parella
    if (type === set[3] && !path && r() < stage.pair * (0.4 + p * 0.6)) out.push({ type, s: s + 1.5 + r() * 2, lat: o.lat > 0 ? o.lat - 3 - r() * 0.6 : o.lat + 3 + r() * 0.6 });
    if (type === set[0] && stage.theme === 'nit') { const q2 = r(); o.type = q2 < 0.25 ? 'patrulla' : q2 < 0.6 ? 'cotxe' : 'cavall'; }
    if (type === set[0] && track.side) { const q2 = r(); o.type = q2 < 0.3 ? 'cow' : q2 < 0.6 ? 'cavall' : 'cotxe'; }
    if (o.type === 'cavall' || (o.type === 'cow' && cars)) o.vlat = (r() < 0.5 ? -1 : 1) * (0.9 + r() * 0.9);
    else if (type === set[0] && cars) { if (track.real && !track.side && r() < 0.3) o.type = 'camio'; o.oncoming = r() < 0.65 || s > zone.to - 260; o.lat = o.oncoming ? -2.3 : 2.3; o.v = o.oncoming ? -13 : 13; o.skin = Math.floor(r() * 3); }
    if (type === set[0] && !cars) o.vlat = (r() < 0.5 ? -1 : 1) * (path ? 1.3 + r() * 1.1 : 0.7 + r() * 0.8);
    if (type === 'bola') o.vlat = (r() < 0.5 ? -1 : 1) * (1.4 + r() * 1.6);
    if (type === 'ciclista') { o.v = 6; o.lat = stage.wide ? lerp(-1.9, 1.9, r()) : lerp(-0.6, 3.6, r()); }
    s += stage.gap * lerp(1.15, 0.85, p) + r() * 32;
  }
  if (stage.mode === 'fuga') for (let q = 170; q < track.length - 100; q += 190 + r() * 40) out.push({ type: 'fardell', s: q, lat: lerp(-3, 3, r()) });
  for (const [k, sd] of stage.guards || []) out.push({ type: 'home', s: k * track.length, lat: sd * 5.9 });
  out.sort((a, b) => a.s - b.s);
  // cap obstacle dins dels revolts tancats ni davant de l'estació
  if (track.side) {
    const fix = [];
    for (const [s, c] of stage.rows) for (const d of [-5.15, -2.75, 2.75, 5.15]) if (Math.abs(c + d) < 5.6) fix.push({ type: 'cadira', s, lat: c + d });
    for (const s of stage.swings) fix.push({ type: 'balanci', s, lat: 0 });
    for (const [s, lat] of stage.pools) fix.push({ type: 'toll', s, lat });
    const free = (o) => fix.every((f) => Math.abs(f.s - o.s) > (o.type === 'nitro' ? 14 : 46));
    return out.filter((o) => free(o) && (o.type === 'nitro' || (Math.abs(o.s - track.real.est) > 50 && [-14, 0, 14].every((d) => Math.abs(track.curvature(o.s + d)) < 1 / 58)))).concat(fix).sort((a, b) => a.s - b.s);
  }
  // als Monegros, les rampes i el tren manen: res al lloc on s'aterra
  if (stage.rampes) {
    const fix = stage.rampes.map(([s, lat, type = 'rampa']) => ({ type, s, lat })); fix.push({ type: 'tren', s: stage.tren, lat: 0, far: 620 });
    return out.filter((o) => fix.every((f) => o.s < f.s - 40 || o.s > f.s + ({ rampa: 75, dubbies: 30 }[f.type] || 115)) && !track.stage.carpes.some(([a, b]) => o.s > a - 30 && o.s < b + 20 && o.type !== 'nitro') && !(o.type === 'cotxe' && Math.abs(o.s - stage.tren) < 330)).concat(fix).sort((a, b) => a.s - (a.far || 270) - b.s + (b.far || 270));
  }
  // via verda: vagonetes a lloc fix, res al mig dels ponts i els túnels nets
  if (track.ponts) {
    const fix = stage.vagons.map(([s, lat]) => ({ type: 'vagoneta', s, lat }));
    return out.filter((o) => fix.every((f) => Math.abs(f.s - o.s) > (o.type === 'nitro' ? 14 : 40)) && (o.type === 'nitro' || !track.tunnels.some(([a, b]) => o.s > a - 34 && o.s < b + 26) && !track.ponts.some(([a, b]) => o.s > a - 20 && o.s < b + 10))).concat(fix).sort((a, b) => a.s - b.s);
  }
  if (track.tunnels) return out.filter((o) => !track.tunnels.some((t) => o.s > t[0] - 24 && o.s < t[1] + 12) || o.type === 'nitro' || (o.type === 'roc' && !track.tunnelAt(o.s)));
  if (track.fords.length) return out.filter((o) => o.type === 'fardell' || track.fords.every((f) => Math.abs(o.s - f) > 26));
  return out;
}

const waterMat = new THREE.MeshLambertMaterial({ color: 0x6fb4dc, emissive: 0x2a5a78, transparent: true, opacity: 0.92 });
const poolMat = new THREE.MeshLambertMaterial({ color: 0x5f8ca6, emissive: 0x1e4258, transparent: true, opacity: 0.92 });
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
const lampGeo = new THREE.SphereGeometry(0.2, 8, 6), lampMat = new THREE.MeshBasicMaterial({ color: 0xfff4d0 }), tailMat = new THREE.MeshBasicMaterial({ color: 0xff3020 });
const puddleGeo = blob(1.25, 4), mudGeo = blob(1.55, 4), glintGeo = blob(0.3, 9);

function spawn(plan) {
  const k = KIND[plan.type], g = new THREE.Group(), o = { ...plan, k, g, v: plan.v || 0, vlat: plan.vlat || 0, hit: false, done: false, dead: 0 };
  const add = (geo, mat = voxMat, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = mat === voxMat; g.add(m); return m; };
  if (plan.type === 'water') { add(mudGeo, mudMat, 0.03); add(puddleGeo, waterMat, 0.05); o.glint = add(glintGeo, glint, 0.065); }
  else if (plan.type === 'toll') { const a = add(mudGeo, mudMat, 0.03), b = add(puddleGeo, poolMat, 0.05); a.scale.set(1.75, 1, 1.5); b.scale.set(1.85, 1, 1.6); o.glint = add(glintGeo, glint, 0.065); }
  else if (SEAT[plan.type]) { o.body = world.seat(Math.abs(Math.round(plan.lat * 3 + plan.s)) % 4, plan.type === 'balanci'); g.add(o.body); }
  else if (k.sk) { o.body = add(moundGeo[plan.type] ||= moundMesh(plan.type), moundMat); o.body.castShadow = o.body.receiveShadow = true; }
  else o.body = add(plan.type === 'cotxe' ? obsGeo[(track.dirt(plan.s) ? ['tot1', 'tot2', 'tot3'] : ['cotxe', 'cotxe2', 'cotxe3'])[plan.skin]] : obsGeo[plan.type] || sceneryGeometry(plan.type));
  if (track.theme.night && (plan.type === 'cotxe' || plan.type === 'patrulla')) for (const x of [-0.64, 0.64]) for (const z of plan.oncoming ? [2.02] : [-2.02]) { const m = add(lampGeo, plan.oncoming ? lampMat : tailMat, 0.7); m.position.set(x, 0.7, z); }
  if (k.heal) { o.float = add(obsGeo.heart, voxMat, plan.type === 'water' ? 0.9 : 2.3); }
  if (k.nitro || k.bale) o.float = o.body;
  if (k.heal || k.nitro || k.bale) o.ring = add(ringGeo, ringMats[k.heal ? 'heal' : 'nitro'], 0.08);
  if (k.ramp) g.scale.x = track.road(plan.s) / ROAD;
  scene.add(g); G.obs.push(o);
}
function removeObs(o) { scene.remove(o.g); }

function updateObstacles(dt) {
  while (G.next < G.plan.length && G.plan[G.next].s < G.s + (G.plan[G.next].far || 270)) {
    const p = { ...G.plan[G.next++] };
    // els vehicles arrenquen desplaçats perquè es creuin amb tu al seu punt
    if (p.v) p.s += p.v * 4.9;
    if (p.s > G.s + 30) spawn(p);
  }
  let near = null;
  for (let i = G.obs.length - 1; i >= 0; i--) {
    const o = G.obs[i], ds = o.s - G.s;
    if (ds < (o.type === 'tren' ? -90 : o.k.kick || o.k.dubs ? -30 : -12) || o.dead > 2.2) { removeObs(o); G.obs.splice(i, 1); continue; }
    if (o.dead) {
      o.dead += dt; o.fly.y -= 16 * dt; o.g.position.addScaledVector(o.fly, dt); o.g.rotation.x += 5 * dt; o.g.rotation.z += 4 * dt;
      continue;
    }
    if (state === 'play' || state === 'menu') {
      o.s += o.v * dt; o.lat += o.vlat * dt;
      const edge = track.road(o.s) - 0.9; if (Math.abs(o.lat) > edge && o.vlat) { o.lat = clamp(o.lat, -edge, edge); o.vlat *= -1; }
    }
    const yaw = -track.heading(o.s);
    spot(o.s, o.lat, o.g.position); o.g.rotation.set(Math.atan(track.slope(o.s)), yaw, 0, 'YXZ');
    if (o.type === 'cavall') { o.body.rotation.y = o.vlat > 0 ? -Math.PI / 2 : Math.PI / 2; o.body.position.y = Math.abs(Math.sin(time * 5 + o.s)) * 0.1; o.body.rotation.x = Math.sin(time * 5 + o.s) * 0.05; }
    if (o.type === 'bola') { o.roll = (o.roll || 0) + o.vlat * dt / 0.7; o.body.rotation.set(0, 0, -o.roll); o.body.position.y = 0.66 + Math.abs(Math.sin(time * 5 + o.s)) * 0.3; }
    if (o.type === 'tren') rail(o, ds, dt);
    if (o.k.passive) { o.body.rotation.y = o.lat > 0 ? Math.PI / 2 : -Math.PI / 2; if (!o.done && state === 'play' && ds < 34) { o.done = true; gunshot(o); } continue; }
    if (o.type === 'cabra') { o.body.rotation.y = o.vlat > 0 ? -Math.PI / 2 : Math.PI / 2; o.body.position.y = Math.abs(Math.sin(time * 9 + o.s)) * 0.16; o.body.rotation.x = Math.sin(time * 9 + o.s) * 0.08; }
    if (o.type === 'senglar') { o.body.rotation.y = o.vlat > 0 ? -Math.PI / 2 : Math.PI / 2; o.body.position.y = Math.abs(Math.sin(time * 11 + o.s)) * 0.08; }
    if (o.type === 'cow') { o.body.rotation.y = o.vlat > 0 ? -Math.PI / 2 : Math.PI / 2; o.body.rotation.z = Math.sin(time * 6 + o.s) * 0.03; }
    if ((o.type === 'cotxe' || o.type === 'camio' || o.type === 'patrulla') && o.oncoming) o.body.rotation.y = Math.PI;
    if (o.type === 'cabirol') { o.body.rotation.y = 0.9; o.body.position.y = Math.max(0, Math.sin(time * 7 + o.s)) * 0.12; }
    if (o.type === 'ciclista') o.body.rotation.z = Math.sin(time * 7 + o.s) * 0.05;
    if (o.float) { o.float.rotation.y = time * 2.4; o.float.position.y = (o.k.nitro || o.k.bale ? 0.35 : o.type === 'water' ? 0.75 : 2.15) + Math.sin(time * 4) * 0.12; }
    if (o.type === 'cadira') o.body.rotation.z = Math.sin(time * 1.3 + o.lat * 2) * 0.035;
    if (o.type === 'balanci') { const a = Math.sin(G.t * 1.45) * 0.5; o.lat = Math.sin(a) * 5.6; o.g.position.y += (1 - Math.cos(a)) * 5.6; track.pos(o.s, o.lat, v1); o.g.position.x = v1.x; o.g.position.z = v1.z; o.body.rotation.z = a; }
    if (o.ring) o.ring.scale.setScalar(1 + Math.sin(time * 5) * 0.1);
    if (o.glint) o.glint.position.x = Math.sin(time * 1.5 + o.s) * 0.4;
    if (state !== 'play' || o.done) continue;
    if (o.k.kick || o.k.dubs) { if (ds > 6 && ds < Math.max(34, G.v * 1.25) && (!near || o.s < near.s)) near = o; continue; }

    const dx = Math.abs(o.lat - G.lat), reach = o.k.l + 0.75;
    if (ds > 6 && ds < Math.max(34, G.v * 1.25) && (!near || o.s < near.s)) near = o;
    if (Math.abs(ds) < reach && dx < o.k.w + 0.3) {
      if (G.y > o.k.h) { if (!o.over && !o.k.ramp) { o.over = true; if (o.k.deadly || o.k.hurt) { chain(3, 0.25); if (o.type === 'tren') { award(400, 'HAS SALTAT EL TREN!', 'good'); big('YIHA!'); navigator.vibrate?.(80); } else award(60, 'PER SOBRE!'); } } } else if (!o.over) { o.done = true; hit(o); if (state !== 'play') return; }
    } else if (ds < -reach) {
      o.done = true;
      if (!o.over && (o.k.deadly || o.k.hurt)) {
        const close = dx < o.k.w + 1.15;
        chain(close ? 2 : 1, close ? 0.14 : 0.05); if (close) G.close++;
        award(close ? 25 : 10, close ? 'PELS PÈLS!' : '');
        sfx.dodge(G.combo);
      }
    }
  }
  warn(near);
}

// El tren va lligat a la distància que et falta: quan arribes, sempre és al mig
function rail(o, ds, dt) {
  o.g.rotation.set(0, -track.heading(o.s), 0);
  if (ds > 0 && state === 'play') o.lat = 4 - ds * 0.42; else o.lat += 17 * dt;
  track.pos(o.s, o.lat, o.g.position); o.g.position.y += 0.12;
  if (state !== 'play') return;
  if (ds < 330 && !o.whistle) { o.whistle = true; sfx.whistle(); } if (ds < 130 && !o.whistle2) { o.whistle2 = true; sfx.whistle(); hint(tr('EL TREN! SALTA PER LA RAMPA!'), 2.2); }
  o.puff = (o.puff || 0) - dt; if (o.puff < 0 && ds > -40) { o.puff = 0.16; sfx.chug(0.34 * clamp(1 - Math.abs(ds) / 330, 0, 1)); }
  for (let i = 0; i < 2; i++) { track.pos(o.s, o.lat + 16.1, v1); v1.y += 4.4; solid.emit(v1, v2.set(RND(0.8), 3.5 + Math.random() * 2, RND(0.8)), { life: 1.3 + Math.random(), size: 0.24, grow: 0.55, grav: -0.8, drag: 1.2, color: [0xe8e4de, 0xc4c0ba, 0x8c8a88][Math.floor(Math.random() * 3)] }); }
}
// Munts de terra: alçada a d metres del punt de sortida i x metres del centre
function moundH(k, d, x) {
  if (k.fusta) return Math.abs(x) < k.w + 0.15 && Math.abs(d) <= k.l ? k.h * ((d + k.l) / (2 * k.l)) ** 1.25 : 0;
  const side = smooth((k.w + k.sk - Math.abs(x)) / k.sk); if (!side) return 0;
  if (k.dubs) return Math.abs(d) < k.l ? k.h * side * Math.sin((d + k.l) / (2 * k.l) * Math.PI * k.dubs) ** 2 : 0;
  const up = clamp((d + k.l) / (2 * k.l), 0, 1) ** 1.3, down = 1 - smooth((d - k.l - k.top) / k.fall);
  return k.h * side * up * down;
}
const moundGeo = {}, moundMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
function moundMesh(type) {
  const k = KIND[type], X = k.w + k.sk, a = -k.l - 0.6, b = k.dubs ? k.l + 0.6 : k.l + k.top + k.fall + 0.4, nx = Math.round(X * 2 / 0.5), nz = Math.round((b - a) / 0.5), p = [], c = [], ix = [], q = new THREE.Color(), r = rng(type.length * 31);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const d = lerp(a, b, j / nz), x = lerp(-X, X, i / nx), h = moundH(k, d, x), edge = i % nx && j % nz ? 1 : 0, rut = Math.exp(-(((Math.abs(x) - 0.9) / 0.45) ** 2));
    p.push(x + (r() - 0.5) * 0.16 * edge, h + (r() - 0.5) * 0.1 * edge * Math.min(1, h * 3) - rut * 0.05 * Math.min(1, h * 3) - (edge ? 0 : 0.12), -d + (r() - 0.5) * 0.16 * edge);
    q.setHex([0xb8a07c, 0xa88e6a, 0xc4ac88, 0x9a7e5a][Math.floor(r() * 4)]).lerp(new THREE.Color(0xdcc4a0), rut * 0.55); const l = 0.8 + 0.28 * Math.min(1, h / k.h); c.push(q.r * l, q.g * l, q.b * l);
    if (i && j) { const e = j * (nx + 1) + i; ix.push(e - nx - 2, e - nx - 1, e, e - nx - 2, e, e - 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// La moto segueix el terra dels munts i, en passar el llavi, vola. Com més ràpid, més lluny; amb wheelie, encara més
function ramps() {
  let y = 0, on = null, pitch = 0;
  for (const o of G.obs) if (o.k.kick || o.k.dubs) { const d = G.s - o.s, x = G.lat - o.lat, h = moundH(o.k, d, x); if (h > y) { y = h; on = o; pitch = Math.atan((moundH(o.k, d + 0.5, x) - moundH(o.k, d - 0.5, x))); } if (o.k.dubs) dubbies(o, d); }
  const lip = G.on; // sortida: acabem de passar el llavi pujant
  if (lip && !G.air && G.s - lip.s >= lip.k.l) { G.on = null; G.pitch = 0; return leap(lip); }
  if (G.air) { if (y > 0 && G.vy <= 0 && G.y <= y) { G.air = false; G.vy = 0; G.y = y; G.shake = 0.35; sfx.land(); dust(10, true); G.pitch = pitch; } return; }
  G.on = on?.k.kick && G.s - on.s < on.k.l && moundH(on.k, on.k.l - 0.01, G.lat - on.lat) > on.k.h * 0.4 ? on : null;
  G.y = y; G.pitch = pitch * (on?.k.dubs ? 0.8 : 1);
}
function leap(o) {
  const f = moundH(o.k, o.k.l - 0.01, G.lat - o.lat) / o.k.h;
  G.air = true; G.airT = 0; G.vy = (o.k.kick + G.v * o.k.v) * lerp(0.6, 1, f) + G.wheelie * 1.1; G.jumps++; chain(2, 0.2); sfx.jump(); dust(16, true);
  const fest = stage.fest && G.s > stage.fest[0] && G.s < stage.fest[1]; award(fest ? 80 : 40, fest ? 'EL PÚBLIC EMBOGEIX!' : 'SALT!', 'good');
  if (fest) for (let i = 0; i < 70; i++) { const sd = i % 2 ? 1 : -1; track.pos(G.s + 14 + Math.random() * 8, sd * (4.8 + Math.random() * 0.5), v1); fire.emit(v1, v2.set(RND(1), 9 + Math.random() * 9, RND(1)), { life: 0.5 + Math.random() * 0.5, size: 0.4, grow: 0.3, grav: 4, color: [0xfff6c0, 0xffd040, 0xff8a1e, 0xf04414][i % 4] }); }
}
// Dubbies: sotracs seguits. Amb la roda del davant enlaire es passen nets; si no, frenen
function dubbies(o, d) {
  const step = 2 * o.k.l / o.k.dubs, n = Math.floor((d + o.k.l + step / 2) / step); // quants cims hem passat
  if (d > o.k.l) { if (!o.end) { o.end = true; if (o.clean === o.k.dubs) { chain(3, 0.25); award(120, 'DUBBIES NETS!', 'good'); } } return; }
  if (n <= (o.n || 0) || n > o.k.dubs || d < -o.k.l) return; o.n = n;
  if (G.air || G.wheelie > 0.35) { o.clean = (o.clean || 0) + 1; if (!G.air) { sfx.land(); dust(6, true); } return; }
  G.v *= 0.9; G.shake = 0.55; sfx.land(); dust(9, true); navigator.vibrate?.(30); if (n === 1) pop('SOTRACS!', 'bad');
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
  x *= moto.turbo;
  G.boost = Math.min(1, G.boost + x);
  if (G.boost >= 1 && !G.charged) { G.charged = true; sfx.full(); pop('TURBO A PUNT!', 'good'); }
}
function fireBoost() {
  // tornar a prémer talla el turbo i guarda el que en quedava
  if (state === 'play' && G.nitro > 0) { if (G.nitroT > 0.2) { G.boost = G.nitro; G.nitro = 0; G.charged = false; sfx.cut(); pop('TURBO PARAT'); } return; }
  if (state !== 'play' || G.nitro > 0 || G.boost < 0.3) return;
  G.nitroT = 0; G.nitro = G.boost; G.boost = 0; G.charged = false; sfx.nitro(); big('TURBO!');
}

function award(base, label, cls = '') {
  const pts = base * multOf();
  G.score += pts;
  pop((label ? tr(label) + ' ' : '') + '+' + pts, cls);
}

// Tret a l'aire: només espanta, però et fa anar de tort
function gunshot(o) {
  sfx.shot(); G.shake = 0.55; G.vlat += o.lat > 0 ? -3.5 : 3.5; chain(1, 0.1); pop("FORA D'AQUÍ!", 'bad');
  v1.set(0.1, 2.35, -0.9).applyAxisAngle(v2.set(0, 1, 0), o.body.rotation.y + o.g.rotation.y).add(o.g.position);
  for (let i = 0; i < 26; i++) { v2.set(RND(2), 3 + Math.random() * 7, RND(2)); fire.emit(v1, v2, { life: 0.12 + Math.random() * 0.25, size: 0.22, grav: 2, color: [0xfff6c0, 0xffd040, 0xff8a1e][i % 3] }); }
  for (let i = 0; i < 12; i++) { v2.set(RND(1), 1 + Math.random() * 2, RND(1)); solid.emit(v1, v2, { life: 1 + Math.random(), size: 0.12, grow: 0.5, grav: -0.4, drag: 1.5, color: 0x9a9ca4 }); }
}
// Creuar el gual aixeca dues parets d'aigua
function wade(dt) {
  const f = track.fords.find((q) => Math.abs(G.s - q) < 9);
  if (f === undefined || G.air) return;
  if (G.ford !== f) { G.ford = f; sfx.splash(); G.v *= 0.9; G.shake = 0.6; chain(2, 0.25); award(100, 'ESQUITXADA!', 'good'); navigator.vibrate?.(60); const w = $('wet'); w.classList.remove('on'); void w.offsetWidth; w.classList.add('on'); }
  gush(Math.ceil(dt * 1300));
}
function gush(n) {
  const h = track.heading(G.s), rx = Math.cos(h), rz = Math.sin(h);
  for (let i = 0; i < n; i++) {
    const sd = i % 2 ? 1 : -1, out = sd * (2 + Math.random() * 8), fw = G.v * (0.25 + Math.random() * 0.75);
    spot(G.s + RND(1.4), G.lat + sd * 0.25, v1); v1.y += 0.35;
    v2.set(rx * out + Math.sin(h) * fw, 3 + Math.random() * 7.5, rz * out - Math.cos(h) * fw);
    aigua.emit(v1, v2, { life: 0.7 + Math.random() * 0.6, size: 0.08 + Math.random() * 0.2, grow: 0.12, grav: 15, drag: 0.5, color: [0xffffff, 0xd8f0fa, 0x9ad0e8, 0x6ab4d4][i % 4] });
  }
}

function hit(o) {
  const k = o.k;
  if (k.toll) { if (G.air) return; G.wet = 1.25; G.slip = G.lat >= o.lat ? 1 : -1; G.v *= 0.9; G.shake = 0.5; sfx.splash(); gush(130); navigator.vibrate?.(60); const w = $('wet'); w.classList.remove('on'); void w.offsetWidth; w.classList.add('on'); return pop("AGAFA'T FORT!", 'bad'); }
  if (k.deadly) {
    // de refiló et costa dues vides; de ple, la partida
    if (G.inv > 0) return;
    if (Math.abs(o.lat - G.lat) < k.w * 0.6 || G.hp <= 2) return crash(o);
    G.hp -= 2; G.lost += 2; G.inv = 1.6; G.shake = 0.9; G.flash = 1; G.v *= 0.62; G.vlat = o.lat > G.lat ? -8 : 8; G.hold = 1; breakCombo();
    sfx.hit(); if (o.type === 'cow') sfx.moo(); if (o.type === 'cavall') sfx.neigh(); navigator.vibrate?.(120); spray(18, 0xf0f0f0, 7, 0.1);
    return pop('DE REFILÓ! -2 VIDES', 'bad');
  }
  if (k.bale) { G.bales++; o.g.visible = false; G.score += 150 * multOf(); chain(1, 0.1); sfx.heal(); spray(14, 0xb8965e, 5, 0.12); return pop(tr('FARDELL {0}', G.bales), 'good'); }
  if (k.heal) {
    G.heal = 1; sfx.heal();
    if (G.hp < moto.vides) { G.hp++; pop('+1 VIDA', 'good'); } else { G.score += 50; pop('VIDA PLENA +50', 'good'); }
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
    G.hp--; G.lost++; G.inv = 1.1; G.shake = 0.6; G.flash = 1; breakCombo(); G.v *= 0.7;
    sfx.hit(); if (o.type === 'ciclista') { sfx.bell(); launch(o, 0.7); } else if (SEAT[o.type]) { launch(o, 0.6); spray(16, 0x9c5a34, 6, 0.12); } else { spray(26, o.type === 'roc' ? 0x8a8e90 : 0x4f8026, 6, 0.16); o.g.visible = false; }
    navigator.vibrate?.(80);
    if (G.hp <= 0) return crash(o); pop('-1 VIDA', 'bad');
  }
}
function launch(o, k) {
  o.dead = 0.01; const h = track.heading(G.s), sd = o.lat >= G.lat ? 1 : -1;
  o.fly = new THREE.Vector3(Math.cos(h) * sd * 7, 7 * k, Math.sin(h) * sd * 7).addScaledVector(v1.set(Math.sin(h), 0, -Math.cos(h)), G.v * 0.6);
}

function crash(o) {
  $('retry').classList.remove('on'); setState('crash'); if (hall) audio.engine(0, 0, false); else audio.stop(); sfx.crash(); navigator.vibrate?.([120, 60, 200]);
  if (o.type === 'cow') sfx.moo(); if (o.type === 'cavall') sfx.neigh();
  G.hp = 0; G.flash = 1; G.shake = 1.4; G.endT = 0; G.reason = o.k.deadly || 'vida'; G.nitro = 0; ghost.visible = tag.visible = false;
  if (!hall) $('retryGoal').textContent = goal(settle(false));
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
const DUST = { herba: [0x7c8a3c, 0x9a7a44, 0x6a5a34] };
function dust(n, strong) {
  const c = (G.off ? DUST.herba : track.dust(G.s)), h = track.heading(G.s);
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

// les motos més lentes que la Ténéré tenen una mica més de temps a la crono
function slack() { return Math.max(1, 1.02 / moto.vel); }

// a les fases llargues cada acció dona menys monedes (pay)
function ride(dt) { const a = G.score; step(dt); if (stage.pay && state === 'play') G.score = a + (G.score - a) * stage.pay; }
function step(dt) {
  G.t += dt;
  const L = track.length;
  let steer = (IN.right ? 1 : 0) - (IN.left ? 1 : 0);
  if (!steer && opts.tilt && Math.abs(tiltValue) > 0.08) steer = tiltValue;
  if (hall) steer = hall.inp[slot].x * Math.min(1, G.v / 7); // palanca o barra del mòbil: de -1 a 1

  // wheelie amb resistència: cal fer-lo servir en el moment just
  const want = IN.wheelie && !G.tired && !G.air;
  G.wheelie = clamp(G.wheelie + (want ? 4.2 : G.air ? -0.5 : -3.6) * dt, 0, 1);
  if (want) { G.stamina -= dt / 2.6; if (G.wheelie > 0.5) { G.wheelieM += G.v * dt; G.score += dt * 25 * multOf(); addBoost(dt * 0.13); G.wheelT += dt; if (G.wheelT > 0.9) { G.wheelT = 0; chain(1, 0); } } if (G.stamina <= 0) { G.stamina = 0; G.tired = true; } } else {
    G.stamina = Math.min(1, G.stamina + dt / 1.9);
    if (G.tired && G.stamina > 0.45) G.tired = false;
  }

  // a Llessui la direcció entra més suau, i dins d'un toll la moto patina
  if (track.side || track.ponts) { const d = steer - (G.st || 0); G.st = (G.st || 0) + clamp(d, -dt * 7, dt * (steer * (G.st || 0) < 0 ? 7 : 3.6)); if (Math.abs(d) < 0.01) G.st = steer; if (!steer) G.st *= Math.max(0, 1 - 9 * dt); steer = Math.abs(G.st) < 0.03 ? 0 : G.st * 0.9; }
  if (G.wet > 0) { G.wet = Math.max(0, G.wet - dt); steer = clamp(steer * 0.55 + G.slip * Math.sin(G.wet * 7) * 0.4 * Math.min(1, G.wet * 2), -1, 1); G.slideV += Math.sin(G.t * 12) * 26 * G.wet * dt; }
  G.off = Math.abs(G.lat) > track.road(G.s) + 0.1 && !G.air;
  const turbo = G.nitro > 0;
  if (turbo) { G.nitro = Math.max(0, G.nitro - dt / 4.6); G.nitroT += dt; }
  const terra = moto.cami && (track.dirt(G.s) || G.off) ? moto.cami : 1, gir = moto.gir * terra;
  let top = (track.zone(G.s).speed || stage.speed || SPEED) * moto.vel * terra;
  if (hall) top *= 1 + 0.06 * clamp((Math.max(...hall.pose.map((p) => p?.s || 0)) - G.s) / 250, 0, 1); // qui va darrere corre una mica més
  // als revolts tancats de Llessui la moto afluixa sola una mica
  if (track.side) top = Math.min(top, Math.sqrt(34 / Math.max(0.004, Math.abs(track.curvature(G.s + 16)), Math.abs(track.curvature(G.s + 4)))));
  if (turbo) top += 13 * moto.turbo ** 1.4; if (G.off) top *= 0.72;
  const ma = hall?.inp[slot].m ? hall.inp[slot] : null; // comandament amb gas i fre: sense gas la moto es va aturant
  if (ma?.f) { const v = G.v; G.v = Math.max(0, G.v - 30 * dt); if (!G.air && v > 14 && Math.random() < dt * 40) dust(1, true); }
  else if (ma && !ma.g && !ma.w && !turbo) G.v = Math.max(0, G.v - (G.off ? 11 : 6) * dt);
  else G.v += clamp(top - G.v, -(turbo ? 10 : 20) * dt, moto.acc * (turbo ? 2.6 : 1) * dt);
  // La moto té direcció pròpia (psi = angle respecte al camí). Mentre gires, el manillar t'ajuda a
  // seguir la corba; si no toques res, manté el rumb i va en línia recta, surti on surti.
  const L2 = track.length, guided = G.s < 45 || G.s > L2 - 230;
  G.hold = steer || guided ? 1 : G.air ? G.hold : Math.max(0, G.hold - dt / lerp(0.65, 2, stage.ease));
  G.assist = smooth(G.hold * 1.25);
  const curv = track.curvature(G.s), A = G.assist, grip = G.air ? 0.25 : 1;
  const ds = G.v * Math.cos(G.psi) / Math.max(0.45, 1 - curv * G.lat) * dt;
  G.s += ds;
  G.vlat += (steer * lerp(8.6, 12.5, clamp(G.v / 60, 0, 1)) * gir * (1 - G.wheelie * 0.25) - G.vlat) * Math.min(1, 9 * gir ** 2 * grip * dt);
  const load = curv * G.v * G.v * A, cent = G.air || guided ? 0 : clamp(load * 0.17, -8, 8);
  const back = Math.abs(G.lat) > 7 && G.vlat * G.lat < 0 ? 2.2 : 1;   // per tornar al camí es pot girar més
  const aim = Math.asin(clamp((G.vlat * back - cent) / Math.max(G.v, 14), -0.75, 0.75));
  G.psi += -curv * ds * (1 - A) + clamp((aim - G.psi) * 9 * grip, -2.4, 2.4) * A * dt;
  G.psi = clamp(G.psi, -1.35, 1.35);
  G.push = G.v * Math.sin(G.psi);
  G.lat += G.push * dt;
  // la cua derrapa a les corbes fortes i fa la culejada en redreçar-se
  const bend = Math.sign(curv), into = steer * bend > 0 ? 1 : 0.35, loose = track.dirt(G.s) || G.off ? 1 : 0.8;
  const slideT = G.air || G.wheelie > 0.3 ? 0 : bend * smooth((Math.abs(load) - 13) / 20) * 0.62 * into * loose + (G.off ? steer * 0.16 : 0);
  G.slideV += ((slideT - G.slide) * 70 - G.slideV * 5.2) * dt; G.slide = clamp(G.slide + G.slideV * dt, -0.75, 0.75);
  const sl = Math.abs(G.slide), sliding = sl > 0.2 && !G.air;
  if (sliding) {
    G.v -= G.v * sl * 0.045 * dt; G.driftM += G.v * dt; G.driftT += dt; G.score += dt * 60 * sl * multOf(); addBoost(dt * 0.4 * sl); G.driftC = (G.driftC || 0) + dt; if (G.driftC > 0.8) { G.driftC = 0; chain(1, 0); }
    if (Math.random() < dt * 90 * sl) dust(2, true);
    if (G.s - G.markS > 0.55) { G.markS = G.s; skid(); }
  } else if (G.driftT && sl < 0.12) { if (G.driftT > 0.7) { const p = Math.round(G.driftT * 40) * multOf(); G.score += p; pop(tr('DERRAPADA!') + ' +' + p); } G.driftT = 0; }
  roam(dt); if (state !== 'play') return;
  if (stage.rampes) ramps();

  if (G.air) {
    G.airT += dt; G.vy -= 15 * dt; G.y += G.vy * dt;
    if (G.y <= 0) { G.y = 0; G.air = false; if (G.airT > 0.5) { G.shake = 0.35; sfx.land(); dust(12, true); } G.vy = 0; }
  }
  G.score += G.v * dt * 0.4 * multOf();
  G.inv -= dt; G.comboT -= dt; if (G.comboT <= 0 && G.combo > 0) { G.combo = 0; G.multSeen = 1; }
  G.offT = G.off ? (G.offT || 0) + dt : 0; if (G.offT > 0.5 && G.combo) breakCombo();
  if (IN.boost) { IN.boost = false; fireBoost(); }
  record(dt);

  if (!G.air && Math.random() < dt * (track.dirt(G.s) || G.off ? 55 : 9)) dust(turbo ? 3 : 1, turbo);
  if (turbo && Math.random() < dt * 90) flames();
  if (track.fords.length) wade(dt);
  updateObstacles(dt);
  if (state === 'play') modes(dt);
  if (state === 'play' && G.s >= L) win();
}

// T'has allunyat massa: tornes a la pista, amb una vida menys
function rescue(pay, river) {
  if (pay) { G.hp--; G.lost++; if (G.hp <= 0) return crash({ type: 'lost', lat: G.lat, k: {} }); pop(river === 'timba' ? 'PER LA TIMBA! -1 VIDA' : river ? 'AL RIU! -1 VIDA' : "T'HAS PERDUT! -1 VIDA", 'bad'); sfx.hit(); }
  G.lat = 0; G.vlat = 0; G.psi = 0; G.hold = 1; G.slide = G.slideV = 0; G.v = Math.min(G.v, 16); G.y = 0; G.vy = 0; G.air = false; G.inv = 2.2; G.flash = 1; breakCombo(); G.wasOff = G.off = false;
}

// Fora del camí: marges, barrera, arbres, roques i vinyes
function roam(dt) {
  const L = track.length, open = smooth((G.s - 45) / 30) * (1 - smooth((G.s - L + 190) / 110)), wide = open > 0.02 ? 60 : 5.3;
  const lost = Math.min(track.open ? 44 : track.prof === 'riu' && G.lat > 0 ? 13.5 : 27, Math.abs(track.reach(G.s, Math.sign(G.lat) * 60)) * 0.95);
  if (Math.abs(G.lat) > (open > 0.02 ? lost : 7)) return rescue(open > 0.02, track.prof === 'riu' && G.lat > 0);
  const sd = G.lat < 0 ? -1 : 1, lane = track.ponts && track.edge(G.s, track.wall(G.s, sd)), rails = lane && !track.pontAt(G.s, 30) && Math.abs(G.lat) > lane + 0.9 && !track.tunnelAt(G.s) ? null : track.wall(G.s, sd), drop = track.drop(G.s, sd);
  if (drop && track.side && open > 0.5 && Math.abs(G.lat) > 10.6) { if (G.hp > 1) return rescue(true, 'timba'); return crash({ type: 'rail', lat: G.lat + sd, k: { deadly: 'barranc' } }); }
  if (drop && track.ponts && open > 0.5 && Math.abs(G.lat) > 9.6) { if (G.hp > 1) return rescue(true, 'timba'); return crash({ type: 'rail', lat: G.lat + sd, k: { deadly: 'barranc' } }); }
  if (drop && open > 0.5 && !track.side && !track.ponts && Math.abs(G.lat) > 11) return crash({ type: 'rail', lat: G.lat + sd, k: { deadly: 'barranc' } });
  const pen = rails === 'tanca', wall = !!rails, hi = lane && wall ? lane : pen ? lerp(44, 5.2, smooth((G.s - stage.fest[0] + 60) / 58)) : wall ? (rails === 'roca' ? 6 : 5.2) : wide;
  if (wall && !pen && G.lat * sd > hi && G.push * sd > 17) return crash({ type: 'rail', lat: G.lat + sd, k: { deadly: rails === 'roca' ? 'paret' : 'barranc' } });
  if (G.lat * sd > (sd > 0 || wall ? hi : wide)) {
    const rail = wall && (!pen || G.s > stage.fest[0]), push = Math.abs(G.push);
    G.lat = sd * (sd > 0 || wall ? hi : wide); if (G.vlat * G.lat > 0) G.vlat = 0; if (G.psi * G.lat > 0) G.psi = 0;
    if (rail && push > (rails === 'roca' ? 9 : 5) && G.inv <= 0) {
      G.hp--; G.lost++; G.inv = 1.4; G.shake = 0.8; G.flash = 1; breakCombo(); G.v *= 0.72; G.vlat = -7 * sd; G.psi = -0.1 * sd; G.hold = 1; sfx.hit(); navigator.vibrate?.(80);
      if (G.hp <= 0) return crash({ type: 'rail', lat: 5.6 * sd, k: {} });
      pop('-1 VIDA', 'bad');
    }
    if (rail && push > 2) {
      G.v *= 1 - 0.5 * dt; G.shake = Math.max(G.shake, 0.25);
      for (let i = 0; i < 2; i++) { track.pos(G.s + RND(0.6), 5.6 * sd, v1); v1.y += 0.6; const h = track.heading(G.s); fire.emit(v1, v2.set(RND(3) + Math.sin(h) * G.v * 0.6, 1 + Math.random() * 3, RND(3) - Math.cos(h) * G.v * 0.6), { life: 0.35, size: 0.06, grav: 12, color: i ? 0xffe9a0 : 0xffa030 }); }
    }
  }
  if (G.off && !G.wasOff && G.s > 60) { pop('FORA PISTA!'); G.shake = Math.max(G.shake, 0.2); }
  G.wasOff = G.off;
  if (!G.told && !stage.tutorial && G.s > 75 && !starsOf(stage.id)) { G.told = true; pop('GIRA O SORTIRÀS RECTE!'); }
  if (Math.abs(G.lat) < track.road(G.s) + 0.4) return;
  const o = world.touch(G.s, G.lat, G.y);
  if (!o) return;
  if (o.kind === 'tree') return crash({ type: 'tree', lat: o.u, k: { deadly: 'arbre' } });
  if (o.kind === 'rock') {
    if (G.inv > 0) return;
    G.hp--; G.lost++; G.inv = 1.1; G.shake = 0.8; G.flash = 1; breakCombo(); G.v *= 0.6; G.vy = 3.5; G.air = true; G.airT = 0;
    sfx.hit(); spray(20, 0x96866e, 6, 0.14); navigator.vibrate?.(80);
    if (G.hp <= 0) return crash({ type: 'rock', lat: o.u, k: {} });
    return pop('-1 VIDA', 'bad');
  }
  world.flatten(o); sfx.brush();
  if (o.kind === 'sign') { G.v *= 0.9; G.shake = 0.35; spray(12, 0x17202c, 7, 0.14); G.score += 15; } else { G.v *= o.kind === 'vinya' ? 0.985 : 0.97; spray(9, o.kind === 'vinya' ? 0x7c9a2c : track.open ? 0x98863a : 0x558838, 5, 0.15); G.score += 5; }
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
  G.v += clamp(vTarget - G.v, -(G.soft ? 34 : 14) * dt, 6 * dt); G.s += G.v * dt;
  G.vlat = lerp(G.vlat, -G.lat * 1.2, Math.min(1, 4 * dt)); G.lat += G.vlat * dt;
  G.psi *= Math.exp(-4 * dt); G.wheelie = Math.max(0, G.wheelie - 3 * dt); G.nitro = 0;
  if (G.air) { G.vy -= 15 * dt; G.y += G.vy * dt; if (G.y <= 0) { G.y = 0; G.air = false; } }
}

// ── MODES: APRENENTATGE, CRONO I FUGA ────────────────
const patrol = new THREE.Mesh(obsGeo.patrulla, voxMat); patrol.castShadow = true; patrol.visible = false; scene.add(patrol);
function hint(text, secs = 3.6) { const h = $('hint'); h.textContent = text; h.classList.toggle('on', !!text); clearTimeout(hint.t); if (text) hint.t = setTimeout(() => h.classList.remove('on'), secs * 1000); }
function modes(dt) {
  const L = track.length;
  if (stage.tutorial && !hall) while (G.hint < HINTS.length && G.s > HINTS[G.hint][0]) { const t = HINTS[G.hint++][1].split('|'); hint(tr((touch ? t[0] : t[1]) || t[0])); }
  if (track.zones) { const z = track.zones.indexOf(track.zone(G.s)); if (z !== (G.zi || 0)) { G.zi = z; big(z === 1 ? 'PISTA!' : 'SENDERÓ!'); } }
  if (stage.fest) { // la música del festival s'acosta i s'allunya
    const [a, b] = stage.fest, v = 1 - smooth(Math.max(a - G.s, G.s - b, 0) / 260); G.beat = (G.beat || 0) - dt;
    if (G.beat <= 0) { G.beat += 0.4545; G.beatN = (G.beatN || 0) + 1; if (v > 0.03) sfx.kick(v, G.beatN); }
    if (G.s > a && !G.fested) { G.fested = true; big('FESTIVAL!'); } if (G.s > stage.cros[0] - 20 && !G.crossed) { G.crossed = true; big('CROS!'); }
  }
  if (stage.mode === 'crono') {
    const was = Math.ceil(G.clock); G.clock -= dt;
    if (G.cp < 2 && G.s > Math.round(L * (stage.cps?.[G.cp] ?? (G.cp + 1) / 3))) { const more = Math.round((stage.bonus[G.cp] ?? stage.bonus) * slack()); G.cp++; G.clock += more; pop(tr('CONTROL! +{0} s', more), 'good'); sfx.full(); G.score += 500; }
    if (G.clock < 6 && Math.ceil(G.clock) !== was) sfx.tick();
    if (G.clock <= 0) { G.clock = 0; stop('temps'); }
  }
  if (stage.mode === 'fuga') {
    const v = SPEED * 1.01 * Math.min(1, moto.vel * (moto.cami || 1));
    if (G.t > 4) G.pat = Math.min(50, G.pat + (G.v - v) * dt);
    const near = clamp(1 - (G.pat - 8) / 42, 0, 1);
    G.siren = (G.siren || 0) - dt; if (near > 0.05 && G.siren < 0) { G.siren = 0.42; G.sirenUp = !G.sirenUp; sfx.siren(G.sirenUp, near); }
    if (G.pat <= 3) { patrol.visible = true; lamp.intensity = 120; stop('patrulla'); }
  }
}
// Final sense caiguda: s'acaba el temps o t'enxampen
function stop(reason) {
  G.soft = true; G.reason = reason; G.nitro = 0; G.endT = 0; G.flash = 0.6;
  $('retry').classList.remove('on'); setState('crash'); audio.stop(); sfx.lose(); big(reason === 'temps' ? 'TEMPS!' : 'ENXAMPAT!');
  $('retryGoal').textContent = goal(settle(false));
}

// ── FANTASMA ─────────────────────────────────────────
const GSTEP = 0.1;
// El nom del rival, flotant sobre la seva moto
const tagCv = document.createElement('canvas'); tagCv.width = 512; tagCv.height = 64;
const tagTex = new THREE.CanvasTexture(tagCv), tag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.4), new THREE.MeshBasicMaterial({ map: tagTex, transparent: true, depthWrite: false, depthTest: false, fog: false }));
tag.renderOrder = 9; tag.visible = false; scene.add(tag);
let tagText = '';
function drawTag(text) {
  if (text === tagText) return; tagText = text;
  const g = tagCv.getContext('2d'); g.clearRect(0, 0, 512, 64); g.font = '26px "Press Start 2P", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = '#000'; g.strokeText(text, 256, 34, 490); g.fillStyle = '#ffe040'; g.fillText(text, 256, 34, 490); tagTex.needsUpdate = true;
}
// El nom es veu sempre que el rival va davant: si és massa lluny, marca el camí amb els metres que et treu
function poseTag(s, lat) {
  const far = -G.gap; if (far < 1) return;
  const k = Math.min(far, 55); tag.visible = true; drawTag(foe.nom + (far > 25 ? ' ' + Math.round(far / 5) * 5 + ' m' : ''));
  spot(G.s + k, far > 55 ? 0 : lat, tag.position); tag.position.y += 2.5 + k * 0.05; tag.quaternion.copy(camera.quaternion); tag.scale.setScalar(clamp(k / 5.5, 1.2, 10));
}
function record(dt) {
  G.recT -= dt;
  if (G.recT <= 0) { G.recT += GSTEP; G.rec.push(Math.round(G.s * 20), Math.round(G.lat * 50), Math.round(G.y * 50), Math.round(-(G.psi + G.slide) * 100), Math.round(G.lean * 100), Math.round(G.wheelie * 50)); }

}
function poseGhost(t) {
  const d = G.ghost, n = d ? d.length / 6 : 0;
  ghost.visible = tag.visible = false; G.gap = null;
  if (!n || (state !== 'play' && state !== 'pause' && state !== 'count')) return;
  const f = clamp(t / GSTEP, 0, n - 1.001), i = Math.max(0, Math.floor(f)), k = f - i, at = (j, q) => lerp(d[i * 6 + j], d[Math.min(n - 1, i + 1) * 6 + j], k) / q;
  const s = at(0, 20), lat = at(1, 50), over = t / GSTEP > n - 1; G.gap = G.s - s;
  if (state === 'play' && G.t > 4) {
    if (!foe && over && s < track.length - 5 && G.gap > 5 && !G.farther) { G.farther = true; pop('MÉS LLUNY QUE MAI!', 'good'); sfx.full(); }
    else if (!over && G.gap > 3 && !G.passed) { G.passed = true; pop(foe ? tr('AVANCES {0}!', foe.nom.toUpperCase()) : 'AVANCES EL FANTASMA!', 'good'); }
    else if (G.gap < (foe ? -3 : -12) && G.passed) { G.passed = false; if (foe) pop(tr("{0} T'AVANÇA!", foe.nom.toUpperCase()), 'bad'); }
  }
  if (foe && !over) poseTag(s, lat);
  if (over || G.gap > 6 || G.gap < -240) return;
  ghost.visible = true;
  spot(s, lat, ghost.position); ghost.position.y += at(2, 50) + 0.02;
  ghost.rotation.set(Math.atan(track.slope(s)) + at(5, 50) * 0.62, -track.heading(s) + at(3, 100), -at(4, 100));
  ghostMat.opacity = (foe ? 0.3 : 0.1) + 0.6 * smooth((Math.abs(G.gap) - 1) / 7);
}

// Tanca la partida un sol cop: punts, estrelles, rècord i fantasma nou
function settle(won) {
  if (G.res) return G.res;
  const pts = Math.round(G.score), crono = stage.mode === 'crono', t0 = prog.time[stage.id], rec = won && (!t0 || G.t < t0);
  if (won && (!t0 || G.t < t0)) prog.time[stage.id] = +G.t.toFixed(2);
  if (pts > G.best) prog.best[stage.id] = pts;
  const test = ([k, n]) => ({ jumps: G.jumps >= n, lost: G.lost <= n, drift: G.driftM >= n, score: pts >= n, mult: G.maxCombo >= n, time: G.t < n, close: G.close >= n, bales: G.bales >= n }[k]);
  const got = [won, won && test(stage.goals[0]), won && test(stage.goals[1])], had = prog.stars[stage.id] || [false, false, false], fresh = got.map((g, i) => g && !had[i]);
  const before = STAGES.map((_, i) => unlocked(i));
  // en un repte pots córrer una fase que encara tens tancada: dona monedes, però no estrelles
  if (duel && !before[STAGES.indexOf(stage)]) fresh.fill(false); else prog.stars[stage.id] = had.map((h, i) => h || got[i]);
  const bonus = fresh.filter(Boolean).length * 1000; prog.pts += pts + bonus;
  const fast = rec && G.rec.length > 0; if (fast) store.set('rapid.' + stage.id, { len: track.length, d: G.rec, moto: moto.id, casc: prog.casc, jaqueta: prog.jaqueta, pantalo: prog.pantalo, temps: prog.time[stage.id], punts: pts }); // el fantasma és el de la cursa més ràpida
  saveProg();
  const opened = STAGES.filter((_, i) => !before[i] && unlocked(i));
  const run = G, mine = { temps: +Math.max(0.01, G.t).toFixed(2), metres: won ? track.length : Math.max(0, Math.min(track.length, Math.round(G.s))), arribat: won };
  rankLine(null);
  lastRun = won ? { fase: stage.id, moto: moto.id, casc: prog.casc, jaqueta: prog.jaqueta, pantalo: prog.pantalo, temps: mine.temps, punts: pts, gravacio: G.rec } : null;
  if (duel) { duel.meva = mine; if (player()) duel.enviat = answerDare(duel.codi, mine).then((t) => { if (t) lastTable = t; }).catch(() => {}); else if (!duel.pendent || faster(mine, duel.pendent)) duel.pendent = mine; }
  send({ fase: stage.id, moto: moto.id, casc: prog.casc, punts: pts, temps: +Math.max(0.01, G.t).toFixed(2), metres: won ? track.length : Math.max(0, Math.min(track.length, Math.round(G.s))), arribat: won, estrelles: got.filter(Boolean).length, motiu: won ? null : G.reason || 'vida', mobil: touch, versio: VERSIO }).then((r) => { if (fast && player()) { shareGhosts(); loadTops(); } if (run === G) rankLine(r); });
  return (G.res = { won, pts, rec, bonus, got, fresh, opened, left: Math.max(1, Math.round(track.length - G.s)) });
}
// Què t'ha faltat en caure
const goal = (r) => (duel ? tr('Et faltaven {0} m per acabar el repte de {1}', r.left, duel.nom) : tr('Et faltaven {0} m', r.left));
// El següent premi que tens a tocar
function nextPrize() {
  const top = Math.max(...MOTOS.filter((m) => prog.motos.includes(m.id)).map((m) => m.vel)), left = (list, own) => list.filter((x) => !own.includes(x.id)).sort((a, b) => a.cost - b.cost);
  // primer, la següent moto més ràpida; quan ja tens la que més, la resta del garatge
  const bikes = left(MOTOS, prog.motos).filter((m) => !m.after || prog.stars[m.after]?.[0]), it = bikes.find((m) => m.vel > top) || bikes[0] || [...left(CASCS, prog.cascs), ...left(JAQUETES, prog.jaquetes), ...left(PANTALONS, prog.pantalons)].sort((a, b) => a.cost - b.cost)[0];
  if (!it) return { text: tr('Tens tot el garatge!'), k: 1 };
  const name = it.name + (it.cv ? ' (' + it.cv + ' ' + tr('CV') + ')' : '');
  return { text: prog.pts >= it.cost ? tr('Ja pots comprar «{0}» al garatge!', name) : tr('Et falten {0} monedes per a «{1}»', fmt(it.cost - prog.pts), name), k: Math.min(1, prog.pts / it.cost) };
}

// Rànquing: la línia del final de partida i la pantalla
const rk = { i: 0, n: 0 };
function rankLine(r) {
  const pos = r?.pos_t; $('endRank').hidden = !online || (!!player() && !pos);
  $('endRank').textContent = !player() ? tr('POSA EL TEU NOM AL RÀNQUING') : !pos ? '' : tr(r.millor_t ? 'ETS EL NÚMERO {0} DEL RÀNQUING!' : 'RÀNQUING: ETS EL NÚMERO {0}', pos);
}
const rkTabs = [{ id: 'total', name: tr('Campionat'), sub: tr('Com més amunt quedes a cada fase, més punts') }, ...STAGES];
const cell = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
async function drawRank() {
  const t = rkTabs[rk.i], n = ++rk.n, me = player();
  $('rkName').textContent = t.name; $('rkTop').hidden = true; const si = STAGES.indexOf(t); if (si >= 0 && unlocked(si)) loadTops().then(() => { if (tops[t.id] && n === rk.n) { $('rkTop').hidden = false; $('rkTop').textContent = tr('CORRE CONTRA {0}', tops[t.id].nom.toUpperCase()); $('rkTop').onclick = () => play(t); } });
  const byTime = t.id !== 'total'; $('rkInfo').textContent = byTime ? tr('Millor temps') : t.sub;
  $('nickLbl').textContent = me ? tr('Jugues com a {0}', me.nom) : tr('Posa un nom per sortir-hi. El veurà tothom.'); $('nickDel').hidden = !me;
  $('nickDev').className = me ? 'alt' : 'go'; $('nickDev').textContent = me ? tr('CANVIA EL NOM') : tr('POSA EL TEU NOM');
  $('rkList').replaceChildren(cell('li', tr('Carregant...'), 'msg'));
  let rows; try { rows = await ranking(t.id); } catch (e) { if (n === rk.n) $('rkList').replaceChildren(cell('li', why(e), 'msg')); return; }
  if (n !== rk.n) return;
  if (!rows.length) return $('rkList').replaceChildren(cell('li', tr('Encara no hi ha ningú. Sigues el primer!'), 'msg'));
  $('rkList').replaceChildren(...rows.map((r) => {
    const li = document.createElement('li'), v = Number(r.valor); if (r.jo) li.className = 'jo'; if (r.pos < 4) li.dataset.top = r.pos;
    const who = cell('span', r.nom), m = MOTOS.find((q) => q.id === r.moto); if (m) who.append(cell('small', m.name)); if (!byTime) who.append(cell('small', tr(Number(r.victories) === 1 ? '{0}/{2} fases · 1 victòria' : '{0}/{2} fases · {1} victòries', r.fases, r.victories, STAGES.length)));
    li.append(cell('i', r.pos), who, cell('b', byTime ? v.toFixed(2).replace('.', COMA) + ' s' : fmt(v) + ' ' + tr('pt'))); return li;
  }));
}
$('rkPrev').onclick = () => { rk.i = (rk.i + rkTabs.length - 1) % rkTabs.length; drawRank(); };
$('rkNext').onclick = () => { rk.i = (rk.i + 1) % rkTabs.length; drawRank(); };
$('nickDev').addEventListener('click', () => askName(ACTS.rank));
$('nickDel').onclick = async () => {
  if ($('nickDel').dataset.sure !== '1') { $('nickDel').dataset.sure = '1'; $('nickDel').textContent = tr('Segur? Torna a tocar per esborrar-ho'); return; }
  try { await forget(); $('nickMsg').textContent = tr('Esborrat'); drawRank(); } catch (x) { $('nickMsg').textContent = why(x); }
  resetDel();
};
const resetDel = () => { $('nickDel').dataset.sure = ''; $('nickDel').textContent = tr('Esborra el meu nom i les meves marques'); };
$('rankBtn').hidden = !online; addEventListener('online', () => flush()); flush();

function win() {
  if (hall) { setState('win'); sfx.win(); G.endT = 0; G.nitro = 0; hint(''); big('ARRIBADA!'); return hall.arriba(slot, G.t - (G.s - track.length) / Math.max(1, G.v)); }
  setState('win'); audio.stop(); sfx.win(); G.endT = 0; G.nitro = 0;
  G.score += G.hp * 100 + (stage.mode === 'crono' ? Math.round(G.clock * 150) : 0); settle(true); hint('');
  big('ARRIBADA!');
}

const WHY = { tren: "T'HA ATROPELLAT EL TREN!", paret: "T'HAS MENJAT LA PARET!", vaca: "T'HA ENVESTIT UNA VACA!", arbre: "T'HAS MENJAT UN ARBRE!", cavall: "T'HA ENVESTIT UN CAVALL!", cotxe: "T'HA ENVESTIT UN COTXE!", barranc: 'HAS CAIGUT AL BARRANC!', temps: "S'HA ACABAT EL TEMPS!", patrulla: "T'HA ENXAMPAT LA PATRULLA!" };
function finish(won) {
  const r = settle(won), i = STAGES.indexOf(stage), next = STAGES[i + 1];
  $('endTitle').textContent = tr(won ? 'HAS ARRIBAT!' : WHY[G.reason] || 'GAME OVER');
  $('endSub').textContent = (won ? stage.dest + ' · ' + G.t.toFixed(1).replace('.', COMA) + ' s' : tr('Et faltaven {0} m', r.left)) + (foe && !duel && !foe.jo ? ' · ' + foe.nom + ': ' + markOf(foe) : '');
  const names = [tr('Arriba al final'), ...stage.goals.map(goalText)];
  $('endStars').replaceChildren(...names.map((n, k) => { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = '★'; li.className = (prog.stars[stage.id]?.[k] ? 'got ' : '') + (r.fresh[k] ? 'new' : ''); li.append(b, n); return li; }));
  $('endPts').textContent = tr('+{0} monedes', fmt(r.pts)) + (r.bonus ? ' · ' + tr('+{0} per estrelles', fmt(r.bonus)) : '');
  $('endBest').textContent = won ? (r.rec ? tr('MILLOR TEMPS!') : tr('Millor temps: {0} s', prog.time[stage.id].toFixed(1).replace('.', COMA))) : duel ? tr('Et faltaven {0} m per acabar el repte de {1}', r.left, duel.nom) : '';
  const prize = nextPrize(); $('endPrize').textContent = (r.opened.length ? tr('NOVA FASE: {0}!', r.opened[0].name.toUpperCase()) + ' ' : '') + prize.text; $('endBar').hidden = !!duel; $('endBar').firstChild.style.width = prize.k * 100 + '%';
  const open = next && unlocked(i + 1); $('endNext').hidden = !open; if (open) $('endNext').textContent = tr('SEGÜENT: {0}', next.name.toUpperCase());
  $('endDare').hidden = !online || !lastRun; $('endTable').hidden = !duel;
  if (duel) {
    const d = duel.temps - duel.meva.temps, n = duel.nom.toUpperCase(), s = Math.abs(d).toFixed(1).replace('.', COMA);
    $('endTitle').textContent = duel.meu ? tr('HAS ARRIBAT!') : d > 0 ? tr('HAS GUANYAT {0}!', n) : tr('{0} ET GUANYA', n);
    $('endPrize').textContent = duel.meu ? '' : d > 0 ? tr('Has arribat {0} s abans', s) : tr("T'han faltat {0} s", s);
    $('endNext').hidden = true;
  }
  setState('end');
}

// ── POSA EN ESCENA LA MOTO I LA CÀMERA ───────────────
function poseBike(dt) {
  const h = track.heading(G.s), c = G.crash;
  if (c) return poseCrash(dt, c);
  const slide = state === 'play' ? G.slide : (G.slide *= Math.exp(-5 * dt));
  spot(G.s, G.lat - Math.sin(slide) * 0.75, bike.root.position); bike.root.position.y += G.y + 0.02;
  // inclinacions del terreny fora del camí
  const gh = world.height(G.s, G.lat), away = Math.abs(G.lat) > track.road(G.s) - 0.5 && !G.air;
  const side = away ? Math.atan((world.height(G.s, G.lat + 0.5) - world.height(G.s, G.lat - 0.5))) : 0, rise = away ? Math.atan((world.height(G.s + 1.4, G.lat) - gh) / 1.4) : 0;
  G.side = lerp(G.side || 0, side, Math.min(1, 10 * dt)); G.rise = lerp(G.rise || 0, rise, Math.min(1, 10 * dt));
  const curv = track.curvature(G.s);
  const leanT = clamp(Math.atan(curv * G.assist * G.v * G.v / 22) + G.vlat * 0.055, -0.72, 0.72);
  G.lean += (leanT - G.lean) * Math.min(1, 9 * dt);
  const rough = G.air ? 0 : (G.off ? 0.05 : track.dirt(G.s) ? 0.02 : 0.005) * Math.min(1, G.v / 20);
  bike.root.rotation.set(Math.atan(track.slope(G.s)) * (G.air ? 0.4 : 1) + G.rise, -h - G.psi - slide, -G.lean + G.side * 0.6);
  const flight = G.air ? clamp(G.vy * 0.035, -0.22, 0.3) : 0;
  bike.pitch.rotation.x = Math.max(G.wheelie * 0.62, 0) + flight + (G.pitch ? (G.pitchA = lerp(G.pitchA || 0, G.pitch, 0.35)) : (G.pitchA = (G.pitchA || 0) * 0.86)) + Math.sin(time * 31) * rough * 0.5;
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
  c.vb = Math.max(0, c.vb - 17 * dt); G.s += c.vb * dt; G.v = c.vb; G.lat += G.reason === 'barranc' ? Math.sign(G.lat) * Math.min(c.vb, 12) * 0.9 * dt : -c.spin * c.vb * 0.05 * dt;
  spot(G.s, G.lat, bike.root.position); bike.root.position.y += 0.12;
  const k = smooth(G.endT / 0.45);
  bike.root.rotation.set(0, -c.h + c.spin * smooth(G.endT / 1.1) * 1.9, c.spin * k * 1.4);
  bike.pitch.rotation.x = Math.max(0, 0.5 * (1 - G.endT * 2));
  const r = bike.rider;
  if (c.t === undefined) { scene.attach(r); c.t = 0; c.p0 = r.position.clone(); const fh = c.h + (G.reason === 'barranc' ? 0.45 * Math.sign(G.lat) : 0); c.fwd = new THREE.Vector3(Math.sin(fh), 0, -Math.cos(fh)); c.s0 = G.s; }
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
  if (FRONT.has(state)) {
    const a = 1.55 + Math.cos(time * 0.2) * 1.0, d = land ? 4.3 : 5.2, h = track.heading(G.s);
    track.pos(G.s, G.lat, v1);
    v2.set(Math.sin(h + a) * d, 1.35 + Math.sin(time * 0.31) * 0.35, -Math.cos(h + a) * d).add(v1);
    // mirem al costat perquè la moto quedi a la dreta del menú
    v3.subVectors(v1, v2).setY(0).normalize();
    v1.addScaledVector(v3.set(v3.z, 0, -v3.x), land ? 1.35 : 0); v1.y += land ? 1.0 : state === 'garage' ? 0.1 - clamp((camera.aspect - 0.5) * 5, 0, 0.6) : 0.75;
    camPos.copy(v2); camLook.copy(v1); fov = land ? 46 : 58;
  } else if (state === 'win' || (state === 'end' && !G.crash && !G.soft)) {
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
const hud = {}, setText = (id, t) => { if (hud[id] !== t) { hud[id] = t; $(id).textContent = t; } };
function drawHud(dt) {
  if (hud.hp !== G.hp) { hud.hp = G.hp; [...$('hearts').children].forEach((h, i) => h.classList.toggle('off', i >= G.hp)); $('hearts').classList.toggle('low', G.hp <= 2); }
  const p = clamp(G.s / track.length, 0, 1), mult = multOf();
  setText('pts', String(Math.round(G.score)).padStart(6, '0'));
  setText('kmh', String(Math.round(G.v * 3.6)));
  setText('mult', mult > 1 ? 'x' + mult : ''); $('combo').style.setProperty('--h', mult); $('comboFill').style.width = (mult > 1 ? clamp(G.comboT / 5, 0, 1) * 100 : 0) + '%';
  $('combo').classList.toggle('on', mult > 1);
  setText('gap', G.gap === null || G.gap === undefined ? '' : (foe ? (n, v) => foe.nom.toUpperCase() + ' ' + v + ' m' : tr)('FANTASMA {0} m', (G.gap >= 0 ? '+' : '−') + Math.abs(Math.round(G.gap)))); $('gap').classList.toggle('neg', G.gap < 0);
  $('progGhost').hidden = G.gap === null || G.gap === undefined; if (G.gap !== null && G.gap !== undefined) $('progGhost').style.left = clamp((G.s - G.gap) / track.length, 0, 1) * 100 + '%';
  if (stage.mode === 'crono') { setText('clock', G.clock.toFixed(1).replace('.', COMA)); $('clock').classList.toggle('low', G.clock < 8); }
  if (stage.mode === 'fuga') { setText('clock', tr('PATRULLA {0} m', Math.max(0, Math.round(G.pat)))); $('clock').classList.toggle('low', G.pat < 25); }
  setText('progTxt', stage.dest + ' · ' + (Math.max(0, track.length - G.s) / 1000).toFixed(1).replace('.', COMA) + ' km');
  $('progFill').style.width = p * 100 + '%'; $('progBike').style.left = p * 100 + '%';
  $('turboFill').style.width = (G.nitro || G.boost) * 100 + '%'; $('bT').classList.toggle('ready', G.boost >= 0.3 && !G.nitro); $('bT').classList.toggle('full', G.boost >= 1 && !G.nitro); $('bT').classList.toggle('stop', G.nitro > 0); setText('turboTxt', G.nitro > 0 ? tr('PARAR') : 'TURBO');
  $('wheelieFill').style.transform = `scaleY(${G.stamina.toFixed(3)})`; $('bW').classList.toggle('tired', G.tired);
  document.body.classList.toggle('nitro', G.nitro > 0 && state === 'play');
  G.flash = Math.max(0, G.flash - dt * 2.6); G.heal = Math.max(0, G.heal - dt * 2.2); G.shake = Math.max(0, G.shake - dt * 1.6);
  const t = $('tint').style; t.opacity = Math.max(G.flash * 0.5, G.heal * 0.34).toFixed(2); t.background = G.flash > 0 ? '#ff2a14' : '#3ce06a';
  if (stage.mode === 'fuga' && state === 'play' && G.flash <= 0 && G.pat < 45) { t.background = Math.floor(time * 5) % 2 ? 'radial-gradient(transparent 45%,#1a50ff)' : 'radial-gradient(transparent 45%,#ff2030)'; t.opacity = clamp(1 - (G.pat - 5) / 40, 0, 0.75).toFixed(2); }
}
let warned = null;
function warn(o) {
  if (o === warned) return; warned = o;
  const w = $('warn'); w.classList.toggle('on', !!o);
  if (o) { w.textContent = tr(o.k.label); w.style.color = o.k.color; if (o.type === 'cotxe' || o.type === 'camio') sfx.horn(); }
}
function pop(text, cls = '') {
  const s = document.createElement('span'); s.textContent = tr(text); s.className = cls;
  while ($('pops').childElementCount > 2) $('pops').firstChild.remove();
  [...$('pops').children].forEach((c, i, a) => { c.style.top = 52 - (a.length - i) * 7 + '%'; });
  s.addEventListener('animationend', () => s.remove()); $('pops').append(s);
}
function big(text) { const s = document.createElement('span'); s.textContent = tr(text); $('big').replaceChildren(s); s.addEventListener('animationend', () => s.remove()); }

// ── FLUX DEL JOC ─────────────────────────────────────
function startGame(st, quick) {
  if (typeof st === 'string') st = STAGES.find((x) => x.id === st);
  foe = duel || tops[st.id]?.full || null; if (foe && !duel && foe.nom === player()?.nom) { const own = store.get('rapid.' + st.id, null); foe = { ...foe, jo: true, gravacio: foe.aprox && own && Math.abs(prog.time[st.id] - foe.temps) < 0.02 ? own.d : foe.gravacio }; } if ((foe?.llarg && foe.llarg !== st.length) || (foe?.arribat && foe.metres && Math.abs(foe.metres - st.length) > 1)) foe = duel; if (foe) drawTag(foe.nom);
  setBike(duel ? duel.moto : prog.moto, prog.casc); patrol.visible = false; lamp.intensity = 2600;
  audio.unlock(); loadStage(st); freshRun(); hint(quick ? '' : duel ? tr('Corres contra {0}, amb la mateixa moto', duel.nom) : foe?.jo ? tr('Vas primer! Corres contra el teu rècord') : foe ? tr('Atrapa {0}! {1}', foe.nom, markOf(foe)) : st.intro, 4.5); document.body.dataset.mode = st.mode || 'cursa'; warn(null); $('pops').replaceChildren(); $('big').replaceChildren();
  bike.pitch.add(bike.rider); bike.rider.position.copy(riderHome); bike.rider.rotation.set(0, 0, 0, 'XYZ');
  IN.left = IN.right = IN.wheelie = false; IN.boost = false; tiltBase = null;
  if (quick) { G.quick = true; G.count = 2.2; big('SOM-HI!'); }
  setState('count'); if (!hall || slot === 0) audio.start();
}
function toMenu() {
  duel = foe = null;
  audio.stop(); setBike(prog.moto, prog.casc); patrol.visible = false; lamp.intensity = 2600; loadStage(STAGES[1]); freshRun(); hint(''); warn(null); $('pops').replaceChildren(); $('big').replaceChildren();
  bike.pitch.add(bike.rider); bike.rider.position.copy(riderHome); bike.rider.rotation.set(0, 0, 0, 'XYZ');
  G.s = 200; G.v = 14; G.plan = [];
  showWallet();
  setState('menu');
}
let resumeTo = 'play';
function pause() { if (hall) return; if (state !== 'play' && state !== 'count') return; resumeTo = state; letGo(); setState('pause'); audio.pause(); }
function resume() { if (state !== 'pause') return; setState(resumeTo); audio.resume(); }

function tick(dt) {
  time += dt;
  if (state === 'count') {
    const a = Math.ceil(3 - G.count); G.count += dt * 1.25; const b = Math.ceil(3 - G.count);
    if (G.count - dt * 1.25 === 0 || (b !== a && b > 0)) { big(String(b)); sfx.tick(); }
    updateObstacles(0);
    if (G.count >= 3) { setState('play'); if (!G.quick) big('SOM-HI!'); sfx.go(); G.v = 12; }
  } else if (state === 'play') ride(dt);
  else if (FRONT.has(state)) {
    cruise(dt, 14); if (G.s > track.length - 300) { G.s = 200; }
  } else if (state === 'crash') { G.endT += dt; if (G.soft) cruise(dt, 0); if (patrol.visible) { const k = smooth(G.endT / 0.7), s = G.s + lerp(-6, 6.5, k); track.pos(s, clamp(G.lat, -2, 2) + (1 - k) * 2.4, patrol.position); patrol.rotation.y = -track.heading(s) + k * 1.2; } updateObstacles(dt); if (hall) { if (G.endT > 2.1) revive(); } else { $('retry').classList.toggle('on', G.endT > 0.55); if (G.endT > 3.4) finish(false); } }
  else if (state === 'win' || state === 'end') {
    G.endT += dt;
    if (G.soft) updateObstacles(0);
    else if (!G.crash) {
      cruise(dt, clamp((track.length + 98 - G.s) * 0.42, 0, 26));
      if (Math.random() < dt * 45) confetti();
      if (state === 'win' && G.endT > 5.2 && !hall) finish(true);
    } else updateObstacles(0);
  }
  poseBike(dt); poseGhost(G.t); solid.update(dt); fire.update(dt); aigua.update(dt);
  poseCamera(dt);
  world.update(G.s, camera, time, isHigh() ? (touch ? 9 : 12) : 7);
  if (state === 'play' || state === 'count') audio.engine(state === 'count' ? 3 + Math.abs(Math.sin(time * 5)) * 5 : G.v, (G.nitro > 0 ? 1 : 0) + G.wheelie * 0.3);
  if (state === 'play') audio.skid(G.air ? 0 : smooth((Math.abs(G.slide) - 0.12) / 0.4), !track.dirt(G.s) && !G.off);
  else if (state === 'win') audio.engine(G.v, 0, G.v > 2);
  drawHud(dt);
}

// ── FESTA ────────────────────────────────────────────
// Has caigut: tornes a la pista uns metres enrere, amb totes les vides
function revive() {
  bike.pitch.add(bike.rider); bike.rider.position.copy(riderHome); bike.rider.rotation.set(0, 0, 0, 'XYZ');
  G.crash = null; G.reason = null; G.hp = moto.vides; G.s = Math.max(8, G.s - 6); G.endT = 0; G.wheelie = 0; G.wet = 0; setState('play'); rescue(false); G.v = 10; G.inv = 2.6;
  for (const o of G.obs) if ((o.k.hurt || o.k.deadly) && o.type !== 'tren' && o.s - G.s > -5 && o.s - G.s < 45) { o.done = true; o.g.visible = false; }
}
let rivals = [], taps = 0;
function nameTag(text, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d');
  g.font = '34px "Press Start 2P", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#000'; g.strokeText(text, 256, 34, 490); g.fillStyle = color; g.fillText(text, 256, 34, 490);
  const m = new THREE.Mesh(tag.geometry, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, depthTest: false, fog: false })); m.renderOrder = 9; return m;
}
function meetRivals() {
  for (const r of rivals) { scene.remove(r.g, r.tag); r.tag.material.map.dispose(); r.tag.material.dispose(); r.dot.remove(); }
  rivals = hall.gent.map((p, i) => ({ p, i })).filter(({ i }) => i !== slot).map(({ p, i }) => {
    const e = build(p.moto, p.casc, p.jaqueta, p.pantalo), g = e.s.clone(true), dot = document.createElement('em');
    g.rotation.order = 'YXZ'; dot.className = 'riv'; dot.style.background = p.color; $('prog').append(dot);
    const r = { i, g, tag: nameTag(p.nom.toUpperCase(), p.color), dot, pitch: null, rear: null, front: null };
    g.traverse((n) => { if (n.name) r[n.name] = n; }); scene.add(g, r.tag); return r;
  });
  $('progBike').style.background = hall.gent[slot].color;
}
function share() {
  const b = bike.root, q = b.quaternion;
  hall.pose[slot] = { s: G.s, v: G.v, x: b.position.x, y: b.position.y, z: b.position.z, q: [q.x, q.y, q.z, q.w], rx: bike.pitch.rotation.x, w: bike.rear.rotation.x, state, hp: G.hp, boost: G.nitro || G.boost, nitro: G.nitro > 0, alen: G.stamina, on: b.visible };
}
function poseRivals() {
  for (const r of rivals) {
    const p = hall.pose[r.i]; r.g.visible = !!p && p.on && Math.abs(p.s - G.s) < 320; r.tag.visible = false; if (!p) continue;
    r.dot.style.left = clamp(p.s / track.length, 0, 1) * 100 + '%';
    r.g.position.set(p.x, p.y, p.z); r.g.quaternion.set(...p.q); if (r.pitch) { r.pitch.rotation.x = p.rx; r.rear.rotation.x = r.front.rotation.x = p.w; }
    const far = p.s - G.s; if (far < 1 || far > 320 || (state !== 'play' && state !== 'count')) continue;
    r.tag.visible = true; r.tag.position.set(p.x, p.y + 2.5 + Math.min(far, 120) * 0.05, p.z); r.tag.quaternion.copy(camera.quaternion); r.tag.scale.setScalar(clamp(far / 6.5, 1.1, 26));
  }
  const n = hall.lloc[slot]; setText('lloc', n ? tr(['1r', '2n', '3r', '4t'][n - 1]) : ''); $('lloc').dataset.n = n;
}
// El que la sala pot demanar a cada tros de pantalla
const party = hall && {
  start(id) {
    const me = hall.gent[slot], st = STAGES.find((q) => q.id === id); Object.assign(prog, { moto: me.moto, casc: me.casc, jaqueta: me.jaqueta, pantalo: me.pantalo });
    startGame({ ...st, mode: '' }); hint(''); G.lat = (slot - (hall.n - 1) / 2) * 1.5; taps = hall.inp[slot].b; $('qui').textContent = me.nom.toUpperCase(); $('qui').style.color = me.color; meetRivals(); bike.pitch.rotation.set(0, 0, 0); share();
  },
  tick(real) {
    const inp = hall.inp[slot], dt = Math.min(real, 0.05), n = Math.max(1, Math.ceil(dt / (1 / 60) - 0.05));
    IN.wheelie = inp.w; if (inp.b !== taps) { taps = inp.b; if (state === 'play') IN.boost = true; }
    for (let i = 0; i < n; i++) tick(dt / n);
    share(); pace(real);
  },
  draw() { poseRivals(); draw(); },
  stop() { audio.stop(); },
  unlock() { audio.unlock(); },
};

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
  draw(); pace(real);
}
// qualitat automàtica: baixa un graó si el dispositiu no arriba a ~40 fps
function pace(real) {
  if (opts.quality === 'auto' && state === 'play' && real < 0.25) {
    frames++; if (real > 0.025) slow++;
    if (frames >= 90) { if (slow > 45 && autoLevel > 0.5) { autoLevel -= 0.25; resize(); } frames = slow = 0; }
  }
}

// ── CONTROLS ─────────────────────────────────────────
const KEYS = { Shift: 'boost', ArrowDown: 'boost', s: 'boost', S: 'boost', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'wheelie', w: 'wheelie', W: 'wheelie', ' ': 'wheelie' };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') { if (e.key === 'Escape') e.target.blur(); return; }
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (state === 'pause') resume(); else if (state !== 'menu' && FRONT.has(state)) ACTS.menu(); else pause(); return; }
  if (state === 'garage' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { step1(e.key === 'ArrowLeft' ? -1 : 1); e.preventDefault(); return; }
  if (state === 'menu' && !e.repeat && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    const b = [...document.querySelectorAll('#menu button')], i = b.indexOf(document.activeElement);
    b[(i + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length].focus(); e.preventDefault(); return;
  }
  if (!e.repeat && (e.key === ' ' || e.key === 'Enter') && (state === 'crash' || (state === 'end' && document.activeElement?.tagName !== 'BUTTON'))) { retry(); e.preventDefault(); return; }
  if (KEYS[e.key] === 'boost' && e.repeat) return;
  if ((state === 'play' || state === 'count') && KEYS[e.key]) { IN[KEYS[e.key]] = true; e.preventDefault(); }
});
// Reintent instantani: toca la pantalla (o espai) i tornes a córrer
function retry() { if (state === 'end' || (state === 'crash' && G.endT > 0.55)) startGame(stage, true); }
$('retry').addEventListener('pointerdown', (e) => { e.preventDefault(); retry(); });
$('bT').addEventListener('pointerdown', (e) => { e.preventDefault(); IN.boost = true; $('bT').classList.add('on'); });
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('bT').addEventListener(n, () => $('bT').classList.remove('on'));
$('bT').addEventListener('contextmenu', (e) => e.preventDefault()); $('bT').tabIndex = -1;
addEventListener('keyup', (e) => { if (KEYS[e.key] && KEYS[e.key] !== 'boost') IN[KEYS[e.key]] = false; });
// Els botons es llegeixen sempre dels dits que hi ha ara a la pantalla, no de sumar i restar tocs:
// si el mòbil es menja un «deixar anar», el toc següent ho corregeix i cap botó queda enganxat.
const PADS = { bL: 'left', bR: 'right', bW: 'wheelie' };
const press = (on) => { for (const id in PADS) { IN[PADS[id]] = on.has(id); $(id).classList.toggle('on', on.has(id)); } };
const letGo = () => { press(new Set()); $('bT').classList.remove('on'); };
const padAt = (start, x) => { // el polze pot lliscar d'una fletxa a l'altra sense aixecar-se
  if (start !== 'bL' && start !== 'bR') return start;
  const l = $('bL').getBoundingClientRect(), r = $('bR').getBoundingClientRect(); return x < (l.right + r.left) / 2 ? 'bL' : 'bR';
};
const padOf = (t) => t.closest?.('#bL,#bR,#bW')?.id;
function touches(e) {
  const on = new Set(); let mine = false;
  for (const t of e.touches) { const id = padOf(t.target); if (id) on.add(padAt(id, t.clientX)); }
  if (padOf(e.target)) mine = true;
  press(state === 'play' || state === 'count' ? on : new Set());
  if (mine && e.cancelable) e.preventDefault();
}
for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(n, touches, { passive: false, capture: true });
// ratolí i llapis
let held = null;
addEventListener('pointerdown', (e) => { const id = e.pointerType !== 'touch' && padOf(e.target); if (id) { e.preventDefault(); held = id; press(new Set([id])); } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (held && e.pointerType !== 'touch') { held = null; letGo(); } });
for (const id in PADS) { $(id).addEventListener('contextmenu', (e) => e.preventDefault()); $(id).tabIndex = -1; }
// en perdre el focus (avisos, trucades, canvi de finestra) no arriba el «deixar anar»
addEventListener('blur', letGo); addEventListener('pagehide', letGo);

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
  document.querySelectorAll('.opt').forEach((b) => { b.querySelector('b').textContent = tr(v[b.dataset.opt]); });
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
const ACTS = {
  menu: toMenu, replay: () => startGame(stage, true), map: () => { toMenu(); openMap(); }, garage: () => { toMenu(); openGarage(); },
  next: () => play(STAGES[STAGES.indexOf(stage) + 1]),
  rank: () => { if (state === 'end') { rk.i = 1 + STAGES.indexOf(stage); } if (state !== 'menu') toMenu(); setState('rank'); $('nickMsg').textContent = ''; resetDel(); drawRank(); },
};
document.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => ACTS[b.dataset.act]()));

// ── REPTES ENTRE AMICS ───────────────────────────────
// Un repte és un enllaç amb la teva cursa: qui l'obre hi corre en contra, amb la mateixa moto, i entra a la taula
let lastRun = null, lastTable = null;
const secs = (t) => (+t).toFixed(1).replace('.', COMA) + ' s';
const faster = (a, b) => (a.arribat !== b.arribat ? a.arribat : a.arribat ? a.temps < b.temps : a.metres > b.metres);
const dareUrl = (codi) => location.origin + location.pathname + '?repte=' + codi;
// Pinta la pantalla: títol, text, fase, taula, formulari del nom i botons. Tot el que no es passa s'amaga
function duelView({ title, text = '', st = null, table = null, go = null, share = null, name = null, alt = null, msg = '' }) {
  $('duTitle').textContent = title; $('duText').textContent = text; $('duText').hidden = !text; $('duMsg').textContent = msg;
  $('duPic').hidden = !st; if (st) { $('duPic').style.backgroundImage = `url(img/fase-${st.id}.jpg?v=45)`; $('duPic').textContent = st.name; }
  $('duList').hidden = !table; if (table) $('duList').replaceChildren(...table.map((r, i) => {
    const li = document.createElement('li'); if (r.jo) li.className = 'jo'; if (!i) li.dataset.top = '1';
    const who = cell('span', r.nom); if (r.autor) who.append(cell('small', tr('ha llançat el repte')));
    li.append(cell('i', i + 1), who, cell('b', r.arribat ? secs(r.temps) : fmt(r.metres) + ' m')); return li;
  }));
  $('duForm').hidden = !name; if (name) $('duIn').value = player()?.nom || '';
  $('duAlt').hidden = !alt; if (alt) { $('duAlt').textContent = alt[0]; $('duAlt').onclick = alt[1]; }
  $('duForm').onsubmit = async (e) => {
    e.preventDefault(); $('duOk').disabled = true; $('duMsg').textContent = '';
    try { $('duIn').blur(); await name($('duIn').value); } catch (x) { $('duMsg').textContent = why(x); }
    $('duOk').disabled = false;
  };
  $('duGo').hidden = !go; if (go) { $('duGo').textContent = go[0]; $('duGo').onclick = go[1]; }
  $('duShare').hidden = !share; if (share) { $('duShare').textContent = share[0]; $('duShare').onclick = share[1]; $('duShare').className = go ? 'alt' : 'go'; }
  if (state !== 'duel') { if (state !== 'menu') toMenu(); setState('duel'); }
}
function askName(then, { title = tr('COM ET DIUS?'), text = '', st = null, alt = null } = {}) {
  duelView({ title, st, text, alt, name: async (name) => { await rename(name); shareGhosts(); syncSoon(); then(); } });
}
async function shareDare(codi, st, temps) {
  const url = dareUrl(codi), text = tr('Et repto a {0} al Trailrider! He fet {1}. Em guanyes?', st.name, secs(temps));
  if (navigator.share && touch) { try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text + ' ' + url); $('duMsg').textContent = tr('Enllaç copiat! Enganxa\'l al grup.'); } catch { $('duMsg').textContent = url; }
}
// Repta: crea l'enllaç de l'última cursa acabada
async function dare(run = lastRun) {
  if (!run) return;
  const st = STAGES.find((q) => q.id === run.fase);
  if (!player()) return askName(() => dare(run), { text: tr('Els amics veuran aquest nom quan corrin contra tu.'), st });
  duelView({ title: tr('PREPARANT EL REPTE...'), st });
  try {
    // la mateixa cursa porta sempre al mateix repte: així tothom surt a la mateixa taula
    const fets = store.get('reptes', {}), k = player().id + ':' + run.fase, vell = fets[k];
    if (!run.codi && vell?.temps === run.temps && vell.moto === run.moto && Date.now() - vell.quan < 80 * 864e5) run.codi = vell.codi;
    const codi = run.codi ||= await makeDare(run); if (vell?.codi !== codi) { fets[k] = { codi, temps: run.temps, moto: run.moto, quan: Date.now() }; store.set('reptes', fets); }
    if (state !== 'duel') return;
    duelView({ title: tr('REPTE A PUNT!'), text: MOTOS.find((m) => m.id === run.moto).name + ' · ' + secs(run.temps), st, share: [tr("ENVIA L'ENLLAÇ"), () => shareDare(codi, st, run.temps)], msg: tr('Qui l\'obri correrà contra tu amb la mateixa moto.') });
  } catch (e) { duelView({ title: tr('NO HA POGUT SER'), st, msg: why(e), go: [tr('TORNA-HO A PROVAR'), () => dare(run)] }); }
}
// Repta des del mapa amb la millor cursa que ja tens feta. Si aquest mòbil no sap amb quina moto era, ho demana al servidor
async function dareBest(st) {
  const t = prog.time[st.id], g = store.get('rapid.' + st.id, null) || store.get('ghost10.' + st.id, null), bona = g?.d?.length && (!g.len || g.len === st.length) && Math.abs(g.d.length / 6 - t * 10) <= 6;
  if (bona && g.moto && Math.abs(g.temps - t) < 0.02) return dare({ ...g, fase: st.id, gravacio: g.d });
  if (!player()) return askName(() => dareBest(st), { text: tr('Els amics veuran aquest nom quan corrin contra tu.'), st });
  duelView({ title: tr('PREPARANT EL REPTE...'), st });
  let r; try { r = await myRun(st.id); } catch (e) { return duelView({ title: tr('NO HA POGUT SER'), st, msg: why(e), go: [tr('TORNA-HO A PROVAR'), () => dareBest(st)] }); }
  if (state !== 'duel') return;
  if (!Array.isArray(r?.gravacio) || Math.abs(r.metres - st.length) > 1) return duelView({ title: tr('NO HA POGUT SER'), st, text: tr("No tenim gravada la teva millor cursa. Torna-la a fer i podràs enviar el repte."), go: [tr('CORRE-HI'), () => play(st)] });
  return dare({ ...r, gravacio: r.aprox && bona && Math.abs(r.temps - t) < 0.02 ? g.d.map(Number) : fit(r) });
}
// Obre un repte rebut (o el del número 1)
async function receive(codi) {
  duelView({ title: tr('Carregant...') });
  let d; try { d = await openDare(codi); } catch (e) { return duelView({ title: tr('NO HA POGUT SER'), msg: why(e), go: [tr('TORNA-HO A PROVAR'), () => receive(codi)] }); }
  if (state !== 'duel') return;
  const st = d && STAGES.find((q) => q.id === d.fase), n = d?.nom.toUpperCase();
  if (!st || !Array.isArray(d.gravacio)) return duelView({ title: tr('REPTE CADUCAT'), text: tr("Aquest repte ja no existeix. Demana'n un de nou!") });
  d.gravacio = d.gravacio.map(Number); if (d.llarg !== st.length) d.gravacio = null; // la pista ha canviat: sense fantasma
  duelView({ title: d.meu ? tr('EL TEU REPTE') : tr('{0} ET REPTA!', n), text: MOTOS.find((m) => m.id === d.moto)?.name + ' · ' + secs(d.temps), st, table: d.taula,
    go: [d.meu ? tr('CORRE-HI') : tr('ACCEPTO EL REPTE'), () => { duel = d; lastTable = d.taula; drawTag(d.nom); startGame(st); }], share: [tr('ENVIA-HO A MÉS AMICS'), () => shareDare(codi, st, d.temps)] });
}
// La taula després de córrer. Sense nom, primer te'l demana
async function duelTable(d = duel) {
  if (!d) return;
  const st = STAGES.find((q) => q.id === d.fase), again = [tr('TORNA-HI'), () => { duel = d; startGame(st); }];
  if (!player()) return askName(() => duelTable(d), { title: tr('ENTRA A LA TAULA'), text: tr('Posa un nom i hi sortirà la teva marca.'), st, alt: again });
  await d.enviat; if (d.pendent) { try { lastTable = await answerDare(d.codi, d.pendent); d.pendent = null; } catch (e) { return duelView({ title: tr('NO HA POGUT SER'), msg: why(e), go: again }); } } else { try { lastTable = (await openDare(d.codi))?.taula || lastTable; } catch { /* sense connexió: la que ja teníem */ } }
  duelView({ title: tr('EL REPTE DE {0}', d.nom.toUpperCase()), st, table: lastTable, go: again, share: [tr('ENVIA-HO A MÉS AMICS'), () => shareDare(d.codi, st, d.temps)] });
}
$('endDare').addEventListener('click', () => dare()); $('endTable').addEventListener('click', () => duelTable());

// ── MAPA DE FASES ────────────────────────────────────
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const css = (h) => '#' + h.toString(16).padStart(6, '0');
function showWallet() { document.querySelectorAll('.wallet').forEach((w) => { const s = el('b', 'st'); s.append(el('i', 'star', '★'), ' ' + starTotal() + '/' + STAGES.length * 3); w.replaceChildren(s, el('b', '', tr('{0} monedes', fmt(prog.pts)))); }); }
// Contra qui corres: el teu fantasma, el del millor del rànquing (amb la seva moto i roba) o ningú
let tops = {};
const markOf = (t) => (t.arribat ? secs(t.temps) : fmt(t.metres) + ' m');
async function loadTops() {
  if (!online) return;
  try { const rows = await topGhosts(), next = { ok: true }; for (const t of rows) next[t.fase] = tops[t.fase]?.partida === t.partida ? { ...tops[t.fase], ...t } : t; tops = next; } catch { tops.ok = true; }
}
function fit(d) {
  const g = d.gravacio.map(Number); if (!d.aprox) return g;
  const n = g.length / 6; let k = n - 1; if (!d.arribat) { k = 0; while (k < n - 1 && g[k * 6] / 20 < d.metres) k++; }
  const m = Math.max(2, Math.round(d.temps * 10)), out = [];
  for (let i = 0; i < m; i++) { const f = i / (m - 1) * k, a = Math.min(n - 2, Math.floor(f)), q = f - a; for (let j = 0; j < 6; j++) out.push(Math.round(lerp(g[a * 6 + j], g[a * 6 + 6 + j], q))); }
  return out;
}
const loadTop = async (id) => { const t = tops[id]; if (t && !t.full) { const d = await openGhost(t.partida); if (Array.isArray(d?.gravacio)) t.full = { ...d, gravacio: fit(d) }; } };
async function play(st) {
  audio.unlock();
  if (online) { document.body.classList.add('wait'); await Promise.race([(async () => { if (!tops[st.id]) await loadTops(); await loadTop(st.id); })().catch(() => {}), new Promise((f) => setTimeout(f, 3000))]); document.body.classList.remove('wait'); }
  startGame(st);
}
// Puja el fantasma dels rècords que ja hi havia en aquest mòbil d'abans; el servidor comprova que quadri amb la teva millor partida
async function shareGhosts() {
  const done = store.get('pujats', {}), me = player(); if (!online || !me) return;
  for (const st of STAGES) {
    const g = store.get('rapid.' + st.id, null) || store.get('ghost10.' + st.id, null), key = me.id + ':t:' + (g?.d.length || 0) + ':' + (prog.time[st.id] || 0); if (!g || (g.len && g.len !== st.length) || !prog.time[st.id] || done[st.id] === key || state === 'play') continue;
    try { await saveGhost(st.id, g.d, prog.jaqueta, prog.pantalo); done[st.id] = key; store.set('pujats', done); } catch { return; }
  }
}
function openMap(fresh = true) {
  showWallet();
  if (fresh && online) loadTops().then(() => { if (state === 'map') { const x = $('stages').scrollLeft; openMap(false); $('stages').scrollLeft = x; } });
  let focus = null;
  $('stages').replaceChildren(...STAGES.map((st, i) => {
    const open = unlocked(i), t = THEMES[st.theme], c = el('button', 'stage' + (open ? '' : ' locked')), pic = el('span', 'pic');
    pic.style.background = `url(img/fase-${st.id}.jpg?v=45) center/cover, linear-gradient(${css(t.sky.top)},${css(t.sky.low)} 60%,${css(t.grass[2])} 60%)`;
    pic.append(el('i', '', String(i + 1)));
    c.append(pic, el('strong', '', st.name), el('em', '', st.sub));
    if (open) {
      const s = el('span', 'stars'); for (let k = 0; k < 3; k++) s.append(el('b', prog.stars[st.id]?.[k] ? 'got' : '', '★')); c.append(s);
      const ul = el('ul'); st.goals.forEach((g, k) => ul.append(el('li', prog.stars[st.id]?.[k + 1] ? 'got' : '', goalText(g)))); c.append(ul);
      const rec = prog.time[st.id] && secs(prog.time[st.id]);
      if (rec || !online) c.append(el('small', '', rec ? tr('El teu temps: {0}', rec) : st.intro)); c.addEventListener('click', () => play(st));
      if (online) { const t = tops[st.id]; c.append(el('small', 'top', t ? tr('1r: {0}', t.nom + (t.nom === player()?.nom ? ' ' + tr('(tu)') : '')) + ' · ' + markOf(t) : tops.ok ? tr('Encara no hi ha arribat ningú') : tr('Carregant...'))); }
      if (!prog.stars[st.id]?.[0] || !focus) focus = c;
    } else {
      const prev = before(i), miss = (st.need || 0) - starTotal();
      c.append(el('span', 'lock', tr('TANCADA')), el('small', '', !prog.stars[prev.id]?.[0] ? (miss > 0 ? tr('Acaba «{0}» i aconsegueix {1} estrelles', prev.name, st.need) : tr('Acaba «{0}»', prev.name)) : miss === 1 ? tr('Et falta 1 estrella') : tr('Et falten {0} estrelles', miss))); c.disabled = true;
    }
    if (!online || !open || !prog.time[st.id]) return c;
    const w = el('div', 'fase'), b = el('button', 'repta', tr('REPTA UN AMIC')); b.addEventListener('click', () => dareBest(st)); w.append(c, b); return w;
  }));
  setState('map');
  if (focus) $('stages').scrollLeft = focus.offsetLeft - ($('stages').clientWidth - focus.offsetWidth) / 2;
}

// ── GARATGE ──────────────────────────────────────────
let tab = 'motos', pickI = 0;
const LIST = { motos: MOTOS, cascs: CASCS, jaquetes: JAQUETES, pantalons: PANTALONS }, SEL = { motos: 'moto', cascs: 'casc', jaquetes: 'jaqueta', pantalons: 'pantalo' };
function openGarage() { tab = 'motos'; pickI = MOTOS.findIndex((m) => m.id === prog.moto); setState('garage'); showItem(); }
function showItem() {
  const it = LIST[tab][pickI], own = prog[tab].includes(it.id), used = prog[SEL[tab]] === it.id, lockd = it.after && !prog.stars[it.after]?.[0];
  setBike(tab === 'motos' ? it.id : prog.moto, tab === 'cascs' ? it.id : prog.casc, tab === 'jaquetes' ? it.id : prog.jaqueta, tab === 'pantalons' ? it.id : prog.pantalo); if (track.theme.night) bike.root.add(lamp);
  document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('sel', b.dataset.tab === tab));
  $('itName').textContent = it.name; $('itInfo').textContent = it.info; $('itPos').textContent = (it.cv ? it.cv + ' ' + tr('CV') + ' · ' + it.kg + ' kg · ' : '') + (pickI + 1) + '/' + LIST[tab].length;
  const bars = tab === 'motos' ? [[tr('Potència'), it.cv / 160], [tr('Velocitat'), (it.vel - 0.86) / 0.36], [tr('Agilitat'), (it.gir - 0.76) / 0.42], [tr('Vides'), it.vides / 9]] : [];
  $('itStats').replaceChildren(...bars.map(([n, v]) => { const li = el('li', '', n), b = el('i'), f = el('em'); f.style.width = clamp(v, 0.08, 1) * 100 + '%'; b.append(f); li.append(b); return li; }));
  const b = $('itBuy'); b.disabled = used || (!own && (lockd || prog.pts < it.cost));
  b.textContent = used ? tr('TRIAT') : own ? tr('TRIA') : lockd ? tr('TANCADA') : tr('{0} MONEDES', fmt(it.cost));
  $('itMiss').textContent = !own && !lockd && prog.pts < it.cost ? tr('Et falten {0} monedes', fmt(it.cost - prog.pts)) : '';
  showWallet();
}
const step1 = (d) => { pickI = (pickI + d + LIST[tab].length) % LIST[tab].length; showItem(); };
$('itPrev').addEventListener('click', () => step1(-1)); $('itNext').addEventListener('click', () => step1(1));
document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; pickI = LIST[tab].findIndex((x) => x.id === prog[SEL[tab]]); showItem(); }));
$('itBuy').addEventListener('click', () => {
  const it = LIST[tab][pickI];
  if (!prog[tab].includes(it.id)) { if (prog.pts < it.cost) return; prog.pts -= it.cost; prog[tab].push(it.id); sfx.win(); }
  prog[SEL[tab]] = it.id; saveProg(); showItem();
});
$('mapBtn').addEventListener('click', () => { audio.unlock(); openMap(); });
$('garBtn').addEventListener('click', () => { audio.unlock(); openGarage(); });
$('festaBtn').hidden = !online; $('festaBtn').addEventListener('click', () => { location.href = 'festa.html'; });
$('pauseBtn').addEventListener('click', pause);
$('resumeBtn').addEventListener('click', resume);
$('snd').addEventListener('click', () => { opts.muted = !opts.muted; audio.setMuted(opts.muted); if (!opts.muted && state !== 'pause') audio.resume(); saveOpts(); showOpts(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); pause(); audio.pause(); } else sync(); });
addEventListener('pagehide', () => audio.pause());

// ── ARRENCADA ────────────────────────────────────────
audio.setMotor(opts.motor); audio.setMuted(opts.muted);
showOpts(); resize();
Promise.race([document.fonts?.load('24px "Press Start 2P"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}).then(() => {
  if (hall) { hall.apunt(slot, party); return; }
  toMenu();
  requestAnimationFrame(loop);
  const codi = new URLSearchParams(location.search).get('repte');
  if (codi && online) { history.replaceState(null, '', location.pathname + location.hash); receive(codi); }
  sync().then(() => { shareGhosts(); });
});

if (new URLSearchParams(location.search).has('debug')) {
  window.TR = { get foe() { return foe; }, get tops() { return tops; }, opts, play, get duel() { return duel; }, get lastRun() { return lastRun; }, dare, receive, duelTable, missing, lang, get G() { return G; }, get state() { return state; }, get track() { return track; }, get world() { return world; }, IN, tick, renderer, scene, camera, startGame, toMenu, openMap, openGarage, prog, STAGES, audio, KIND, setBike, settle, finish, draw, post, hold: () => { state = 'load'; } };
}

// La icona del mòbil pot quedar dies oberta amb una versió vella: en obrir-la o tornar-hi, si n'hi ha una de nova, es recarrega sola (només des del menú i un sol cop per versió)
async function update() {
  if (state !== 'menu') return;
  try {
    const n = +(/versió (\d+)/.exec(await (await fetch('./?ara=' + Date.now(), { cache: 'no-store' })).text())?.[1] || 0);
    if (n <= VERSIO || state !== 'menu' || store.get('salt', 0) === n) return;
    store.set('salt', n); const u = new URL(location.href); u.searchParams.set('n', n); location.replace(u);
  } catch { /* sense connexió: ja ho provarem després */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
addEventListener('pageshow', (e) => { if (e.persisted) update(); });
setTimeout(update, 1500); setInterval(update, 300000);
