/* Decoration only: this game's sounds, sparks and the reaction to every number. Nothing here decides anything. */
(function () {
  'use strict';
  const { el } = Cozy, still = Cozy.reducedMotion(), small = matchMedia('(max-width:820px)');

  /* ---------- sound: Cozy.sound has fixed names, so this game's own tunes are made here ---------- */
  let ctx, out, loud = 1;
  const audio = () => {
    if (!Cozy.settings.sound) return null;
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx.state === 'running' ? ctx : null;
  };
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, audio, { capture: true });
  const envelope = (c, t, len, vol) => { const g = c.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.002, vol * loud), t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + len); g.connect(out); return g; };
  /** f: pitch, to: slides there, at: seconds from now, shake: vibrato in Hz of pitch */
  const note = (f, { at = 0, len = 0.2, vol = 0.2, type = 'sine', to, shake } = {}) => {
    const c = audio(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    if (shake) { const l = c.createOscillator(), g = c.createGain(); l.frequency.value = 7; g.gain.value = shake; l.connect(g).connect(o.frequency); l.start(t); l.stop(t + len); }
    o.connect(envelope(c, t, len, vol)); o.start(t); o.stop(t + len + 0.02);
  };
  const hush = (f, { at = 0, len = 0.15, vol = 0.2, q = 1 } = {}) => {
    const c = audio(); if (!c) return; const t = c.currentTime + at, n = Math.ceil(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), k = c.createBiquadFilter(); s.buffer = b; k.type = 'bandpass'; k.frequency.value = f; k.Q.value = q; s.connect(k).connect(envelope(c, t, len, vol)); s.start(t);
  };
  const wood = (f, vol, at = 0) => { note(f, { at, len: 0.09, vol, type: 'triangle', to: f * 0.6 }); note(f * 2.7, { at, len: 0.035, vol: vol * 0.4 }); };
  const bell = (f, at = 0, vol = 0.18, len = 0.9) => { note(f, { at, len, vol }); note(f * 2.76, { at, len: len * 0.4, vol: vol * 0.25 }); };
  const run = (fs, gap, { type = 'triangle', len = 0.16, vol = 0.16, at = 0 } = {}) => fs.forEach((f, i) => note(f, { at: at + i * gap, len, vol, type }));
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16], up = (base, n) => base * 2 ** (SCALE[n % 8] / 12);
  const SOUNDS = {
    1: () => { note(1250, { len: 0.12, vol: 0.1, to: 1900 }); note(210, { at: 0.24, len: 0.34, vol: 0.16, type: 'sawtooth', to: 95, shake: 14 }); },
    2: () => { note(300, { len: 0.13, vol: 0.2, type: 'triangle', to: 560 }); note(340, { at: 0.21, len: 0.15, vol: 0.2, type: 'triangle', to: 660 }); },
    3: () => { note(262, { len: 0.22, vol: 0.2, type: 'triangle' }); bell(523, 0.19, 0.1, 0.24); bell(659, 0.38, 0.1, 0.34); },
    4: () => { for (let i = 0; i < 4; i++) { wood(150 + (i % 2) * 34, 0.5, i * 0.13); hush(320, { at: i * 0.13, len: 0.06, vol: 0.25 }); } },
    5: () => { run([392, 494, 587, 784, 988], 0.075, { len: 0.2 }); bell(1175, 0.4, 0.1, 0.5); },
    6: () => { run([523, 523, 523, 698], 0.1, { type: 'square', vol: 0.05, len: 0.13 }); run([392, 392, 392, 523], 0.1, { vol: 0.13, len: 0.14 }); [698, 880, 1047].forEach((f) => bell(f, 0.42, 0.13, 0.9)); },
    66: () => { run([587, 587, 587, 784, 988], 0.09, { type: 'square', vol: 0.05, len: 0.13 }); run([440, 440, 440, 587, 740], 0.09, { vol: 0.13 }); [784, 988, 1175, 1568].forEach((f, i) => bell(f, 0.46 + i * 0.05, 0.12, 1)); },
    third: () => { hush(2600, { len: 0.22, vol: 0.5, q: 3 }); [311, 294, 277].forEach((f, i) => note(f, { at: 0.42 + i * 0.3, len: 0.29, vol: 0.09, type: 'sawtooth' })); note(262, { at: 1.32, len: 0.95, vol: 0.11, type: 'sawtooth', to: 196, shake: 9 }); },
    step: (n = 0) => { wood(270 + n * 26, 0.38); },
    lane: (n = 0) => { wood(330, 0.2); bell(up(523, n), 0, 0.13, 0.4); },
    tap: () => wood(430, 0.3), hover: () => note(620, { len: 0.05, vol: 0.05 }),
    squeak: () => note(900 + Math.random() * 500, { len: 0.11, vol: 0.12, to: 1700 }),
    leap: () => { note(170, { len: 0.13, vol: 0.2, type: 'triangle', to: 120 }); note(240, { at: 0.13, len: 0.36, vol: 0.2, type: 'triangle', to: 980 }); },
    out: () => { wood(170, 0.5); run([523, 659, 784], 0.06, { at: 0.04 }); },
    safe: () => { bell(784, 0, 0.14, 0.5); bell(1175, 0.11, 0.12, 0.9); },
    bonk: () => { wood(120, 0.7); hush(700, { len: 0.12, vol: 0.55 }); note(1400, { at: 0.02, len: 0.25, vol: 0.12, to: 700 }); },
    whistle: (time = 1.2) => note(1500, { len: time, vol: 0.12, to: 260, shake: 26 }), scurry: (time = 1.2) => { for (let t = 0; t < time; t += 0.075) wood(520 + Math.random() * 160, 0.16, t); note(1100, { len: time, vol: 0.05, to: 1500, shake: 60 }); },
    boing: () => note(190, { len: 0.2, vol: 0.2, type: 'triangle', to: 520 }), plop: () => { note(520, { len: 0.12, vol: 0.2, to: 170 }); wood(140, 0.35, 0.08); },
    home: () => { run([523, 659, 784, 1047], 0.085, { len: 0.25 }); [1047, 1319, 1568].forEach((f, i) => bell(f, 0.36 + i * 0.07, 0.14, 1.2)); },
    win: () => { run([523, 659, 784, 1047, 784, 1047, 1319], 0.13, { type: 'square', vol: 0.05, len: 0.2 }); run([262, 330, 392, 523, 392, 523, 659], 0.13, { vol: 0.16, len: 0.22 }); },
    purr: () => { for (let i = 0; i < 14; i++) note(58 + (i % 2) * 5, { at: i * 0.07, len: 0.08, vol: 0.3, type: 'sawtooth' }); }, no: () => { note(190, { len: 0.12, vol: 0.16, type: 'triangle' }); note(160, { at: 0.1, len: 0.15, vol: 0.16, type: 'triangle' }); },
  };
  const play = (name, arg, volume = 1) => { loud = volume; try { SOUNDS[name]?.(arg); } catch (e) { console.warn('sound', name, e); } loud = 1; };

  /* ---------- small things that fly ---------- */
  const box = (s) => `<svg viewBox="0 0 20 20" aria-hidden="true">${s}</svg>`, pick = (l) => l[Math.floor(Math.random() * l.length)];
  const BITS = {
    star: (k) => box(`<path d="M10 0l2.600 7.400L20 10l-7.400 2.600L10 20l-2.600-7.400L0 10l7.400-2.600z" fill="${k}" stroke="#3d2216" stroke-width=".7"/>`),
    dot: (k) => box(`<circle cx="10" cy="10" r="7" fill="${k}"/>`), strip: (k) => box(`<rect x="6" y="3" width="8" height="14" rx="2" fill="${k}"/>`),
    puff: () => box('<circle cx="10" cy="10" r="8" fill="#fff1d6" opacity=".75"/>'), drop: () => box('<path d="M10 1c4 6 5.500 8.500 5.500 11.500a5.500 5.500 0 0 1-11 0C4.500 9.500 6 7 10 1z" fill="#8cc7e8"/>'),
  };
  const PARTY = ['#cf4030', '#f4b53f', '#3f8f4f', '#2f72b3', '#fff1d6'], layer = el('div', { class: 'fx', 'aria-hidden': 'true' }); document.body.append(layer);
  const pace = () => (Cozy.settings.speed === 'quick' ? 0.55 : 1);
  const keep = (node, frames, o) => { layer.append(node); const a = node.animate(frames, { fill: 'both', ...o, duration: o.duration * pace(), delay: (o.delay || 0) * pace() }); a.finished.catch(() => {}).then(() => node.remove()); return a; };
  /** Throws n bits from a point on the screen. reach: how far, up: how much higher, fall: how far they drop afterwards. */
  const burst = (at, { n = 10, kind = 'star', colors = PARTY, reach = 70, up: high = 24, fall = 50, size = 15, ms = 850, delay = 0 } = {}) => {
    if (still) return; if (small.matches) n = Math.ceil(n * 0.6); n = Math.min(n, 60 - layer.childElementCount);
    for (let i = 0; i < n; i++) {
      const s = size * (0.7 + Math.random() * 0.6), a = ((i + Math.random() * 0.7) / n) * 2 * Math.PI, far = reach * (0.5 + Math.random() * 0.5), x = Math.cos(a) * far, y = Math.sin(a) * far - high, turn = (Math.random() - 0.5) * 500;
      keep(el('i', { style: `left:${at.x - s / 2}px;top:${at.y - s / 2}px;width:${s}px`, html: BITS[pick([].concat(kind))](pick(colors)) }),
        [{ transform: 'scale(.2)', opacity: 1 }, { transform: `translate(${x * 0.8}px,${y}px) rotate(${turn * 0.6}deg)`, opacity: 1, offset: 0.45, easing: 'ease-in' }, { transform: `translate(${x}px,${y + fall}px) rotate(${turn}deg) scale(.5)`, opacity: 0 }], { duration: ms * (0.8 + Math.random() * 0.4), delay, easing: 'cubic-bezier(.1,.7,.4,1)' });
    }
  };
  const middle = (node) => { const b = node.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width }; };

  /* ---------- the reaction to a number: a big numeral jumps out of the wheel, and the little people react ---------- */
  const T = (x, y, r = 0, s = 1, sy = s) => `translate(${x}%,${y}%) rotate(${r}deg) scale(${s},${sy})`;
  const NUMERAL = {
    // pops out far too small, looks around, falls over
    1: { size: 0.3, ms: 900, frames: [T(0, 40, 0, 0), T(0, -60, 0, 1.2), T(0, -50, 0, 1), T(0, -50, -9), T(0, -50, 9), T(12, -46, 30), T(38, -14, 92), T(38, -14, 88)] },
    // two skips
    2: { size: 0.46, ms: 800, frames: [T(0, 0, 0, 0.2), T(-20, -70, -8), T(-16, 0, 0, 1.15, 0.8), T(14, -70, 8), T(16, 0, 0, 1.15, 0.8), T(16, -8)] },
    // a small waltz
    3: { size: 0.5, ms: 950, frames: [T(0, -10, 0, 0.3), T(-26, -30, -18), T(0, -44, 0, 1.06), T(26, -30, 18), T(0, -44, 0, 1.06), T(-14, -30, -10), T(0, -34)] },
    // marches: four stamps
    4: { size: 0.56, ms: 800, frames: [T(0, -20, 0, 0.5), ...[0, 1, 2, 3].flatMap((i) => [T(0, -44, i % 2 ? 7 : -7), T(0, -16, 0, 1.1, 0.88)]), T(0, -20)] },
    // a cartwheel into a high five
    5: { size: 0.6, ms: 900, frames: [T(-60, 10, -300, 0.3), T(0, -30, 0, 1.1), T(0, -30, 0, 1), T(0, -62, 0, 1.35), T(0, -40, 0, 1.1), T(0, -40)] },
    6: { size: 0.8, ms: 1350, frames: [T(0, 0, -40, 0.1), T(0, -34, 10, 1.35), T(0, -28, -5, 1.05), T(0, -40, 5, 1.2), T(0, -28, -4, 1.1), T(0, -40, 3, 1.2), T(0, -32)] },
  };
  const FIGURE = {
    1: [600, ['rotate(0)', 'rotate(13deg)', 'rotate(13deg)', 'rotate(0)']], 2: [520, ['translateY(0)', 'translateY(-16%)', 'translateY(0)', 'translateY(-16%)', 'translateY(0)']],
    3: [720, ['rotate(0)', 'rotate(-13deg)', 'rotate(13deg)', 'rotate(-13deg)', 'rotate(0)']], 4: [560, ['scaleY(1)', 'scaleY(.84)', 'scaleY(1)', 'scaleY(.84)', 'scaleY(1)', 'scaleY(.84)', 'scaleY(1)', 'scaleY(.84)', 'scaleY(1)']],
    5: [620, ['translateY(0)', 'scale(1.1,.8)', 'translateY(-36%) scale(.95,1.1)', 'translateY(0) scale(1.1,.85)', 'translateY(0)']],
    6: [820, ['translateY(0)', 'scale(1.15,.75)', 'translateY(-52%) rotate(180deg)', 'translateY(0) rotate(360deg)', 'translateY(-20%) rotate(360deg)', 'translateY(0) rotate(360deg)']],
  };
  /** nth: which 6 in a row this is. volume: quieter when a computer spins. */
  const react = (value, { wheel, figures = [], ground, nth = 1, volume = 1 }) => {
    const at = middle(wheel), third = value === 6 && nth === 3;
    play(third ? 'third' : value === 6 && nth === 2 ? 66 : value, undefined, volume);
    if (still) return;
    const { size, ms, frames } = NUMERAL[value], px = at.w * size;
    const face = (cls) => el('b', { class: 'numeral ' + cls, style: `left:${at.x - px / 2}px;top:${at.y - px / 2}px;width:${px}px;font-size:${px}px` }, value);
    if (third) {
      // comes in like a triumph, freezes, cracks in two and falls off the table
      for (const [side, x] of [['left', -70], ['right', 70]]) keep(face('broken ' + side), [{ transform: T(0, 0, -30, 0.1), opacity: 1 }, { transform: T(0, -30, 0, 1.35), offset: 0.16 }, { transform: T(0, -30, 0, 1.3), offset: 0.3, filter: 'grayscale(0)' }, { transform: T(x * 0.05, -30, x * 0.05, 1.3), offset: 0.5, filter: 'grayscale(1)' }, { transform: T(x, 260, x * 1.6, 1.1), opacity: 0.9, filter: 'grayscale(1)', easing: 'ease-in' }], { duration: 2300 });
      wheel.animate([0, -7, 7, -5, 5, 0].map((r) => ({ transform: `rotate(${r}deg)` })), { duration: 420, delay: 500 });
      figures.forEach((f) => f.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-18%)', offset: 0.12 }, { transform: 'translateY(0)', offset: 0.24 }, { transform: 'scale(1.12,.78)', offset: 0.5 }, { transform: 'scale(1.12,.78)', offset: 0.85 }, { transform: 'scale(1)' }], { duration: 2100 * pace() }));
      return;
    }
    if (value === 6) { keep(el('div', { class: 'rays', style: `left:${at.x - at.w}px;top:${at.y - at.w}px;width:${at.w * 2}px` }), [{ transform: 'scale(.2) rotate(0)', opacity: 0 }, { opacity: 0.9, offset: 0.2 }, { opacity: 0.8, offset: 0.7 }, { transform: `scale(1) rotate(${nth === 2 ? 120 : 60}deg)`, opacity: 0 }], { duration: 1400 }); burst(at, { n: nth === 2 ? 26 : 16, kind: ['star', 'strip'], reach: at.w * 0.9, up: 40, fall: 90, ms: 1200 }); }
    if (value === 5) burst(at, { n: 5, reach: at.w * 0.7, delay: 420 });
    if (value === 4 && ground) ground.animate([0, 3, 0, 3, 0, 3, 0, 3, 0].map((y) => ({ transform: `translateY(${y}px)` })), { duration: 560 * pace() });
    if (value === 1) burst(at, { n: 3, kind: 'puff', reach: 26, up: -6, fall: 0, delay: 640, size: 12 });
    const list = frames.map((transform) => ({ transform })); list.push({ transform: list.at(-1).transform, opacity: 1, offset: 0.86 }, { transform: list.at(-1).transform, opacity: 0 });
    list.slice(0, -2).forEach((f, i) => { f.offset = (i / (frames.length - 1)) * 0.74; });
    keep(face('n' + value), list, { duration: ms + 250, easing: 'ease-in-out' });
    const [time, moves] = FIGURE[value];
    figures.forEach((f, i) => f.animate(moves.map((transform) => ({ transform })), { duration: time * pace(), delay: (value === 3 || value === 1 ? 0 : i * 70) * pace(), easing: 'ease-in-out' }));
  };
  window.LudoFX = { play, burst, react, middle, pick, still, layer };
})();
