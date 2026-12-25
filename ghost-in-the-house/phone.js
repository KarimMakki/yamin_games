/* The two phone screens of this game. Both use the shelf's ordinary joystick and buttons, and add something around them:
   'ghost' a live map above or between the thumbs, 'hunt' a phone that glows as the ghost comes closer.
   The ghost on the map moves the moment its thumb does: the phone runs the same Rules.moveGhost as the TV and is nudged towards what the TV says. */
(() => {
  'use strict';
  const { el } = Cozy, here = document.currentScript.src, load = (file) => { const s = el('script', { class: 'from-game', src: new URL(file, here).href }); s.async = false; return s; };
  document.head.append(load('rules.js'), load('art.js'));
  const now = () => performance.now(), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  /** The shelf's joystick and buttons, sending through this screen. `mine` always holds what the thumbs do right now. */
  const controls = (place, api) => {
    const mine = { x: 0, y: 0, held: [], n: 0, sent: [] };
    const pad = Phone.views.pad(place, { ...api, send(d) { Object.assign(mine, { x: d.x, y: d.y, held: d.held }); mine.n++; mine.sent.push([mine.n, now()]); if (mine.sent.length > 240) mine.sent.shift(); return api.data({ ...d, n: mine.n }); } });
    let last = '';
    return { mine, set(buttons, fresh) { const sig = JSON.stringify(buttons); if (fresh || sig !== last) { last = sig; pad.update({ stick: true, buttons }, { fresh }); } }, button: (id) => place.querySelector(`[data-button="${id}"]`), release: () => pad.release(), close: () => pad.close() };
  };

  Phone.view('ghost', (root, api) => {
    const fillBar = el('i'), left = el('b', { class: 'left-time' }), energy = el('div', { class: 'energy' }, fillBar, el('span', {}, 'Energy')), done = el('span', { class: 'done' }), map = el('canvas', { 'aria-label': 'Map of the house' }), tip = el('p', { class: 'tip' }), hands = el('div', { class: 'hands' });
    const mid = el('div', { class: 'mid' }, el('div', { class: 'info' }, left, energy, done), map, tip), all = el('div', { class: 'gh' }, mid, hands); root.append(all);
    const pad = controls(hands, api), { mine } = pad, g = map.getContext('2d'); let s = null, me = null, trail = [], frame = 0, last = 0, pile = 0, still = null, scale = 0, people = [], t = 0, flash = 0; const off = [0, 0];

    const size = () => { const w = root.clientWidth, h = root.clientHeight; if (!w || !h) return; const wide = w > h, mw = Math.floor(wide ? Math.min(w - 290, (h - 66) * 1.5) : Math.min(w - 12, (h - 230) * 1.5)); all.classList.toggle('wide', wide); all.style.setProperty('--map', mw + 'px'); const r = Math.min(3, devicePixelRatio || 1); map.width = Math.round(mw * r); map.height = Math.round((mw / 1.5) * r); still = null; };
    const seen = new ResizeObserver(size); seen.observe(root);
    const spot = (at) => { for (let i = trail.length - 1; i > 0; i--) if (trail[i - 1][0] <= at) { const [a, b] = [trail[i - 1], trail[i]], k = clamp((at - a[0]) / (b[0] - a[0] || 1), 0, 1); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; } return null; };
    /** The TV says where I was a moment ago. Compare that with where this phone had me at that same moment. */
    const agree = () => {
      if (!me || !s.go) { me = { x: s.x, y: s.y, vx: s.vx, vy: s.vy, face: s.f, energy: s.e, full: 1, inside: !!s.i, sx: s.x, sy: s.y }; trail = []; off[0] = off[1] = 0; return; }
      me.energy = s.e; const sent = s.ack && mine.sent.find((m) => m[0] === s.ack[0]), was = spot(sent ? Math.min(now(), sent[1] + s.ack[1]) : now() - 20); if (!was) return; let dx = s.x - was[0], dy = s.y - was[1]; const d = Math.hypot(dx, dy);
      if (d > 80) { me.x = s.x; me.y = s.y; me.vx = s.vx; me.vy = s.vy; trail = []; off[0] = off[1] = 0; return; } const k = d < 1.5 ? 0 : 0.3; dx *= k; dy *= k; me.x += dx; me.y += dy; off[0] -= dx; off[1] -= dy; for (const p of trail) { p[1] += dx; p[2] += dy; }
    };
    const move = (dt) => {
      const R = window.GhostRules; if (!me || !s.go) return; pile = Math.min(0.12, pile + dt); const far = Math.max(1, Math.hypot(mine.x, mine.y)), near = mine.held.includes('haunt') && !me.inside && R.nearThing({ things: s.o.map((v) => ({ done: v >= 1 })), ghost: me }) >= 0;
      while (pile >= 1 / 60) { pile -= 1 / 60; R.moveGhost(me, { x: mine.x / far, y: mine.y / far, walls: mine.held.includes('walls') }, 1 / 60, near); } const fx = me.x + me.vx * pile, fy = me.y + me.vy * pile; trail.push([now(), fx, fy]); const calm = Math.exp(-dt * 11); off[0] *= calm; off[1] *= calm; me.sx = fx + off[0]; me.sy = fy + off[1]; // between two steps, and corrections melt away instead of jumping
      while (trail.length > 2 && now() - trail[0][0] > 2500) trail.shift();
    };
    const paint = () => {
      const R = window.GhostRules, A = window.GhostArt, w = map.width; if (!R || !A || !w || !s || !me) return; scale = w / R.W; const css = w / (map.clientWidth || w), u = css / scale; // u: house units per point on the screen
      if (!still) { still = document.createElement('canvas'); still.width = w; still.height = map.height; const c = still.getContext('2d'); c.scale(scale, scale); A.plan(c); }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(still, 0, 0); g.setTransform(scale, 0, 0, scale, 0, 0);
      const near = R.nearThing({ things: s.o.map((v) => ({ done: v >= 1 })), ghost: me });
      for (const h of people) if (h.light) { g.fillStyle = 'rgba(255,220,120,.5)'; g.beginPath(); g.moveTo(h.x, h.y); for (let i = 0; i <= 12; i++) { const a = h.dir + R.LIGHT.half * (i / 6 - 1), dx = Math.cos(a) * R.LIGHT.range, dy = Math.sin(a) * R.LIGHT.range, k = R.reach(h.x, h.y, dx, dy); g.lineTo(h.x + dx * k, h.y + dy * k); } g.fill(); }
      R.THINGS.forEach((o, i) => { const v = s.o[i], x = clamp(o.x, 62, R.W - 62), y = clamp(o.y, o.id === 'plant' ? 98 : 84, R.H - 58); if (i === near) { A.dot(g, x, y, 66 + 5 * Math.sin(t * 6), 'rgba(168,240,220,.4)'); } g.globalAlpha = v >= 1 ? 0.4 : 1; g.save(); g.translate(x - o.x, y - o.y); A.thing(g, i, { t: v > 0 && v < 1 ? t : 0.3, busy: i === near && mine.held.includes('haunt'), scale: 1.12 }); g.restore(); g.globalAlpha = 1; if (v >= 1) { A.dot(g, x, y, 34, '#2c6f66'); A.line(g, `M${x - 15} ${y}L${x - 4} ${y + 12}L${x + 16} ${y - 13}`, '#fff', 9); } else if (v > 0) { g.lineCap = 'round'; g.lineWidth = 14; g.strokeStyle = 'rgba(16,20,48,.75)'; g.beginPath(); g.arc(x, y, 62, 0, 7); g.stroke(); g.lineWidth = 10; g.strokeStyle = '#a8f0dc'; g.beginPath(); g.arc(x, y, 62, -Math.PI / 2, -Math.PI / 2 + v * 2 * Math.PI); g.stroke(); } });
      const r = Math.max(22, 8.5 * u); for (const h of people) { const c = Math.cos(h.dir), n = Math.sin(h.dir); if (!h.drop) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(h.x + c * r * 1.75, h.y + n * r * 1.75); g.lineTo(h.x - n * r * 0.9, h.y + c * r * 0.9); g.lineTo(h.x + n * r * 0.9, h.y - c * r * 0.9); g.fill(); } A.dot(g, h.x, h.y, r + 2.2 * u, '#fff'); A.dot(g, h.x, h.y, r, h.hex); if (h.drop) A.line(g, `M${Math.round(h.x - r / 2)} ${Math.round(h.y - r / 2)}l${Math.round(r)} ${Math.round(r)}m0 ${-Math.round(r)}l${-Math.round(r)} ${Math.round(r)}`, '#fff', 2 * u); }
      if (s.b <= 0) { g.strokeStyle = s.s ? '#fff' : 'rgba(255,255,255,.28)'; g.lineWidth = 1.6 * u; g.setLineDash([5 * u, 5 * u]); g.beginPath(); g.arc(me.sx, me.sy, R.BOO.reach, 0, 7); g.stroke(); g.setLineDash([]); }
      A.dot(g, me.sx, me.sy - 5, Math.max(34, 13 * u), s.l ? 'rgba(255,210,90,.55)' : 'rgba(168,240,220,.35)'); g.globalAlpha = me.inside ? 0.7 : 1; A.at(g, me.sx, me.sy, 0, () => A.ghost(g, { t, face: me.face, hex: api.me.hex, symbol: A.symbol(api.me.color), mood: s.l ? 'lit' : near >= 0 && mine.held.includes('haunt') ? 'haunt' : 'calm', lean: me.vx / 175 }), Math.max(1.15, 0.5 * u)); g.globalAlpha = 1;
      flash += ((s.l ? 1 : 0) - flash) * 0.2; if (flash > 0.03) { g.strokeStyle = `rgba(255,205,90,${flash})`; g.lineWidth = 9 * u; g.strokeRect(0, 0, R.W, R.H); }
    };
    const run = (at) => {
      frame = requestAnimationFrame(run); const dt = Math.min(0.1, (at - last) / 1000); last = at; t += dt; if (!s || !window.GhostRules) return; move(dt);
      const k = 1 - Math.exp(-dt * 16), ahead = Math.min(0.12, (now() - s.at) / 1000); for (const h of people) { h.x += (h.tx + h.vx * ahead - h.x) * k; h.y += (h.ty + h.vy * ahead - h.y) * k; let d = (h.tdir - h.dir) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832; h.dir += d * k; } paint();
    };
    const words = () => {
      if (s.hd) return `Hide! They open their eyes in ${s.hd}`; if (s.l) return s.l > 1 ? `${s.l} lights on you. Get away!` : 'You’re in the light. Get away!'; if (s.i) return 'Floating through the wall'; if (s.s && !s.b) return 'A hunter is close. Say Boo!';
      const R = window.GhostRules, near = R && me ? R.nearThing({ things: s.o.map((v) => ({ done: v >= 1 })), ghost: me }) : -1; if (near >= 0) return mine.held.includes('haunt') ? `Haunting the ${R.THINGS[near].name}` : `Hold Haunt: the ${R.THINGS[near].name}`; return s.w ? 'Find something to haunt' : 'Too tired for walls. Keep hiding';
    };
    frame = requestAnimationFrame(run); window.ghostMap = { get me() { return me; }, get people() { return people; }, get state() { return s; } }; // for tests
    return {
      update(next, { fresh }) {
        const gap = s ? Math.max(0.03, (now() - s.at) / 1000) : 0; s = { ...next, at: now() }; if (!map.width || map.width === 300) size();
        s.h.forEach(([x, y, dir, light, drop, hex], i) => { let h = people[i]; if (!h) people[i] = h = { x, y, dir, tx: x, ty: y, vx: 0, vy: 0 }; if (gap && gap < 0.3) { const v = 0.5; h.vx += ((x - h.tx) / gap - h.vx) * v; h.vy += ((y - h.ty) / gap - h.vy) * v; } else h.vx = h.vy = 0; Object.assign(h, { tx: x, ty: y, tdir: dir, light, drop, hex }); }); people.length = s.h.length; agree();
        const n = s.o.filter((v) => v >= 1).length; left.textContent = clock(s.t); done.textContent = `${n} of 5`; fillBar.style.width = s.e * 100 + '%'; energy.classList.toggle('low', s.e < 0.3); const say = words(); if (tip.textContent !== say) tip.textContent = say; tip.classList.toggle('hot', !!s.l);
        const close = window.GhostRules && me && window.GhostRules.nearThing({ things: s.o.map((v) => ({ done: v >= 1 })), ghost: me }) >= 0;
        pad.set([{ id: 'haunt', label: 'Haunt', hex: '#a8f0dc' }, { id: 'walls', label: 'Walls', hex: '#b9c8ff' }, { id: 'boo', label: s.b > 0 ? `Boo in ${Math.ceil(s.b)}` : 'Boo!', hex: '#fffdf6' }], fresh); for (const [id, on] of [['haunt', close], ['walls', s.w], ['boo', s.s && !s.b]]) { const b = pad.button(id); b?.classList.toggle('dim', !on); b?.classList.toggle('now', !!on && id !== 'walls'); }
      },
      release() { pad.release(); }, close() { cancelAnimationFrame(frame); seen.disconnect(); pad.close(); },
    };
  });

  Phone.view('hunt', (root, api) => {
    const heat = el('div', { class: 'heat', 'aria-hidden': true }), word = el('b', { class: 'word' }), under = el('span'), hands = el('div', { class: 'hands' }); root.append(el('div', { class: 'hu' }, heat, el('div', { class: 'warm' }, word, under), hands));
    const pad = controls(hands, api); let s = null, warm = 0, beat = 0, frame = 0, last = 0;
    const run = (at) => {
      frame = requestAnimationFrame(run); const dt = Math.min(0.1, (at - last) / 1000); last = at; if (!s) return; const goal = s.hd || !s.go ? 0 : s.g; warm += (goal - warm) * (1 - Math.exp(-dt * 7)); const before = beat; beat += dt * (0.8 + warm * 3.4); // a heartbeat that quickens
      if (warm > 0.3 && Math.floor(before) !== Math.floor(beat)) Phone.buzz(Math.round(12 + warm * 30)); const pulse = Math.exp(-(beat % 1) * 4); root.style.setProperty('--warm', (Math.pow(warm, 0.8) * (0.86 + 0.14 * pulse)).toFixed(3)); root.style.setProperty('--pulse', (warm * pulse).toFixed(3));
    };
    frame = requestAnimationFrame(run);
    return {
      update(next, { fresh }) {
        s = next; const g = s.g, [a, b] = s.hd ? ['Eyes shut!', `Open them in ${s.hd}`] : s.d ? ['Eek!', 'You dropped your flashlight'] : s.z ? ['Got it!', 'Keep the light on the ghost'] : s.f ? ['Empty', 'Let the battery charge'] : g > 0.7 ? ['Very hot!', 'The ghost is right here'] : g > 0.45 ? ['Hot', 'The ghost is close'] : g > 0.2 ? ['Warm', 'Getting closer'] : g > 0.02 ? ['A little warm', 'Keep looking'] : ['Cold', 'No ghost around here'];
        if (word.textContent !== a) word.textContent = a; if (under.textContent !== b) under.textContent = b; root.style.setProperty('--battery', s.b * 100 + '%'); root.classList.toggle('shining', !!s.l); root.classList.toggle('empty', !!(s.f || s.d || s.hd));
        pad.set([{ id: 'light', label: s.d ? 'Dropped' : s.f ? 'Charging' : 'Light', hex: 'transparent' }], fresh);
      },
      release() { pad.release(); }, close() { cancelAnimationFrame(frame); pad.close(); },
    };
  });
})();
