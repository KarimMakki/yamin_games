/* Tiny engines, squeaky tires, splats and boings. Everything is synthesised. Follows the shelf's own sound setting. */
(function (root) {
  'use strict';
  let ctx = null, out = null, hush = null; const on = () => Cozy.settings.sound, clamp = Racing.clamp;
  const audio = () => {
    if (!on()) { if (ctx && ctx.state === 'running') ctx.suspend(); return null; }
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); const squash = ctx.createDynamicsCompressor(); out = ctx.createGain(); out.gain.value = 0.5; out.connect(squash).connect(ctx.destination); const len = ctx.sampleRate * 2, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; hush = b; }
    if (ctx.state === 'suspended') ctx.resume(); return ctx.state === 'running' ? ctx : null;
  };
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, audio, { capture: true });
  const place = (x) => { const p = ctx.createStereoPanner(); p.pan.value = clamp((x - 800) / 1000, -0.8, 0.8); p.connect(out); return p; };
  const tone = (f, { to, len = 0.15, vol = 0.2, type = 'triangle', at = 0, x = 800 } = {}) => { const c = audio(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g).connect(place(x)); o.start(t); o.stop(t + len + 0.03); };
  const hiss = (f, { to, len = 0.2, vol = 0.2, q = 1, at = 0, x = 800, type = 'bandpass' } = {}) => { const c = audio(); if (!c) return; const t = c.currentTime + at, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = hush; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + len); n.connect(b).connect(g).connect(place(x)); n.start(t, Math.random()); n.stop(t + len + 0.03); };
  const PITCH = [1, 1.19, 0.89, 1.33, 0.79, 1.5, 0.67, 1.12];

  class Sounds {
    constructor(count) { this.count = count; this.cars = null; this.last = {}; }
    /** Not the same small sound many times at once. */
    often(key, gap = 0.07) { const t = performance.now() / 1000; if (t - (this.last[key] || 0) < gap) return true; this.last[key] = t; return false; }
    start() {
      const c = audio(); if (!c || this.cars) return; const t = c.currentTime; this.master = c.createGain(); this.master.gain.value = 0; const soft = c.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 1500; this.master.connect(soft).connect(out);
      this.cars = Array.from({ length: this.count }, () => { const a = c.createOscillator(), b = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(), band = c.createBiquadFilter(); a.type = 'sawtooth'; b.type = 'square'; band.type = 'bandpass'; band.frequency.value = 620; band.Q.value = 0.7; g.gain.value = 0; a.connect(band); b.connect(band); band.connect(g).connect(p).connect(this.master); a.start(t); b.start(t); return { a, b, g, p }; });
      const n = c.createBufferSource(), f = c.createBiquadFilter(); n.buffer = hush; n.loop = true; f.type = 'bandpass'; f.frequency.value = 2100; f.Q.value = 2.4; this.skid = c.createGain(); this.skid.gain.value = 0; n.connect(f).connect(this.skid).connect(out); n.start(); this.noise = n;
      const m = c.createBufferSource(), k = c.createBiquadFilter(); m.buffer = hush; m.loop = true; k.type = 'highpass'; k.frequency.value = 3800; this.grit = c.createGain(); this.grit.gain.value = 0; m.connect(k).connect(this.grit).connect(out); m.start(); this.noise2 = m;
    }
    /** Engines follow the speed; slow is 1, or less in slow motion. */
    update(race, slow = 1, volume = 1) {
      if (!on()) { audio(); return; } if (!this.cars) this.start(); if (!this.cars || !audio()) return; const t = ctx.currentTime, each = 0.34 / Math.sqrt(this.count); let slide = 0, sugar = 0;
      race.cars.forEach((c, i) => { const n = this.cars[i], f = (62 + c.speed * 0.52 + (c.boost > 0 || c.wind > 0 ? 45 : 0)) * (0.92 + (i % 8) * 0.024) * (0.45 + 0.55 * slow); n.a.frequency.setTargetAtTime(f, t, 0.05); n.b.frequency.setTargetAtTime(f * 2.02, t, 0.05); n.g.gain.setTargetAtTime(c.fall > 0 ? 0 : each * (c.done ? 0.3 : c.human ? 1 : 0.6), t, 0.06); n.p.pan.setTargetAtTime(clamp((c.x - 800) / 1000, -0.8, 0.8), t, 0.1); if (!c.done && !c.fall) { if (Math.abs(c.slip) > 60) slide += Math.min(1, (Math.abs(c.slip) - 60) / 90) * (c.human ? 1 : 0.5); if (c.ground === 'sugar' && c.speed > 40) sugar += 0.5; } });
      this.master.gain.setTargetAtTime(0.3 * volume, t, 0.12); this.skid.gain.setTargetAtTime(Math.min(0.05, slide * 0.028) * volume * slow, t, 0.05); this.grit.gain.setTargetAtTime(Math.min(0.09, sugar * 0.08) * volume, t, 0.05);
    }
    /** During a pause and the countdown the engines only purr or are silent. */
    idle(volume) { if (!this.cars || !ctx) return; const t = ctx.currentTime; this.master.gain.setTargetAtTime(0.3 * volume, t, 0.1); this.skid.gain.setTargetAtTime(0, t, 0.05); this.grit.gain.setTargetAtTime(0, t, 0.05); }
    stop() { if (!this.cars) return; const { cars, noise, noise2, master, skid, grit } = this, t = ctx.currentTime; for (const g of [master, skid, grit]) g.gain.setTargetAtTime(0, t, 0.08); setTimeout(() => { for (const c of cars) { c.a.stop(); c.b.stop(); } noise.stop(); noise2.stop(); for (const g of [master, skid, grit]) g.disconnect(); }, 600); this.cars = null; }
    honk(i, x) { const f = 440 * PITCH[i % 8]; for (const at of [0, 0.13]) { tone(f, { type: 'square', len: 0.09, vol: 0.07, at, x }); tone(f * 1.26, { type: 'square', len: 0.09, vol: 0.05, at, x }); } }
    event(e) {
      const x = e.x || 800, c = e.car;
      if (e.type === 'bump' && !this.often('bump')) { const v = clamp(e.force / 260, 0.15, 1); tone(240 + Math.random() * 60, { to: 90, len: 0.1, vol: 0.32 * v, x }); tone(900, { to: 500, len: 0.04, vol: 0.1 * v, x }); }
      if (e.type === 'wall' && !this.often('wall')) { const v = clamp(e.force / 220, 0.1, 1); tone(330, { to: 150, len: 0.07, vol: 0.22 * v, x }); hiss(1400, { len: 0.06, vol: 0.12 * v, x }); }
      if (e.type === 'pick' && !this.often('pick', 0.05)) { tone(660, { to: 990, len: 0.09, vol: c.human ? 0.16 : 0.07, x }); tone(1320, { len: 0.12, vol: c.human ? 0.1 : 0.04, at: 0.07, x }); }
      if (e.type === 'use') { if (e.item === 'fizz' || e.item === 'windup') { hiss(700, { to: 4200, len: 0.5, vol: 0.2, q: 0.8, x }); tone(180, { to: 520, len: 0.35, vol: 0.12, type: 'sawtooth', x }); if (e.item === 'windup') for (let i = 0; i < 5; i++) tone(1500, { len: 0.03, vol: 0.08, at: i * 0.045, x }); } if (e.item === 'jam') { tone(300, { to: 90, len: 0.16, vol: 0.22, type: 'sine', x }); hiss(500, { len: 0.1, vol: 0.18, x }); } if (e.item === 'pea') tone(300, { to: 900, len: 0.12, vol: 0.2, type: 'sine', x }); if (e.item === 'bubble') tone(420, { to: 1100, len: 0.22, vol: 0.14, type: 'sine', x }); }
      if (e.type === 'bounce' && !this.often('bounce')) tone(520, { to: 880, len: 0.07, vol: 0.12, type: 'sine', x });
      if (e.type === 'hit') { if (e.why === 'jam') { hiss(420, { to: 200, len: 0.25, vol: 0.4, x }); tone(180, { to: 70, len: 0.22, vol: 0.26, type: 'sine', x }); } else { tone(700, { to: 180, len: 0.4, vol: 0.18, type: 'triangle', x }); tone(260, { to: 640, len: 0.12, vol: 0.2, type: 'sine', x }); if (e.why === 'paw') { tone(620, { to: 880, len: 0.16, vol: 0.12, type: 'sawtooth', x, at: 0.05 }); tone(880, { to: 480, len: 0.26, vol: 0.12, type: 'sawtooth', x, at: 0.2 }); } if (e.why === 'train') for (const f of [660, 830]) tone(f, { len: 0.35, vol: 0.09, type: 'square', x }); } }
      if (e.type === 'pop') { tone(1500, { to: 2600, len: 0.05, vol: 0.2, type: 'sine', x }); hiss(3000, { len: 0.07, vol: 0.18, x }); }
      if (e.type === 'duck' && !this.often('duck', 0.2)) { tone(480, { to: 360, len: 0.09, vol: 0.12, type: 'sawtooth', x }); tone(520, { to: 330, len: 0.12, vol: 0.12, type: 'sawtooth', at: 0.11, x }); }
      if (e.type === 'fall') tone(1100, { to: 180, len: 0.55, vol: 0.15, type: 'sine', x }); if (e.type === 'back') tone(260, { to: 520, len: 0.1, vol: 0.16, type: 'sine', x });
      if (e.type === 'lap' && c.human) { tone(784, { len: 0.12, vol: 0.12, x }); tone(1047, { len: 0.2, vol: 0.12, at: 0.1, x }); }
      if (e.type === 'done') { const f = c.human ? [659, 784, 1047] : [523, 659]; f.forEach((n, i) => tone(n, { len: 0.22, vol: c.human ? 0.18 : 0.07, at: i * 0.09, x })); }
      if (e.type === 'final') [523, 523, 659, 784].forEach((n, i) => tone(n, { len: 0.16, vol: 0.18, at: [0, 0.14, 0.28, 0.42][i] })); if (e.type === 'close') { tone(110, { to: 70, len: 1.6, vol: 0.28, type: 'sine' }); for (let i = 0; i < 4; i++) tone(62, { to: 48, len: 0.12, vol: 0.4, type: 'sine', at: i * 0.4 }); } if (e.type === 'photo') { hiss(5200, { len: 0.05, vol: 0.4 }); hiss(2400, { len: 0.08, vol: 0.3, at: 0.07 }); }
    }
  }
  root.Sounds = Sounds;
})(window);
