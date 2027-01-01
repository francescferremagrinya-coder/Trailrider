// Rànquing públic: jugador, enviament de partides i consultes
import { tr } from './i18n.js?v=43';
import { ONLINE } from './config.js?v=43';

export const online = !!(ONLINE.url && ONLINE.key) && !new URLSearchParams(location.search).has('festa'); // a la festa no es desa res
const get = (k, d) => { try { return JSON.parse(localStorage.getItem('trailrider.' + k)) ?? d; } catch { return d; } };
const set = (k, v) => { try { localStorage.setItem('trailrider.' + k, JSON.stringify(v)); } catch { /* mode privat */ } };

let me = get('jugador', null), last = null, busy = null, queue = get('cua', []);
export const player = () => me;

async function rpc(fn, args) {
  const r = await fetch(ONLINE.url.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: ONLINE.key, 'Content-Type': 'application/json' }, body: JSON.stringify(args), keepalive: true, signal: AbortSignal.timeout?.(12000) });
  const t = await r.text(); let d = null; try { d = t ? JSON.parse(t) : null; } catch { /* resposta que no és JSON */ }
  if (!r.ok) throw Object.assign(new Error(d?.message || 'error'), { status: r.status });
  return d;
}

const uuid = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join(''); };

// Envia les partides pendents en ordre; si no hi ha connexió es queden a la cua. Torna { pos, millor } de l'última
export function flush() {
  if (!online) return Promise.resolve(null);
  return busy ??= (async () => {
    let res = null;
    while (queue.length) {
      const run = queue[0];
      try { res = await rpc('desa_partida', { p_id: me?.id ?? null, p_clau: me?.clau ?? null, p: run }); } catch (e) {
        if (e.message === 'jugador_desconegut') { me = null; set('jugador', null); continue; }
        if (!e.status || e.status >= 500 || e.status === 429 || e.status === 401 || e.status === 404 || e.message === 'massa_peticions') return null;
        res = null; // partida que el servidor no accepta: no la tornem a enviar
      }
      last = run; queue = queue.filter((q) => q !== run); set('cua', queue);
    }
    return res;
  })().finally(() => { busy = null; });
}
export async function send(run) {
  if (!online) return null;
  queue = [...queue, { ref: uuid(), ...run }].slice(-40); set('cua', queue);
  await busy; return flush();
}
// Només el nom: jugador nou o canvi de nom
export async function rename(name) {
  await busy;
  if (me) { try { me = { ...me, nom: (await rpc('canvia_nom', { p_id: me.id, p_clau: me.clau, p_nom: name })).nom }; set('jugador', me); return; } catch (e) { if (e.message !== 'jugador_desconegut') throw e; me = null; } }
  me = await rpc('registra', { p_nom: name }); set('jugador', me);
  if (last) queue = [...queue, last];
  flush();
}
// Progrés desat amb el jugador
export async function loadProg() {
  const id = me.id, r = await rpc('carrega_progres', { p_id: me.id, p_clau: me.clau });
  if (me?.id === id) { me = { ...me, nom: r.nom }; set('jugador', me); }
  return r.progres;
}
export const putProg = (p) => rpc('desa_progres', { p_id: me.id, p_clau: me.clau, p });
export async function forget() { if (me) await rpc('esborra_jugador', { p_id: me.id, p_clau: me.clau }); me = null; last = null; set('jugador', null); }
export const ranking = (fase) => (fase === 'total' ? rpc('campionat', { p_id: me?.id ?? null }) : rpc('ranking_temps', { p_fase: fase, p_dies: null, p_id: me?.id ?? null }));
// Reptes: la cursa d'un jugador, perquè els altres hi corrin en contra
export const makeDare = async (p) => (await rpc('crea_repte', { p_id: me.id, p_clau: me.clau, p })).codi;
// La teva cursa més ràpida d'una fase, amb la moto i la gravació
export const myRun = (fase) => rpc('meva_cursa', { p_id: me.id, p_clau: me.clau, p_fase: fase });
export const openDare = (codi) => rpc('obre_repte', { p_codi: codi, p_id: me?.id ?? null });
export const answerDare = (codi, p) => rpc('respon_repte', { p_id: me.id, p_clau: me.clau, p_codi: codi, p });
// Fantasmes: la millor cursa de cada jugador, gravada
export const saveGhost = (fase, gravacio, jaqueta, pantalo) => rpc('desa_fantasma', { p_id: me.id, p_clau: me.clau, p_fase: fase, p_gravacio: gravacio, p_jaqueta: jaqueta, p_pantalo: pantalo });
export const topGhosts = () => rpc('fantasmes', { p_id: null });
export const openGhost = (partida) => rpc('fantasma', { p_partida: partida });
export const why = (e) => tr({ nom_ocupat: 'Aquest nom ja el té algú. Tria\'n un altre', nom_invalid: 'De 3 a 14 lletres o números', massa_peticions: 'Massa gent alhora. Torna-ho a provar', jugador_desconegut: 'Aquest jugador ja no existeix', repte_desconegut: 'Aquest repte ja no existeix' }[e.message] || 'Sense connexió. Torna-ho a provar');
