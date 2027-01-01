// El fil entre el PC de la festa i els mòbils. Es troben per Supabase Realtime (un canal per codi de sala) i,
// si el wifi ho permet, es parlen directament per WebRTC, que és molt més ràpid. Si no, tot continua passant pel canal.
import { ONLINE } from './config.js?v=44';

export const COLORS = ['#ff8a1e', '#3fa9ff', '#5fe06a', '#ff5fb0'];
const LLETRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const codiNou = () => [...crypto.getRandomValues(new Uint32Array(5))].map((n) => LLETRES[n % LLETRES.length]).join('');
export const codiNet = (c) => String(c || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
export const idNou = () => [...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join('');

export class Canal {
  constructor(codi, rep, estat = () => {}) { this.topic = 'realtime:festa-' + codi; this.rep = rep; this.estat = estat; this.ref = 0; this.obert = false; this.obre(); this.cor = setInterval(() => this.cru('phoenix', 'heartbeat', {}), 25000); }
  obre() {
    clearTimeout(this.torna);
    const w = this.ws = new WebSocket(ONLINE.url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + ONLINE.key + '&vsn=1.0.0');
    w.onopen = () => { this.entra = String(++this.ref); w.send(JSON.stringify({ topic: this.topic, event: 'phx_join', ref: this.entra, payload: { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false } } })); };
    w.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.topic !== this.topic) return;
      if (m.event === 'phx_reply' && m.ref === this.entra) { if (m.payload?.status === 'ok') { this.obert = true; this.estat(true); } else w.close(); }
      else if (m.event === 'broadcast' && m.payload?.payload && typeof m.payload.payload === 'object') this.rep(m.payload.payload);
      else if (m.event === 'phx_error' || m.event === 'phx_close') w.close();
    };
    w.onclose = () => { if (w !== this.ws || this.mort) return; if (this.obert) { this.obert = false; } this.estat(false); this.torna = setTimeout(() => this.obre(), 1500); };
  }
  cru(topic, event, payload) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ topic, event, payload, ref: String(++this.ref) })); }
  envia(m) { if (this.obert) this.cru(this.topic, 'broadcast', { type: 'broadcast', event: 'm', payload: m }); }
  desperta() { if (this.ws.readyState > 1) this.obre(); }
  tanca() { this.mort = true; clearInterval(this.cor); clearTimeout(this.torna); this.ws.close(); }
}

const RTC = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] };
// Espera que es trobin els camins possibles, sense passar-se de temps
const camins = (pc) => new Promise((f) => { if (pc.iceGatheringState === 'complete') return f(); const t = setTimeout(f, 1500); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); f(); } }); });
const llegeix = (ch, rep) => { ch.onmessage = (e) => { try { const m = JSON.parse(e.data); if (m && typeof m === 'object') rep(m); } catch { /* missatge trencat */ } }; };

// Al mòbil: obre el fil directe i el torna a fer si es trenca
export class Directe {
  constructor(envia, rep) { this.envia = envia; this.rep = rep; }
  get obert() { return this.ch?.readyState === 'open'; }
  async obre() {
    if (!window.RTCPeerConnection || this.fent) return; this.fent = true; this.tanca();
    try {
      const pc = this.pc = new RTCPeerConnection(RTC), ch = this.ch = pc.createDataChannel('m', { ordered: false, maxRetransmits: 0 });
      llegeix(ch, this.rep); await pc.setLocalDescription(await pc.createOffer()); await camins(pc);
      if (pc === this.pc) this.envia({ t: 'oferta', sdp: pc.localDescription.sdp });
    } catch { /* aquest mòbil no en sap: anirem pel canal */ }
    this.fent = false;
  }
  async resposta(sdp) { try { if (this.pc?.signalingState === 'have-local-offer') await this.pc.setRemoteDescription({ type: 'answer', sdp }); } catch { /* resposta vella */ } }
  diu(m) { if (!this.obert) return false; try { this.ch.send(JSON.stringify(m)); return true; } catch { return false; } }
  tanca() { const pc = this.pc; this.pc = this.ch = null; pc?.close(); }
}
// Al PC: respon a l'oferta d'un mòbil. Torna { pc, diu }
export async function respon(sdp, rep, envia) {
  const pc = new RTCPeerConnection(RTC), fil = { pc, ch: null, diu(m) { if (this.ch?.readyState !== 'open') return false; try { this.ch.send(JSON.stringify(m)); return true; } catch { return false; } } };
  pc.ondatachannel = (e) => { fil.ch = e.channel; llegeix(e.channel, rep); };
  await pc.setRemoteDescription({ type: 'offer', sdp }); await pc.setLocalDescription(await pc.createAnswer()); await camins(pc);
  envia({ t: 'resposta', sdp: pc.localDescription.sdp }); return fil;
}
