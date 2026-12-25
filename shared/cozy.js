/* Shared toolkit. Classic script on purpose: games must open by double-clicking index.html. See ../CLAUDE.md. */
(function () {
  'use strict';
  const BASE = new URL('..', document.currentScript.src).href;
  const Cozy = (window.Cozy = window.Cozy || {});

  /* ---------- helpers ---------- */
  const el = (Cozy.el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'html') n.innerHTML = v; // trusted, author-written markup only
      else if (k === 'style') n.style.cssText = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...kids.flat().filter((k) => k != null));
    return n;
  });
  Cozy.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  Cozy.reducedMotion = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
  /** Fair integer in 0..n-1. */
  Cozy.randomInt = (n) => {
    const limit = Math.floor(2 ** 32 / n) * n, buf = new Uint32Array(1);
    do crypto.getRandomValues(buf); while (buf[0] >= limit);
    return buf[0] % n;
  };
  Cozy.pick = (list) => list[Cozy.randomInt(list.length)];
  Cozy.store = {
    get(key, fallback = null) { try { const v = localStorage.getItem('cozy:' + key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem('cozy:' + key, JSON.stringify(value)); } catch { /* private mode */ } },
    remove(key) { try { localStorage.removeItem('cozy:' + key); } catch { /* private mode */ } },
  };
  const settings = (Cozy.settings = Object.assign({ sound: true, speed: 'cozy' }, Cozy.store.get('settings', {})));
  const saveSettings = () => Cozy.store.set('settings', settings);
  /** Scale an animation time by the player's chosen speed. Cozy is deliberately unhurried: the user wants to follow every step. */
  Cozy.ms = (t) => t * (settings.speed === 'quick' ? 0.45 : 1.4);

  /* ---------- players ---------- */
  const star = 'M12 2l3 6.6 7.2.8-5.4 4.8 1.6 7.1L12 17.6l-6.4 3.7 1.6-7.1L1.8 9.4 9 8.6z';
  Cozy.COLORS = {
    red: { name: 'Red', hex: '#cf4030', symbol: 'M12 21C5 15.5 2 12 2 8a5 5 0 0 1 10-1.5A5 5 0 0 1 22 8c0 4-3 7.5-10 13z' },
    yellow: { name: 'Yellow', hex: '#eeae25', symbol: star },
    green: { name: 'Green', hex: '#3f8f4f', symbol: 'M21 3C9 3 3 8 3 15c0 1.5.3 3 1 4.5C7 14 11 10.5 16 9c-4 2.5-7.5 6-9.5 11.5C15 22 21 16 21 3z' },
    blue: { name: 'Blue', hex: '#2f72b3', symbol: 'M12 2c4.5 6 7 9.5 7 13a7 7 0 0 1-14 0c0-3.5 2.5-7 7-13z' },
    purple: { name: 'Purple', hex: '#7f4fa5', symbol: 'M15 2a10 10 0 1 0 7 14A9 9 0 0 1 15 2z' },
    charcoal: { name: 'Charcoal', hex: '#40383a', symbol: 'M12 2l9 10-9 10L3 12z' },
    // seven and eight are for games with phones
    pink: { name: 'Pink', hex: '#e97fa9', symbol: 'M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 2a4 4 0 0 1 3.4 6.1A4 4 0 1 1 18 15.6 4 4 0 1 1 12 18a4 4 0 1 1-6-2.4A4 4 0 1 1 8.600 8.100 4 4 0 0 1 12 2z' },
    teal: { name: 'Teal', hex: '#2fb0ab', symbol: 'M3 9c3-4 6-4 9 0s6 4 9 0v5c-3 4-6 4-9 0s-6-4-9 0z' },
  };
  Cozy.symbol = (color) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${Cozy.COLORS[color].symbol}"/></svg>`;
  Cozy.token = (color) => el('span', { class: 'token', style: `--c:${Cozy.COLORS[color].hex}`, html: Cozy.symbol(color) });
  /** Player list. Returns { el, active(id), score(id, text) }. */
  Cozy.playerList = (players) => {
    const rows = new Map();
    const list = el('ul', { class: 'players', 'data-n': players.length });
    for (const p of players) {
      const score = el('span', { class: 'score' });
      const row = el('li', { 'aria-label': p.name }, Cozy.token(p.color), el('span', { class: 'name' }, p.name), score);
      rows.set(p.id, { row, score });
      list.append(row);
    }
    return {
      el: list,
      active(id) { rows.forEach((r, k) => { r.row.classList.toggle('active', k === id); k === id ? r.row.setAttribute('aria-current', 'true') : r.row.removeAttribute('aria-current'); }); },
      score(id, text) { rows.get(id).score.textContent = text; },
    };
  };

  /* ---------- sound: everything is synthesised, no audio files ---------- */
  let ctx, out;
  const audio = () => {
    if (!settings.sound) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC(); out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx.state === 'running' ? ctx : null;
  };
  addEventListener('pointerdown', audio, { capture: true });
  addEventListener('keydown', audio, { capture: true });
  const note = (f, { at = 0, len = 0.2, vol = 0.3, type = 'sine', to } = {}) => {
    const c = audio(); if (!c) return;
    const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.01, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.01, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
  };
  const wood = (f, vol, at = 0) => { note(f, { at, len: 0.09, vol, type: 'triangle', to: f * 0.6 }); note(f * 2.7, { at, len: 0.035, vol: vol * 0.4 }); };
  const chime = (fs, gap, vol = 0.22) => fs.forEach((f, i) => { note(f, { at: i * gap, len: 0.6, vol }); note(f * 3, { at: i * gap, len: 0.2, vol: vol * 0.15 }); });
  const SOUNDS = {
    tick: () => wood(900, 0.1), tap: () => wood(420, 0.3), step: () => wood(300 + Math.random() * 40, 0.4),
    hop: () => { note(360, { len: 0.1, vol: 0.12, to: 620 }); wood(330, 0.35, 0.09); },
    land: () => chime([523, 784], 0.08, 0.18), capture: () => { note(420, { len: 0.28, vol: 0.28, type: 'triangle', to: 110 }); wood(150, 0.5, 0.2); },
    good: () => chime([523, 659, 784], 0.09), turn: () => note(587, { len: 0.25, vol: 0.09 }),
    no: () => { note(190, { len: 0.12, vol: 0.2, type: 'triangle' }); note(160, { at: 0.1, len: 0.15, vol: 0.2, type: 'triangle' }); },
    win: () => chime([392, 523, 659, 784, 659, 784, 1047], 0.13, 0.26),
  };
  /** Cozy.sound('hop'): tick tap step hop land capture good turn no win */
  Cozy.sound = (name) => { try { SOUNDS[name](); } catch (e) { console.warn('sound', name, e); } };

  /* ---------- messages ---------- */
  let live;
  /** Say something to screen readers. */
  Cozy.announce = (text) => { if (!live) document.body.append((live = el('div', { class: 'sr', 'aria-live': 'polite' }))); live.textContent = text; };
  let toastEl, toastT;
  Cozy.toast = (text, ms = 1800) => {
    toastEl?.remove(); clearTimeout(toastT);
    document.body.append((toastEl = el('div', { class: 'toast' }, text))); Cozy.announce(text);
    toastT = setTimeout(() => toastEl.remove(), ms);
  };
  /**
   * Cozy.dialog({ title, body: Node | trusted html, actions: [{ label, value, primary }], closable, stack, signal })
   * Resolves with the chosen value, or null when dismissed. An action may have a player `color`. `stack` puts buttons under each other.
   * Aborting `signal` closes it, so pass on the signal that ask() receives.
   */
  Cozy.dialog = ({ title, body = '', actions = [{ label: 'Close', value: null, primary: true }], closable = true, stack = false, signal }) => new Promise((resolve) => {
    if (signal?.aborted) return resolve(null);
    const h = el('h2', { id: 'dlg' + Math.random().toString(36).slice(2), tabindex: -1, autofocus: true }, title);
    const finish = (v) => { if (!d.isConnected) return; d.close(); d.remove(); resolve(v); };
    const d = el('dialog', { class: 'sheet', 'aria-labelledby': h.id },
      el('div', { class: 'sheet-in' }, h, body instanceof Node ? body : el('div', { html: body }),
        actions.length ? el('div', { class: 'actions' + (stack ? ' stack' : '') }, actions.map((a) => el('button', { type: 'button', class: 'btn' + (a.primary ? ' primary' : ''), disabled: a.disabled, onclick: () => { Cozy.sound('tap'); finish(typeof a.value === 'function' ? a.value() : a.value); } }, a.color ? Cozy.token(a.color) : null, a.label))) : null));
    d.addEventListener('cancel', (e) => { e.preventDefault(); if (closable) finish(null); });
    d.addEventListener('click', (e) => { if (closable && e.target === d) finish(null); });
    signal?.addEventListener('abort', () => finish(null), { once: true });
    document.body.append(d); d.showModal(); d.scrollTop = 0;
  });
  /** Before showing one player's secrets on a shared screen. The engine calls this by itself for games with secret: true. */
  Cozy.handover = (player, signal) => Cozy.dialog({ title: `Pass to ${player.name}`, body: `<p>Everyone else, look away.</p>`, closable: false, signal, actions: [{ label: `I'm ready`, value: true, primary: true, color: player.color }] });
  /** Falling confetti and the win tune. */
  Cozy.celebrate = (hex = ['#cf4030', '#f4b53f', '#3f8f4f', '#2f72b3', '#fff1d6']) => {
    Cozy.sound('win'); if (Cozy.reducedMotion()) return;
    const colors = [].concat(hex, '#f4b53f', '#fff1d6'), c = el('canvas', { class: 'confetti' }), g = c.getContext('2d');
    c.width = innerWidth; c.height = innerHeight;
    // showPopover puts the canvas above any open dialog
    c.setAttribute('popover', 'manual'); c.style.cssText = 'border:0;margin:0;padding:0;background:none'; document.body.append(c); c.showPopover?.();
    const bits = Array.from({ length: 150 }, (_, i) => ({ x: Math.random() * c.width, y: -20 - Math.random() * c.height * 0.7, v: 2.5 + Math.random() * 3, s: 6 + Math.random() * 7, a: Math.random() * 6, w: Math.random() * 0.12, h: colors[i % colors.length] }));
    const t0 = performance.now();
    (function frame(t) {
      g.clearRect(0, 0, c.width, c.height);
      for (const b of bits) { b.y += b.v; b.a += b.w; g.save(); g.translate(b.x + Math.sin(b.a) * 18, b.y); g.rotate(b.a); g.fillStyle = b.h; g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); g.restore(); }
      t - t0 < 5000 ? requestAnimationFrame(frame) : c.remove();
    })(t0);
  };

  /* ---------- form parts ---------- */
  let segN = 0;
  /** Segmented choice. choices: [{ value, label, icon }] */
  const seg = (Cozy.seg = (choices, value, onpick, label) => {
    const name = 'seg' + ++segN;
    return el('div', { class: 'seg', role: 'radiogroup', 'aria-label': label }, choices.map((c) => {
      const i = el('input', { type: 'radio', name, value: String(c.value), 'aria-label': c.label, onchange: () => { onpick(c.value); Cozy.sound('tap'); } });
      i.checked = c.value === value;
      return el('label', { title: c.icon ? c.label : null }, i, el('span', c.icon ? { html: svg(c.icon) } : {}, el('b', {}, c.label)));
    }));
  });
  const field = (label, ...kids) => el('fieldset', { class: 'field' }, el('legend', {}, label), ...kids.filter(Boolean));

  /* ---------- page frame ---------- */
  const ICON = {
    home: '<path d="M3 11l9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6"/>', help: '<path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4M12 18v.01"/><circle cx="12" cy="12" r="10"/>',
        fresh: '<path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5"/>', gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>',
    human: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.5 3.5-7 8-7s8 2.5 8 7"/>', online: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3.5 6 3.5 9s-.5 6-3.5 9c-3-3-3.5-6-3.5-9S9 6 12 3z"/>', undo: '<path d="M8 4L3 9l5 5M3 9h11a6 6 0 0 1 0 12h-3"/>',
    computer: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 21h8M12 16v5"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
  Cozy.icon = svg; // home help fresh gear human online computer undo
  /** Top bar with home, new game, settings (sound, speed) and rules. match.js calls this for every game. */
  Cozy.page = ({ title, rules, onNew }) => {
    document.title = `${title} · The Cozy Shelf`;
    const icon = (k, label, onclick) => el('button', { type: 'button', class: 'icon-btn', 'aria-label': label, title: label, onclick, html: svg(k) });
    const openSettings = () => Cozy.dialog({ title: 'Settings', actions: [{ label: 'Done', value: null, primary: true }], body: el('div', {},
      field('Sound', seg([{ value: true, label: 'On' }, { value: false, label: 'Off' }], settings.sound, (v) => { settings.sound = v; saveSettings(); }, 'Sound')),
      field('Game speed', seg([{ value: 'cozy', label: 'Cozy' }, { value: 'quick', label: 'Quick' }], settings.speed, (v) => { settings.speed = v; saveSettings(); }, 'Game speed'))) });
    const bar = el('header', { class: 'topbar' },
      el('a', { class: 'icon-btn', href: BASE + 'index.html', 'aria-label': 'Back to the game shelf', title: 'Back to the game shelf', html: svg('home') }), el('h1', {}, title),
      onNew ? icon('fresh', 'New game', onNew) : null, icon('gear', 'Settings', openSettings),
      rules ? icon('help', 'How to play', () => Cozy.dialog({ title: 'How to play', body: rules, actions: [{ label: 'Got it', value: null, primary: true }] })) : null);
    document.body.prepend(bar);
    return bar;
  };

  /**
   * New-game form. Resolves { players:[{id,color,name,kind:'human'|'computer'|'online'}], level, options } or null if cancelled.
   * Cozy.setup({ id, title, counts:[2,3,4], seats:{2:['red','yellow'],...}, levels:true, options:[{id,label,value,choices:[{value,label}]}], cancelable })
   */
  Cozy.setup = async ({ id, title, counts, seats, levels = true, options = [], cancelable = false }) => {
    const saved = Cozy.store.get(id + ':setup', {});
    let count = counts.includes(saved.count) ? saved.count : counts[0];
    let level = saved.level || 'medium';
    const people = saved.people || {}, chosen = {};
    options.forEach((o) => { const s = saved.options?.[o.id]; chosen[o.id] = o.choices.some((c) => c.value === s) ? s : o.value; });
    const rows = el('div'), levelBox = field('Computer skill', seg([{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }], level, (v) => (level = v), 'Computer skill'));
    const canOnline = !!Cozy.online?.available(), kinds = [{ value: 'human', label: 'Here', icon: 'human' }, canOnline && { value: 'online', label: 'Online', icon: 'online' }, { value: 'computer', label: 'Computer', icon: 'computer' }].filter(Boolean);
    const kindOf = (c, i) => { const k = people[c]?.kind; return kinds.some((x) => x.value === k) ? k : i === 0 ? 'human' : 'computer'; };
    const hint = canOnline ? el('p', { class: 'hint', html: kinds.map((k) => `<span>${svg(k.icon)}${k.label}</span>`).join('') }) : null;
    const draw = () => {
      rows.replaceChildren(...seats[count].map((c, i) => {
        people[c] = { name: people[c]?.name || '', kind: kindOf(c, i) };
        return el('div', { class: 'seat' }, Cozy.token(c),
          el('input', { type: 'text', maxlength: 14, value: people[c].name, placeholder: Cozy.COLORS[c].name, 'aria-label': `${Cozy.COLORS[c].name} player's name`, autocomplete: 'off', oninput: (e) => (people[c].name = e.target.value) }),
          seg(kinds, people[c].kind, (v) => { people[c].kind = v; sync(); }, `Who plays ${Cozy.COLORS[c].name}`));
      }));
      sync();
    };
    const sync = () => { levelBox.hidden = !levels || !seats[count].some((c) => people[c].kind === 'computer'); };
    draw();
    const body = el('div', {}, counts.length > 1 ? field('Players', seg(counts.map((c) => ({ value: c, label: String(c) })), count, (v) => { count = v; draw(); }, 'Number of players')) : null,
      field('Who is playing', rows, hint), levelBox, options.map((o) => field(o.label, seg(o.choices, chosen[o.id], (v) => (chosen[o.id] = v), o.label))));
    const go = await Cozy.dialog({ title, body, closable: cancelable, actions: [cancelable && { label: 'Keep playing', value: null }, { label: 'Start game', value: true, primary: true }].filter(Boolean) });
    if (!go) return null;
    Cozy.store.set(id + ':setup', { count, level, people, options: chosen });
    return { level, options: chosen, players: seats[count].map((c, i) => ({ id: i, color: c, kind: people[c].kind, name: people[c].name.trim() || Cozy.COLORS[c].name })) };
  };
})();
