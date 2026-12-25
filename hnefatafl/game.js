/* Hnefatafl: drawing, input, animation and words. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), { el } = Cozy, rules = HnefataflRules, { MARGIN, picture, crown, kingWhole, plate, figure, scene, torch, sound } = TaflArt;
  const hall = $('hall'), under = $('under'), over = $('over'), cells = $('cells'), sparks = $('sparks');
  const hex = (color) => Cozy.COLORS[color].hex, calm = () => Cozy.reducedMotion(), narrow = matchMedia('(max-width:820px),(max-aspect-ratio:1/1)');
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`, esc = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
  $('scene').innerHTML = scene(); document.querySelectorAll('.torch').forEach((t) => { t.innerHTML = torch; });
  under.innerHTML = '<g id="danger"></g><g id="roads"></g><g id="last"></g><g id="spots"></g>'; over.innerHTML = '<g id="route"></g><g id="marks"></g>';
  /* ---------- quick double taps: a tap that comes right after another one is not a decision ---------- */
  const QUICK = 350; let tapped = { t: -1e9 }, popup = -1e9, hush = -1e9, dropped = false; const ignored = new Set();
  /** Popups that just opened or closed: what is under the finger now is not what the person aimed at. */
  new MutationObserver((l) => { if (l.some((m) => [...m.addedNodes, ...m.removedNodes].some((n) => n.nodeName === 'DIALOG'))) popup = performance.now(); l.forEach((m) => m.addedNodes.forEach((n) => n.nodeName === 'DIALOG' && setupKing(n))); }).observe(document.body, { childList: true });
  const swallow = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  addEventListener('pointerdown', (e) => {
    const t = performance.now(), board = hall.contains(e.target) && match?.state, far = Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y), square = board ? at(e).map(Math.floor).join() : '';
    const again = t - tapped.t < QUICK && (square && tapped.square ? square === tapped.square || far < unit() * 0.3 : far < 40); // from a piece to the square next to it is a real choice
    dropped = again || t - popup < QUICK || (t - hush < QUICK && !e.target.closest('.topbar,dialog,.acts,.ask,.hello')); tapped = { t, x: e.clientX, y: e.clientY, square }; if (dropped) { ignored.add(e.pointerId); swallow(e); } else ignored.delete(e.pointerId);
  }, true);
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (ignored.delete(e.pointerId)) swallow(e); }, true);
  addEventListener('click', (e) => { if (dropped && e.detail) swallow(e); }, true); // detail is 0 for the keyboard
  addEventListener('keydown', (e) => { if (e.repeat && (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('button')) swallow(e); }, true); // a held key presses once

  $('undo').innerHTML = Cozy.icon('undo') + 'Undo'; $('hint').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21.5h4M12 2.5a6.5 6.5 0 0 0-4 11.6c.7.6 1 1.2 1 2h6c0-.8.3-1.4 1-2a6.5 6.5 0 0 0-4-11.6z"/></svg>Hint';

  /* ---------- where things are ---------- */
  let match, size = 0, geo, pieces = new Map(), buttons = [], rows = [], run = 0, dealt = null;
  const X = (i) => i % size, Y = (i) => Math.floor(i / size), cx = (i) => X(i) + 0.5, cy = (i) => Y(i) + 0.5;
  const spot = (n, i) => { n.style.setProperty('--x', X(i)); n.style.setProperty('--y', Y(i)); };
  const unit = () => hall.clientWidth / (size + MARGIN * 2);
  const name = (seat) => match.players[seat].name, seatOf = (side) => rules.seat(match.state, side), color = (side) => hex(match.players[seatOf(side)].color);
  const SIDE = { a: 'Attackers', d: 'King\'s side' }, KIND = { a: 'attacker', d: 'defender', k: 'king' };
  const the = (piece) => (piece === 'k' ? 'the king' : piece === 'a' ? 'an attacker' : 'a defender');
  const count = (state, kind) => [...state.board].filter((c) => c === kind).length;
  const TOTAL = { 7: { a: 8, d: 4 }, 11: { a: 24, d: 12 } };
  const beside = (i, j) => Math.abs(X(i) - X(j)) + Math.abs(Y(i) - Y(j)) === 1;

  const build = (n) => {
    if (n === size) return; size = n; geo = rules.geo(n); hall.style.setProperty('--n', n + MARGIN * 2); hall.dataset.n = n;
    $('plate').innerHTML = plate(n, rules.START[n]); for (const s of [under, over]) s.setAttribute('viewBox', `${-MARGIN} ${-MARGIN} ${n + MARGIN * 2} ${n + MARGIN * 2}`);
    buttons = Array.from({ length: n * n }, (_, i) => { const b = el('button', { type: 'button', hidden: true, 'data-i': i }); spot(b, i); return b; }); cells.replaceChildren(...buttons);
  };
  const make = (kind, i) => {
    const n = el('div', { class: `p ${kind}` }, el('i', { class: 'shade' }), el('i', { class: 'body' }, el('i', { class: 'pic', style: `background-image:url("${picture(kind, color(kind === 'a' ? 'a' : 'd'))}")` }), kind === 'k' ? el('i', { class: 'crown', style: `background-image:url("${crown}")` }) : null));
    n.kind = kind; spot(n, i); $('pieces').append(n); return n;
  };

  /* ---------- time: every wait and movement can be skipped with a tap ---------- */
  let skipping = false, moving = false; const waits = new Set(), anims = new Set();
  const nap = (ms) => (skipping ? null : new Promise((r) => { const end = () => { clearTimeout(id); waits.delete(end); r(); }, id = setTimeout(end, Cozy.ms(ms)); waits.add(end); }));
  const play = (n, frames, ms, easing = 'ease', extra) => { const a = n.animate(frames, { duration: Math.max(1, skipping ? 1 : Cozy.ms(ms)), easing, ...extra }); anims.add(a); return a.finished.catch(() => {}).then(() => anims.delete(a)); };
  const skip = () => { skipping = true; [...waits].forEach((end) => end()); [...anims].forEach((a) => { try { a.finish(); } catch { a.cancel(); } }); };
  /** Decoration nobody waits for. */
  const party = (n, frames, ms, delay = 0) => { sparks.append(n); n.animate(frames, { duration: ms, delay, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'both' }).finished.catch(() => {}).then(() => n.remove()); };

  /* ---------- words ---------- */
  let tipsOn = Cozy.store.get('hnefatafl:tips', true), warnOn = Cozy.store.get('hnefatafl:warnings', true), topic = 'goal';
  const say = (text) => { if ($('status').textContent !== text) $('status').textContent = text; };
  const tip = (text, about = topic) => { topic = about; if ($('tip').textContent !== text) $('tip').textContent = text; };
  const quiet = () => document.body.classList.toggle('quiet', !tipsOn); quiet();
  /** Something the player should notice even when explanations are off. */
  const notice = (text, about) => { tip(text, about); if (!tipsOn) Cozy.toast(text, 3000); };
  const F = (rows, arrows = []) => (match?.state ? figure(rows, arrows, color('a'), color('d')) : figure(rows, arrows)), pair = (...figs) => `<div class="figs">${figs.map(([svg, text]) => `<figure>${svg}<figcaption>${text}</figcaption></figure>`).join('')}</div>`;
  const UNARMED = 'The king can\'t help capture, which makes the game fairer for the attackers.';
  const unarmedRule = () => `<h3>Unarmed king</h3>${pair([F(['dak']), 'Nothing is captured: the king is no partner.'])}<p>${UNARMED}</p>`;
  /** The setup popup: the king's choice belongs to the small board only, and says what it does. */
  const setupKing = (dialog) => {
    const board = dialog.querySelector('[aria-label="Board"]'), king = dialog.querySelector('[aria-label="King"]')?.closest('fieldset'); if (!board || !king) return;
    king.append(el('p', { class: 'explain' }, `Unarmed: ${UNARMED[0].toLowerCase()}${UNARMED.slice(1)}`)); const sync = () => { king.hidden = !board.querySelector('input[value="7"]').checked; }; board.addEventListener('change', sync); sync();
  };
  const RULE = {
    goal: ['Who wins?', () => `<p><b>The king's side</b> wins when the king reaches any corner.</p><p><b>The attackers</b> win when they catch the king, or when they close a ring around him and all his defenders.</p>`],
    move: ['How pieces move', () => `<p>Every piece slides in a straight line, as far as you like: up, down, left or right. No piece can jump over another.</p><p>Only the king may stop on the throne in the middle or on a corner. The others may slide over the empty throne.</p>`],
    take: ['Capturing', () => pair([F(['dxd']), 'Close an enemy between two of your pieces.'], [F(['cxd']), 'An empty corner counts as a partner. So does the empty throne.']) + `<p>Capture on your own turn by closing an enemy in, in a straight line. Moving between two enemies yourself is safe. One move can capture several pieces${match.state.unarmed ? '.' : ', and the king can help.'}</p>${match.state.unarmed ? unarmedRule() : ''}`],
    king: ['Catching the king', () => (size === 7 ? pair([F(['aka']), 'In the open: two attackers, on opposite sides.'], [F(['.a.', 'akt', '.a.']), 'Beside the throne: all three open sides. On the throne: all four.']) + `<p>An empty corner counts as an attacker here too.</p>${match.state.unarmed ? `<p>${UNARMED}</p>` : ''}` : pair([F(['.a.', 'aka', '.a.']), 'Attackers on all four sides.'], [F(['.a.', 'akt', '.a.']), 'Beside the throne, three are enough.']) + '<p>At the edge of the board the king can\'t be caught.</p>')],
    ring: ['The closed ring', () => `${pair([F(['..a..', '.a.a.', 'a.k.a', '.a.a.', '..a..']), 'Pieces never move diagonally, so touching corners hold.'])}<p>If attackers form an unbroken ring around the king and every defender, nobody can get out any more and the attackers win.</p>`],
    repeat: ['No going round in circles', () => `<p>A move may not bring back the same position for the third time, with the same side to move. Squares where that would happen have a gray cross. Pick any other move.</p>`],
    stuck: ['No move left', () => `<p>If it is your turn and none of your pieces can move, you lose the game.</p>`],
    road: ['Open roads', () => `<p>A golden road shows that the king can reach a corner in one move. On his turn he wins at once, so the attackers have to block it straight away.</p><p>If two corners are open at the same time, one attacker can't block both.</p>`],
    choose: ['Making a move', () => `<p>Tap a piece, then a marked square. A red star means the move captures something. You first see what will happen. Tap the square again, or press the yellow button, to do it. With a mouse, pointing shows the result and one click does it.</p><p>You can also drag a piece. Tap an enemy piece to see where it could go.</p>`],
    last: ['The dotted line', () => `<p>The dotted line shows the last move, from where the piece started to where it stopped. Tap a player to see it again.</p>`],
  };
  const onOff = [{ value: true, label: 'On' }, { value: false, label: 'Off' }];
  const lesson = async () => { const done = await TaflLesson.open({ attackers: color('a'), kings: color('d'), unarmed: match.state.unarmed }); Cozy.store.set('hnefatafl:taught', true); document.body.classList.remove('new-here'); return done; };
  $('ask').onclick = async () => {
    const [title, text] = RULE[topic]; Cozy.sound('tap');
    const v = await Cozy.dialog({ title, body: el('div', {}, el('div', { html: text() }), el('div', { class: 'switch' }, el('b', {}, 'Explanations'), Cozy.seg(onOff, tipsOn, (x) => { tipsOn = x; Cozy.store.set('hnefatafl:tips', x); quiet(); }, 'Explanations')), el('div', { class: 'switch' }, el('b', {}, 'Danger warnings'), Cozy.seg(onOff, warnOn, (x) => { warnOn = x; Cozy.store.set('hnefatafl:warnings', x); if (match?.state && !moving) drawDanger(match.state); }, 'Danger warnings'))),
      actions: [{ label: 'One-minute lesson', value: 'lesson' }, { label: 'Got it', value: null, primary: true }] });
    if (v) lesson();
  };
  $('learn').onclick = () => { Cozy.sound('tap'); lesson(); }; $('later').onclick = () => { Cozy.sound('tap'); Cozy.store.set('hnefatafl:taught', true); document.body.classList.remove('new-here'); };

  /* ---------- drawing ---------- */
  const svgNode = (tag, attrs) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) n.setAttribute(k, attrs[k]); return n; };
  const drawLast = (last, side) => {
    if (!last) { $('last').innerHTML = ''; return; }
    const { from, to } = last, d = `M${cx(from)} ${cy(from)}L${cx(to)} ${cy(to)}`, c = color(side);
    $('last').innerHTML = `<rect x="${X(from) + 0.09}" y="${Y(from) + 0.09}" width=".82" height=".82" rx=".12" fill="${c}" fill-opacity=".16" stroke="${c}" stroke-width=".05" stroke-dasharray=".12 .08"/><path d="${d}" stroke="#fff8e4" stroke-width=".2" opacity=".85"/><path d="${d}" stroke="${c}" stroke-width=".1" stroke-dasharray=".01 .19"/>${last.taken.map((t) => `<path d="M${cx(t) - 0.13} ${cy(t) - 0.13}l.26 .26m0 -.26l-.26 .26" stroke="#8b2a1c" stroke-opacity=".55" stroke-width=".07"/>`).join('')}`;
  };
  /** Golden roads to open corners, and a red glow under a king who could be caught next. */
  const drawDanger = (state) => {
    const k = state.board.indexOf('k'), roads = warnOn && !state.over ? rules.openRoads(state) : [], risk = warnOn && !state.over && k >= 0 && rules.kingThreats(state).length > 0;
    $('roads').innerHTML = roads.map((r) => `<path class="road" d="M${cx(k)} ${cy(k)}L${cx(r.at(-1))} ${cy(r.at(-1))}"/><path class="road run" d="M${cx(k)} ${cy(k)}L${cx(r.at(-1))} ${cy(r.at(-1))}"/>`).join('');
    document.querySelectorAll('.gate').forEach((g) => g.classList.toggle('open', roads.some((r) => r.at(-1) === +g.dataset.c)));
    $('danger').innerHTML = risk ? `<circle class="alarm" cx="${cx(k)}" cy="${cy(k) + 0.12}" r=".62"/>` : '';
    pieces.forEach((n) => n.classList.toggle('scared', risk && n.kind === 'k')); return { roads, risk };
  };
  const score = (state) => rows.forEach((r, seat) => {
    const side = rules.side(state, seat), foe = side === 'a' ? 'd' : 'a', took = TOTAL[state.size][foe] - count(state, foe);
    r.score.innerHTML = took ? `<img src="${picture(foe, color(foe))}" alt=""><span>${took}</span>` : ''; r.score.title = took ? `Captured ${took}` : '';
    r.button.setAttribute('aria-label', `${name(seat)}, ${SIDE[side]}, captured ${took}. Show on the board`);
  });
  const active = (seat) => rows.forEach((r, i) => { r.row.classList.toggle('active', i === seat); if (i === seat) r.row.setAttribute('aria-current', 'true'); else r.row.removeAttribute('aria-current'); });
  /** Brings the pieces to a board without a move to follow: at the start, after undo, or when catching up. */
  const settle = (board) => {
    const free = [], open = []; [...board].forEach((c, i) => { const n = pieces.get(i); if (c !== '.' && n?.kind !== c) open.push(i); if (n && n.kind !== c) free.push([i, n]); });
    free.forEach(([i]) => pieces.delete(i));
    for (const i of open) {
      let best = -1, d = 99; free.forEach(([j, n], k) => { const e = Math.abs(X(i) - X(j)) + Math.abs(Y(i) - Y(j)); if (n.kind === board[i] && e < d) { d = e; best = k; } });
      if (best < 0) { const n = make(board[i], i); pieces.set(i, n); if (!calm()) n.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'ease-out' }); continue; }
      const [[j, n]] = free.splice(best, 1), u = unit(); spot(n, i); pieces.set(i, n);
      if (!calm()) n.animate([{ transform: `translate(${(X(j) - X(i)) * u}px,${(Y(j) - Y(i)) * u}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.3,.7,.3,1)' });
    }
    free.forEach(([, n]) => { if (!n.fallen) n.remove(); });
  };

  /* ---------- looking at things ---------- */
  let look = null;
  /** Shows where any piece could go, also when it isn't that side's turn. */
  const inspect = (i) => {
    const s = match.state, piece = s.board[i], side = rules.sideOf(piece), moves = rules.movesFrom({ ...s, side, seen: [], over: null }, i); look = i; refresh(); hop(pieces.get(i));
    const go = moves.length ? `It can slide to ${plural(moves.length, 'square')}` : 'It is boxed in and can\'t move', takes = moves.filter((m) => m.taken.length).length, whose = turn && side !== rules.side(s, turn.seat) ? `${name(seatOf(side))}'s ` : '';
    const text = piece === 'k' ? `The king. He wins by reaching a corner. ${size === 7 ? 'Two attackers on opposite sides catch him.' : 'Attackers on all four sides catch him.'}${s.unarmed ? ' He is unarmed, so he can\'t help capture.' : ''}` : piece === 'a' ? `${whose ? whose + 'attacker' : 'An attacker'}. ${go}${takes ? `, and ${takes === 1 ? 'one of them captures' : `${takes} of them capture`}` : ''}.` : `${whose ? whose + 'defender' : 'A defender'}. ${go}${takes ? `, and ${takes === 1 ? 'one of them captures' : `${takes} of them capture`}` : ''}.`;
    Cozy.sound('tick'); notice(text, piece === 'k' ? 'king' : 'move');
  };
  const hop = (n) => { if (n && !calm()) n.lastChild.animate([{ transform: 'none' }, { transform: 'translateY(-14%) scale(1.06)' }, { transform: 'none' }], { duration: 340, easing: 'ease-in-out' }); };
  const about = (i) => {
    const s = match.state; if (geo.corners.includes(i)) return ['A corner. Only the king may stop here, and if he does, his side wins. An empty corner also helps both sides capture.', 'goal'];
    if (i === geo.throne) return ['The throne. Only the king may stop here. Others may slide over it. When it is empty, it helps both sides capture.', 'move'];
    if (s.last?.from === i) return [`${name(s.last.seat ?? seatOf(rules.other(s.side)))}'s last move started here.`, 'last'];
    if (s.last?.taken.includes(i)) return ['A piece was captured here on the last move.', 'take'];
    return [turn ? 'An empty square. First pick one of your pieces with a golden glow.' : 'An empty square. Any piece may stop here.', 'choose'];
  };
  /** Why the chosen piece can't go to a square. */
  const whyNot = (i) => {
    const s = match.state, from = turn.from, piece = s.board[from], who = s.board[i];
    if (turn.moves.get(from).get(i)?.repeat) return ['This would bring back the same position for the third time. That isn\'t allowed, so pick another square.', 'repeat'];
    if (X(i) !== X(from) && Y(i) !== Y(from)) return [who !== '.' ? `That is ${the(who)}. You capture by closing a piece in between two of your ${s.unarmed && s.side === 'd' ? 'defenders' : 'pieces'}, not by landing on it.` : 'Pieces only slide straight: up, down, left or right.', who !== '.' ? 'take' : 'move'];
    const ray = geo.rays[from].find((r) => r.includes(i)), wall = ray.find((j) => s.board[j] !== '.');
    if (wall === i) return [`That square is taken by ${the(who)}. ${rules.sideOf(who) !== s.side ? `Close it in between two of your ${s.unarmed && s.side === 'd' ? 'defenders' : 'pieces'} to capture it.` : 'Two pieces can\'t share a square.'}`, 'take'];
    if (wall != null && ray.indexOf(wall) < ray.indexOf(i)) { shake(pieces.get(wall)); return [`${the(s.board[wall])[0].toUpperCase() + the(s.board[wall]).slice(1)} is in the way. Pieces can't jump.`, 'move']; }
    if (piece !== 'k' && geo.special.has(i)) return [i === geo.throne ? 'Only the king may stop on the throne. Your piece can slide over it.' : 'Only the king may stop on a corner.', 'move'];
    return ['This piece can\'t go there. The marked squares are the ones it can reach.', 'move'];
  };
  const shake = (n) => { if (!n) return; n.classList.remove('no'); void n.offsetWidth; n.classList.add('no'); };
  const askRing = (i) => { const c = svgNode('rect', { class: 'ask-ring', x: X(i) + 0.06, y: Y(i) + 0.06, width: 0.88, height: 0.88, rx: 0.12 }); $('marks').append(c); setTimeout(() => c.remove(), 1200); };
  let lookT = 0;
  const lastOf = (seat) => { const st = match.states; for (let i = st.length - 1; i > 0; i--) if (rules.turn(st[i - 1]) === seat) return st[i].last; return null; };
  const lookAt = (seat) => {
    if (!match?.state) return; const s = match.state, side = rules.side(s, seat), mine = lastOf(seat), foe = side === 'a' ? 'd' : 'a', took = TOTAL[size][foe] - count(s, foe); Cozy.sound('tap');
    [...pieces].filter(([, n]) => rules.sideOf(n.kind) === side).sort((a, b) => a[0] - b[0]).forEach(([, n], i) => { n.classList.add('show'); setTimeout(() => n.classList.remove('show'), 1600); if (!calm()) setTimeout(() => hop(n), i * 28); });
    if (mine && !moving) { drawLast(mine, side); clearTimeout(lookT); lookT = setTimeout(() => { if (!moving) drawLast(match.state.last, rules.other(match.state.side)); }, 5000); }
    notice(`${side === 'a' ? `${name(seat)} plays the dark attackers and wants to catch the king before he reaches a corner.` : `${name(seat)} plays the light king's side and wants to bring the king to a corner.`}${took ? ` Captured so far: ${took}.` : ''}`, 'goal');
  };

  /* ---------- choosing a move ---------- */
  let turn = null, shown = 0, keys = false, touch = matchMedia('(pointer:coarse)').matches;
  const at = (e) => { const r = hall.getBoundingClientRect(), k = (size + MARGIN * 2) / r.width; return [(e.clientX - r.left) * k - MARGIN, (e.clientY - r.top) * k - MARGIN]; };
  const useful = () => (turn ? [...(turn.from != null ? [...turn.moves.get(turn.from)].filter(([, m]) => !m.repeat).map(([i]) => i) : []), ...[...turn.moves].filter(([, m]) => [...m.values()].some((x) => !x.repeat)).map(([i]) => i)] : []);
  const nearest = ([x, y], some) => { let best = null, d = 9; for (const i of some) { const k = Math.hypot(cx(i) - x, cy(i) - y); if (k < d) { d = k; best = i; } } return { i: best, d }; };
  /** The square a tap means: the one under the finger, or a useful one right next to it when the tap is near the border between them. */
  const aim = (p) => {
    const [x, y] = p; if (x < -0.4 || y < -0.4 || x > size + 0.4 || y > size + 0.4) return { i: null };
    const i = Math.max(0, Math.min(size - 1, Math.floor(y))) * size + Math.max(0, Math.min(size - 1, Math.floor(x))), some = useful(); if (some.includes(i)) return { i, good: true };
    const near = nearest(p, some); return near.d < 0.68 && Math.hypot(cx(i) - x, cy(i) - y) > 0.36 ? { i: near.i, good: true } : { i, good: false };
  };
  const effect = (from, to) => { const key = from + ':' + to; if (!turn.effects.has(key)) turn.effects.set(key, foresee(match.state, from, to)); return turn.effects.get(key); };
  /** What a move leads to: captures, a win, open roads, danger. */
  const foresee = (s, from, to) => {
    const after = rules.apply(s, { type: 'move', from, to }), me = s.side, threats = after.over || me !== 'a' ? [] : rules.kingThreats(after), roads = after.over ? [] : rules.openRoads(after);
    const answers = after.over ? [] : rules.legal(after), lost = me === 'd' && answers.some((m) => m.taken.some((t) => s.board[from] === 'k' ? t === to : after.board[t] === 'k')), risky = answers.some((m) => m.taken.includes(to));
    return { after, taken: after.last.taken, piece: s.board[from], threats, roads, lost, risky, was: { roads: rules.openRoads(s), risk: rules.kingThreats(s).length } };
  };
  const label = (i) => {
    const here = rules.square(size, i); if (turn.from == null || !turn.moves.get(turn.from).has(i)) return `${KIND[match.state.board[i]]} at ${here}, ${plural(turn.moves.get(i)?.size || 0, 'square')} to go${i === turn.from ? ', chosen' : ''}`;
    const m = turn.moves.get(turn.from).get(i); return `Move to ${here}${m.taken.length ? `, captures ${m.taken.length}` : ''}${geo.corners.includes(i) ? ', a corner, wins' : ''}`;
  };
  const BURST = 'M0 -.36L.09 -.14L.3 -.22L.17 -.03L.36 .08L.13 .12L.15 .34L0 .19L-.15 .34L-.13 .12L-.36 .08L-.17 -.03L-.3 -.22L-.09 -.14Z';
  const refresh = () => {
    const on = !!turn, s = match?.state, from = turn?.from ?? null, to = turn?.to ?? null, reach = from != null ? turn.moves.get(from) : look != null && s?.board[look] !== '.' ? new Map(rules.movesFrom({ ...s, side: rules.sideOf(s.board[look]), seen: [], over: null }, look).map((m) => [m.to, m])) : null;
    hall.classList.toggle('picking', from != null);
    const free = new Set(on ? useful() : []), doomed = new Set(to != null ? reach.get(to).taken : []);
    pieces.forEach((n, i) => { n.classList.toggle('ready', on && free.has(i)); n.classList.toggle('up', from === i || look === i); n.classList.toggle('doomed', doomed.has(i)); if (!on) n.classList.remove('over'); });
    const key = `${from}:${look}:${on}:${match?.done}`;
    if ($('spots').dataset.key !== key) {
      $('spots').dataset.key = key; const base = from ?? look, ghost = from == null ? ' ghost' : '';
      $('spots').innerHTML = reach ? [...reach].map(([i, m]) => `<g transform="translate(${cx(i)} ${cy(i)})"><g class="spot${ghost}" style="--d:${Math.abs(X(i) - X(base)) + Math.abs(Y(i) - Y(base))}">${m.repeat ? '<circle r=".2" fill="#cfc4b4" stroke="#7a6a5a" stroke-width=".05"/><path d="M-.09 -.09l.18 .18m0 -.18l-.18 .18" stroke="#5a4a3c" stroke-width=".06"/>' : m.taken.length ? `<circle class="halo hit" r=".44"/><path class="burst" d="${BURST}"/>` : geo.corners.includes(i) ? '<circle class="halo" r=".5"/><circle class="ring" r=".36"/><circle class="dot" r=".16"/>' : '<circle class="halo" r=".3"/><circle class="ring" r=".19"/>'}</g></g>`).join('') : '';
    }
    if (to != null) {
      const d = `M${cx(from)} ${cy(from)}L${cx(to)} ${cy(to)}`, k = s.board[from], pic = k === 'k' ? kingWhole(color('d')) : picture(k, color(s.side));
      $('route').innerHTML = `<path class="route" d="${d}" stroke="#fff8e4" stroke-width=".24"/><path class="route main" d="${d}" stroke="#e08e17" stroke-width=".13"/><image href="${pic}" x="${X(to) + 0.05}" y="${Y(to) - 0.13}" width=".9" height="1.152" opacity=".8"/><rect x="${X(to) + 0.03}" y="${Y(to) + 0.03}" width=".94" height=".94" rx=".12" fill="none" stroke="#fff8e4" stroke-width=".09"/>${[...doomed].map((v) => `<g transform="translate(${cx(v)} ${cy(v)})"><circle class="target" r=".52"/><path d="M.2 -.52l.24 .24m0 -.24l-.24 .24" stroke="#fff" stroke-width=".2"/><path d="M.2 -.52l.24 .24m0 -.24l-.24 .24" stroke="#cf2f1f" stroke-width=".1"/></g>`).join('')}`;
    } else $('route').innerHTML = '';
    const n = doomed.size, home = to != null && geo.corners.includes(to), won = to != null && effect(from, to).after.over;
    $('go').disabled = to == null; $('go').classList.toggle('live', to != null); $('go').textContent = to == null ? 'Move' : home ? 'Escape!' : won?.why === 'caught' ? 'Catch the king!' : won?.why === 'ring' ? 'Close the ring!' : n ? `Capture ${n}` : 'Move here';
    $('hint').disabled = !on; $('undo').disabled = !match?.canUndo(); $('undo').hidden = !!match?.online; $('acts').classList.toggle('two', !!match?.online);
    const live = new Set(useful()); buttons.forEach((b, i) => { const yes = live.has(i); b.hidden = !yes; if (yes) { b.setAttribute('aria-label', label(i)); b.setAttribute('aria-pressed', String(i === from)); } });
  };
  const pick = (i) => {
    const again = turn.from === i, s = match.state; look = null; turn.from = again ? null : i; turn.to = null; refresh();
    if (again) { Cozy.sound('tick'); prompt(); return; }
    sound.lift(); const all = [...turn.moves.get(i).values()], ok = all.filter((m) => !m.repeat), takes = ok.filter((m) => m.taken.length).length, stop = all.length - ok.length;
    say(`${name(turn.seat)}, pick a square`);
    tip(`${s.board[i] === 'k' ? 'The king' : s.board[i] === 'a' ? 'This attacker' : 'This defender'} can go to ${plural(ok.length, 'square')}.${takes ? ` Red stars capture something.` : ''}${stop ? ' The gray cross would repeat the game.' : ''} ${touch ? 'Tap a square to see what happens there.' : 'Point at a square to see what happens there.'}`, stop ? 'repeat' : takes ? 'take' : 'choose');
  };
  /** One or two sentences about what the previewed move does. */
  const meaning = (from, to) => {
    const e = effect(from, to), n = e.taken.length, s = match.state, over = e.after.over, k = e.after.board.indexOf('k');
    if (over) return { corner: ['The king is home in the corner. This wins the game!', 'goal'], caught: ['This catches the king and wins the game!', 'king'], ring: ['This closes the ring around the king\'s whole side and wins the game!', 'ring'], stuck: ['The other side can\'t move any more. This wins the game!', 'stuck'] }[over.why];
    const out = []; let topic = 'choose'; const add = (t, about) => { out.push(t); topic = out.length === 1 ? about : topic; };
    if (n) add(`This captures ${plural(n, s.side === 'a' ? 'defender' : 'attacker')}.`, 'take');
    const missed = s.unarmed && s.side === 'd' ? rules.play(s.board, size, from, to).taken.length - n : 0; if (missed > 0) add(n ? 'The king is unarmed, so he takes nothing.' : 'This captures nothing, because the king is unarmed.', 'take');
    if (s.side === 'd') {
      if (e.lost) add(size === 7 || n ? 'Careful: the king could be caught right after this.' : 'Careful: then the attackers can catch your king.', 'king');
      else if (e.roads.length > 1) add('This opens two roads to a corner. One attacker can\'t block both!', 'road'); else if (e.roads.length && !e.was.roads.length) add('This opens a road to a corner. The attackers must block it.', 'road');
      else if (e.was.risk) add('This keeps your king safe for now.', 'king');
    } else {
      if (e.roads.length) add('Careful: the king still has an open road to a corner, so he would win.', 'road'); else if (e.was.roads.length) add('This blocks the king\'s road.', 'road');
      else if (e.threats.length) add('This threatens to catch the king on your next turn.', 'king');
      else if (beside(to, k)) add('This puts pressure on the king.', 'king');
    }
    if (out.length < 2 && !e.lost && e.risky && e.piece !== 'k') add(out.length ? 'But it could be captured there.' : 'Careful: this piece could be captured there next turn.', 'take');
    if (!out.length) add(e.piece === 'k' ? 'The king moves here. Nothing is captured.' : 'A safe square. Nothing is captured.', 'choose');
    return [out.join(' '), topic];
  };
  const preview = (i, quietly) => {
    if (turn.to === i) return; turn.to = i; shown = performance.now(); refresh(); if (i == null) return;
    const [text, about] = meaning(turn.from, i), n = turn.moves.get(turn.from).get(i).taken.length; if (!quietly) (n ? sound.peekTake : sound.peek)();
    if (quietly) return; tip(text + (touch && (match.done < 6 || !tipsOn) ? ' Tap again to do it.' : ''), about); if (touch) say(effect(turn.from, i).after.over ? 'Win the game?' : n ? `Capture ${n}?` : 'Move here?');
  };
  const go = () => { if (!turn || turn.to == null) return; const t = turn; turn = null; look = null; refresh(); hush = performance.now(); t.done({ type: 'move', from: t.from, to: t.to }); };
  const refuse = (i) => {
    const s = match.state, who = s.board[i];
    if (turn?.from != null) {
      const own = rules.sideOf(who) === s.side;
      if (own) { Cozy.sound('no'); shake(pieces.get(i)); askRing(i); return notice('That piece is boxed in and can\'t move now.', 'move'); }
      if (who !== '.' && !geo.rays[turn.from].some((r) => r.includes(i))) { turn.from = null; turn.to = null; return inspect(i); }
      Cozy.sound('no'); askRing(i); return notice(...whyNot(i));
    }
    askRing(i); if (who !== '.') { if (look === i) { look = null; refresh(); return turn ? prompt() : undefined; } if (turn && rules.sideOf(who) === s.side) { Cozy.sound('no'); shake(pieces.get(i)); return notice(`${the(who)[0].toUpperCase() + the(who).slice(1)}, boxed in for now. Move its neighbors first.`, 'move'); } return inspect(i); }
    look = null; refresh(); Cozy.sound('tick'); notice(...about(i));
  };
  /** A tap or click on the board. */
  const act = (p, pointer) => {
    const { i, good } = aim(p); if (i == null) { if (turn?.from != null) pick(turn.from); else if (look != null) { look = null; refresh(); } return; }
    if (!good) return refuse(i);
    if (turn.moves.has(i)) return pick(i);
    if (pointer !== 'mouse' && turn.to !== i) return preview(i);
    if (pointer !== 'mouse' && performance.now() - shown < 350) return; // a double tap is not a decision
    turn.to = i; go();
  };
  let down = null;
  addEventListener('pointerdown', (e) => { keys = false; touch = e.pointerType !== 'mouse'; if (moving && !e.target.closest('.topbar,dialog,.acts,.ask,.hello')) { skip(); hush = performance.now(); down = null; e.stopPropagation(); } }, true);
  hall.addEventListener('pointerdown', (e) => {
    if (moving || skipping || !match?.state || e.button) return; const p = at(e); down = { p, id: e.pointerId, slid: false, took: false };
    const { i, good } = aim(p); if (turn && good && turn.moves.has(i) && turn.from !== i) { pick(i); down.took = true; } // chosen on touch, so it can be dragged along
    try { hall.setPointerCapture(e.pointerId); } catch { /* already gone */ }
  });
  hall.addEventListener('pointermove', (e) => {
    if (!turn) return; const p = at(e);
    if (down && down.id === e.pointerId) { if (Math.hypot(p[0] - down.p[0], p[1] - down.p[1]) > 0.6) down.slid = true; if (down.slid && turn.from != null) { const n = nearest(p, [...turn.moves.get(turn.from)].filter(([, m]) => !m.repeat).map(([i]) => i)); preview(n.d < 0.8 ? n.i : null); } return; }
    if (e.pointerType !== 'mouse') return;
    const { i, good } = aim(p); hall.classList.toggle('can', !!good || (i != null && match.state.board[i] !== '.'));
    pieces.forEach((n, k) => n.classList.toggle('over', k === i && k !== turn.from && (good || match.state.board[k] !== '.')));
    if (turn.from != null) { const to = good && !turn.moves.has(i) ? i : null; if (turn.hinted && to == null) return; turn.hinted = false; preview(to); }
  });
  hall.addEventListener('pointerup', (e) => {
    if (!down || down.id !== e.pointerId) return; const d = down; down = null; if (!match?.state || moving) return;
    if (d.slid) { if (turn?.to != null) { if (e.pointerType === 'mouse') go(); else { const to = turn.to; turn.to = null; preview(to); } } return; }
    if (d.took) return; act(at(e), e.pointerType);
  });
  hall.addEventListener('pointercancel', () => { down = null; });
  hall.addEventListener('pointerleave', () => { if (!down && turn && !touch) { pieces.forEach((n) => n.classList.remove('over')); if (!turn.hinted) preview(null); } });
  $('go').onclick = go;
  $('undo').onclick = () => { if (!match.canUndo()) return; Cozy.sound('hop'); match.undo(); tip('The last move is taken back.', 'choose'); };
  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return; keys = true; if (moving && ['Enter', ' ', 'Escape'].includes(e.key) && !e.target.closest?.('.topbar,.side')) { skip(); e.preventDefault(); return; }
    if (e.key === 'Escape' && turn?.from != null) { const i = turn.from; pick(i); buttons[i].focus(); return; }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], here = document.activeElement?.dataset?.i; if (!dir || !turn) return;
    const live = useful(); let best = null, low = 1e9;
    if (here == null) { if (document.activeElement !== document.body) return; best = live[0]; } else for (const i of live) { const dx = X(i) - X(+here), dy = Y(i) - Y(+here), along = dx * dir[0] + dy * dir[1], off = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]); if (along > 0 && along + off * 2.2 < low) { low = along + off * 2.2; best = i; } }
    if (best != null) { buttons[best].focus(); e.preventDefault(); }
  });
  cells.addEventListener('focusin', (e) => { const i = +e.target.dataset.i; if (!turn || !keys) return; touch = false; if (turn.from != null && !turn.moves.has(i)) preview(i); else if (turn.to != null) preview(null); });
  cells.addEventListener('click', (e) => { const i = e.target.dataset.i; if (i == null || !turn) return; if (turn.moves.has(+i)) { pick(+i); buttons[i].focus(); } else { turn.to = +i; go(); } });

  /* ---------- hints ---------- */
  const nearCorner = (i) => geo.corners.some((c) => c !== i && Math.abs(X(c) - X(i)) + Math.abs(Y(c) - Y(i)) <= (size === 11 ? 2 : 1));
  const reason = (s, from, to) => {
    const e = foresee(s, from, to), n = e.taken.length, king = s.board.indexOf('k'), room = (b) => rules.movesFrom({ ...s, board: b, side: 'd', seen: [], over: null }, b.indexOf('k')).length;
    if (e.after.over) return { corner: 'The king reaches a corner. That wins!', caught: 'It catches the king. That wins!', ring: 'It closes the ring. That wins!', stuck: 'The other side can\'t move any more. That wins!' }[e.after.over.why];
    if (s.side === 'a') {
      if (e.was.roads.length && !e.roads.length) return 'It blocks the king\'s open road to the corner. You have to stop that now.';
      if (n) return `It captures ${plural(n, 'defender')}${e.risky ? '' : ', and your piece is safe there'}.`;
      if (e.threats.length) return 'It threatens to catch the king on your next turn.';
      if (nearCorner(to) && !nearCorner(from)) return 'It guards a corner, so the king can\'t get in there easily.';
      const less = room(s.board) - room(e.after.board); if (less > 1) return `It takes ${less} squares away from the king.`;
      return 'It tightens the net around the king without leaving a gap.';
    }
    if (e.was.risk && !e.lost) return from === king ? 'Your king could be caught there. This brings him to safety.' : 'It saves your king from being caught next turn.';
    if (e.roads.length > 1) return 'It opens two roads to a corner at once. One attacker can\'t block both!';
    if (n) return `It captures ${plural(n, 'attacker')}${e.risky ? '' : ', and your piece is safe there'}.`;
    if (e.roads.length) return 'It opens a road to a corner, so the attackers have to react.';
    const more = room(e.after.board) - room(s.board); if (from !== king && more > 0) return `It clears the way: your king gets ${plural(more, 'more square')} to go to.`;
    return from === king ? 'It brings the king to a freer place, with more ways out.' : 'It holds back the attackers and keeps your king\'s ways open.';
  };
  $('hint').onclick = async () => {
    if (!turn || turn.hinting) return; const t = turn, s = match.state; t.hinting = true; look = null; Cozy.sound('tap'); $('hint').disabled = true; $('hint').classList.add('busy');
    const a = await HnefataflAI.think(s, { level: 'hard', ms: 900, breathe: Cozy.breather(8) }); t.hinting = false; $('hint').classList.remove('busy'); if (turn !== t || !a) return;
    t.from = a.from; t.to = null; refresh(); preview(a.to, true); t.hinted = true; sound.many(); const why = reason(s, a.from, a.to);
    say(`Try this, ${name(t.seat)}`); tip(`${why} Press the yellow button to do it, or pick something else.`, 'choose'); if (!tipsOn) Cozy.toast(why, 4200);
  };

  /* ---------- a move, from start to end ---------- */
  const cheer = (i, text, tone = '') => { const n = el('div', { class: `cheer ${tone}` }, text); n.style.setProperty('--y', Y(i) < 2 ? Y(i) + 2 : Y(i) - 1.35); n.style.left = `${Math.max(27, Math.min(73, ((cx(i) + MARGIN) / (size + MARGIN * 2)) * 100))}%`; party(n, calm() ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }] : [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: 0.12 }, { transform: 'scale(1)', opacity: 1, offset: 0.2 }, { transform: 'scale(1)', opacity: 1, offset: 0.82 }, { transform: 'translateY(-60%)', opacity: 0 }], Math.max(1200, Cozy.ms(1500))); };
  const bits = (i, colors, n, far = 1.1, chip = '') => { if (calm()) return; const u = unit(); for (let k = 0; k < n; k++) { const b = el('i', { class: 'bit ' + chip, style: `--c:${colors[k % colors.length]}` }), a = (k / n) * 6.283 + Math.random() * 0.5, d = far * u * (0.5 + Math.random() * 0.7); spot(b, i); party(b, [{ transform: 'scale(.3)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - u * 0.25}px) scale(1) rotate(${120 + k * 30}deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${Math.cos(a) * d * 1.15}px,${Math.sin(a) * d * 1.1 + u * 0.3}px) scale(.3) rotate(${220 + k * 40}deg)`, opacity: 0 }], 650 + Math.random() * 450); } };
  const wave = (i, cls = '') => { if (calm()) return; const c = svgNode('circle', { class: `ring-out ${cls}`, cx: cx(i), cy: cy(i), r: 0.5 }); $('marks').append(c); setTimeout(() => c.remove(), 1400); };
  const thump = (k = 1) => { if (!calm() && !skipping) hall.animate([{ transform: 'none' }, { transform: `translate(${2 * k}px,${3 * k}px)` }, { transform: `translate(${-2 * k}px,${-k}px)` }, { transform: 'none' }], { duration: 220 }); };
  const NUMBER = ['', '', 'Double capture!', 'Triple capture!', 'Four at once!'];
  /** A captured piece: its two captors lean in, it wobbles, tips over and falls apart into chips. */
  const take = async (i, to, k, alive) => {
    const n = pieces.get(i); if (!n) return; const dx = X(i) - X(to), dy = Y(i) - Y(to), u = unit(), far = pieces.get(i + dx + dy * size), hero = pieces.get(to);
    n.classList.remove('doomed'); n.classList.add('hit'); wave(i, 'red');
    if (!calm() && !skipping) { const push = (m, s) => m && play(m.lastChild, [{ transform: 'none' }, { transform: `translate(${dx * s * u * 0.2}px,${dy * s * u * 0.2}px) scale(1.06)`, offset: 0.4 }, { transform: 'none' }], 330); push(hero, 1); if (far && X(i) + dx >= 0 && X(i) + dx < size) push(far, -1); await play(n.lastChild, [{ transform: 'none' }, { transform: 'rotate(-9deg) scale(1.08)' }, { transform: 'rotate(8deg) scale(1.08)' }, { transform: 'rotate(-5deg)' }], 260); if (!alive()) return; }
    sound.capture(k); thump(1 + k * 0.6); bits(i, n.kind === 'a' ? ['#8a5a3c', '#5f3822', '#c89566'] : ['#fff0cd', '#ecca92', '#b98549'], 9 + k * 4, 1.05, 'chip');
    pieces.delete(i); const lean = dx ? Math.sign(dx) : k % 2 ? -1 : 1; n.classList.add('gone');
    play(n, calm() ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none', opacity: 1 }, { transform: `translateY(-${u * 0.25}px) rotate(${lean * 40}deg)`, opacity: 1, offset: 0.35 }, { transform: `translateY(${u * 0.2}px) rotate(${lean * 100}deg) scale(.7)`, opacity: 0 }], 520, 'ease-in').then(() => n.remove());
  };
  const travel = async (n, from, to, alive) => {
    const dx = X(to) - X(from), dy = Y(to) - Y(from), dist = Math.abs(dx) + Math.abs(dy), u = unit(), king = n.kind === 'k', ms = (king ? 340 : 260) + dist * (king ? 105 : 82);
    n.classList.add('top'); if (!skipping) sound.slide(Cozy.ms(ms) / 1000, king);
    const tilt = dx ? Math.sign(dx) * 5 : 0; if (!calm()) play(n.lastChild, [{ transform: 'none' }, { transform: `translateY(-5%) rotate(${tilt}deg)`, offset: 0.25 }, { transform: `translateY(-5%) rotate(${tilt}deg)`, offset: 0.75 }, { transform: 'none' }], ms, 'linear');
    if (!calm() && !skipping) for (let k = 1; k < dist; k++) setTimeout(() => { if (!alive() || skipping) return; const b = el('i', { class: 'dust' }); spot(b, from + Math.sign(dx) * k + Math.sign(dy) * k * size); party(b, [{ transform: 'scale(.4)', opacity: 0.8 }, { transform: 'scale(1.7)', opacity: 0 }], 600); }, Cozy.ms(ms) * (0.12 + (0.76 * k) / dist));
    await play(n, [{ transform: 'none' }, { transform: `translate(${dx * u}px,${dy * u}px)` }], ms, 'cubic-bezier(.45,.05,.35,1)'); if (!alive()) return;
    pieces.delete(from); pieces.set(to, n); spot(n, to); n.classList.remove('top'); sound.land(king); wave(to, king ? 'gold' : ''); if (!calm() && !skipping) play(n.lastChild, [{ transform: 'scale(1.09,.9)' }, { transform: 'none' }], 160);
  };
  const sideCheer = (side, times = 3) => { if (!calm()) [...pieces].filter(([, n]) => rules.sideOf(n.kind) === side && !n.fallen).sort((a, b) => a[0] - b[0]).forEach(([, n], i) => n.lastChild.animate([{ transform: 'none' }, { transform: 'translateY(-26%) rotate(-5deg)' }, { transform: 'none' }, { transform: 'translateY(-26%) rotate(5deg)' }, { transform: 'none' }], { duration: 760, delay: (i % 8) * 70, iterations: times, easing: 'ease-in-out' })); };
  /** Attackers that hold the ring, in order around the king. */
  const ringOf = (board) => {
    const inside = new Set([board.indexOf('k')]), todo = [...inside], wall = new Set();
    while (todo.length) { const i = todo.pop(); for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const a = X(i) + x, b = Y(i) + y, j = b * size + a; if (a < 0 || b < 0 || a >= size || b >= size) continue; if (board[j] === 'a') wall.add(j); else if ((!x || !y) && !inside.has(j)) { inside.add(j); todo.push(j); } } }
    const mx = [...inside].reduce((t, i) => t + X(i), 0) / inside.size, my = [...inside].reduce((t, i) => t + Y(i), 0) / inside.size; return [...wall].sort((a, b) => Math.atan2(Y(a) - my, X(a) - mx) - Math.atan2(Y(b) - my, X(b) - mx));
  };
  /** The last moment of the game. */
  const ending = async (before, after, alive) => {
    const { why, winner } = after.over, to = after.last.to; hall.dataset.end = why; document.querySelectorAll('.gate.open').forEach((g) => g.classList.remove('open')); $('roads').innerHTML = ''; $('danger').innerHTML = ''; drawLast(null);
    if (why === 'corner') {
      const king = pieces.get(to); hall.style.setProperty('--ex', cx(to) + MARGIN); hall.style.setProperty('--ey', cy(to) + MARGIN); say('The king escapes!'); tip('He reached a corner, and his side wins the game.', 'goal');
      sound.door(); document.querySelector(`.gate[data-c="${to}"]`).classList.add('open'); king.classList.add('glory'); await nap(500); if (!alive()) return;
      sound.escape(); cheer(to, 'The king is free!', 'gold'); if (!calm()) play(king.lastChild, [{ transform: 'none' }, { transform: 'translateY(-32%) scale(1.35)', offset: 0.3 }, { transform: 'translateY(-32%) scale(1.35)', offset: 0.75 }, { transform: 'scale(1.12)' }], 1700, 'ease-in-out');
      for (let k = 0; k < 4 && alive(); k++) { bits(to, ['#ffd970', '#fff6d8', color('d')], 14, 2.2 + k * 0.6); wave(to, 'gold'); if (k === 0) sideCheer('d'); await nap(420); }
    } else if (why === 'caught') {
      const k = after.last.taken.find((t) => before.board[t] === 'k'), king = pieces.get(k), ring = geo.rays[k].map((r) => r[0]).filter((i) => after.board[i] === 'a');
      hall.style.setProperty('--ex', cx(k) + MARGIN); hall.style.setProperty('--ey', cy(k) + MARGIN); say('The king is caught!'); tip(size === 7 && !beside(k, geo.throne) && k !== geo.throne ? 'He was closed in from two opposite sides.' : 'He was closed in from every side.', 'king'); king.classList.add('scared'); await nap(420);
      for (let i = 0; i < ring.length && alive(); i++) { const n = pieces.get(ring[i]), u = unit(); sound.close(i); thump(1 + i * 0.5); wave(ring[i], 'red'); if (!calm()) play(n.lastChild, [{ transform: 'none' }, { transform: `translate(${(X(k) - X(ring[i])) * u * 0.22}px,${(Y(k) - Y(ring[i])) * u * 0.22}px) scale(1.1)`, offset: 0.4 }, { transform: 'none' }], 420); await nap(300); }
      if (!alive()) return; sound.fall(); king.classList.remove('scared'); king.classList.add('fallen'); king.fallen = true; pieces.delete(k); cheer(k, 'The king is caught!', 'dark');
      if (!calm()) { const u = unit(), side = X(k) > size / 2 ? -1 : 1; play(king.querySelector('.crown'), [{ transform: 'none' }, { transform: `translate(${side * u * 0.35}px,${-u * 0.75}px) rotate(${side * 80}deg)`, offset: 0.35 }, { transform: `translate(${side * u * 0.62}px,${u * 0.5}px) rotate(${side * 200}deg)`, offset: 0.7 }, { transform: `translate(${side * u * 0.7}px,${u * 0.42}px) rotate(${side * 193}deg)` }], 900, 'ease-in-out', { fill: 'forwards' }); play(king.querySelector('.pic'), [{ transform: 'none' }, { transform: 'rotate(-14deg) translateY(4%)' }], 700, 'ease-out', { fill: 'forwards' }); }
      await nap(750); if (!alive()) return; sound.caught(); sideCheer('a', 2); await nap(1300);
    } else if (why === 'ring') {
      const ring = ringOf(after.board); say('The ring is closed!'); tip('Nobody on the king\'s side can reach the edge any more. The attackers win.', 'ring');
      const line = svgNode('path', { class: 'chain', d: '' }); $('marks').append(line); let d = '';
      for (let i = 0; i <= ring.length && alive(); i++) { const j = ring[i % ring.length]; d += `${i ? 'L' : 'M'}${cx(j)} ${cy(j)}`; line.setAttribute('d', d); if (i < ring.length) { sound.link(i); hop(pieces.get(j)); pieces.get(j)?.classList.add('show'); } await nap(1500 / ring.length); }
      if (!alive()) return; sound.caught(); cheer(ring[0], 'The ring is closed!', 'dark'); thump(2); sideCheer('a', 2); await nap(1500);
    } else { say('No move left!'); tip(`${name(rules.seat(after, rules.other(winner)))} can't move any piece, and so loses the game.`, 'stuck'); pieces.forEach((n) => { if (rules.sideOf(n.kind) !== winner) shake(n); }); Cozy.sound('no'); cheer(to, 'No move left!', 'dark'); await nap(900); sideCheer(winner, 2); await nap(900); }
  };

  /** What a move did, told while it happens. */
  const told = (before, after) => {
    const { from, to, taken } = after.last, who = name(rules.turn(before)), piece = before.board[from], roads = rules.openRoads(after), n = taken.length;
    const did = piece === 'k' ? `${who} moves the king` : `${who} moves ${the(piece)}`;
    if (after.over) return [`${did}.`, 'goal'];
    if (n) return [`${did} and captures ${n === 1 ? the(before.board[taken[0]]) : plural(n, before.board[taken[0]] === 'a' ? 'attacker' : 'defender')}.`, 'take'];
    if (rules.openRoads(before).length && !roads.length && piece === 'a') return [`${did} into the king's road. It is blocked.`, 'road'];
    if (before.side === 'd' && roads.length) return [`${did}. A road to a corner is open!`, 'road'];
    if (piece === 'a' && nearCorner(to) && !nearCorner(from)) return [`${did} to guard a corner.`, 'last'];
    if (piece === 'a' && beside(to, after.board.indexOf('k'))) return [`${did} right next to the king.`, 'king'];
    return [`${did} ${plural(Math.abs(X(to) - X(from)) + Math.abs(Y(to) - Y(from)), 'square')}.`, 'last'];
  };

  /* ---------- advice at the start of a turn ---------- */
  const advise = (s) => {
    const mine = s.side, roads = warnOn ? rules.openRoads(s) : [], risk = warnOn && rules.kingThreats(s).length, story = s.last && match.done ? told(match.states.at(-2), s)[0] + ' ' : '';
    if (mine === 'd') {
      if (roads.length) return ['The golden road is open. Bring your king to the corner!', 'road'];
      if (risk) return ['Your king is in danger! He could be caught next turn. Move him, or block or capture an attacker.', 'king'];
    } else {
      if (risk) return ['The king is almost caught. Look for the move that closes the trap!', 'king'];
      if (roads.length) return [roads.length > 1 ? 'The king has two open roads to a corner. You can only block one, unless you catch him.' : 'The king has an open road to a corner. Block it now, or he escapes!', 'road'];
    }
    if (s.moves < 2) return [mine === 'a' ? `You play the dark attackers. Catch the king before he reaches a corner. You move first.` : 'You guard the king. Bring him to any corner to win.', 'goal'];
    if (s.moves < 4) return [s.unarmed && mine === 'd' ? 'Close an enemy between two of your defenders to capture it. Your king is unarmed and can\'t help.' : 'Close an enemy between two of your pieces to capture it.', 'take'];
    if (s.moves < 6) return [mine === 'a' ? 'Guard the corners first, then close in from all sides.' : 'Clear a way to the edge. From there the king can run to a corner.', 'goal'];
    return [story + (mine === 'a' ? 'Keep the king away from the corners.' : 'Find your king a way to a corner.'), 'last'];
  };
  const prompt = () => { const s = match.state, side = rules.side(s, turn.seat); say(`${name(turn.seat)}, move ${side === 'a' ? 'an attacker' : 'the king or a defender'}`); tip(...advise(s)); };

  const figureRules = () => `<p>Say it "neffa-taffle". It means something like "the king's board", and Vikings played it more than a thousand years ago.</p>
    <p><b>One side has a king and his defenders, the other side has twice as many attackers.</b> The king wants to escape. The attackers want to catch him.</p>
    <h3>Moving</h3><p>Every piece slides in a straight line, as far as you like, but never over another piece. The attackers move first. Only the king may stop on the throne in the middle or on a corner. The others may slide over the empty throne.</p>
    <h3>Capturing</h3>${pair([F(['dxd']), 'Close an enemy between two of your pieces.'], [F(['cxd']), 'An empty corner or the empty throne counts as a partner.'])}<p>Moving between two enemies yourself is safe. One move can capture several pieces. ${match?.state?.unarmed ? '' : 'The king can help. '}The throne doesn't count while the king stands on it.</p>${match?.state?.unarmed ? unarmedRule() : ''}
    <h3>The king's side wins</h3>${pair([F(['c...k'], [[4.1, 0.5, 1.2, 0.5]]), 'The king reaches any corner.'])}
    <h3>The attackers win</h3>${pair([F(['aka']), 'Small board: the king stands between two attackers.'], [F(['.a.', 'aka', '.a.']), 'Large board, or on the throne: attackers on all four sides.'], [F(['.a.', 'akt', '.a.']), 'Beside the throne: on the three other sides.'])}
    <p>On the large board, the king can't be caught at the edge. The attackers also win by closing an unbroken ring around the king and all his defenders.</p>
    <h3>Two more rules</h3><p>If you can't move, you lose. And a move may not make the same position for the third time.</p>
    <h3>Good to know</h3><ul><li><b>Attackers:</b> guard the corners first, then tighten the net slowly.</li><li><b>King's side:</b> open two roads at once. One attacker can't block both.</li><li>Tap any piece or square to learn about it. Tap during a move to skip ahead.</li><li>The king's side usually has it easier. Play twice and swap sides: whoever wins as the attackers can be proud.</li>${match?.state?.unarmed ? '' : '<li>On the small board you can choose an unarmed king when you start a new game. He can\'t help capture, which makes the game fairer for the attackers.</li>'}</ul>`;

  const howTo = el('div', { html: figureRules() }); // begin() fills it in again for the game on the table
  match = Cozy.match({
    id: 'hnefatafl', title: 'Hnefatafl', rules, undo: true, pace: 420, howTo,
    setup: { counts: [2], seats: { 2: ['red', 'blue'] }, options: [{ id: 'board', label: 'Board', value: 7, choices: [{ value: 7, label: 'Quick 7 × 7' }, { value: 11, label: 'Classic 11 × 11' }] }, { id: 'side', label: 'Red plays', value: 'king', choices: [{ value: 'king', label: 'The king\'s side' }, { value: 'attackers', label: 'The attackers' }] }, { id: 'king', label: 'King', value: 'armed', choices: [{ value: 'armed', label: 'Can capture' }, { value: 'unarmed', label: 'Unarmed' }] }] },

    begin(m) {
      match = m; howTo.innerHTML = figureRules(); run++; turn = null; look = null; moving = skipping = false; down = null; [...waits].forEach((end) => end()); anims.forEach((a) => a.cancel()); anims.clear(); delete hall.dataset.end; $('marks').innerHTML = '';
      document.querySelectorAll('.gate.open').forEach((g) => g.classList.remove('open'));
      document.body.classList.toggle('new-here', !Cozy.store.get('hnefatafl:taught'));
      if (dealt === m.start) { $('pieces').querySelectorAll('.p').forEach((n) => { if (![...pieces.values()].includes(n)) n.remove(); else n.classList.remove('top', 'show', 'hit', 'glory', 'scared'); }); return; } // undo: keep the pieces, draw() slides them back
      dealt = m.start; $('pieces').replaceChildren(); pieces = new Map(); sparks.replaceChildren(...embers()); build(m.state.size); $('last').innerHTML = '';
      $('players').dataset.n = 2; $('players').replaceChildren();
      rows = m.players.map((p, seat) => { const side = rules.side(m.state, seat), sc = el('span', { class: 'score' }), button = el('button', { type: 'button', onclick: () => lookAt(seat) }), row = el('li', { style: `--c:${hex(p.color)}` }, el('img', { class: 'who', alt: '', src: side === 'a' ? picture('a', hex(p.color)) : kingWhole(hex(p.color)) }), el('span', { class: 'name' }, p.name, el('small', {}, side === 'a' ? 'Attackers' : m.state.unarmed ? 'Unarmed king' : 'King\'s side')), sc, button); $('players').append(row); return { row, score: sc, button }; });
      [...m.state.board].forEach((c, i) => { if (c !== '.') pieces.set(i, make(c, i)); });
      if (!m.done && !calm()) pieces.forEach((n, i) => { const d = Math.max(Math.abs(X(i) - (size - 1) / 2), Math.abs(Y(i) - (size - 1) / 2)); n.animate([{ transform: 'translateY(-130%)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.7 }, { transform: 'translateY(-9%)', offset: 0.85 }, { transform: 'none' }], { duration: 460, delay: 80 + d * 130 + (X(i) * 37 % 90), fill: 'backwards', easing: 'ease-out' }); });
      if (!m.done && m.setup.round) Cozy.toast(`New game, sides swapped: ${name(rules.seat(m.state, 'd'))} has the king`, 3200);
    },

    draw(state, m) {
      match = m; settle(state.board); score(state); active(rules.turn(state)); if (!state.over) { drawLast(state.last, rules.other(state.side)); drawDanger(state); } refresh();
    },

    async show(action, before, after, m) {
      const mine = run, alive = () => mine === run, { from, to } = action, seat = rules.turn(before), kind = m.kind(seat), piece = pieces.get(from), { taken } = after.last; if (!piece) return;
      turn = null; look = null; moving = true; skipping = false; refresh(); active(seat); $('roads').innerHTML = ''; $('danger').innerHTML = ''; pieces.forEach((n) => n.classList.remove('scared', 'show'));
      try {
        const [text, about] = told(before, after); say(`${name(seat)} moves ${the(before.board[from])}`); tip(text, about); if (after.moves < 3 && !after.over) tip(`${text} Tap the board to skip ahead.`, about);
        if (kind !== 'human') { drawLast(null); piece.classList.add('up'); sound.lift(); await nap(430); piece.classList.remove('up'); if (!alive()) return; }
        drawLast({ from, to, taken: [] }, before.side); await travel(piece, from, to, alive); if (!alive()) return;
        const victims = taken.filter((t) => before.board[t] !== 'k');
        if (victims.length) { await nap(kind === 'human' ? 60 : 160); for (let k = 0; k < victims.length && alive(); k++) { await take(victims[k], to, k, alive); await nap(victims.length > 1 ? 300 : 260); } if (!alive()) return; score(after); if (victims.length > 1) { sound.many(); cheer(to, NUMBER[victims.length], 'gold'); bits(to, ['#ffd970', '#fff6d8'], 10, 1.5); await nap(500); } }
        if (!alive()) return; if (after.over) { await nap(200); if (alive()) await ending(before, after, alive); return; }
        drawLast(after.last, before.side); const { roads, risk } = drawDanger(after);
        if (before.side === 'a' && risk) { sound.danger(); if (!calm()) hall.animate([{ filter: 'none' }, { filter: 'brightness(.82) saturate(1.2)' }, { filter: 'none' }], { duration: Cozy.ms(600) }); cheer(after.board.indexOf('k'), 'The king is in danger!', 'dark'); await nap(620); }
        else if (before.side === 'd' && roads.length) { sound.road(); cheer(to, roads.length > 1 ? 'Two open roads!' : 'An open road!', 'gold'); await nap(620); }
        await nap(kind === 'human' ? 80 : 300);
      } finally { if (alive()) moving = skipping = false; piece.classList.remove('top', 'up'); }
    },

    ask(state, seat, { signal, match: m }) {
      return new Promise((done) => {
        const moves = new Map(); [...state.board].forEach((c, i) => { if (c !== '.' && rules.sideOf(c) === state.side) { const l = rules.movesFrom(state, i); if (l.length) moves.set(i, new Map(l.map((x) => [x.to, x]))); } });
        turn = { seat, moves, from: null, to: null, done, effects: new Map() };
        signal.addEventListener('abort', () => { if (turn?.done === done) { turn = null; refresh(); } }, { once: true });
        refresh(); prompt(); if (m.locals().length < 2) Cozy.sound('turn');
        if (keys && (document.activeElement === document.body || !document.activeElement)) buttons[[...moves.keys()].find((i) => state.board[i] === 'k') ?? [...moves.keys()][0]]?.focus();
      });
    },
    async think(state, seat, { signal, match: m }) { const a = await HnefataflAI.think(state, { level: m.setup.level, breathe: Cozy.breather(8), signal, random: () => Cozy.randomInt(2 ** 30) / 2 ** 30 }); return a ? { type: 'move', from: a.from, to: a.to } : new Promise(() => {}); },
    wait(state, seat, { match: m }) { const far = m.kind(seat) === 'online'; say(far ? `Waiting for ${name(seat)}` : `${name(seat)} is thinking`); if (state.last) tip(...told(m.states.at(-2), state)); else tip(`${name(seat)} plays the dark attackers and moves first. ${m.locals().length ? 'You guard the king: bring him to a corner.' : 'The king wants to reach a corner.'}`, 'goal'); },

    result(state, m) {
      const w = rules.seat(state, state.over.winner), l = 1 - w, human = m.kind(w) !== 'computer', took = (side) => { const foe = side === 'a' ? 'd' : 'a'; return TOTAL[size][foe] - count(state, foe); }, a = took('a') , d = took('d');
      const why = { corner: `The king escaped to a corner.`, caught: `The attackers caught the king.`, ring: `The attackers closed the ring around the king and all his defenders.`, stuck: `${esc(name(l))} had no move left.` }[state.over.why], c = hex(m.players[w].color);
      say(`${name(w)} wins!`); tip('Good game! "Play again" swaps the sides.', 'goal');
      return { title: `${name(w)} wins!`, hex: c, cheer: human, body: `<div class="finale"><img src="${state.over.winner === 'a' ? picture('a', c) : kingWhole(c)}" alt=""><div><p><b>${why}</b></p><p>${plural(Math.ceil(state.moves / 2), 'round')}. ${a || d ? `The attackers captured ${a ? plural(a, 'defender') : 'nobody'}, the king's side captured ${d ? plural(d, 'attacker') : 'nobody'}.` : 'Not a single piece was captured.'}</p></div></div><p class="fact">Play again and you swap sides. ${state.over.winner === 'd' ? `Can ${esc(name(w))} catch the king too?` : `Can ${esc(name(w))} also save the king?`}</p>` };
    },
  });

  /* ---------- small life on the table ---------- */
  const embers = () => (calm() ? [] : [8, 24, 47, 68, 88].map((x, i) => el('i', { class: 'ember', style: `left:${x}%;animation-delay:${-i * 2.3}s;--w:${i % 2 ? 26 : -22}px` })));
  let tick = 0;
  setInterval(() => { // now and then somebody shifts their weight
    if (calm() || document.hidden || !pieces.size || moving) return; tick++;
    const all = [...pieces.values()], n = tick % 3 ? all[(tick * 7919) % all.length] : all.find((p) => p.kind === 'k'); if (!n) return;
    if (n.kind === 'k') { n.classList.add('glint'); setTimeout(() => n.classList.remove('glint'), 1200); } else n.lastChild.animate([{ transform: 'none' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'none' }], { duration: 900, easing: 'ease-in-out' });
  }, 2600);
  match.boot(); window.match = match; // for tests
})();
