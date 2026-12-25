/* Decoration only: little tunes, sparks, passers-by, and the reaction to every total. Nothing here decides or waits for anything. */
(function () {
  'use strict';
  const { el } = Cozy, quiet = Cozy.reducedMotion(), small = matchMedia('(max-width:820px)');

  /* ---------- sound: Cozy.sound has fixed names, so the tunes of this game are played here ---------- */
  let ctx, out, loud = 1, still = quiet, hushed = false;
  const audio = () => {
    if (!Cozy.settings.sound || hushed) return null;
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume(); return ctx.state === 'running' ? ctx : null;
  };
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, audio, { capture: true });
  const envelope = (c, t, len, vol) => { const g = c.createGain(); g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.002, vol * loud), t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + len); g.connect(out); return g; };
  /** f: pitch, to: slides there, at: seconds from now. */
  const note = (f, { at = 0, len = 0.2, vol = 0.2, type = 'sine', to } = {}) => { const c = audio(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); o.connect(envelope(c, t, len, vol)); o.start(t); o.stop(t + len + 0.02); };
  /** A puff of filtered noise: dust, bars, applause. */
  const hush = (f, { at = 0, len = 0.15, vol = 0.2, q = 1 } = {}) => {
    const c = audio(); if (!c) return; const t = c.currentTime + at, n = Math.ceil(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), k = c.createBiquadFilter(); s.buffer = b; k.type = 'bandpass'; k.frequency.value = f; k.Q.value = q; s.connect(k).connect(envelope(c, t, len, vol)); s.start(t);
  };
  const bell = (f, at = 0, vol = 0.18, len = 0.9) => { note(f, { at, len, vol }); note(f * 2.76, { at, len: len * 0.4, vol: vol * 0.25 }); note(f * 5.4, { at, len: len * 0.15, vol: vol * 0.12 }); };
  const run = (fs, gap, { type = 'triangle', len = 0.16, vol = 0.16, at = 0 } = {}) => fs.forEach((f, i) => note(f, { at: at + i * gap, len, vol, type }));
  const clap = (at, len, vol) => { for (let i = 0; i < len * 26; i++) hush(1300 + Math.random() * 900, { at: at + Math.random() * len, len: 0.05, vol: vol * (0.5 + Math.random() * 0.5) }); };
  const TUNES = {
    2: () => { note(196, { len: 0.3, vol: 0.2, type: 'triangle' }); note(185, { at: 0.28, len: 0.55, vol: 0.2, type: 'triangle', to: 130 }); },
    3: () => { note(1500, { len: 0.07, vol: 0.1, to: 2100 }); note(1700, { at: 0.12, len: 0.09, vol: 0.1, to: 2400 }); },
    4: () => { for (const at of [0, 0.2]) note(330, { at, len: 0.13, vol: 0.09, type: 'sawtooth', to: 210 }); },
    5: () => { note(220, { len: 0.12, vol: 0.2, type: 'triangle', to: 420 }); note(260, { at: 0.24, len: 0.14, vol: 0.2, type: 'triangle', to: 520 }); },
    6: () => { bell(784, 0, 0.16, 0.3); bell(622, 0.24, 0.18, 0.5); },
    7: () => run([523, 659, 784, 1047], 0.09),
    8: () => run([587, 698, 880, 698, 1175], 0.1, { len: 0.2 }),
    9: () => { run([523, 523, 784], 0.12, { type: 'square', vol: 0.06 }); run([659, 659, 1047], 0.12, { type: 'square', vol: 0.05 }); },
    10: () => { run([392, 523, 659, 784, 1047], 0.09); bell(1047, 0.48, 0.14); },
    11: () => { for (const at of [0, 0.4]) { note(400, { at, len: 0.3, vol: 0.06, to: 1600 }); hush(900, { at: at + 0.3, len: 0.35, vol: 0.4 }); } run([784, 988, 1175], 0.09, { at: 0.75 }); },
    12: () => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => bell(f, i * 0.13, 0.17)); [523, 659, 784, 1047].forEach((f) => note(f, { at: 1, len: 1.2, vol: 0.1, type: 'triangle' })); clap(0.5, 1.4, 0.12); },
    pair: () => { bell(1319, 0, 0.12, 0.4); bell(1319, 0.13, 0.12, 0.6); },
    third: () => { for (let i = 0; i < 4; i++) note(i % 2 ? 1900 : 2300, { at: i * 0.11, len: 0.11, vol: 0.09, type: 'square' }); note(110, { at: 0.62, len: 0.7, vol: 0.4, type: 'triangle', to: 48 }); hush(500, { at: 0.62, len: 0.4, vol: 0.5 }); bell(196, 0.64, 0.14, 1); },
  };
  const tune = (name, volume = 1) => { loud = volume; try { TUNES[name]?.(); } catch (e) { console.warn('tune', name, e); } loud = 1; };

  /* ---------- small things that fly ---------- */
  const D = '#3d2216', box = (b, s) => `<svg viewBox="${b}" aria-hidden="true">${s}</svg>`, pick = (l) => l[Math.floor(Math.random() * l.length)];
  const BITS = {
    spark: (k) => box('0 0 20 20', `<path d="M10 0l2.4 7.6L20 10l-7.6 2.4L10 20l-2.4-7.6L0 10l7.6-2.4z" fill="${k}"/>`),
    leaf: (k) => box('0 0 20 20', `<path d="M10 10C4 11 1 8 2 5s5-2 8 5c-1-6 1-9 4-8s3 6-4 8c6-1 9 1 8 4s-6 3-8-4c1 6-1 9-4 8s-3-6 4-8z" fill="${k}"/>`),
    note: (k) => box('0 0 20 20', `<path d="M7 3l10-2v12a3 2.6 0 1 1-2-2.5V5L9 6.3V16a3 2.6 0 1 1-2-2.5z" fill="${k}" stroke="${D}" stroke-width=".8"/>`),
    lamp: (k) => box('0 0 20 26', `<path d="M4 6h12l2 6-2 8H4l-2-8z" fill="${k}" stroke="${D}" stroke-width="1.2"/><path d="M6 3h8v3H6zM7 20h6v3H7z" fill="${D}"/><circle cx="10" cy="13" r="4" fill="#fff3c4"/>`),
    strip: (k) => box('0 0 20 20', `<rect x="5" y="3" width="9" height="14" rx="1.5" fill="${k}"/>`),
    puff: (k) => box('0 0 20 20', `<circle cx="10" cy="10" r="8" fill="${k}" opacity=".7"/>`),
    coin: () => Art.coin(),
  };
  const PARTY = ['#cf4030', '#f4b53f', '#3f8f4f', '#2f72b3', '#d2659a', '#fff1d6'], layer = el('div', { class: 'fx', 'aria-hidden': 'true' }); document.body.append(layer);
  const pace = () => (Cozy.settings.speed === 'quick' ? 0.6 : 1);
  const keep = (node, frames, options) => { layer.append(node); const a = node.animate(frames, { fill: 'both', ...options, duration: options.duration * pace(), delay: (options.delay || 0) * pace() }); a.finished.catch(() => {}).then(() => node.remove()); return a; };
  /** Throws n bits from a point. reach: how far, up: how much higher they go, fall: how far they drop afterwards. */
  const burst = (at, { n = 10, kind = 'spark', colors = PARTY, reach = 90, up = 30, fall = 60, size = 16, ms = 900, delay = 0, wide = 1 } = {}) => {
    if (still) return; if (small.matches) n = Math.ceil(n * 0.65); n = Math.min(n, 70 - layer.childElementCount);
    for (let i = 0; i < n; i++) {
      const s = size * (0.7 + Math.random() * 0.6), a = ((i + Math.random() * 0.7) / n) * 2 * Math.PI, far = reach * (0.5 + Math.random() * 0.5), x = Math.cos(a) * far * wide, y = Math.sin(a) * far - up, turn = (Math.random() - 0.5) * 500;
      keep(el('i', { style: `left:${at.x - s / 2}px;top:${at.y - s / 2}px;width:${s}px`, html: BITS[pick([].concat(kind))](pick(colors)) }),
        [{ transform: 'scale(.2)', opacity: 1 }, { transform: `translate(${x * 0.8}px,${y}px) rotate(${turn * 0.6}deg)`, opacity: 1, offset: 0.4, easing: 'cubic-bezier(.4,0,.8,.6)' }, { transform: `translate(${x}px,${y + fall}px) rotate(${turn}deg) scale(.7)`, opacity: 0 }], { duration: ms * (0.8 + Math.random() * 0.4), delay, easing: 'cubic-bezier(.1,.7,.4,1)' });
    }
  };
  /** Things that rise gently: music notes, lanterns, smoke. */
  const rise = (area, { n = 6, kind = 'note', colors = PARTY, size = 24, ms = 1500, high = 120 } = {}) => {
    if (still) return; if (small.matches) n = Math.ceil(n * 0.7);
    for (let i = 0; i < n; i++) { const x = area.x + ((i + 0.5) / n - 0.5) * area.w, sway = 14 * (i % 2 ? 1 : -1); keep(el('i', { style: `left:${x - size / 2}px;top:${area.y}px;width:${size}px`, html: BITS[kind](colors[i % colors.length]) }), [{ transform: 'translateY(10px) scale(.3)', opacity: 0 }, { transform: `translate(${sway}px,${-high * 0.35}px) rotate(${sway / 2}deg)`, opacity: 1, offset: 0.3 }, { transform: `translate(${-sway}px,${-high * 0.75}px) rotate(${-sway / 2}deg)`, opacity: 1, offset: 0.75 }, { transform: `translateY(${-high}px)`, opacity: 0 }], { duration: ms, delay: (i * 97) % 380, easing: 'ease-out' }); }
  };
  /** A growing ring. */
  const ring = (at, color = '#f4b53f', size = 200, ms = 600, delay = 0) => { if (!still) keep(el('i', { class: 'ringlet', style: `left:${at.x - size / 2}px;top:${at.y - size / 2}px;width:${size}px;height:${size}px;border-color:${color}` }), [{ transform: 'scale(.15)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { duration: ms, delay, easing: 'ease-out' }); };
  const shake = (node, by = 5, ms = 350) => { if (!still) node.animate([0, -by, by, -by * 0.7, by * 0.5, 0].map((x, i) => ({ transform: `translate(${x}px,${i % 2 ? by * 0.4 : 0}px)` })), { duration: ms }); };

  /* ---------- the passers-by of low totals ---------- */
  const WALK = {
    snail: box('0 0 60 34', `<path d="M4 31c0-4 6-5 12-5h26c4 0 5-4 5-10l5 1c2 6 0 14-8 14z" fill="#e2b98a" stroke="${D}" stroke-width="1.6"/><path d="M48 16l-1-8M52 17l3-8" stroke="${D}" stroke-width="1.6" stroke-linecap="round"/><circle cx="25" cy="17" r="12" fill="#c8683f" stroke="${D}" stroke-width="1.6"/><path d="M25 17c0-3 5-3 5 1s-9 5-9-1 13-7 13 2" fill="none" stroke="#fff1d6" stroke-width="2"/>`),
    mouse: box('0 0 60 34', `<path d="M4 20c-6 8 8 14 14 8" fill="none" stroke="#c98a9a" stroke-width="2.4"/><path d="M12 30c0-11 8-15 18-15 9 0 18 6 24 13-3 3-8 3-12 3z" fill="#9a8f88" stroke="${D}" stroke-width="1.6"/><circle cx="37" cy="13" r="6" fill="#c9b8ae" stroke="${D}" stroke-width="1.6"/><circle cx="45" cy="22" r="1.7" fill="${D}"/><circle cx="54" cy="27" r="2" fill="#d2659a"/>`),
    duck: box('0 0 60 44', `<path d="M8 24c8 2 14 0 18-2 2-3 0-6 1-10a9 9 0 0 1 18 0c0 5-3 7-2 11 1 10-6 16-17 16S8 34 8 24z" fill="#f6c945" stroke="${D}" stroke-width="1.6"/><path d="M44 10l11 3-10 5z" fill="#e07b28" stroke="${D}" stroke-width="1.4"/><circle cx="38" cy="10" r="1.9" fill="${D}"/><path d="M16 28c5 5 12 4 16-1M24 39v4h5M32 38v5h5" fill="none" stroke="#a8620e" stroke-width="2.4" stroke-linecap="round"/>`),
    frog: box('0 0 50 38', `<path d="M4 34c0-10 8-18 21-18s21 8 21 18z" fill="#6fa352" stroke="${D}" stroke-width="1.6"/><circle cx="16" cy="12" r="7" fill="#6fa352" stroke="${D}" stroke-width="1.6"/><circle cx="34" cy="12" r="7" fill="#6fa352" stroke="${D}" stroke-width="1.6"/><circle cx="16" cy="12" r="2.4" fill="${D}"/><circle cx="34" cy="12" r="2.4" fill="${D}"/><path d="M15 24c6 5 14 5 20 0" fill="none" stroke="${D}" stroke-width="2" stroke-linecap="round"/>`),
    cuckoo: box('0 0 50 50', `<path d="M10 40c-2-14 4-28 16-28 9 0 13 7 12 15-1 10-8 16-18 16z" fill="#5f86b0" stroke="${D}" stroke-width="1.6"/><path d="M37 20l12 3-12 6z" fill="#f4b53f" stroke="${D}" stroke-width="1.4"/><circle cx="30" cy="20" r="2.2" fill="${D}"/><path d="M14 28c5 6 11 6 16 2" fill="none" stroke="#dbe8f2" stroke-width="3" stroke-linecap="round"/>`),
  };
  const walk = (who, a, ms, bounce, size) => {
    if (still) return; const w = size || a.w * 0.27, far = a.w + w, hops = 8, node = el('i', { style: `left:${a.x - a.w / 2 - w}px;top:${a.y + a.h * 0.42 - w * 0.55}px;width:${w}px`, html: WALK[who] });
    keep(node, Array.from({ length: hops * 2 + 1 }, (_, i) => ({ transform: `translate(${(far * i) / (hops * 2)}px,${i % 2 ? -bounce : 0}px) rotate(${i % 2 ? -bounce * 0.2 : bounce * 0.15}deg)`, opacity: i === 0 || i === hops * 2 ? 0 : 1 })), { duration: ms });
  };
  const SHOUT = { 2: ['A snail overtakes', 'Tiny steps'], 3: ['Squeak!', 'Mouse steps'], 4: ['Quack!', 'A little waddle'], 5: ['Hop!', 'Boing!'], 6: ['Cuckoo!', 'Right on time'], 7: ['Lucky seven!', 'A lucky one!'], 8: ['Strike up the band!', 'What a tune!'], 9: ['Hang out the flags!', 'Nine! Lovely!'], 10: ['Light the lanterns!', 'Ten! Splendid!'], 11: ['Fireworks!', 'Eleven! Oh!'], 12: ['The whole town cheers!', 'Twelve! Ring the bells!'] };
  const heard = {};
  const flags = (a) => { if (still) return; const n = 9, w = a.w * 1.05; keep(el('i', { style: `left:${a.x - w / 2}px;top:${a.y - a.h * 0.62}px;width:${w}px;transform-origin:50% 0`, html: box('0 0 180 34', '<path d="M0 3Q90 26 180 3" fill="none" stroke="#3d2216" stroke-width="1.6"/>' + Array.from({ length: n }, (_, i) => { const x = (i + 0.5) * (180 / n), y = 3 + 23 * (1 - ((x - 90) / 90) ** 2) * 0.5; return `<path d="M${x - 7} ${y}h14l-7 13z" fill="${PARTY[i % 6]}" stroke="#3d2216" stroke-width=".8"/>`; }).join('')) }), [{ transform: 'translateY(-30px) scaleY(0)', opacity: 0 }, { transform: 'scaleY(1.2)', opacity: 1, offset: 0.2 }, { transform: 'scaleY(.92)', offset: 0.32 }, { transform: 'none', opacity: 1, offset: 0.82 }, { transform: 'translateY(-14px)', opacity: 0 }], { duration: 1900 }); };
  const firework = (at, delay, color, size = 1) => { ring(at, color, 130 * size, 700, delay); burst(at, { n: 14, colors: [color, '#fff1d6'], reach: 105 * size, up: 6, fall: 34, size: 20, ms: 1000, delay }); };
  const REACT = {
    2: (a) => walk('snail', a, 2100, 0.6), 3: (a) => walk('mouse', a, 850, 3), 4: (a) => walk('duck', a, 1700, 5), 5: (a) => walk('frog', a, 1500, 26),
    6: (a) => { if (!still) keep(el('i', { style: `left:${a.x - a.w * 0.12}px;top:${a.y - a.h * 0.42}px;width:${a.w * 0.24}px`, html: WALK.cuckoo }), [0, 1, 0.55, 1, 1, 0].map((k) => ({ transform: `translateY(${-k * a.h * 0.32}px) scale(${0.6 + k * 0.4})`, opacity: k ? 1 : 0 })), { duration: 1300 }); },
    7: (a) => burst(a, { n: 13, kind: 'leaf', colors: ['#4c9a50', '#7ab868', '#2f7d45'], reach: a.w * 0.42, up: 40, fall: 100, size: 28, ms: 1500 }),
    8: (a) => rise({ ...a, y: a.y - a.h * 0.1, w: a.w * 0.9 }, { n: 8, kind: 'note', size: 32, colors: ['#fff1d6', '#f4b53f', '#e88bb2'], high: a.h * 0.75 }),
    9: (a) => { flags(a); burst(a, { n: 8, reach: a.w * 0.4, colors: ['#f4b53f', '#fff1d6'] }); },
    10: (a) => rise({ ...a, y: a.y + a.h * 0.1, w: a.w * 1.05 }, { n: 9, kind: 'lamp', colors: ['#f08a24', '#f4b53f', '#d2659a', '#cf4030'], size: 28, ms: 1900, high: a.h * 1.05 }),
    11: (a) => { firework({ x: a.x - a.w * 0.36, y: a.y - a.h * 0.45 }, 0, '#f4b53f'); firework({ x: a.x + a.w * 0.36, y: a.y - a.h * 0.5 }, 380, '#e88bb2'); },
    12: (a) => {
      [[-0.42, -0.4, 0, '#f4b53f'], [0.42, -0.45, 260, '#e88bb2'], [0, -0.75, 560, '#8fd0e0'], [-0.3, -0.7, 900, '#cf4030'], [0.32, -0.7, 1100, '#7ab868']].forEach(([x, y, d, k]) => firework({ x: a.x + a.w * x, y: a.y + a.h * y }, d, k, 1.25));
      burst(a, { n: 22, kind: 'strip', reach: a.w * 0.62, up: 60, fall: 190, size: 17, ms: 2000 }); const town = document.getElementById('town'); town.classList.add('cheer'); setTimeout(() => town.classList.remove('cheer'), 2200 * pace());
    },
  };
  /** Around the wheels: { x, y, w, h } with the middle at x, y. */
  const area = (node) => { const b = node.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height }; };
  /** A short cheer above a node. */
  const shout = (node, text, cls = '', ms = 1500) => { const s = el('div', { class: 'shout ' + cls }, text), a = area(node); layer.append(s); s.style.left = `${a.x}px`; s.style.top = `${a.y - a.h * 0.56}px`; const life = ms * pace(); if (!still) s.animate([{ transform: 'translate(-50%,-30%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-100%) scale(1.12)', opacity: 1, offset: 0.14 }, { transform: 'translate(-50%,-100%)', opacity: 1, offset: 0.22 }, { transform: 'translate(-50%,-105%)', opacity: 1, offset: 0.8 }, { transform: 'translate(-50%,-150%)', opacity: 0 }], { duration: life, fill: 'both' }); setTimeout(() => s.remove(), life); };
  /** The reaction to a spin. pairs: how many pairs in a row so far, 0 without one. mine: somebody at this device spun. */
  const react = (node, total, pairs, mine) => {
    const a = area(node), vol = mine ? 1 : 0.4; layer.querySelectorAll('.shout').forEach((s) => s.remove());
    if (pairs === 3) { tune('third', vol); shout(node, 'Third pair!', 'bad', 2200); if (!still) { const bars = el('i', { class: 'barrier', style: `left:${a.x - a.w * 0.56}px;top:${a.y - a.h * 0.62}px;width:${a.w * 1.12}px;height:${a.h * 1.24}px` }); keep(bars, [{ transform: 'translateY(-130%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1, offset: 0.3, easing: 'ease-out' }, { transform: 'translateY(-4%)', offset: 0.36 }, { transform: 'none', opacity: 1, offset: 0.84 }, { transform: 'translateY(-130%)', opacity: 0 }], { duration: 2100, easing: 'cubic-bezier(.7,0,1,.6)' }); setTimeout(() => { shake(document.getElementById('town'), 7, 420); burst({ x: a.x, y: a.y + a.h * 0.55 }, { n: 12, kind: 'puff', colors: ['#c9b49a', '#a08a70'], reach: a.w * 0.5, wide: 1.3, up: 10, fall: 10, size: 24, ms: 700 }); }, 620 * pace()); } return; }
    tune(total, vol); REACT[total]?.(a); const turn = (heard[total] = (heard[total] || 0) + 1), text = SHOUT[total][turn % 2];
    if (!pairs) return shout(node, text, total > 9 ? 'big' : '');
    setTimeout(() => tune('pair', vol), 260); shout(node, pairs === 2 ? 'Two pairs! Careful now' : `A pair! ${text}`, pairs === 2 ? 'bad' : 'big', 1900);
    ring(a, '#fff1d6', a.w * 1.1, 700); ring(a, '#f4b53f', a.w * 0.8, 700, 140); burst(a, { n: 10, colors: ['#f4b53f', '#fff1d6'], reach: a.w * 0.3 });
    if (!still) node.querySelectorAll('.wheel').forEach((w, i) => w.animate([{ transform: 'none' }, { transform: `translateX(${i ? 14 : -14}px)`, offset: 0.35 }, { transform: `translateX(${i ? -9 : 9}px) rotate(${i ? -5 : 5}deg)`, offset: 0.6 }, { transform: 'none' }], { duration: 520 * pace(), easing: 'ease-in-out' }));
  };

  /* ---------- the big moments. Each has its own look and sound; `at` and `node` are where it happens ---------- */
  Object.assign(TUNES, {
    buy: () => { hush(220, { len: 0.12, vol: 0.6 }); note(120, { len: 0.14, vol: 0.35, type: 'triangle', to: 60 }); bell(1568, 0.16, 0.1, 0.4); bell(2093, 0.25, 0.1, 0.6); },
    rent: () => run([988, 784, 659], 0.07, { len: 0.1, vol: 0.1 }), ouch: () => { run([784, 622, 494, 370], 0.11, { len: 0.2, vol: 0.13 }); note(98, { at: 0.42, len: 0.5, vol: 0.35, type: 'triangle', to: 55 }); },
    knock: () => { hush(1700, { len: 0.04, vol: 0.45 }); note(340, { len: 0.06, vol: 0.25, type: 'triangle', to: 220 }); }, inn: () => { run([523, 659, 784, 1047, 1319], 0.08, { vol: 0.14 }); bell(1568, 0.42, 0.12); },
    set: () => { [659, 784, 988, 1319].forEach((f, i) => bell(f, i * 0.1, 0.15)); run([330, 392, 494], 0.1, { vol: 0.1 }); }, paper: () => { hush(3200, { len: 0.09, vol: 0.25 }); hush(2300, { at: 0.12, len: 0.14, vol: 0.2 }); },
    gavel: () => { for (const at of [0, 0.17]) { note(210, { at, len: 0.09, vol: 0.4, type: 'triangle', to: 120 }); hush(900, { at, len: 0.05, vol: 0.3 }); } }, sold: () => { note(190, { len: 0.13, vol: 0.5, type: 'triangle', to: 90 }); hush(700, { len: 0.09, vol: 0.5 }); clap(0.15, 0.7, 0.1); },
    swap: () => { hush(1400, { len: 0.3, vol: 0.14, q: 0.6 }); run([392, 523], 0.12, { at: 0.2, vol: 0.14 }); run([523, 659, 784], 0.12, { at: 0.44, vol: 0.12 }); }, gate: () => { bell(1047, 0, 0.14); bell(784, 0.16, 0.14); bell(1319, 0.32, 0.12); },
    lock: () => { for (let i = 0; i < 3; i++) note(i % 2 ? 1900 : 2300, { at: i * 0.09, len: 0.09, vol: 0.07, type: 'square' }); }, clang: () => { note(185, { len: 0.6, vol: 0.28, type: 'triangle', to: 140 }); bell(311, 0, 0.12, 0.8); hush(2600, { len: 0.12, vol: 0.3 }); }, key: () => { for (let i = 0; i < 4; i++) bell(2300 + i * 260, i * 0.06, 0.05, 0.2); run([523, 659, 880], 0.09, { at: 0.26, vol: 0.13 }); },
    broke: () => { [392, 370, 349, 262].forEach((f, i) => note(f, { at: i * 0.27, len: i === 3 ? 1.1 : 0.27, vol: 0.18, type: 'triangle', to: i === 3 ? 200 : undefined })); }, tidy: () => bell(1760, 0, 0.05, 0.3),
  });
  const GAVEL = box('0 0 60 60', `<path d="M27 27L54 54" stroke="#8a5230" stroke-width="7" stroke-linecap="round"/><g transform="rotate(-45 22 22)"><rect x="8" y="12" width="28" height="20" rx="3" fill="#a9653a" stroke="${D}" stroke-width="2"/><rect x="4" y="10" width="7" height="24" rx="2.5" fill="#f4b53f" stroke="${D}" stroke-width="1.6"/><rect x="33" y="10" width="7" height="24" rx="2.5" fill="#f4b53f" stroke="${D}" stroke-width="1.6"/></g>`);
  /** A stamp that slams onto the card and stays there. */
  const stamp = (card, text, hex) => { if (!card?.classList.contains('deed')) return; const s = el('span', { class: 'stamp', style: `--c:${hex}` }, text); card.append(s); if (!still) s.animate([{ transform: 'rotate(-24deg) scale(3.2)', opacity: 0 }, { transform: 'rotate(-12deg) scale(.92)', opacity: 1, offset: 0.7 }, { transform: 'rotate(-12deg)', opacity: 1 }], { duration: 300 * pace(), easing: 'cubic-bezier(.6,0,1,.6)' }); };
  /** A small copy of a card or tile travels from one place to another. */
  const send = (html, from, to, { size = 40, ms = 620, delay = 0, lift = 60 } = {}) => { if (still) return; const a = area(from), b = area(to), dx = b.x - a.x, dy = b.y - a.y; keep(el('i', { class: 'tile', style: `left:${a.x - size / 2}px;top:${a.y - size / 2}px;width:${size}px`, html }), [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: 0.18 }, { transform: `translate(${dx / 2}px,${dy / 2 - lift}px) scale(1.2) rotate(8deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${dx}px,${dy}px) scale(.4)`, opacity: 0.4 }], { duration: ms, delay, easing: 'ease-in-out' }); };
  const gavel = (node) => { if (still) return; const a = area(node), w = Math.max(54, a.w * 0.24); keep(el('i', { style: `left:${a.x + a.w * 0.3}px;top:${a.y - a.h * 0.5 - w * 0.5}px;width:${w}px;transform-origin:88% 88%`, html: GAVEL }), [[50, 0], [50, 1], [-6, 1], [38, 1], [-6, 1], [8, 1], [10, 0]].map(([r, o]) => ({ transform: `rotate(${r}deg)`, opacity: o })), { duration: 900 }); };
  const puff = (at, n = 6, size = 16) => burst(at, { n, kind: 'puff', colors: ['#e8d8bd', '#c9b49a'], reach: 26, up: 6, fall: -4, size, ms: 520 });

  /* ---------- the town lives: smoke, a cat on the roofs, fireflies, a window here and there ---------- */
  const CAT = box('0 0 50 34', '<path d="M6 30c-6-8-4-18 2-20 0 6 0 10 6 11h18V9l4 4h5l4-4v10c0 4-3 6-6 7v6h-4v-6H20v6h-4v-7c-3 0-4 2-4 5z" fill="#2c1d18"/><circle cx="37" cy="17" r="1.1" fill="#ffd97e"/><circle cx="42" cy="17" r="1.1" fill="#ffd97e"/>');
  const BIRDS = box('0 0 90 40', ['M4 14q7-8 12 0q6-8 12 0', 'M34 26q6-7 10 0q5-7 10 0', 'M56 10q6-7 10 0q5-7 10 0'].map((d) => `<path d="${d}" fill="none" stroke="#3d2216" stroke-width="2.6" stroke-linecap="round"/>`).join(''));
  const alive = (ring, skyline, cells) => {
    const life = el('div', { class: 'life', 'aria-hidden': 'true' }, el('i', { class: 'cloud' }), Array.from({ length: 9 }, (_, i) => el('i', { class: 'fly', style: `left:${8 + ((i * 37) % 84)}%;top:${14 + ((i * 53) % 74)}%;--d:${-i * 1.7}s;--s:${5 + (i % 4)}s` }))); ring.append(life); if (quiet) return;
    skyline.append(...[[9.5, 6], [39, 2], [76, 5]].map(([x, y], i) => el('i', { class: 'smoke', style: `left:${x}%;top:${y}%;--d:${-i * 1.3}s` }, el('b'), el('b'), el('b')))); const cat = el('i', { class: 'cat', html: CAT }), birds = el('i', { class: 'birds', html: BIRDS }); skyline.append(cat); life.append(birds);
    let n = 0; setInterval(() => {
      if (document.hidden || still) return; n++; const pane = pick([...skyline.querySelectorAll('.pane')]); pane?.classList.toggle('off'); const c = pick(cells); c.classList.add('stir'); setTimeout(() => c.classList.remove('stir'), 1000);
      if (n % 9 === 3) cat.animate([{ transform: 'translateX(-40%) scaleX(1)', opacity: 0 }, { transform: 'translateX(20%)', opacity: 1, offset: 0.06 }, { transform: 'translateX(620%)', opacity: 1, offset: 0.94 }, { transform: 'translateX(680%)', opacity: 0 }], { duration: 11000 }); if (n % 11 === 6) birds.animate([{ transform: 'translate(0,0)', opacity: 0 }, { opacity: 0.6, offset: 0.1 }, { opacity: 0.6, offset: 0.9 }, { transform: 'translate(900%,-160%)', opacity: 0 }], { duration: 9000 });
    }, 2600);
  };

  window.Fx = { quiet, small, note, hush, bell, run, clap, tune, TUNES, burst, rise, ring, shake, shout, react, firework, area, keep, layer, pace, box, PARTY, stamp, send, gavel, puff, alive, calm: (on) => { still = quiet || on; hushed = on; } };
})();
