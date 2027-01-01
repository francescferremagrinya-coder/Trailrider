import { LOCALE, tr, trList } from './i18n.js?v=41';

// Fases de la carrera, de menys a més difícils. Les pistes s'inspiren en llocs reals; el traçat no és el real.
// La velocitat és la mateixa a totes; la dificultat puja amb les corbes, els obstacles i l'ajuda al manillar.
// speed: només si la fase en vol una de pròpia (el Pic Negre és més lent perquè és més tècnic)
// hard: proporció de corbes fortes · R: radi de les fortes (m) · swing: amplitud · ease: ajuda en deixar anar el manillar
// gap: metres entre obstacles · deadly: proporció de mortals · pair: probabilitat que surtin en parella
// goals: les estrelles 2 i 3 (la primera és arribar) · need: estrelles per obrir la fase
export const SPEED = 46; // m/s, uns 166 km/h
export const STAGES = [
  { id: 'pla', name: 'El Pla', sub: 'Aprèn a pilotar', theme: 'camp', finish: 'pla', dest: 'EL PLA DE SANTA MARIA', length: 2000, seed: 4711, hard: 0, R: 80, swing: 0.45, ease: 1, gap: 95, deadly: 0, pair: 0, tutorial: true,
    intro: 'Terra plana i vinyes. Agafa-li el truc.', goals: [['jumps', 1], ['lost', 0]] },
  { id: 'montblanc', name: 'Camí de Montblanc', sub: 'Camí de terra', theme: 'camp', finish: 'montblanc', dest: 'VILA DE MONTBLANC', length: 2300, seed: 987654321, hard: 0.25, R: 70, swing: 0.6, ease: 0.85, gap: 90, deadly: 0.05, pair: 0.2,
    intro: 'Vaques al mig i corbes que ja demanen girar.', goals: [['drift', 150], ['score', 5000]] },
  { id: 'poboleda', name: 'Priorat', sub: "La Venta d'en Pubill > Poboleda", theme: 'priorat', finish: 'poboleda', dest: 'POBOLEDA', length: 2500, seed: 702, hard: 0.45, R: 60, swing: 0.85, ease: 0.65, gap: 80, deadly: 0.08, pair: 0.4,
    intro: 'Llicorella, vinyes i revolts sense parar.', goals: [['mult', 6], ['drift', 250]] },
  { id: 'escaladei', name: 'Crono Scala Dei', sub: 'Poboleda > Scala Dei', theme: 'priorat', finish: 'cartoixa', dest: 'SCALA DEI', length: 2600, seed: 1194, hard: 0.55, R: 55, swing: 0.95, ease: 0.55, gap: 100, deadly: 0.07, pair: 0.4, mode: 'crono', limit: 27, bonus: 16,
    intro: 'Contra rellotge: passa els controls abans que s\'acabi el temps.', goals: [['time', 57], ['time', 54]] },
  { id: 'montgarri', name: 'Montgarri', sub: "Alòs d'Isil > Montgarri", theme: 'bosc', finish: 'montgarri', dest: 'MONTGARRI', length: 2700, seed: 1645, hard: 0.6, R: 50, swing: 0.9, ease: 0.45, gap: 68, deadly: 0.12, pair: 0.6, need: 5,
    intro: 'Pista de bosc vora la Noguera Pallaresa. Boira, roques i bestiar.', goals: [['jumps', 4], ['lost', 1]] },
  // straights: rectes obligades · plans: terreny pla · rampes: [on, posició, mena] · carpes: tendes que es travessen · tren, cros i fest: on són
  { id: 'monegros', name: 'Monegros', sub: 'Desert, tren i festival', theme: 'monegros', finish: 'monegros', dest: 'TOZAL DE LA COBETA', length: 3100, seed: 5022, hard: 0.55, R: 55, swing: 0.95, ease: 0.45, gap: 66, deadly: 0.08, pair: 0.6, need: 6, extra: true, pay: 0.8,
    straights: [[740, 1290], [1380, 1720], [2080, 2480]], plans: [[740, 1290], [1420, 1700], [2090, 2470]], cros: [770, 1270], tren: 1580, fest: [2110, 2450], carpes: [[2212, 2272], [2345, 2405]],
    rampes: [[800, 0], [890, 0, 'dubbies'], [945, -1.6], [1035, 0, 'dubbies'], [1085, 1.6], [1190, 0], [1560, 0, 'rampaG'], [2132, 0, 'salt'], [2300, 0]],
    intro: 'Desert, rampes i un tren que no frena. Pel mig, el festival!', goals: [['jumps', 8], ['time', 70]] },
  { id: 'bonaigua', name: 'Port de la Bonaigua', sub: 'Port de muntanya', theme: 'port', finish: 'bonaigua', dest: 'PORT DE LA BONAIGUA', length: 2800, seed: 20720815, hard: 0.65, R: 46, swing: 1, ease: 0.35, gap: 62, deadly: 0.15, pair: 0.8, need: 7,
    intro: 'Cotxes de cara i el barranc a la dreta.', goals: [['close', 3], ['score', 14000]] },
  // extra: no cal acabar-la per obrir la següent. zones: el terreny canvia pel camí (els talls van de 60 en 60 m)
  { id: 'bruc', name: 'Coll del Bruc', sub: 'Asfalt > pista > senderó', theme: 'bruc', finish: 'bruc', dest: 'COLL DEL BRUC', length: 3000, seed: 1808, hard: 0.65, R: 46, swing: 1, ease: 0.35, gap: 62, deadly: 0.12, pair: 0.6, need: 8, extra: true,
    zones: [{ to: 1260, kind: 'asfalt', set: ['cotxe', 'water', 'bado', 'ciclista'] }, { to: 2280, kind: 'pista', R: 50, set: ['cotxe', 'cabirol', 'bump', 'roc'] }, { to: 1e9, kind: 'sendero', R: 38, swing: 1.05, speed: 36, set: ['senglar', 'water', 'bump', 'roc'] }],
    intro: 'Port de muntanya, pista i senderó, amb Montserrat al davant.', goals: [['drift', 300], ['lost', 2]] },
  // El traçat i el relleu són els de la N-240 de veritat (lilla.js). cps: on són els controls
  { id: 'lilla', name: 'Crono Coll de Lilla', sub: 'Masmolets > Lilla · N-240', theme: 'lilla', finish: 'lilla', dest: 'LILLA', length: 6300, real: true, seed: 581, hard: 1, R: 35, swing: 1, ease: 0.45, gap: 125, deadly: 0.2, pair: 0, need: 8, extra: true, speed: 56, mode: 'crono', pay: 0.4, limit: 44, bonus: [37, 39], cps: [0.31, 0.6175], cpNames: ['CONTROL', 'COLL DE LILLA · 581 m'],
    intro: 'La N-240 de veritat, revolt a revolt. A fons!', goals: [['time', 115], ['time', 100]] },
  // Antiga via de tren. wide: mitja amplada del camí · ponts: [inici, final, mena] · tunnels: [inici, final] · estacions: [on, nom] · vagons: [on, posició]
  { id: 'viaverda', name: 'Via Verda dels Ports', sub: 'Horta de Sant Joan > Xerta', theme: 'viaverda', finish: 'xerta', dest: 'XERTA', length: 3120, seed: 1941, hard: 0.35, R: 74, swing: 0.8, ease: 0.4, gap: 46, deadly: 0.16, pair: 0, need: 8, extra: true, speed: 41, pay: 0.8, wide: 2.9,
    straights: [[530, 690], [1200, 1370], [2020, 2190]], ponts: [[560, 660, 'pedra'], [1230, 1340, 'ferro'], [2050, 2170, 'pedra']],
    tunnels: [[330, 410], [800, 960], [1480, 1540], [1580, 1650], [1690, 1810], [2350, 2590], [2680, 2730]],
    estacions: [[62, 'HORTA DE SANT JOAN'], [1100, 'PRAT DE COMTE'], [1935, 'BENIFALLET']], vagons: [[885, -1.2], [1435, 1.2], [1750, 1.1], [2260, -1.1], [2470, 1.2]], santuari: 1385,
    intro: 'Una via de tren abandonada: túnels, ponts i poc lloc per passar.', goals: [['lost', 1], ['time', 75]] },
  // La pista sencera de veritat, a escala (llessui.js). els revolts, més oberts que els reals
  { id: 'llessui', name: 'Llessui', sub: 'Llessui > Pas de la Mainera', theme: 'llessui', finish: 'mainera', dest: 'PAS DE LA MAINERA', length: 3446, real: true, seed: 1987, hard: 1, R: 42, swing: 1, ease: 0.3, gap: 84, deadly: 0.1, pair: 0.4, need: 9, extra: true, speed: 37, pay: 0.7,
    // files de telecadires [on, centre del pas], la cadira que es balanceja i els tolls [on, posició]
    rows: [[1000, 0.7], [1795, 0], [2480, -0.7]], swings: [1300], pools: [[2562, 1.5], [2700, -1.4], [2838, 1.1]],
    intro: 'Paret a una banda i timba a l\'altra. No miris avall!', goals: [['lost', 2], ['time', 100]] },
  { id: 'tor', name: 'Contrabandistes', sub: 'Port de Cabús > Tor', theme: 'nit', finish: 'tor', dest: 'TOR', length: 2900, seed: 2302, hard: 0.75, R: 42, swing: 1.05, ease: 0.25, gap: 57, deadly: 0.15, pair: 0.9, need: 10, mode: 'fuga', fords: [0.3, 0.68], guards: [[0.2, -1], [0.5, 1], [0.84, -1]],
    intro: 'De nit, carregat de fardells i amb la patrulla al darrere. No afluixis.', goals: [['bales', 8], ['lost', 1]] },
  { id: 'picnegre', name: 'Pic Negre', sub: 'Andorra · només per a valents', theme: 'pic', finish: 'pic', dest: 'PIC NEGRE', length: 2500, seed: 26420, hard: 0.95, R: 26, swing: 1.2, ease: 0.15, gap: 44, deadly: 0.16, pair: 0.7, speed: 38, need: 14,
    intro: 'Pujada dura, revolts tancats i sense barrera. A dalt t\'espera la furgoneta.', goals: [['mult', 10], ['lost', 2]] },
];
export const goalText = ([k, n]) => ({
  jumps: () => (n === 1 ? tr('Fes un salt') : tr('Fes {0} salts', n)), lost: () => (n ? tr(n === 1 ? 'Perd com a molt {0} vida' : 'Perd com a molt {0} vides', n) : tr('No perdis cap vida')),
  drift: () => tr('Derrapa {0} m', n), score: () => tr('Guanya {0} monedes', n.toLocaleString(LOCALE)), mult: () => tr('Arriba a x{0}', n), time: () => tr('Baixa de {0} s', n),
  close: () => tr('Esquiva {0} cops pels pèls', n), bales: () => tr('Recull {0} fardells', n),
}[k]());

