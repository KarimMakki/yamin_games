/* What a phone can show: a live controller ("pad") and a page with cards, choices and typing ("panel").
   A game can add its own in <game>/phone.js:
     Phone.view('draw', (root, api) => ({ update(spec, { fresh, ask }) {}, release() {}, close() {} }));
   api.answer(value) answers a question, api.data(anything) sends anything else, api.me is { id, name, color }.
   Phone.face = (card) => Node   draws the middle of a card. */
(function () {
  'use strict';
  const { el } = Cozy, Phone = (window.Phone = { views: {}, view(name, make) { this.views[name] = make; }, face: null,
    buzz(pattern) { if (navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(pattern); } }); // not on iPhones
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), GUARD = 250;

  /* ---------- live controller ---------- */
  Phone.view('pad', (root, api) => {
    const box = el('div', { class: 'pad' }), title = el('h1'), text = el('p'), left = el('div', { class: 'zone left' }), right = el('div', { class: 'zone right' });
    root.append(el('div', { class: 'pad-head', 'aria-live': 'polite' }, title, text), box); box.append(left, right);
    const now = { x: 0, y: 0, taps: [], turns: [] }, fingers = new Map(), buttons = new Map(); // finger: pointer id -> what it holds
    let last = 0, timer = 0, shape = '', spec = {}, stick = null, keys = new Set();
    const held = () => [...new Set([...fingers.values()].filter((f) => f.button).map((f) => f.button))];
    const flush = () => { clearTimeout(timer); timer = 0; last = performance.now(); api.send({ x: now.x, y: now.y, held: held(), taps: now.taps, turns: now.turns }); now.taps = []; now.turns = []; };
    /** Presses go out at once. Stick movement goes out 40 times a second, and waits while the connection is still busy with the last one. */
    const later = () => { if (!timer) timer = setTimeout(() => { timer = 0; if (api.queued() > 1500) later(); else flush(); }, Math.max(0, 25 - (performance.now() - last))); };
    const move = (x, y) => { x = Math.round(x * 100) / 100; y = Math.round(y * 100) / 100; if (x !== now.x || y !== now.y) { now.x = x; now.y = y; x || y ? later() : flush(); } };

    const press = (id, key) => { const b = buttons.get(id); if (!b || b.off) return false; fingers.set(key, { button: id }); b.el.classList.add('down'); now.taps.push(id); Phone.buzz(12); flush(); return true; };
    const letGo = (key) => {
      const f = fingers.get(key); if (!f) return; fingers.delete(key);
      if (f.button) { if (!held().includes(f.button)) buttons.get(f.button)?.el.classList.remove('down'); flush(); }
      if (f.stick) { stick.rest(); move(0, 0); }
      if (f.swipe) f.dot.remove();
    };
    const turn = (dir) => { now.turns.push(dir); flush(); Phone.buzz(8); arrow.dataset.dir = dir; arrow.classList.remove('go'); void arrow.offsetWidth; arrow.classList.add('go'); };
    const arrow = el('div', { class: 'arrow', 'aria-hidden': true, html: '<svg viewBox="0 0 24 24"><path d="M12 3l8 9h-5v9H9v-9H4z"/></svg>' });

    const makeStick = (zone, across) => {
      const base = el('div', { class: 'stick' + (across ? ' across' : '') }), knob = el('div', { class: 'knob' }); base.append(knob); zone.append(base); zone.classList.add('holds-stick');
      let r = 60, cx = 0, cy = 0, home = [0, 0];
      const at = (x, y) => { base.style.transform = `translate(${x}px,${y}px)`; cx = x; cy = y; }, tip = (x, y) => { knob.style.transform = `translate(${x}px,${y}px)`; };
      return {
        size() { const w = zone.clientWidth, h = zone.clientHeight; if (!w) return; r = clamp(Math.min(w, h) * 0.3, 40, 92); base.style.setProperty('--r', r + 'px'); home = [w / 2, h > w * 1.5 ? h * 0.62 : h / 2]; /* where a thumb rests on an upright phone */ if (![...fingers.values()].some((f) => f.stick)) this.rest(); },
        rest() { at(...home); tip(0, 0); base.classList.remove('on'); },
        /** The stick appears under the thumb, so nobody has to look down. */
        start(x, y) { at(clamp(x, r * 0.8, Math.max(r * 0.8, zone.clientWidth - r * 0.8)), clamp(y, r * 0.8, Math.max(r * 0.8, zone.clientHeight - r * 0.8))); base.classList.add('on'); this.drag(x, y); },
        drag(x, y) {
          let dx = x - cx, dy = across ? 0 : y - cy; const far = Math.hypot(dx, dy);
          if (far > r * 1.25) { const k = (far - r * 1.25) / far; at(cx + dx * k, cy + dy * k); dx = x - cx; dy = across ? 0 : y - cy; } // it follows a thumb that wanders off
          const d = Math.hypot(dx, dy), m = Math.min(1, d / r), k = d ? Math.min(d, r) / d : 0; tip(dx * k, dy * k);
          const power = m < 0.14 ? 0 : (m - 0.14) / 0.86; move(d ? (dx / d) * power : 0, d ? (dy / d) * power : 0);
        },
      };
    };
    const local = (zone, e) => { const b = zone.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const down = (e) => {
      if (e.button > 0) return; e.preventDefault();
      const b = e.target.closest?.('[data-button]'), zone = e.target.closest?.('.zone'); if (!zone) return;
      try { box.setPointerCapture(e.pointerId); } catch { /* finger already gone */ }
      letGo(e.pointerId);
      if (b || (!zone.matches('.holds-stick,.holds-swipe') && buttons.size)) return void press(b ? b.dataset.button : nearest(zone, e), e.pointerId);
      if (stick && zone.classList.contains('holds-stick')) { if ([...fingers.values()].some((f) => f.stick)) return; fingers.set(e.pointerId, { stick: true, zone }); stick.start(...local(zone, e)); }
      if (zone.classList.contains('holds-swipe')) { const dot = el('div', { class: 'dot', 'aria-hidden': true }), [x, y] = local(zone, e); zone.append(dot); dot.style.transform = `translate(${x}px,${y}px)`; fingers.set(e.pointerId, { swipe: true, zone, dot, x: e.clientX, y: e.clientY }); }
    };
    /** A thumb that lands between two buttons means the nearest one. */
    const nearest = (zone, e) => [...zone.querySelectorAll('[data-button]')].map((n) => { const b = n.getBoundingClientRect(); return [Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2), n.dataset.button]; }).sort((a, b) => a[0] - b[0])[0]?.[1];
    const drag = (e) => {
      const f = fingers.get(e.pointerId); if (!f) return;
      if (f.stick) stick.drag(...local(f.zone, e));
      if (f.swipe) {
        const [x, y] = local(f.zone, e); f.dot.style.transform = `translate(${x}px,${y}px)`;
        const dx = e.clientX - f.x, dy = e.clientY - f.y, ax = Math.abs(dx), ay = Math.abs(dy);
        // one finger can draw a whole path without lifting; a diagonal waits until it is clear
        if (Math.max(ax, ay) > 22 && Math.max(ax, ay) > Math.min(ax, ay) * 1.3) { const dir = ax > ay ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; if (f.last !== dir) turn(dir); f.last = dir; f.x = e.clientX; f.y = e.clientY; }
      }
    };
    const up = (e) => letGo(e.pointerId);
    box.addEventListener('pointerdown', down); box.addEventListener('pointermove', drag);
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(t, up);
    for (const t of ['touchstart', 'touchmove', 'contextmenu']) root.addEventListener(t, prevent, { passive: false }); // no scrolling, zooming or text menus
    function prevent(e) { if (e.cancelable && !e.target.closest('.strip')) e.preventDefault(); }

    // a computer can be a controller too: arrows or WASD, Space, and 1 to 6
    const ARROWS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
    const steer = () => { const on = (d) => (keys.has(d) ? 1 : 0), x = on('right') - on('left'), y = spec.stick === 'x' ? 0 : on('down') - on('up'), n = Math.hypot(x, y) || 1; move(x / n, y / n); };
    const keydown = (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      const dir = ARROWS[e.code], b = e.code === 'Space' ? 0 : /^Digit[1-6]$/.test(e.code) ? +e.code[5] - 1 : -1;
      if (dir && (spec.swipe || spec.stick)) { e.preventDefault(); if (spec.swipe) turn(dir); else { keys.add(dir); steer(); } }
      if (b >= 0 && spec.buttons?.[b]) { e.preventDefault(); press(spec.buttons[b].id, 'key' + e.code); }
    };
    const keyup = (e) => { const dir = ARROWS[e.code]; if (dir && keys.delete(dir)) steer(); letGo('key' + e.code); };
    addEventListener('keydown', keydown); addEventListener('keyup', keyup);
    const seen = new ResizeObserver(() => stick?.size()); seen.observe(left); seen.observe(right);

    const release = () => { for (const k of [...fingers.keys()]) letGo(k); keys.clear(); now.taps = []; now.turns = []; clearTimeout(timer); timer = 0; if (now.x || now.y) { now.x = now.y = 0; flush(); } };
    return {
      update(next, { fresh }) {
        spec = next; const list = spec.buttons || [], sig = JSON.stringify([spec.stick, spec.swipe, list.map((b) => [b.id, b.side])]);
        if (fresh || sig !== shape) {
          release(); shape = sig; buttons.clear(); stick = null; left.replaceChildren(); right.replaceChildren(); left.className = 'zone left'; right.className = 'zone right';
          if (spec.stick) stick = makeStick(left, spec.stick === 'x');
          if (spec.swipe) { left.classList.add('holds-swipe'); left.append(arrow, el('span', { class: 'hint-swipe' }, 'Swipe anywhere here')); }
          for (const b of list) { const label = el('b'), icon = el('span', { class: 'pic' }), node = el('button', { type: 'button', class: 'big', 'data-button': b.id, tabindex: -1 }, icon, label); (b.side === 'left' && !spec.stick && !spec.swipe ? left : right).append(node); buttons.set(b.id, { el: node, label, icon }); }
          for (const z of [left, right]) { const n = z.querySelectorAll('.big').length; z.dataset.n = n; z.hidden = !z.childElementCount; }
          box.classList.toggle('swipes', !!spec.swipe); stick?.size();
        }
        title.textContent = spec.title || ''; text.textContent = spec.text || ''; text.hidden = !spec.text;
        for (const b of list) { const n = buttons.get(b.id); n.off = !!b.off; n.el.classList.toggle('off', n.off); n.label.textContent = b.label || ''; n.icon.textContent = b.icon || ''; n.icon.hidden = !b.icon; n.el.style.setProperty('--b', b.hex || ''); }
      },
      release,
      close() { release(); seen.disconnect(); removeEventListener('keydown', keydown); removeEventListener('keyup', keyup); for (const t of ['touchstart', 'touchmove', 'contextmenu']) root.removeEventListener(t, prevent); },
    };
  });

  /* ---------- cards, choices, typing ---------- */
  Phone.view('panel', (root, api) => {
    const title = el('h1'), text = el('p'), bar = el('i'), time = el('div', { class: 'time', hidden: true }, bar), hand = el('div', { class: 'hand', role: 'group', 'aria-label': 'Your cards' });
    const box = el('input', { type: 'text', class: 'write', autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'send', spellcheck: 'false' }), go = el('button', { type: 'submit', class: 'btn primary' });
    const form = el('form', { class: 'typing', hidden: true }, box, go), buttons = el('div', { class: 'choices' }), page = el('div', { class: 'panel' }, time, el('div', { class: 'say', 'aria-live': 'polite' }, title, text), form, hand, buttons);
    root.append(page);
    const cards = new Map(), chosen = new Set(), knobs = new Map(); // id -> { el, ... }
    let spec = {}, shownAt = 0, downAt = 0, locked = false, inputId = '', clock = null, drag = null, size = '';
    root.addEventListener('pointerdown', touched, true); function touched() { downAt = performance.now(); }
    /** The second tap of a double tap must not hit whatever has just appeared under the finger. */
    const early = (e, born = 0) => e.detail > 0 && downAt < Math.max(shownAt, born) + GUARD;
    const send = (a) => { if (locked) return; if (!api.send({ a })) return; locked = true; page.classList.add('sent'); };

    /* cards */
    const limits = () => ({ min: spec.pick?.min ?? 1, max: spec.pick?.max ?? 1 }), enough = () => { const { min, max } = limits(); return !!spec.pick && chosen.size >= min && chosen.size <= max; };
    const inOrder = () => (spec.cards || []).filter((c) => chosen.has(c.id)).map((c) => c.id);
    const nope = (n) => { Cozy.sound('no'); n.classList.remove('nope'); void n.offsetWidth; n.classList.add('nope'); };
    const tapCard = (id) => {
      const c = cards.get(id); if (!spec.pick || locked) return; if (c.off) return nope(c.el);
      const { max } = limits();
      if (chosen.has(id)) chosen.delete(id); else { if (max === 1) chosen.clear(); else if (chosen.size >= max) return nope(c.el); chosen.add(id); }
      Cozy.sound('tap'); layout(); sync();
    };
    const makeCard = (c) => {
      const n = el('button', { type: 'button', class: 'card' }), card = { el: n, born: performance.now() };
      // Handled by hand instead of with click, so a flick and a tap can never both count.
      n.addEventListener('pointerdown', (e) => { if (e.button > 0 || drag || locked || early({ detail: 1 }, card.born)) return; drag = { id: c.id, p: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), dy: 0 }; try { n.setPointerCapture(e.pointerId); } catch { /* gone */ } });
      n.addEventListener('pointermove', (e) => {
        if (drag?.p !== e.pointerId || drag.id !== c.id) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far = drag.far || Math.hypot(dx, dy) > 12; drag.dy = dy;
        if (drag.far && spec.pick && limits().max === 1 && !card.off) { n.classList.add('dragging'); n.style.transform = place(card, dx, Math.min(dy, 20)); n.classList.toggle('will', dy < -70); }
      });
      const end = (ok) => (e) => {
        if (drag?.p !== e.pointerId || drag.id !== c.id) return;
        const { far, dy } = drag; drag = null; n.classList.remove('dragging', 'will');
        if (ok && !far) tapCard(c.id);
        else if (ok && dy < -70 && spec.pick && limits().max === 1) { if (card.off) nope(n); else { chosen.clear(); chosen.add(c.id); sync(); n.classList.add('flown'); send({ cards: [c.id] }); } }
        layout();
      };
      n.addEventListener('pointerup', end(true)); n.addEventListener('pointercancel', end(false));
      n.addEventListener('click', (e) => { if (e.detail === 0) tapCard(c.id); }); // keyboard and screen readers
      return card;
    };
    const paint = (card, c) => {
      const sig = JSON.stringify([c.text, c.corner, c.name, c.symbol, c.hex, c.ink, c.art]); card.off = !!c.off;
      card.el.classList.toggle('off', card.off); card.el.setAttribute('aria-label', (c.label || [c.name, c.text].filter(Boolean).join(' ') || 'Card') + (c.off ? ', not playable now' : ''));
      if (card.sig === sig) return; card.sig = sig;
      card.el.style.setProperty('--c', c.hex || '#fff8ea'); card.el.style.setProperty('--ink', c.ink || (c.hex ? '#fff' : '#352018'));
      const corner = c.corner ?? (String(c.text ?? '').length <= 3 ? c.text : ''), middle = Phone.face?.(c) || (c.symbol && Cozy.COLORS[c.symbol] ? el('span', { class: 'mark', html: Cozy.symbol(c.symbol) }) : el('span', { class: 'face', 'data-long': String(c.text ?? '').length > 3 }, c.text ?? ''));
      card.el.replaceChildren(...[corner !== '' && corner != null ? el('span', { class: 'corner' }, corner) : null, middle, c.name ? el('span', { class: 'cap' }, c.name) : null].filter(Boolean));
    };
    const place = (c, dx = 0, dy = 0) => `translate(${c.x + dx}px,${c.y + (chosen.has(c.id) ? -Math.min(26, c.h * 0.14) : 0) + dy}px) rotate(${c.tilt}deg)`;
    /** Biggest cards that still leave a finger's width of every card visible. */
    const layout = () => {
      const list = (spec.cards || []).map((c) => cards.get(c.id)), n = list.length, W = hand.clientWidth, H = hand.clientHeight; if (!n || !W || !H) return;
      let best = null;
      for (let rows = 1; rows <= 4; rows++) {
        const per = Math.ceil(n / rows), h = Math.min(250, rows === 1 ? H - 34 : (H - 30) / (1 + (rows - 1) * 0.82), (W - 34) / 0.69), w = h * 0.69, step = per > 1 ? Math.min(w + 10, (W - 34 - w) / (per - 1)) : 0;
        const good = per === 1 || step >= 44, score = good ? h : Math.max(0, step) - 1000; if (h > 40 && (!best || score > best.score)) best = { rows, per, h, w, step, score };
      }
      if (!best) return; const { rows, per, h, w, step } = best, down = rows > 1 ? h * 0.82 : 0, top = (H - 30 - (h + down * (rows - 1))) / 2 + 24;
      hand.style.setProperty('--w', w + 'px'); hand.style.setProperty('--h', h + 'px');
      list.forEach((c, i) => {
        const row = Math.floor(i / per), inRow = Math.min(per, n - row * per), k = i % per, mid = k - (inRow - 1) / 2;
        Object.assign(c, { h, x: W / 2 + mid * step - w / 2, y: top + row * down + (rows === 1 ? Math.abs(mid) ** 1.6 * 2.2 : 0), tilt: rows === 1 && n > 1 ? clamp(mid * 1.6, -9, 9) : 0 });
        c.el.style.zIndex = i + 1; c.el.classList.toggle('chosen', chosen.has(c.id)); c.el.setAttribute('aria-pressed', chosen.has(c.id));
        if (drag?.id !== c.id) c.el.style.transform = place(c);
      });
    };
    const watch = new ResizeObserver(() => { const s = hand.clientWidth + 'x' + hand.clientHeight; if (s !== size) { size = s; layout(); } }); watch.observe(hand);

    /* buttons */
    const allButtons = () => { const list = spec.buttons || []; return spec.pick && !list.some((b) => b.cards) ? [{ id: ' play', label: spec.pick.label || 'Play', primary: true, cards: true }, ...list] : list; };
    const pressButton = (id, e) => {
      const k = knobs.get(id); if (!k || k.el.disabled || locked || early(e, k.born)) return;
      const b = allButtons().find((x) => x.id === id); Cozy.sound('tap');
      send(id === ' play' ? { cards: inOrder() } : b.cards ? { button: id, cards: inOrder() } : { button: id });
    };
    const sync = () => {
      const list = allButtons(), ids = new Set(list.map((b) => b.id));
      for (const [id, k] of knobs) if (!ids.has(id)) { k.el.remove(); knobs.delete(id); }
      list.forEach((b, i) => {
        let k = knobs.get(b.id);
        if (!k) { const token = el('span', { class: 'who' }), label = el('b'), note = el('small'), n = el('button', { type: 'button', class: 'btn', onclick: (e) => pressButton(b.id, e) }, token, el('span', { class: 'words' }, label, note)); knobs.set(b.id, (k = { el: n, token, label, note, born: performance.now() })); }
        k.label.textContent = b.label || ''; k.note.textContent = b.note || ''; k.note.hidden = !b.note;
        const color = Cozy.COLORS[b.color] ? b.color : ''; if (k.color !== color) { k.color = color; k.token.replaceChildren(...(color ? [Cozy.token(color)] : [])); k.token.hidden = !color; }
        k.el.classList.toggle('primary', !!b.primary); k.el.disabled = !!b.off || (!!b.cards && !enough());
        if (buttons.children[i] !== k.el) buttons.insertBefore(k.el, buttons.children[i] || null);
      });
      buttons.hidden = !list.length; buttons.dataset.n = list.length; buttons.classList.toggle('two', list.length > 4);
    };

    /* typing */
    form.addEventListener('submit', (e) => { e.preventDefault(); const t = box.value.trim(); if (!t || locked) return; Cozy.sound('tap'); box.blur(); send({ text: t }); if (locked) delete drafts[inputId]; });
    box.addEventListener('input', () => { drafts[inputId] = box.value; go.disabled = !box.value.trim(); });

    const tick = () => { if (!clock) return; const left = Math.max(0, clock.left - (performance.now() - clock.at)); bar.style.transform = `scaleX(${left / clock.total})`; time.classList.toggle('soon', left < 5000); if (left > 0) clock.frame = requestAnimationFrame(tick); };
    return {
      update(next, { fresh, id, ask, draft }) {
        spec = next; locked = false; page.classList.remove('sent');
        if (fresh) { shownAt = performance.now(); chosen.clear(); drag = null; if (ask) { page.classList.remove('hey'); void page.offsetWidth; page.classList.add('hey'); } }
        page.classList.toggle('asking', !!ask); page.classList.toggle('has-cards', !!spec.cards?.length); page.classList.toggle('has-input', !!spec.input);
        title.textContent = spec.title || ''; title.hidden = !spec.title; text.textContent = spec.text || ''; text.hidden = !spec.text;
        const list = spec.cards || [], ids = new Set(list.map((c) => c.id)); hand.hidden = !list.length;
        for (const [cid, c] of cards) if (!ids.has(cid)) { c.el.remove(); cards.delete(cid); if (drag?.id === cid) drag = null; }
        list.forEach((c) => { let card = cards.get(c.id); if (!card) { card = makeCard(c); card.id = c.id; cards.set(c.id, card); } card.el.classList.remove('flown'); paint(card, c); hand.append(card.el); });
        for (const cid of chosen) if (!cards.get(cid) || cards.get(cid).off) chosen.delete(cid);
        const { input } = spec; form.hidden = !input;
        if (input) { if (fresh && inputId !== (draft || 'p' + id)) { inputId = draft || 'p' + id; box.value = drafts[inputId] || ''; } box.maxLength = input.max || 60; box.placeholder = input.placeholder || ''; box.setAttribute('aria-label', input.placeholder || spec.title || 'Your answer'); go.textContent = input.label || 'Send'; go.disabled = !box.value.trim(); }
        cancelAnimationFrame(clock?.frame); clock = spec.time ? { ...spec.time, at: performance.now() } : null; time.hidden = !clock; tick();
        sync(); layout();
      },
      release() { if (drag) { drag = null; layout(); } },
      close() { watch.disconnect(); cancelAnimationFrame(clock?.frame); clock = null; root.removeEventListener('pointerdown', touched, true); },
    };
  });
  const drafts = {}; // half-written text survives a pause or a lost connection
})();
