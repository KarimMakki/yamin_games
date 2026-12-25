/* The silly sounds of this game, all made up on the spot. Follows the sound setting of the shelf.
   Nothing here may ever be played because of something only the ghost knows. */
(function () {
  'use strict';
  let ctx = null, out = null, hiss = null;
  const audio = () => {
    if (!Cozy.settings.sound) return null;
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); out = ctx.createGain(); out.gain.value = 0.5; const soft = ctx.createDynamicsCompressor(); out.connect(soft).connect(ctx.destination); hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ctx.state === 'suspended') ctx.resume(); return ctx.state === 'running' ? ctx : null;
  };
  addEventListener('pointerdown', audio, true); addEventListener('keydown', audio, true);
  /** One tone. to: glide to this pitch. wob: [speed, depth] makes it wobble. */
  const tone = (f, { at = 0, len = 0.2, vol = 0.2, type = 'sine', to, wob } = {}) => {
    const c = audio(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    if (wob) { const l = c.createOscillator(), d = c.createGain(); l.frequency.value = wob[0]; d.gain.value = wob[1]; l.connect(d).connect(o.frequency); l.start(t); l.stop(t + len); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, len / 4)); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.03);
  };
  const puff = (f, { at = 0, len = 0.2, vol = 0.12, q = 1.2, to } = {}) => {
    const c = audio(); if (!c) return; const t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = hiss; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.5, len + 0.02);
  };
  const bell = (f, o = {}) => { tone(f, { len: 0.8, vol: 0.13, ...o }); tone(f * 2.76, { len: 0.4, vol: 0.04, ...o, ...(o.vol ? { vol: o.vol * 0.3 } : {}) }); }, any = (l) => l[Math.floor(Math.random() * l.length)];
  /* one short phrase each; played again and again while the thing is being haunted */
  const THING = {
    painting() { const f = any([196, 220, 247]); [0, 0.22, 0.44].forEach((at, i) => tone(f * [1, 1.26, 1.5][i], { at, len: 0.24, vol: 0.13, type: 'sawtooth', wob: [7, 7] })); },
    piano() { for (let i = 0; i < 6; i++) { const f = any([262, 294, 330, 392, 440, 523, 587]); tone(f, { at: i * 0.11, len: 0.35, vol: 0.16, type: 'triangle' }); if (i % 2) tone(f * 1.06, { at: i * 0.11, len: 0.25, vol: 0.08, type: 'triangle' }); } },
    kettle() { tone(900, { len: 0.62, vol: 0.07, to: 1750, wob: [16, 40] }); puff(3200, { len: 0.6, vol: 0.06 }); [0, 0.13, 0.26, 0.39].forEach((at) => tone(520, { at, len: 0.05, vol: 0.07, type: 'square' })); },
    plant() { [0, 0.16, 0.32, 0.48].forEach((at, i) => tone([330, 440, 370, 494][i], { at, len: 0.15, vol: 0.14, to: [440, 330, 494, 370][i], type: 'triangle' })); },
    duck() { [0, 0.3].forEach((at) => { tone(700, { at, len: 0.12, vol: 0.12, to: 1150, type: 'square' }); tone(1100, { at: at + 0.12, len: 0.1, vol: 0.09, to: 620, type: 'square' }); }); for (let i = 0; i < 4; i++) tone(400 + 200 * i, { at: 0.1 + i * 0.13, len: 0.07, vol: 0.09, to: 900 + 240 * i }); },
    clock() { bell(196, { vol: 0.2, len: 0.7 }); tone(784, { at: 0.18, len: 0.16, vol: 0.14, type: 'triangle' }); tone(622, { at: 0.38, len: 0.22, vol: 0.14, type: 'triangle' }); },
    armor() { for (let i = 0; i < 6; i++) { tone(any([1250, 1720, 2100, 980]), { at: i * 0.09, len: 0.12, vol: 0.05, type: 'square' }); puff(2600, { at: i * 0.09, len: 0.06, vol: 0.09, q: 5 }); } },
    bed() { [0, 0.33].forEach((at) => tone(130, { at, len: 0.3, vol: 0.22, to: 420, type: 'triangle', wob: [24, 40] })); },
    toys() { [523, 659, 784, 659, 1047].forEach((f, i) => bell(f, { at: i * 0.11, len: 0.25, vol: 0.09 })); tone(200, { at: 0.55, len: 0.2, vol: 0.16, to: 700, type: 'triangle' }); },
    music() { [[392, 0], [330, 0.2], [330, 0.3], [440, 0.42], [349, 0.6]].forEach(([f, at]) => { tone(f, { at, len: 0.17, vol: 0.08, type: 'sawtooth', wob: [5, 16] }); }); puff(1800, { len: 0.7, vol: 0.02 }); },
  };
  const SOUND = {
    haunt() { [440, 554, 659, 880, 1109].forEach((f, i) => tone(f, { at: i * 0.07, len: 0.3, vol: 0.12, wob: [9, 12] })); tone(300, { at: 0.35, len: 0.6, vol: 0.1, to: 620, wob: [6, 26] }); },
    boo() { tone(260, { len: 0.5, vol: 0.24, to: 560, type: 'triangle', wob: [9, 34] }); tone(1300, { at: 0.16, len: 0.22, vol: 0.09, to: 2100 }); [0.42, 0.5, 0.6].forEach((at, i) => puff(1500 - i * 300, { at, len: 0.07, vol: 0.22, q: 4 })); },
    lit() { tone(620, { len: 0.16, vol: 0.12, to: 1180, type: 'triangle' }); },
    on() { puff(2400, { len: 0.03, vol: 0.1, q: 3 }); }, off() { puff(1500, { len: 0.03, vol: 0.07, q: 3 }); },
    flat() { tone(420, { len: 0.4, vol: 0.09, to: 120, type: 'triangle' }); }, pick() { tone(520, { len: 0.09, vol: 0.08, to: 760, type: 'triangle' }); },
    caught() { tone(880, { len: 0.9, vol: 0.16, to: 170, wob: [8, 30] }); [392, 494, 587, 784].forEach((f, i) => bell(f, { at: 0.7 + i * 0.12, vol: 0.15 })); },
    escaped() { for (let i = 0; i < 6; i++) tone(520 + 60 * (i % 3), { at: i * 0.13, len: 0.12, vol: 0.13, to: 720 + 50 * (i % 2), type: 'triangle' }); [523, 659, 880].forEach((f, i) => bell(f, { at: 0.85 + i * 0.12, vol: 0.13 })); },
    phew() { puff(900, { len: 0.4, vol: 0.16, to: 380, q: 1.6 }); tone(660, { len: 0.12, vol: 0.06, to: 880 }); }, swish() { puff(500, { len: 0.5, vol: 0.09, to: 1700, q: 0.9 }); }, count() { bell(880, { len: 0.2, vol: 0.06 }); }, wake() { bell(659, { vol: 0.12 }); bell(988, { at: 0.12, vol: 0.12 }); },
  };
  /* a very quiet music box; faster near the end */
  const TUNE = [0, 4, 7, 9, 7, 4, 2, -1, 0, 4, 7, 12, 9, 7, 4, -1, 5, 9, 12, 9, 7, 4, 2, -1, 2, 5, 7, 5, 4, 2, 0, -1]; let next = 0, note = 0;
  const music = (now, left) => { if (now < next) return; if (now > next + 1) next = now; next += left < 30 ? 0.3 : 0.44; const n = TUNE[note++ % TUNE.length]; if (n >= 0) tone(523.25 * 2 ** (n / 12), { len: 0.7, vol: 0.022 }); if (note % 8 === 1) tone(130.8 * (note % 32 > 16 ? 1.335 : 1), { len: 1.4, vol: 0.04, type: 'triangle' }); };
  const safe = (fn) => { try { fn(); } catch (e) { console.warn('sound', e); } };
  window.GhostSound = { play: (n) => safe(() => SOUND[n]()), thing: (id) => safe(() => THING[id]()), music: (now, left) => safe(() => music(now, left)), quiet() { next = 0; note = 0; } };
})();
