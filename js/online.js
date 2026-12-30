// Rànquing públic: jugador, enviament de partides i consultes
import { tr } from './i18n.js?v=23';
import { ONLINE } from './config.js?v=23';

export const online = !!(ONLINE.url && ONLINE.key);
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
// Nom nou o canvi de nom. En registrar-te, l'última partida anònima passa a ser teva
export async function rename(name) {
  if (me) { me = { ...me, nom: (await rpc('canvia_nom', { p_id: me.id, p_clau: me.clau, p_nom: name })).nom }; set('jugador', me); return null; }
  me = await rpc('registra', { p_nom: name }); set('jugador', me);
  await busy; if (last) queue = [...queue, last];
  return flush();
}
export async function forget() { if (me) await rpc('esborra_jugador', { p_id: me.id, p_clau: me.clau }); me = null; last = null; set('jugador', null); }
// El mateix jugador en un altre lloc: aquí es demana un codi i allà es fa servir. El progrés viatja amb el codi
export const makeCode = async (progres) => (await rpc('crea_codi', { p_id: me.id, p_clau: me.clau, p_progres: progres })).codi;
export async function useCode(codi) {
  await busy;
  const use = () => rpc('usa_codi', { p_codi: codi, p_id: me?.id ?? null, p_clau: me?.clau ?? null });
  const r = await use().catch((e) => { if (e.message !== 'jugador_desconegut' || !me) throw e; me = null; return use(); });
  if (!r) throw new Error('codi_dolent');
  const had = !!me; me = { id: r.id, clau: r.clau, nom: r.nom }; set('jugador', me);
  if (!had && last) queue = [...queue, last];
  flush(); return r.progres;
}
export const ranking = (fase, dies) => rpc('ranking', { p_fase: fase, p_dies: dies, p_id: me?.id ?? null });
// Reptes: la cursa d'un jugador, perquè els altres hi corrin en contra
export const makeDare = async (p) => (await rpc('crea_repte', { p_id: me.id, p_clau: me.clau, p })).codi;
export const openDare = (codi) => rpc('obre_repte', { p_codi: codi, p_id: me?.id ?? null });
export const answerDare = (codi, p) => rpc('respon_repte', { p_id: me.id, p_clau: me.clau, p_codi: codi, p });
export const topDare = (fase) => rpc('repte_primer', { p_fase: fase });
export const why = (e) => tr({ nom_ocupat: 'Aquest nom ja està agafat. Si és teu, toca «Ja tinc nom»', codi_dolent: 'Aquest codi no val o ha caducat', nom_invalid: 'De 3 a 14 lletres o números', massa_peticions: 'Massa gent alhora. Torna-ho a provar', jugador_desconegut: 'Aquest jugador ja no existeix', repte_desconegut: 'Aquest repte ja no existeix' }[e.message] || 'Sense connexió. Torna-ho a provar');
