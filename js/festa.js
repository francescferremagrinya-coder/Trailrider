// La sala de la festa: el PC amb el projector. Cada jugador té el seu tros de pantalla (un iframe amb el joc) i el mòbil fa de comandament
import qrcode from '../vendor/qrcode.js';
import { CASCS, JAQUETES, MOTOS, STAGES } from './stages.js?v=42';
import { COMA, tr, trPage } from './i18n.js?v=42';
import { Canal, COLORS, codiNou, respon } from './canal.js?v=42';

trPage();
const $ = (id) => document.getElementById(id), MAX = 4, PUNTS = [10, 7, 5, 3];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const te = (llista, id) => (llista.some((x) => x.id === id) ? id : llista[0].id);

let gent = [], estat = 'sala', fase = 0, igual = true, codi = null, trossos = [], fi = [], limit = 0, ara = 0;
try { codi = sessionStorage.getItem('trailrider.sala'); } catch { /* mode privat */ }
if (!/^[A-Z]{5}$/.test(codi || '')) { codi = codiNou(); try { sessionStorage.setItem('trailrider.sala', codi); } catch { /* mode privat */ } }

// El que comparteixen els trossos de pantalla (hi accedeixen directament: són del mateix lloc)
const F = window.FESTA = {
  n: 0, igual: true, gent: [], inp: [], pose: [], lloc: [],
  apunt: (i, p) => { if (trossos[i]) { trossos[i].joc = p; trossos[i].llest(); } },
  arriba: (i, t) => { if (estat === 'cursa' && !fi[i]) { fi[i] = t; if (!limit) limit = ara + 30000; } },
  vibra: (i, p) => { const g = F.gent[i]; if (g) diu(g, { t: 'vib', p }); },
};

// ── MÒBILS ───────────────────────────────────────────
const canal = new Canal(codi, rep, (ok) => { $('xarxa').textContent = tr(ok ? 'El PC i els mòbils, millor al mateix wifi' : 'Sense connexió. Ho torno a provar...'); if (ok) avisa(); });
const diu = (g, m) => { if (!g.fil?.diu(m)) canal.envia({ ...m, per: g.id }); };
const avisa = () => canal.envia({ t: 'sala', estat, fase, igual, amo: gent[0]?.id, gent: gent.map((g) => ({ id: g.id, nom: g.nom, n: g.n })), fi: estat === 'podi' ? F.gent.map((g, i) => ({ id: g.id, lloc: F.lloc[i] })) : null });

