// Fases de la carrera, de menys a més difícils. Les pistes s'inspiren en llocs reals; el traçat no és el real.
// speed: velocitat base (m/s) a l'inici i al final · hard: proporció de corbes fortes · R: radi de les fortes (m)
// goals: les estrelles 2 i 3 (la primera és arribar) · need: estrelles per obrir la fase
export const STAGES = [
  { id: 'pla', name: 'El Pla', sub: 'Aprèn a pilotar', theme: 'camp', finish: 'pla', dest: 'EL PLA DE SANTA MARIA', length: 1500, seed: 4711, speed: [24, 33], hard: 0, R: 80, swing: 0.45, ease: 1, gap: 95, deadly: 0, tutorial: true,
    intro: 'Terra plana i vinyes. Agafa-li el truc.', goals: [['jumps', 1], ['lost', 0]] },
  { id: 'montblanc', name: 'Camí de Montblanc', sub: 'Camí de terra', theme: 'camp', finish: 'montblanc', dest: 'VILA DE MONTBLANC', length: 2300, seed: 987654321, speed: [33, 44], hard: 0.35, R: 68, swing: 0.62, ease: 0.8, gap: 80, deadly: 0.1,
    intro: 'Vaques al mig i corbes que ja demanen girar.', goals: [['drift', 150], ['score', 5000]] },
  { id: 'poboleda', name: 'Priorat', sub: "La Venta d'en Pubill > Poboleda", theme: 'priorat', finish: 'poboleda', dest: 'POBOLEDA', length: 2600, seed: 702, speed: [37, 48], hard: 0.6, R: 58, swing: 0.95, ease: 0.6, gap: 76, deadly: 0.1,
    intro: 'Llicorella, vinyes i revolts sense parar.', goals: [['mult', 6], ['drift', 500]] },
  { id: 'escaladei', name: 'Crono Scala Dei', sub: 'Poboleda > Scala Dei', theme: 'priorat', finish: 'cartoixa', dest: 'SCALA DEI', length: 2800, seed: 1194, speed: [42, 52], hard: 0.6, R: 58, swing: 1, ease: 0.5, gap: 120, deadly: 0.06, mode: 'crono', limit: 30, bonus: 17,
    intro: 'Contra rellotge: passa els controls abans que s\'acabi el temps.', goals: [['time', 58], ['time', 55]] },
  { id: 'montgarri', name: 'Montgarri', sub: "Alòs d'Isil > Montgarri", theme: 'bosc', finish: 'montgarri', dest: 'MONTGARRI', length: 3000, seed: 1645, speed: [40, 52], hard: 0.5, R: 60, swing: 0.8, ease: 0.45, gap: 66, deadly: 0.12, need: 5,
    intro: 'Pista de bosc vora la Noguera Pallaresa. Boira, roques i bestiar.', goals: [['jumps', 5], ['lost', 1]] },
  { id: 'bonaigua', name: 'Port de la Bonaigua', sub: 'Port de muntanya', theme: 'port', finish: 'bonaigua', dest: 'PORT DE LA BONAIGUA', length: 3200, seed: 20720815, speed: [44, 56], hard: 0.5, R: 62, swing: 0.95, ease: 0.35, gap: 68, deadly: 0.14, need: 7,
    intro: 'Cotxes de cara i el barranc a la dreta.', goals: [['close', 5], ['score', 14000]] },
  { id: 'tor', name: 'Contrabandistes', sub: 'Port de Cabús > Tor', theme: 'nit', finish: 'tor', dest: 'TOR', length: 3300, seed: 2302, speed: [43, 56], hard: 0.6, R: 56, swing: 1, ease: 0.3, gap: 66, deadly: 0.1, need: 10, mode: 'fuga',
    intro: 'De nit, carregat de fardells i amb la patrulla al darrere. No afluixis.', goals: [['bales', 8], ['lost', 1]] },
  { id: 'picnegre', name: 'Pic Negre', sub: 'Andorra · només per a valents', theme: 'pic', finish: 'pic', dest: 'PIC NEGRE', length: 3600, seed: 26420, speed: [44, 59], hard: 0.8, R: 48, swing: 1.05, ease: 0.2, gap: 58, deadly: 0.14, need: 14,
    intro: 'Sense barrera, sense arbres i sense perdó. Fins al cim.', goals: [['mult', 10], ['lost', 2]] },
];
export const goalText = ([k, n]) => ({
  jumps: n === 1 ? 'Fes un salt' : `Fes ${n} salts`, lost: n ? `Perd com a molt ${n} ${n === 1 ? 'vida' : 'vides'}` : 'No perdis cap vida',
  drift: `Derrapa ${n} m`, score: `Passa de ${n.toLocaleString('ca')} punts`, mult: `Arriba a x${n}`, time: `Baixa de ${n} s`,
  close: `Esquiva ${n} cops pels pèls`, bales: `Recull ${n} fardells`,
}[k]);

