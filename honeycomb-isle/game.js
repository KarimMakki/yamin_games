/* Honeycomb Isle: the screen and the decisions. Rules: rules.js. Artwork: art.js. Movement and sound: stage.js. Words: talk.js. */
(() => {
  'use strict';
  const R = IsleRules, A = IsleArt, G = IsleStage, W = IsleTalk, { map, sum, one, NONE, COST, RES } = R, { hexes: H, verts: V, edges: E } = map, S = G.S;
  const { rest, anim, tween, fly, burst, sound, pluck, onScreen, middle, tray } = G, { mini, bundle, words, list, esc, plural, name, isYou, who, whom, verb, LABEL, A_ } = W;
  const $ = (id) => document.getElementById(id), el = Cozy.el, NS = 'http://www.w3.org/2000/svg';
  const g = (attrs, html = '') => { const n = document.createElementNS(NS, 'g'); for (const k in attrs) n.setAttribute(k, attrs[k]); n.innerHTML = html; return n; };
  const wheels = new Cozy.WheelSet({ count: 2 }), panelEl = $('panel');
  let match, T = null, rows = [], towns = [], roads = [], tokens = [], boats = [], spots = null, lastPointer = 'mouse', keyboard = false, showing = false, spinning = false;
  const hexOf = (seat) => Cozy.COLORS[match.players[seat].color].hex, quick = () => Cozy.settings.speed === 'quick', spun = (s) => s.spun[0] + s.spun[1];

  /* ---------- two switches of this game's own, shown inside the shared settings popup ---------- */
  const prefs = Object.assign({ explain: true, auto: false }, Cozy.store.get('honeycomb-isle:prefs', {}));
  const setPref = (k, v) => { prefs[k] = v; Cozy.store.set('honeycomb-isle:prefs', prefs); document.body.classList.toggle('plain', !prefs.explain); };
  setPref('explain', prefs.explain);
  const addSettings = () => {
    const box = [...document.querySelectorAll('dialog[open] .sheet-in > div')].at(-2) || document.querySelector('dialog[open] .sheet-in > div'), yesNo = [{ value: true, label: 'On' }, { value: false, label: 'Off' }]; if (!box) return;
    for (const [k, label] of [['auto', 'Collect by itself'], ['explain', 'Explain every choice']]) box.append(el('fieldset', { class: 'field' }, el('legend', {}, label), Cozy.seg(yesNo, prefs[k], (v) => setPref(k, v), label)));
  };

  /* ---------- the message, its explanation and whose turn it is ---------- */
  const say = (html, secret = false) => { const n = $('status'), next = `<span>${html}</span>`; if (n.innerHTML !== next) n.innerHTML = next; if (secret) n.dataset.secret = String(match.viewer); else delete n.dataset.secret; };
  let topic = 'spin';
  /** The line below the message: what a choice does. `about` is the rule its "?" opens. */
  const explain = (html, about) => { if (about) topic = about; $('explain').hidden = !html || !prefs.explain; $('why').innerHTML = html || ''; };
  const openRule = (k) => { const [title, body] = W.RULE[k]; Cozy.dialog({ title, body: body(), actions: [{ label: 'Got it', value: null, primary: true }] }); };
  $('ask').addEventListener('click', () => { Cozy.sound('tap'); openRule(topic); });
  const crumbs = (state) => {
    const seat = R.turn(state), box = $('steps'); box.hidden = seat == null; if (seat == null) return;
    const mine = match.kind(state.seat) === 'human' && state.turn; let at = state.phase === 'spin' ? 0 : state.phase === 'main' || state.phase === 'choose' || state.phase === 'answer' ? 2 : 1, seven = state.phase !== 'fox' && state.spun && spun(state) === 7 && at === 1, steps = ['Spin', seven ? 'The Fox' : 'Collect', 'Build'];
    if (state.phase === 'fox') { at = state.back === 'spin' ? 0 : spun(state) === 7 && !state.played ? 1 : 2; steps[at] = 'The Fox'; } if (state.phase === 'free') at = state.back === 'spin' ? 0 : 2;
    const key = [state.seat, mine, at, steps].join(); if (box.dataset.key === key) return; box.dataset.key = key;
    box.replaceChildren(Cozy.token(match.players[state.seat].color), el('b', {}, !state.turn ? 'Settling in' : isYou(state.seat) ? 'Your turn' : `${name(state.seat)}'s turn`), ...(mine ? steps.map((t, i) => el('span', { class: i === at ? 'now' : i < at ? 'past' : '' }, t)) : []));
  };

  /* ---------- where cards come from and go to ---------- */
  let handCards = [], shown = [];
  const vSpot = (v) => onScreen(V[v].x * S, V[v].y * S), eSpot = (e) => onScreen(E[e].x * S, E[e].y * S), hexSpot = (h) => onScreen(H[h].x * S, H[h].y * S - 20);
  const seatSpot = (seat, r) => (seat === match.viewer && r != null && handCards[r]?.isConnected ? middle(handCards[r]) : middle(rows[seat].cards));
  const bump = (n) => { if (!n) return; n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); };
  /** Counts along while cards are in the air; draw() puts the exact numbers back. */
  const count = (seat, r, d) => {
    const s = shown[seat]; if (!s) return; s.n += d; rows[seat].cards.lastChild.textContent = s.n; bump(rows[seat].cards);
    if (seat === match.viewer && r != null && handCards[r]) { s.res[r] += d; handCards[r].querySelector('b').textContent = s.res[r]; handCards[r].classList.toggle('zero', !s.res[r]); if (d > 0) bump(handCards[r]); }
  };
  /** Moves cards one by one between seats, the bank ('bank') or points on the screen. */
  const carry = (cards, a, b, { hidden = false, gap = 85, time = 620, music = true, path, onland } = {}) => {
    const all = R.listOf(cards), step = Math.min(gap, 900 / Math.max(1, all.length)), at = (x, r) => (x === 'bank' ? G.bankSpot() : Array.isArray(x) ? x : seatSpot(x, r));
    return Promise.all(all.map((r, i) => { if (typeof a === 'number') count(a, r, -1); return fly({ from: at(a, r), to: at(b, r), res: hidden ? null : r, delay: i * step, time, path, land: () => { if (typeof b === 'number') { count(b, r, 1); if (music && !G.hurried) pluck(i + 2); } onland?.(); } }); }));
  };

  /* ---------- the island ---------- */
  const place = (x, y) => `translate(${(x * S).toFixed(1)} ${(y * S).toFixed(1)})`;
  let stops = [];
  const paint = (state) => {
    const isle = A.island(state); $('land').innerHTML = isle.land; G.animals(isle.alive);
    $('boats').replaceChildren(...isle.boats.map((b, i) => { const n = G.pictureAt(b.x, b.y, [-51, -51, 102, 102], b.body, 'boat', `--i:${i}`); return n; })); boats = [...$('boats').children];
    const light = G.pictureAt(-438, 386, [-66, -95, 132, 132], A.lighthouse, 'beacon'), stall = G.pictureAt(G.BANK[0], G.BANK[1], [-66, -74, 132, 104], A.stall, 'stall'); light.setAttribute('aria-hidden', 'true'); $('boats').append(light, stall);
    tokens = state.hexes.map((h, i) => g({ class: 'tok', transform: place(H[i].x, H[i].y), style: `--i:${i}` }, `<path class="glow" d="${A.cell(91)}"/><path class="halo" d="${A.cell(94)}"/>${h.n ? `<g transform="translate(0 28)"><g class="in">${A.cellToken(h.n)}</g></g>` : ''}<path class="feel" d="${A.cell(92)}"/>`));
    $('tokens').replaceChildren(...tokens); unmark(); for (const id of ['towns', 'roads', 'spots', 'smoke', 'ready']) $(id).replaceChildren(); towns = V.map(() => null); roads = E.map(() => null); readyKey = '';
    $('fox').innerHTML = A.fox;
    // one stop for the Tab key, arrow keys from there
    stops = [...tokens.map((n, i) => ({ n, x: H[i].x * S, y: H[i].y * S, open: () => inspect('hex', i), label: () => W.about.hex(match.state, i).title })), ...isle.boats.map((b, i) => ({ n: boats[i], x: b.x, y: b.y, open: () => inspect('harbor', i), label: () => W.about.harbor(match.state, i).title })), { n: stall, x: G.BANK[0], y: G.BANK[1], open: () => inspect('bank'), label: () => 'The market' }];
    stops.forEach((s, i) => { s.n.setAttribute('role', 'button'); s.n.setAttribute('tabindex', i ? -1 : 0); s.n.setAttribute('aria-label', `${s.label()}. More about it`);
      s.n.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) s.open(); return; }
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault();
        const next = stops.filter((o) => o !== s).map((o) => { const x = o.x - s.x, y = o.y - s.y, along = x * d[0] + y * d[1], off = Math.abs(x * d[1]) + Math.abs(y * d[0]); return { o, along, w: along + 1.8 * off }; }).filter((o) => o.along > 40).sort((a, b) => a.w - b.w)[0]?.o; if (!next) return;
        s.n.setAttribute('tabindex', -1); next.n.setAttribute('tabindex', 0); next.n.focus();
      }); });
  };
  const putTown = (v, t, cls = '') => {
    const key = t ? t.p + (t.city ? 'c' : 's') : ''; if ((towns[v]?.key || '') === key) return; towns[v]?.n.remove(); towns[v] = null; if (!t) return;
    const color = match.players[t.p].color, n = g({ class: 'piece', transform: place(V[v].x, V[v].y), 'data-p': t.p }, `<g class="in ${cls}">${t.city ? A.city(color) : A.house(color)}</g>`); towns[v] = { key, n };
    const next = towns.slice(v + 1).find(Boolean); next ? next.n.before(n) : $('towns').append(n); // southern houses stand in front
  };
  const putRoad = (e, p) => { if (p < 0 ? !roads[e] : roads[e]?.p === p) return; roads[e]?.n.remove(); roads[e] = null; if (p < 0) return; const n = g({ class: 'piece', transform: place(E[e].x, E[e].y), 'data-p': p }, `<g class="in">${A.road(match.players[p].color, e)}</g>`); roads[e] = { p, n }; $('roads').append(n); };
  const FOX = [-32, -72, 78, 84], denAt = (h) => [H[h].x * S - 46, H[h].y * S + 46];
  const putFox = (h) => { const [x, y] = denAt(h), n = $('fox'); n.setAttribute('viewBox', FOX.join(' ')); n.style.cssText = `${G.pct(x + FOX[0], y + FOX[1])};width:${(FOX[2] / G.VB[2]) * 100}%`; };
  const ripple = (x, y, r = 46) => { if (G.still()) return; const n = g({ transform: place(x, y) }, `<circle class="ripple" r="${r}"/>`); $('tokens').after(n); setTimeout(() => n.remove(), 1000); };
  const crop = (h) => { const c = $('land').querySelectorAll('.crop')[h], own = [...$('fauna').querySelectorAll(`[data-hex="${h}"]`)]; [c, ...own].forEach((n) => { n?.classList.remove('jump'); n?.getBoundingClientRect(); n?.classList.add('jump'); }); setTimeout(() => [c, ...own].forEach((n) => n?.classList.remove('jump')), 700); };
  const nudge = (n) => { if (!n || G.still()) return; n.classList.remove('nudge'); n.getBoundingClientRect(); n.classList.add('nudge'); setTimeout(() => n.classList.remove('nudge'), 500); };

  /* ---------- a harvest waiting to be collected ---------- */
  let readyKey = '', ready = [];
  /** Lights the paying hexagons and lays their cards beside the homes that earn them. */
  const layOut = (state, value) => {
    const key = `${state.turn}:${value}`; if (readyKey === key) return; clearReady(); readyKey = key; if (value === 7) return;
    const { from } = R.harvestOf(state, value); if (!from.length) return;
    state.hexes.forEach((h, i) => { if (h.n === value && i !== state.fox) tokens[i].classList.add('paying'); });
    ready = from.map((f, i) => { const v = V[f.v], h = H[f.hex], dx = h.x - v.x, low = v.y > h.y, x = low ? v.x * S + (Math.abs(dx) < 0.1 ? 44 : Math.sign(dx) * 18) : (v.x + dx * 0.36) * S, y = low ? v.y * S - 44 : (v.y + (h.y - v.y) * 0.36) * S - 12, /* never on the number */ n = G.chip(f.res, 'gift'); n.style.cssText += `;${G.pct(x, y)};--i:${i}`; if (f.n > 1) n.append(el('b', {}, `×${f.n}`)); $('ready').append(n); return { ...f, el: n }; });
    R.harvestOf(state, value).gain.forEach((c, seat) => { if (sum(c)) bubble(seat, `+ ${bundle(c)}`, 'gain'); });
  };
  const clearReady = () => { readyKey = ''; ready = []; $('ready').replaceChildren(); tokens.forEach((t) => t.classList.remove('paying')); clearBubbles('gain'); };
  const flyHome = async (brisk = false) => {
    const all = ready.slice().sort((a, b) => (a.seat === match.viewer) - (b.seat === match.viewer) || a.seat - b.seat), total = sum(all.map((f) => f.n)), gap = Math.min(brisk ? 90 : 140, (brisk ? 900 : 1300) / Math.max(1, total)), flights = []; let k = 0; // your own come last, on the high notes
    new Set(all.map((f) => f.hex)).forEach((h) => { crop(h); burst(hexSpot(h), { n: 6 }); });
    for (const f of all) { const from = middle(f.el); f.el.remove(); for (let n = 0; n < f.n; n++) { const i = k++; flights.push(fly({ from: [from[0] + n * 14, from[1]], to: seatSpot(f.seat, f.res), res: f.res, delay: i * gap, time: brisk ? 660 : 820, land: () => { count(f.seat, f.res, 1); if (!G.hurried) pluck(i); } })); } }
    await Promise.all(flights); clearReady(); if (!G.hurried && total > 1) burst(middle(match.viewer != null ? $('hand') : $('players')), { n: 8, far: 70, time: 600 }); await rest(180);
  };

  /* ---------- players and hand ---------- */
  const fact = (icon, label, look) => { const n = el(look ? 'button' : 'span', { title: label, ...(look ? { type: 'button', 'aria-label': label, onclick: (e) => { e.stopPropagation(); look(); } } : {}), html: `${A.ui[icon]}<span></span>` }); return n; };
  const buildRows = () => {
    rows = match.players.map((p, i) => {
      const cards = fact('hand', 'Cards in hand'), grow = fact('grow', 'Growth cards'), rangers = fact('ranger', 'Most Rangers', () => inspect('guard')), path = fact('path', 'Longest road', () => inspect('longest')), score = el('span', { class: 'score' });
      const face = el('button', { type: 'button', class: 'whois', onclick: () => inspect('player', i) }, Cozy.token(p.color), el('span', { class: 'name' }, p.name)), li = el('li', {}, face, el('div', { class: 'facts' }, cards, grow, rangers, path), score);
      li.addEventListener('click', (e) => { if (!e.target.closest('button')) inspect('player', i); }); li.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') tray.dataset.look = i; }); li.addEventListener('pointerleave', () => { delete tray.dataset.look; }); return { li, face, cards, grow, rangers, path, score };
    });
    $('players').dataset.n = rows.length; $('players').replaceChildren(...rows.map((r) => r.li)); $('players').setAttribute('aria-label', 'Players');
  };
  const drawRows = (state) => {
    const over = state.phase === 'over', active = over ? state.winner : R.turn(state);
    rows.forEach((r, i) => {
      const p = state.players[i], n = sum(p.res), secret = match.viewer === i || over ? R.total(state, i) - R.points(state, i) : 0, pts = R.points(state, i);
      r.cards.lastChild.textContent = n; r.cards.classList.toggle('many', n > 7); r.grow.lastChild.textContent = p.cards.length; r.rangers.lastChild.textContent = p.rangers; r.path.lastChild.textContent = p.length; r.rangers.classList.toggle('best', state.guard === i); r.path.classList.toggle('best', state.longest === i);
      const old = r.score.dataset.n; r.score.innerHTML = `${pts + secret}<small>/${state.target}</small>`; r.score.dataset.n = pts + secret; if (old != null && +old < pts + secret) bump(r.score); r.li.style.setProperty('--part', Math.min(1, (pts + secret) / state.target)); r.li.style.setProperty('--me', hexOf(i));
      r.li.classList.toggle('active', i === active); i === active ? r.li.setAttribute('aria-current', 'true') : r.li.removeAttribute('aria-current');
      r.face.setAttribute('aria-label', `${name(i)}: ${pts + secret} points${secret ? `, ${secret} of them secret` : ''}, ${plural(n, 'card')}, ${plural(p.cards.length, 'growth card')}, ${plural(p.rangers, 'Ranger')} played${state.guard === i ? ', most Rangers' : ''}, longest road ${p.length}${state.longest === i ? ', the longest of all' : ''}`);
      r.li.title = secret ? `${pts} points everyone sees, and ${secret} secret` : '';
    });
    shown = state.players.map((p) => ({ n: sum(p.res), res: p.res.slice() }));
  };
  const drawHand = (state) => {
    const box = $('hand'), seat = match.viewer;
    if (seat == null) { if (!box.classList.contains('closed')) { box.className = 'hand closed'; box.replaceChildren(state.phase === 'over' ? 'Well played, everyone' : 'Hands are face down'); handCards = []; } return; }
    if (box.classList.contains('closed') || box.dataset.seat !== String(seat) || !handCards.length) {
      box.className = 'hand'; box.dataset.seat = seat;
      handCards = RES.map((r, i) => el('button', { type: 'button', class: 'card', style: `--c:${A.TINT[i]}`, html: `${A.icon(i)}<b></b>`, onclick: () => { if (T?.view === 'trade') T.add(i); else inspect('card', i); } }));
      handCards.growth = el('button', { type: 'button', class: 'card growth', html: `${A.ui.grow}<b></b>`, onclick: () => showGrowth() }); box.replaceChildren(...handCards, handCards.growth);
    }
    const p = state.players[seat], playable = R.turn(state) === seat && p.cards.some((c) => !R.cardBlocked(state, seat, c));
    handCards.forEach((c, i) => { c.querySelector('b').textContent = p.res[i]; c.classList.toggle('zero', !p.res[i]); c.setAttribute('aria-label', `${p.res[i]} ${RES[i]}`); c.title = RES[i]; });
    const gr = handCards.growth; gr.querySelector('b').textContent = p.cards.length; gr.classList.toggle('zero', !p.cards.length); gr.classList.toggle('ready', playable); gr.setAttribute('aria-label', `${plural(p.cards.length, 'growth card')}${playable ? ', one can be played' : ''}`); gr.title = 'Growth cards';
  };
  /** The last few things that happened, newest first. Secret parts only for the player who may see them. */
  // Online, a fresh connection can for a moment know less than this device does, so moves are remembered here.
  let moves = []; const moveAt = (i) => (moves[i] ??= match.entry(i));
  const tales = (n) => { const out = []; for (let i = match.done - 1; i >= 0 && out.length < n; i--) { const a = moveAt(i), t = a && W.tale(a, match.states[i], match.states[i + 1], match.viewer); if (t) out.push({ t, seat: a.type === 'discard' ? match.states[i].queue[0] : match.states[i].seat }); } return out; };
  const taleRow = ({ t, seat }) => el('li', { html: `${Cozy.token(match.players[seat].color).outerHTML}<span>${t}</span>` });
  const drawStory = () => { const key = `${match.start.seed}:${match.done}:${match.viewer}`, box = $('story'); if (box.dataset.key === key) return; box.dataset.key = key; box.querySelector('ol').replaceChildren(...tales(7).map(taleRow)); };
  const openStory = () => { const l = tales(60); Cozy.dialog({ title: 'What happened', body: l.length ? el('ol', { class: 'tales' }, l.map(taleRow)) : '<p>The story starts with the first settlement.</p>' }); };
  $('story').addEventListener('click', openStory); $('steps').addEventListener('click', openStory);

  /* ---------- tap anything to find out about it ---------- */
  let tipBack = null;
  const closeTip = (focus = false) => { const t = $('tip'); if (t.hidden) return; t.hidden = true; delete tray.dataset.look; if (focus) tipBack?.focus?.(); tipBack = null; };
  const inspect = (kind, id) => {
    const state = match.state, info = W.about[kind](state, id), t = $('tip'), at = { hex: () => hexSpot(id), town: () => vSpot(id), harbor: () => middle(boats[id]), bank: () => G.bankSpot(), player: () => middle(rows[id].li), card: () => middle(handCards[id]), longest: () => middle($('players')), guard: () => middle($('players')), fox: () => middle($('fox')) }[kind]();
    sound('peek'); delete tray.dataset.look; tipBack = document.activeElement;
    if (kind === 'hex') { crop(id); const k = tokens[id]; k.classList.remove('peek'); void k.getBoundingClientRect(); k.classList.add('peek'); setTimeout(() => k.classList.remove('peek'), 800); H[id].verts.forEach((v) => nudge(towns[v]?.n.firstChild)); }
    if (kind === 'town') nudge(towns[id].n.firstChild); if (kind === 'harbor') nudge(boats[id].firstElementChild.parentNode); if (kind === 'fox') nudge($('fox')); if (kind === 'player') tray.dataset.look = id; if (kind === 'card') bump(handCards[id]);
    if (kind === 'longest' && state.longest >= 0) runRoad(state, state.longest, 700);
    const trade = kind === 'card' && T?.phase === 'main' && ['build', 'need', 'buy', 'place'].includes(T.view) && state.players[T.seat].res[id] ? btn(`${A.ui.trade} Trade ${RES[id]}`, () => { closeTip(); tradePanel({ give: one(id) }); }, 'primary') : null;
    t.replaceChildren(el('h3', {}, info.title), el('div', { class: 'about', html: info.html }), el('div', { class: 'row' }, el('button', { type: 'button', class: 'btn quietly', onclick: () => { closeTip(); openRule(info.topic); } }, 'Full rule'), trade, el('button', { type: 'button', class: 'btn quietly', onclick: () => closeTip(true) }, 'Close')));
    t.hidden = false; const w = t.offsetWidth, h = t.offsetHeight, pad = 10, x = Math.max(pad, Math.min(innerWidth - w - pad, at[0] - w / 2)), above = at[1] - h - 34; const wide = innerWidth > 820 && ['player', 'longest', 'guard'].includes(kind); // beside the list, not over it
    t.style.left = `${wide ? $('players').getBoundingClientRect().left - w - 14 : x}px`; t.style.top = `${wide ? Math.max(pad, at[1] - h / 2) : Math.max(pad, above > pad ? above : Math.min(innerHeight - h - pad, at[1] + 40))}px`;
    Cozy.announce(`${info.title}. ${t.querySelector('.about').textContent}`); if (keyboard) t.querySelector('button').focus();
  };
  document.addEventListener('pointerdown', (e) => { keyboard = false; lastPointer = e.pointerType; if (!e.target.closest('#tip')) closeTip(); }, true);
  document.addEventListener('keydown', (e) => {
    keyboard = true; if (e.key === 'Escape') closeTip(true);
    if (e.repeat && (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('button,[role=button]')) e.preventDefault(); // holding a key down presses once
    if (e.key === ' ' && showing && !spinning && (e.target === document.body || e.target.closest?.('#panel'))) { e.preventDefault(); G.hurryUp(); }
  }, true);
  /** The nearest thing on the island to a tap. */
  const lookAt = (x, y) => {
    const near = (l) => l.map((o) => ({ ...o, d: Math.hypot(o.x - x, o.y - y) / o.r })).sort((a, b) => a.d - b.d)[0], state = match.state, [fx, fy] = denAt(state.fox);
    const small = near([{ kind: 'fox', x: fx, y: fy - 28, r: 34 }, { kind: 'bank', x: G.BANK[0], y: G.BANK[1] - 24, r: 62 }, ...state.towns.flatMap((t, v) => (t ? [{ kind: 'town', id: v, x: V[v].x * S, y: V[v].y * S - (t.city ? 10 : 2), r: t.city ? 38 : 30 }] : [])), ...stops.slice(19, 28).map((s, i) => ({ kind: 'harbor', id: i, x: s.x, y: s.y, r: 48 }))]);
    if (small.d <= 1) return inspect(small.kind, small.id); const h = near(H.map((p, id) => ({ kind: 'hex', id, x: p.x * S, y: p.y * S, r: 92 }))); if (h.d <= 1) return inspect('hex', h.id); ripple(x / S, y / S, 24); Cozy.sound('tick');
  };

  /* ---------- the panel under the message ---------- */
  const panel = (view, ...nodes) => {
    if (T) T.view = view; if (view !== 'trade') clearMoods(); const had = panelEl.contains(document.activeElement) || document.activeElement === document.body; panelEl.classList.remove('in', 'busy'); panelEl.replaceChildren(...nodes.filter(Boolean)); if (view !== 'wheels') { void panelEl.offsetWidth; panelEl.classList.add('in'); } panelEl.dataset.view = view;
    if (keyboard && had && T) (view === 'build' ? panelEl.querySelector('.make') : panelEl.querySelector('.btn.primary:not(:disabled)') || panelEl.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
  };
  const wheelsPanel = (note) => { if (panelEl.dataset.view !== 'wheels' || panelEl.children.length !== (note ? 2 : 1)) panel('wheels', wheels.el, note ? el('p', { class: 'note' }, note) : null); };
/** On touch screens the second of two quick taps can still reach a button that was just replaced. Such a button does nothing. */
  const live = (fn) => { const mine = T; return (e) => { if (T === mine) fn(e); }; };
  const btn = (html, onclick, cls = '', props = {}) => el('button', { type: 'button', class: 'btn ' + cls, html, onclick: live((e) => { Cozy.sound('tap'); onclick(e); }), ...props });
  // Online, a move takes a moment to arrive. Until it does the controls rest, so a second tap cannot open something that then
  // covers the next step; and a popup about an older state never stays in the way.
  let popup = null, sendingT;
  const settleDown = (sending) => {
    panelEl.inert = $('hand').inert = sending; clearTimeout(sendingT); if (sending) { popup?.close(); closeTip(); if (match.online) sendingT = setTimeout(() => say('Sending your move…'), 1500); }
  };
  const act = (action) => { const t = T; if (!t) return; T = null; clearSpots(); clearMoods(); explain(''); panelEl.classList.toggle('busy', panelEl.dataset.view !== 'wheels'); settleDown(true); t.done(action); };
  panelEl.addEventListener('click', () => { if (showing && !spinning) G.hurryUp(); }, true); $('status').addEventListener('click', () => { if (showing && !spinning) G.hurryUp(); });

  const spinPanel = () => {
    const { state, seat, signal } = T, some = state.players[seat].cards.some((c) => !R.cardBlocked(state, seat, c)), t = T;
    say(isYou(seat) ? 'Spin the wheels!' : `${who(seat)}, spin the wheels!`); explain(W.spinning(state, seat), 'spin'); wheelsPanel(some ? 'You may play a growth card first.' : ''); T.view = 'wheels'; const keep = keyboard && (document.activeElement === document.body || panelEl.contains(document.activeElement));
    wheels.press(signal).then(() => { if (T === t) act({ type: 'spin', value: [Cozy.pick(wheels.values), Cozy.pick(wheels.values)], ...(prefs.auto ? {} : { hold: true }) }); }); if (keep) panelEl.querySelector('.wheel').focus({ preventScroll: true });
  };
  const collectPanel = () => {
    const { state, seat } = T, value = spun(state), armed = performance.now() + 450; let label;
    if (value === 7) {
      const over = state.players.flatMap((p, i) => (sum(p.res) > 7 ? [i] : [])), mine = over.includes(seat) ? Math.floor(sum(state.players[seat].res) / 2) : 0; label = mine ? `Give back ${mine} cards` : over.length ? 'See who gives back' : 'Send the Fox away';
      say(`<b>7!</b> The Fox is awake. Nobody collects.`); explain(over.length ? `${list(over.map((i) => `${who(i)} (${sum(state.players[i].res)} cards)`))} ${over.length > 1 || isYou(over[0]) ? 'hold' : 'holds'} more than 7, so half goes back. Then you move the Fox.` : 'Nobody holds more than 7 cards. You choose where the Fox goes.', 'fox');
    } else {
      const { gain, short } = R.harvestOf(state, value), own = gain[seat]; label = sum(own) ? `Collect ${bundle(own)}` : 'Hand out the cards';
      say(`<b>${value}!</b> ${gain.flatMap((c, i) => (sum(c) ? [`<span class="nb">${who(i)} ${bundle(c)}</span>`] : [])).join(' &nbsp; ')}`); explain(`${sum(own) ? 'Your homes beside the lit lands earn these cards.' : 'You have no home beside the lit lands this time.'}${short.length ? ` The bank is out of ${list(short.map((r) => RES[r]))}.` : ''}`, 'spin');
    }
    const b = btn(label, (e) => { if (performance.now() < armed || (e.detail > 1 && performance.now() < armed + 500)) return; act({ type: 'collect' }); }, 'primary big next collect');
    if (match.online) { const t = T; b.classList.add('timed'); setTimeout(() => { if (T === t) act({ type: 'collect' }); }, 20000); } // the others are waiting: it goes on by itself in the end
    panel('collect', el('div', { class: 'sumup' + (value === 7 ? ' seven' : ''), 'aria-hidden': 'true' }, el('i', {}, state.spun[0]), '+', el('i', {}, state.spun[1]), '=', el('b', {}, value)), b); if (keyboard) b.focus({ preventScroll: true });
  };

  const WAYS = { road: 'to new corners', town: '+1 point', city: '+1, double cards', card: 'a surprise' };
  const buildPanel = () => {
    const { state, seat } = T, hand = state.players[seat].res; clearSpots(); panelEl.style.setProperty('--me', hexOf(seat));
    const tell = (w) => explain(W.what(state, seat, w), w === 'card' ? 'growth' : 'build');
    const makes = Object.keys(LABEL).map((what) => {
      const b = R.blocked(state, seat, what), swap = !b.ok && !b.why && R.bankFor(state, seat, COST[what]), left = hand.slice(), price = COST[what].flatMap((c, r) => Array.from({ length: c }, () => `<span class="${left[r]-- > 0 ? '' : 'lack'}">${A.icon(r)}</span>`)).join('');
      return el('button', { type: 'button', class: 'make' + (b.ok ? ' can' : ''), 'aria-label': `${LABEL[what]}, costs ${words(COST[what])}. ${b.ok ? 'You can pay for it.' : b.why || `You still need ${words(b.missing)}.`}`, html: `${A.ui[what]}<span>${LABEL[what]}</span><small>${WAYS[what]}</small><span class="price-row">${price}</span>${swap ? `<span class="hintswap" title="The bank can help">${A.ui.trade}</span>` : ''}`, onpointerenter: (e) => { if (e.pointerType === 'mouse') tell(what); }, onfocus: () => keyboard && tell(what),
        onclick: live(() => { Cozy.sound('tap'); if (b.ok) return what === 'card' ? (prefs.explain ? buyPanel() : act({ type: 'buy' })) : placePanel(what); if (b.why) { say(b.why + '.'); tell(what); Cozy.announce(b.why); } else needPanel(what, b.missing); }) });
    });
    const can = Object.keys(LABEL).filter((w) => R.blocked(state, seat, w).ok);
    say(can.length ? `You can afford <b>${list(can.map((c) => A_[c]), 'or')}</b>.` : sum(hand) ? 'Trade for what you need, or end your turn.' : 'Nothing to spend. End your turn.'); explain(can.length ? W.what(state, seat, can.at(-1) === 'card' && can.length > 1 ? can.at(-2) : can.at(-1)) : W.endTurn(state, seat), can.length ? 'build' : 'trade');
    panel('build', el('div', { class: 'build' }, makes), el('div', { class: 'row' }, btn(`${A.ui.trade} Trade`, () => tradePanel(), '', { disabled: !sum(hand), onpointerenter: () => explain('Swap cards with players, or 4 of a kind at the bank (less at harbors).', 'trade') }), btn('End turn', () => act({ type: 'end' }), can.length ? '' : 'primary next', { onpointerenter: () => explain(W.endTurn(state, seat), 'fox') })));
  };
  const buyPanel = () => { const { state, seat } = T; say('Buy a growth card?'); explain(W.what(state, seat, 'card'), 'growth'); panel('buy', el('div', { class: 'deck', html: Object.keys(R.CARDS).map((c) => `<span class="face" style="--c:${A.CARD[c].tint}" title="${A.CARD[c].name}">${A.face(c)}<em>${R.CARDS[c]}</em></span>`).join('') }), el('div', { class: 'row' }, btn('Back', buildPanel, 'quiet'), btn(`Buy for ${bundle(COST.card)}`, () => act({ type: 'buy' }), 'primary next', { style: 'flex:2' }))); };
  const needPanel = (what, missing) => {
    const { state, seat } = T, bank = R.bankFor(state, seat, COST[what]), rich = R.others(state, seat).some((o) => sum(state.players[o].res)) && sum(state.players[seat].res);
    say(`For ${A_[what]} you still need ${bundle(missing)}`); explain(bank ? `The bank takes ${words(bank.give)} for ${words(bank.want)}: then you can ${what === 'card' ? 'buy' : 'build'} it.` : 'You have too little to spare for the bank. Another player may help.', 'bank');
    panel('need', bank ? btn(`Bank: ${bundle(bank.give)} for ${bundle(bank.want)}`, () => act({ type: 'bank', ...bank }), 'go') : null, el('div', { class: 'row' }, btn('Back', buildPanel, 'quiet'), btn(`Ask players for ${bundle(missing)}`, () => tradePanel({ want: missing.slice() }), bank ? '' : 'primary next', { disabled: !rich, style: 'flex:2' })));
  };

  /* ---------- trading ---------- */
  /** On a shared screen the computers answer at once, so nobody has to look away and come back in the middle of a trade. */
  const offerTo = (state, seat, give, want) => {
    const all = R.others(state, seat).filter((o) => match.kind(o) !== 'human'), now = match.locals().length > 1 ? all.filter((o) => match.kind(o) === 'computer') : [], before = state.offers;
    const said = now.map((o) => { const { type, ...a } = IsleAI.think({ ...R.apply(state, { type: 'offer', give, want, ask: [o] }), offers: before + 1 }, o, match.setup.level, roll); return { seat: o, ...a }; });
    return { type: 'offer', give, want, ask: all.filter((o) => !now.includes(o)), ...(said.length ? { said } : {}) };
  };
  const MOOD = { keen: 'looks interested', unsure: 'is thinking about it', cool: 'does not look keen', wary: 'is wary of you' };
  const clearMoods = () => rows.forEach((r) => r.li.querySelector('.mood')?.remove());
  const moods = (state, seat, give, want) => { clearMoods(); for (const o of R.others(state, seat)) { if (match.kind(o) !== 'computer') continue; const m = IsleAI.mood(state, o, match.setup.level, give, want); if (m) rows[o].li.append(el('span', { class: 'mood ' + m, role: 'img', 'aria-label': `${name(o)} ${MOOD[m]}`, title: `${name(o)} ${MOOD[m]}`, html: A.moodFace(m) })); } };
  /** What is being offered, while the others think about it. */
  const offerPanel = (seat, { give, want }) => panel('offer', el('div', { class: 'exchange', html: `${who(seat)} ${verb(seat, 'give', 'gives')} ${bundle(give)} ${A.ui.trade} ${verb(seat, 'get', 'gets')} ${bundle(want)}` }));
  /** counter: the offer this answers. */
  const tradePanel = ({ give = NONE.slice(), want = NONE.slice(), counter = null } = {}) => {
    const { state, seat } = T, hand = state.players[seat].res, price = R.prices(state, seat); clearSpots(); closeTip();
    const pick = (l, r, max) => { l[r] = l[r] >= max ? 0 : l[r] + 1; Cozy.sound('tap'); draw(); };
    const cell = (r, onclick) => el('button', { type: 'button', class: 'res', style: `--c:${A.TINT[r]}`, html: `${A.icon(r)}<em hidden></em><i></i>`, onclick: live(onclick) });
    const gets = RES.map((_, r) => cell(r, () => { give[r] = 0; pick(want, r, 4); })), gives = RES.map((_, r) => cell(r, () => { want[r] = 0; pick(give, r, Math.min(hand[r], 9)); }));
    const bankDeal = () => { // what the bank would take for what is wanted, starting from the cards already chosen
      const n = sum(want); if (!n || !R.has(state.bank, want)) return null; const chosen = [0, 1, 2, 3, 4].filter((r) => give[r]);
      if (chosen.length > 1) return give.every((x, r) => x % price[r] === 0) && sum(give.map((x, r) => x / price[r])) === n ? give : null;
      const r = (chosen.length ? chosen : [0, 1, 2, 3, 4]).filter((x) => !want[x] && hand[x] >= price[x] * n).sort((a, b) => price[a] - price[b] || hand[b] - hand[a])[0]; return r == null ? null : one(r, price[r] * n);
    };
    const bank = btn('', () => act({ type: 'bank', give: bankDeal(), want })), send = btn('', () => act(counter ? { type: 'answer', yes: false, give: want, want: give } : offerTo(state, seat, give, want)), 'primary', { style: 'flex:1.3' });
    const draw = () => {
      const mark = (l, cells, v) => cells.forEach((c, r) => { const e = c.querySelector('em'); e.hidden = !l[r]; e.textContent = l[r]; c.classList.toggle('sel', !!l[r]); c.setAttribute('aria-label', `${v} ${RES[r]}${l[r] ? `, ${l[r]} chosen` : ''}`); });
      mark(want, gets, 'Get'); mark(give, gives, 'Give'); gives.forEach((c, r) => { c.disabled = !hand[r]; c.querySelector('i').textContent = hand[r] || ''; });
      const d = !counter && bankDeal(), full = R.tradeOk(give, want); bank.disabled = !d; bank.innerHTML = d ? `Bank takes ${bundle(d)}` : 'Bank'; send.disabled = !full; send.classList.toggle('next', full); send.innerHTML = counter ? 'Suggest this' : match.locals().length > 1 ? 'Ask everyone' : 'Ask players';
      say(!sum(want) ? 'What do you want to <b>get</b>?' : !sum(give) ? `For ${bundle(want)}: what do you <b>give</b>?` : `${counter ? 'You would give' : 'You give'} ${bundle(give)} for ${bundle(want)}`);
      const deals = price.flatMap((p, r) => (p < 4 && hand[r] ? [`${p} ${RES[r]}`] : [])); explain(full ? W.after(state, seat, give, want) : d ? `The bank takes ${words(d)} for that.` : `The bank swaps ${deals.length ? `${list(deals.length > 3 ? ['3 of a kind'] : deals, 'or')}, thanks to your harbor,` : '4 of a kind'} for any 1.`, full ? 'trade' : 'bank'); if (!counter) moods(state, seat, give, want);
    };
    panel('trade', el('div', { class: 'swap' }, el('b', {}, 'Get'), gets), el('div', { class: 'swap' }, el('b', {}, 'Give'), gives), el('div', { class: 'row' }, btn('Back', () => (counter ? answerPanel() : buildPanel()), 'quiet', { style: 'flex:.7' }), counter ? null : bank, send));
    T.add = (r) => { if (hand[r]) { want[r] = 0; pick(give, r, Math.min(hand[r], 9)); } }; draw();
  };
  const answerPanel = () => {
    const { state, seat } = T, { give, want } = state.offer; say(`${who(state.seat)} offers you a trade`); explain(W.after(state, seat, want, give) || 'Say yes, no, or suggest something else.', 'trade');
    panel('answer', el('div', { class: 'exchange', html: `You give ${bundle(want)} ${A.ui.trade} you get ${bundle(give)}` }), el('div', { class: 'row' }, btn('No thanks', () => act({ type: 'answer', yes: false })), btn('Other deal', () => tradePanel({ give: want.slice(), want: give.slice(), counter: state.offer }), 'quiet'), btn('Accept', () => act({ type: 'answer', yes: true }), 'go', { disabled: !R.has(state.players[seat].res, want) })));
  };
  const choosePanel = () => {
    const { state, seat } = T, { offer } = state, mine = state.players[seat].res, no = offer.said.filter((a) => !a.yes && !a.give).map((a) => esc(name(a.seat)));
    const deal = (o, html, ok = true, gv = offer.give, wt = offer.want) => { const b = btn('', () => { if (offer.aloud.includes(o) && !R.has(state.players[o].res, offer.want)) return Cozy.toast(`${name(o)} does not have that after all`); act({ type: 'deal', seat: o }); }, ok ? 'go' : '', { disabled: !ok, onpointerenter: () => explain(W.after(state, seat, gv, wt), 'trade') }); b.append(Cozy.token(match.players[o].color), el('span', { html })); return b; };
    const cells = [...offer.said.filter((a) => a.yes).map((a) => deal(a.seat, `${esc(name(a.seat))} agrees`)), ...offer.said.filter((a) => a.give).map((a) => deal(a.seat, `${esc(name(a.seat))}: ${bundle(a.give)} for ${bundle(a.want)}`, R.has(mine, a.give), a.give, a.want)), ...offer.aloud.map((o) => deal(o, `${esc(name(o))} says yes`))];
    say(offer.aloud.length ? `Who will give ${bundle(offer.want)} for ${bundle(offer.give)}?` : `Pick who to trade with.${no.length ? ` ${list(no)} said no.` : ''}`); explain(offer.aloud.length ? 'Ask out loud, then tap who agrees.' : W.after(state, seat, offer.said.find((a) => a.yes || a.give)?.give || offer.give, offer.said.find((a) => a.yes || a.give)?.want || offer.want), 'trade');
    panel('choose', el('div', { class: 'deals' }, cells, btn('Never mind', () => act({ type: 'cancel' }), 'quiet')));
  };
  /** Pick n cards out of what `max` allows. why(cards) explains the choice so far. */
  const pickPanel = ({ n, max, text, verb: label, back, help, go, why, about }) => {
    let cards = NONE.slice(); const cells = RES.map((_, r) => el('button', { type: 'button', class: 'res', style: `--c:${A.TINT[r]}`, html: `${A.icon(r)}<em hidden></em><i></i>`, onclick: live(() => { cards[r] = cards[r] >= max[r] || sum(cards) >= n ? 0 : cards[r] + 1; Cozy.sound('tap'); draw(); }) })), ok = btn(label, () => go(cards), 'primary', { style: 'flex:1.6' });
    const draw = () => { cells.forEach((c, r) => { const e = c.querySelector('em'); e.hidden = !cards[r]; e.textContent = cards[r]; c.classList.toggle('sel', !!cards[r]); c.disabled = !max[r]; c.querySelector('i').textContent = back ? '' : max[r]; c.setAttribute('aria-label', `${RES[r]}, ${cards[r]} chosen`); }); ok.disabled = sum(cards) !== n; ok.classList.toggle('next', !ok.disabled); say(`${text} <b>${sum(cards)} of ${n}</b>`); explain(why(cards), about); };
    panel('pick', el('div', { class: 'swap five' }, cells), el('div', { class: 'row' }, back ? btn('Back', back, 'quiet') : null, help ? btn('Pick for me', () => { cards = help(); draw(); }, 'quiet') : null, ok)); draw();
  };

  /* ---------- growth cards ---------- */
  const showGrowth = () => {
    const seat = match.viewer; if (seat == null) return; popup?.close(); closeTip(); const stop = new AbortController(), body = el('div', { class: 'growths' });
    const fill = () => {
      const state = match.state, cards = state.players[seat].cards, t = T;
      body.replaceChildren(...[...new Set(cards)].map((c) => {
        const info = A.CARD[c], n = cards.filter((x) => x === c).length, why = !t && c !== 'point' ? 'You can play it on your own turn' : R.cardBlocked(state, seat, c);
        return el('div', { class: 'growthrow' }, el('div', { class: 'face', style: `--c:${info.tint}`, html: A.face(c) }), el('b', {}, info.name + (n > 1 ? ` × ${n}` : '')), el('p', {}, info.text), prefs.explain ? el('p', { class: 'why' }, W.growth(state, seat, c)) : '', why ? (c === 'point' ? '' : el('div', { class: 'why no' }, why + '.')) : btn('Play', () => { popup.close(); if (T === t) playCard(c); }, 'primary'));
      }), ...(cards.length ? [] : [el('p', {}, 'You have none yet. A growth card costs 1 wheat, 1 wool and 1 stone, and holds a surprise: a Ranger, a bonus, or a secret point.')]));
    };
    const mine = (popup = { close: () => { if (popup === mine) popup = null; stop.abort(); }, refresh: () => (match.viewer === seat ? fill() : mine.close()) }); fill(); Cozy.dialog({ title: 'Your growth cards', body, signal: stop.signal }).then(() => { if (popup === mine) popup = null; });
  };
  const playCard = (card) => {
    wheels.cancel(); clearSpots(); const { state, seat } = T, back = () => (T.phase === 'spin' ? spinPanel() : buildPanel());
    if (card === 'harvest') pickPanel({ n: Math.min(2, sum(state.bank)), max: state.bank.map((n) => Math.min(2, n)), text: 'Take 2 cards from the bank:', verb: 'Take them', back, about: 'growth', why: (c) => (sum(c) ? W.after(state, seat, NONE, c) : 'Any two, the same or different.'), go: (cards) => act({ type: 'play', card, cards }) });
    else if (card === 'monopoly') { say('Which resource should everyone hand you?'); explain(W.growth(state, seat, card), 'growth'); panel('pick', el('div', { class: 'swap five' }, RES.map((r, i) => el('button', { type: 'button', class: 'res', 'aria-label': r, style: `--c:${A.TINT[i]}`, html: A.icon(i), onclick: live(() => { Cozy.sound('tap'); act({ type: 'play', card, res: i }); }) }))), el('div', { class: 'row' }, btn('Back', back, 'quiet'))); }
    else act({ type: 'play', card });
  };

  /* ---------- choosing a place on the island ---------- */
  const clearSpots = () => { spots = null; $('spots').replaceChildren(); tray.classList.remove('choosing'); };
  /** choose(id) runs once a place is confirmed: one click with a mouse, two taps on a touch screen, or Enter. */
  const showSpots = (kind, ids, choose, onpick) => {
    clearSpots(); const { state, seat } = T, color = match.players[seat].color;
    const all = ids.map((id) => {
      const p = kind === 'road' ? E[id] : kind === 'hex' ? H[id] : V[id], label = kind === 'hex' ? `${W.LAND[state.hexes[id].land]} ${state.hexes[id].n || ''}. ${W.foxAt(state, id, seat)}` : kind === 'road' ? `Path. ${W.path(state, id, seat)}` : `Corner: ${W.cornerLabel(state, id)}`;
      const inner = kind === 'hex' ? `<path class="tile2" d="${A.cell(88)}"/>` : kind === 'road' ? `<g transform="rotate(${A.angle(id)})"><path class="bar" d="M-20 0H20"/><path class="bar2" d="M-20 0H20"/></g><g class="ghost">${A.road(color, id)}</g>` : `<circle class="dot" r="${kind === 'city' ? 34 : 17}"${kind === 'city' ? ' style="fill-opacity:.35"' : ''}/><circle r="38" fill="none" pointer-events="all"/><g class="ghost">${kind === 'city' ? A.city(color) : A.house(color)}</g>`;
      const n = g({ class: 'spot', transform: place(p.x, p.y), tabindex: 0, role: 'button', 'aria-label': label }, inner); n.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); Cozy.sound('tap'); choose(id); } });
      n.addEventListener('focus', () => onpick(id, false)); n.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { onpick(id, false); sound('peek'); } }); return { id, n, x: p.x * S, y: p.y * S };
    });
    kind === 'hex' ? $('roads').before($('spots')) : $('towns').after($('spots')); tray.classList.add('choosing'); $('spots').classList.toggle('few', ids.length <= 20); $('spots').replaceChildren(...all.map((s) => s.n)); spots = { all, choose, onpick, reach: { hex: 95, road: 54, town: 62, city: 70 }[kind], picked: null }; if (keyboard) all[0]?.n.focus({ preventScroll: true });
  };
  tray.addEventListener('click', (e) => {
    if (e.detail === 0 && !e.clientX) return; const b = tray.getBoundingClientRect(), x = G.VB[0] + ((e.clientX - b.left) / b.width) * G.VB[2], y = G.VB[1] + ((e.clientY - b.top) / b.height) * G.VB[3];
    const s = spots?.all.map((t) => ({ t, d: Math.hypot(t.x - x, t.y - y) })).sort((a, c) => a.d - c.d)[0]; if (!s || s.d > spots.reach) return lookAt(x, y);
    Cozy.sound('tap'); if (lastPointer === 'mouse' || spots.picked === s.t) return spots.choose(s.t.id);
    spots.picked?.n.classList.remove('pick'); spots.picked = s.t; s.t.n.classList.add('pick'); s.t.n.parentNode.append(s.t.n); spots.onpick(s.t.id, true);
  });
  const touch = () => matchMedia('(pointer:coarse)').matches;
  const placePanel = (what, { fixed = false, text, note } = {}) => {
    const { state, seat } = T, ids = what === 'road' ? R.roadSpots(state, seat) : what === 'city' ? R.citySpots(state, seat) : R.townSpots(state, seat, fixed), intro = text || `Where should ${A_[what]} go?`, choose = (id) => act(what === 'road' ? { type: 'road', e: id } : { type: what, v: id });
    const info = el('div', { class: 'note' }, touch() ? 'Tap a glowing spot to see what it does.' : 'Point at a glowing spot to see what it does.'), ok = btn('Build here', () => spots?.picked && choose(spots.picked.id), 'primary', { disabled: true, style: 'flex:1.6' });
    showSpots(what, ids, choose, (id, picked) => { if (what !== 'road') info.innerHTML = W.chips(state, id); else info.textContent = ''; explain(what === 'road' ? W.path(state, id, seat) : W.corner(state, id, seat, what), what === 'road' || !fixed ? 'build' : 'start'); if (what === 'road' && !prefs.explain) info.textContent = W.path(state, id, seat); if (picked) { ok.disabled = false; ok.classList.add('next'); } });
    say(intro); explain(note || (fixed ? '' : W.what(state, seat, what)), fixed ? 'start' : 'build'); panel('place', info, el('div', { class: 'row' }, fixed ? null : btn('Back', buildPanel, 'quiet'), touch() ? ok : null)); if (keyboard) spots.all[0]?.n.focus({ preventScroll: true });
  };
  const foxPanel = () => {
    const { state, seat } = T, ranger = state.back === 'spin' || (state.played && state.spun && spun(state) !== 7);
    const go = (hex, from) => act({ type: 'fox', hex, from, ...(from == null ? {} : { card: Cozy.pick(R.listOf(state.players[from].res)) }) });
    const home = () => {
      const pickVictim = (hex) => {
        const l = R.victims(state, seat, hex); if (l.length < 2) return go(hex, l[0] ?? null);
        clearSpots(); say('Whose card should the Fox take?'); explain('He takes one at random. You cannot choose which.', 'fox');
        panel('choose', el('div', { class: 'deals' }, l.map((o) => { const b = btn('', () => go(hex, o)); b.append(Cozy.token(match.players[o].color), el('span', { html: `${esc(name(o))}<small>${plural(sum(state.players[o].res), 'card')}, ${plural(R.points(state, o), 'point')}</small>` })); return b; }), btn('Back', home, 'quiet')));
      };
      const ok = btn('Send him here', () => spots?.picked && pickVictim(spots.picked.id), 'primary', { disabled: true });
      say(`${ranger ? 'Your Ranger found him!' : ''} Where should the Fox go?`); explain('Nothing grows where he sits, and he takes 1 card from someone beside it.', 'fox'); panel('fox', el('div', { class: 'note' }, touch() ? 'Tap a hexagon to see what happens there.' : 'Point at a hexagon to see what happens there.'), touch() ? ok : null);
      showSpots('hex', R.foxSpots(state, seat), pickVictim, (hex, picked) => { explain(W.foxAt(state, hex, seat), 'fox'); panelEl.querySelector('.note').textContent = prefs.explain ? '' : W.foxAt(state, hex, seat); if (picked) { ok.disabled = false; ok.classList.add('next'); } });
    };
    home();
  };

  /* ---------- small scenes ---------- */
  const paid = (seat, cost, to) => carry(cost, seat, to, { gap: 60, time: 430, music: false });
  /** After somebody else's move, a moment to take it in. */
  const linger = (seat, ms = 600) => (isYou(seat) ? null : rest(ms));
  const bubble = (seat, html, cls = '') => { rows[seat].li.querySelector('.bubble')?.remove(); rows[seat].li.append(el('span', { class: 'bubble ' + cls, html })); };
  const clearBubbles = (cls) => rows.forEach((r) => r.li.querySelector(cls ? `.bubble.${cls}` : '.bubble')?.remove());
  const answerBubble = (seat, a, k) => { bubble(seat, a.give ? `For ${bundle(a.give)}?` : W.reply(a, k), a.yes ? 'yes' : ''); if (a.yes) sound('swap'); else Cozy.sound('tick'); };
  const quip = (seat, lines, k) => { if (match.kind(seat) !== 'computer' || G.still()) return; bubble(seat, lines[k % lines.length]); setTimeout(() => rows[seat]?.li.querySelector('.bubble:not(.gain)')?.remove(), Cozy.ms(1300)); };
  const flipCard = async (card, text, ms) => {
    const c = A.CARD[card], m = G.centre(), n = el('div', { class: 'show', style: `--c:${c.tint};left:${m.x}px;top:${m.y}px`, html: `${A.face(card)}<b>${c.name}</b><span>${text}</span>` }); G.sky.append(n); Cozy.sound('good');
    await anim(n, [{ transform: 'translateY(120px) rotateY(180deg) scale(.5)', opacity: 0 }, { transform: 'rotateY(90deg) scale(.9)', opacity: 1, offset: 0.5 }, { transform: 'rotateY(0) scale(1.06)', offset: 0.85 }, { transform: 'none' }], { duration: 480, easing: 'ease-out' }); burst([m.x, m.y - 40], { n: 10, cls: 'star', far: 150 }); await rest(ms); await anim(n, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.7) translateY(-30px)' }], { duration: 200 }); n.remove();
  };
  /** A light running along a player's longest road, from end to end. */
  const runRoad = async (state, seat, ms) => {
    const e = R.longestPath(state, seat); if (!e.length) return; let at = e.length > 1 && [E[e[1]].a, E[e[1]].b].includes(E[e[0]].a) ? E[e[0]].b : E[e[0]].a, d = `M${V[at].x * S} ${V[at].y * S}`; for (const x of e) { at = E[x].a === at ? E[x].b : E[x].a; d += `L${V[at].x * S} ${V[at].y * S}`; }
    const n = g({}, `<path class="lit" d="${d}" pathLength="1" stroke-dasharray="1"/>`); $('roads').append(n); if (!G.still()) G.run(e.map((_, i) => Math.min(12, i + 1)), ms / 1000 / e.length); await anim(n.firstChild, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: ms, easing: 'ease-in-out' }); await rest(260); n.remove(); return at;
  };
  const awards = async (before, now) => {
    if (now.longest !== before.longest) {
      if (now.longest < 0) { say('The longest road was cut. Nobody holds it now.'); await rest(1200); } else {
        const o = now.longest; say(`${who(o)} ${verb(o, 'take', 'takes')} the <b>Longest road</b>: 2 points!`); const v = await runRoad(now, o, 900); sound('crown'); G.banner('Longest road!<small>2 points</small>', { cls: 'gold', time: 1200 });
        const c = G.chip(null); c.className = 'medal'; c.innerHTML = A.ui.path; G.sky.append(c); const [x, y] = vSpot(v), [u, w] = middle(rows[o].path); await anim(c, [{ transform: `translate(${x}px,${y}px) scale(.3)`, opacity: 0 }, { transform: `translate(${x}px,${y - 40}px) scale(1.5)`, opacity: 1, offset: 0.35 }, { transform: `translate(${u}px,${w}px) scale(.6)`, opacity: 1 }], { duration: 1000, easing: 'ease-in-out' }); c.remove(); drawRows(now); bump(rows[o].path); await rest(300);
      }
    }
    if (now.guard !== before.guard) {
      const o = now.guard, m = G.centre(), [u, w] = middle(rows[o].rangers); say(`${who(o)} ${verb(o, 'have', 'has')} the <b>Most Rangers</b>: 2 points!`); G.banner('Most Rangers!<small>2 points</small>', { cls: 'green', time: 1500 });
      if (!G.still()) await Promise.all([-1, 0, 1].map(async (k) => { const c = el('div', { class: 'medal', html: A.ui.ranger }), x = m.x + k * 62; G.sky.append(c); setTimeout(() => sound('knock'), Cozy.ms(140 * (k + 1))); await anim(c, [{ transform: `translate(${m.x - m.w * 0.55}px,${m.y}px) scale(1)`, opacity: 0 }, { transform: `translate(${x}px,${m.y - 12}px) scale(1.35)`, opacity: 1, offset: 0.35 }, { transform: `translate(${x}px,${m.y}px) scale(1.2)`, offset: 0.62 }, { transform: `translate(${m.x}px,${m.y}px) scale(1.5)`, offset: 0.76 }, { transform: `translate(${u}px,${w}px) scale(.6)`, opacity: 1 }], { duration: 1500, delay: 60 * (k + 1), fill: 'backwards', easing: 'ease-in-out' }); c.remove(); }));
      sound('crown'); drawRows(now); bump(rows[o].rangers); await rest(350);
    }
  };
  /** The winner's homes light up one by one, secret Honey Pots come out, and stars rise over the isle. */
  const finale = async (state) => {
    const o = state.winner, homes = towns.flatMap((t, v) => (state.towns[v]?.p === o ? [v] : [])), pots = R.total(state, o) - R.points(state, o); say(`${who(o)} ${verb(o, 'have', 'has')} <b>${R.total(state, o)} points</b>!`); drawRows(state);
    for (let i = 0; i < homes.length; i++) { nudge(towns[homes[i]].n.firstChild); if (!G.still()) pluck(i + 2); burst(vSpot(homes[i]), { n: 8, cls: 'star', far: 70 }); await rest(170); }
    if (pots) await flipCard('point', pots > 1 ? `${pots} Honey Pots were hidden all along` : 'It was hidden all along', 1100);
    const m = G.centre(); if (!G.still()) for (let i = 0; i < 5; i++) { setTimeout(() => burst([m.x + (i - 2) * m.w * 0.17, m.y - m.h * (0.18 + (i % 2) * 0.14)], { n: 18, cls: 'star', far: 150, time: 1300 }), Cozy.ms(i * 150)); } await rest(800);
  };
  const waking = async (h) => { const n = $('fox'); await anim(n, [{ transform: 'none' }, { transform: 'translateY(-32%) rotate(-5deg)', offset: 0.3 }, { transform: 'none', offset: 0.55 }, { transform: 'translateY(-20%) rotate(5deg)', offset: 0.78 }, { transform: 'none' }], { duration: 520 }); };
  const swapped = async (a, b, give, want) => { // both bundles meet on the island, then change hands
    say(`${who(a)} ${verb(a, 'give', 'gives')} ${bundle(give)} to ${whom(b)} for ${bundle(want)}`); const m = G.centre(), d = Math.min(80, m.w * 0.12), L = [m.x - d, m.y], Rr = [m.x + d, m.y];
    await Promise.all([carry(give, a, L, { music: false, time: 520 }), carry(want, b, Rr, { music: false, time: 520 })]);
    if (!G.still()) { const x = [...R.listOf(give).slice(0, 3).map((r, i) => [r, L[0] - i * 9, L[1] - i * 7]), ...R.listOf(want).slice(0, 3).map((r, i) => [r, Rr[0] + i * 9, Rr[1] - i * 7])].map(([r, l, t]) => { const n = G.chip(r); n.style.transform = `translate(${l}px,${t}px)`; G.sky.append(n); return n; }); sound('swap'); await rest(420); x.forEach((n) => n.remove()); }
    await Promise.all([carry(give, L, b, { time: 560 }), carry(want, Rr, a, { time: 560 })]); await linger(a, 450);
  };
  const sign = (state) => { const n = $('sign'); n.hidden = !state.spun; if (state.spun) { const v = spun(state); n.lastElementChild.textContent = v; n.classList.toggle('hot', v === 7); } };
  const hidden = () => new Promise((r) => { if (document.hidden) return r(); const f = () => { if (document.hidden) { document.removeEventListener('visibilitychange', f); r(); } }; document.addEventListener('visibilitychange', f); });

  /** A ring around what others have built since you last played, so you can still find it. */
  const mark = (x, y, seat, r = 40) => { if (match.kind(seat) !== 'human') $('towns').after(g({ class: 'mark', transform: place(x, y) }, `<circle r="${r}" style="stroke:${hexOf(seat)}"/>`)); };
  const unmark = () => $('life').querySelectorAll('.mark').forEach((n) => n.remove());

  /* ---------- what each action looks like ---------- */
  const shows = {
    async town(a, before, after, seat) {
      const start = before.phase === 'setup-town'; say(`${who(seat)} built a settlement.`); if (!start) await paid(seat, COST.town, vSpot(a.v)); sound('raise'); putTown(a.v, after.towns[a.v], G.still() ? '' : 'raise'); burst(vSpot(a.v), { n: 8, cls: 'dust', far: 60, time: 700, up: 4 }); await rest(420); ripple(V[a.v].x, V[a.v].y); if (!start) mark(V[a.v].x, V[a.v].y, seat); await rest(220);
      if (start && before.step >= before.players.length) { const c = after.players[seat].res; say(`${who(seat)} ${verb(seat, 'start', 'starts')} with ${bundle(c) || 'nothing'}`); await Promise.all(V[a.v].hexes.map((h, i) => { const r = R.LAND[before.hexes[h].land]; if (r < 0) return null; crop(h); return fly({ from: hexSpot(h), to: seatSpot(seat, r), res: r, delay: i * 130, land: () => { count(seat, r, 1); if (!G.hurried) pluck(i + 2); } }); })); }
      await awards(before, after); await linger(seat, start ? 200 : 600);
    },
    async road(a, before, after, seat) {
      say(`${who(seat)} built a road.`); if (before.phase === 'main') await paid(seat, COST.road, eSpot(a.e));
      if (!G.still()) { // plank by plank, starting from where it joins
        const mine = (v) => before.towns[v]?.p === seat || V[v].edges.some((x) => before.roads[x] === seat), from = mine(E[a.e].a) ? 1 : -1, box = g({ transform: place(E[a.e].x, E[a.e].y) }, `<g transform="rotate(${A.angle(a.e)})">${[0, 1, 2, 3].map((i) => `<rect class="plank" x="${from * (-24 + i * 16) - 7}" y="-11" width="14" height="22" rx="3" fill="#d9a566" stroke="#5a331d" stroke-width="2" style="visibility:hidden"/>`).join('')}</g>`); $('roads').append(box);
        for (const p of box.querySelectorAll('.plank')) { p.style.visibility = 'visible'; sound('knock'); anim(p, [{ transform: 'translateY(-46px)', opacity: 0 }, { transform: 'translateY(3px)', opacity: 1, offset: 0.75 }, { transform: 'none' }], { duration: 170 }); await rest(105); } await rest(80); box.remove();
      }
      putRoad(a.e, seat); burst(eSpot(a.e), { n: 6, cls: 'dust', far: 42, time: 550, up: 3 }); ripple(E[a.e].x, E[a.e].y, 36); if (before.phase !== 'setup-road') mark(E[a.e].x, E[a.e].y, seat, 36); await rest(200); await awards(before, after); await linger(seat, before.phase === 'setup-road' ? 150 : 550);
    },
    async city(a, before, after, seat) {
      say(`${who(seat)} turned a settlement into a <b>city</b>!`); await paid(seat, COST.city, vSpot(a.v)); const old = towns[a.v]?.n.firstChild; await anim(old, [0, 1, 2, 3, 4, 5].map((i) => ({ transform: `rotate(${i % 2 ? 5 : -5}deg) scale(${1 + i * 0.02})` })), { duration: 380 });
      const beam = el('div', { class: 'beam' }), [x, y] = vSpot(a.v); beam.style.left = `${x}px`; beam.style.top = `${y}px`; G.sky.append(beam); anim(beam, [{ opacity: 0, transform: 'translate(-50%,-100%) scaleX(.2)' }, { opacity: 0.9, transform: 'translate(-50%,-100%) scaleX(1)', offset: 0.3 }, { opacity: 0, transform: 'translate(-50%,-100%) scaleX(1.3)' }], { duration: 1000 }).then(() => beam.remove());
      sound('grand'); putTown(a.v, after.towns[a.v], G.still() ? '' : 'tower'); burst([x, y], { n: 16, cls: 'star', far: 120, time: 1100 }); ripple(V[a.v].x, V[a.v].y, 60); mark(V[a.v].x, V[a.v].y, seat, 50); await rest(850); await linger(seat);
    },
    async buy(a, before, after, seat) {
      say(`${who(seat)} bought a growth card.`); await paid(seat, COST.card, 'bank'); sound('coin'); const card = after.players[seat].cards.at(-1), mine = seat === match.viewer; await fly({ from: G.bankSpot(), to: mine && handCards.growth ? middle(handCards.growth) : middle(rows[seat].grow), time: 700, size: 1.2, land: () => Cozy.sound('tap') });
      if (mine) { say(`You drew <b>${A.CARD[card].name}</b>.`, true); await flipCard(card, A.CARD[card].text, 1300); } else await linger(seat, 500);
    },
    async spin(a, before, after, seat) {
      const me = match.kind(seat) !== 'computer', value = a.value[0] + a.value[1], won = value === 7 ? null : R.harvestOf(before, value), n = won ? sum(won.from.map((f) => f.n)) : 0, mine = won && match.viewer != null ? sum(won.gain[match.viewer]) : 0;
      say(isYou(seat) ? 'Round and round…' : `${who(seat)} spins…`); explain(''); wheelsPanel(); spinning = true; await Promise.race([wheels.spin({ result: a.value, ...(me ? {} : { time: quick() ? 600 : 2200 }) }), hidden()]); spinning = false; if (document.hidden) wheels.cancel(); sign(after); bump($('sign'));
      if (value === 7) { say('<b>7!</b> The Fox is awake.'); await G.react('seven', { k: before.turn }); if (me) await waking(before.fox); if (after.phase !== 'collect') await stir(after); return; }
      layOut(before, value); const lit = before.hexes.flatMap((h, i) => (h.n === value && i !== before.fox ? [i] : [])), paying = [...new Set(won.from.map((f) => f.hex))], guarded = before.hexes[before.fox].n === value && H[before.fox].verts.some((v) => before.towns[v]);
      say(`<b>${value}!</b> ${won.gain.flatMap((c, i) => (sum(c) ? [`<span class="nb">${who(i)} ${bundle(c)}</span>`] : [])).join(' &nbsp; ') || (won.short.length ? '' : guarded ? 'The Fox sits on it. Nobody gets anything.' : 'Nobody has a home there.')}${won.short.length ? ` The bank is out of ${list(won.short.map((r) => RES[r]))}.` : n && guarded ? ' The Fox guards one land.' : ''}`);
      await G.react(!n ? 'empty' : value === 2 || value === 12 ? 'rare' : n >= 6 || mine >= 3 ? 'big' : 'small', { k: before.turn, lit: n ? paying : lit, value });
      if (!n) { clearReady(); return rest(250); } if (after.phase === 'collect') return; await rest(me ? 250 : 350); await flyHome(!me);
    },
    async collect(a, before, after) { if (spun(before) === 7) return stir(after); layOut(before, spun(before)); await flyHome(); },
    async discard(a, before) { const seat = before.queue[0]; say(`${who(seat)} gave back ${bundle(a.cards)}`); await carry(a.cards, seat, 'bank', { gap: 90, path: 'straight', music: false, onland: () => Cozy.sound('tick') }); quip(seat, ['My poor cards', 'Oh well', 'That stings'], before.turn); await rest(500); },
    async fox(a, before, after, seat) {
      const to = denAt(a.hex), from = denAt(before.fox), hops = Math.max(2, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 150)), n = $('fox'), u = G.unit(); say(`${who(seat)} ${verb(seat, 'send', 'sends')} the Fox away.`); putFox(a.hex); let last = 0;
      await tween(hops * 260, (p) => { const h = Math.min(hops - 0.001, p * hops), k = h % 1; if (Math.floor(h) !== last) { last = Math.floor(h); Cozy.sound('hop'); } n.style.transform = p === 1 ? '' : `translate(${(from[0] - to[0]) * (1 - p) * u}px,${((from[1] - to[1]) * (1 - p) - Math.sin(k * Math.PI) * 46) * u}px) scale(${1 + 0.12 * Math.sin(k * Math.PI)}) rotate(${(k - 0.5) * (to[0] > from[0] ? 14 : -14)}deg)`; });
      Cozy.sound('land'); burst(onScreen(...to), { n: 7, cls: 'dust', far: 60, time: 600 }); tokens.forEach((t, i) => t.classList.toggle('off', i === a.hex)); if (a.from == null) { say(`${who(seat)} moved the Fox. Nobody lost a card.`); return rest(800); }
      const see = match.viewer != null && (match.viewer === seat || match.viewer === a.from); sound('sneak'); rows[a.from].li.classList.add('robbed'); await rest(380); say(`The Fox took ${see ? mini(a.card, 1) : 'a card'} from ${whom(a.from)} for ${whom(seat)}.`, see); quip(a.from, ['Hey!', 'My card!', 'Not again', 'Sly thing'], before.turn);
      await carry(one(a.card), a.from, seat, { hidden: !see, time: 1100, music: false, path: 'sneak' }); rows[a.from].li.classList.remove('robbed'); Cozy.sound('capture'); await rest(isYou(seat) ? 350 : 900);
    },
    async play(a, before, after, seat) {
      say(`${who(seat)} played <b>${A.CARD[a.card].name}</b>.`); await flipCard(a.card, a.card === 'monopoly' ? `“All the ${RES[a.res]}, please!”` : a.card === 'harvest' ? 'Two cards from the bank' : a.card === 'roads' ? 'Two free roads' : 'The Fox has to go', isYou(seat) ? 700 : 1100);
      if (a.card === 'harvest') { say(`${who(seat)} took ${bundle(a.cards)} from the bank.`); await carry(a.cards, 'bank', seat, { gap: 220, time: 800 }); await linger(seat); }
      if (a.card === 'monopoly') { const all = sum(R.others(before, seat).map((o) => before.players[o].res[a.res])); say(all ? `${who(seat)} collected ${mini(a.res, all)} from everyone!` : `Nobody has any ${RES[a.res]}!`); await Promise.all(R.others(before, seat).map((o) => carry(one(a.res, before.players[o].res[a.res]), o, seat, { gap: 110, time: 800 }))); await rest(700); }
      await awards(before, after);
    },
    async bank(a, before, after, seat) { say(`${who(seat)} swapped ${bundle(a.give)} for ${bundle(a.want)} at the bank.`); await carry(a.give, seat, 'bank', { gap: 70, time: 560, music: false }); sound('coin'); nudge($('boats').querySelector('.stall')); await rest(160); await carry(a.want, 'bank', seat, { time: 680 }); await linger(seat); },
    async offer(a, before, after, seat) { clearBubbles(); say(`${who(seat)} ${verb(seat, 'offer', 'offers')} a trade`); offerPanel(seat, a); Cozy.sound('turn'); for (const x of a.said || []) { await rest(260); answerBubble(x.seat, x, before.turn + x.seat); } await rest(isYou(seat) ? 200 : 800); },
    async answer(a, before, after) {
      const seat = before.offer.ask[0]; answerBubble(seat, a, before.turn * 3 + seat + before.offers); await rest(isYou(before.seat) ? 420 : 260); if (after.offer) return; const yes = [...before.offer.said, { seat, yes: a.yes }].find((x) => x.yes);
      if (yes) await swapped(before.seat, yes.seat, before.offer.give, before.offer.want); else { say('Nobody took the offer.'); await rest(isYou(before.seat) ? 1100 : 700); } clearBubbles();
    },
    async deal(a, before, after, seat) { const x = before.offer.said.find((s) => s.seat === a.seat); await swapped(seat, a.seat, x?.give || before.offer.give, x?.want || before.offer.want); clearBubbles(); },
    async cancel() { say('No trade this time.'); clearBubbles(); await rest(400); },
    async end(a, before, after) { if (match.kind(after.seat) !== 'human') return; sound('turn'); if (isYou(after.seat)) await G.banner('Your turn', { cls: 'turn', time: 800 }); },
  };
  /** What a 7 leads to, once it has sunk in. */
  const stir = async (after) => { if (!after.queue.length) return; say(`More than 7 cards: ${list(after.queue.map(whom))} ${after.queue.length > 1 || isYou(after.queue[0]) ? 'give' : 'gives'} back half.`); await rest(850); };

  /* ---------- the game ---------- */
  const roll = () => Cozy.randomInt(2 ** 30) / 2 ** 30;
  match = Cozy.match({
    id: 'honeycomb-isle', title: 'Honeycomb Isle', rules: R, secret: true, howTo: W.rulebook(),
    get pace() { const p = match?.start ? match.state.phase : ''; return p === 'answer' ? 220 : p === 'choose' ? 300 : p.startsWith('setup') ? 300 : p === 'collect' ? 250 : 420; },
    setup: {
      counts: [3, 4], seats: { 3: ['red', 'blue', 'yellow'], 4: ['red', 'blue', 'yellow', 'purple'] },
      options: [
        { id: 'target', label: 'Points to win', value: 10, choices: [{ value: 8, label: '8, short' }, { value: 10, label: '10' }, { value: 12, label: '12, long' }] },
        { id: 'board', label: 'Island', value: 'random', choices: [{ value: 'random', label: 'Random' }, { value: 'balanced', label: 'Balanced' }] },
        { id: 'fox', label: 'Fox', value: 'classic', choices: [{ value: 'classic', label: 'Classic' }, { value: 'friendly', label: 'Spares players with 2 points' }] },
      ],
    },
    begin(m) {
      T = null; moves = []; showing = spinning = false; settleDown(false); popup?.close(); closeTip(); G.sky.replaceChildren(); wheels.cancel(); paint(m.state); buildRows(); handCards = []; $('hand').className = 'hand'; delete panelEl.dataset.view; delete $('steps').dataset.key; explain(''); say(''); wheelsPanel();
      tray.classList.toggle('fresh', !m.done); setTimeout(() => tray.classList.remove('fresh'), 2200);
    },
    draw(state) {
      state.towns.forEach((t, v) => putTown(v, t)); state.roads.forEach((p, e) => putRoad(e, p)); if (!showing) $('fox').style.transform = ''; putFox(state.fox); tokens.forEach((t, i) => t.classList.toggle('off', i === state.fox)); G.smoke(state.towns); sign(state); crumbs(state);
      drawRows(state); drawHand(state); drawStory(); if (!state.offer) clearBubbles(state.phase === 'collect' ? 'no' : undefined); if (state.phase === 'collect') layOut(state, spun(state)); else if (readyKey) clearReady();
      boats.forEach((b, i) => { const e = E[map.harbors[i]], t = state.towns[e.a] || state.towns[e.b]; b.classList.toggle('mine', !!t && t.p === match.viewer); });
      if ($('status').dataset.secret != null && $('status').dataset.secret !== String(match.viewer)) say(''); popup?.refresh(); // nothing private stays on a screen that changes hands
      if (state.phase === 'over') { clearSpots(); explain(''); wheelsPanel(); }
    },
    async show(action, before, after) {
      settleDown(false); G.fresh(); explain(''); if (action.type === 'spin' && match.kind(before.seat) === 'human') unmark(); wheels.all.forEach((w) => { if (action.type !== 'spin') w.el.classList.remove('ready'); });
      if (panelEl.dataset.view !== 'wheels' && !(before.phase === 'main' && isYou(before.seat) && panelEl.dataset.view !== 'place') && !before.offer) wheelsPanel();
      moves[match.done] = action; showing = true; try { await shows[action.type](action, before, after, before.seat); if (after.phase === 'over') { G.fresh(); await finale(after); } } finally { showing = spinning = false; }
    },
    ask(state, seat, { signal }) {
      settleDown(false); popup?.close(); closeTip();
      return new Promise((done) => {
        const t = (T = { state, seat, signal, done, phase: state.phase, view: '' }); signal.addEventListener('abort', () => { if (T === t) { T = null; clearSpots(); wheels.cancel(); } }, { once: true });
        const you = isYou(seat) ? '' : `${who(seat)}: `, second = state.step >= state.players.length, n = Math.floor(sum(state.players[seat].res) / 2);
        ({
          'setup-town': () => placePanel('town', { fixed: true, text: `${you}${you ? 'place' : 'Place'} your ${second ? 'second' : 'first'} settlement`, note: second ? 'It brings 1 card from each land around it, right away.' : 'More dots under a number means more cards. Different lands let you build more.' }),
          'setup-road': () => placePanel('road', { fixed: true, text: `${you}${you ? 'add' : 'Add'} a road beside it`, note: 'Your next settlement goes at least two paths away, so point the road at a good corner.' }),
          spin: spinPanel, collect: collectPanel, main: buildPanel, fox: foxPanel, choose: choosePanel,
          free: () => placePanel('road', { fixed: true, text: `${plural(state.free, 'free road')} to place`, note: 'These cost nothing.' }),
          discard: () => pickPanel({ n, max: state.players[seat].res, text: 'Choose cards to give back:', verb: 'Give back', about: 'fox', why: (c) => (sum(c) === n ? W.keep(state, seat, c) : `You hold ${sum(state.players[seat].res)}, more than 7, so half goes to the bank.`), help: () => IsleAI.think(state, seat, 'hard', roll).cards, go: (cards) => act({ type: 'discard', cards }) }),
          answer: () => { if (R.has(state.players[seat].res, state.offer.want)) { sound('turn'); answerPanel(); } else act({ type: 'answer', yes: false }); }, // nothing to decide without the cards
        })[state.phase]();
      });
    },
    async think(state, seat, { signal }) {
      const here = match.locals(), ask = R.others(state, seat).filter((o) => here.length < 2 || !here.includes(o));
      if (state.phase === 'choose' && state.offer.aloud.some((o) => R.has(state.players[o].res, state.offer.want))) { // one question for the whole sofa
        for (;;) {
          const { give, want, aloud } = state.offer, o = await Cozy.dialog({ title: `${name(seat)} wants to trade`, closable: false, stack: true, signal, body: `<p class="exchange">Give ${bundle(want)} ${A.ui.trade} get ${bundle(give)}</p>`, actions: [...aloud.map((i) => ({ label: `${name(i)} takes it`, value: i, color: match.players[i].color })), { label: 'Nobody', value: -1, primary: true }] });
          if (signal.aborted) return new Promise(() => {}); if (o < 0) break; if (R.has(state.players[o].res, want)) return { type: 'deal', seat: o }; Cozy.toast(`${name(o)} does not have that`);
        }
      }
      return IsleAI.think(state, seat, match.setup.level, roll, ask);
    },
    wait(state, seat) {
      T = null; settleDown(false); clearSpots(); explain(''); if (state.offer ? panelEl.dataset.view !== 'offer' : panelEl.dataset.view !== 'wheels') state.offer ? offerPanel(state.seat, state.offer) : wheelsPanel(); const online = match.kind(seat) === 'online', n = who(seat);
      if (state.phase === 'answer') { if (online) say(`Waiting for ${n} to answer`); return; } if (state.phase === 'main' && !online) return; // the last thing that happened stays readable
      if (online) say(state.phase === 'collect' ? `<b>${spun(state)}!</b> ${n} can collect now` : `Waiting for ${n}`); else if (state.phase === 'spin' || state.phase.startsWith('setup')) say(state.phase === 'spin' ? `${n}'s turn` : `${n} is choosing a place`);
    },
    result(state) {
      const seat = state.winner, you = isYou(seat), n = (f) => state.towns.filter((t) => t && f(t)).length, order = state.players.map((_, i) => i).sort((a, b) => R.total(state, b) - R.total(state, a)), seen = Array(13).fill(0); match.states.forEach((s, i) => { if (i && moveAt(i - 1)?.type === 'spin') seen[spun(s)]++; });
      const most = Math.max(1, ...seen), head = [['town', 'Settlements'], ['city', 'Cities'], ['path', 'Longest road'], ['ranger', 'Most Rangers']]; say(`${who(seat)} ${you ? 'win' : 'wins'}!`);
      return {
        title: you ? 'You win!' : `${name(seat)} wins!`, hex: hexOf(seat), cheer: match.kind(seat) !== 'computer',
        body: `<table class="podium"><thead><tr><th></th>${head.map(([k, t]) => `<th title="${t}" aria-label="${t}">${A.ui[k]}</th>`).join('')}<th title="Honey Pots" aria-label="Honey Pots">${A.face('point')}</th><th>Points</th></tr></thead><tbody>${order.map((i) => `<tr class="${i === seat ? 'top' : ''}"><td>${Cozy.token(match.players[i].color).outerHTML}${esc(name(i))}</td><td>${n((t) => t.p === i && !t.city) || ''}</td><td>${n((t) => t.p === i && t.city) * 2 || ''}</td><td>${state.longest === i ? 2 : ''}</td><td>${state.guard === i ? 2 : ''}</td><td>${R.total(state, i) - R.points(state, i) || ''}</td><td>${R.total(state, i)}</td></tr>`).join('')}</tbody></table>
          <h3>What the wheels gave</h3><div class="spinchart" role="img" aria-label="${seen.map((c, v) => (v > 1 ? `${v}: ${c}` : '')).filter(Boolean).join(', ')}">${seen.map((c, v) => (v > 1 ? `<div class="${v === 7 ? 'red' : ''}">${c || ''}<i style="height:${(c / most) * 42}px"></i>${v}</div>` : '')).join('')}</div>`,
      };
    },
  });
  W.use(match); match.bar.querySelector('[aria-label="Settings"]').addEventListener('click', addSettings);
  match.boot(); window.match = match; // for tests
})();
