// Procedural sound engine (WebAudio): sfx, mob voices, weather, ambient + boss music
let ctx = null, master, musicGain, sfxGain, rainGain, noiseBuf;
const vol = { music: 0.4, sfx: 0.7 };
let musicTimer = 0, bossOn = false, bossTimer = 0, rainSrc = null;

function init() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = vol.music * 0.5; musicGain.connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = vol.sfx; sfxGain.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    rainGain = ctx.createGain(); rainGain.gain.value = 0; rainGain.connect(sfxGain);
  } catch { ctx = null; }
  return ctx;
}

function tone(o) {
  if (!init()) return; if (ctx.state === 'suspended') ctx.resume();
  const t = ctx.currentTime + (o.delay || 0), g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol ?? 0.3), t + (o.attack ?? 0.01));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  let node;
  if (o.noise) {
    node = ctx.createBufferSource(); node.buffer = noiseBuf; node.loop = true;
    const f = ctx.createBiquadFilter(); f.type = o.ft || 'lowpass'; f.frequency.value = o.f0 || 800;
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    node.connect(f); f.connect(g);
  } else {
    node = ctx.createOscillator(); node.type = o.type || 'sine'; node.frequency.setValueAtTime(o.f0, t);
    if (o.f1) node.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    if (o.vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = o.vib; lg.gain.value = o.f0 * 0.08;
      l.connect(lg); lg.connect(node.frequency);
      l.start(t); l.stop(t + o.dur + 0.05);
    }
    node.connect(g);
  }
  g.connect(o.music ? musicGain : sfxGain);
  node.start(t); node.stop(t + o.dur + 0.05);
}

const MOB = {
  zombie: { type: 'sawtooth', f0: 110, f1: 70, dur: 0.7, vol: 0.18, vib: 6 },
  skeleton: { noise: 1, ft: 'highpass', f0: 3000, dur: 0.12, vol: 0.2 },
  creeper: { noise: 1, ft: 'bandpass', f0: 3000, f1: 800, dur: 0.9, vol: 0.2 },
  spider: { noise: 1, ft: 'bandpass', f0: 2500, dur: 0.3, vol: 0.2 },
  enderman: { type: 'sawtooth', f0: 300, f1: 900, dur: 0.5, vol: 0.14, vib: 30 },
  cow: { type: 'sawtooth', f0: 130, f1: 90, dur: 0.9, vol: 0.18, vib: 4 },
  pig: { type: 'square', f0: 260, f1: 160, dur: 0.25, vol: 0.14 },
  sheep: { type: 'sawtooth', f0: 350, f1: 300, dur: 0.6, vol: 0.12, vib: 22 },
  chicken: { type: 'square', f0: 900, f1: 700, dur: 0.12, vol: 0.1 },
  villager: { type: 'sine', f0: 200, f1: 260, dur: 0.35, vol: 0.2, vib: 5 },
  wolf: { type: 'sawtooth', f0: 400, f1: 250, dur: 0.4, vol: 0.14 },
  cat: { type: 'sine', f0: 700, f1: 900, dur: 0.4, vol: 0.14, vib: 8 },
  ghast: { type: 'sine', f0: 900, f1: 500, dur: 1.2, vol: 0.2, vib: 8 },
  blaze: { noise: 1, f0: 500, dur: 0.5, vol: 0.2 },
  warden: { type: 'sawtooth', f0: 60, f1: 40, dur: 1.5, vol: 0.3, vib: 3 },
  dragon: { type: 'sawtooth', f0: 90, f1: 40, dur: 1.8, vol: 0.4, vib: 5 },
  wither: { type: 'sawtooth', f0: 70, f1: 150, dur: 1.2, vol: 0.35, vib: 12 },
  slime: { type: 'sine', f0: 200, f1: 100, dur: 0.15, vol: 0.2 },
  phantom: { type: 'sawtooth', f0: 600, f1: 300, dur: 0.8, vol: 0.12, vib: 20 },
  witch: { type: 'sine', f0: 500, f1: 800, dur: 0.6, vol: 0.14, vib: 25 },
  piglin: { type: 'square', f0: 200, f1: 150, dur: 0.3, vol: 0.14 },
  default: { type: 'triangle', f0: 200, f1: 150, dur: 0.3, vol: 0.12 },
};

const NOTES = [0, 2, 4, 7, 9, 12, 14, 16];

