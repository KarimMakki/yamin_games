/* Honeycomb Isle, the stage: everything that moves or sounds. It knows the island's geometry but nothing about turns.
   Every wait and every flight here can be hurried: a tap on the wheels or the message jumps to the end of the current move. */
(function () {
  'use strict';
  const A = IsleArt, S = A.S, VB = [-535, -482, 1070, 964], { hexes: H, verts: V, edges: E } = IsleRules.map, el = Cozy.el;
  const $ = (id) => document.getElementById(id), tray = $('tray'), sky = $('sky');

  /* ---------- time ---------- */
  let hurry = false; const running = new Set();
  /** Nothing to animate: reduced motion, a hidden page (which would freeze half way), or the player tapped to go on. */
  const still = () => hurry || document.hidden || Cozy.reducedMotion();
  const track = (start) => new Promise((done) => { const end = () => { if (running.delete(end)) { stop?.(); done(); } }; running.add(end); const stop = start(end); });
  /** Waits even with reduced motion, because people still need time to read. */
  const rest = (ms) => (hurry || document.hidden ? Promise.resolve() : track((end) => { const t = setTimeout(end, Cozy.ms(ms)); return () => clearTimeout(t); }));
  const hurryUp = () => { hurry = true; [...running].forEach((end) => end()); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) [...running].forEach((end) => end()); });
  /** Plays a Web Animation to its end, or skips it. */
  const anim = (n, frames, options) => (still() || !n ? Promise.resolve() : track((end) => { const a = n.animate(frames, { ...options, duration: Cozy.ms(options.duration), delay: Cozy.ms(options.delay || 0) }); a.finished.then(end, end); return () => { if (options.fill === 'forwards') a.finish(); else a.cancel(); }; }));
  const tween = (ms, step) => (still() ? (step(1), Promise.resolve()) : track((end) => {
    const t0 = performance.now(), time = Cozy.ms(ms); let raf; const f = (t) => { const p = Math.min(1, Math.max(0, (t - t0) / time)); step(p); if (p < 1) raf = requestAnimationFrame(f); else end(); };
    raf = requestAnimationFrame(f); return () => { cancelAnimationFrame(raf); step(1); };
  }));

  /* ---------- sound: a small harp and drum of its own ---------- */
  let ac; const HARP = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
  const tone = (f, { at = 0, len = 0.6, vol = 0.12, type = 'sine', to } = {}) => {
    if (!Cozy.settings.sound || document.hidden) return;
    try {
      ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume(); if (ac.state !== 'running') return;
      const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.02);
    } catch { /* no sound is fine */ }
  };
  const pluck = (i, at = 0) => { const f = 392 * 2 ** (HARP[Math.min(Math.max(0, i), HARP.length - 1)] / 12); tone(f, { at }); tone(f * 2, { at, len: 0.35, vol: 0.045 }); tone(f * 3.01, { at, len: 0.18, vol: 0.022 }); };
  const run = (notes, gap = 0.07) => notes.forEach((n, i) => pluck(n, i * gap));
  const SOUND = {
    knock: () => { tone(210, { len: 0.09, vol: 0.22, type: 'triangle', to: 120 }); tone(900, { len: 0.03, vol: 0.05 }); },
    raise: () => { tone(160, { len: 0.28, vol: 0.18, type: 'triangle', to: 320 }); run([2, 5], 0.09); },
    grand: () => { tone(110, { len: 0.5, vol: 0.2, type: 'triangle', to: 220 }); run([0, 2, 4, 5, 7, 9], 0.06); },
    swap: () => { pluck(4); pluck(6, 0.09); }, coin: () => { tone(1320, { len: 0.16, vol: 0.06 }); tone(1760, { at: 0.07, len: 0.3, vol: 0.06 }); },
    sneak: () => { [330, 311, 294, 262].forEach((f, i) => tone(f, { at: i * 0.11, len: 0.12, vol: 0.1, type: 'triangle' })); },
    drum: () => { [0, 0.2, 0.36, 0.48].forEach((t, i) => tone(82, { at: t, len: 0.26, vol: 0.2 + i * 0.03, type: 'triangle', to: 48 })); tone(196, { at: 0.66, len: 0.7, vol: 0.13, type: 'sawtooth', to: 92 }); },
    shrug: () => { tone(330, { len: 0.16, vol: 0.09, type: 'triangle' }); tone(262, { at: 0.17, len: 0.3, vol: 0.09, type: 'triangle', to: 220 }); },
    cheer: () => run([2, 4, 5]), feast: () => run([0, 2, 4, 5, 7, 9, 10], 0.055), rare: () => { run([0, 4, 7, 5, 9, 12], 0.09); tone(1568, { at: 0.6, len: 1, vol: 0.05 }); },
    crown: () => { run([0, 3, 5], 0.1); run([5, 8, 10], 0.1); }, turn: () => run([3, 5], 0.12), peek: () => tone(620, { len: 0.07, vol: 0.06, type: 'triangle', to: 820 }),
  };
  const sound = (name) => SOUND[name]();

  /* ---------- places ---------- */
  const onScreen = (x, y) => { const b = tray.getBoundingClientRect(); return [b.left + ((x - VB[0]) / VB[2]) * b.width, b.top + ((y - VB[1]) / VB[3]) * b.height]; };
  const middle = (n) => { const b = n.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  const unit = () => tray.clientWidth / VB[2];
  const pct = (x, y) => `left:${((x - VB[0]) / VB[2]) * 100}%;top:${((y - VB[1]) / VB[3]) * 100}%`;
  const BANK = [447, 396], bankSpot = () => onScreen(BANK[0], BANK[1] - 26);

  /* ---------- flying cards ---------- */
  const chip = (res, cls = 'fly') => el('div', res == null ? { class: cls + ' back' } : { class: cls, style: `--c:${A.TINT[res]}`, html: A.icon(res) });
  /** One card along an arc. path: 'arc', 'sneak' (low and wobbly) or 'straight'. */
  const fly = async ({ from, to, res = null, delay = 0, time = 720, land, path = 'arc', size = 1 }) => {
    if (still()) { land?.(); return; }
    const n = chip(res); n.style.opacity = 0; sky.append(n);
    const [x, y] = from, [u, w] = to, d = Math.hypot(u - x, w - y), lift = Math.min(150, 40 + d * 0.22), at = (a, b, k, r = 0) => `translate(${a}px,${b}px) rotate(${r}deg) scale(${k * size})`;
    const frames = path === 'sneak' ? [0, 0.2, 0.4, 0.6, 0.8, 1].map((p, i) => ({ transform: at(x + (u - x) * p, y + (w - y) * p + (i % 2 ? 14 : -8), 0.9, i % 2 ? 9 : -9), opacity: 1 }))
      : path === 'straight' ? [{ transform: at(x, y, 0.7), opacity: 0 }, { transform: at(x, y, 1), opacity: 1, offset: 0.12 }, { transform: at(u, w, 0.9), opacity: 1 }]
      : [{ transform: at(x, y, 0.4), opacity: 0 }, { transform: at(x, y - 30, 1.22), opacity: 1, offset: 0.2, easing: 'cubic-bezier(.5,0,.6,1)' }, { transform: at((x + u) / 2, Math.min(y, w) - lift * 0.4 + Math.abs(y - w) * 0.35, 1.1), opacity: 1, offset: 0.6, easing: 'cubic-bezier(.4,0,.9,.7)' }, { transform: at(u, w, 0.72), opacity: 1 }];
    await anim(n, frames, { duration: time, delay, fill: 'backwards' }); n.remove(); land?.();
  };
  /** Bits thrown from a point: honey drops, dust or stars. */
  const burst = ([x, y], { n = 9, cls = 'spark', far = 90, time = 850, up = 14 } = {}) => {
    if (still()) return; const u = unit();
    for (let i = 0; i < n; i++) {
      const b = el('i', { class: cls }), a = (i / n) * 6.28 + 0.3, r = far * (0.75 + (i % 3) * 0.25) * u, p = (k, dy) => `translate(${x + Math.cos(a) * r * k}px,${y + Math.sin(a) * r * k * 0.8 + dy}px)`; sky.append(b);
      anim(b, [{ transform: p(0, 0) + ' scale(.2)', opacity: 1 }, { transform: p(1, -up * u) + ' scale(1.1)', opacity: 1, offset: 0.55 }, { transform: p(1.15, up * u) + ' scale(.3)', opacity: 0 }], { duration: time, easing: 'cubic-bezier(.2,.7,.4,1)' }).then(() => b.remove());
    }
  };

  /* ---------- things that live on the island ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const pictureAt = (x, y, [a, b, w, h], body, cls, extra = '') => { const n = document.createElementNS(NS, 'svg'); n.setAttribute('viewBox', `${a} ${b} ${w} ${h}`); n.setAttribute('class', cls); n.style.cssText = `${pct(x + a, y + b)};width:${(w / VB[2]) * 100}%;${extra}`; n.innerHTML = body; return n; };
  /** Sheep, bees, trees and mill sails: small pictures the browser can move without redrawing the island. */
  const animals = (alive) => $('fauna').replaceChildren(...alive.map((a) => { const [x, y, w, h] = a.box, k = a.k; const n = pictureAt(a.x, a.y, [x * k, y * k, w * k, h * k], `<g transform="scale(${k * a.flip} ${k})">${a.body}</g>`, 'live ' + a.kind, `--d:${(-a.delay * 9).toFixed(1)}s`); n.dataset.hex = a.hex; return n; }));
  /** Puffs above every home. */
  const smoke = (towns) => {
    const box = $('smoke');
    towns.forEach((t, v) => {
      const key = t ? (t.city ? 'c' : 's') : '', old = box.querySelector(`[data-v="${v}"]`); if ((old?.dataset.key || '') === key) return; old?.remove(); if (!t) return;
      const n = el('div', { class: 'puffs', style: `${pct(V[v].x * S + (t.city ? 12 : 9), V[v].y * S - (t.city ? 34 : 27))};--d:${-(v % 7) * 0.7}s`, 'data-v': v, 'data-key': key }, el('i'), el('i')); box.append(n);
    });
  };

  /* ---------- words and guests for the big moments ---------- */
  const centre = () => { const b = tray.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height, top: b.top, bottom: b.bottom, left: b.left }; };
  /** A few words that pop up over the island and leave by themselves. */
  const banner = async (html, { cls = '', time = 900, y = 0.2 } = {}) => {
    if (hurry || document.hidden) return; const c = centre(), n = el('div', { class: 'banner ' + cls, html }); n.style.cssText = `left:${c.x}px;top:${c.top + c.h * y}px`; sky.append(n);
    if (Cozy.reducedMotion()) { await rest(time); n.remove(); return; }
    await anim(n, [{ transform: 'translate(-50%,-50%) scale(.3) rotate(-6deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.1) rotate(1deg)', opacity: 1, offset: 0.16 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.26 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.84 }, { transform: 'translate(-50%,-62%) scale(.94)', opacity: 0 }], { duration: time }); n.remove();
  };
  const guest = (who, box, width, cls = '') => { const n = document.createElementNS(NS, 'svg'); n.setAttribute('viewBox', box); n.setAttribute('class', 'guest ' + cls); n.style.width = `${width * unit()}px`; n.innerHTML = A.CAST[who]; return n; };
  const clip = (...kids) => { const b = tray.getBoundingClientRect(), n = el('div', { class: 'frame', style: `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px` }, kids); sky.append(n); return n; };
  const choose = (list, k) => list[Math.abs(k) % list.length];
  /** kind: small, big, rare, empty, seven. k varies the act from turn to turn. */
  const react = async (kind, { k = 0, lit = [], value } = {}) => {
    if (hurry || document.hidden) return;
    const points = lit.map((h) => onScreen(H[h].x * S, H[h].y * S));
    if (kind === 'small') {
      sound('cheer'); points.forEach((p) => burst(p, { n: 7 }));
      if (k % 3 === 0 && points[0] && !still()) { const b = guest('bee', '-60 -80 120 130', 70, 'bee'), f = clip(b), [x, y] = points[0], c = centre(), at = (dx, dy, r) => `translate(${x - c.left + dx * unit()}px,${y - c.top + dy * unit()}px) translate(-50%,-50%) rotate(${r}deg)`; anim(b, [{ transform: at(160, -200, 8), opacity: 0 }, { transform: at(70, -90, -10), opacity: 1, offset: 0.25 }, { transform: at(-60, -70, 12), offset: 0.5 }, { transform: at(-20, -110, -8), offset: 0.7, opacity: 1 }, { transform: at(-220, -260, 4), opacity: 0 }], { duration: 1300, easing: 'ease-in-out' }).then(() => f.remove()); }
      return rest(380);
    }
    if (kind === 'big') {
      sound('feast'); points.forEach((p) => burst(p, { n: 14, far: 130, time: 1100 }));
      const rays = el('div', { class: 'rays' }), f = clip(rays); anim(rays, [{ opacity: 0, transform: 'rotate(0) scale(.7)' }, { opacity: 0.55, offset: 0.25 }, { opacity: 0.4, offset: 0.7 }, { opacity: 0, transform: 'rotate(38deg) scale(1.1)' }], { duration: 1500 }).then(() => f.remove());
      const c = centre(); if (!still()) for (let i = 0; i < 18; i++) { const d = el('i', { class: 'spark' }), x = c.left + ((i * 0.618) % 1) * c.w; sky.append(d); anim(d, [{ transform: `translate(${x}px,${c.top - 10}px)`, opacity: 1 }, { transform: `translate(${x + (i % 2 ? 26 : -26)}px,${c.top + c.h * (0.55 + (i % 4) * 0.12)}px) rotate(200deg)`, opacity: 0 }], { duration: 1000 + (i % 5) * 120, delay: i * 30, easing: 'cubic-bezier(.4,0,.8,1)', fill: 'backwards' }).then(() => d.remove()); }
      return banner(choose(['A golden harvest!', 'Baskets overflowing!', 'The whole isle is humming!', 'What a day for the farms!'], k), { cls: 'gold', time: 1150 });
    }
    if (kind === 'rare') {
      sound('rare'); const c = centre(), holes = points.map(([x, y]) => `radial-gradient(circle at ${x - c.left}px ${y - c.top}px,#000 ${95 * unit()}px,transparent ${125 * unit()}px)`).join(','), dark = el('div', { class: 'dusk', style: `-webkit-mask:${holes},linear-gradient(#000,#000);-webkit-mask-composite:xor;mask:${holes},linear-gradient(#000,#000);mask-composite:exclude` }), f = clip(dark);
      if (points.length > 1) dark.style.opacity = 0.75; anim(dark, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 1650 }).then(() => f.remove()); if (still()) f.remove();
      points.forEach((p) => { burst(p, { n: 16, cls: 'star', far: 150, time: 1400 }); }); return banner(`A rare ${value}!<small>Only 1 spin in 36</small>`, { cls: 'night', time: 1600, y: points.some((p) => p[1] < c.top + c.h * 0.42) ? 0.72 : 0.2 });
    }
    if (kind === 'empty') {
      sound('shrug'); const line = choose(['Nothing grew.', 'Not a crumb.', 'Even the bees shrug.', 'Baaad luck.', 'All quiet on the isle.'], k), odd = k % 4 === 3, b = odd ? guest('weed', '-46 -46 92 92', 120) : guest('shrug', '-68 -112 136 128', 190, 'shrugger'), f = clip(b), c = centre();
      if (still()) { f.remove(); return banner(line, { time: 900, y: 0.5 }); }
      if (odd) { b.style.top = `${c.h * 0.72}px`; anim(b, [{ transform: 'translateX(-30%) rotate(0)' }, { transform: `translate(${c.w * 0.3}px,-46px) rotate(260deg)`, offset: 0.3 }, { transform: `translate(${c.w * 0.5}px,0) rotate(420deg)`, offset: 0.5 }, { transform: `translate(${c.w * 0.8}px,-34px) rotate(660deg)`, offset: 0.75 }, { transform: `translate(${c.w * 1.1}px,0) rotate(900deg)` }], { duration: 1500 }).then(() => f.remove()); }
      else { b.style.left = '50%'; b.style.bottom = '0'; anim(b, [{ transform: 'translate(-50%,105%)' }, { transform: 'translate(-50%,-14%)', offset: 0.22, easing: 'ease-out' }, { transform: 'translate(-50%,-7%)', offset: 0.3 }, { transform: 'translate(-50%,-7%)', offset: 0.8 }, { transform: 'translate(-50%,105%)' }], { duration: 1300 }).then(() => f.remove()); }
      return banner(line, { time: 1150, y: 0.45 });
    }
    if (kind === 'seven') {
      sound('drum'); const b = guest('fox', '-120 -230 240 250', 430, 'villain'), dark = el('div', { class: 'dusk full' }), f = clip(dark, b); if (still()) { f.remove(); return banner('7! The Fox is awake', { cls: 'fierce', time: 1000 }); }
      b.style.left = '50%'; b.style.bottom = '-2%'; tray.classList.remove('shake'); void tray.offsetWidth; tray.classList.add('shake'); setTimeout(() => tray.classList.remove('shake'), 700);
      anim(dark, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.78 }, { opacity: 0 }], { duration: 1700 });
      anim(b, [{ transform: 'translate(-50%,108%) scale(.9)' }, { transform: 'translate(-50%,56%)', offset: 0.24, easing: 'ease-out' }, { transform: 'translate(-50%,58%)', offset: 0.4 }, { transform: 'translate(-50%,-2%) scale(1.06)', offset: 0.55, easing: 'cubic-bezier(.3,1.5,.5,1)' }, { transform: 'translate(-50%,0)', offset: 0.8 }, { transform: 'translate(-50%,110%)' }], { duration: 1700 }).then(() => f.remove());
      return banner(choose(['7! The Fox is awake', '7! Hide the hens', '7! Here comes trouble'], k), { cls: 'fierce', time: 1550, y: 0.17 });
    }
  };

  window.IsleStage = { S, VB, tray, sky, still, rest, fresh: () => { hurry = false; }, hurryUp, get hurried() { return hurry; }, anim, tween, tone, pluck, run, sound, onScreen, middle, unit, pct, BANK, bankSpot, chip, fly, burst, pictureAt, animals, smoke, banner, react, centre, clip, guest };
})();
