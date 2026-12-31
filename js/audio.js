const bgm = document.getElementById('bgm');
bgm.volume = 0.55;

let ctx = null, engine = null, noiseBuf = null, muted = false, motor = true, playing = false, bikeTone = 1;

function init() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  const out = ctx.createGain(), lp = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator(), bg = ctx.createGain();
  out.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 500; a.type = 'sawtooth'; b.type = 'square'; bg.gain.value = 0.5;
  a.connect(lp); b.connect(bg).connect(lp); lp.connect(out).connect(ctx.destination);
  a.start(); b.start();
  const skid = ctx.createGain(), bp = ctx.createBiquadFilter(), src = ctx.createBufferSource();
  skid.gain.value = 0; bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.4; src.buffer = noiseBuf; src.loop = true;
  src.connect(bp).connect(skid).connect(ctx.destination); src.start();
  engine = { out, lp, a, b, skid, bp };
}

function tone(freq, to, dur, type = 'square', vol = 0.12, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
function burst(dur, freq, vol) {
  if (!ctx || muted) return;
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(90, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(ctx.destination); s.start(t); s.stop(t + dur);
}

export const sfx = {
  tick: () => tone(440, 440, 0.12), go: () => tone(880, 880, 0.35),
  dodge: (n) => tone(500 + Math.min(n, 12) * 60, 900 + Math.min(n, 12) * 60, 0.1, 'square', 0.06),
  heal: () => { tone(523, 523, 0.1); tone(659, 659, 0.1, 'square', 0.12, 0.09); tone(784, 784, 0.2, 'square', 0.12, 0.18); },
  nitro: () => { tone(200, 1400, 0.6, 'sawtooth', 0.12); burst(0.9, 3000, 0.25); },
  jump: () => tone(240, 720, 0.28, 'square', 0.1), land: () => burst(0.18, 500, 0.4),
  hit: () => { burst(0.3, 1600, 0.45); tone(180, 60, 0.25, 'square', 0.14); },
  mult: (n) => { const f = 392 * 1.122 ** n; tone(f, f, 0.08, 'square', 0.09); tone(f * 1.5, f * 1.5, 0.16, 'square', 0.09, 0.07); },
  full: () => { tone(660, 660, 0.09, 'square', 0.09); tone(990, 990, 0.2, 'square', 0.09, 0.1); }, lose: () => tone(330, 110, 0.35, 'square', 0.09),
  siren: (up, v) => tone(up ? 720 : 540, up ? 760 : 520, 0.4, 'triangle', 0.03 + v * 0.1),
  splash: () => { burst(0.9, 2600, 0.55); burst(0.5, 700, 0.4); }, shot: () => { burst(0.35, 3200, 0.7); burst(0.9, 420, 0.5); }, neigh: () => { tone(900, 620, 0.5, 'sawtooth', 0.07); tone(1100, 480, 0.7, 'square', 0.04, 0.12); },
  whistle: () => { for (const d of [0, 0.75]) { tone(740, 720, 0.6, 'square', 0.07, d); tone(932, 905, 0.6, 'square', 0.06, d); } }, chug: (v) => burst(0.13, 1500, v),
  kick: (v, n) => { tone(150, 42, 0.22, 'sine', 0.5 * v); if (n % 2) burst(0.05, 7000, 0.14 * v); if (n % 4 < 3) tone([110, 110, 131, 98][(n >> 2) % 4], 108, 0.12, 'sawtooth', 0.09 * v, 0.23); },
  cut: () => tone(700, 180, 0.22, 'triangle', 0.12),
  brush: () => burst(0.14, 2200, 0.16),
  crash: () => { burst(1.1, 2600, 0.7); tone(240, 30, 0.9, 'sawtooth', 0.2); },
  moo: () => { tone(170, 105, 0.9, 'sawtooth', 0.12, 0.25); }, horn: () => { tone(415, 410, 0.5, 'square', 0.07); tone(520, 515, 0.5, 'square', 0.07); }, bell: () => { tone(1900, 1850, 0.25, 'sine', 0.14); tone(1900, 1850, 0.3, 'sine', 0.14, 0.14); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, 0.22, 'square', 0.12, i * 0.14)),
};

// La música només sona mentre es juga: en sortir al menú, morir o guanyar, s'atura i torna al principi
export const audio = {
  unlock: init,
  start() { playing = true; bgm.currentTime = 0; if (!muted) bgm.play().catch(() => {}); },
  stop() { playing = false; bgm.pause(); bgm.currentTime = 0; this.engine(0, 0, false); },
  pause() { bgm.pause(); this.engine(0, 0, false); },
  resume() { if (playing && !muted) bgm.play().catch(() => {}); if (ctx?.state === 'suspended') ctx.resume(); },
  setMuted(m) { muted = m; if (m) { bgm.pause(); this.engine(0, 0, false); } },
  get playing() { return playing; },
  setMotor(on) { motor = on; if (!on) this.engine(0, 0, false); },
  skid(amount, road) {
    if (!engine) return;
    engine.bp.frequency.setTargetAtTime(road ? 1500 : 700, ctx.currentTime, 0.05);
    engine.skid.gain.setTargetAtTime(muted ? 0 : amount * 0.4, ctx.currentTime, 0.05);
  },
  setTone(k) { bikeTone = k; },
  engine(speed, load, on = true) {
    if (!engine) return;
    if (!on) this.skid(0);
    const t = ctx.currentTime, gears = [0, 9, 17, 26, 36, 48, 200];
    let g = 0; while (speed > gears[g + 1]) g++;
    const rpm = 0.35 + 0.65 * (speed - gears[g]) / (Math.min(gears[g + 1], 74) - gears[g]), f = (48 + rpm * 78 + load * 26) * bikeTone;
    engine.a.frequency.setTargetAtTime(f, t, 0.05); engine.b.frequency.setTargetAtTime(f / 2, t, 0.05);
    engine.lp.frequency.setTargetAtTime(280 + rpm * 700 + load * 900, t, 0.06);
    engine.out.gain.setTargetAtTime(on && motor && !muted ? 0.045 + load * 0.03 : 0, t, on ? 0.08 : 0.03);
  },
};
