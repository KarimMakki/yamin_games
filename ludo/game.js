/* Ludo: the board, input and animation. The rules are in rules.js, the sentences in words.js, sounds and sparks in fx.js. */
(() => {
  'use strict';
  const R = LudoRules, W = LudoWords, A = LudoArt, FX = LudoFX, { YARD, HOME, LAST_SHARED } = R, { el } = Cozy;
  const $ = (id) => document.getElementById(id), grid = $('grid'), still = FX.still, mouse = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const quick = () => Cozy.settings.speed === 'quick', mix = (a, b, t) => a + (b - a) * t, wrap = (i, n) => ((i % n) + n) % n;

  /* ---------- two switches of this game, also shown in the shared Settings popup ---------- */
  const prefs = Object.assign({ explain: true, auto: false }, Cozy.store.get('ludo:prefs', {}));
  const setPref = (k, v) => { prefs[k] = v; Cozy.store.set('ludo:prefs', prefs); document.body.classList.toggle('plain', !prefs.explain); };
  setPref('explain', prefs.explain);
  const switches = () => [['auto', 'Move by itself when only one move is possible'], ['explain', 'Explain every move']].map(([k, label]) =>
    el('fieldset', { class: 'field' }, el('legend', {}, label), Cozy.seg([{ value: true, label: 'On' }, { value: false, label: 'Off' }], prefs[k], (v) => setPref(k, v), label)));

  /* ---------- time: every wait and movement of one action can be skipped with a tap ---------- */
  let game = 0, busy = false, rushing = false; const waiting = new Set();
  const rush = () => { rushing = true; wheel.skip?.(); [...waiting].forEach((f) => f()); };
  /** Both never resolve once a new game has started, so an old animation simply stops. */
  const sleep = (time) => new Promise((done) => {
    const mine = game; if (rushing) return done();
    const end = () => { clearTimeout(id); waiting.delete(end); if (mine === game) done(); }, id = setTimeout(end, Cozy.ms(time)); waiting.add(end);
  });
  const glide = (time, frame) => new Promise((done) => {
    const mine = game, total = Cozy.ms(time); let t0;
    const next = (now) => { if (mine !== game) return; t0 ??= now; const t = rushing ? 1 : Math.min(1, (now - t0) / total); frame(t); t < 1 ? requestAnimationFrame(next) : done(); };
    rushing ? (frame(1), done()) : requestAnimationFrame(next);
  });

  /* ---------- the message, its explanation and the rule behind the "?" ---------- */
  let topics = ['turn'];
  const say = (text) => { if ($('status').textContent !== text) $('status').textContent = text; };
  const note = (text = '', topic) => { topics = topic ? [topic] : ['turn']; $('talk').replaceChildren(...(text ? [el('p', { class: 'note' }, text)] : [])); };
  const openRule = (list) => {
    Cozy.sound('tap'); closeTip();
    const known = [...new Set(list)].map((k) => W.RULE[k]);
    Cozy.dialog({ title: known.length > 1 ? 'What this means' : known[0][0], actions: [{ label: 'Got it', value: null, primary: true }],
      body: el('div', {}, known.map(([title, text]) => [known.length > 1 ? el('h3', {}, title) : null, el('p', {}, text)]).flat(), el('div', { class: 'switches' }, switches())) }).then(() => choosing?.render());
  };
  $('why').addEventListener('click', () => openRule(topics));

  /* ---------- pieces ---------- */
  let P = [], glow = [], pets = [], list, count = 4;
  /** x, y: top left in squares. k: size. lift: height above the board. The rest bends the body. */
  const put = (p, to) => {
    Object.assign(p, to); const l = still ? 0 : p.lift;
    p.el.style.transform = `translate(${(p.x * 100).toFixed(2)}%,${(p.y * 100).toFixed(2)}%) scale(${p.k.toFixed(3)})`;
    p.body.style.transform = still ? '' : `translateY(${(-l * 100).toFixed(1)}%) rotate(${p.rot.toFixed(1)}deg) scale(${p.sx.toFixed(3)},${p.sy.toFixed(3)})`;
    p.shade.style.transform = `scale(${(1 - Math.min(0.6, l * 0.35)).toFixed(3)})`;
    const z = p.top ? 600 : 20 + Math.round(p.y * 20 + p.x); if (z !== p.z) p.el.style.zIndex = p.z = z;
  };
  const CALM = { lift: 0, rot: 0, sx: 1, sy: 1, top: false };
  const face = (p, mood) => { if (p.mood !== mood) { if (p.mood) p.el.classList.remove('m-' + p.mood); p.el.classList.add('m-' + mood); p.mood = mood; } };
  const restFace = (s, seat, i) => (s.pos[seat][i] === YARD ? 'asleep' : s.pos[seat][i] === HOME ? 'happy' : 'awake');
  /** A face that lasts a little longer than the animation. */
  const pull = (p, mood, time) => { face(p, mood); clearTimeout(p.timer); p.held = true; p.timer = setTimeout(() => { p.held = false; const s = match.state; if (P[p.seat]?.[p.i] === p) face(p, restFace(s, p.seat, p.i)); }, Cozy.ms(time)); };
  const makePiece = (player, corner, seat, i) => {
    const node = el('button', { type: 'button', class: 'piece', tabindex: -1, style: `--c:${A.HEX[corner]}`, html: `<i class="shade"></i><i class="ring"></i><span class="body"><span class="figure">${A.person(player.color)}</span></span><b class="mark"></b><b class="many"></b>` });
    const p = { el: node, seat, i, body: node.querySelector('.body'), figure: node.querySelector('.figure'), shade: node.querySelector('.shade'), mark: node.querySelector('.mark'), many: node.querySelector('.many'), x: 0, y: 0, k: 1, ...CALM, poked: 0 };
    node.style.setProperty('--wait', `${-((seat * 1.3 + i * 0.7) % 3).toFixed(2)}s`); return p;
  };
  // where 1 to 4 share a square: [x, y, size]
  const SHARE = [[[0, 0, 1]], [[-0.21, 0, 0.8], [0.21, 0, 0.8]], [[-0.25, -0.18, 0.62], [0.25, -0.18, 0.62], [0, 0.16, 0.62]], [[-0.27, -0.2, 0.58], [0.27, -0.2, 0.58], [-0.27, 0.17, 0.58], [0.27, 0.17, 0.58]]];
  /** Resting place of every piece: rest[seat][i] = { x, y, k, many }. More than four on one square stand in colored groups with a count. */
  const layout = (s) => {
    const rest = s.pos.map((ps, seat) => ps.map((p, i) => { const [x, y, k] = A.spot(s.corners[seat], p, i, ps.length); return { x, y, k, many: 0 }; })), here = new Map();
    s.pos.forEach((ps, seat) => ps.forEach((p, i) => { if (p === YARD || p === HOME) return; const sq = R.square(s, seat, p), key = sq < 0 ? `${seat}:${p}` : sq; here.has(key) ? here.get(key).push([seat, i]) : here.set(key, [[seat, i]]); }));
    for (const all of here.values()) {
      const seats = [...new Set(all.map(([seat]) => seat))], crowd = all.length > 4, slots = SHARE[(crowd ? seats.length : all.length) - 1];
      all.forEach(([seat, i], n) => {
        const r = rest[seat][i], mates = all.filter(([o]) => o === seat), m = mates.findIndex(([, j]) => j === i), [dx, dy, k] = slots[crowd ? seats.indexOf(seat) : n];
        r.x += dx + (crowd ? m * 0.06 : 0); r.y += dy; r.k = k; if (crowd && m === mates.length - 1 && mates.length > 1) r.many = mates.length;
      });
    }
    return rest;
  };
  const badge = (p, many) => { p.many.textContent = many ? `×${many}` : ''; };
  const all = () => P.flat();

  /* ---------- moving ---------- */
  const hop = (p, to, time = 215, height = 0.4, turn = 0) => {
    const from = { ...p };
    return glide(time, (t) => {
      const air = Math.sin(Math.PI * t), land = t > 0.86 ? (t - 0.86) / 0.14 : 0, squash = Math.sin(Math.PI * land) * 0.2;
      put(p, { x: mix(from.x, to.x, t), y: mix(from.y, to.y, t), k: mix(from.k, to.k ?? from.k, t), lift: air * height, rot: turn * t, sx: 1 - air * 0.07 + squash, sy: 1 + air * 0.1 - squash });
    });
  };
  const slideTo = (p, to, time = 170) => { const from = { ...p }; badge(p, to.many); return glide(time, (t) => put(p, { x: mix(from.x, to.x, t), y: mix(from.y, to.y, t), k: mix(from.k, to.k, t) })); };
  /** Everybody else makes room. */
  const settle = (rest, but = []) => Promise.all(all().flatMap((p) => { const to = rest[p.seat][p.i]; return but.includes(p) || Math.abs(p.x - to.x) + Math.abs(p.y - to.y) + Math.abs(p.k - to.k) < 0.01 ? [] : [slideTo(p, to)]; }));
  const wiggle = (p, frames, time) => { if (!still) p.figure.animate(frames.map((transform) => ({ transform })), { duration: Cozy.ms(time), easing: 'ease-in-out' }); };
  const DUCK = ['scale(1)', 'scale(1.16,.62)', 'scale(1)'], JOY = ['translateY(0)', 'translateY(-34%)', 'translateY(0)', 'translateY(-20%)', 'translateY(0)'];
  const dot = (p, dy = 0.4) => { const b = grid.getBoundingClientRect(), u = b.width / 15; return { x: b.left + (p.x + 0.5) * u, y: b.top + (p.y + dy) * u, u }; };
  const spark = (p, options) => { const at = dot(p); FX.burst(at, { reach: at.u * 1.9, up: at.u * 0.6, fall: at.u, size: Math.max(9, at.u * 0.36), ...options }); };

  /** A few words above a piece. */
  const bubble = (p, text, time = 1300) => {
    const b = el('div', { class: 'bubble' }, text); grid.append(b); const w = (b.offsetWidth / grid.clientWidth) * 15, h = (b.offsetHeight / grid.clientHeight) * 15, x = Math.min(14.9 - w, Math.max(0.1, p.x + 0.5 - w / 2)), low = p.y - h - 0.35 < 0;
    b.style.left = `${(x / 15) * 100}%`; b.style.top = `${((low ? p.y + 1.15 : p.y - h - 0.35) / 15) * 100}%`; b.style.setProperty('--tip', `${Math.min(90, Math.max(10, ((p.x + 0.5 - x) / w) * 100))}%`); b.classList.toggle('below', low);
    setTimeout(() => b.remove(), Math.max(700, Cozy.ms(time)));
  };
  /** A ring that spreads over a square. */
  const ripple = (x, y, cls = '', time = 520) => { if (still) return; const r = el('i', { class: 'ripple ' + cls, style: `left:${(x / 15) * 100}%;top:${(y / 15) * 100}%` }); grid.append(r); r.animate([{ transform: 'scale(.5)', opacity: 0.9 }, { transform: 'scale(1.7)', opacity: 0 }], { duration: Cozy.ms(time), easing: 'ease-out' }).finished.catch(() => {}).then(() => r.remove()); };

  /* ---------- being captured: a silly way home, always along the track ---------- */
  const OOPS = ['Oops!', 'Beep beep!', 'Sorry, not sorry!', 'My spot now!', 'Excuse me!', 'Coming through!', 'Is this seat taken?'];
  const OUCH = ['Not again!', 'I just got comfy!', 'My tea!', 'Rude!', 'Fine. Nap time.', 'I liked that square!', 'Who saw that?', 'Tell Mum I tried!', 'So close...', 'Wheee! I mean, ouch!', 'My hat!'];
  const GAGS = {
    /** round and round like a top */
    spin: (p, t) => ({ rot: -t * 360 * 6, sx: 0.92, sy: 0.92, lift: 0.1 }),
    /** on its belly, feet in the air */
    belly: (p, t, dir) => ({ rot: dir * (84 + Math.sin(t * 40) * 9), sx: 1, sy: 1.08, lift: -0.12 }),
    /** runs for its life */
    run: (p, t, dir) => ({ rot: dir * 20 + Math.sin(t * 95) * 9, sx: 1, sy: 1 + Math.sin(t * 95) * 0.06, lift: Math.abs(Math.sin(t * 48)) * 0.24 }),
    /** flat as a pancake, floating along */
    pancake: (p, t) => ({ rot: Math.sin(t * 26) * 7, sx: 1.4 + Math.sin(t * 30) * 0.08, sy: 0.27, lift: 0.02 + Math.abs(Math.sin(t * 13)) * 0.12 }),
    /** a rubber ball */
    ball: (p, t) => { const b = Math.abs(Math.sin(t * Math.PI * 5)); return { rot: -t * 720, sx: 1.12 - b * 0.16, sy: 0.84 + b * 0.2, lift: b * 1.25 * (1 - t * 0.5) }; },
  };
  let lastGag = '';
  const sendHome = async (p, before, rest, wait, speak) => {
    const corner = before.corners[p.seat], from = before.pos[p.seat][p.i], names = Object.keys(GAGS).filter((g) => g !== lastGag), gag = (lastGag = FX.pick(names)), move = GAGS[gag];
    const path = [[p.x, p.y]]; for (let s = from - 1; s >= 0; s--) path.push(A.spot(corner, s, 0));
    const nest = rest[p.seat][p.i], time = Math.min(1500, 620 + from * 22), seen = new Set(), k0 = p.k;
    put(p, { top: true }); face(p, 'shock');
    await glide(230, (t) => put(p, { sx: 1 + Math.sin(Math.PI * t) * 0.45, sy: 1 - Math.sin(Math.PI * t) * 0.6 })); await sleep(wait);
    if (path.length > 1) {
      FX.play(gag === 'run' ? 'scurry' : 'whistle', Cozy.ms(time) / 1000); let puff = 0;
      await glide(time, (t) => {
        const e = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2, at = e * (path.length - 1), n = Math.min(path.length - 2, Math.floor(at)), a = path[n], b = path[n + 1], f = at - n, dir = b[0] < a[0] ? -1 : 1;
        put(p, { x: mix(a[0], b[0], f), y: mix(a[1], b[1], f), k: mix(k0, 0.95, Math.min(1, t * 4)), ...move(p, t, dir) });
        for (const o of all()) if (!o.top && !seen.has(o) && Math.abs(o.x - p.x) < 0.7 && Math.abs(o.y - p.y) < 0.7) { seen.add(o); wiggle(o, ['translateY(0)', 'translateY(-55%) rotate(12deg)', 'translateY(0)'], 300); if (o.mood === 'awake') pull(o, 'shock', 600); }
        if (!rushing && t > puff) { puff += 0.13; spark(p, { n: 2, kind: gag === 'run' ? 'drop' : 'puff', reach: 14, up: 4, fall: 6, ms: 500 }); }
      });
    }
    if (gag === 'pancake' && !rushing) { FX.play('boing'); await glide(200, (t) => put(p, { sx: mix(1.4, 1, t), sy: mix(0.27, 1, t) + Math.sin(Math.PI * t) * 0.5, rot: 0 })); }
    FX.play('leap'); await hop(p, nest, 420, 1.3, p.x < nest.x ? 360 : -360); put(p, CALM); FX.play('plop'); wiggle(p, DUCK, 260);
    pull(p, 'dizzy', 1500); if (speak && !rushing) bubble(p, FX.pick(OUCH), 1250);
  };
  const capture = async (mover, victims, before, rest) => {
    FX.play('bonk'); spark(mover, { n: 12, colors: ['#ffe07a', '#fff', '#f4b53f'] }); pull(mover, 'happy', 1500);
    if (!still && !rushing) { const at = dot(mover, -0.4), b = el('b', { class: 'bonk', style: `left:${Math.min(innerWidth - 75, Math.max(75, at.x))}px;top:${at.y}px` }, FX.pick(['BONK!', 'BOP!', 'SPLAT!', 'BOINK!'])); FX.layer.append(b); setTimeout(() => b.remove(), Cozy.ms(700)); grid.animate([0, -5, 5, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 280 }); }
    if (Math.random() < 0.5) setTimeout(() => { if (busy && !rushing) bubble(mover, FX.pick(OOPS), 900); }, Cozy.ms(250));
    await Promise.all(victims.map((v, i) => sendHome(v, before, rest, i * 150, !i)));
  };

  /* ---------- the other special moments ---------- */
  const leaveYard = async (p, to) => {
    face(p, 'happy'); put(p, { top: true });
    await glide(260, (t) => put(p, { sx: 1 + t * 0.22, sy: 1 - t * 0.34, rot: Math.sin(t * 30) * 4 })); // crouch
    FX.play('leap'); await hop(p, to, 560, 2.3, p.x < to.x ? 360 : -360); put(p, CALM);
    FX.play('out'); ripple(to.x, to.y, 'color', 600); spark(p, { n: 14, kind: ['strip', 'dot'], colors: [A.HEX[match.state.corners[p.seat]], '#fff1d6', '#f4b53f'] }); wiggle(p, JOY, 480); await sleep(320);
  };
  const arriveHome = async (p, seat, rest) => {
    const mid = { x: 7, y: 6.85, k: 1 }; put(p, { top: true }); face(p, 'happy');
    FX.play('home'); lamp.classList.add('lit');
    await glide(760, (t) => put(p, { x: mid.x, y: mid.y, lift: Math.sin(Math.PI * t) * 1.1, k: 1 + Math.sin(Math.PI * t) * 0.7, rot: 720 * (1 - (1 - t) ** 2), sx: 1, sy: 1 }));
    ripple(7, 7, 'gold', 700); spark(p, { n: 20, reach: 90, colors: [p.el.style.getPropertyValue('--c'), '#ffe07a', '#fff1d6'] });
    await sleep(200); await hop(p, rest[seat][p.i], 330, 0.8); put(p, CALM); lamp.classList.remove('lit');
  };
  const dance = async (seat, winner) => {
    FX.play('win'); all().forEach((p) => { if (p.seat !== seat && winner) wiggle(p, JOY, 700); });
    for (let round = 0; round < (winner ? 3 : 1); round++) { P[seat].forEach((p, i) => { if (!still) p.figure.animate([{ transform: 'none' }, { transform: 'translateY(-75%) rotate(180deg)' }, { transform: 'rotate(360deg)' }], { duration: Cozy.ms(420), delay: Cozy.ms(i * 90), easing: 'ease-in-out' }); }); spark(P[seat][round % P[seat].length], { n: 14, kind: ['star', 'strip'], reach: 110 }); await sleep(560); }
  };

  /* ---------- choosing: what can move, where it lands and what that does ---------- */
  let choosing = null;
  const LETTER = 'ABCD', marks = el('div', { class: 'marks' });
  const center = (seat, s, to) => (to === HOME ? [7, 7] : A.spot(s.corners[seat], to, 0));
  /** Shows moves on the board. Used for people, and for a moment before a computer moves. */
  const showMoves = (s, moves, onpick) => {
    clearMoves();
    moves.forEach((c, n) => {
      const [x, y] = center(s.seat, s, c.to), at = `left:${(x / 15) * 100}%;top:${(y / 15) * 100}%;--c:${A.HEX[s.corners[s.seat]]}`, letter = moves.length > 1 && prefs.explain ? LETTER[n] : '';
      c.parts = [];
      if (c.from !== YARD) for (let p = c.from + 1; p < c.to; p++) { const [a, b] = A.spot(s.corners[s.seat], p, 0); c.parts.push(el('i', { class: 'trail', style: `left:${(a / 15) * 100}%;top:${(b / 15) * 100}%;--c:${A.HEX[s.corners[s.seat]]};--n:${p - c.from}` })); }
      c.parts.push(el('i', { class: `goal ${c.words.kind}`, style: at }));
      const flag = el(onpick ? 'button' : 'i', { type: onpick ? 'button' : null, class: 'flag', style: at, 'aria-label': onpick ? `Move ${letter || 'here'}: ${c.words.text}` : null, html: `${letter ? `<b class="letter">${letter}</b>` : ''}${prefs.explain ? A.icon(c.words.kind) : ''}` });
      c.parts.push(flag); marks.append(...c.parts);
      c.pieces.forEach((i, k) => { const p = P[s.seat][i]; p.el.classList.add('can'); p.choice = n; p.mark.textContent = k < c.pieces.length - 1 ? '' : letter; if (onpick) { p.el.tabIndex = 0; p.el.setAttribute('aria-label', `Piece ${letter}: ${c.words.text}`); } });
      c.flag = flag;
    });
  };
  const clearMoves = () => { marks.replaceChildren(); all().forEach((p) => { p.el.classList.remove('can', 'hot'); p.choice = null; p.mark.textContent = ''; p.el.tabIndex = -1; p.el.removeAttribute('aria-label'); }); };
  const heat = (n) => { // the move under the finger, the pointer or the focus
    if (!choosing || choosing.hot === n) return; choosing.hot = n; grid.classList.toggle('hot', n != null);
    choosing.moves.forEach((c, i) => { [...c.parts, c.row].forEach((e) => e?.classList.toggle('hot', i === n)); c.pieces.forEach((k) => P[choosing.seat][k].el.classList.toggle('hot', i === n)); });
  };
  const choose = (s, seat, signal) => new Promise((resolve) => {
    const moves = R.choices(s).map((c) => ({ ...c, words: W.move(s, c, names()) }));
    const stop = () => { if (choosing !== me) return; choosing = null; grid.classList.remove('hot'); clearMoves(); note(); };
    const me = (choosing = {
      moves, seat, hot: null, since: performance.now(),
      pick(n, piece) { if (choosing !== me || signal.aborted) return; const c = moves[n]; stop(); closeTip(); Cozy.sound('tap'); resolve(c.pieces.includes(piece) ? piece : c.pieces[0]); },
      render() {
        if (choosing !== me) return; me.hot = null; showMoves(s, moves, true);
        topics = [...new Set([...moves.map((c) => c.words.topic)])];
        const person = Cozy.symbol(match.players[seat].color);
        $('talk').replaceChildren(...moves.map((c, n) => (c.row = el('button', { type: 'button', class: `choice ${c.words.kind}`, onclick: () => me.pick(n), onpointerenter: () => heat(n), onpointerleave: () => heat(null), onfocus: () => heat(n), onblur: () => heat(null) },
          moves.length > 1 ? el('b', { class: 'letter' }, LETTER[n]) : el('span', { class: 'who', style: `--c:${A.HEX[s.corners[seat]]}`, html: person }), el('span', {}, c.words.text), el('span', { html: A.icon(c.words.kind) })))));
      },
    });
    me.render(); signal.addEventListener('abort', stop, { once: true });
    if (keyboard) (prefs.explain ? moves[0].row : P[seat][moves[0].pieces[0]].el).focus({ preventScroll: true });
  });

  /* ---------- looking closer: tap or hover a piece, a square or a player ---------- */
  let tip = null, tipTimer, keyboard = false;
  const names = () => match.players.map((p) => p.name);
  function closeTip() { clearTimeout(tipTimer); tip?.remove(); tip = null; }
  /** x, y: middle of the thing in squares. reach: squares to number 1 to 6. */
  const openTip = ({ x, y, title, text, topic, color, reach = [], hover = false }) => {
    closeTip(); const kids = reach.map(([[a, b], n]) => el('i', { class: 'reach', style: `left:${(a / 15) * 100}%;top:${(b / 15) * 100}%;--c:${color}` }, String(n)));
    const card = el('div', { class: 'tipcard', role: 'status' }, el('b', {}, title), el('span', {}, text), topic ? el('button', { type: 'button', class: 'why', 'aria-label': 'Explain the rule', onclick: () => openRule([topic]) }, '?') : null);
    tip = el('div', { class: 'tip' + (hover ? ' passing' : '') }, kids, card); grid.append(tip);
    const u = grid.clientWidth / 15, w = card.offsetWidth / u, h = card.offsetHeight / u, left = Math.min(14.9 - w, Math.max(0.1, x - w / 2));
    // above or below, wherever it hides fewer numbers and does not leave the board
    const tops = [y - h - 1.05, y + 0.85, y - h - 2.1, y + 1.9].filter((t) => t > 0 && t + h < 15), hides = (t) => reach.filter(([[a, b]]) => a + 1 > left && a < left + w && b + 1 > t && b < t + h).length, top = tops.sort((a, b) => hides(a) - hides(b))[0] ?? 0.1;
    card.style.left = `${(left / 15) * 100}%`; card.style.top = `${(top / 15) * 100}%`;
    if (!hover) tipTimer = setTimeout(closeTip, 9000);
  };
  const lookAtPiece = (p, hover) => {
    const s = match.state, v = s.pos[p.seat][p.i], what = W.piece(s, p.seat, p.i, names()), color = A.HEX[s.corners[p.seat]], reach = [];
    if (v === YARD) reach.push([A.spot(s.corners[p.seat], 0, 0), 6]); else for (let n = 1; n <= 6 && v + n < HOME; n++) reach.push([A.spot(s.corners[p.seat], v + n, 0), n]);
    const blocked = choosing && p.seat === s.seat && p.choice == null ? W.cannot(s, p.seat, p.i, s.value) : '';
    openTip({ x: p.x + 0.5, y: p.y + 0.4, title: `${match.players[p.seat].name}'s piece`, text: blocked || what.text, topic: blocked && v === YARD ? 'six' : blocked && v > LAST_SHARED ? 'exact' : what.topic, color, reach, hover });
  };
  const lookAtPlayer = (seat, corner = match.state.corners[seat]) => { const [x, y] = A.YARDS[corner], s = match.state; openTip({ x: x + 3, y: y + 3, title: match.players[seat].name, text: W.player(s, seat), topic: 'turn', color: A.HEX[corner] }); P[seat].forEach((p, i) => { wiggle(p, JOY, 380 + i * 60); }); FX.play('squeak'); };
  const POKED = ['Hee hee!', 'Hello!', 'That tickles!', 'Boop!', 'Yes?'], SLEEPY = ['Five more minutes...', 'Zzz... a six?', 'Mmm?', 'Shhh.'];
  const poke = (p) => {
    FX.play('squeak'); p.poked++; clearTimeout(p.calm); p.calm = setTimeout(() => (p.poked = 0), 2500);
    if (p.poked >= 5) { p.poked = 0; pull(p, 'dizzy', 1500); wiggle(p, ['rotate(0)', 'rotate(720deg)'], 600); closeTip(); bubble(p, 'Stop poking me!', 1200); return; }
    pull(p, p.mood === 'asleep' ? 'awake' : 'happy', 900); wiggle(p, ['scale(1)', 'scale(1.25,.72)', 'scale(.88,1.18)', 'scale(1.06,.95)', 'scale(1)'], 330);
    if (p.poked === 2) bubble(p, FX.pick(match.state.pos[p.seat][p.i] === YARD ? SLEEPY : POKED), 900);
  };
  const near = (x, y) => all().map((p) => ({ p, d: Math.hypot(p.x + 0.5 - x, p.y + 0.4 - y) / Math.max(0.6, p.k) })).sort((a, b) => a.d - b.d)[0];
  const lookAt = (x, y) => {
    const close = near(x, y); if (close?.d < 0.62) { poke(close.p); if (tip || close.p.poked) lookAtPiece(close.p); return; }
    const cx = Math.floor(x), cy = Math.floor(y), is = ([a, b]) => a === cx && b === cy, sq = A.TRACK.findIndex(is), lane = A.LANE.findIndex((l) => l.some(is)); ripple(cx, cy);
    if (sq >= 0) { FX.play('tap'); openTip({ x: cx + 0.5, y: cy + 0.5, ...W.square(sq) }); return; }
    if (lane >= 0) { FX.play('lane', 5 - Math.round(Math.hypot(cx - 7, cy - 7))); openTip({ x: cx + 0.5, y: cy + 0.5, title: `${Cozy.COLORS[A.NAMES[lane]].name}'s home lane`, text: 'Only this color may walk here, so its pieces are safe for good.', topic: 'lane' }); return; }
    if (cx > 5 && cx < 9) { FX.play('safe'); lamp.classList.add('lit'); setTimeout(() => lamp.classList.remove('lit'), 900); openTip({ x: 7.5, y: 7.5, title: 'Home', text: 'Bring every piece here with the exact number. The first to do so wins.', topic: 'home' }); return; }
    const corner = A.YARDS.findIndex(([a, b]) => x >= a && x < a + 6 && y >= b && y < b + 6), seat = match.state.corners.indexOf(corner); if (corner < 0) return;
    if (seat >= 0) return lookAtPlayer(seat); const pet = pets.find((e) => e.corner === corner); FX.play('purr'); pet.el.classList.add('pet'); setTimeout(() => pet.el.classList.remove('pet'), 1100); bubble({ x: A.YARDS[corner][0] + 2.5, y: A.YARDS[corner][1] + 2.2 }, FX.pick(['Purrrr', 'Mrow?', 'Prrrt.', '...zzz']), 1000);
  };
  const where = (e) => { const b = grid.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * 15, ((e.clientY - b.top) / b.height) * 15]; };
  /** The possible move closest to a point, or null. Pieces that cannot move only win when clearly closer. */
  const moveAt = (x, y) => {
    if (!choosing) return null; let best = null;
    choosing.moves.forEach((c, n) => { const [a, b] = center(choosing.seat, match.state, c.to), tries = [[Math.hypot(a + 0.5 - x, b + 0.45 - y) + (all().some((p) => p.choice != null && p.choice !== n && Math.abs(p.x - a) < 0.4 && Math.abs(p.y - b) < 0.4) ? 0.45 : 0), c.pieces[0]], // where another movable piece stands, that piece wins
      ...c.pieces.map((i) => { const p = P[choosing.seat][i]; return [Math.hypot(p.x + 0.5 - x, p.y + 0.4 - y), i]; })]; for (const [d, piece] of tries) if (d < 0.95 && (!best || d < best.d)) best = { d, n, piece }; });
    const other = near(x, y); return best && !(other && other.p.choice == null && other.d < best.d - 0.3) ? best : null;
  };

  // a tap while something moves skips it, and must not press whatever comes next
  let swallow = 0;
  document.addEventListener('pointerdown', (e) => { keyboard = false; if (!e.target.closest('.tip')) closeTip(); if (busy && e.target.closest('.table') && !e.target.closest('.why,.peek')) { swallow = performance.now(); rush(); } }, true);
  document.addEventListener('click', (e) => { if (e.detail && swallow && performance.now() - swallow < 700 && e.target.closest('.table')) { e.stopPropagation(); e.preventDefault(); } swallow = 0; }, true);
  document.addEventListener('keydown', (e) => {
    keyboard = true; if (e.key === 'Escape') closeTip(); if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (busy && (e.key === ' ' || e.key === 'Enter') && !e.target.closest('.topbar,.why,.peek')) { e.preventDefault(); rush(); return; }
    const n = LETTER.indexOf(e.key.toUpperCase()); if (choosing && n >= 0 && e.key.length === 1 && choosing.moves[n]) choosing.pick(n);
    else if (e.key === ' ' && e.target === document.body && wheel.onpress) { e.preventDefault(); wheel.el.click(); }
  });
  grid.addEventListener('click', (e) => {
    if (!match.state || e.target.closest('.tip') || busy) return;
    if (!e.detail) { const p = all().find((q) => q.el === e.target.closest('.piece')), n = p ? p.choice : choosing?.moves.findIndex((c) => c.flag === e.target.closest('.flag')); if (choosing && n >= 0 && n != null) choosing.pick(n, p?.i); return; } // keyboard
    const [x, y] = where(e), m = moveAt(x, y); if (m) { if (performance.now() - choosing.since > Cozy.ms(180)) choosing.pick(m.n, m.piece); return; } lookAt(x, y);
  });
  let hoverTimer, over, lastLook = 0;
  if (mouse) {
    grid.addEventListener('pointermove', (e) => {
      if (!match.state) return; const [x, y] = where(e), now = performance.now(), m = busy ? null : moveAt(x, y); heat(m?.n ?? null); grid.style.cursor = m ? 'pointer' : '';
      if (!still && now - lastLook > 90) { lastLook = now; for (const p of all()) if (p.mood === 'awake') { const dx = x - p.x - 0.5, dy = y - p.y - 0.3, d = Math.max(1, Math.hypot(dx, dy)); p.el.style.setProperty('--lx', `${((dx / d) * 2.4).toFixed(1)}px`); p.el.style.setProperty('--ly', `${((dy / d) * 3).toFixed(1)}px`); } }
      const close = near(x, y), p = close?.d < 0.55 ? close.p : null; if (p === over) return; over?.el.classList.remove('over'); over = p; clearTimeout(hoverTimer); if (tip?.classList.contains('passing')) closeTip();
      if (p) { p.el.classList.add('over'); if (p.choice == null || !choosing) hoverTimer = setTimeout(() => { if (over === p && !busy && !tip && !document.querySelector('dialog[open]')) lookAtPiece(p, true); }, 550); }
    });
    grid.addEventListener('pointerleave', () => { heat(null); over?.el.classList.remove('over'); over = null; clearTimeout(hoverTimer); if (tip?.classList.contains('passing')) closeTip(); });
  }
  grid.addEventListener('focusin', (e) => { if (!choosing) return; const p = all().find((q) => q.el === e.target), n = p ? p.choice : choosing.moves.findIndex((c) => c.flag === e.target); if (n >= 0) heat(n); });
  grid.addEventListener('focusout', () => heat(null));

  // small signs of life: somebody blinks, looks around or snores
  if (!still) setInterval(() => {
    if (document.hidden || busy || !P.length) return; const p = FX.pick(all());
    if (p.mood === 'awake') { const turn = Math.random() < 0.4; p.el.classList.add(turn ? 'glance' : 'blink'); setTimeout(() => p.el.classList.remove('blink', 'glance'), turn ? 900 : 150); }
    else if (p.mood === 'asleep') { const z = el('i', { class: 'zzz', style: `left:${((p.x + 0.7) / 15) * 100}%;top:${((p.y - 0.25) / 15) * 100}%` }, 'z'); grid.append(z); setTimeout(() => z.remove(), 2400); }
  }, 900);

  /* ---------- the board on the page ---------- */
  let lamp = el('i', { class: 'lampglow' });
  const build = (m) => {
    const { corners } = m.state; count = m.state.pos[0].length; closeTip();
    pets = [0, 1, 2, 3].filter((c) => !corners.includes(c)).map((corner) => ({ corner, el: el('div', { class: 'cat', style: `left:${((A.YARDS[corner][0] + 1) / 15) * 100}%;top:${((A.YARDS[corner][1] + 1.3) / 15) * 100}%`, html: A.pet(corner) }) }));
    P = m.players.map((p, seat) => Array.from({ length: count }, (_, i) => makePiece(p, corners[seat], seat, i)));
    glow = m.players.map((p, seat) => { const [x, y] = A.YARDS[corners[seat]]; return el('div', { class: 'yard', style: `left:${(x / 15) * 100}%;top:${(y / 15) * 100}%;--c:${A.HEX[corners[seat]]}` }, el('span', { class: y ? 'low' : '' }, p.name)); });
    grid.replaceChildren(el('div', { class: 'ground', html: A.board(corners, count) }), lamp, ...glow, ...pets.map((p) => p.el), marks, ...all().map((p) => p.el));
  };
  const PLACE = ['1st', '2nd', '3rd', '4th'];
  const wheel = new Cozy.Wheel(); $('wheel').append(wheel.el);

  /* ---------- the turns ---------- */
  const mine = (seat) => match.kind(seat) === 'human' && match.locals().length === 1;
  let partied = false, stuckSeen = 0;
  const match = Cozy.match({
    id: 'ludo', title: 'Ludo', rules: R,
    /** Pause before a computer decides: short before a spin, longer before a move, so that you see its number first. */
    get pace() { return match.state?.phase === 'spin' ? 220 : 480; },
    howTo: `<p>Bring all your pieces around the board and into the cottage in the middle before anyone else does.</p>
      <h3>Your turn</h3><p>Spin the wheel. The pieces that can move light up, and so do the squares where they would land. Tap one. If any piece can move, one must.</p>
      <h3>Coming out</h3><p>A piece leaves its yard only with a <b>6</b>. Every 6 gives another spin, but a third 6 in a row does not count and ends your turn.</p>
      <h3>Capturing</h3><p>Land on another color and it goes back to its yard. You spin again. Nobody can be captured on a <b>star</b> or a <b>start square</b>.</p>
      <h3>Getting home</h3><p>After one lap your pieces turn into the lane of their own color, where they are safe. You need the exact number to reach the middle, and then you spin again.</p>
      <h3>Good to know</h3><ul><li>Tap any piece, square or player to learn more about it.</li><li>Tap the board to skip an animation.</li><li>The <b>?</b> next to the message explains what is happening now.</li><li>Keyboard: Space spins, A to D pick a move.</li></ul>
      <h3>Choices for a new game</h3><ul><li><b>2 pieces</b> makes a quick game.</li><li><b>Blocks:</b> two pieces of one color on the same square cannot be passed or captured.</li></ul>`,
    setup: {
      counts: [2, 3, 4], seats: { 2: ['red', 'yellow'], 3: ['red', 'green', 'yellow'], 4: ['red', 'green', 'yellow', 'blue'] },
      options: [
        { id: 'pieces', label: 'Pieces each', value: 4, choices: [{ value: 4, label: '4, classic' }, { value: 2, label: '2, quick game' }] },
        { id: 'blocks', label: 'Two together make a block', value: false, choices: [{ value: false, label: 'No' }, { value: true, label: 'Yes' }] },
      ],
    },

    begin(m) {
      game++; waiting.clear(); busy = rushing = false; choosing = null; partied = false; stuckSeen = 0; grid.classList.remove('hot', 'gloom'); lamp.classList.remove('lit');
      list = Cozy.playerList(m.players); $('players').replaceChildren(list.el);
      [...list.el.children].forEach((row, seat) => { row.removeAttribute('aria-label'); row.append(el('button', { type: 'button', class: 'peek', 'aria-label': `About ${m.players[seat].name}`, onclick: () => { if (!busy) lookAtPlayer(seat); else rush(); } })); });
      wheel.cancel(); note(); build(m);
    },

    draw(s) {
      const seat = R.turn(s), rest = layout(s); clearMoves();
      all().forEach((p) => { const { many, ...to } = rest[p.seat][p.i]; put(p, { ...CALM, ...to }); badge(p, many); if (!p.held) face(p, restFace(s, p.seat, p.i)); });
      glow.forEach((g, i) => g.classList.toggle('on', i === seat)); list.active(seat);
      [...list.el.children].forEach((row, i) => {
        const home = s.pos[i].filter((p) => p === HOME).length, place = s.places.indexOf(i), html = place >= 0 ? `<b class="place">${PLACE[place]}</b>` : `<span class="pips" role="img" aria-label="${home} of ${count} home">${s.pos[i].map((_, k) => `<i class="${k < home ? 'in' : ''}"></i>`).join('')}</span>`, box = row.querySelector('.score');
        if (box.innerHTML !== html) box.innerHTML = html;
      });
    },

    async show(action, s, after, m) {
      busy = true; rushing = false; closeTip();
      const { seat } = s, name = m.players[seat].name, person = m.kind(seat) === 'human', own = P[seat], rest = layout(after);
      if (action.type === 'spin') await showSpin(action.value, s, after, { seat, name, person, own });
      else if (action.type === 'move') await showMove(action.piece, s, after, { seat, name, person, rest });
      else { say(action.go ? 'The race goes on!' : 'That was the game'); note(); await sleep(400); }
      busy = false; rushing = false;
    },

    async ask(s, seat, { signal, match: m }) {
      const name = m.players[seat].name, you = mine(seat);
      if (s.phase === 'more') {
        const winner = m.players[s.places[0]].name, racing = m.players.some((p, i) => !s.places.includes(i) && p.kind !== 'computer');
        say('Play on?'); note();
        const go = await Cozy.dialog({ title: s.places.length === 1 ? `${winner} wins!` : `${name} is home!`, closable: false, signal, body: `<p>${racing ? `Play on for ${['', 'second', 'third'][s.places.length]} place, or stop here?` : 'Only computers are still racing. Let them finish?'}</p>`, actions: [{ label: 'Stop here', value: false }, { label: 'Play on', value: true, primary: true }] });
        return { type: 'more', go: !!go };
      }
      if (s.phase === 'spin') {
        const again = { six: 'A 6 spins again', capture: 'A capture spins again', home: 'Home! Spin again' }[s.again];
        say(again ? `${again}${you ? '' : `, ${name}`}!` : you ? 'Your turn. Spin the wheel!' : `${name}, spin the wheel!`);
        note(W.hopes(s, names()), s.sixes === 2 ? 'third' : s.pos[seat].every((p) => p === YARD) ? 'six' : 'turn'); if (!s.again) Cozy.sound('turn');
        const pressed = wheel.press(signal); if (document.activeElement === document.body && keyboard) wheel.el.focus({ preventScroll: true });
        await pressed; return { type: 'spin', value: Cozy.pick(wheel.values) };
      }
      const moves = R.choices(s), n = moves.length, out = n === 1 && moves[0].from === YARD;
      if (n === 1 && prefs.auto) { say(`${name} moves ${s.value}`); await Cozy.sleep(rushing ? 0 : Cozy.ms(350)); return { type: 'move', piece: moves[0].pieces[0] }; }
      say(out ? `${you ? 'Tap a piece to bring it out!' : `${name}, tap a piece to bring it out!`}` : n === 1 ? `${you ? '' : `${name}, `}${you ? 'One' : 'one'} piece can move ${s.value}. Tap it!` : `${you ? '' : `${name}, `}${you ? 'Pick' : 'pick'} a piece to move ${s.value}`);
      return { type: 'move', piece: await choose(s, seat, signal) };
    },

    think(s, seat, { match: m }) {
      if (s.phase === 'spin') return { type: 'spin', value: Cozy.pick(wheel.values) };
      if (s.phase === 'more') return { type: 'more', go: m.players.some((_, i) => !s.places.includes(i) && m.kind(i) !== 'computer') };
      return { type: 'move', piece: LudoAI.choose(s, m.setup.level, Math.random) };
    },

    wait(s, seat, { match: m }) {
      const { name } = m.players[seat], online = m.kind(seat) === 'online';
      if (s.phase === 'spin') { say(online ? `Waiting for ${name} to spin` : s.again ? `${name} spins again` : `${name}'s turn`); note(); } else say(s.phase === 'more' ? `Waiting for ${name} to decide` : online ? `${name} is choosing a piece for ${s.value}` : `${name} is thinking about ${s.value}`);
    },

    result(s, m) {
      const winner = m.players[s.places[0]], all = m.players.map((p, i) => i).sort((a, b) => (s.places.indexOf(a) + 9) % 9 - (s.places.indexOf(b) + 9) % 9 || s.pos[b].reduce((x, y) => x + y) - s.pos[a].reduce((x, y) => x + y));
      say(`${winner.name} wins!`); note();
      const body = el('div', { class: 'standings' }, all.map((i) => el('div', {}, el('b', {}, s.places.includes(i) ? PLACE[s.places.indexOf(i)] : ''), Cozy.token(m.players[i].color), el('span', {}, m.players[i].name), el('small', {}, `captured ${s.caught[i]}, was sent back ${s.bumped[i]}`))));
      return { title: `${winner.name} wins!`, body, hex: Cozy.COLORS[winner.color].hex, cheer: !partied && m.kind(s.places[0]) !== 'computer' };
    },
  });

  const LINE = { 1: ['Just a tiny 1', 'A wee little 1', 'One. Well, it is a start'], 2: ['A bouncy 2', 'Two little skips'], 3: ['A swinging 3', 'One, two, three!'], 4: ['A sturdy 4', 'Four, marching on'], 5: ['High five!', 'A lovely 5'], 6: ['A 6! Hooray!', 'Six! Wonderful!', 'A glorious 6!'] };
  async function showSpin(value, s, after, { seat, name, person, own }) {
    const third = value === 6 && s.sixes === 2, six = value === 6; say(`${name} is spinning`); note();
    if (s.sixes === 2) { say(person ? 'Please, not another 6...' : `${name} has had two 6s...`); own.forEach((p) => p.mood === 'awake' && face(p, 'shock')); }
    await wheel.spin({ result: value, time: person || quick() ? undefined : 2200 });
    const figures = own.map((p) => p.figure);
    if (!rushing || third) FX.react(value, { wheel: wheel.el, figures, ground: grid, nth: s.sixes + 1, volume: person ? 1 : 0.55 });
    if (third) {
      say('Three 6s in a row! Too many.'); note(`The third 6 does not count. ${name}'s turn is over.`, 'third');
      const [x, y] = A.YARDS[s.corners[seat]]; const cloud = el('div', { class: 'cloud', style: `left:${((x + 1.2) / 15) * 100}%;top:${((y + 0.3) / 15) * 100}%`, html: '<svg viewBox="0 0 120 90" aria-hidden="true"><g class="rain" stroke="#8cc7e8" stroke-width="4" stroke-linecap="round"><path d="M32 58v12M50 62v12M68 58v12M86 62v12"/></g><path d="M26 56a20 20 0 0 1 2-39 27 27 0 0 1 50-4 22 22 0 0 1 20 43z" fill="#8d97a0" stroke="#3d2216" stroke-width="4" stroke-linejoin="round"/></svg>' });
      grid.classList.add('gloom'); grid.append(cloud); own.forEach((p) => pull(p, 'sad', 1900)); await sleep(1650); cloud.remove(); grid.classList.remove('gloom'); return;
    }
    if (six) { own.forEach((p) => { if (s.pos[seat][p.i] !== HOME) pull(p, 'happy', 900); }); }
    if (after.phase === 'move') { say(six && s.sixes === 1 ? `Another 6 for ${name}!` : person ? FX.pick(LINE[value]) : `${name} has ${value}`); await sleep(six ? 620 : person ? 380 : 260); stuckSeen = 0; return; }
    const why = W.stuck(s, value), last = R.turn(after) !== seat; say(`${name} has ${value}, but nothing can move`); note(`${why}.${last ? '' : ' The 6 still gives another spin.'}`, why.startsWith('A block') ? 'block' : why.startsWith('Too') ? 'exact' : 'six');
    stuckSeen++; await sleep(stuckSeen > 3 && !person ? 620 : 1000); // the long wait for a first 6 should not drag
  }
  async function showMove(piece, s, after, { seat, name, person, rest }) {
    const p = P[seat][piece], choice = R.choices(s).find((c) => c.pieces.includes(piece)), { from, to, captures } = choice, words = W.move(s, choice, names()), corner = s.corners[seat];
    clearTimeout(p.timer); p.held = false; badge(p, 0);
    say(from === YARD ? `${name} brings a piece out` : `${name} moves ${s.value}`); note(words.text.replace(/([^!])$/, '$1.'), words.topic);
    if (!person) { showMoves(s, [{ ...choice, pieces: [piece], words }], false); await sleep(430); clearMoves(); }
    const last = rest[seat][piece];
    if (from === YARD) { const others = settle(rest, [p]); await leaveYard(p, last); await others; return; }
    face(p, 'awake'); put(p, { top: true });
    for (let n = from + 1; n <= to; n++) {
      const [x, y] = A.spot(corner, n, piece), end = n === to, there = all().filter((o) => o !== p && Math.abs(o.x - x) < 0.5 && Math.abs(o.y - y) < 0.5 && s.pos[o.seat][o.i] !== YARD);
      if (n === HOME) { await hop(p, { x: 7, y: 6.85, k: 1 }, 260, 0.7); break; }
      const room = end && !captures.length ? settle(rest, [p]) : null;
      await hop(p, end ? last : { x, y, k: 1 }, 215, there.length ? 0.75 : 0.42); await room;
      if (!rushing || end) FX.play(n > LAST_SHARED ? 'lane' : 'step', n > LAST_SHARED ? n - 51 : n - from);
      if (there.length && !(end && captures.length)) there.forEach((o) => wiggle(o, DUCK, 240)); if (n === 51 && !rushing) { ripple(x, y, 'color'); spark(p, { n: 5, kind: 'dot', colors: ['#fff1d6', '#ffe07a'] }); }
    }
    put(p, { top: false });
    if (captures.length) { await capture(p, captures.map((c) => P[c.seat][c.piece]), s, rest); await settle(rest, []); }
    else if (to === HOME) { await arriveHome(p, seat, rest); if (after.places.length > s.places.length) { const first = !s.places.length; say(first ? `${name} brings the last piece home and wins!` : `${name} finishes ${PLACE[s.places.length]}!`); await dance(seat, first); if (after.phase === 'more' && person && first) { partied = true; Cozy.celebrate(A.HEX[corner]); } } }
    else if (words.kind === 'safe') { FX.play('safe'); ripple(last.x, last.y, 'gold', 640); pull(p, 'happy', 900); if (!still && !rushing) { const dome = el('i', { class: 'dome', style: `left:${(A.spot(corner, to, 0)[0] / 15) * 100}%;top:${(A.spot(corner, to, 0)[1] / 15) * 100}%` }); grid.append(dome); setTimeout(() => dome.remove(), Cozy.ms(750)); } await sleep(260); }
    else await sleep(person ? 60 : 160);
  }

  document.querySelector('.topbar [aria-label="Settings"]').addEventListener('click', () => { document.querySelector('dialog[open] .field')?.parentNode.append(...switches()); document.querySelector('dialog[open]').addEventListener('close', () => choosing?.render()); });
  window.match = match; // for tests
  match.boot();
})();
