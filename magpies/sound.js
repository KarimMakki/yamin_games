/* The sounds of Magpies, all made by the computer itself. MagpieSound.play(name, ...). Follows the sound setting of the shelf. */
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
  const tone = (f, len, vol, { at = 0, to, type = 'sine', rise } = {}) => { const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); shape(g, t, len, vol, rise); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.03); return o; };
  const hiss = (f, len, vol, { at = 0, to, q = 1, type = 'bandpass', rise } = {}) => { const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); shape(g, t, len, vol, rise); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.03); };
  const bell = (f, vol, at = 0, len = 0.5) => { tone(f, len, vol, { at }); tone(f * 2.76, len * 0.45, vol * 0.35, { at }); tone(f * 5.4, len * 0.2, vol * 0.14, { at }); };
  const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], note = (n, base = 392) => base * 2 ** (STEPS[Math.max(0, Math.min(10, n))] / 12);
  const RING = { button: [900, 0.05], coin: [1650, 0.09], key: [1320, 0.09], spoon: [1180, 0.11], teapot: [700, 0.15], crown: [880, 0.16], egg: [1040, 0.17] };
  const S = {
    /** A magpie's rattle: a few quick, hoarse clicks. */
    chat(pitch = 1, n = 4, vol = 0.1) { for (let i = 0; i < n; i++) { const at = i * 0.068; hiss(1900 * pitch, 0.045, vol * 2.4, { at, to: 1300 * pitch, q: 3 }); tone(820 * pitch, 0.045, vol * 0.8, { at, to: 560 * pitch, type: 'sawtooth' }); } },
    grab(kind) { const [f, v] = RING[kind]; tone(300, 0.06, 0.14, { to: 520, type: 'triangle' }); if (kind === 'button') tone(f, 0.07, 0.1, { at: 0.03, type: 'triangle' }); else bell(f, v, 0.03, kind === 'teapot' || kind === 'crown' || kind === 'egg' ? 0.8 : 0.35); if (kind === 'teapot') bell(f * 1.5, 0.06, 0.09); },
    home(n, kind) { const big = RING[kind][1] > 0.14; bell(note(n), 0.13, 0, 0.45); if (big) [0, 4, 7].forEach((x, i) => bell(784 * 2 ** (x / 12), 0.1, 0.05 + i * 0.07, 0.8)); },
    plink(kind) { const [f, v] = RING[kind]; tone(f * 1.1, 0.12, v * 0.4, { type: kind === 'button' ? 'triangle' : 'sine' }); },
    drop() { tone(480, 0.12, 0.1, { to: 260, type: 'triangle' }); }, heavy() { tone(170, 0.12, 0.16, { to: 130, type: 'triangle' }); tone(150, 0.12, 0.13, { at: 0.12, type: 'triangle' }); },
    swoop(p) { hiss(600 + p * 300, 0.24 + p * 0.12, 0.14 + p * 0.16, { to: 2600, q: 0.9, rise: 0.05 }); },
    hit(p, n) { tone(210, 0.16, 0.34, { to: 70, type: 'triangle' }); hiss(1000, 0.08, 0.2, { to: 300, q: 0.7 }); for (let i = 0; i < Math.min(4, n); i++) bell(1100 + i * 210, 0.06, 0.05 + i * 0.05, 0.25); },
    miss() { tone(420, 0.09, 0.09, { to: 640 }); }, clash() { S.hit(1, 2); tone(620, 0.3, 0.1, { type: 'triangle', to: 590 }); },
    alarm() { [659, 523, 659, 523].forEach((f, i) => tone(f, 0.1, 0.11, { at: i * 0.11, type: 'triangle' })); }, pull(kind) { tone(220, 0.14, 0.18, { to: 620, type: 'triangle' }); bell(RING[kind][0], RING[kind][1] * 0.8, 0.1, 0.3); },
    shoo() { hiss(2400, 0.16, 0.14, { q: 0.8 }); tone(500, 0.2, 0.14, { to: 900, type: 'triangle' }); },
    meow() { const o = tone(520, 0.55, 0.13, { to: 420, type: 'sawtooth', rise: 0.12 }); const t = ctx.currentTime; o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(430, t); o.frequency.linearRampToValueAtTime(720, t + 0.18); o.frequency.exponentialRampToValueAtTime(380, t + 0.55); }, prowl() { for (let i = 0; i < 6; i++) tone(92 + (i % 2) * 8, 0.16, 0.2, { at: i * 0.13, type: 'triangle' }); }, leap() { hiss(700, 0.2, 0.2, { to: 1700, q: 0.9 }); },
    pounce(got) { tone(150, 0.14, 0.34, { to: 60, type: 'triangle' }); if (got) S.meow(); }, squeak() { for (let i = 0; i < 3; i++) tone(760, 0.12, 0.05, { at: i * 0.3, to: 980 }); }, water() { hiss(1500, 1.9, 0.16, { q: 0.4, rise: 0.12 }); hiss(3600, 1.8, 0.06, { q: 0.6, rise: 0.12 }); }, splash() { hiss(800, 0.4, 0.26, { to: 240, q: 0.5, rise: 0.03 }); tone(320, 0.2, 0.09, { to: 560, at: 0.04 }); },
    shake() { for (let i = 0; i < 9; i++) hiss(2600, 0.05, 0.1, { at: i * 0.13, q: 2.2 }); tone(196, 1.2, 0.08, { to: 262, type: 'triangle', rise: 0.5 }); }, boo() { tone(330, 0.6, 0.2, { to: 210, type: 'triangle', rise: 0.05 }); tone(247, 0.6, 0.16, { to: 160, type: 'triangle', rise: 0.05 }); }, tiptoe() { for (let i = 0; i < 6; i++) tone(i % 2 ? 330 : 392, 0.08, 0.09, { at: i * 0.22, type: 'triangle' }); },
    lift() { tone(260, 0.5, 0.08, { to: 620, rise: 0.1 }); }, gust() { for (let i = 0; i < 3; i++) hiss(420, 2.6, 0.17, { at: i * 1.6, to: 900, q: 1.1, rise: 1 }); },
    parade() { [392, 392, 523, 392, 659, 523].forEach((f, i) => { tone(f, 0.16, 0.12, { at: i * 0.17, type: 'triangle' }); hiss(200, 0.07, i % 2 ? 0.09 : 0.2, { at: i * 0.17, q: 1 }); }); }, quack() { tone(420, 0.13, 0.12, { to: 300, type: 'sawtooth' }); }, jar() { for (let i = 0; i < 12; i++) tone(700 + Math.random() * 700, 0.08, 0.08, { at: 0.25 + i * 0.05, type: 'triangle' }); }, egg() { [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, 0.12, i * 0.11, 0.9)); }, clop() { tone(520, 0.05, 0.08, { type: 'triangle' }); tone(430, 0.05, 0.08, { at: 0.12, type: 'triangle' }); },
    round() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.5, 0.15, { at: i * 0.1, type: 'triangle' })); }, last() { [784, 784, 1047].forEach((f, i) => bell(f, 0.16, i * 0.16, 0.7)); }, over() { [784, 659, 523].forEach((f, i) => bell(f, 0.16, i * 0.17, 1)); },
    count(n, big) { bell(note(n % 11, 330), big ? 0.17 : 0.07, 0, big ? 0.7 : 0.22); }, award() { [659, 880].forEach((f, i) => bell(f, 0.13, i * 0.09)); },
    /** The tune of the last thirty seconds, one beat at a time. */
    beat(i, k) { const m = [0, 2, 4, 2, 5, 4, 2, 4, 1, 3, 5, 3, 6, 5, 3, 1]; tone(note(m[i % 16], 330 * (k > 0.66 ? 1.122 : 1)), 0.16, 0.1 + k * 0.05, { type: 'triangle' }); if (i % 2 === 0) tone(i % 8 < 4 ? 131 : 98, 0.15, 0.22, { to: 82, type: 'triangle' }); else hiss(5200, 0.03, 0.05 + k * 0.03, { q: 1.4 }); },
  };
  const FREE = new Set(['beat', 'count', 'home']);
  /** The same sound never piles up within a few hundredths of a second. */
  const play = (name, ...a) => { try { if (!audio()) return; const now = ctx.currentTime; if (!FREE.has(name) && now - (last[name] ?? -1) < (name === 'plink' ? 0.06 : 0.04)) return; last[name] = now; S[name](...a); } catch (e) { console.warn('sound', name, e); } };
  window.MagpieSound = { play };
})();
