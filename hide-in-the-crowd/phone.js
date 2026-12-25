/* The phone of somebody in the crowd: the shelf's joystick, one big button, and the secrets around it. game.js shows it with { view: 'crowd' }.
   It makes no sound and no buzz for secret things: people on the same sofa would hear them. */
(() => {
  'use strict';
  const { el } = Cozy, here = document.currentScript.src, TASKS = ['Buy bread', 'Buy cheese', 'Ring the bell', 'Make a wish', 'Feed the ducks', 'Read the news', 'Pet the cat', 'Post a letter', 'Clap for the fiddler', 'Smell the flowers'];
  const art = window.Crowd?.art ? Promise.resolve() : new Promise((done) => { const n = el('script', { src: new URL('art.js', here).href }); n.onload = n.onerror = done; document.head.append(n); });
  const ARROW = '<svg viewBox="-50 -50 100 100" aria-hidden="true"><path d="M0-44L40 2H17V42H-17V2H-40Z"/></svg>', WAY = ['up', 'right', 'down', 'left'], now = () => performance.now();
  const fit = (c) => { const r = Math.min(3, devicePixelRatio || 1), w = Math.round(c.clientWidth * r), h = Math.round(c.clientHeight * r); if (!w || !h) return null; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h }; };

  Phone.view('crowd', (root, api) => {
    const title = el('h1'), text = el('p'), head = el('div', { class: 'cr-head', 'aria-live': 'polite' }, title, text), hands = el('div', { class: 'cr-hands' });
    const tasks = el('ul', { class: 'cr-tasks', 'aria-label': 'Your secret tasks' }), chips = [0, 1, 2].map(() => { const pic = el('canvas', { 'aria-hidden': true }), name = el('b'), bar = el('i'), way = el('span', { class: 'cr-way', html: ARROW }), li = el('li', {}, el('span', { class: 'cr-pic' }, pic, way), name, bar); tasks.append(li); return { li, pic, name, bar, way, place: -1 }; });
    const step = el('div', { class: 'cr-step', html: ARROW }), after = el('div', { class: 'cr-after' }), dance = el('div', { class: 'cr-dance', hidden: true }, step, after), top = el('div', { class: 'cr-top' }, head, tasks, dance); root.append(el('div', { class: 'cr' }, top, hands));
    const face = el('canvas', { class: 'cr-face', 'aria-hidden': true }), look = el('span', { class: 'cr-look' }); let spec = {}, sig = '', aim = null, was = null, aimAt = 0, round = '', stick = [0, 0], shape = '', drawn = '';
    /* somebody new on the button in the last blink of an eye? Then the thumb meant the one before */
    const target = () => (aim ? (was && now() - aimAt < 130 ? was.n : aim.n) : was && now() - aimAt < 130 ? was.n : null);
    const pad = Phone.views.pad(hands, { ...api, send(d) { stick = [d.x, d.y]; moves(); return api.data({ pad: { x: d.x, y: d.y, taps: d.taps }, n: target() }); } });
    const moves = () => { const d = spec.dance; if (!d) return; const [x, y] = stick, dir = Math.hypot(x, y) < 0.45 ? -1 : Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0; step.classList.toggle('right', d.k >= 0 && dir === d.steps[d.k]); step.classList.toggle('wrong', d.k >= 0 && dir >= 0 && dir !== d.steps[d.k]); };
    const button = () => hands.querySelector('[data-button="go"]');

    const paint = () => {
      const A = window.Crowd?.art; if (!A) return;
      chips.forEach((c) => { if (c.place < 0) return; const f = fit(c.pic); if (f) A.icon(f.g, c.place, f.w / 2, f.h / 2, f.w / 112); });
      const f = fit(face); if (!f) return; const { g, w, h } = f, wide = w > h * 1.25, r = wide ? Math.min(w * 0.22, h * 0.4) : Math.min(w * 0.42, h * 0.36), x = wide ? w * 0.27 : w / 2, y = h * (wide ? 0.5 : 0.42); root.classList.toggle('wide', wide);
      if (spec.mode === 'bird') { g.save(); g.translate(x, y + r * 0.5); g.scale(r / 36, r / 36); A.pigeon(g, { hex: api.me.hex, color: api.me.color, dir: 1, h: 0 }, 0); g.restore(); return; }
      const on = aim && !spec.cool && !spec.safe; g.fillStyle = on ? '#fff6e2' : 'rgba(58,36,26,.12)'; g.strokeStyle = on ? A.INK : 'rgba(58,36,26,.3)'; g.lineWidth = r * 0.07; g.beginPath(); g.arc(x, y, r * 0.8, 0, 7); g.fill(); g.stroke();
      if (spec.safe || spec.cool) { g.fillStyle = 'rgba(58,36,26,.75)'; g.font = `${r * 0.95}px Caprasimo`; g.textAlign = 'center'; g.fillText(spec.safe || spec.cool, x, y + r * 0.33); return; }
      if (!aim) { g.fillStyle = 'rgba(58,36,26,.4)'; g.font = `${r}px Caprasimo`; g.textAlign = 'center'; g.fillText('?', x, y + r * 0.34); return; }
      g.save(); g.beginPath(); g.arc(x, y, r * 0.77, 0, 7); g.clip(); g.translate(x, y + r * 0.12); g.scale(r / 50, r / 50); A.portrait(g, aim.look); g.restore();
      g.save(); g.translate(x, y); g.rotate((aim.a * Math.PI) / 8); g.fillStyle = '#c0361f'; g.strokeStyle = '#fff6e2'; g.lineWidth = r * 0.08; g.lineJoin = 'round'; g.beginPath(); g.moveTo(r * 1.2, 0); g.lineTo(r * 0.82, -r * 0.27); g.lineTo(r * 0.82, r * 0.27); g.closePath(); g.stroke(); g.fill(); g.restore();
    };
    const words = () => {
      const s = spec; if (s.mode === 'bird') return [`${s.by} caught you!`, `You’re a pigeon now. Peck crumbs: ${s.crumbs}. ${s.worth ? `Worth ${s.worth} ${s.worth === 1 ? 'point' : 'points'}` : 'Every 4 are a point'}`];
      if (s.safe) return ['Find yourself!', 'Move the stick. Who follows on the TV?']; if (s.dance) return s.dance.on ? [s.dance.k < 0 ? 'Get ready' : 'Push the stick!', ''] : ['Music! Everybody dances', 'Push the stick the way the arrow points']; if (s.rain) return s.rain === 'dry' ? ['You’re dry', 'Stay until the rain stops'] : ['Rain!', 'Get under a roof, like the others'];
      if (s.shown) return ['Everybody sees you!', 'Walk on and get lost in the crowd']; if (s.tasks.every((t) => t[1])) return ['All tasks done!', 'Don’t get caught, and find the others']; return ['Your secret tasks', 'Stand still at the place'];
    };
    const update = (next, { fresh } = {}) => {
      if (next.round !== round) { round = next.round; aim = was = null; } const old = aim?.n; spec = next; if (next.aim?.n !== old) { was = aim; aimAt = now(); } aim = next.aim || null; const bird = next.mode === 'bird', d = bird ? null : next.dance;
      const [a, b] = words(); if (title.textContent !== a) title.textContent = a; if (text.textContent !== b) text.textContent = b;
      const btn = [{ id: 'go', label: bird ? (next.rest ? `Flap! ${next.rest}` : 'Flap!') : 'Catch', hex: bird ? '#dfe4ee' : '', off: bird ? next.rest > 0 : !!(next.safe || next.cool || !aim) }], s = JSON.stringify(btn); if (fresh || s !== sig) { sig = s; pad.update({ stick: true, buttons: btn }, { fresh }); const n = button(); if (n && face.parentNode !== n) n.append(face, look); }
      const L = window.Crowd?.art; look.textContent = bird ? '' : next.safe ? 'Not yet' : next.cool ? 'Take a breath' : aim && L ? L.lookName(aim.look).join(', ') : 'Nobody near'; root.classList.toggle('bird', bird); root.classList.toggle('ready', !bird && !btn[0].off); root.classList.toggle('seen', !!next.shown); root.classList.toggle('wet', next.rain === 'wet' || next.rain === 'soon');
      tasks.hidden = bird || !!d; dance.hidden = !d;
      if (!bird) next.tasks.forEach(([place, done, part, way], i) => { const c = chips[i]; if (c.place !== place) { c.place = place; c.name.textContent = TASKS[place]; } c.li.classList.toggle('done', !!done); c.li.classList.toggle('busy', part > 0); c.li.setAttribute('aria-label', `${TASKS[place]}${done ? ', done' : ''}`); c.bar.style.transform = `scaleX(${done ? 1 : part / 10})`; c.way.hidden = way === null || way === undefined || part > 0; if (!c.way.hidden) c.way.style.transform = `rotate(${way * 22.5 + 90}deg)`; });
      if (d) { const k = Math.max(0, d.k), key = `${d.k}${d.on}`; if (key !== shape) { shape = key; const over = d.k >= d.steps.length; step.className = 'cr-step ' + (over ? 'over' : WAY[d.steps[k]]) + (d.k < 0 ? ' soon' : ''); step.style.setProperty('--T', d.T + 's'); void step.offsetWidth; if (d.k >= 0 && !over) step.classList.add('go'); after.replaceChildren(...d.steps.slice(k + 1, k + 4).map((v) => el('span', { class: WAY[v], html: ARROW }))); moves(); } } else shape = '';
      const now2 = JSON.stringify([next.mode, next.aim, next.safe, next.cool, next.tasks?.map((t) => t[0]), !!d]); if (now2 !== drawn || fresh) { drawn = now2; paint(); }
    };
    const seen = new ResizeObserver(() => paint()); seen.observe(hands); seen.observe(tasks); art.then(() => { if (spec.view) update(spec); paint(); }); document.fonts?.ready.then(paint);
    return { update, release: () => pad.release(), close() { pad.close(); seen.disconnect(); } };
  });
})();
