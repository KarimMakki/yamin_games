/* Chinese Checkers: drawing, input and animation. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), { el } = Cozy, rules = StarRules, { HOLES, POINTS, TURNED, opposite } = rules, { VIEW, picture, plate, tri, edge, sound } = StarArt;
  const star = $('star'), under = $('under'), over = $('over'), sparks = $('sparks'), cells = $('cells');
  const hex = (color) => Cozy.COLORS[color].hex, calm = () => Cozy.reducedMotion(), f = (v) => +v.toFixed(3);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`, nth = (n) => ['1st', '2nd', '3rd', '4th', '5th', '6th'][n];
  const esc = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const box = `${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`;
  for (const s of [$('plate'), under, over]) s.setAttribute('viewBox', box);
  $('plate').innerHTML = plate();
  under.innerHTML = '<g id="goals"></g><g id="last"></g><g id="spots"></g><g id="rings"></g>'; over.innerHTML = '<g id="route"></g><g id="marks"></g>';
  $('undo').innerHTML = Cozy.icon('undo') + 'Undo'; $('hint').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21.5h4M12 2.5a6.5 6.5 0 0 0-4 11.6c.7.6 1 1.2 1 2h6c0-.8.3-1.4 1-2a6.5 6.5 0 0 0-4-11.6z"/></svg>Hint';

  /* ---------- where things are. The star turns so that the player at this device sits at the bottom. ---------- */
  let match, view = HOLES.map((_, i) => i), turned = -1, marbles = [], rows = [], run = 0, dealt = null;
  const X = (h) => HOLES[view[h]].x, Y = (h) => HOLES[view[h]].y;
  const spot = (n, h) => { n.style.left = `${((X(h) - VIEW.x) / VIEW.w) * 100}%`; n.style.top = `${((Y(h) - VIEW.y) / VIEW.h) * 100}%`; };
  const buttons = HOLES.map((_, h) => { const b = el('button', { type: 'button', hidden: true, 'data-h': h }); cells.append(b); return b; });
  const turnView = (m) => {
    const home = m.state.home[m.locals()[0] ?? 0], k = (3 - home + 6) % 6; if (k === turned) return false;
    turned = k; view = HOLES.map((_, i) => { for (let t = 0; t < k; t++) i = TURNED[i]; return i; });
    document.querySelectorAll('.inlay').forEach((g) => { const color = rules.COLORS[(+g.dataset.p + 6 - k) % 6], used = m.players.some((p) => p.color === color); g.style.color = used ? `color-mix(in srgb, ${hex(color)} 78%, #f3d9a8)` : `color-mix(in srgb, ${hex(color)} 26%, #dcb27a)`; });
    buttons.forEach((b, h) => spot(b, h)); return true;
  };
  const point = (p) => (p + turned) % 6; // a point of the star, as seen on this screen
  const WHERE = ['at the top', 'at the upper right', 'at the lower right', 'at the bottom', 'at the lower left', 'at the upper left'];

  /* ---------- time: every wait and movement can be skipped with a tap ---------- */
  let skipping = false, moving = false; const waits = new Set(), anims = new Set();
  const nap = (ms) => (skipping ? null : new Promise((r) => { const end = () => { clearTimeout(id); waits.delete(end); r(); }, id = setTimeout(end, Cozy.ms(ms)); waits.add(end); }));
  const play = (n, frames, ms, easing = 'ease', extra) => { const a = n.animate(frames, { duration: Math.max(1, skipping ? 1 : Cozy.ms(ms)), easing, ...extra }); anims.add(a); const done = a.finished.catch(() => {}).then(() => anims.delete(a)); return done; };
  const skip = () => { skipping = true; [...waits].forEach((end) => end()); [...anims].forEach((a) => { try { a.finish(); } catch { a.cancel(); } }); };
  const party = (n, frames, ms, delay = 0) => { sparks.append(n); n.animate(frames, { duration: ms, delay, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' }).finished.catch(() => {}).then(() => n.remove()); };

  /* ---------- words ---------- */
  let tipsOn = Cozy.store.get('chinese-checkers:tips', true), topic = 'goal';
  const say = (text) => { if ($('status').textContent !== text) $('status').textContent = text; };
  const tip = (text, about = topic) => { topic = about; if ($('tip').textContent !== text) $('tip').textContent = text; };
  const quiet = () => document.body.classList.toggle('quiet', !tipsOn); quiet();
  /** Something the player should notice even when explanations are off. */
  const notice = (text, about) => { tip(text, about); if (!tipsOn) Cozy.toast(text, 2600); };
  const RULE = {
    goal: ['The goal', '<p>Bring all 10 of your marbles to the point straight across the star. It has a dotted edge in your color. The first player to fill it wins.</p>'],
    move: ['How marbles move', '<p>On your turn, move one marble. Choose one of these:</p><ul><li><b>Step:</b> to an empty hole right next to it.</li><li><b>Hop:</b> over one neighboring marble of any color, into the empty hole straight behind it. If you can hop again from there, you may keep going, in any direction, and stop whenever you like.</li></ul><p>You can\'t step and hop in the same turn. Nobody is ever captured.</p>'],
    full: ['When is a point full?', '<p>You win when the opposite point is completely full and at least one of the marbles in it is yours. The others may belong to a rival.</p><p>That way nobody can block you by leaving a marble at home. So move your own marbles out in good time.</p>'],
    skip: ['Skipped turns', '<p>If none of your marbles can step or hop, your turn is skipped. You can move again as soon as there is room.</p>'],
    path: ['The dotted line', '<p>The dotted line shows the last move, from where the marble started to where it landed. It stays until the next move.</p><p>Tap a player in the list to see that player\'s last move again.</p>'],
    choose: ['Making a move', '<p>Tap a marble, then a glowing hole. You see the whole way there first. Tap the hole again, or press the yellow button, to go. With a mouse, pointing shows the way and one click goes.</p><p>Changed your mind? Tap another marble or hole. Undo takes back your last move in games on one screen.</p>'],
    places: ['Playing on', '<p>After somebody wins, the others can race for the next place. Marbles still at home behind a player who has finished may be locked in, so they count as arrived.</p>'],
  };
  $('ask').onclick = () => {
    const [title, text] = RULE[topic], more = topic === 'move' ? '' : RULE.move[1];
    Cozy.sound('tap');
    Cozy.dialog({ title, body: el('div', {}, el('div', { html: text + (more ? `<h3>${RULE.move[0]}</h3>${more}` : '') }), el('h3', {}, 'Explanations'), Cozy.seg([{ value: true, label: 'On' }, { value: false, label: 'Off' }], tipsOn, (v) => { tipsOn = v; Cozy.store.set('chinese-checkers:tips', v); quiet(); }, 'Explanations')), actions: [{ label: 'Got it', value: null, primary: true }] });
  };

  /* ---------- drawing ---------- */
  const place = (n, h, glide) => {
    if (n.at === h && !glide) return;
    const old = n.at; n.at = h; if (h == null) return;
    const from = old == null || !glide ? null : [n.style.left, n.style.top]; spot(n, h);
    if (from && old !== h) n.animate([{ left: from[0], top: from[1] }, { left: n.style.left, top: n.style.top }], { duration: calm() ? 1 : 380, easing: 'cubic-bezier(.3,.7,.3,1)' });
  };
  /** The way of a move. Hops bow a little to the side, so they stay visible next to the marbles they cross. */
  const line = (path) => {
    let d = `M${f(X(path[0]))} ${f(Y(path[0]))}`;
    for (let i = 1; i < path.length; i++) { const [ax, ay, bx, by] = [X(path[i - 1]), Y(path[i - 1]), X(path[i]), Y(path[i])], hop = Math.hypot(bx - ax, by - ay) > 1.5, side = by < ay || (by === ay && bx > ax) ? 1 : -1; d += hop ? `Q${f((ax + bx) / 2 + (by - ay) * 0.42 * side)} ${f((ay + by) / 2 - (bx - ax) * 0.42 * side)} ${f(bx)} ${f(by)}` : `L${f(bx)} ${f(by)}`; }
    return d;
  };
  const drawLast = (last) => {
    if (!last) { $('last').innerHTML = ''; return; }
    const c = hex(match.players[last.seat].color), d = line(last.path), a = last.path[0];
    $('last').innerHTML = `<path class="last" d="${d}" stroke="#fff4d6" stroke-width=".26" opacity=".85"/><path class="last" d="${d}" stroke="${c}" stroke-width=".13" stroke-dasharray=".02 .24"/><circle cx="${f(X(a))}" cy="${f(Y(a))}" r=".3" fill="none" stroke="${c}" stroke-width=".09"/>`;
  };
  const drawGoal = (seat) => {
    if (seat == null || match.state.places.includes(seat)) { $('goals').innerHTML = ''; return; }
    const p = point(opposite(match.state.home[seat])), c = hex(match.players[seat].color);
    $('goals').innerHTML = `<g style="--c:${c}"><path class="goal-glow" d="${edge(p)}"/><path class="goal" d="${edge(p)}"/></g>`;
  };
  const ringAt = (h, cls = 'ring-out') => { if (calm()) return; const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('class', cls); c.setAttribute('cx', X(h)); c.setAttribute('cy', Y(h)); c.setAttribute('r', cls === 'ring-out' ? 0.42 : 0.46); (cls === 'ring-out' ? $('rings') : $('marks')).append(c); setTimeout(() => c.remove(), 1200); };
  const progress = (state, seat) => { const goal = POINTS[opposite(state.home[seat])], tipHole = goal.map((h) => HOLES[h]).sort((a, b) => Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y))[0], far = (h) => Math.max(Math.abs(h.q - tipHole.q), Math.abs(h.r - tipHole.r), Math.abs(h.s - tipHole.s)); return Math.max(0, Math.min(1, 1 - (state.at[seat].reduce((a, h) => a + far(HOLES[h]), 0) - 20) / 120)); };
  const score = (state, seat) => {
    const r = rows[seat], done = state.places.indexOf(seat), n = rules.arrived(state, seat);
    r.score.innerHTML = done >= 0 ? nth(done) : `${n}<small>/10</small>`; r.row.style.setProperty('--p', done >= 0 ? 1 : f(progress(state, seat)));
    r.button.setAttribute('aria-label', `${match.players[seat].name}, ${done >= 0 ? `finished ${nth(done)}` : `${n} of 10 marbles home`}. Show on the board`);
  };
  const active = (seat) => rows.forEach((r, i) => { r.row.classList.toggle('active', i === seat); if (i === seat) r.row.setAttribute('aria-current', 'true'); else r.row.removeAttribute('aria-current'); });

  /* ---------- looking at things ---------- */
  const name = (seat) => match.players[seat].name;
  const isStep = (path) => rules.NEXT[path[0]].includes(path[1]);
  let lookT = 0;
  const lookAt = (seat) => {
    if (!match?.state) return; const s = match.state, done = s.places.indexOf(seat), n = rules.arrived(s, seat);
    Cozy.sound('tap'); marbles[seat].forEach((m, i) => { m.classList.add('show'); if (!calm()) m.lastChild.animate([{ transform: 'none' }, { transform: 'translateY(-16%) scale(1.12)' }, { transform: 'none' }], { duration: 420, delay: i * 35, easing: 'ease-in-out' }); setTimeout(() => m.classList.remove('show'), 1500); });
    const p = opposite(s.home[seat]); flash(p, hex(match.players[seat].color));
    const mine = match.states.findLast((x) => x.last?.seat === seat)?.last;
    if (mine && !moving) { drawLast(mine); clearTimeout(lookT); lookT = setTimeout(() => { if (!moving) drawLast(match.state.last); }, 6000); }
    notice(done >= 0 ? `${name(seat)} finished ${nth(done)}.` : `${name(seat)} has ${n} of 10 marbles home and is racing to the point ${WHERE[point(p)]}.${mine ? ` The line shows the last move: ${isStep(mine.path) ? 'one step' : plural(mine.path.length - 1, 'hop')}.` : ''}`, mine ? 'path' : 'goal');
  };
  const flash = (p, c) => { const n = document.createElementNS('http://www.w3.org/2000/svg', 'path'); n.setAttribute('d', tri(point(p), 0.9)); n.setAttribute('fill', c); n.setAttribute('class', 'flash'); n.style.opacity = 0; $('goals').after(n); setTimeout(() => n.remove(), 1200); };
  /** Why the chosen marble can't go to a hole, or what a hole is, in one or two short sentences. */
  const explain = (h) => {
    const s = match.state, b = rules.board(s), who = b[h];
    if (turn && who === turn.seat) return ['That marble is boxed in: every neighboring hole is taken, and so are the holes behind them.', 'move'];
    if (turn && turn.from != null) {
      if (who >= 0) return [`That hole is taken by ${name(who)}. You can hop over that marble, but not land on it.`, 'move'];
      const d = rules.NEXT[turn.from].findIndex((n, i) => n >= 0 && rules.NEXT[n][i] === h);
      if (d >= 0) return ['A hop needs a marble in between, and there is none here.', 'move'];
      return ['This marble can\'t reach that hole in one turn. Glowing holes are the ones it can reach.', 'move'];
    }
    if (who >= 0) return [`This is ${name(who)}'s marble. ${turn ? 'You can\'t move it, but you can hop over it.' : `It is heading to the point ${WHERE[point(opposite(s.home[who]))]}.`}`, 'move'];
    if (s.last && s.last.path.includes(h) && h === s.last.path[0]) return [`${name(s.last.seat)}'s last move started here.`, 'path'];
    const p = HOLES[h].point; if (p < 0) return [turn ? 'An empty hole. First pick a marble with a glow around it.' : 'An empty hole in the middle. Any marble may stop here.', 'choose'];
    const owner = s.home.indexOf(p), goal = s.home.findIndex((x) => opposite(x) === p);
    return [`An empty hole in ${owner >= 0 ? `${name(owner)}'s starting point` : 'an unused point'}. ${goal >= 0 ? `${name(goal)} has to fill it.` : 'Any marble may pass through or rest here.'}`, 'goal'];
  };

  /* ---------- choosing a move ---------- */
  let turn = null, shown = 0, keys = false, touch = matchMedia('(pointer:coarse)').matches, wink = 0;
  const at = (e) => { const r = star.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * VIEW.w + VIEW.x, ((e.clientY - r.top) / r.height) * VIEW.h + VIEW.y]; };
  const nearest = ([x, y], list) => { let best = null, d = 9; for (const h of list) { const k = Math.hypot(X(h) - x, Y(h) - y); if (k < d) { d = k; best = h; } } return { h: best, d }; };
  const ALL = HOLES.map((_, i) => i), marbleAt = (h) => marbles.flat().find((m) => m.at === h);
  const useful = () => (turn ? [...turn.moves.keys(), ...(turn.from != null ? turn.moves.get(turn.from).keys() : [])] : []);
  /** The hole a tap means: the nearest useful one, unless the tap is squarely on another hole. */
  const aim = (p) => { const any = nearest(p, ALL), good = nearest(p, useful()); if (good.h != null && good.d < 0.8 && (good.h === any.h || !(any.d < 0.36 && good.d > 0.64))) return { h: good.h, good: true }; return any.d < 0.8 ? { h: any.h, good: false } : { h: null }; };
  const label = (h) => {
    const p = turn.moves.get(turn.from)?.get(h), row = `row ${Math.round(Y(h) / 0.866) + 9} of 17`;
    return p ? `Empty hole, ${row}. ${p.length === 2 && Math.hypot(X(p[0]) - X(h), Y(p[0]) - Y(h)) < 1.5 ? 'One step' : plural(p.length - 1, 'hop')}${HOLES[h].point === opposite(match.state.home[turn.seat]) ? ', home' : ''}` : `Your marble, ${row}, ${plural(turn.moves.get(h).size, 'place')} to go${h === turn.from ? ', chosen' : ''}`;
  };
  const refresh = () => {
    const on = !!turn, from = turn?.from ?? null, reach = from != null ? turn.moves.get(from) : null, to = turn?.to ?? null;
    star.classList.toggle('picking', from != null);
    marbles.forEach((list, seat) => list.forEach((m) => { m.classList.toggle('ready', on && seat === turn.seat && turn.moves.has(m.at)); m.classList.toggle('up', from != null && m.at === from); if (!on) m.classList.remove('over'); }));
    const key = `${from}:${on}`; // holes pop up once per chosen marble, nearest hops first
    if ($('spots').dataset.key !== key) { $('spots').dataset.key = key; $('spots').innerHTML = reach ? [...reach].map(([h, p]) => `<g class="spot" style="--d:${p.length - 2}"><circle class="halo" cx="${f(X(h))}" cy="${f(Y(h))}" r=".5"/><circle class="ring" cx="${f(X(h))}" cy="${f(Y(h))}" r=".34"/><circle class="dot" cx="${f(X(h))}" cy="${f(Y(h))}" r=".1"/></g>`).join('') : ''; }
    if (to != null) {
      const p = reach.get(to), d = line(p), c = hex(match.players[turn.seat].color), hops = p.length > 2;
      $('route').innerHTML = `<path class="route" d="${d}" stroke="#fff4d6" stroke-width=".3"/><path class="route main" d="${d}" stroke="${c}" stroke-width=".17"/><image href="${picture(match.players[turn.seat].color)}" x="${f(X(to) - 0.46)}" y="${f(Y(to) - 0.46)}" width=".92" height=".92" opacity=".72"/><circle cx="${f(X(to))}" cy="${f(Y(to))}" r=".52" fill="none" stroke="#fff4d6" stroke-width=".11"/>`
        + (hops ? p.slice(1).map((h, i) => (h === to ? '' : `<circle cx="${f(X(h))}" cy="${f(Y(h))}" r=".29" fill="#fff4d6" stroke="${c}" stroke-width=".07"/><text class="num" x="${f(X(h))}" y="${f(Y(h) + 0.15)}">${i + 1}</text>`)).join('') : '');
    } else $('route').innerHTML = '';
    const hop = to != null && Math.hypot(X(from) - X(to), Y(from) - Y(to)) > 1.01 || (to != null && reach.get(to).length > 2), n = to != null ? reach.get(to).length - 1 : 0;
    $('go').disabled = to == null; $('go').classList.toggle('live', to != null); $('go').textContent = to == null ? 'Move' : !hop ? 'Step here' : n === 1 ? 'Hop here' : `Hop ${n} times`;
    $('hint').disabled = !on; $('undo').disabled = !match?.canUndo(); $('undo').hidden = !!match?.online; $('hint').style.gridColumn = match?.online && !matchMedia('(max-width:820px),(max-aspect-ratio:1/1)').matches ? '1/-1' : match?.online ? 'span 2' : '';
    const live = new Set(useful()); buttons.forEach((b, h) => { b.hidden = !live.has(h); if (live.has(h)) { b.setAttribute('aria-label', label(h)); b.setAttribute('aria-pressed', String(h === from)); } });
  };
  const pick = (h) => {
    const again = turn.from === h; turn.from = again ? null : h; turn.to = null; refresh();
    if (again) { Cozy.sound('tick'); prompt(); return; }
    sound.lift(); const paths = [...turn.moves.get(h).values()], longest = Math.max(...paths.map((p) => p.length - 1));
    tip(`${plural(paths.length, 'place')} to go${longest > 2 ? `, up to ${longest} hops away` : ''}. ${touch ? 'Tap a glowing hole to see the way there.' : 'Point at a glowing hole to see the way, then click.'}`, 'choose');
    say(`${name(turn.seat)}, pick a glowing hole`);
  };
  const preview = (h, quietly) => {
    if (turn.to === h) return; turn.to = h; shown = performance.now(); refresh(); if (h == null) return;
    const n = turn.moves.get(turn.from).get(h).length - 1; if (!quietly) sound.peek(n);
    if (touch && !quietly) { tip('This is the way. Tap the same hole again, or press the yellow button, to go.', 'choose'); say(n > 1 ? `${n} hops. Go?` : 'Go here?'); }
  };
  const go = () => { if (!turn || turn.to == null) return; const t = turn; const path = t.moves.get(t.from).get(t.to); turn = null; refresh(); t.done({ type: 'move', path }); };
  const refuse = (h) => { const [text, about] = explain(h), m = marbleAt(h); if (turn && turn.from != null || (turn && m)) Cozy.sound('no'); else Cozy.sound('tick'); if (m) { m.classList.remove('no'); void m.offsetWidth; m.classList.add('no'); } ringAt(h, 'ask-ring'); notice(text, about); };
  /** A tap or click on the board. */
  const act = (p, pointer) => {
    const { h, good } = aim(p); if (h == null) { if (turn?.from != null) pick(turn.from); return; }
    if (!good) return refuse(h);
    if (turn.moves.has(h)) return pick(h);
    if (pointer !== 'mouse' && turn.to !== h) return preview(h);
    if (pointer !== 'mouse' && performance.now() - shown < 350) return; // a double tap is not a decision
    turn.to = h; go();
  };
  let down = null;
  addEventListener('pointerdown', (e) => { keys = false; touch = e.pointerType !== 'mouse'; if (moving && !e.target.closest('.topbar,dialog,.acts,.ask')) { skip(); down = null; e.stopPropagation(); } }, true);
  star.addEventListener('pointerdown', (e) => {
    if (moving || skipping || !match?.state || e.button) return; const p = at(e); down = { p, id: e.pointerId, slid: false, took: false };
    const { h, good } = aim(p); if (turn && good && turn.moves.has(h) && turn.from !== h) { pick(h); down.took = true; } // chosen on touch, so it can be slid along
    try { star.setPointerCapture(e.pointerId); } catch { /* already gone */ }
  });
  star.addEventListener('pointermove', (e) => {
    if (!turn) return; const p = at(e);
    if (down && down.id === e.pointerId) { if (Math.hypot(p[0] - down.p[0], p[1] - down.p[1]) > 0.7) down.slid = true; if (down.slid && turn.from != null) { const n = nearest(p, turn.moves.get(turn.from).keys()); preview(n.d < 0.75 ? n.h : null); } return; }
    if (e.pointerType !== 'mouse') return;
    const { h, good } = aim(p); star.classList.toggle('can', !!good);
    marbles[turn.seat].forEach((m) => m.classList.toggle('over', good && m.at === h && h !== turn.from));
    if (turn.from != null) preview(good && !turn.moves.has(h) ? h : null);
  });
  star.addEventListener('pointerup', (e) => {
    if (!down || down.id !== e.pointerId) return; const d = down; down = null; if (!match?.state || moving) return;
    if (d.slid) { if (turn?.to != null) { if (e.pointerType === 'mouse') go(); else { const to = turn.to; turn.to = null; preview(to); } } return; }
    if (d.took) return; act(at(e), e.pointerType);
  });
  star.addEventListener('pointercancel', () => { down = null; });
  star.addEventListener('pointerleave', () => { if (!down && turn && !touch) { marbles[turn.seat].forEach((m) => m.classList.remove('over')); preview(null); } });
  $('go').onclick = go;
  $('undo').onclick = () => { if (!match.canUndo()) return; Cozy.sound('hop'); match.undo(); };
  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return; keys = true; if (moving && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') && !e.target.closest?.('.topbar,.side')) { skip(); e.preventDefault(); return; }
    if (e.key === 'Escape' && turn?.from != null) { const h = turn.from; pick(h); buttons[h].focus(); return; }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], here = document.activeElement?.dataset?.h; if (!dir || !turn) return;
    const live = useful(); let best = null, low = 1e9;
    if (here == null) { if (document.activeElement !== document.body) return; best = live[0]; } else for (const h of live) { const dx = X(h) - X(+here), dy = Y(h) - Y(+here), along = dx * dir[0] + dy * dir[1], off = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]); if (along > 0.2 && along + off * 2.2 < low) { low = along + off * 2.2; best = h; } }
    if (best != null) { buttons[best].focus(); e.preventDefault(); }
  });
  cells.addEventListener('focusin', (e) => { const h = +e.target.dataset.h; if (!turn || !keys) return; if (turn.from != null && !turn.moves.has(h)) preview(h); else if (turn.to != null) preview(null); });
  cells.addEventListener('click', (e) => { const h = e.target.dataset.h; if (h == null || !turn) return; if (turn.moves.has(+h)) { pick(+h); buttons[h].focus(); } else { turn.to = +h; go(); } });

  /* ---------- hints ---------- */
  const reason = (s, seat, path) => {
    const to = path.at(-1), after = { ...s, at: s.at.map((l, i) => (i === seat ? l.map((h) => (h === path[0] ? to : h)) : l)) }, goal = opposite(s.home[seat]), t = HOLES[POINTS[goal].slice().sort((a, b) => Math.hypot(HOLES[b].x, HOLES[b].y) - Math.hypot(HOLES[a].x, HOLES[a].y))[0]], L = Math.hypot(t.x, t.y);
    const along = (h) => (HOLES[h].x * t.x + HOLES[h].y * t.y) / L / 0.866, gain = Math.round(along(to) - along(path[0])), far = (state) => Math.max(...[...rules.moves(state, seat)].flatMap(([a, m]) => [...m.keys()].map((b) => along(b) - along(a)))), last = s.at[seat].every((h) => along(h) >= along(path[0]) - 0.1);
    if (rules.finished(after, seat)) return 'It fills the point and finishes your race.';
    if (HOLES[to].point === goal && HOLES[path[0]].point !== goal) return `It brings ${path.length > 2 ? `another marble home in ${path.length - 1} hops` : 'another marble home'}.`;
    if (HOLES[to].point === goal) return 'It moves deeper into the point, which frees a hole for the next marble.';
    if (path.length > 2) return `${path.length - 1} hops in one turn carry this marble ${plural(gain, 'row')} forward${last ? ', and it was your last one' : ''}.`;
    if (last && gain > 0) return 'This is your marble furthest behind. Don\'t leave it alone back there.';
    if (gain > 0 && far(after) > far(s) + 0.5) return `It moves forward and sets up a jump of ${Math.round(far(after))} rows for later.`;
    return gain > 0 ? `It gains ${plural(gain, 'row')}. Nothing on the board gains much more right now.` : 'It makes room, so your other marbles can get through.';
  };
  $('hint').onclick = async () => {
    if (!turn || turn.hinting) return; const t = turn; t.hinting = true; Cozy.sound('tap'); $('hint').disabled = true;
    const a = await StarAi.think(match.state, t.seat, { level: 'hard', slow: 900 }); t.hinting = false; if (turn !== t) return;
    turn.from = a.path[0]; turn.to = null; refresh(); preview(a.path.at(-1), true); sound.peek(5);
    say(`Try this, ${name(t.seat)}`); const text = `${reason(match.state, t.seat, a.path)} Press the yellow button to go, or pick something else.`; tip(text, 'choose'); if (!tipsOn) Cozy.toast(reason(match.state, t.seat, a.path), 4000);
  };

  /* ---------- a move, hop by hop ---------- */
  const cheer = (h, text) => { const n = el('div', { class: 'cheer' }, text), half = 27; n.style.left = `${Math.max(half, Math.min(100 - half, ((X(h) - VIEW.x) / VIEW.w) * 100))}%`; n.style.top = `${Math.max(6, ((Y(h) - VIEW.y) / VIEW.h) * 100 - 9)}%`; party(n, calm() ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }] : [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.14 }, { transform: 'scale(1)', opacity: 1, offset: 0.24 }, { transform: 'scale(1)', opacity: 1, offset: 0.8 }, { transform: 'translateY(-60%)', opacity: 0 }], Math.max(1100, Cozy.ms(1400))); };
  const burst = (h, colors, n, far = 14) => { if (calm()) return; for (let i = 0; i < n; i++) { const b = el('i', { class: 'bit' + (i % 2 ? ' s' : ''), style: `--c:${colors[i % colors.length]}` }), a = (i / n) * 6.283 + Math.random() * 0.4, d = far * (0.55 + Math.random() * 0.6); spot(b, h); b.style.translate = '-50% -50%'; party(b, [{ transform: 'scale(.2)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d * 26}%,${Math.sin(a) * d * 26}%) scale(1) rotate(120deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(${Math.cos(a) * d * 30}%,${Math.sin(a) * d * 30 + 60}%) scale(.2) rotate(200deg)`, opacity: 0 }], 700 + Math.random() * 400); } };
  const CHEERS = { 3: 'Triple hop!', 4: 'Lovely, 4 hops!', 5: 'What a chain! 5 hops', 6: 'Wonderful! 6 hops' };
  const travel = async (m, path, seat, alive) => {
    const [ball, shade] = [m.lastChild, m.firstChild], hops = path.length - 1, jump = Math.hypot(X(path[1]) - X(path[0]), Y(path[1]) - Y(path[0])) > 1.5, size = 0.065 * VIEW.w, color = hex(match.players[seat].color);
    m.classList.add('top');
    for (let i = 1; i <= hops && alive(); i++) {
      const a = path[i - 1], b = path[i], dx = ((X(b) - X(a)) / size) * 100, dy = ((Y(b) - Y(a)) / size) * 100, ms = jump ? Math.max(270, 360 - i * 10) : 330;
      const flight = [play(m, [{ transform: 'none' }, { transform: `translate(${dx}%,${dy}%)` }], ms, jump ? 'cubic-bezier(.4,.1,.6,.9)' : 'ease-in-out')];
      if (jump && !calm()) {
        const up = 48 + Math.min(i, 8) * 5; // later hops fly a little higher
        flight.push(play(ball, [{ transform: 'none', easing: 'cubic-bezier(.2,.6,.4,1)' }, { transform: `translateY(-${up}%) scale(1.3)`, easing: 'cubic-bezier(.6,0,.8,.4)' }, { transform: 'none' }], ms), play(shade, [{ transform: 'translate(9%,14%)', opacity: 1 }, { transform: `translate(${up * 0.7}%,${up * 0.8}%) scale(1.25)`, opacity: 0.45 }, { transform: 'translate(9%,14%)', opacity: 1 }], ms));
        const mid = marbles.flat().find((n) => n !== m && Math.hypot(X(n.at) - (X(a) + X(b)) / 2, Y(n.at) - (Y(a) + Y(b)) / 2) < 0.1); if (mid) play(mid.lastChild, [{ transform: 'none' }, { transform: 'scale(.9)', offset: 0.45 }, { transform: 'scale(1.05)', offset: 0.75 }, { transform: 'none' }], ms * 1.2);
      }
      await Promise.all(flight); if (!alive()) return; place(m, b);
      if (skipping) continue;
      if (jump) {
        sound.hop(i - 1); ringAt(b);
        if (!calm()) play(ball, [{ transform: 'scale(1.08,.9)' }, { transform: 'none' }], 110);
        if (hops >= 3 && i >= 2) { const c = el('b', { class: 'count' }, String(i)); spot(c, b); party(c, [{ transform: 'translateY(-40%) scale(.5)', opacity: 0 }, { transform: `translateY(-130%) scale(${1 + Math.min(i, 9) * 0.07})`, opacity: 1, offset: 0.3 }, { transform: 'translateY(-210%)', opacity: 0 }], 800); }
        if (i >= 4) burst(b, [color, '#ffe08a'], 4 + i, 8);
        await nap(i < hops ? 70 : 0);
      } else Cozy.sound('step');
    }
    if (skipping && alive()) sound.hop(Math.min(hops, 6));
    m.classList.remove('top');
    if (jump && hops >= 3) { const h = path.at(-1); cheer(h, CHEERS[hops] || `Incredible! ${hops} hops`); if (hops >= 4) { sound.chain(hops); burst(h, [color, '#ffe08a', '#fff4d6'], 8 + hops * 3, 12 + hops * 2); } if (hops >= 6 && !calm()) star.animate([{ transform: 'none' }, { transform: 'scale(1.012)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); }
  };
  const dance = (seat) => marbles[seat].slice().sort((a, b) => Y(a.at) - Y(b.at) || X(a.at) - X(b.at)).forEach((m, i) => { if (!calm()) m.lastChild.animate([{ transform: 'none' }, { transform: 'translateY(-55%) scale(1.18)' }, { transform: 'none' }], { duration: 460, delay: i * 80, iterations: 3, easing: 'ease-in-out' }); });
  const did = (last) => { const n = last.path.length - 1, one = isStep(last.path); return one ? 'took one step' : n === 1 ? 'hopped once' : `hopped ${n} times`; };

  /** What a move was good for, told while it happens. */
  const purpose = (before, after, seat, path) => {
    const goal = opposite(before.home[seat]), [a, b] = [HOLES[path[0]], HOLES[path.at(-1)]], tips = POINTS[goal].map((h) => HOLES[h]), t = [tips.reduce((n, h) => n + h.x, 0), tips.reduce((n, h) => n + h.y, 0)], L = Math.hypot(...t) * 0.866;
    const rows = Math.round(((b.x - a.x) * t[0] + (b.y - a.y) * t[1]) / L), n = rules.arrived(after, seat);
    if (after.places.includes(seat)) return 'That fills the point!';
    if (b.point === goal && a.point !== goal) return `That brings a marble home, ${n} of 10.`;
    if (b.point === goal) return 'That moves deeper into the point and frees a hole behind it.';
    if (a.point === before.home[seat] && b.point !== a.point && rows > 0) return `A marble leaves its starting point and gains ${plural(rows, 'row')}.`;
    return rows > 0 ? `That marble gains ${plural(rows, 'row')} on its way ${WHERE[point(goal)].replace('at the', 'to the')}.` : rows < 0 ? 'A step back, to help another marble along.' : 'A sideways move, to line up something better.';
  };

  /* ---------- advice at the start of a turn ---------- */
  const advise = (s, seat) => {
    const home = POINTS[s.home[seat]], b = rules.board(s), rival = s.home.indexOf(opposite(s.home[seat])), mine = home.filter((h) => b[h] === seat).length, open = home.filter((h) => b[h] < 0).length;
    if (rival >= 0 && !s.places.includes(rival) && mine > 1 && open < 3 && home.some((h) => b[h] === rival)) return [`Careful: your starting point is nearly full again. If it fills up, ${name(rival)} wins. Move your marbles out.`, 'full'];
    if (s.skipped.length) return [`${s.skipped.map(name).join(' and ')} had no possible move, so that turn was skipped.`, 'skip'];
    const n = rules.arrived(s, seat);
    if (s.turns < s.at.length * 2) return [`Bring all 10 marbles to the dotted point ${WHERE[point(opposite(s.home[seat]))]}. Step one hole, or hop over marbles.`, 'goal'];
    if (n >= 7) return [`${plural(10 - n, 'marble')} to go. Holes deep in the point first, so nobody blocks the door.`, 'full'];
    if (s.last && s.last.seat !== seat) return [`${name(s.last.seat)} ${did(s.last)}: follow the dotted line. ${s.at.length > 2 ? 'Tap a player to see their last move.' : 'Your turn to step or hop.'}`, 'path'];
    return ['Pick a glowing marble. Hops can go on as long as there is a marble to jump.', 'move'];
  };
  const prompt = () => { say(`${name(turn.seat)}, pick a marble`); tip(...advise(match.state, turn.seat)); };

  match = Cozy.match({
    id: 'chinese-checkers', title: 'Chinese Checkers', rules, undo: true, pace: 260,
    howTo: `<p>Everyone starts with 10 marbles in one point of the star. Be the first to bring them all to the point straight across.</p><h3>Your turn</h3><p>Move one marble, in one of two ways:</p><ul><li><b>Step</b> to an empty hole right next to it.</li><li><b>Hop</b> over a neighboring marble, yours or anyone's, into the empty hole straight behind it. From there you may hop again and again, in any direction.</li></ul><p>You can't mix steps and hops in one turn. Nobody gets captured, and marbles may rest anywhere.</p><h3>Winning</h3><p>You win when the opposite point is full and at least one marble in it is yours. So a rival can't block you by leaving marbles behind. Move yours out in time!</p><h3>Good to know</h3><ul><li>Build ladders: marbles with gaps between them make long chains.</li><li>Don't leave one marble far behind. It has nobody to hop over.</li><li>Tap any marble or hole to learn about it, or a player to see their last move again. Tap during a move to skip ahead.</li></ul>`,
    setup: { counts: [2, 3, 4, 6], seats: rules.SEATS },

    begin(m) {
      match = m; run++; turn = null; moving = skipping = false; down = null; waits.forEach((end) => end()); anims.forEach((a) => a.cancel());
      if (dealt === m.start) { turnView(m); return; } // undo: keep the marbles, draw() slides them back
      dealt = m.start; turned = -1; turnView(m); sparks.replaceChildren(...motes()); $('marbles').replaceChildren();
      marbles = m.players.map((p) => { const pic = picture(p.color); return Array.from({ length: 10 }, () => { const n = el('div', { class: 'm', style: `--pic:url(${pic})` }, el('i', { class: 'shade' }), el('i', { class: 'ball' })); $('marbles').append(n); return n; }); });
      $('players').dataset.n = m.players.length;
      rows = m.players.map((p, i) => { const sc = el('span', { class: 'score' }), button = el('button', { type: 'button', onclick: () => lookAt(i) }), row = el('li', { style: `--c:${hex(p.color)}` }, Cozy.token(p.color), el('span', { class: 'name' }, p.name), sc, button); return { row, score: sc, button }; });
      $('players').replaceChildren(...rows.map((r) => r.row));
      if (!m.done && !calm()) m.state.at.forEach((list, s) => list.forEach((_, k) => marbles[s][k].animate([{ transform: 'translateY(-160%) scale(1.3)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1, offset: 0.7 }, { transform: 'translateY(-14%)', offset: 0.85 }, { transform: 'none' }], { duration: 420, delay: 60 + k * 45 + s * 30, fill: 'backwards', easing: 'ease-out' })));
    },

    draw(state, m) {
      match = m; const moved = turnView(m);
      state.at.forEach((list, s) => { list.forEach((h, k) => { if (moved) { marbles[s][k].at = null; } place(marbles[s][k], h, !moved); }); score(state, s); });
      const seat = rules.turn(state); active(seat); drawLast(state.last); drawGoal(seat); refresh();
    },

    async show(action, before, after, m) {
      if (action.type === 'on') { say(action.play ? 'The race goes on' : 'That is the end of the game'); return; }
      const mine = run, alive = () => mine === run, { path } = action, seat = before.seat, k = before.at[seat].indexOf(path[0]), marble = marbles[seat][k], kind = m.kind(seat);
      turn = null; moving = true; skipping = false; refresh(); drawLast(null); active(seat); drawGoal(seat);
      try {
        say(`${name(seat)} ${did({ path }).replace('took', 'takes').replace('hopped', 'hops')}`);
        tip(purpose(before, after, seat, path) + (before.turns < 2 * before.at.length ? ' Tap the board to skip ahead.' : ''), 'move');
        if (kind !== 'human') { marble.classList.add('up'); await nap(330); marble.classList.remove('up'); }
        await travel(marble, path, seat, alive); if (!alive()) return;
        score(after, seat); drawLast(after.last);
        const goal = opposite(before.home[seat]), home = rules.arrived(after, seat), fresh = after.places.slice(before.places.length).filter((s) => rules.finished(after, s));
        if (HOLES[path.at(-1)].point === goal && HOLES[path[0]].point !== goal && !fresh.length) { sound.home(home); flash(goal, hex(m.players[seat].color)); burst(path.at(-1), [hex(m.players[seat].color), '#fff4d6'], 9, 8); if (path.length < 4) cheer(path.at(-1), home === 9 ? 'One to go!' : `Home! ${home} of 10`); }
        for (const s of fresh) {
          const place = after.places.indexOf(s), foreign = rules.arrived(after, s) < 10; score(after, s); dance(s); flash(opposite(before.home[s]), hex(m.players[s].color)); say(place ? `${name(s)} is home, ${nth(place)}!` : `${name(s)} wins the race!`);
          if (foreign) notice(`The point across from ${name(s)} is full, and the marbles left behind in it count too.`, 'full');
          if (!after.over && m.kind(s) !== 'computer') Cozy.celebrate(hex(m.players[s].color)); else Cozy.sound('good');
          await nap(1300); if (!alive()) return;
        }
        if (after.skipped.length) { const who = after.skipped.map(name).join(' and '); Cozy.toast(`${who} can't move and is skipped`, 2400); await nap(900); }
        await nap((kind === 'human' ? 60 : 260) + (path.length > 4 ? 650 : 0)); // a long chain gets a moment of its own
      } finally { if (alive()) { moving = skipping = false; } marble.classList.remove('top', 'up'); }
    },

    ask(state, seat, { signal, match: m }) {
      if (state.asking != null) {
        const place = state.places.length, first = state.places.at(-1);
        say(`${name(seat)}, play on or stop?`); tip('The others can race on for the next place.', 'places');
        return Cozy.dialog({ title: place === 1 ? `${name(first)} wins!` : `${name(first)} is ${nth(place - 1)}!`, closable: false, signal, body: `<p>Do you want to play on for ${nth(place)} place?</p>`, actions: [{ label: 'Finish here', value: false }, { label: 'Play on', value: true, primary: true }] }).then((v) => (signal.aborted ? new Promise(() => {}) : { type: 'on', play: v }));
      }
      return new Promise((done) => {
        turn = { seat, moves: rules.moves(state, seat), from: null, to: null, done };
        signal.addEventListener('abort', () => { if (turn?.done === done) { turn = null; refresh(); } }, { once: true });
        refresh(); prompt(); if (m.locals().length < m.players.length || state.turns) Cozy.sound('turn');
        if (keys && (document.activeElement === document.body || !document.activeElement)) buttons[(state.was[seat] && turn.moves.has(state.was[seat][1]) ? state.was[seat][1] : [...turn.moves.keys()][0])]?.focus();
      });
    },
    think: (state, seat, { match: m }) => StarAi.think(state, seat, { level: m.setup.level }),
    wait(state, seat, { match: m }) { say(m.kind(seat) === 'online' ? `Waiting for ${name(seat)}` : `${name(seat)} is thinking`); tip(m.kind(seat) === 'online' ? 'You can tap any marble, hole or player to learn about it.' : state.last ? $('tip').textContent || `${name(state.last.seat)} ${did(state.last)}.` : 'Clockwise, one marble each turn.', 'path'); },

    result(state, m) {
      const w = state.places[0], rest = m.players.map((_, i) => i).filter((i) => !state.places.includes(i)).sort((a, b) => rules.arrived(state, b) - rules.arrived(state, a) || progress(state, b) - progress(state, a));
      let long = null; for (const s of m.states) if (s.last && !rules.NEXT[s.last.path[0]].includes(s.last.path[1]) && (!long || s.last.path.length > long.path.length)) long = s.last;
      const human = m.kind(w) !== 'computer', stopped = m.states.at(-2)?.asking != null; dance(w); say(`${name(w)} wins!`); tip('Good game. Tap "Play again" for a rematch; the next player starts.', 'goal');
      const alone = rules.arrived(state, w) < 10 ? `<p>The point across from ${esc(name(w))} is full. Marbles left behind in it count too.</p>` : '';
      return { title: `${name(w)} wins!`, hex: hex(m.players[w].color), cheer: human && !stopped,
        body: `${alone}<ol class="standings">${[...state.places, ...rest].map((i, k) => `<li><span class="place">${state.places.includes(i) ? nth(k) : '–'}</span>${Cozy.token(m.players[i].color).outerHTML}<b>${esc(name(i))}</b><span>${rules.arrived(state, i)} home</span></li>`).join('')}</ol>${long ? `<p class="fact">Longest chain: ${esc(name(long.seat))}, ${plural(long.path.length - 1, 'hop')}.</p>` : ''}` };
    },
  });

  /* ---------- small life on the table ---------- */
  const motes = () => (calm() ? [] : [12, 34, 58, 81, 92].map((x, i) => el('i', { class: 'mote', style: `left:${x}%;top:${[30, 72, 55, 20, 66][i]}%;animation-delay:${-i * 3.1}s` })));
  setInterval(() => {
    if (calm() || document.hidden || !marbles.length) return; wink++;
    const all = marbles.flat(), m = all[(wink * 7919) % all.length]; m.classList.add('glint'); setTimeout(() => m.classList.remove('glint'), 1150);
  }, 1700);
  match.boot(); window.match = match; // for tests
})();
