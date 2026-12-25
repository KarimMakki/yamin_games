/* The sounds of Bumper Sheep, all made by the computer itself. SheepSound.play(name, ...). Follows the sound setting of the shelf. */
(function () {
  'use strict';
  let ctx, out, noise; const last = {};
  const audio = () => {
    if (!Cozy.settings.sound) return null;
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); out = ctx.createGain(); out.gain.value = 1.25; const soft = ctx.createDynamicsCompressor(); soft.threshold.value = -16; soft.ratio.value = 6; out.connect(soft).connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ctx.state === 'suspended') ctx.resume(); return ctx.state === 'running' ? ctx : null;
  };
  addEventListener('pointerdown', audio, { capture: true }); addEventListener('keydown', audio, { capture: true });
  const shape = (g, t, len, vol, rise = 0.006) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + len); };
  const tone = (f, len, vol, { at = 0, to, type = 'sine', rise } = {}) => { const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); shape(g, t, len, vol, rise); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.03); return o; };
  const hiss = (f, len, vol, { at = 0, to, q = 1, type = 'bandpass', rise } = {}) => { const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); shape(g, t, len, vol, rise); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.03); };
  const S = {
    /** A bleat: a buzzing voice that trembles, through two mouth resonances. */
    baa(pitch = 1, len = 0.55, vol = 0.16, fall = 0.86) {
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), shake = ctx.createOscillator(), depth = ctx.createGain(), wob = ctx.createGain(), f = 330 * pitch; o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.92, t); o.frequency.linearRampToValueAtTime(f, t + 0.07); o.frequency.exponentialRampToValueAtTime(f * fall, t + len);
      shake.frequency.value = 8.5; depth.gain.value = 0.42; shake.connect(depth); const trem = ctx.createGain(); trem.gain.value = 0.62; depth.connect(trem.gain); wob.gain.value = f * 0.035; shake.connect(wob).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.05); g.gain.setValueAtTime(vol, t + len * 0.65); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      for (const [hz, q, v] of [[760, 4, 1], [1250, 6, 0.8], [2600, 8, 0.25]]) { const b = ctx.createBiquadFilter(), m = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = hz * (0.75 + pitch * 0.25); b.Q.value = q; m.gain.value = v * 2.2; o.connect(b).connect(m).connect(trem); } trem.connect(g).connect(out); o.start(t); shake.start(t); o.stop(t + len + 0.03); shake.stop(t + len + 0.03);
    },
    /** power 0 to 1.3 */
    hit(p) { tone(190 - p * 50, 0.16 + p * 0.14, 0.32 + p * 0.3, { to: 48, type: 'triangle' }); hiss(900, 0.07, 0.2 + p * 0.2, { to: 260, q: 0.7 }); tone(240 + p * 60, 0.3 + p * 0.15, 0.1 + p * 0.07, { at: 0.03, to: 520 + p * 260 }); if (p > 0.6) { tone(70, 0.34, 0.5, { to: 38 }); hiss(2600, 0.2, 0.09, { q: 0.5 }); } },
    clash(p) { S.hit(p); tone(620, 0.4, 0.12, { type: 'triangle', to: 600 }); tone(935, 0.35, 0.08, { to: 910 }); },
    boing() { const t = ctx.currentTime, o = tone(170, 0.5, 0.4, { to: 420, type: 'triangle' }), l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.setValueAtTime(24, t); l.frequency.linearRampToValueAtTime(10, t + 0.5); d.gain.value = 60; l.connect(d).connect(o.frequency); l.start(t); l.stop(t + 0.52); },
    steam(c) { hiss(2400 + c * 2600, 0.1, 0.07 + c * 0.1, { q: 0.8, rise: 0.03 }); if (c > 0.12) tone(150 + c * 210, 0.07, 0.06, { type: 'triangle' }); },
    hot() { tone(1250, 0.32, 0.05, { to: 1720, rise: 0.08 }); tone(1262, 0.32, 0.04, { to: 1745, rise: 0.08 }); },
    whoosh(p) { hiss(500 + p * 300, 0.22 + p * 0.12, 0.28 + p * 0.3, { to: 2400, q: 0.9, rise: 0.05 }); tone(200, 0.14, 0.18, { to: 420 + p * 200 }); },
    thud(h) { tone(130, 0.09, Math.min(0.3, h / 1200), { to: 60, type: 'triangle' }); },
    nudge() { tone(260, 0.08, 0.14, { to: 180, type: 'triangle' }); },
    teeter() { for (let i = 0; i < 5; i++) tone(i % 2 ? 640 : 520, 0.09, 0.11, { at: i * 0.12, type: 'triangle' }); },
    saved() { tone(440, 0.12, 0.14, { to: 660 }); tone(880, 0.2, 0.12, { at: 0.09 }); },
    rumble() { for (let i = 0; i < 3; i++) hiss(95, 0.8, 0.5, { at: i * 0.5, q: 0.8, type: 'lowpass', rise: 0.2 }); tone(392, 0.3, 0.13, { type: 'triangle' }); tone(311, 0.5, 0.13, { at: 0.18, type: 'triangle' }); },
    crack(k) { hiss(1500 - k * 700, 0.06, 0.3, { q: 2 }); },
    crumble() { tone(120, 0.26, 0.3, { to: 45, type: 'triangle' }); hiss(420, 0.34, 0.4, { to: 130, q: 0.6 }); },
    splash() { hiss(700, 0.5, 0.2, { to: 200, q: 0.5, rise: 0.05 }); tone(300, 0.25, 0.08, { to: 520, at: 0.05 }); },
    star(n) { [784, 1175, ...(n > 1 ? [1568] : [])].forEach((f, i) => tone(f, 0.22, 0.09, { at: i * 0.06 })); },
    clover() { [523, 784, 1047, 1319].forEach((f, i) => tone(f, 0.4, 0.09, { at: i * 0.09 })); },
    grow() { tone(180, 0.5, 0.2, { to: 560, type: 'triangle' }); [659, 988].forEach((f, i) => tone(f, 0.3, 0.09, { at: 0.2 + i * 0.1 })); },
    shrink() { tone(520, 0.35, 0.2, { to: 200, type: 'triangle' }); },
    pop() { tone(340, 0.1, 0.22, { to: 720 }); },
    round() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.5, 0.15, { at: i * 0.1, type: 'triangle' })); },
  };
  /** play('hit', 0.8). The same sound never piles up within a few hundredths of a second. */
  const play = (name, ...a) => { try { if (!audio()) return; const now = ctx.currentTime, gap = name === 'steam' || name === 'crack' ? 0.045 : 0.03; if (now - (last[name] || -1) < gap) return; last[name] = now; S[name](...a); } catch (e) { console.warn('sound', name, e); } };
  window.SheepSound = { play };
})();
