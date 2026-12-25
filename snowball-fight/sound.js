/* The sounds of Snowball Fight, all made by the computer itself. SnowSound.play(name, amount). Follows the sound setting of the shelf. */
(function () {
  'use strict';
  let ctx, out, noise; const last = {};
  const audio = () => {
    if (!Cozy.settings.sound) return null;
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); out = ctx.createGain(); out.gain.value = 1.1; const soft = ctx.createDynamicsCompressor(); soft.threshold.value = -16; soft.ratio.value = 6; out.connect(soft).connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ctx.state === 'suspended') ctx.resume(); return ctx.state === 'running' ? ctx : null;
  };
  addEventListener('pointerdown', audio, { capture: true }); addEventListener('keydown', audio, { capture: true });
  const shape = (g, t, len, vol, rise = 0.006) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); };
  const tone = (f, len, vol, { at = 0, to, type = 'sine', rise } = {}) => { const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); shape(g, t, len, vol, rise); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.03); };
  /** Hiss: snow is mostly this. from and to are how bright it sounds at the start and the end. */
  const hiss = (len, vol, { at = 0, from = 2000, to = 600, kind = 'bandpass', q = 0.8, rise } = {}) => { const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = kind; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len); shape(g, t, len, vol, rise); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.03); };
  const SOUNDS = {
    throw: (n = 1) => { hiss(0.13, 0.16 + n * 0.03, { from: 900, to: 3200, rise: 0.03 }); tone(520, 0.09, 0.05, { to: 820 }); },
    heave: () => { hiss(0.3, 0.3, { from: 300, to: 1400, rise: 0.08 }); tone(150, 0.3, 0.2, { to: 90, type: 'triangle' }); },
    poof: (k = 1) => { hiss(0.12 * k, 0.2 * k, { from: 1700, to: 380, kind: 'lowpass' }); tone(170 / k, 0.07, 0.1, { to: 80 }); },
    chip: () => { hiss(0.1, 0.24, { from: 2400, to: 700, kind: 'lowpass' }); tone(240, 0.06, 0.12, { to: 120, type: 'triangle' }); },
    thunk: () => { tone(190, 0.1, 0.3, { to: 90, type: 'triangle' }); hiss(0.2, 0.1, { from: 3000, to: 900 }); },
    crumble: () => { hiss(0.42, 0.36, { from: 1500, to: 180, kind: 'lowpass' }); tone(110, 0.22, 0.24, { to: 50, type: 'triangle' }); },
    boing: () => { tone(260, 0.16, 0.2, { to: 620 }); tone(520, 0.12, 0.08, { at: 0.02, to: 900 }); },
    hit: (k = 1) => { hiss(0.16 * k, 0.4, { from: 2600, to: 300, kind: 'lowpass' }); tone(230 / k, 0.13, 0.3, { to: 75, type: 'triangle' }); tone(900, 0.09, 0.09, { at: 0.03, to: 1500 }); },
    ting: () => { [1560, 2090, 2620].forEach((f, i) => tone(f, 0.5, 0.12, { at: i * 0.025 })); hiss(0.08, 0.12, { from: 6000, to: 4000 }); },
    out: () => { tone(620, 0.45, 0.2, { to: 150 }); hiss(0.3, 0.34, { at: 0.38, from: 1400, to: 200, kind: 'lowpass' }); tone(120, 0.16, 0.3, { at: 0.38, to: 60, type: 'triangle' }); },
    point: () => { tone(784, 0.12, 0.16, { at: 0.12 }); tone(1175, 0.3, 0.16, { at: 0.22 }); },
    pop: () => { tone(300, 0.08, 0.2, { to: 760 }); hiss(0.07, 0.1, { from: 2000, to: 4000 }); },
    hop: (k = 1) => tone(420 * k, 0.11, 0.1, { to: 700 * k }),
    slide: () => hiss(0.34, 0.3, { from: 3400, to: 900, rise: 0.04 }),
    parcel: () => [1320, 1760].forEach((f, i) => tone(f, 0.3, 0.07, { at: i * 0.09 })),
    land: () => { tone(160, 0.08, 0.18, { to: 90, type: 'triangle' }); hiss(0.1, 0.12, { from: 1200, to: 400, kind: 'lowpass' }); },
    gift: () => [659, 880, 1319].forEach((f, i) => tone(f, 0.26, 0.15, { at: i * 0.07 })),
    cocoa: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 0.13, { at: i * 0.08 })); hiss(0.4, 0.05, { from: 500, to: 2600, rise: 0.2 }); },
    brr: () => { for (let i = 0; i < 5; i++) tone(1500 - i * 60, 0.05, 0.08, { at: i * 0.055, type: 'triangle' }); hiss(0.3, 0.12, { from: 5000, to: 2500 }); },
    wind: () => { hiss(2.6, 0.26, { from: 300, to: 1100, q: 2.5, rise: 1.1 }); hiss(2.2, 0.14, { at: 0.3, from: 900, to: 400, q: 4, rise: 0.9 }); },
    drop: () => tone(880, 0.22, 0.1, { to: 300 }),
    round: () => [523, 659, 784, 1047].forEach((f, i) => { tone(f, 0.36, 0.15, { at: i * 0.1 }); tone(f * 2, 0.2, 0.04, { at: i * 0.1 }); }),
  };
  /** The same sound is never started twice within a moment, so eight penguins don't become noise. */
  const play = (name, a) => { try { if (!audio()) return; const now = ctx.currentTime; if (now - (last[name] || -1) < 0.035) return; last[name] = now; SOUNDS[name](a); } catch (e) { console.warn('sound', name, e); } };
  window.SnowSound = { play, names: Object.keys(SOUNDS) };
})();
