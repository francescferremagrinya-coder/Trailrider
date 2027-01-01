// El mòbil fet comandament: entra a la sala amb el codi, tria moto i envia els botons
import { CASCS, JAQUETES, MOTOS, STAGES } from './stages.js?v=45';
import { tr, trPage } from './i18n.js?v=45';
import { Canal, COLORS, Directe, codiNet, idNou } from './canal.js?v=45';

trPage();
const $ = (id) => document.getElementById(id);
const mem = { get(k) { try { return JSON.parse(localStorage.getItem('trailrider.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('trailrider.' + k, JSON.stringify(v)); } catch { /* mode privat */ } } };
const LLISTES = { moto: MOTOS, casc: CASCS, jaqueta: JAQUETES, cmd: [{ id: 'palanca', name: tr('Palanca, gas i fre') }, { id: 'barra', name: tr('Barra, gas automàtic') }] };
let id = null; try { id = sessionStorage.getItem('trailrider.mando'); if (!id) { id = idNou(); sessionStorage.setItem('trailrider.mando', id); } } catch { id ||= idNou(); }

const jo = { nom: '', moto: 'tenere', casc: 'teu', jaqueta: null, cmd: 'palanca', ...mem.get('festa') };
let canal = null, fil = null, sala = null, estat = 'entra', vist = 0, lloc = 0, llest = false;
const posa = (e) => { if (estat === e) return; estat = e; document.body.dataset.estat = e; if (e !== 'cursa') amunt(); };

$('inCodi').value = codiNet(new URLSearchParams(location.search).get('f')); $('inNom').value = jo.nom || mem.get('jugador')?.nom?.slice(0, 10) || '';
$('fEntra').addEventListener('submit', (e) => {
  e.preventDefault(); const codi = codiNet($('inCodi').value), nom = $('inNom').value.trim();
  if (codi.length < 5) return void ($('msg').textContent = tr('El codi té 5 lletres: és a la pantalla gran')); if (!nom) return void ($('msg').textContent = tr('Posa un nom'));
  jo.nom = nom; mem.set('festa', jo); document.activeElement?.blur(); $('msg').textContent = tr('Buscant la pantalla...'); entra(codi); desvetlla();
});
function entra(codi) {
  canal?.tanca(); fil?.tanca(); sala = null; vist = performance.now();
  canal = new Canal(codi, rep, (ok) => { if (ok) hola(); });
  fil = new Directe((m) => canal.envia({ ...m, de: id }), rep);
}
const hola = () => canal?.envia({ t: 'hola', de: id, nom: jo.nom, moto: jo.moto, casc: jo.casc, jaqueta: jo.jaqueta || JAQUETES[0].id, ok: llest });
const mana = (m) => { if (!fil?.diu(m)) canal?.envia({ ...m, de: id }); };

function rep(m) {
  if (m.de || (m.per && m.per !== id)) return; // missatges d'altres mòbils
  if (m.t === 'resposta') return void fil.resposta(m.sdp);
  if (m.t === 'ple') { canal.tanca(); canal = null; $('msg').textContent = tr('La sala és plena: ja sou 4'); return; }
  if (m.t === 'qui') return hola();
  if (m.t === 'vib') { navigator.vibrate?.(m.p); document.body.classList.remove('cop'); void document.body.offsetWidth; document.body.classList.add('cop'); return; }
  if (m.t === 'hud') { pintaHud(m); return; }
  if (m.t === 'tancat') { fil.tanca(); canal.tanca(); canal = null; posa('entra'); $('msg').textContent = tr("S'ha tancat la pantalla gran"); return; }
  if (m.t !== 'sala' || !Array.isArray(m.gent)) return;
  vist = performance.now(); const jug = m.gent.find((g) => g.id === id);
  if (!jug) { if (m.gent.length < 4 || !sala) hola(); return; }
  const primer = !sala; sala = { ...m, n: jug.n };
  if (primer) { if (!jo.jaqueta) { jo.jaqueta = JAQUETES[[0, 6, 5, 7][jug.n]].id; hola(); } fil.obre(); }
  if (m.estat === 'cursa' || m.estat === 'carrega') { llest = false; posa('cursa'); } else posa('sala'); pinta();
}
const ordinal = (n) => tr(['1r', '2n', '3r', '4t'][n - 1]);
function pinta() {
  const c = COLORS[sala.n], amo = sala.amo === id, podi = sala.estat === 'podi'; document.body.style.setProperty('--c', c); document.body.dataset.cmd = jo.cmd;
  const p = podi && sala.fi?.find((g) => g.id === id)?.lloc; $('soc').textContent = (p ? ordinal(p) + ' · ' : '') + jo.nom.toUpperCase(); $('mNom').textContent = jo.nom.toUpperCase();
  for (const d of document.querySelectorAll('.tria[data-k]')) d.querySelector('span').textContent = (LLISTES[d.dataset.k].find((x) => x.id === jo[d.dataset.k]) || LLISTES[d.dataset.k][0]).name;
  $('amo').hidden = !amo; $('amoFase').querySelector('span').textContent = sala.fase + 1 + '. ' + STAGES[sala.fase].name; 
  $('llest').textContent = tr(llest ? 'A PUNT! ESPERANT...' : podi ? 'REVENJA! A PUNT!' : 'A PUNT!'); $('llest').classList.toggle('ok', llest); $('amoSom').hidden = !llest || sala.en !== null || sala.gent.every((g) => g.ok && sala.gent.length > 1); $('amoSom').textContent = tr(sala.gent.length > 1 ? 'NO ESPERIS MÉS (15 s)' : 'COMENÇA SOL');
  const f = sala.gent.filter((g) => !g.ok && g.id !== id).map((g) => g.nom); $('espera').textContent = sala.en ? tr('COMENÇA EN {0}', sala.en) + (llest ? '' : ' · ' + tr('Confirma la moto!')) : !llest ? tr('Tria moto i prem «A PUNT!»') : f.length ? tr('Falta que confirmin: {0}', f.join(', ')) : sala.gent.length < 2 ? tr('Esperant més jugadors') : '';
}
function pintaHud(m) {
  if (m.lloc !== lloc) { lloc = m.lloc; $('mLloc').textContent = ordinal(lloc); }
  $('cT').querySelector('i').style.width = m.boost * 100 + '%'; $('cT').classList.toggle('ple', m.boost >= 0.3 && !m.nitro); $('cT').querySelector('span').textContent = tr(m.nitro ? 'PARAR' : 'TURBO'); $('cW').querySelector('i').style.height = m.alen * 100 + '%';
}
document.querySelectorAll('.tria[data-k]').forEach((d) => d.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => {
  const k = d.dataset.k, l = LLISTES[k], n = l.findIndex((x) => x.id === jo[k]); jo[k] = l[(Math.max(0, n) + (i ? 1 : -1) + l.length) % l.length].id; mem.set('festa', jo); if (k !== 'cmd') llest = false; pinta(); hola();
})));
$('amoFase').querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => { if (sala?.estat === 'podi') canal.envia({ t: 'altra', de: id }); canal.envia({ t: 'fase', d: i ? 1 : -1, de: id }); }));
$('llest').addEventListener('click', () => { llest = !llest; canal.envia({ t: 'llest', v: llest, de: id }); pinta(); desvetlla(); });
$('amoSom').addEventListener('click', () => { canal.envia({ t: 'som', de: id }); desvetlla(); });

// ── BOTONS ───────────────────────────────────────────
// Sempre es llegeixen tots els dits que hi ha a la pantalla: cap botó es pot quedar enganxat
const B = { x: 0, w: false, g: false, f: false, b: 0 }; let n = 0, enviat = 0, turbo = false;
function envia() { n = Math.max(n + 1, Date.now()); enviat = performance.now(); brut = false; mana({ t: 'i', x: B.x, w: B.w, g: B.g, f: B.f, m: jo.cmd === 'palanca', b: B.b, n }); }
let brut = false, orig = 0;
function aplica(on, x = 0) {
  const t = on.has('t'), nou = on.has('w') !== B.w || on.has('g') !== B.g || on.has('f') !== B.f || (t && !turbo); x = Math.abs(x) < 0.07 ? 0 : Math.round(x * 25) / 25;
  if (t && !turbo) B.b++; turbo = t; B.w = on.has('w'); B.g = on.has('g'); B.f = on.has('f'); if (x !== B.x) { B.x = x; brut = true; $('pom').style.setProperty('--x', x); $('bola').style.setProperty('--x', x); }
  for (const e of document.querySelectorAll('.tecla')) e.classList.toggle('on', on.has(e.dataset.b)); if (nou || (brut && !x)) envia(); else regula();
}
// La barra pot canviar a cada instant: s'envia seguit, però sense ofegar el fil (menys sovint si anem per internet)
function regula() { if (brut && performance.now() - enviat > (fil?.obert ? 14 : 70)) envia(); }
setInterval(regula, 15);
const amunt = () => aplica(new Set());
// On poses el dit és el centre, així no cal mirar el mòbil. Si toques prop d'una punta, ja gira cap allà
const zona = () => $(jo.cmd === 'palanca' ? 'palanca' : 'barra');
const abast = () => (jo.cmd === 'palanca' ? $('base').clientWidth * 0.3 : Math.min(95, zona().clientWidth * 0.3));
function agafa(x) { const r = zona().getBoundingClientRect(), c = r.left + r.width / 2, m = jo.cmd === 'palanca' ? $('base').clientWidth * 0.16 : r.width * 0.2; orig = Math.max(c - m, Math.min(c + m, x)); }
function gir(x) { const a = abast(), d = x - orig; if (d > a) orig = x - a; else if (d < -a) orig = x + a; const v = Math.max(-1, Math.min(1, d / a)); return Math.sign(v) * Math.abs(v) ** 1.25; }
let ditX = null, ratoli = null;
function dits(e) {
  if (estat !== 'cursa') return; const on = new Set(); let x = 0, hi = false;
  for (const t of e.touches) {
    const o = t.target.closest?.('.tecla')?.dataset.b; if (!o) continue;
    if (o === 'x') { if (hi) continue; hi = true; if (ditX !== t.identifier) { ditX = t.identifier; agafa(t.clientX); } x = gir(t.clientX); on.add(o); continue; }
    // el polze de la dreta pot anar de gas a fre, turbo o wheelie sense aixecar-se
    const s = document.elementFromPoint(t.clientX, t.clientY)?.closest?.('.tecla')?.dataset.b; on.add(s && s !== 'x' ? s : o);
  }
  if (!hi) ditX = null; aplica(on, x); if (e.cancelable) e.preventDefault();
}
for (const k of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(k, dits, { passive: false, capture: true });
addEventListener('pointerdown', (e) => { const o = e.pointerType !== 'touch' && estat === 'cursa' && e.target.closest?.('.tecla')?.dataset.b; if (o) { if (o === 'x') agafa(e.clientX); ratoli = o; aplica(new Set([o]), o === 'x' ? gir(e.clientX) : 0); } });
addEventListener('pointermove', (e) => { if (ratoli === 'x' && e.pointerType !== 'touch') aplica(new Set(['x']), gir(e.clientX)); });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => { if (e.pointerType !== 'touch') { ratoli = null; if (estat === 'cursa') amunt(); } });
addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('blur', amunt);

let voltes = 0;
setInterval(() => {
  if (!canal) return; const t = performance.now(), dir = !!fil?.obert; $('mFil').className = dir ? 'dir' : ''; $('mFil').textContent = tr(dir ? 'directe' : 'per internet');
  if (estat === 'cursa' && t - enviat > (dir ? 90 : 500)) envia();
  if (++voltes % 30) return; // cada 3 segons
  if (estat !== 'cursa') canal.envia({ t: 'ping', de: id }); if (sala && !dir) fil.obre();
  if (!sala) { hola(); if (t - vist > 9000) $('msg').textContent = tr('No trobo la pantalla. Mira que el codi sigui el mateix.'); } else if (t - vist > 14000) { canal.desperta(); hola(); }
}, 100);

const desvetlla = () => navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', () => { if (document.hidden) amunt(); else { desvetlla(); canal?.desperta(); if (canal?.obert) hola(); if (sala && !fil.obert) fil.obre(); } });
addEventListener('pagehide', () => { if (canal) canal.envia({ t: 'adeu', de: id }); });
if (new URLSearchParams(location.search).has('debug')) window.MANDO = { get fil() { return fil; }, get canal() { return canal; }, get sala() { return sala; }, get estat() { return estat; }, B, aplica };
