/* The sounds of Firefly Jar, all made by the computer itself. FireflySound.play(name, amount). Follows the sound setting of the shelf. */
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
  /** Hiss: wings and wind. from and to are how bright it sounds at the start and the end. */
  const hiss = (len, vol, { at = 0, from = 2000, to = 600, kind = 'bandpass', q = 0.8, rise } = {}) => { const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = kind; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len); shape(g, t, len, vol, rise); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.03); };
  const SOUNDS = {
    // a glass note that climbs as the jar fills
    caught: (n = 1) => { const f = 620 * 2 ** (Math.min(n, 30) / 20); tone(f, 0.16, 0.13, { to: f * 1.25 }); tone(f * 2, 0.1, 0.04, { at: 0.02 }); },
    gold: () => [988, 1319, 1568, 1976].forEach((f, i) => { tone(f, 0.34, 0.14, { at: i * 0.07 }); tone(f * 2, 0.2, 0.04, { at: i * 0.07 }); }),
    glint: () => [2093, 2637].forEach((f, i) => tone(f, 0.4, 0.06, { at: i * 0.12 })),
    on: () => { tone(520, 0.07, 0.1, { to: 980 }); hiss(0.1, 0.05, { from: 3000, to: 6000 }); },
    off: () => tone(700, 0.07, 0.07, { to: 360 }),
    boo: () => { tone(150, 0.3, 0.34, { to: 330, type: 'triangle', rise: 0.03 }); tone(300, 0.26, 0.12, { at: 0.04, to: 620, type: 'sawtooth', rise: 0.04 }); hiss(0.22, 0.2, { from: 500, to: 2400, rise: 0.05 }); },
    spill: () => { for (let i = 0; i < 6; i++) tone(1500 - i * 130, 0.09, 0.06, { at: i * 0.045 }); },
    saved: () => { [1560, 2090, 2620].forEach((f, i) => tone(f, 0.5, 0.12, { at: i * 0.025 })); hiss(0.08, 0.12, { from: 6000, to: 4000 }); },
    hoot: () => { tone(392, 0.3, 0.3, { to: 350, rise: 0.05 }); tone(350, 0.2, 0.26, { at: 0.42, to: 330, rise: 0.04 }); tone(350, 0.62, 0.3, { at: 0.68, to: 290, rise: 0.05 }); },
    swoop: () => { hiss(0.9, 0.34, { from: 260, to: 1500, q: 1.6, rise: 0.4 }); hiss(0.5, 0.2, { at: 0.5, from: 1500, to: 300, q: 1.6 }); },
    owl: () => { hiss(0.3, 0.4, { from: 900, to: 200, kind: 'lowpass' }); tone(240, 0.24, 0.3, { to: 90, type: 'triangle' }); tone(900, 0.2, 0.12, { at: 0.02, to: 500, type: 'sawtooth' }); },
    sprout: () => { tone(300, 0.1, 0.16, { to: 720 }); tone(900, 0.12, 0.06, { at: 0.07, to: 1300 }); },
    item: () => [659, 880, 1319].forEach((f, i) => tone(f, 0.26, 0.15, { at: i * 0.07 })),
    honey: () => { [440, 554, 659, 880].forEach((f, i) => tone(f, 0.34, 0.12, { at: i * 0.09, type: 'triangle' })); },
    wilt: () => tone(520, 0.3, 0.06, { to: 200 }),
    pop: () => { tone(300, 0.08, 0.18, { to: 760 }); hiss(0.07, 0.08, { from: 2000, to: 4000 }); },
    hop: (k = 1) => tone(420 * k, 0.11, 0.1, { to: 700 * k }),
    cricket: () => { for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) tone(4300, 0.022, 0.016, { at: i * 0.19 + j * 0.03, type: 'triangle' }); },
    dawn: () => { [[2300, 3100], [2700, 3500], [2100, 2900], [3000, 3700], [2500, 3300]].forEach(([a, b], i) => { tone(a, 0.09, 0.07, { at: i * 0.22, to: b }); tone(b, 0.07, 0.05, { at: i * 0.22 + 0.1, to: a }); }); },
    free: () => { for (let i = 0; i < 9; i++) tone(700 + i * 150, 0.22, 0.07, { at: i * 0.05, to: 1000 + i * 170 }); },
    night: () => [392, 494, 587, 784].forEach((f, i) => { tone(f, 0.5, 0.13, { at: i * 0.13, type: 'triangle' }); tone(f * 2, 0.3, 0.035, { at: i * 0.13 }); }),
    win: () => [523, 659, 784, 1047].forEach((f, i) => { tone(f, 0.36, 0.15, { at: i * 0.1 }); tone(f * 2, 0.2, 0.04, { at: i * 0.1 }); }),
  };
  /** The same sound is never started twice within a moment, so eight gnomes don't become noise. */
  const play = (name, a) => { try { if (!audio()) return; const now = ctx.currentTime; if (now - (last[name] || -1) < 0.04) return; last[name] = now; SOUNDS[name](a); } catch (e) { console.warn('sound', name, e); } };
  window.FireflySound = { play, names: Object.keys(SOUNDS) };
})();