// cv i kg reals (aproximats). vel: velocitat punta · acc: acceleració en m/s² · gir: agilitat · turbo: empenta i com s'omple · so: to del motor · cami: com rendeix sobre terra
export const MOTOS = [
  { id: 'tenere', name: 'Ténéré 660 del 2009', info: 'Poca potència, molta agilitat', cost: 0, cv: 48, kg: 206, vel: 1, acc: 12, gir: 1.14, turbo: 1, vides: 7, so: 0.9, paint: {} },
  { id: 'dr', name: 'Suzuki DR 650 RSE', info: 'Del 1994. Gairebé una Ténéré, i barata', cost: 4000, cv: 46, kg: 185, vel: 0.97, acc: 11, gir: 1.08, turbo: 0.95, vides: 6, so: 0.86, paint: { white: 0x1c32a8, frame: 0x17181a, greyHi: 0xaeb3b7, grey: 0x2a2d31 }, kit: 'dr' },
  { id: 'cf', name: 'CFMOTO 450MT', info: 'Del 2026. Lleugera i juganera', cost: 6000, cv: 42, kg: 187, vel: 0.96, acc: 11, gir: 1.18, turbo: 0.95, vides: 7, so: 1.12, paint: { white: 0x2f86c4, red: 0xe8eef2, frame: 0x17181a, greyHi: 0x9aa0a5, grey: 0xe8ebed }, kit: 'cf' },
  { id: 'intruder', name: 'Suzuki Intruder', info: 'Per carretera va fent. Pel camí, pateix', cost: 9000, cv: 60, kg: 225, vel: 0.94, acc: 10, gir: 0.78, turbo: 0.95, vides: 8, so: 0.62, cami: 0.8, paint: { white: 0x6e1420, frame: 0x141416 }, kit: 'custom' },
  { id: 'expe', name: 'Ténéré Adventure', info: 'Amb maletes i més vides', cost: 12000, cv: 48, kg: 240, vel: 0.96, acc: 10.5, gir: 1, turbo: 1, vides: 9, so: 0.9, paint: { white: 0xc9b083, red: 0x7a3a1c }, kit: 'maletes' },
  { id: 'tuareg', name: 'Aprilia Tuareg 660', info: 'Més potent que la Ténéré i encara àgil', cost: 25000, cv: 80, kg: 204, vel: 1.08, acc: 16.5, gir: 1.06, turbo: 1.13, vides: 7, so: 1.05, paint: { white: 0xc8141c, red: 0xc8141c, frame: 0x17181a, greyHi: 0x8c9094, grey: 0x1c1d20 }, kit: 'tuareg' },
  { id: 'africa', name: 'Africa Twin 1100', info: 'Del 2025. Molt potent, una mica pesada', cost: 45000, cv: 102, kg: 231, vel: 1.15, acc: 20.5, gir: 0.97, turbo: 1.26, vides: 7, so: 0.95, paint: { white: 0x868c92, red: 0xd01c22, frame: 0x17181a, greyHi: 0xa4a8ac, grey: 0x24262a }, kit: 'africa' },
  { id: 'ktm', name: 'KTM 1290 Adventure R', info: 'Una bèstia: corre molt i costa de girar', cost: 50000, cv: 160, kg: 245, vel: 1.22, acc: 25, gir: 0.88, turbo: 1.4, vides: 7, so: 1.08, paint: { white: 0x17409a, red: 0xff6a10, frame: 0x1a1b1e, greyHi: 0x2c2f34, grey: 0x24272c }, kit: 'ktm' },
];
export const CASCS = [
  { id: 'teu', name: 'Casc Trailrider', info: 'Negre, vermell i taronja. El de la casa', cost: 0, look: {} },
  { id: 'classic', name: 'Casc clàssic', info: 'Blanc amb franja taronja', cost: 4000, look: { base: 0xeeeeec, a: 0xd62d21, b: 0xf07a28, strap: 0x3a3a3c } },
  { id: 'senyera', name: 'Casc senyera', info: 'Quatre barres', cost: 8000, look: { base: 0xf6c61c, a: 0xd01818, b: 0xd01818, bars: true, lens: [0x3a4a68, 0x24304a] } },
  { id: 'glacera', name: 'Casc glacera', info: 'Blanc i blau de port', cost: 14000, look: { base: 0xe8f0f6, a: 0x1f62c0, b: 0x58b4ec, lens: [0x7fd0ff, 0x3a8ad8] } },
  { id: 'llicorella', name: 'Casc llicorella', info: 'Pissarra i vi negre', cost: 22000, look: { base: 0x35323c, a: 0x7a1c40, b: 0xb03a5c, lens: [0xd8a0ff, 0x9a58d0] } },
  { id: 'or', name: "Casc d'or", info: 'Per a qui ho ha guanyat tot', cost: 80000, look: { base: 0xd8a21e, a: 0xfff0b0, b: 0x8a5c08, lens: [0x2a2a30, 0x141418] } },
];
export const JAQUETES = [
  { id: 'teva', name: 'Jaqueta Trailrider', info: 'Vermella. La de la casa', cost: 0, look: {} },
  { id: 'negra', name: 'Jaqueta negra', info: 'Discreta, per anar per feina', cost: 3000, look: { c: [0x1f2023, 0x2e3034, 0x17181a, 0x101113, 0x4a4d52] } },
  { id: 'texana', name: 'Texana', info: 'De tota la vida', cost: 6000, look: { c: [0x3d6696, 0x5580b0, 0x2f517a, 0x243f60, 0xd8a860] } },
  { id: 'quadres', name: 'Camisa de quadres', info: 'De llenyataire', cost: 10000, look: { c: [0x9c1c1c, 0xc02828, 0x161616, 0x161616, 0xd63030], pat: 'quadres' } },
  { id: 'cuir', name: 'Cuir amb serrells', info: 'Queda de luxe amb la Intruder', cost: 15000, look: { c: [0x6b3f22, 0x855232, 0x523018, 0x3c2210, 0xc48e54], pat: 'serrells' } },
  { id: 'reflectant', name: 'Reflectant', info: 'Que et vegin des d\'Andorra', cost: 20000, look: { c: [0xc8e020, 0xdcf040, 0x2a2d30, 0x1c1e20, 0xe4e8ea], pat: 'reflectant' } },
  { id: 'cross', name: 'Samarreta de cros', info: 'Blava, blanca i taronja', cost: 26000, look: { c: [0xf2f4f5, 0xff7a18, 0x16428c, 0x16428c, 0x1f5cc0], pat: 'cross' } },
  { id: 'senyera', name: 'Jaqueta senyera', info: 'Quatre barres', cost: 35000, look: { c: [0xf6c61c, 0xf6c61c, 0xd01818, 0x8a1010, 0xd01818], pat: 'barres' } },
  { id: 'esmoquing', name: 'Esmòquing', info: 'Per arribar mudat a dalt del port', cost: 60000, look: { c: [0x16171a, 0xf4f4f2, 0x101113, 0x101113, 0xb01020], pat: 'etiqueta' } },
];
export const PANTALONS = [
  { id: 'teus', name: 'Pantalons Trailrider', info: 'Negres. Els de la casa', cost: 0, look: {} },
  { id: 'texans', name: 'Texans', info: 'Els de cada dia', cost: 3000, look: { c: [0x34568a, 0x4a6ea2, 0x27426c] } },
  { id: 'cordura', name: 'Cordura grisa', info: 'Amb genolleres negres', cost: 6000, look: { c: [0x7d8287, 0x92979c, 0x666b70], pat: 'genolls' } },
  { id: 'pijama', name: 'Pijama de quadres', info: 'Has sortit de casa amb presses', cost: 9000, look: { c: [0x6f9fd0, 0xeef2f6, 0x2f5f98], pat: 'quadres' } },
  { id: 'camuflatge', name: 'Camuflatge', info: 'Per passar a Tor sense que et vegin', cost: 13000, look: { c: [0x56613a, 0x8a8458, 0x2e3322] } },
  { id: 'xaps', name: 'Xaps de cuir', info: 'Sobre texans, molt de custom', cost: 18000, look: { c: [0x5c361c, 0xb8844c, 0x48290f], pat: 'xaps' } },
  { id: 'cros', name: 'Pantalons de cros', info: 'Blaus, blancs i taronja', cost: 24000, look: { c: [0x1f5cc0, 0xf2f4f5, 0xff7a18], pat: 'cross' } },
  { id: 'or', name: "Pantalons d'or", info: 'Perquè pots', cost: 50000, look: { c: [0xd8a21e, 0xf4cc50, 0xa87810] } },
];

trList(STAGES, MOTOS, CASCS, JAQUETES, PANTALONS);
