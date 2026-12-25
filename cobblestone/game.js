/* Cobblestone on screen: the board, animations and decisions. Rules are in rules.js, dialogs in desk.js.
   show() plays the `news` of an action one after another on `view`, a copy of the state that catches up piece by piece. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), { el, token } = Cozy, R = CobblestoneRules, AI = CobblestoneAI, { SPACES, GROUPS } = R, { SETS, n0, money, list } = Desk;
  const TIMES = ['dusk', 'night', 'dawn', 'day'], quiet = Cozy.reducedMotion();
  let m, view, cells, pawns = [], rows = [], hurry = false, watching = false, brisk = false, enough = false, refresh = () => {}, spun = 0, greeted = -1, hands = null, aim = null, waiting = new Set(), moving = new Set();

  /* ---------- time: every delay can be cut short by tapping the board ---------- */
  const t = (ms) => Cozy.ms(ms) * (watching ? 0.1 : brisk ? 0.85 : 1) * (hurry ? 0.12 : 1);
  const pause = (ms) => new Promise((r) => { const end = () => { clearTimeout(id); waiting.delete(end); r(); }, id = setTimeout(end, t(ms)); waiting.add(end); });
  const animate = (node, frames, ms, easing = 'ease-in-out') => {
    if (quiet) return Promise.resolve();
    const a = node.animate(frames, { duration: t(ms), easing, fill: 'none' }); moving.add(a);
    return Promise.race([a.finished.catch(() => {}), Cozy.sleep(t(ms) + 120)]).then(() => moving.delete(a));
  };
  const rush = () => { hurry = true; waiting.forEach((f) => f()); moving.forEach((a) => { a.playbackRate = 6; }); if (performance.now() - spun > 450) wheels.all.forEach((w) => w.skip?.()); };
  $('town').addEventListener('pointerdown', rush);
  // The second tap of a double tap is not a new choice: the first one may have put something else under the finger, such as the next
  // player's button or a space that opens its card. Tapping the same button quickly, to add money or houses, still counts every time.
  let tapped = { at: -1e4 };
  addEventListener('click', (e) => {
    if (!e.detail) return; const hit = e.target.closest('button,a,label') || e.target, now = e.timeStamp; // no detail: keyboard
    if (now - tapped.at < 450 && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 24 && (hit !== tapped.hit || hit.matches('.cell'))) { e.preventDefault(); return e.stopImmediatePropagation(); }
    tapped = { hit, at: now, x: e.clientX, y: e.clientY };
  }, true);
  addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return; if (e.repeat) return e.preventDefault(); // a held key decides only once
    if (aim?.run && !document.querySelector('dialog[open]') && !e.target.closest?.('button,a,input')) { e.preventDefault(); aim.run(); }
  });

  /* ---------- the board: positions in units, 12 across ---------- */
  const DEEP = 1.5, side = (i) => ['top', 'right', 'bottom', 'left'][Math.floor(i / 10)], corner = (i) => i % 10 === 0;
  const rect = (i) => {
    const k = i % 10, along = DEEP + k - 1, s = Math.floor(i / 10), far = 12 - DEEP;
    if (!k) return { x: s === 1 || s === 2 ? far : 0, y: s > 1 ? far : 0, w: DEEP, h: DEEP };
    return s === 0 ? { x: along, y: 0, w: 1, h: DEEP } : s === 1 ? { x: far, y: along, w: DEEP, h: 1 } : s === 2 ? { x: 11 - along, y: far, w: 1, h: DEEP } : { x: 0, y: 11 - along, w: DEEP, h: 1 };
  };
  const pc = (n) => `${((n / 12) * 100).toFixed(3)}%`;
  const ring = $('ring'), square = $('square'); square.style.backgroundImage = Art.square();
  square.append(el('div', { class: 'pool' })); ring.append(el('div', { class: 'skyline', html: Art.skyline() })); [[1.75, 1.8], [9.55, 1.8], [1.75, 8.3], [9.55, 8.3]].forEach(([x, y]) => ring.append(el('div', { class: 'post', style: `left:${pc(x)};top:${pc(y)}`, html: Art.post() })));
  cells = SPACES.map((sp, i) => {
    const q = rect(i), homes = el('span', { class: 'homes' }), plate = el('span', { class: 'plate' }), price = el('span', { class: 'pr' }, sp.price || (sp.type === 'tax' ? `Pay ${sp.amount}` : ''));
    const node = el('button', { type: 'button', class: `cell ${side(i)}${corner(i) ? ' corner' : ''}`, 'data-at': i, style: `left:${pc(q.x)};top:${pc(q.y)};width:${pc(q.w)};height:${pc(q.h)};${Desk.color(i)}`, onclick: () => { if (aim?.run && aim.to === i) aim.run(); else if (m) Desk.space(m.state, i, m, () => hands); }, onpointerenter: (e) => { if (e.pointerType === 'mouse') peek(i); }, onpointerleave: () => peek(-1) },
      sp.group ? plate : null, el('span', { class: 'mid' }, el('span', { class: 'ico', html: Art.icon(i) }), el('span', { class: 'nm' }, sp.name), corner(i) ? null : price), sp.group ? el('span', { class: 'band' }, [0, 1, 2].map(() => el('i', { class: 'w' })), homes) : null);
    ring.append(node); return { node, homes, plate, price, lvl: 0 };
  });
  const bars = el('div', { class: 'bars', hidden: true }), barred = () => { bars.hidden = !view.lock.some((n, i) => n && !view.out[i]); }; ring.append(bars); Fx.alive(ring, ring.querySelector('.skyline'), cells.map((c) => c.node));
  const paint = (i) => {
    const o = view.own[i], l = view.lvl[i], c = cells[i], sp = SPACES[i]; if (!sp.group) {
      if (sp.type === 'green') { c.node.querySelector('.pot')?.remove(); if (view.pot) c.node.querySelector('.mid').append(el('span', { class: 'pot' }, n0(view.pot))); }
      return c.node.setAttribute('aria-label', sp.name);
    }
    c.node.classList.toggle('owned', o >= 0); c.node.classList.toggle('closed', l < 0); o >= 0 ? c.node.style.setProperty('--c', Cozy.COLORS[m.players[o].color].hex) : c.node.style.removeProperty('--c');
    const mark = o >= 0 ? m.players[o].color : ''; if (c.plate.dataset.c !== mark) { c.plate.dataset.c = mark; c.plate.innerHTML = mark ? Cozy.symbol(mark) : ''; }
    c.price.hidden = o >= 0; const n = Math.max(0, l);
    if (c.lvl !== n) { c.homes.innerHTML = n === 5 ? Art.hotel() : Art.house().repeat(n); c.lvl = n; }
    c.node.setAttribute('aria-label', `${sp.name}, ${SETS[sp.group]}, ${o < 0 ? `for sale, ${sp.price}` : `${m.players[o].name} owns it${l ? ', ' + Desk.level(l) : ''}`}`);
  };
  /** Where a pawn stands, in units. Several on one space spread out; prisoners stand behind the bars. */
  const spot = (p) => {
    const at = view.at[p], q = rect(at), same = view.at.map((a, i) => i).filter((i) => view.at[i] === at && !view.out[i] && !!view.lock[i] === !!view.lock[p]), k = same.indexOf(p), n = same.length;
    let x = q.x + q.w / 2, y = q.y + q.h * 0.68; const cols = q.w < 1.2 ? 2 : 3, r = Math.floor(k / cols), inRow = Math.min(cols, n - r * cols);
    if (n > 1) { x += ((k % cols) - (inRow - 1) / 2) * 0.4; y += (r - (Math.ceil(n / cols) - 1) / 2) * 0.36; }
    if (at === R.Town.LOCKUP) y += view.lock[p] ? -0.1 : 0.28;
    return { x, y };
  };
  const place = (p) => { const s = spot(p); pawns[p].style.left = pc(s.x); pawns[p].style.top = pc(s.y); pawns[p].style.zIndex = view.seat === p ? 9 : 8; };
  /** Marks where the waiting move leads. With run, tapping the space or the pawn moves. */
  const setAim = (a) => {
    aim = a; cells.forEach((c) => c.node.classList.remove('target', 'trail', 'tap')); pawns.forEach((n) => n.classList.remove('go')); if (!a) return;
    const from = view.at[a.p]; cells[a.to].node.classList.add('target'); cells[a.to].node.classList.toggle('tap', !!a.run); if (!a.jump) for (let i = 1; i < a.steps; i++) { const c = cells[(from + i) % 40].node; c.style.setProperty('--i', i); c.classList.add('trail'); }
    pawns[a.p].classList.toggle('go', !!a.run);
  };
  const here = (at) => cells.forEach((c, i) => c.node.classList.toggle('here', i === at));

  /* ---------- a closer look: hovering lights up a player's property, or shows a space in short ---------- */
  const spotlight = (p) => { $('town').classList.toggle('dimmed', p >= 0 && !!m && R.owned(m.state, p).length > 0); cells.forEach((c, i) => c.node.classList.toggle('lit', p >= 0 && !!m && m.state.own[i] === p)); };
  const tag = el('div', { class: 'peek', 'aria-hidden': 'true', hidden: true }); let peekT; document.body.append(tag);
  const peek = (i) => {
    clearTimeout(peekT); tag.hidden = true; cells.forEach((c) => c.node.classList.remove('kin')); if (i < 0 || !m) return; if (SPACES[i].group) R.setOf(i).forEach((j) => cells[j].node.classList.add('kin'));
    peekT = setTimeout(() => {
      const s = m.state, sp = SPACES[i], o = s.own[i], r = cells[i].node.getBoundingClientRect(), k = side(i);
      tag.replaceChildren(el('b', {}, sp.name), el('span', {}, !sp.group ? Desk.about(s, i) : o < 0 ? `For sale, ${R.price(s, i)}` : s.lvl[i] < 0 ? `${nameOf(o)}. Mortgaged, no rent` : `${nameOf(o)}. Rent ${sp.type === 'works' ? `${R.rent(s, i)} times the spin` : n0(R.rent(s, i))}`)); tag.hidden = false;
      const w = tag.offsetWidth, h = tag.offsetHeight, x = k === 'left' ? r.right + 12 : k === 'right' ? r.left - w - 12 : r.left + r.width / 2 - w / 2, y = k === 'top' ? r.bottom + 12 : k === 'bottom' ? r.top - h - 12 : r.top + r.height / 2 - h / 2; tag.style.transform = `translate(${Math.max(6, Math.min(innerWidth - w - 6, x))}px,${y}px)`;
    }, 220);
  };

  /* ---------- players ---------- */
  /** Money counts up or down to its new value. */
  const showCash = (p, count) => {
    const r = rows[p], to = view.cash[p], put = (n) => { r.shown = n; r.cash.lastChild.textContent = n0(Math.round(n)); }; if (r.goal === to && count == null) return; r.goal = to; cancelAnimationFrame(r.raf);
    if (!count || quiet || watching || r.shown == null) return put(to); const from = r.shown, ms = t(420), t0 = performance.now();
    r.cash.classList.remove('bump'); void r.cash.offsetWidth; r.cash.classList.add('bump'); (function step(now) { const k = Math.min(1, Math.max(0, (now - t0) / ms)); put(k === 1 ? to : from + (to - from) * k); if (k < 1) r.raf = requestAnimationFrame(step); })(t0);
  };
  /** The sum that somebody just won or lost stays next to their money for a moment. */
  const chip = (p, n) => {
    const r = rows[p]; if (watching) return; r.sum = (r.chip?.isConnected ? r.sum : 0) + n; r.chip?.remove(); clearTimeout(r.off); if (!r.sum) return;
    r.li.append((r.chip = el('span', { class: 'delta' + (r.sum < 0 ? ' less' : '') }, `${r.sum < 0 ? '−' : '+'}${n0(Math.abs(r.sum))}`))); const mine = r.chip; r.off = setTimeout(() => mine.remove(), Math.max(1600, Cozy.ms(2400)));
  };
  const paintPlayer = (p) => {
    const { li, pips, tag, button } = rows[p]; li.classList.toggle('out', !!view.out[p]); li.classList.toggle('locked', !!view.lock[p]);
    for (const g in GROUPS) { GROUPS[g].forEach((i, k) => pips[g].children[k].classList.toggle('on', view.own[i] === p)); pips[g].classList.toggle('full', R.fullSet(view, p, g)); }
    tag.textContent = view.lock[p] ? 'Lock-up' : view.cards[p].length ? 'Release card' : ''; tag.hidden = !tag.textContent;
    button.setAttribute('aria-label', `${m.players[p].name}, ${view.out[p] ? 'bankrupt' : `${view.cash[p]} in cash, ${R.owned(view, p).length} properties`}`);
  };

  /* ---------- the talk: one status line, and the buttons below it ---------- */
  const say = (text, p) => { $('status').replaceChildren(el('span', {}, p == null ? null : token(m.players[p].color), text)); };
  const ICONS = { spin: '<circle cx="12" cy="12" r="9"/><path d="M12 3v9l6 6"/>', move: '<path d="M4 12h14M13 6l6 6-6 6"/>', coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.5h4a1.7 1.7 0 0 1 0 3.4h-3a1.7 1.7 0 0 0 0 3.4h4"/>', gavel: '<path d="M10 10l10 10M6 12l6-6M4 10l4 4M10 4l4 4M3 21h9"/>', swap: '<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>', end: '<path d="M5 12l5 5L20 7"/>', lock: '<path d="M5 4v16M10 4v16M15 4v16M20 4v16M3 4h19M3 20h19"/>', key: '<circle cx="8" cy="8" r="4.5"/><path d="M11.5 11.5L20 20M17 17l2.5-2.5"/>' };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
  /** The buttons for a decision. sub: what the button does, tip: a line below, topic: the rule behind the "?". */
  const choices = (list = [], { guard = 220, tip = '', topic } = {}) => {
    const born = performance.now(), on = Guide.on(); $('talk').classList.toggle('plain', !on);
    const nodes = list.map((c) => el('button', { type: 'button', class: 'btn' + (c.primary ? ' primary' : ''), disabled: c.disabled, onclick: () => { if (performance.now() - born > guard) { Cozy.sound('tap'); c.run(); } } }, el('span', { class: 'do', html: c.icon ? svg(c.icon) : '' }, c.label), c.sub && on ? el('small', {}, c.sub) : null)); // the guard stops a double tap from choosing twice
    $('choices').replaceChildren(...nodes); $('tip').replaceChildren(...(topic ? [on && tip ? el('span', {}, tip) : '', Guide.ask(topic, () => refresh())] : [])); nodes.find((n) => n.classList.contains('primary') && !n.disabled)?.focus({ preventScroll: true });
  };
  const narrow = matchMedia('(max-width:820px),(max-aspect-ratio:1/1)'), arrange = () => { narrow.matches ? $('players').after($('talk')) : $('stage').append($('talk')); };
  narrow.addEventListener('change', arrange); arrange();
  const tool = (icon, label, cls) => { const b = el('button', { type: 'button', class: 'btn ' + (cls || ''), html: `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>` }, label); $('tools').append(b); return b; };
  const tools = { trade: tool(ICONS.swap, 'Trade'), manage: tool('<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5"/>', 'Manage'), news: tool('<path d="M5 4h11v16H7a2 2 0 0 1-2-2zM16 9h3v9a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h3"/>', 'News', 'more') };
  tools.news.onclick = () => allNews();
  const noTools = () => { tools.trade.disabled = tools.manage.disabled = true; tools.trade.onclick = tools.manage.onclick = null; tools.manage.classList.remove('hot'); };

  /* ---------- the stage ---------- */
  const wheels = new Cozy.WheelSet({ count: 2 }), total = el('div', { class: 'total', hidden: true }), spinner = el('div', { class: 'spinner' }, wheels.el, total), stage = $('show');
  // the second tap of a double tap on a wheel does nothing: it neither skips the spin nor moves the pawn
  wheels.el.addEventListener('click', (e) => { if (performance.now() - spun < 450) e.stopPropagation(); }, true);
  const showTotal = (v) => { total.hidden = !v; total.textContent = v ? v[0] + v[1] : ''; };
  /** The wheels wait for the next spin, or show the numbers of the last one. */
  const setWheels = (v) => {
    if (!v) { if (stage.firstChild !== spinner) wheels.cancel(); showTotal(); return put(spinner); }
    if (wheels.all.some((w, i) => !w.el.classList.contains('landed') || +w.hubText.textContent !== v[i])) wheels.spin({ result: v, time: 1 }); showTotal(v); put(spinner);
  };
  /** Spins to the numbers. The second wheel keeps everybody waiting a little longer. */
  const spinTo = (v, fast) => { spun = performance.now(); showTotal(); const times = Cozy.settings.speed === 'quick' ? [] : fast ? [1700, 2000] : [2900, 3500]; return Promise.all(wheels.all.map((w, i) => w.spin({ result: v[i], time: times[i] }))); };
  const put = (node, come) => { if (stage.firstChild !== node || stage.childNodes.length > 1) stage.replaceChildren(node); if (come && !quiet) node.classList.add('come'); return node; };
  const nameOf = (p) => m.players[p].name;
  // the card in the middle can be tapped for the details
  stage.addEventListener('click', (e) => { const d = e.target.closest('.deed[data-at],.note[data-at]'); if (d && m) Desk.space(m.state, +d.dataset.at, m, () => hands); });
  /** The card of the space somebody stands on, with what it means for them. */
  const meaning = (s, p) => {
    const at = s.at[p], sp = SPACES[at], o = s.own[at]; let line, sub;
    if (!sp.group) {
      if (sp.type === 'lockup') { line = s.lock[p] ? 'In the Lock-up' : 'Just visiting'; sub = s.lock[p] ? 'Pay 50, use a release card, or spin a pair on the next turn.' : 'Wave at the people inside.'; }
      if (sp.type === 'gate') { line = 'Welcome back'; sub = `The town pays ${s.rules.gate ? 400 : 200} for landing here.`; }
      if (sp.type === 'green') { line = 'Take a rest'; sub = s.rules.green ? 'Taxes and fines are collected here.' : 'Nothing to pay here.'; }
      if (sp.type === 'tax') { line = ['Pay ', ...money(sp.amount)]; }
      if (sp.type === 'telegram' || sp.type === 'fund') line = 'Draw a card';
    } else if (o < 0) { line = ['For sale: ', ...money(R.price(s, at))]; sub = sp.type === 'street' ? `Rent ${sp.rents[0]}, with the set ${sp.rents[0] * 2}, with a hotel ${n0(sp.rents[5])}` : sp.type === 'tram' ? 'Rent 25, 50, 100 or 200, for 1 to 4 trams' : 'Rent is 4 times the spin, or 10 times with both works'; }
    else { line = [token(m.players[o].color), o === p ? 'Your own' : nameOf(o)]; const r = R.rent(s, at); sub = s.lvl[at] < 0 ? 'Mortgaged, so no rent' : s.event === 'storm' ? 'No rent during the storm' : sp.type === 'works' ? `Rent is ${r} times the spin` : `Rent ${n0(r)}${s.lvl[at] ? `, with ${Desk.level(s.lvl[at])}` : R.fullSet(s, o, sp.group) && sp.type === 'street' ? ', doubled by the full set' : ''}`; }
    return Desk.deed(at, { line, sub });
  };
  const bidsRow = (s) => el('div', { class: 'bids' }, R.living(s).map((p) => { const k = token(m.players[p].color); k.classList.toggle('off', !s.auction.in.includes(p)); k.classList.toggle('now', s.auction.seat === p); k.title = nameOf(p); return k; }));
  const auctionCard = (s) => Desk.deed(s.auction.at, { line: s.auction.n ? [token(m.players[s.auction.by].color), 'Bid ', ...money(s.auction.n)] : 'No bids yet', sub: `Price ${SPACES[s.auction.at].price}`, extra: bidsRow(s) });
  const swapCard = (s, o) => el('div', { class: 'deed' }, el('div', { class: 'main' }, Desk.swap(s, o, m)));
  const note = (e) => { const c = R.Cards[e.deck][e.id]; return el('div', { class: `note ${e.deck}`, 'data-at': m.state.at[e.p], html: Art.icon(e.deck === 'fund' ? 2 : 7) }, el('span', { class: 'kind' }, e.deck === 'fund' ? 'Town Fund' : 'Telegram'), el('b', {}, c.title), el('p', {}, c.text)); };
  /** The card a player still has in hand, so to speak: drawn in this turn, on this space. */
  const lastCard = (s) => { for (let i = m.states.length - 1; i > 0; i--) { if (m.states[i].seat !== s.seat || m.states[i].round !== s.round) return null; const e = m.states[i].news.findLast((x) => x.t === 'card'); if (e) return e; } return null; };
  const setStage = (s) => {
    const p = R.turn(s); if (p == null) return;
    if (s.offer) put(swapCard(s, s.offer)); else if (s.debts.length) { const d = s.debts[0]; put(Desk.deed(d.at ?? s.at[d.from], { line: [`Owes `, ...money(d.n)], sub: `${d.to >= 0 ? `To ${nameOf(d.to)}. ` : ''}${nameOf(d.from)} has ${n0(s.cash[d.from])}.` })); }
    else if (s.auction) put(auctionCard(s)); else if (s.phase === 'move') setWheels(s.spin); else if (s.phase === 'spin' || s.phase === 'meter') setWheels(); else { const e = ['telegram', 'fund'].includes(SPACES[s.at[p]].type) && s.phase === 'act' && lastCard(s); if (!e) put(meaning(s, p)); else if (!stage.querySelector('.note')) put(note(e)); }
  };

  /* ---------- coins and sums ---------- */
  const box = (n) => { const b = n.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; };
  const purse = (p) => (p >= 0 ? rows[p].cash : p === R.POT ? cells[20].node : stage);
  const fly = async (from, to, n) => {
    if (quiet) return; const a = box(from), b = box(to), many = Math.min(8, 2 + Math.floor(n / 45));
    await Promise.all(Array.from({ length: many }, async (_, i) => {
      const c = el('span', { class: 'flying', html: Art.coin() }), dx = (Math.random() - 0.5) * 34, dy = (Math.random() - 0.5) * 26, at = (x, y, k = 1) => `translate(${x - 11}px,${y - 11}px) scale(${k})`; c.style.transform = at(a.x, a.y, 0); document.body.append(c);
      await Cozy.sleep(t(i * 45)); await animate(c, [{ transform: at(a.x, a.y, 0.3) }, { transform: at((a.x + b.x) / 2 + dx, Math.min(a.y, b.y) * 0.55 + ((a.y + b.y) / 2) * 0.45 + dy, 1.25), offset: 0.45 }, { transform: at(b.x, b.y, 0.7) }], 520, 'ease-in'); c.remove();
    }));
  };
  const float = (node, text, less) => { const b = box(node), s = el('span', { class: 'sum' + (less ? ' less' : '') }, text); document.body.append(s); const w = Math.min(innerWidth - s.offsetWidth - 6, Math.max(6, b.x - s.offsetWidth / 2)); s.style.transform = `translate(${w}px,${b.y}px)`; if (quiet) { setTimeout(() => s.remove(), 900); return; } animate(s, [{ transform: `translate(${w}px,${b.y - 20}px) scale(.6)`, opacity: 0 }, { transform: `translate(${w}px,${b.y - 42}px)`, opacity: 1, offset: 0.2 }, { transform: `translate(${w}px,${b.y - 50}px)`, opacity: 1, offset: 0.75 }, { transform: `translate(${w}px,${b.y - 66}px)`, opacity: 0 }], 1100).then(() => s.remove()); };
  /** Money moves: p pays n to q. Below zero is the bank or the Green. */
  const pay = async (p, q, n) => {
    if (p >= 0) { view.cash[p] -= n; showCash(p, true); chip(p, -n); float(view.out[p] ? purse(p) : pawns[p], `−${n0(n)}`, true); } if (p === R.POT || q === R.POT) { view.pot += q === R.POT ? n : -n; paint(20); }
    Cozy.sound('tick'); await fly(p >= 0 && !view.out[p] ? pawns[p] : purse(p), purse(q), n);
    if (q >= 0) { view.cash[q] += n; showCash(q, true); chip(q, n); Cozy.sound(n >= 100 ? 'land' : 'tap'); }
  };

  /* ---------- pawns ---------- */
  const restack = (skip) => view.at.forEach((_, i) => { if (i !== skip && !view.out[i]) place(i); });
  const hop = async (p, from, ms, high = 0.5) => {
    const to = spot(p), u = ring.clientWidth / 12, dx = (from.x - to.x) * u, dy = (from.y - to.y) * u; place(p);
    await animate(pawns[p], [{ transform: `translate(${dx}px,${dy}px) scale(1.12,.86)`, easing: 'cubic-bezier(.2,.7,.4,1)' }, { transform: `translate(${dx / 2}px,${dy / 2 - high * u}px) scale(.95,1.1)`, offset: 0.45, easing: 'cubic-bezier(.6,0,.9,.5)' }, { transform: 'translate(0,0) scale(1)', offset: 0.88 }, { transform: 'scale(1.08,.9)' }], ms, 'linear');
  };
  const travel = async (p, by, bonus, fast) => {
    const step = Math.sign(by), n = Math.abs(by), ms = Math.max(70, Math.min(fast ? 175 : 205, (fast ? 2300 : 3000) / n)); here(-1);
    for (let i = 0; i < n; i++) {
      const from = spot(p); view.at[p] = (view.at[p] + step + 40) % 40; Cozy.sound('step');
      if (quiet) { if (i === n - 1) place(p); } else await hop(p, from, ms);
      if (view.at[p] === 0 && bonus) { Fx.tune('gate', fast ? 0.5 : 1); const g = Fx.area(cells[0].node); Fx.ring(g, '#ffd97e', g.w * 3, 900); Fx.burst(g, { n: 9, kind: 'coin', reach: g.w * 0.9, up: 40, fall: 50, size: 20 }); say(`${nameOf(p)} ${i === n - 1 ? 'reaches' : 'passes'} the Town Gate and collects ${bonus}`, p); const c = pay(R.BANK, p, bonus); if (i === n - 1) await c; }
    }
    restack(); here(view.at[p]);
  };

  /* ---------- news: one line of text each, also for the list ---------- */
  const line = (e) => {
    const N = (p) => (p >= 0 ? nameOf(p) : p === R.POT ? 'the Village Green' : 'the bank'), S = (at) => SPACES[at].name;
    switch (e.t) {
      case 'pay': return e.p < 0 ? `${N(e.to)} receives ${n0(e.n)}${e.p === R.POT ? ' from the Village Green' : ''}` : e.why === 'rent' ? `${N(e.p)} pays ${N(e.to)} ${n0(e.n)} rent for ${S(e.at)}` : e.why === 'tax' ? `${N(e.p)} pays ${n0(e.n)} ${S(e.at)}` : e.why === 'lock' ? `${N(e.p)} pays ${n0(e.n)} to leave the Lock-up` : `${N(e.p)} pays ${n0(e.n)}${e.to >= 0 ? ` to ${N(e.to)}` : ''}`;
      case 'card': { const c = R.Cards[e.deck][e.id]; return `${N(e.p)} draws “${c.title}”`; }
      case 'lock': return `${N(e.p)} is taken to the Lock-up`;
      case 'free': return `${N(e.p)} leaves the Lock-up${{ pair: ' with a pair', card: ' with a release card', time: ' after the third try', pay: '' }[e.by]}`;
      case 'stay': return `No pair. ${N(e.p)} stays in the Lock-up, ${e.left === 1 ? '1 try' : e.left + ' tries'} left`;
      case 'third': return `A third pair in a row! ${N(e.p)} was going too fast`;
      case 'buy': return `${N(e.p)} buys ${S(e.at)} for ${n0(e.n)}`;
      case 'poor': return `${N(e.p)} can't afford ${S(e.at)}`;
      case 'norent': return e.why === 'storm' ? 'No rent during the storm' : `${S(e.at)} is mortgaged, so no rent`;
      case 'auction': return `${S(e.at)} goes to auction`;
      case 'sold': return e.p < 0 ? `Nobody wants ${S(e.at)}` : `${N(e.p)} wins ${S(e.at)} for ${n0(e.n)}`;
      case 'manage': { const up = e.what.filter(([, a, b]) => b > Math.max(a, 0)), down = e.what.filter(([, a, b]) => a > Math.max(b, 0)), shut = e.what.filter(([, a, b]) => b < 0), open = e.what.filter(([, a]) => a < 0), bits = [], at = (l) => list(l.map(([i]) => S(i)));
        if (down.length) bits.push(`sells buildings on ${at(down)}`); if (shut.length) bits.push(`mortgages ${at(shut)}`); if (open.length) bits.push(`lifts the mortgage on ${at(open)}`); if (up.length) bits.push(`builds on ${at(up)}`); return `${N(e.p)} ${list(bits)}`; }
      case 'offer': return `${N(e.a)} ${e.counter ? 'answers' : 'offers'} ${N(e.b)} ${e.counter ? 'with a counter-offer' : 'a trade'}`;
      case 'deal': { const get = (l, cash, c) => list([...l.map(S), c ? 'a release card' : '', cash > 0 ? n0(cash) : ''].filter(Boolean)) || 'nothing'; return `Deal! ${N(e.a)} gets ${get(e.take, -e.pay, e.tc)}, ${N(e.b)} gets ${get(e.give, e.pay, e.gc)}`; }
      case 'nodeal': return `${N(e.b)} says no to ${N(e.a)}`;
      case 'broke': return `${N(e.p)} is bankrupt. ${e.to >= 0 ? `${N(e.to)} takes over everything` : 'The property returns to the bank'}`;
      case 'set': return `${N(e.p)} owns the whole ${SETS[e.group]} set`;
      case 'event': return e.id ? `${R.EVENTS[e.id].name}: ${R.EVENTS[e.id].text}` : 'The town is back to normal';
      default: return null;
    }
  };
  const about = (e) => (e.t === 'pay' ? (e.p >= 0 ? e.p : e.to) : e.t === 'deal' || e.t === 'offer' ? e.a : e.t === 'nodeal' ? e.b : e.p >= 0 ? e.p : null);
  const recent = (max) => { const out = []; for (let i = m.states.length - 1; i > 0 && out.length < max; i--) for (const e of [...m.states[i].news].reverse()) { const text = e.t !== 'offer' && line(e); if (text) out.push(el('li', {}, about(e) == null ? null : token(m.players[about(e)].color), el('span', {}, text))); if (out.length >= max) break; } return out; };
  const allNews = () => { const l = recent(40); Cozy.dialog({ title: 'Town news', body: l.length ? el('ul', { class: 'all-news' }, l) : '<p>Nothing has happened yet.</p>' }); };

  /* ---------- playing one piece of news ---------- */
  const hexOf = (p) => Cozy.COLORS[m.players[p].color].hex;
  /** The stamp lands, and the card flies to its place on the board. */
  const bought = async (at, p, card, word, fast) => { Fx.stamp(card, word, hexOf(p)); await pause(210); Fx.tune('buy', local(p) ? 1 : 0.5); await pause(fast ? 300 : 520); Fx.send(Art.icon(at), stage, cells[at].node, { size: 56, ms: 480 }); await pause(400); own(at, p); Fx.ring(Fx.area(cells[at].node), hexOf(p), 130, 500); await pause(fast ? 180 : 260); };
  /** What changes hands crosses over between the two players. */
  const swapping = (e) => { Fx.tune('swap'); const go = (l, a, b) => l.slice(0, 5).forEach((i, k) => Fx.send(Art.icon(i), rows[a].li, rows[b].li, { delay: k * 90, ms: 800, size: 46 })); go(e.give, e.a, e.b); go(e.take, e.b, e.a); };
  const local = (p) => p >= 0 && m.kind(p) === 'human';
  const PLAY = {
    async move(e, fast) { await travel(e.p, e.by, e.pay, fast); view.seat = e.p; await pause(fast ? 90 : 160); },
    async pay(e, fast) { say(line(e), e.p >= 0 ? e.p : e.to); if (e.why === 'rent' || e.why === 'tax') { put(meaning({ ...view, at: view.at.map((a, i) => (i === e.p ? e.at : a)) }, e.p), true); const c = cells[e.at].node; Fx.tune(e.n >= 250 ? 'ouch' : 'rent', fast && !local(e.to) ? 0.5 : 1); Fx.ring(Fx.area(c), e.to >= 0 ? hexOf(e.to) : '#cf4030', 150); if (e.n >= 250) { Fx.shake($('town'), Math.min(9, 3 + e.n / 150)); Fx.shout(stage, e.n >= 700 ? 'Good heavens!' : 'Ouch!', 'bad', 1300); } }
      await pay(e.p, e.to, e.n); await pause(local(e.p) || local(e.to) ? 650 : fast ? 300 : 450); },
    async card(e) {
      const c = R.Cards[e.deck][e.id]; say(`${nameOf(e.p)} draws a card`, e.p); Fx.tune('paper', local(e.p) ? 1 : 0.5); Fx.send(Art.icon(e.deck === 'fund' ? 2 : 7), cells[view.at[e.p]].node, stage, { size: 64, ms: 560 }); await pause(330); Cozy.announce(`${c.title}. ${c.text}`);
      put(note(e));
      await pause((local(e.p) ? 1500 : 900) + c.text.length * (local(e.p) ? 30 : 19));
    },
    async lock(e) {
      say(line(e), e.p); Fx.tune('lock', local(e.p) ? 1 : 0.5); const from = spot(e.p), c = cells[R.Town.LOCKUP].node; view.at[e.p] = R.Town.LOCKUP; view.lock[e.p] = 1; await hop(e.p, from, 850, 2.2); restack(); here(R.Town.LOCKUP); paintPlayer(e.p);
      barred(); Fx.tune('clang', local(e.p) ? 1 : 0.5); animate(bars, [{ transform: 'translateY(-90%)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.55 }, { transform: 'translateY(-10%)', offset: 0.75 }, { transform: 'none' }], 360, 'ease-in'); Fx.shake(c, 4); Fx.puff(Fx.area(c), 8, 20); await pause(750);
    },
    async free(e) { view.lock[e.p] = 0; if (e.by === 'card') view.cards[e.p].pop(); say(line(e), e.p); paintPlayer(e.p); Fx.tune('key', local(e.p) ? 1 : 0.5); await animate(bars, [{ transform: 'none' }, { transform: 'translateY(-90%)', opacity: 0 }], 420, 'ease-in'); barred(); restack(); Fx.burst(Fx.area(cells[10].node), { n: 8, reach: 50 }); await pause(350); },
    async stay(e) { say(line(e), e.p); Cozy.sound('no'); await pause(local(e.p) ? 1000 : 650); },
    async third(e) { say(line(e), e.p); await pause(1500); },
    async buy(e, fast) { say(line(e), e.p); const card = put(meaning(view, e.p)); await pay(e.p, R.BANK, e.n); await bought(e.at, e.p, card, fast ? 'Bought' : 'Yours!', fast); },
    async skip() {},
    async poor(e) { say(line(e), e.p); await pause(1100); },
    async norent(e) { say(line(e), e.p); put(meaning(view, e.p), true); await pause(650); },
    async auction(e) { say(line(e)); Fx.gavel(put(Desk.deed(e.at, { line: 'Auction!', sub: 'Bids start at 10' }), true)); Fx.tune('gavel'); await pause(850); },
    async bid(e) { say(`${nameOf(e.p)} bids ${n0(e.n)}`, e.p); Cozy.sound('hop'); const c = stage.firstChild; if (c) animate(c, [{ transform: 'none' }, { transform: 'scale(1.045)' }, { transform: 'none' }], 200); await pause(local(e.p) ? 60 : 260); },
    async pass(e) { say(`${nameOf(e.p)} is out`, e.p); Cozy.sound('step'); await pause(local(e.p) ? 60 : 160); },
    async sold(e) { say(line(e), e.p >= 0 ? e.p : null); const card = stage.firstChild; if (e.p < 0) return pause(700); Fx.gavel(stage); Fx.tune('sold'); await pause(420); await pay(e.p, R.BANK, e.n); await bought(e.at, e.p, card, 'Sold!'); },
    async manage(e, fast) {
      say(line(e), e.p); const up = e.what.find(([, a, b]) => b > Math.max(a, 0));
      if (up && !watching) { const [i, , l] = up, s = { ...view, lvl: view.lvl.map((x, j) => (j === i ? l : x)), event: null }; put(Desk.deed(i, { line: l === 5 ? 'A new hotel' : l > 1 ? `Now ${l} houses` : 'The first house', sub: `Rent goes from ${n0(R.rent({ ...view, event: null }, i))} to ${n0(R.rent(s, i))}` }), true); }
      if (e.n < 0) await pay(e.p, R.BANK, -e.n);
      const rise = []; // one house at a time, evenly over the set, as it is built by hand
      for (let left = true; left; ) { left = false; for (const [i, , b] of e.what) if (view.lvl[i] !== b) { left = true; const up = b > view.lvl[i]; view.lvl[i] += up ? 1 : -1; paint(i); const inn = up && view.lvl[i] === 5; if (up) Fx.tune(inn ? 'inn' : 'knock', fast ? 0.5 : 1); else Cozy.sound('step'); if (up && view.lvl[i] > 0) { const h = Fx.area(cells[i].homes); inn ? Fx.burst(h, { n: 12, reach: 60, up: 20 }) : Fx.puff(h, 5); } const home = cells[i].homes.lastElementChild; if (up && home) rise.push(animate(home, [{ transform: 'scale(1.1,0)' }, { transform: 'scale(.9,1.35)', offset: 0.6 }, { transform: 'none' }], 380, 'ease-out')); await pause(e.what.length > 6 || fast ? 110 : 170); } }
      await Promise.all(rise); if (e.n > 0) await pay(R.BANK, e.p, e.n); await pause(300);
    },
    async offer(e) { say(line(e), e.a); Cozy.sound('turn'); await pause(150); },
    async deal(e) {
      say(line(e), e.a); if (!local(e.a) || !local(e.b)) { put(swapCard(view, e), true); await pause(local(e.a) || local(e.b) ? 700 : 1300); }
      e.give.forEach((i) => own(i, e.b)); e.take.forEach((i) => own(i, e.a)); swapping(e); const ca = view.cards[e.a].splice(0, e.gc), cb = view.cards[e.b].splice(0, e.tc); view.cards[e.a].push(...cb); view.cards[e.b].push(...ca);
      if (e.pay) await (e.pay > 0 ? pay(e.a, e.b, e.pay) : pay(e.b, e.a, -e.pay)); if (e.fa) await pay(e.a, R.BANK, e.fa); if (e.fb) await pay(e.b, R.BANK, e.fb); await pause(500);
    },
    async nodeal(e) {
      say(line(e), e.b); Cozy.sound('no'); if (!local(e.a) || m.kind(e.b) !== 'computer' || !m.state.offer) return pause(local(e.a) ? 1200 : 450);
      const o = m.state.offer, w = o.counter ? {} : AI.wish(m.state, o.a, o.b, o, m.setup.level), S = (i) => SPACES[i].name, says = w.want != null ? `Put ${S(w.want)} on the table and we can talk.` : w.tired ? 'Let\'s talk about it another day.' : w.more === 1 ? 'A little more, and I might say yes.' : w.more ? 'That is far too little for me.' : w.set != null ? `And hand you the whole ${SETS[SPACES[w.set].group]} set? No.` : o.counter ? 'Then we leave it as it is.' : 'I\'d rather keep what I have.';
      put(el('div', { class: 'speech' }, token(m.players[e.b].color), el('p', {}, el('b', {}, nameOf(e.b)), `“${says}”`)), true); await pause(1500 + says.length * 28);
    },
    async broke(e) {
      say(line(e), e.p); Fx.tune('broke'); if (!watching) Fx.shout(stage, 'Bankrupt', 'bad', 2400); if (e.to >= 0 && e.n) await pay(e.p, e.to, e.n);
      for (const i of R.owned(view, e.p)) { cells[i].node.classList.add('dark'); Cozy.sound('tick'); await pause(90); } // the lights go out, house by house
      await animate(pawns[e.p], [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(30%) rotate(70deg)' }], 700); view.out[e.p] = 1; view.cash[e.p] = 0; pawns[e.p].hidden = true;
      R.owned(view, e.p).forEach((i) => { if (view.lvl[i] > 0 || e.to < 0) view.lvl[i] = 0; own(i, e.to); cells[i].node.classList.remove('dark'); }); barred(); showCash(e.p, false); paintPlayer(e.p); await pause(1300);
    },
    async event(e) { view.event = e.id; Cozy.sound('turn'); if (!e.id) { say(line(e)); return pause(600); } const v = R.EVENTS[e.id]; say(v.name); put(el('div', { class: 'note town-event', html: Art.icon({ festival: 24, storm: 20, market: 19 }[e.id]) }, el('span', { class: 'kind' }, 'In town this round'), el('b', {}, v.name), el('p', {}, v.text))); await pause(2600); },
    async set(e) { say(line(e), e.p); Fx.tune('set', local(e.p) ? 1 : 0.6); Fx.shout(stage, `${SETS[e.group][0].toUpperCase()}${SETS[e.group].slice(1)}${/s$/.test(SETS[e.group]) ? '' : ' set'} complete!`, 'big', 1900); GROUPS[e.group].forEach((i, k) => setTimeout(() => Fx.burst(Fx.area(cells[i].node), { n: 9, colors: [getComputedStyle(cells[i].node).getPropertyValue('--g').trim() || '#f4b53f', '#fff1d6', '#f4b53f'], reach: 70, up: 24 }), k * 160)); GROUPS[e.group].forEach((i) => { const c = cells[i].node.classList; c.remove('shine'); void cells[i].node.offsetWidth; c.add('shine'); setTimeout(() => c.remove('shine'), 1900); }); await pause(900); },
  };
  const own = (i, p) => { const was = view.own[i]; view.own[i] = Math.max(-1, p); paint(i); if (was >= 0) paintPlayer(was); if (p >= 0) paintPlayer(p); animate(cells[i].node.querySelector('.plate'), [{ transform: 'scale(1)' }, { transform: 'scale(1.5)' }, { transform: 'scale(1)' }], 380); };

  /* ---------- deciding ---------- */
  /** What the waiting move brings, in one line. */
  const preview = (s) => {
    const p = s.seat, { to, jail, pay: gate, owner, rent } = R.ahead(s), sp = SPACES[to], you = m.kind(p) === 'human';
    if (s.pairs === 3) return 'A third pair in a row! Straight to the Lock-up'; if (jail) return `${sp.name} Straight to the Lock-up`;
    const what = sp.type === 'gate' ? `collect ${gate}` : sp.type === 'tax' ? `pay ${sp.amount}` : sp.type === 'lockup' ? 'just visiting' : sp.type === 'green' ? (s.pot ? `collect ${n0(s.pot)}` : 'a free rest') : !sp.group ? 'draw a card'
      : owner === R.BANK ? `for sale, ${R.price(s, to)}` : owner === p ? (you ? 'your own' : 'their own') : s.lvl[to] < 0 ? 'mortgaged, no rent' : !rent ? 'no rent in the storm' : null;
    return `${what ? `${sp.name}: ${what}` : `${sp.name}. Rent to ${nameOf(owner)}: ${n0(rent)}`}${gate && to ? `. Past the Gate, +${gate}` : ''}`;
  };
  const spinNow = () => ({ type: 'spin', v: [Cozy.pick(wheels.values), Cozy.pick(wheels.values)] });
  const decide = (s, p, signal) => new Promise((resolve) => {
    const clear = () => { refresh = () => {}; hands = null; if (stage.firstChild === spinner && s.phase !== 'move' && !signal.aborted) wheels.cancel(); setAim(null); choices(); noTools(); signal.removeEventListener('abort', clear); };
    const done = (a) => { if (signal.aborted) return; clear(); resolve(a); }, open = (make) => async (x) => { const a = await make(x); if (a) done(a); };
    signal.addEventListener('abort', clear); if (signal.aborted) return;
    const debt = s.debts[0], at = s.at[p], who = nameOf(p), need = debt ? debt.n : s.phase === 'buy' && !s.auction ? R.price(s, at) : s.auction ? R.minBid(s) : 0, tip = (id, ...more) => Guide.tips[id](s, p, ...more), born = performance.now();
    const manage = open(() => Desk.manage(s, p, m, { need: need > s.cash[p] ? need : 0, signal })), trade = open((draft) => Desk.trade(s, p, m, { signal, draft: Array.isArray(draft?.take) ? draft : undefined }));
    const free = !s.auction && (debt || s.phase === 'spin' || s.phase === 'act'), mine = R.owned(s, p).length && (s.phase !== 'move' || debt || s.auction), b = free && !debt && Guide.nextBuild(s, p);
    tools.manage.disabled = !mine; tools.manage.onclick = manage; tools.manage.classList.toggle('hot', !!b); tools.trade.disabled = !free; tools.trade.onclick = () => trade();
    hands = { p, trade: free ? trade : null, manage: mine ? manage : null };
    const spin = () => done(spinNow()), spinButton = (sub) => ({ label: 'Spin', icon: 'spin', primary: true, sub, run: spin });
    const offer = () => {
      if (debt) {
        const can = s.cash[p] + R.raisable(s, p) >= debt.n; say(`${who}, you owe ${debt.to >= 0 ? nameOf(debt.to) : 'the bank'} ${n0(debt.n)} and have ${n0(s.cash[p])}`, p);
        const giveUp = async () => { if (await Cozy.dialog({ title: 'Go bankrupt?', body: el('p', {}, `Everything you own goes to ${debt.to >= 0 ? nameOf(debt.to) : 'the bank'}, and you are out of the game.`), signal, actions: [{ label: 'Not yet', value: false }, { label: 'Yes, I am out', value: true, primary: true }] })) done({ type: 'quit' }); };
        return choices(can ? [{ label: 'Raise money', icon: 'coin', primary: true, sub: tip('raise'), run: manage }] : [{ label: 'Give up', sub: tip('quit', m), run: giveUp }, { label: 'Trade', icon: 'swap', primary: true, sub: tip('sellout'), run: () => trade() }], { topic: 'debt', tip: can ? '' : 'Selling everything is not enough this time.' });
      }
      if (s.auction) {
        const low = R.minBid(s), bids = [low, low + 40, low + 90].filter((n) => n <= s.cash[p]); say(`${who}, ${s.auction.n ? `${nameOf(s.auction.by)} bids ${n0(s.auction.n)}. Bid more?` : 'will you start the bidding?'} You have ${n0(s.cash[p])}`, p);
        return choices([{ label: 'Pass', run: () => done({ type: 'pass' }) }, ...(bids.length ? bids.map((n, i) => ({ label: `Bid ${n0(n)}`, primary: i === 0, run: () => done({ type: 'bid', n }) })) : [{ label: 'Raise money', primary: true, sub: tip('short', low), run: manage }])], { topic: 'auction', tip: tip('auction') });
      }
      if (s.phase === 'buy') {
        const cost = R.price(s, at), short = cost - s.cash[p]; say(short > 0 ? `${who}, you need ${n0(short)} more for ${SPACES[at].name}` : `${who}, buy ${SPACES[at].name} for ${n0(cost)}? You have ${n0(s.cash[p])}`, p);
        return choices([{ label: s.rules.auction ? 'Auction' : 'Leave it', icon: s.rules.auction ? 'gavel' : null, sub: tip('skip'), run: () => done({ type: 'skip' }) }, short > 0 ? { label: 'Raise money', icon: 'coin', primary: true, sub: tip('short', cost), run: manage } : { label: `Buy for ${n0(cost)}`, icon: 'coin', primary: true, sub: tip('buy'), run: () => done({ type: 'buy' }) }], { topic: 'buy' });
      }
      if (s.phase === 'act') { say(b ? `${who}, you can build! Or end your turn` : `${who}, trade, build, or end your turn`, p); const next = R.living(s).find((i) => i > p) ?? R.living(s)[0]; return choices([{ label: 'End turn', icon: 'end', primary: true, sub: `${nameOf(next)} is next`, run: () => done({ type: 'end' }) }], { topic: b ? 'build' : 'act', tip: tip('act', m) }); }
      if (s.phase === 'move') {
        const a = R.ahead(s), run = () => { if (performance.now() - born > 420) { Cozy.sound('tap'); done({ type: 'move' }); } };
        setAim({ p, to: a.to, steps: s.steps, jump: s.pairs === 3, run }); say(preview(s), p);
        return choices([{ label: a.jail ? 'Go to the Lock-up' : 'Move', icon: a.jail ? 'lock' : 'move', primary: true, sub: a.jail ? 'No 200 on the way' : `${s.steps} spaces to ${SPACES[a.to].name}`, run }], { topic: s.pairs === 3 ? 'spin' : 'move', guard: 420 });
      }
      if (s.phase === 'meter') { say(`${who}, spin for the rent`, p); choices([spinButton(tip('meter'))], { topic: 'meter' }); }
      else if (s.lock[p]) {
        say(`${who}, you are in the Lock-up, ${s.lock[p] === 3 ? 'last try' : `${4 - s.lock[p]} tries left`}`, p);
        choices([s.cards[p].length ? { label: 'Use card', icon: 'key', sub: tip('lockCard'), run: () => done({ type: 'free', by: 'card' }) } : null, { label: `Pay ${R.FINE}`, icon: 'coin', disabled: s.cash[p] < R.FINE, sub: tip('lockPay'), run: () => done({ type: 'free', by: 'pay' }) }, spinButton(tip('lockSpin'))].filter(Boolean), { topic: 'lock', tip: s.cards[p].length ? '' : tip('lock') });
      } else { say(s.pairs ? `A pair! ${who}, spin again` : `${who}, spin the wheels`, p); choices([spinButton(tip('pairs'))], { topic: 'spin', tip: b ? tip('act', m) : '' }); }
      wheels.press(signal).then(spin);
    };
    if (s.phase === 'move' && !debt && !s.auction && (Guide.auto() || m.online)) setTimeout(() => { if (m.online || Guide.auto()) done({ type: 'move' }); }, Guide.auto() ? Cozy.ms(800) : 20000); // online, nobody should wait for a forgotten button
    if (s.phase === 'spin' && !s.spin && !s.asked && !debt && !s.auction && greeted !== m.done) { greeted = m.done; Cozy.sound('turn'); if (m.players.length > 1 && m.done > 1) Fx.shout(stage, m.locals().length > 1 ? `${who}'s turn` : 'Your turn!', '', 1300); }
    refresh = offer; offer();
  });

  /* ---------- the game ---------- */
  if (!Cozy.store.get('cobblestone:setup')) Cozy.store.set('cobblestone:setup', { count: 4 }); // four is the nicest first game
  const onOff = [{ value: false, label: 'Off' }, { value: true, label: 'On' }];
  const match = Cozy.match({
    id: 'cobblestone', title: 'Cobblestone', rules: R,
    howTo: `<p>Buy streets, build on them, and collect rent. The last player with money wins.</p>
      <h3>Your turn</h3><p>Spin both wheels, see where you will land, and press <b>Move</b>. A pair gives you another turn, but a third pair in a row sends you to the Lock-up. Passing the Town Gate pays 200.</p>
      <h3>Property</h3><p>Land on a free property and you may buy it. If you don't, it is auctioned, and you may bid too. Whoever lands on somebody's property pays rent, all by itself.</p>
      <h3>Building</h3><p>Own every street of a color and the rent doubles. Then you can build houses, evenly, and after four a hotel. Rent takes off at the third house. Tap <b>Manage</b>.</p>
      <h3>Trading</h3><p>Nobody finishes a set alone. On your turn, tap <b>Trade</b> and swap property and money with anyone.</p>
      <h3>Short of money</h3><p>Sell buildings for half, or mortgage property: you get half its price, but no rent until you pay that back plus 10 percent. If you still can't pay, you are out.</p>
      <h3>The Lock-up</h3><p>Pay 50, use a release card, or spin a pair. After three tries you pay and leave. You still collect rent inside.</p>
      <h3>Good to know</h3><p>Tap any space, player or card to see the details. Tap the board to hurry an animation along. The small <b>?</b> next to a choice opens its full rule. In Settings you can let your pawn move by itself and turn the explanations off.</p>`,
    setup: {
      counts: [2, 3, 4, 5, 6], seats: { 2: ['red', 'blue'], 3: ['red', 'yellow', 'blue'], 4: ['red', 'yellow', 'green', 'blue'], 5: ['red', 'yellow', 'green', 'blue', 'purple'], 6: ['red', 'yellow', 'green', 'blue', 'purple', 'charcoal'] },
      options: [
        { id: 'length', label: 'Length', value: 'classic', choices: [{ value: 'classic', label: 'Classic' }, { value: 'evening', label: 'Evening, 30 rounds' }, { value: 'quick', label: 'Quick, 15 rounds' }] },
        { id: 'auction', label: 'Auctions', value: true, choices: onOff }, { id: 'green', label: 'Fines go to the Village Green', value: false, choices: onOff }, { id: 'gate', label: 'Double pay on the Gate', value: false, choices: onOff }, { id: 'events', label: 'Town events', value: false, choices: onOff },
      ],
    },
    get pace() { const s = m?.state; return watching || !s ? 20 : s.auction ? 90 : s.offer ? 350 : s.phase === 'act' ? 30 : s.phase === 'move' ? 480 : 150; },
    begin(match_) {
      m = match_; greeted = -1; watching = enough = false; Fx.calm(false); hurry = false; view = structuredClone(m.state); pawns.forEach((n) => n.remove()); wheels.cancel(); choices(); noTools(); stage.replaceChildren();
      setAim(null); pawns = m.players.map((p) => { const n = el('div', { class: 'pawn', html: Art.pawn(p.color), onclick: () => aim?.run?.() }); ring.append(n); return n; });
      rows = m.players.map((p) => {
        const cash = el('span', { class: 'money' }, money(0)), tag = el('span', { class: 'tag' }), pips = {}; for (const g in GROUPS) pips[g] = el('i', { style: `--g:var(--g-${g});--n:${GROUPS[g].length}` }, GROUPS[g].map(() => el('b')));
        const button = el('button', { type: 'button', onclick: () => Desk.person(m.state, p.id, m, () => hands), onpointerenter: (e) => { if (e.pointerType === 'mouse') spotlight(p.id); }, onpointerleave: () => spotlight(-1) }, token(p.color), el('span', { class: 'name' }, p.name, tag), cash, el('span', { class: 'pips' }, Object.values(pips))); return { li: el('li', {}, button), button, cash, tag, pips };
      });
      $('players').replaceChildren(el('ul', { class: 'town-players', 'data-n': m.players.length }, rows.map((r) => r.li)));
    },
    draw(s) {
      view = structuredClone(s); SPACES.forEach((_, i) => paint(i)); const p = R.turn(s);
      m.players.forEach((_, i) => { pawns[i].hidden = !!s.out[i]; if (!s.out[i]) place(i); pawns[i].classList.toggle('now', i === s.seat && p != null); showCash(i); paintPlayer(i); rows[i].li.classList.toggle('active', i === p); });
      here(s.at[s.seat]); barred(); $('town').dataset.time = p == null ? 'night' : TIMES[(s.round - 1) % 4]; setStage(s);
      $('news').replaceChildren(...recent(7)); if (!$('news').children.length) $('news').append(el('li', {}, s.rules.limit ? `${s.rules.limit} rounds. The richest player wins.` : 'A new game. Last one standing wins.')); if (s.rules.limit && p != null) document.querySelector('.topbar h1').textContent = `Round ${s.round} of ${s.rules.limit}`; else document.querySelector('.topbar h1').textContent = 'Cobblestone';
    },
    async show(action, before, after) {
      hurry = false; setAim(null); if (!watching) choices(); noTools(); const p = R.turn(before), fast = (brisk = m.kind(p) === 'computer');
      if (action.type === 'spin' && !watching) {
        put(spinner); say(before.phase === 'meter' ? `${nameOf(p)} spins for the rent` : `${nameOf(p)} spins`, p);
        await spinTo(action.v, fast); const [a, b] = action.v; showTotal(action.v); if (before.phase !== 'meter') Fx.react(spinner, a + b, a !== b || before.lock[p] ? 0 : before.pairs + 1, local(p)); say(before.phase === 'meter' ? `${a} and ${b}: 10 times ${a + b} is ${10 * (a + b)}` : `${nameOf(p)} spins ${a} and ${b}${a === b ? ', a pair!' : ''}`, p); hurry = false;
      }
      if (action.type === 'bid' || action.type === 'pass') { const s = structuredClone(before); if (action.type === 'bid') { s.auction.n = action.n; s.auction.by = p; } else s.auction.in = s.auction.in.filter((x) => x !== p); put(auctionCard(s)); }
      for (const e of after.news) await PLAY[e.t](e, fast);
    },
    async ask(s, p, { signal }) { if (s.offer) { say(`${nameOf(p)}, answer the offer`, p); return (await Desk.answer(s, p, m, signal)) || new Promise(() => {}); } return decide(s, p, signal); },
    async think(s, p, { signal }) {
      if (!watching && R.living(s).every((i) => s.bot[i]) && !s.bot.every(Boolean)) {
        const end = await Cozy.dialog({ title: 'Only computers are left', body: '<p>Shall we see who wins now, or watch the rest at high speed?</p>', closable: false, signal, actions: [{ label: 'Keep watching', value: false }, { label: 'See who wins', value: true, primary: true }] });
        if (signal.aborted) return new Promise(() => {}); if (end) return { type: 'finish' }; watching = true; Fx.calm(true); choices([{ label: 'See who wins', run: () => { enough = true; choices(); } }]);
      }
      if (enough) return { type: 'finish' };
      const a = AI.think(s, p, m.setup.level, () => Cozy.randomInt(2 ** 30) / 2 ** 30); return a.type === 'spin' ? spinNow() : a;
    },
    wait(s, p) { const online = m.kind(p) === 'online'; if (s.phase === 'move' && !s.debts.length && !s.auction && !watching) { const a = R.ahead(s); setAim({ p, to: a.to, steps: s.steps, jump: s.pairs === 3 }); say(`${nameOf(p)}${a.jail ? '. ' : ' goes to '}${preview(s)}`, p); } else if (online) say(`Waiting for ${nameOf(p)}`, p); else if (s.offer) say(`${nameOf(p)} looks at the offer`, p); else if (!s.auction && s.phase === 'spin' && !s.spin) say(`${nameOf(p)}'s turn`, p); },
    result(s) {
      const names = list(s.win.map(nameOf)), alone = s.win.length === 1, order = m.players.map((p) => p.id).sort((a, b) => R.worth(s, b) - R.worth(s, a) || s.out[a] - s.out[b]), rent = {};
      m.states.forEach((x) => x.news.forEach((e) => { if (e.t === 'pay' && e.why === 'rent') rent[e.at] = (rent[e.at] || 0) + e.n; })); const best = Object.entries(rent).sort((a, b) => b[1] - a[1])[0];
      choices(); say(`${names} ${alone ? 'wins' : 'win'}!`, alone ? s.win[0] : null); put(el('div', { class: 'deed' }, el('div', { class: 'main' }, el('div', { class: 'big' }, `${names} ${alone ? 'owns' : 'own'} the town`), el('p', { class: 'small' }, `After ${s.round} rounds`))));
      const body = el('div', {}, el('table', { class: 'ranks' }, order.map((p) => el('tr', {}, el('td', {}, token(m.players[p].color), nameOf(p)), el('td', {}, s.out[p] ? 'Bankrupt' : n0(R.worth(s, p)))))), el('p', {}, `${s.round} rounds.${best ? ` The busiest place in town was ${SPACES[best[0]].name}, which earned ${n0(best[1])} in rent.` : ''}`));
      return { title: `${names} ${alone ? 'wins' : 'win'}!`, body, hex: s.win.map((p) => Cozy.COLORS[m.players[p].color].hex), cheer: s.win.some((p) => m.kind(p) !== 'computer') };
    },
  });
  match.boot();
  // two switches of this game, added to the shared Settings dialog
  document.querySelector('.topbar [aria-label="Settings"]').addEventListener('click', () => {
    const box = document.querySelector('dialog[open] .field')?.parentNode; if (!box) return;
    const add = (label, id, on, hint) => box.append(el('fieldset', { class: 'field' }, el('legend', {}, label), Cozy.seg([{ value: true, label: 'On' }, { value: false, label: 'Off' }], Cozy.store.get(id, on), (v) => { Cozy.store.set(id, v); refresh(); }, label), el('p', { class: 'hint' }, hint)));
    add('Move by itself', 'cobblestone:auto', false, 'After a spin, your pawn walks without waiting for the Move button.');
    add('Explain my choices', 'cobblestone:explain', true, 'Says in one line what each button does.');
  });
  window.match = match; // for tests
})();
