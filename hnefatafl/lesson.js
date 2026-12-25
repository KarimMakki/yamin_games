/* The one-minute lesson: four tiny puzzles on a small board of its own. Uses the real rules. */
(() => {
  'use strict';
  const { el } = Cozy, rules = HnefataflRules, { MARGIN, picture, kingWhole, plate, sound } = TaflArt, N = 7;
  const STEPS = [
    { side: 'd', text: 'Pieces slide in a straight line, as far as you like. Tap the light warrior, then a marked square.', rows: '....... ....... .d..... ....... ....... ....... .......', ok: () => true, done: 'That is all there is to moving.' },
    { side: 'd', text: 'To capture, close an enemy between two of your pieces. Take the dark attacker!', rows: '....... ....... .da...d ....... ....... ....... .......', ok: (s) => s.last.taken.length, done: 'Captured! It works the same way for both sides.', unarmed: 'But in this game the king is unarmed: he can\'t help capture.', no: 'Not yet. Stop right next to the dark piece.' },
    { side: 'd', text: 'The king\'s side wins when the king reaches a corner. Bring him home!', rows: '...k.a. ....d.. ....... ....... ....... .a..... .......', ok: (s) => s.over?.why === 'corner', done: 'Escaped! That wins the game.', no: 'Move the king all the way into the corner with the knot.' },
    { side: 'a', text: 'Now you are the dark attackers. Catch the king between two of your pieces.', rows: '....... ....... ....... ....... .ak...a ....... ..d....', ok: (s) => s.over?.why === 'caught', done: 'Caught! That wins the game for the attackers.', no: 'He got away. Stop right next to the king, on his free side.' },
  ];
  /** Resolves when the lesson is finished or skipped. */
  const open = ({ attackers, kings, unarmed = false }) => {
    const stop = new AbortController(), text = el('p', { class: 'teach', 'aria-live': 'polite' }), dots = el('div', { class: 'dots', 'aria-hidden': 'true' }, STEPS.map(() => el('i'))), board = el('div', { class: 'hall mini' }), next = el('button', { type: 'button', class: 'btn primary next', hidden: true });
    board.style.setProperty('--n', N + MARGIN * 2);
    const frame = el('div', { class: 'layer plate wood-dark', html: plate(N) }), men = el('div', { class: 'layer' }), grid = el('div', { class: 'layer cells taps' }); board.append(frame, men, grid);
    let k = 0, s, from = null, moves = [], busy = false, pics = new Map();
    const at = (n, i) => { n.style.setProperty('--x', i % N); n.style.setProperty('--y', Math.floor(i / N)); };
    const squares = Array.from({ length: N * N }, (_, i) => { const b = el('button', { type: 'button', onclick: () => tap(i) }); at(b, i); return b; }); grid.append(...squares);
    const mark = () => { moves = from == null ? [] : rules.movesFrom(s, from); squares.forEach((b, i) => { const m = moves.find((x) => x.to === i), own = !busy && rules.sideOf(s.board[i]) === s.side && rules.movesFrom(s, i).length; b.className = m ? (m.taken.length ? 'go hit' : 'go') : ''; b.disabled = busy || !(m || own); b.setAttribute('aria-label', `${rules.square(N, i)}${m ? ', move here' : own ? ', your piece' : ''}`); pics.get(i)?.classList.toggle('ready', !!own); pics.get(i)?.classList.toggle('up', from === i); }); };
    const set = (step) => {
      k = step; const { rows, side, text: t } = STEPS[k], b = rows.split(' ').join(''); s = { size: N, unarmed, board: b, side, kingSeat: 0, seen: [], last: null, moves: 0, over: null }; from = null; busy = false; next.hidden = true; text.textContent = t;
      [...dots.children].forEach((d, i) => d.classList.toggle('on', i <= k)); men.replaceChildren(); pics = new Map();
      [...b].forEach((c, i) => { if (c === '.') return; const n = el('div', { class: 'p ' + c }, el('i', { class: 'shade' }), el('i', { class: 'body' }, el('i', { class: 'pic', style: `background-image:url("${c === 'k' ? kingWhole(kings) : picture(c, c === 'a' ? attackers : kings)}")` }))); at(n, i); men.append(n); pics.set(i, n); }); mark();
    };
    const tap = async (i) => {
      if (busy) return; const m = moves.find((x) => x.to === i); if (!m) { from = from === i ? null : i; sound.lift(); mark(); return; }
      const step = STEPS[k], n = pics.get(from), u = board.clientWidth / (N + MARGIN * 2), dx = (i % N) - (from % N), dy = Math.floor(i / N) - Math.floor(from / N), now = k; let after;
      try { after = rules.apply(s, { type: 'move', from, to: i }); } catch { return; }
      busy = true; from = null; mark(); sound.slide(0.45); await n.animate([{ transform: 'none' }, { transform: `translate(${dx * u}px,${dy * u}px)` }], { duration: Cozy.reducedMotion() ? 1 : 260 + 70 * Math.abs(dx + dy), easing: 'cubic-bezier(.45,.05,.35,1)' }).finished; at(n, i); sound.land();
      if (now !== k || !board.isConnected) return;
      if (!step.ok(after)) { Cozy.sound('no'); text.textContent = step.no; await Cozy.sleep(1100); if (board.isConnected && now === k) { set(k); text.textContent = step.no; } return; }
      after.last.taken.forEach((t, j) => { const v = pics.get(t); sound.capture(j); v.animate([{ transform: 'none', opacity: 1 }, { transform: 'rotate(80deg) scale(.7)', opacity: 0 }], { duration: 450, fill: 'forwards', easing: 'ease-in' }); });
      Cozy.sound('good'); text.textContent = step.done + (unarmed && step.unarmed ? ' ' + step.unarmed : ''); const last = k === STEPS.length - 1; next.textContent = last ? 'Let\'s play!' : 'Next'; next.hidden = false; next.focus({ preventScroll: true });
    };
    next.onclick = () => { Cozy.sound('tap'); if (k === STEPS.length - 1) stop.abort(); else set(k + 1); };
    set(0);
    return Cozy.dialog({ title: 'Learn in one minute', body: el('div', { class: 'lesson' }, dots, text, board, el('div', { class: 'nextrow' }, next)), closable: true, signal: stop.signal, actions: [{ label: 'Skip lesson', value: false }] });
  };
  window.TaflLesson = { open };
})();
