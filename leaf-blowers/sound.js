/* All sounds of Leaf Blowers, made by the computer itself. Every blower hums its own note of one soft chord, so eight at once sound like a choir and not like traffic.
   Blow.sound.play(name, ...) for single sounds, Blow.sound.air([...]) sixty times a second for the blowers and the rustling. */
(function () {
  'use strict';
  let ctx, out, noise, bed = null; const last = {};
  const audio = () => {
    if (!Cozy.settings.sound) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); out = ctx.createGain(); out.gain.value = 1; const soft = ctx.createDynamicsCompressor(); soft.threshold.value = -18; soft.ratio.value = 5; out.connect(soft).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < d.length; i++) { const v = Math.random() * 2 - 1; b0 = 0.99765 * b0 + v * 0.099; b1 = 0.963 * b1 + v * 0.2965; b2 = 0.57 * b2 + v * 1.0527; d[i] = (b0 + b1 + b2 + v * 0.1848) * 0.2; } // softer than plain hiss
    }
    if (ctx.state === 'suspended') ctx.resume(); return ctx.state === 'running' ? ctx : null;
  };
  addEventListener('pointerdown', audio, { capture: true }); addEventListener('keydown', audio, { capture: true });
  const shape = (g, t, len, vol, rise) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); };
  const tone = (f, len, vol, { at = 0, to, type = 'sine', rise = 0.008 } = {}) => { const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); shape(g, t, len, vol, rise); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.03); };
  const hiss = (f, len, vol, { at = 0, to, q = 0.8, type = 'bandpass', rise = 0.02 } = {}) => { const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); shape(g, t, len, vol, rise); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len + 0.03); };
  const bell = (f, vol, at = 0, len = 0.5) => { tone(f, len, vol, { at }); tone(f * 2.76, len * 0.4, vol * 0.3, { at }); };
  /** The lasting sounds: one breath of air per blower, and one rustle for all leaves together. */
  const CHORD = [98, 123.47, 146.83, 164.81, 196, 220, 246.94, 293.66];
  const build = () => {
    const loop = (f, q, type) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(0, Math.random()); return { b, g }; };
    bed = { rustle: loop(3300, 0.5, 'bandpass'), crisp: loop(6200, 0.8, 'bandpass'), wind: loop(480, 0.7, 'bandpass'), voices: CHORD.map((f, i) => { const air = loop(420 + i * 45, 0.55, 'bandpass'), o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2.003; g.gain.value = 0; o.connect(g); o2.connect(g); g.connect(out); o.start(); o2.start(); return { air, o, o2, g, f }; }) };
  };
  const glide = (p, v, t = 0.05) => p.setTargetAtTime(v, ctx.currentTime, t);
  /** blowers: 0 or 1 (more for a stronger one) per person. stir: how many leaves are moving. storm: 0..1. */
  const air = (blowers, stir = 0, storm = 0) => {
    if (!audio()) return; if (!bed) build(); const n = blowers.reduce((a, v) => a + (v > 0 ? 1 : 0), 0), each = 1 / Math.sqrt(Math.max(1, n));
    bed.voices.forEach((v, i) => { const on = blowers[i] || 0; glide(v.air.g.gain, on ? 0.17 * each * Math.min(1.3, on) : 0, on ? 0.035 : 0.07); glide(v.g.gain, on ? 0.022 * each : 0, on ? 0.05 : 0.08); if (on) { const wob = 1 + Math.sin(ctx.currentTime * 5 + i) * 0.006; glide(v.o.frequency, v.f * wob); glide(v.o2.frequency, v.f * 2.003 * wob); glide(v.air.b.frequency, (420 + i * 45) * (1 + Math.sin(ctx.currentTime * 2.3 + i * 2) * 0.12)); } });
    const r = Math.min(1, stir / 60), flick = 0.75 + Math.random() * 0.5; glide(bed.rustle.g.gain, r * 0.1 * flick, 0.03); glide(bed.crisp.g.gain, r * r * 0.05 * flick, 0.02); glide(bed.wind.g.gain, storm * 0.32, 0.25); if (storm) glide(bed.wind.b.frequency, 380 + Math.sin(ctx.currentTime * 1.3) * 160, 0.2);
  };
  const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], note = (n, base = 392) => base * 2 ** (STEPS[Math.max(0, Math.min(10, n))] / 12);
  const S = {
    gust(power, huge) { const v = huge ? 1.5 : 0.8 + Math.min(0.3, (power - 1) * 0.2); tone(huge ? 130 : 165, huge ? 0.42 : 0.22, 0.4 * v, { to: huge ? 38 : 58 }); hiss(420, huge ? 0.9 : 0.42, 0.5 * v, { to: huge ? 1500 : 1900, q: 0.6, rise: 0.03 }); hiss(3600, huge ? 0.7 : 0.35, 0.12 * v, { at: 0.05, to: 5200, q: 0.7, rise: 0.06 }); },
    empty() { hiss(900, 0.09, 0.09, { to: 500, q: 1 }); }, hop() { tone(300, 0.09, 0.06, { to: 480 }); },
    tumble() { tone(520, 0.34, 0.13, { to: 170, type: 'triangle' }); for (let i = 0; i < 3; i++) tone(200 - i * 26, 0.07, 0.2, { at: 0.16 + i * 0.12, to: 110, type: 'triangle' }); }, hat() { tone(620, 0.28, 0.07, { to: 1150 }); },
    duel() { tone(196, 0.5, 0.09, { to: 294, type: 'triangle', rise: 0.1 }); }, duelEnd() { tone(150, 0.25, 0.34, { to: 50 }); hiss(800, 0.45, 0.4, { to: 260, q: 0.5 }); tone(392, 0.12, 0.12, { at: 0.08, to: 784 }); },
    brew() { [784, 988].forEach((f, i) => bell(f, 0.055, i * 0.09, 0.4)); }, cocoa() { for (let i = 0; i < 3; i++) hiss(700 + i * 160, 0.09, 0.2, { at: i * 0.09, to: 380, q: 4 }); [523, 659, 784].forEach((f, i) => bell(f, 0.1, 0.28 + i * 0.06, 0.4)); },
    net() { tone(330, 0.22, 0.13, { to: 660, type: 'triangle' }); tone(440, 0.2, 0.09, { at: 0.1, to: 880, type: 'triangle' }); }, open() { bell(659, 0.09); bell(988, 0.08, 0.1); }, bounce() { tone(260, 0.07, 0.045, { to: 340 }); },
    gold() { [659, 784, 988, 1319].forEach((f, i) => bell(f, 0.12, i * 0.09, 0.8)); }, goldOver() { bell(1319, 0.09, 0, 0.35); bell(1047, 0.08, 0.07, 0.35); },
    bark() { for (const at of [0, 0.24]) { tone(330, 0.13, 0.24, { at, to: 170, type: 'triangle' }); hiss(900, 0.1, 0.16, { at, to: 500, q: 1.4 }); } }, leap() { hiss(600, 0.3, 0.18, { to: 1500 }); }, splash() { tone(120, 0.24, 0.36, { to: 50 }); hiss(2600, 0.8, 0.4, { to: 900, q: 0.4 }); hiss(5200, 0.6, 0.16, { q: 0.6 }); },
    washing() { for (let i = 0; i < 4; i++) hiss(500, 0.14, 0.17, { at: i * 0.2, to: 900, q: 1 }); }, covered() { hiss(700, 0.22, 0.26, { to: 260 }); tone(440, 0.3, 0.07, { at: 0.06, to: 330 }); }, windWarn() { hiss(300, 1.8, 0.2, { to: 700, q: 1.2, rise: 0.7 }); [523, 440, 523].forEach((f, i) => tone(f, 0.16, 0.08, { at: i * 0.16, type: 'triangle' })); },
    sleepy() { [392, 330, 262].forEach((f, i) => tone(f, 0.36, 0.09, { at: i * 0.24, type: 'triangle', rise: 0.05 })); }, woke() { for (let i = 0; i < 6; i++) hiss(2600, 0.05, 0.16, { at: i * 0.055, q: 2.4 }); tone(240, 0.3, 0.13, { to: 420, type: 'triangle' }); }, prick() { tone(880, 0.12, 0.13, { to: 1500 }); S.tumble(); },
    coffee() { for (let i = 0; i < 6; i++) tone(440 + i * 90, 0.08, 0.1, { at: i * 0.045, type: 'triangle' }); hiss(900, 0.3, 0.14, { at: 0.26, to: 3200 }); }, cookie() { for (let i = 0; i < 3; i++) hiss(2100 - i * 200, 0.05, 0.24, { at: i * 0.09, q: 2 }); tone(330, 0.4, 0.08, { at: 0.34, to: 494, type: 'triangle', rise: 0.1 }); }, punch() { tone(494, 0.8, 0.13, { to: 165, type: 'triangle' }); [0, 0.14, 0.28].forEach((at, i) => tone(620 - i * 120, 0.12, 0.08, { at, to: 760 - i * 120 })); },
    mystery() { for (let i = 0; i < 9; i++) hiss(3000 + (i % 2) * 700, 0.045, 0.12, { at: i * 0.1, q: 3 }); }, reveal() { [523, 784].forEach((f, i) => bell(f, 0.12, i * 0.07, 0.4)); },
    achoo() { tone(660, 0.12, 0.13, { to: 330, type: 'triangle' }); hiss(1500, 0.55, 0.6, { at: 0.05, to: 500, q: 0.5 }); tone(150, 0.35, 0.36, { at: 0.05, to: 46 }); },
    fan() { tone(1150, 1, 0.08, { to: 420, rise: 0.05 }); }, fanUp() { tone(294, 0.1, 0.13, { to: 440, type: 'triangle' }); }, fanOn() { tone(82, 0.9, 0.24, { to: 196, type: 'triangle', rise: 0.2 }); hiss(300, 1, 0.26, { to: 900, rise: 0.4 }); }, fanTurn() { tone(220, 0.22, 0.17, { to: 520, type: 'triangle' }); hiss(700, 0.2, 0.16); }, fanOff() { [0, 0.18, 0.4].forEach((at, i) => { tone(170 - i * 30, 0.12, 0.2, { at, to: 70, type: 'triangle' }); hiss(600, 0.1, 0.17, { at, to: 280 }); }); },
    glow() { [988, 1175, 988].forEach((f, i) => bell(f, 0.09, i * 0.12, 0.4)); }, glowDown() { tone(140, 0.16, 0.24, { to: 70 }); hiss(4200, 0.9, 0.1, { at: 0.05, to: 5600, q: 2 }); }, boom() { tone(135, 0.5, 0.45, { to: 36 }); hiss(1200, 0.7, 0.5, { to: 240, q: 0.4 }); [784, 988, 1319].forEach((f, i) => bell(f, 0.09, 0.12 + i * 0.06, 0.5)); },
    tornado() { hiss(260, 2, 0.32, { to: 900, q: 1.6, rise: 0.8 }); tone(196, 1.4, 0.1, { to: 392, type: 'triangle', rise: 0.5 }); }, truck() { [0, 0.24].forEach((at) => { tone(294, 0.17, 0.15, { at, type: 'triangle' }); tone(370, 0.17, 0.13, { at, type: 'triangle' }); }); tone(70, 1.2, 0.2, { at: 0.4, to: 90, type: 'triangle', rise: 0.3 }); }, binned() { tone(300 + Math.random() * 160, 0.05, 0.08, { to: 180, type: 'triangle' }); },
    squirrel() { for (let i = 0; i < 6; i++) tone(1250 + (i % 3) * 170, 0.045, 0.1, { at: i * 0.07, to: 980, type: 'triangle' }); }, stole() { S.squirrel(); hiss(3000, 0.3, 0.2, { at: 0.1, q: 0.6 }); }, dropped() { hiss(2600, 0.4, 0.26, { to: 1200, q: 0.5 }); tone(200, 0.12, 0.14, { to: 110, type: 'triangle' }); },
    puff() { tone(110, 0.4, 0.28, { to: 60 }); hiss(340, 0.9, 0.36, { to: 900, q: 0.6, rise: 0.06 }); },
    round() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.5, 0.14, { at: i * 0.1, type: 'triangle' })); }, last() { [784, 784, 1047].forEach((f, i) => bell(f, 0.15, i * 0.16, 0.7)); }, over() { [1047, 784, 523].forEach((f, i) => bell(f, 0.2, i * 0.13, 1.3)); tone(131, 0.6, 0.24, { to: 98 }); },
    count(n) { tone(note(n % 11, 330), 0.07, 0.09, { type: 'triangle' }); }, countGold() { bell(1319, 0.16, 0, 0.5); bell(1568, 0.12, 0.07, 0.5); }, total(k) { bell(note(k, 330), 0.16, 0, 0.6); bell(note(k, 330) * 1.5, 0.1, 0.05, 0.6); }, best() { [523, 659, 784, 1047].forEach((f, i) => bell(f, 0.16, i * 0.09, 0.9)); }, award() { [659, 880].forEach((f, i) => bell(f, 0.12, i * 0.09)); }, hello(i) { tone(note(i % 8, 262), 0.14, 0.14, { to: note(i % 8, 262) * 1.3, type: 'triangle' }); },
    /** The tune of the last twenty seconds. */
    beat(i, k) { const m = [0, 2, 4, 2, 5, 4, 2, 4, 1, 3, 5, 3, 6, 5, 3, 7]; tone(note(m[i % 16], 330 * (k > 0.55 ? 1.122 : 1)), 0.16, 0.1 + k * 0.05, { type: 'triangle' }); if (i % 2 === 0) tone(i % 8 < 4 ? 131 : 98, 0.15, 0.24, { to: 82 }); else hiss(5200, 0.03, 0.06 + k * 0.03, { q: 1.4 }); }, tick() { bell(988, 0.12, 0, 0.18); },
  };
  const REST = { binned: 0.06, fanTurn: 0.2, bounce: 0.09, count: 0.03, hop: 0.07, tumble: 0.08, goldOver: 0.25, net: 0.3, open: 0.3, gust: 0.03 };
  const play = (name, ...a) => { try { if (!audio()) return; const now = ctx.currentTime; if (now - (last[name] ?? -1) < (REST[name] ?? 0.05)) return; last[name] = now; S[name](...a); } catch (e) { console.warn('sound', name, e); } };
  Blow.sound = { play, air, hush: () => { if (bed && ctx) air([], 0, 0); }, names: Object.keys(S) };
})();
