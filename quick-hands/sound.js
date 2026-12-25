/* The sounds of Quick Hands, all made by the computer itself: QHSound.play(name, value), and a little tune that gets quicker. A sound is never the only sign of anything. */
(function () {
  'use strict';
  let ctx, out, noise, tune = null; const last = {};
  const audio = () => {
    if (!Cozy.settings.sound) return null;
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); out = ctx.createGain(); out.gain.value = 1.1; const soft = ctx.createDynamicsCompressor(); soft.threshold.value = -16; soft.ratio.value = 6; out.connect(soft).connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ctx.state === 'suspended') ctx.resume(); return ctx.state === 'running' ? ctx : null;
  };
  addEventListener('pointerdown', audio, { capture: true }); addEventListener('keydown', audio, { capture: true });
  const shape = (g, t, len, vol, rise = 0.006) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); };
  const tone = (f, len, vol, { at = 0, to, type = 'sine', rise, when } = {}) => { const t = (when ?? ctx.currentTime) + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); shape(g, t, len, vol, rise); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.03); };
  const hiss = (f, len, vol, { at = 0, to, q = 1, type = 'bandpass', rise } = {}) => { const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); shape(g, t, len, vol, rise); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.03); };
  const chord = (list, gap, len, vol, type) => list.forEach((f, i) => tone(f, len, vol, { at: i * gap, type }));
  const SCALE = [523, 587, 659, 698, 784, 880, 988, 1047];
  const S = {
    swish() { hiss(500, 0.22, 0.16, { to: 1900, q: 0.8, rise: 0.07 }); }, slide() { hiss(700, 0.14, 0.2, { to: 420, q: 1.6 }); tone(210, 0.07, 0.12, { at: 0.12, type: 'triangle', to: 150 }); }, rattle() { for (let i = 0; i < 4; i++) hiss(2100, 0.04, 0.12, { at: i * 0.07, q: 3 }); },
    pop() { tone(300, 0.12, 0.3, { to: 780 }); hiss(1500, 0.05, 0.2); tone(1175, 0.35, 0.1, { at: 0.06, type: 'triangle' }); }, note(k) { tone(SCALE[k], 0.5, 0.2, { type: 'triangle' }); tone(SCALE[k] * 2, 0.3, 0.06); },
    baa() { for (const k of [1, 1.26]) tone(350 * k, 0.34, 0.07, { type: 'sawtooth', to: 300 * k, rise: 0.05 }); }, oink() { tone(170, 0.12, 0.14, { type: 'sawtooth', to: 240 }); tone(190, 0.12, 0.12, { type: 'sawtooth', at: 0.13, to: 150 }); },
    stir() { tone(120, 0.4, 0.2, { type: 'triangle', to: 100, rise: 0.15 }); }, meow() { tone(520, 0.45, 0.16, { type: 'triangle', to: 720, rise: 0.08 }); tone(720, 0.3, 0.1, { type: 'triangle', at: 0.3, to: 430 }); },
    beat(k) { tone([392, 440, 494][k] || 523, 0.3, 0.26, { type: 'triangle' }); hiss(300, 0.06, 0.2, { type: 'lowpass' }); }, order() { tone(660, 0.1, 0.16, { type: 'triangle' }); tone(880, 0.16, 0.16, { type: 'triangle', at: 0.09 }); }, rustle() { for (let i = 0; i < 5; i++) hiss(2600 + i * 200, 0.09, 0.1, { at: i * 0.06, q: 0.7 }); },
    click() { tone(520, 0.05, 0.09, { type: 'triangle', to: 380 }); }, done() { tone(784, 0.14, 0.1, { type: 'triangle' }); tone(1047, 0.2, 0.09, { at: 0.07 }); }, fail() { tone(330, 0.14, 0.12, { type: 'triangle', to: 250 }); tone(220, 0.22, 0.12, { type: 'triangle', at: 0.11, to: 165 }); },
    close() { hiss(420, 0.34, 0.2, { to: 900, q: 0.6, rise: 0.12 }); }, open() { hiss(900, 0.34, 0.18, { to: 400, q: 0.6, rise: 0.1 }); chord([523, 784], 0.07, 0.2, 0.13, 'triangle'); }, soon() { tone(990, 0.05, 0.08, { type: 'triangle' }); },
    good() { chord([523, 659, 784, 1047], 0.07, 0.4, 0.14, 'triangle'); }, meh() { chord([392, 330], 0.14, 0.4, 0.14, 'triangle'); }, awful() { tone(300, 0.7, 0.16, { type: 'sawtooth', to: 120, rise: 0.04 }); tone(150, 0.7, 0.14, { type: 'triangle', to: 70 }); },
    boom() { tone(110, 0.7, 0.55, { to: 34, type: 'triangle' }); hiss(500, 0.6, 0.45, { to: 90, q: 0.5 }); }, splash() { hiss(900, 0.5, 0.3, { to: 220, q: 0.5, rise: 0.03 }); tone(260, 0.25, 0.1, { to: 520, at: 0.08 }); }, splat() { hiss(700, 0.16, 0.42, { to: 160, q: 0.6 }); tone(170, 0.18, 0.3, { to: 70, type: 'triangle' }); },
    gong() { for (const [f, v] of [[131, 0.4], [196, 0.22], [277, 0.16], [415, 0.1], [622, 0.05]]) tone(f, 2.2, v, { type: f < 150 ? 'triangle' : 'sine', to: f * 0.985 }); hiss(1800, 0.2, 0.15); }, clonk() { tone(240, 0.12, 0.3, { type: 'triangle', to: 180 }); tone(300, 0.1, 0.2, { type: 'triangle', at: 0.16, to: 200 }); },
    boss() { [196, 233, 196, 311].forEach((f, i) => tone(f, i === 3 ? 0.7 : 0.18, 0.24, { at: i * 0.2, type: 'triangle' })); hiss(120, 0.9, 0.35, { type: 'lowpass', rise: 0.3 }); }, faster() { [392, 440, 494, 523, 587, 659, 784].forEach((f, i) => tone(f, 0.14, 0.16, { at: i * 0.075, type: 'triangle' })); }, finale() { [523, 523, 523, 659, 784, 1047].forEach((f, i) => tone(f, i === 5 ? 0.9 : 0.2, 0.18, { at: [0, 0.14, 0.28, 0.42, 0.56, 0.72][i], type: 'triangle' })); },
  };
  /** play('note', 3). The same sound never piles up within a few hundredths of a second. */
  const play = (name, ...a) => { try { if (!audio()) return; const now = ctx.currentTime; if (now - (last[name] ?? -1) < 0.035) return; last[name] = now; S[name](...a); } catch (e) { console.warn('sound', name, e); } };

  /* a plucked tune in eight steps over four chords; quicker as the match goes on */
  const CHORDS = [[131, 523, 659, 784], [110, 440, 523, 659], [147, 587, 698, 880], [98, 494, 587, 784]], PICK = [1, 0, 2, 3, 1, 3, 2, 0], ODD = [1, 2, 3, 2, 0, 3, 1, 2];
  const music = (speed) => { if (!speed) { clearInterval(tune?.timer); tune = null; return; } if (tune) { tune.gap = 0.23 / speed; return; } if (!audio()) return; tune = { gap: 0.23 / speed, i: 0, at: ctx.currentTime + 0.08 }; tune.timer = setInterval(() => { if (!tune || !Cozy.settings.sound || ctx.state !== 'running') return; if (tune.at < ctx.currentTime - 0.3) tune.at = ctx.currentTime + 0.05; while (tune.at < ctx.currentTime + 0.25) { const n = tune.i++, c = CHORDS[Math.floor(n / 8) % 4], k = (Math.floor(n / 32) % 2 ? ODD : PICK)[n % 8]; if (n % 4 === 0) tone(c[0], 0.3, 0.16, { type: 'triangle', when: tune.at }); if (k) tone(c[k], 0.2, 0.05, { type: 'triangle', when: tune.at }); tune.at += tune.gap; } }, 90); };
  window.QHSound = { play, music };
})();