export const Sound = {
  init,
  resume() { if (init() && ctx.state === 'suspended') ctx.resume(); },
  setVolumes(m, s) {
    vol.music = m; vol.sfx = s;
    if (ctx) { musicGain.gain.value = m * 0.5; sfxGain.gain.value = s; }
  },
  play(name, v = 1, pitch = 1) {
    const p = pitch;
    switch (name) {
      case 'dig': tone({ noise: 1, f0: 700 * p, f1: 250, dur: 0.12, vol: 0.28 * v }); break;
      case 'place': tone({ noise: 1, f0: 500 * p, f1: 300, dur: 0.1, vol: 0.22 * v }); tone({ type: 'sine', f0: 140 * p, dur: 0.08, vol: 0.2 * v }); break;
      case 'step': tone({ noise: 1, f0: 350 * p, f1: 200, dur: 0.06, vol: 0.1 * v }); break;
      case 'hit': tone({ noise: 1, f0: 1200, f1: 300, dur: 0.1, vol: 0.3 * v }); tone({ type: 'square', f0: 180, f1: 90, dur: 0.1, vol: 0.2 * v }); break;
      case 'hurt': tone({ type: 'sawtooth', f0: 260, f1: 110, dur: 0.25, vol: 0.3 * v }); break;
      case 'click': tone({ type: 'square', f0: 700, f1: 500, dur: 0.05, vol: 0.12 * v }); break;
      case 'pop': tone({ type: 'sine', f0: 500, f1: 900, dur: 0.07, vol: 0.2 * v }); break;
      case 'levelup': [0, 4, 7, 12].forEach((n, i) => tone({ type: 'triangle', f0: 440 * 2 ** (n / 12), dur: 0.25, vol: 0.25 * v, delay: i * 0.08 })); break;
      case 'explode': tone({ noise: 1, f0: 1500, f1: 60, dur: 1.1, vol: 0.7 * v }); tone({ type: 'sine', f0: 80, f1: 30, dur: 0.9, vol: 0.5 * v }); break;
      case 'thunder': tone({ noise: 1, f0: 900, f1: 40, dur: 2.5, vol: 0.8 * v }); break;
      case 'splash': tone({ noise: 1, f0: 1800, f1: 400, dur: 0.3, vol: 0.2 * v }); break;
      case 'eat': for (let i = 0; i < 3; i++) tone({ noise: 1, f0: 900, f1: 400, dur: 0.07, vol: 0.2 * v, delay: i * 0.12 }); break;
      case 'portal': tone({ type: 'sine', f0: 200, f1: 600, dur: 1.5, vol: 0.3 * v, vib: 7 }); break;
      case 'bow': tone({ type: 'triangle', f0: 600, f1: 200, dur: 0.15, vol: 0.2 * v }); break;
      case 'fire': tone({ noise: 1, f0: 800, f1: 200, dur: 0.5, vol: 0.25 * v }); break;
      case 'lava': tone({ noise: 1, f0: 300, dur: 0.2, vol: 0.2 * v }); break;
      default: {
        const m = MOB[name] || MOB.default;
        tone({ ...m, f0: m.f0 * p, vol: m.vol * v });
      }
    }
  },
  rain(level) {
    if (!init()) return;
    if (!rainSrc) {
      rainSrc = ctx.createBufferSource(); rainSrc.buffer = noiseBuf; rainSrc.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800;
      rainSrc.connect(f); f.connect(rainGain); rainSrc.start();
    }
    rainGain.gain.value = level * 0.12 * vol.sfx;
  },
  boss(on) { bossOn = on; },
  tick(dt, ctxInfo = {}) {
    if (!ctx || ctx.state !== 'running') return;
    if (bossOn) {
      bossTimer -= dt;
      if (bossTimer <= 0) {
        bossTimer = 1.2;
        tone({ type: 'sawtooth', f0: 55, f1: 50, dur: 1.0, vol: 0.35, music: true, vib: 2 });
        tone({ type: 'square', f0: 110, f1: 100, dur: 0.15, vol: 0.2, music: true, delay: 0.6 });
        tone({ type: 'sawtooth', f0: 82, dur: 0.4, vol: 0.2, music: true, delay: 0.9 });
      }
      return;
    }
    musicTimer -= dt;
    if (musicTimer <= 0) {
      musicTimer = 45 + Math.random() * 60;
      const root = ctxInfo.dim === 'nether' ? 110 : ctxInfo.dim === 'end' ? 98 : ctxInfo.night ? 130.8 : 196;
      const n = 6 + Math.floor(Math.random() * 6);
      for (let i = 0; i < n; i++) {
        const f = root * 2 ** (NOTES[Math.floor(Math.random() * NOTES.length)] / 12 * (ctxInfo.dim === 'nether' ? 0.5 : 1));
        tone({ type: 'sine', f0: f, dur: 3.5, attack: 0.8, vol: 0.28, music: true, delay: i * 1.6 + Math.random() });
        tone({ type: 'triangle', f0: f / 2, dur: 4, attack: 1, vol: 0.12, music: true, delay: i * 1.6 });
      }
    }
  },
};
