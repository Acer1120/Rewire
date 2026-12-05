'use strict';

/* ============================================================ sound
   Every sound is built here from oscillators and filtered noise: no files. Silent until the first click or key
   (browsers block audio before that). Options > Sound sets the volume. */
// the audio graph: the context, one bus every sound goes through (its gain is the Sound setting) and a second of noise
const AU = { ctx: null, bus: null, noise: null, vol: -1 };
// starts audio on the first click or key (browsers allow it no sooner), or wakes it if it was suspended
function audioOn() {
  if (AU.ctx) {
    if (AU.ctx.state === 'suspended') AU.ctx.resume();
    return;
  }
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)(),
      comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.003;
    comp.release.value = 0.12;
    comp.connect(ac.destination);
    AU.bus = ac.createGain();
    AU.bus.gain.value = 0;
    AU.bus.connect(comp);
    const len = ac.sampleRate,
      b = ac.createBuffer(1, len, ac.sampleRate),
      d = b.getChannelData(0);
    let q = 7;
    for (let i = 0; i < len; i++) {
      q = (q * 16807) % 2147483647;
      d[i] = q / 1073741823.5 - 1;
    }
    AU.noise = b;
    AU.ctx = ac;
  } catch (e) {
    AU.ctx = null;
  }
}
// once a frame: the bus follows the Sound setting
function auVol() {
  if (!AU.ctx) return;
  const v = opts.sound * 1.5;
  if (Math.abs(v - AU.vol) > 0.001) {
    AU.vol = v;
    AU.bus.gain.setTargetAtTime(v, AU.ctx.currentTime, 0.03);
  }
}
// a tone: pitch glides f0 to f1, sharp attack, exponential tail
function osc(t0, d, o) {
  const ac = AU.ctx,
    os = ac.createOscillator(),
    g = ac.createGain();
  os.type = o.type || 'sine';
  os.frequency.setValueAtTime(o.f0, t0);
  if (o.f1 && o.f1 !== o.f0) os.frequency.exponentialRampToValueAtTime(o.f1, t0 + (o.fd || d));
  const a = o.a || 0.003;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(o.g, t0 + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  if (o.lp) {
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.lp;
    f.Q.value = o.lq || 0.7;
    os.connect(f);
    f.connect(g);
  } else os.connect(g);
  g.connect(AU.bus);
  os.start(t0);
  os.stop(t0 + d + 0.05);
}
// a burst of filtered noise: the filter sweeps f0 to f1
function nz(t0, d, o) {
  const ac = AU.ctx,
    src = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    g = ac.createGain();
  src.buffer = AU.noise;
  src.loop = true;
  f.type = o.type || 'bandpass';
  f.Q.value = o.q || 1;
  f.frequency.setValueAtTime(o.f0, t0);
  if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t0 + d);
  const a = o.a || 0.002;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(o.g, t0 + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  src.connect(f);
  f.connect(g);
  g.connect(AU.bus);
  src.start(t0, Math.random() * 0.8);
  src.stop(t0 + d + 0.05);
}
// every sound effect by name: each is a function of its start time on the audio clock and its options
const SFX = {
  tick: (t, o) => {
    const p = o.p || 1,
      v = o.v || 1;
    nz(t, 0.028, { f0: 3600 * p, q: 6, g: 0.95 * v });
    osc(t, 0.022, { f0: 2300 * p, f1: 1500 * p, g: 0.08 * v });
  },
  ratchet: (t, o) => {
    const p = o.p || 1,
      v = o.v || 1;
    nz(t, 0.018, { f0: 5200 * p, q: 9, g: 0.8 * v });
    nz(t + 0.009, 0.03, { f0: 2100 * p, q: 5, g: 0.32 * v });
  },
  clunk: (t, o) => {
    const p = o.p || 1,
      v = o.v || 1;
    osc(t, 0.24, { f0: 170 * p, f1: 54 * p, fd: 0.12, g: 0.75 * v });
    nz(t, 0.07, { type: 'lowpass', f0: 1600, g: 0.32 * v });
    SFX.tick(t, { p: 0.65 * p, v: 0.8 * v });
  },
  thud: (t, o) => {
    const v = o.v || 1;
    osc(t, 0.3, { f0: 120, f1: 44, fd: 0.16, g: 0.8 * v });
    nz(t, 0.05, { type: 'lowpass', f0: 900, g: 0.22 * v });
  },
  ding: (t, o) => {
    [
      [1318.5, 0],
      [1760, 0.085],
    ].forEach(([f, dt]) => {
      osc(t + dt, 1.5, { f0: f, g: 0.1 });
      osc(t + dt, 0.9, { f0: f * 2.76, g: 0.028 });
      osc(t + dt, 0.5, { f0: f * 5.4, g: 0.012 });
    });
  },
  whoosh: (t, o) => {
    const d = o.d || 0.5,
      up = o.up !== false;
    nz(t, d, { f0: up ? 260 : 2400, f1: up ? 2600 : 240, q: 1.3, g: 0.7 * (o.v || 1), a: d * (o.at || 0.65) });
  },
  bonk: t => {
    osc(t, 0.18, { f0: 330, f1: 120, g: 0.55 });
    osc(t, 0.08, { type: 'square', f0: 900, f1: 500, g: 0.05, lp: 2500 });
    SFX.tick(t, { p: 0.55 });
  },
  boing: (t, o) => {
    const p = o.p || 1,
      v = o.v || 1;
    osc(t, 0.22, { f0: 230 * p, f1: 560 * p, fd: 0.07, g: 0.3 * v, a: 0.004 });
    osc(t, 0.12, { type: 'triangle', f0: 460 * p, f1: 1100 * p, fd: 0.06, g: 0.05 * v });
  },
  pop: (t, o) => {
    const p = o.p || 1,
      v = o.v || 1;
    osc(t, 0.075, { f0: 480 * p, f1: 1150 * p, g: 0.34 * v, a: 0.002 });
  },
  plop: (t, o) => {
    const p = o.p || 1;
    osc(t, 0.14, { f0: 190 * p, f1: 720 * p, fd: 0.05, g: 0.3 });
    nz(t, 0.06, { type: 'lowpass', f0: 1200, g: 0.12 });
  },
  zap: t => {
    osc(t, 0.32, { type: 'sawtooth', f0: 2100, f1: 38, fd: 0.3, g: 0.12, lp: 3200 });
    nz(t, 0.09, { type: 'highpass', f0: 2600, g: 0.22 });
    osc(t, 0.22, { f0: 95, f1: 40, g: 0.4 });
  },
  crtOn: t => {
    osc(t, 0.4, { f0: 46, f1: 130, fd: 0.25, g: 0.32, a: 0.03 });
    nz(t, 0.3, { f0: 6500, f1: 3200, q: 3, g: 0.07, a: 0.02 });
    SFX.tick(t + 0.02, { p: 0.8, v: 0.7 });
  },
  unlock: t => {
    SFX.clunk(t, { p: 1.25 });
    osc(t + 0.07, 0.9, { f0: 880, g: 0.07 });
    osc(t + 0.13, 1.1, { f0: 1318.5, g: 0.055 });
  },
  stretch: (t, o) => {
    const d = o.d || 0.35;
    osc(t, d, { type: 'triangle', f0: 120, f1: 330, g: 0.1, a: d * 0.8 });
    nz(t, d, { f0: 380, f1: 1100, q: 7, g: 0.15, a: d * 0.8 });
  },
  twang: t => {
    osc(t, 0.5, { type: 'triangle', f0: 210, f1: 92, fd: 0.3, g: 0.26 });
    osc(t, 0.3, { f0: 420, f1: 180, g: 0.06 });
    SFX.whoosh(t, { d: 0.3, up: false, at: 0.15 });
  },
  flick: (t, o) => {
    const p = o.p || 1,
      v = o.v || 1;
    nz(t, 0.14, { f0: 900 * p, f1: 3200 * p, q: 1.6, g: 0.45 * v, a: 0.06 });
  },
  blip: (t, o) => SFX.tick(t, { p: 1.35, v: 0.45 }),
  crack: (t, o) => {
    const v = Math.min(1.2, o.v || 1);
    nz(t, 0.06, { type: 'highpass', f0: 2400, g: 0.32 * v });
    osc(t, 0.16, { f0: 70, f1: 38, g: 0.5 * v });
  },
  // the page changes' own sounds
  paper: (t, o) => {
    const v = o.v || 1,
      d = o.d || 0.22;
    nz(t, d, { f0: 5200, f1: 1700, q: 0.9, g: 0.45 * v, a: d * 0.3 });
    nz(t, d * 0.5, { type: 'highpass', f0: 4200, g: 0.16 * v, a: 0.01 });
  },
  note: (t, o) => {
    const f = o.f || 440,
      v = o.v || 1;
    osc(t, 1.1, { f0: f, g: 0.15 * v });
    osc(t, 0.5, { type: 'triangle', f0: f * 2, g: 0.03 * v });
    osc(t, 0.06, { f0: f * 4.01, g: 0.02 * v });
    nz(t, 0.018, { type: 'highpass', f0: 2500, g: 0.1 * v });
  },
  slap: (t, o) => {
    const v = o.v || 1,
      p = o.p || 1;
    nz(t, 0.08, { type: 'lowpass', f0: 2600 * p, f1: 420, g: 0.55 * v });
    osc(t, 0.12, { f0: 150 * p, f1: 58 * p, g: 0.42 * v });
  },
  squeak: (t, o) => {
    const p = o.p || 1,
      d = o.d || 0.2;
    nz(t, d, { f0: 2400 * p, f1: 3400 * p, q: 5, g: 0.2, a: d * 0.3 });
    osc(t, d, { type: 'triangle', f0: 1500 * p, f1: 1900 * p, g: 0.025, a: d * 0.3 });
  },
  scratch: (t, o) => {
    const d = o.d || 0.3;
    nz(t, d, { type: 'highpass', f0: 3000, f1: 5000, g: 0.22, a: 0.02 });
    nz(t, d, { f0: 1800, q: 3, g: 0.12, a: 0.02 });
  },
  creak: (t, o) => {
    const d = o.d || 0.45;
    osc(t, d, { type: 'sawtooth', f0: 62, f1: 96, g: 0.07 * (o.v || 1), lp: 700, a: d * 0.5 });
    nz(t, d, { f0: 900, f1: 600, q: 8, g: 0.05, a: d * 0.5 });
  },
  click: (t, o) => {
    const v = o.v || 1,
      p = o.p || 1;
    nz(t, 0.01, { type: 'highpass', f0: 3800 * p, g: 0.8 * v });
    osc(t, 0.025, { type: 'square', f0: 1400 * p, f1: 700 * p, g: 0.06 * v, lp: 3000 });
    nz(t + 0.022, 0.018, { f0: 2400 * p, q: 3, g: 0.3 * v });
  },
  lid: (t, o) => {
    const v = o.v || 1;
    nz(t, 0.16, { type: 'lowpass', f0: 900, f1: 300, g: 0.22 * v, a: 0.05 });
    osc(t + 0.08, 0.12, { f0: 70, f1: 50, g: 0.2 * v });
  },
  swell: (t, o) => {
    const d = o.d || 1.2,
      v = o.v || 1;
    [196, 293.66, 392, 587.33].forEach((f, i) => osc(t + i * 0.04, d, { f0: f, g: 0.03 * v, a: d * 0.55 }));
    nz(t, d, { f0: 500, f1: 2400, q: 0.9, g: 0.08 * v, a: d * 0.7 });
  },
  shimmer: (t, o) => {
    const v = o.v || 1;
    [2637, 3520, 4186, 5274, 6272].forEach((f, i) => osc(t + i * 0.035, 0.9 - i * 0.1, { f0: f, g: 0.025 * v }));
  },
  whistle: (t, o) => {
    const d = o.d || 0.7,
      v = o.v || 1;
    osc(t, d, { f0: 2100, f1: 620, fd: d, g: 0.07 * v, a: d * 0.55 });
    nz(t, d, { f0: 2200, f1: 700, q: 14, g: 0.07 * v, a: d * 0.6 });
  },
  boom: (t, o) => {
    const v = o.v || 1;
    osc(t, 1.1, { f0: 85, f1: 28, fd: 0.6, g: 0.9 * v });
    nz(t, 0.7, { type: 'lowpass', f0: 1400, f1: 90, g: 0.55 * v });
    SFX.crack(t, { v: 0.9 * v });
  },
  clack: (t, o) => {
    const v = o.v || 1;
    SFX.clunk(t, { p: 1.6, v: 0.55 * v });
    nz(t + 0.05, 0.04, { f0: 1700, q: 2, g: 0.32 * v });
    SFX.tick(t + 0.09, { p: 0.75, v: 0.7 * v });
  },
  slide: (t, o) => {
    const d = o.d || 0.45,
      v = o.v || 1;
    nz(t, d, { f0: 700, f1: 420, q: 1.6, g: 0.22 * v, a: d * 0.3 });
    nz(t, d, { type: 'highpass', f0: 2600, g: 0.05 * v, a: d * 0.4 });
  },
};
// plays sound effect name (a key of SFX) now, or o.dt seconds from now; o goes to the sound (o.p pitch, o.v volume,
// o.d length, where it has them). Quiet until audio is on, and never throws
function sfx(name, o) {
  if (!AU.ctx || AU.ctx.state !== 'running' || opts.sound < 0.01) return;
  try {
    SFX[name](AU.ctx.currentTime + 0.005 + ((o && o.dt) || 0), o || {});
  } catch (e) {}
}