function rep(m) {
  if (typeof m.de !== 'string' || !/^[0-9a-f]{16}$/.test(m.de)) return;
  let g = gent.find((q) => q.id === m.de);
  if (m.t === 'hola') {
    if (!g) {
      if (gent.length >= MAX) return canal.envia({ t: 'ple', per: m.de });
      const n = [0, 1, 2, 3].find((i) => !gent.some((q) => q.n === i));
      g = { id: m.de, n, punts: 0, inp: { l: false, r: false, w: false, b: 0, n: 0, q: 0 }, fil: null }; gent.push(g);
    }
    g.nom = (String(m.nom || '').replace(/[^\p{L}\p{N} .'-]/gu, '').trim().slice(0, 10)) || tr('Jugador') + ' ' + (g.n + 1);
    g.moto = te(MOTOS, m.moto); g.casc = te(CASCS, m.casc); g.jaqueta = te(JAQUETES, m.jaqueta); g.pantalo = 'teus'; g.vist = performance.now();
    avisa(); return pinta();
  }
  if (!g) return m.t === 'i' || m.t === 'ping' ? canal.envia({ t: 'qui', per: m.de }) : undefined;
  g.vist = performance.now();
  if (m.t === 'i') {
    if (!(m.n > g.inp.n)) return; // ha arribat tard
    Object.assign(g.inp, { l: !!m.l, r: !!m.r, w: !!m.w, b: m.b | 0, n: +m.n, q: g.vist });
  } else if (m.t === 'oferta' && typeof m.sdp === 'string' && window.RTCPeerConnection) {
    g.fil?.pc.close(); g.fil = null;
    respon(m.sdp, (x) => rep({ ...x, de: g.id }), (x) => canal.envia({ ...x, per: g.id })).then((f) => { g.fil = f; }).catch(() => { /* seguirem pel canal */ });
  } else if (m.t === 'adeu') { if (estat === 'sala' || estat === 'podi') treu(g); } else if (g === gent[0]) {
    if (m.t === 'fase') mou(m.d < 0 ? -1 : 1); else if (m.t === 'som') { if (estat === 'sala' || estat === 'podi') som(); } else if (m.t === 'altra') lobby();
  }
}
function treu(g) { g.fil?.pc.close(); gent = gent.filter((q) => q !== g); avisa(); pinta(); }
setInterval(() => {
  const t = performance.now(); if (estat === 'sala' || estat === 'podi') for (const g of [...gent]) if (t - g.vist > 20000) treu(g);
  avisa();
}, 4000);

// ── SALA ─────────────────────────────────────────────
function mou(d) { if (estat !== 'sala') return; fase = (fase + d + STAGES.length) % STAGES.length; pinta(); avisa(); }
function pinta() {
  $('gent').replaceChildren(...[0, 1, 2, 3].map((n) => {
    const g = gent.find((q) => q.n === n), li = el('li', g ? 'hi' : ''); li.style.setProperty('--c', COLORS[n]);
    li.append(el('b', '', g ? g.nom.toUpperCase() : tr('Lliure')), el('span', '', g ? MOTOS.find((q) => q.id === g.moto).name : '')); if (g?.punts) li.append(el('i', '', tr('{0} punts', g.punts))); return li;
  }));
  const s = STAGES[fase]; $('fPic').style.backgroundImage = `linear-gradient(transparent 35%,#000c),url(img/fase-${s.id}.jpg?v=42)`; $('fNom').textContent = fase + 1 + '. ' + s.name; $('fSub').textContent = s.sub;
  $('igual').querySelector('b').textContent = tr(igual ? 'IGUALADES' : 'DE VERITAT'); $('som').disabled = !gent.length;
}
const posa = (e) => { estat = e; document.body.dataset.estat = e; $('lobby').hidden = e !== 'sala'; $('podi').hidden = e !== 'podi'; $('carrega').hidden = e !== 'carrega'; avisa(); };
function lobby() { if (estat === 'carrega') return; for (const t of trossos) t.joc?.stop(); buida(); posa('sala'); pinta(); }
function buida() { for (const t of trossos) t.f.remove(); trossos = []; $('quadres').replaceChildren(); }
const respira = () => new Promise((f) => setTimeout(f, 60));

// ── CURSA ────────────────────────────────────────────
async function som() {
  if (!gent.length || (estat !== 'sala' && estat !== 'podi')) return;
  const qui = [...gent].sort((a, b) => a.n - b.n), nou = trossos.length !== qui.length;
  posa('carrega'); await respira();
  Object.assign(F, { n: qui.length, igual, gent: qui.map((g) => ({ id: g.id, nom: g.nom, color: COLORS[g.n], moto: g.moto, casc: g.casc, jaqueta: g.jaqueta, pantalo: g.pantalo })), inp: qui.map((g) => g.inp), pose: qui.map(() => null), lloc: qui.map(() => 0), jug: qui });
  if (nou) {
    buida(); $('quadres').dataset.n = qui.length;
    for (let i = 0; i < qui.length; i++) {
      const f = el('iframe'), t = { f, joc: null }; f.allow = 'autoplay'; f.tabIndex = -1; f.title = qui[i].nom; trossos.push(t);
      const p = new Promise((a, b) => { t.llest = a; setTimeout(() => b(new Error('lent')), 45000); });
      f.src = './index.html?festa=' + i + '&v=42' + (window.SALA ? '&debug' : ''); $('quadres').append(f);
      try { await p; } catch { buida(); posa('sala'); return avis(tr('No s\'ha pogut carregar. Torna-ho a provar.'), 6000); }
    }
  }
  trossos.forEach((t, i) => t.f.style.setProperty('--c', F.gent[i].color));
  if (navigator.userActivation?.hasBeenActive) for (const t of trossos) t.joc.unlock();
  for (const t of trossos) { t.joc.start(STAGES[fase].id); await respira(); }
  fi = []; limit = 0; ara = 0; posa('cursa');
}
// Ordre: primer els que han arribat, per temps; després, per metres
function ordena() {
  const o = F.gent.map((_, i) => i).sort((a, b) => (fi[a] && fi[b] ? fi[a] - fi[b] : fi[a] ? -1 : fi[b] ? 1 : (F.pose[b]?.s || 0) - (F.pose[a]?.s || 0)));
  o.forEach((i, k) => { F.lloc[i] = k + 1; }); return o;
}
let hudT = 0, comptat = null;
function bucle(now) {
  requestAnimationFrame(bucle);
  const real = (now - ara) / 1000; const abans = ara; ara = now; if ((estat !== 'cursa' && estat !== 'podi') || !trossos.length) return;
  pas(abans ? real : 1 / 60, now);
}
function pas(real, now) {
  ara = now;
  // un mòbil que calla deixa anar els botons
  F.inp.forEach((p) => { if (now - p.q > 1500) p.l = p.r = p.w = false; });
  for (const t of trossos) t.joc.tick(real);
  if (estat === 'cursa') ordena();
  for (const t of trossos) t.joc.draw();
  if (estat !== 'cursa') return;
  if (now - hudT > 200) { hudT = now; F.jug.forEach((g, i) => { const p = F.pose[i]; if (p) g.fil?.diu({ t: 'hud', lloc: F.lloc[i], boost: +p.boost.toFixed(2), nitro: p.nitro, alen: +p.alen.toFixed(2) }); }); }
  const queden = limit ? Math.max(0, Math.ceil((limit - now) / 1000)) : null, tots = fi.filter(Boolean).length === F.n;
  if (queden !== comptat) { comptat = queden; $('avis').textContent = queden !== null && !tots && queden <= 15 ? tr("S'acaba en {0}", queden) : ''; }
  if ((tots && !F.acaba) || queden === 0) { F.acaba = true; comptat = null; $('avis').textContent = ''; setTimeout(podi, tots ? 3200 : 600); limit = Infinity; }
}
function podi() {
  if (!F.acaba || estat !== 'cursa') return; F.acaba = false;
  const o = ordena(); o.forEach((i, k) => { if (F.n > 1) F.jug[i].punts += PUNTS[k]; });
  $('pTitol').textContent = F.n > 1 ? tr('GUANYA {0}!', F.gent[o[0]].nom.toUpperCase()) : tr('HAS ARRIBAT!'); $('pTitol').style.color = F.gent[o[0]].color;
  $('pLlista').replaceChildren(...o.map((i, k) => {
    const li = el('li'); li.style.setProperty('--c', F.gent[i].color);
    li.append(el('b', '', tr(['1r', '2n', '3r', '4t'][k])), el('span', '', F.gent[i].nom.toUpperCase()), el('em', '', fi[i] ? fi[i].toFixed(2).replace('.', COMA) + ' s' : tr('{0} m', Math.round(F.pose[i].s))), el('i', '', F.n > 1 ? tr('{0} punts', F.jug[i].punts) : '')); return li;
  }));
  trossos[0]?.joc.stop(); posa('podi');
}
let avisT = 0;
function avis(t, ms) { $('avis').textContent = t; clearTimeout(avisT); avisT = setTimeout(() => { $('avis').textContent = ''; }, ms); }

// ── PANTALLA ─────────────────────────────────────────
const url = new URL('mando.html', location.href); url.search = ''; url.hash = ''; $('adr').textContent = (url.host + url.pathname).replace(/^www\./, ''); url.searchParams.set('f', codi);
const q = qrcode(0, 'M'); q.addData(url.href); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 16, scalable: true }); $('codi').textContent = codi;
$('fPrev').addEventListener('click', () => mou(-1)); $('fNext').addEventListener('click', () => mou(1));
$('igual').addEventListener('click', () => { igual = !igual; pinta(); avisa(); });
$('som').addEventListener('click', som); $('revenja').addEventListener('click', som); $('altra').addEventListener('click', lobby);
const surt = () => { if (estat === 'sala' || estat === 'carrega') return; F.acaba = false; $('avis').textContent = ''; lobby(); };
addEventListener('keydown', (e) => { if (e.key === 'Escape') surt(); });
// Sense teclat (tauleta o mòbil): cal tocar-la dues vegades, per no sortir sense voler
let segur = 0; $('surt').addEventListener('click', () => { if (performance.now() - segur < 2500) { segur = 0; surt(); } else { segur = performance.now(); avis(tr('Torna a tocar per sortir'), 2400); } });
const desvetlla = () => navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden) { desvetlla(); canal.desperta(); } }); desvetlla();
addEventListener('pagehide', () => canal.envia({ t: 'tancat' }));
pinta(); requestAnimationFrame(bucle);
if (new URLSearchParams(location.search).has('debug')) window.SALA = { F, rep, som, lobby, mou, pas, podi, get estat() { return estat; }, get gent() { return gent; }, get trossos() { return trossos; }, get fi() { return fi; }, canal, codi, set igual(v) { igual = v; }, get fase() { return fase; } };