export const MOTOS = [
  { id: 'tenere', name: 'Ténéré 660 del 2009', info: 'La de tota la vida', cost: 0, vel: 1, gir: 1, turbo: 1, vides: 7, paint: {} },
  { id: 'rally', name: 'Ténéré Rally', info: 'Blava, com les del desert', cost: 15000, vel: 1.05, gir: 1, turbo: 1.05, vides: 7, paint: { white: 0x1d4fae, red: 0xf6c21c, grey: 0x16386f } },
  { id: 'expe', name: 'Ténéré Expedició', info: 'Maletes i més vides', cost: 35000, vel: 0.98, gir: 0.96, turbo: 1, vides: 9, paint: { white: 0xc9b083, red: 0x7a3a1c }, kit: 'maletes' },
  { id: 'enduro', name: 'Enduro 450', info: 'Lleugera i nerviosa', cost: 60000, vel: 1, gir: 1.18, turbo: 1.2, vides: 6, paint: { white: 0xf2f4f4, red: 0xf26a12, grey: 0xf26a12 }, kit: 'enduro' },
  { id: 'contra', name: 'La Contrabandista', info: 'Negra nit. Cal acabar la fase de Tor', cost: 90000, after: 'tor', vel: 1.08, gir: 1.06, turbo: 1.25, vides: 7, paint: { white: 0x202226, red: 0xc79a3a, grey: 0x131416 }, kit: 'fardells' },
];
export const CASCS = [
  { id: 'teu', name: 'El teu casc', info: 'Negre, vermell i taronja', cost: 0, look: {} },
  { id: 'classic', name: 'Casc clàssic', info: 'Blanc amb franja taronja', cost: 4000, look: { base: 0xeeeeec, a: 0xd62d21, b: 0xf07a28, strap: 0x3a3a3c } },
  { id: 'senyera', name: 'Casc senyera', info: 'Quatre barres', cost: 8000, look: { base: 0xf6c61c, a: 0xd01818, b: 0xd01818, bars: true, lens: [0x3a4a68, 0x24304a] } },
  { id: 'glacera', name: 'Casc glacera', info: 'Blanc i blau de port', cost: 14000, look: { base: 0xe8f0f6, a: 0x1f62c0, b: 0x58b4ec, lens: [0x7fd0ff, 0x3a8ad8] } },
  { id: 'llicorella', name: 'Casc llicorella', info: 'Pissarra i vi negre', cost: 22000, look: { base: 0x35323c, a: 0x7a1c40, b: 0xb03a5c, lens: [0xd8a0ff, 0x9a58d0] } },
  { id: 'or', name: "Casc d'or", info: 'Per a qui ho ha guanyat tot', cost: 80000, look: { base: 0xd8a21e, a: 0xfff0b0, b: 0x8a5c08, lens: [0x2a2a30, 0x141418] } },
];
