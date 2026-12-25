/* Surakarta: pure rules, for the browser and for Node. See BRIEF.md.
   The board is a string of 36 characters, row by row from the top: 'a' is the first seat (starts at the bottom), 'b' the other, '.' empty.
   A capture travels along one of two circuits. Each circuit is a closed track of 24 crossings: four whole lines, joined by a loop at every corner. */
(function (root) {
  'use strict';
  const N = 6, CELLS = N * N, at = (r, c) => r * N + c, row = (i) => Math.floor(i / N), col = (i) => i % N, other = (side) => 1 - side, MARK = 'ab';
  /** The track through the lines `k` in from each edge: 0 is the small loops (second lines), 1 the large loops (third lines). After every sixth crossing comes a corner loop. */
  const track = (k) => { const m = N - 1 - k, t = []; for (let c = 0; c < N; c++) t.push(at(k, c)); for (let r = 0; r < N; r++) t.push(at(r, m)); for (let c = N - 1; c >= 0; c--) t.push(at(m, c)); for (let r = N - 1; r >= 0; r--) t.push(at(r, k)); return t; };
  const TRACKS = [track(1), track(2)], LONG = 24;
  /** Where each crossing lies on each track: SPOTS[track][cell] = positions, none for the edge crossings that no loop reaches. */
  const SPOTS = TRACKS.map((t) => { const s = Array.from({ length: CELLS }, () => []); t.forEach((cell, p) => s[cell].push(p)); return s; });
  const NEAR = Array.from({ length: CELLS }, (_, i) => { const l = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const r = row(i) + dr, c = col(i) + dc; if ((dr || dc) && r >= 0 && r < N && c >= 0 && c < N) l.push(at(r, c)); } return l; });
  const START = 'bbbbbb' + 'bbbbbb' + '......' + '......' + 'aaaaaa' + 'aaaaaa';

  /** Every capture one piece can make: { from, to, track, start, dir, steps, loops }. With several ways to the same enemy, only the shortest. */
  const capturesFrom = (board, from) => {
    const me = board[from], best = new Map(); if (me === '.') return [];
    for (let k = 0; k < 2; k++) for (const start of SPOTS[k][from]) for (const dir of [1, -1]) {
      let p = start, loops = 0;
      for (let steps = 1; steps <= LONG; steps++) {
        if (dir > 0 ? p % N === N - 1 : p % N === 0) loops++; p = (p + dir + LONG) % LONG;
        const cell = TRACKS[k][p], what = cell === from ? '.' : board[cell]; if (what === '.') continue; // its own starting place counts as empty
        if (what !== me && loops > 0 && !(best.get(cell)?.steps <= steps)) best.set(cell, { from, to: cell, track: k, start, dir, steps, loops }); break;
      }
    }
    return [...best.values()];
  };
  const stepsFrom = (board, from) => (board[from] === '.' ? [] : NEAR[from].filter((to) => board[to] === '.').map((to) => ({ from, to })));
  const movesFrom = (state, from) => (state.board[from] !== MARK[state.side] ? [] : [...capturesFrom(state.board, from), ...stepsFrom(state.board, from)]);
  const moves = (state) => { const l = []; for (let i = 0; i < CELLS; i++) if (state.board[i] === MARK[state.side]) l.push(...movesFrom(state, i)); return l; };
  const count = (board, side) => { let n = 0; for (const c of board) if (c === MARK[side]) n++; return n; };
  /** The crossings of `side` that the other one could capture right now. */
  const threats = (board, side) => { const hit = new Set(); for (let i = 0; i < CELLS; i++) if (board[i] === MARK[other(side)]) capturesFrom(board, i).forEach((m) => hit.add(m.to)); return [...hit]; };
  /** The way a capture goes, for drawing: a list of { cell } and { loop: corner, track } in order, starting with the piece's own crossing. Corners count 0 top left, 1 top right, 2 bottom right, 3 bottom left. */
  const path = (m) => { const out = [{ cell: m.from }]; let p = m.start; for (let s = 0; s < m.steps; s++) { if (m.dir > 0 ? p % N === N - 1 : p % N === 0) out.push({ loop: m.dir > 0 ? (Math.floor(p / N) + 1) % 4 : Math.floor(p / N), track: m.track, dir: m.dir }); p = (p + m.dir + LONG) % LONG; out.push({ cell: TRACKS[m.track][p] }); } return out; };

  const Rules = {
    N, CELLS, TRACKS, NEAR, START, MARK, at, row, col, other, capturesFrom, stepsFrom, movesFrom, moves, count, threats, path, QUIET: 50,
    /** The first seat plays red from the bottom. Rematches take turns to begin. */
    create(setup) { const side = (setup.round || 0) % 2; return { board: START, side, turns: 0, quiet: 0, seen: { [START + side]: 1 }, last: null, over: null }; },
    turn(state) { return state.over ? null : state.side; },
    /** action: { from, to }. Landing on an enemy must be a capture around at least one loop; anything else is one step to an empty neighbor. */
    apply(state, action) {
      const { from, to } = action, { side } = state, b = state.board; if (state.over) throw new Error('the game is over');
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= CELLS || to >= CELLS || b[from] !== MARK[side]) throw new Error('not your piece');
      const take = b[to] === MARK[other(side)] ? capturesFrom(b, from).find((m) => m.to === to) : null;
      if (!take && !(b[to] === '.' && NEAR[from].includes(to))) throw new Error(b[to] === '.' ? 'a piece steps one crossing' : 'no way around a loop to that piece');
      const cells = [...b]; cells[from] = '.'; cells[to] = MARK[side]; const board = cells.join(''), next = other(side), key = board + next, seen = { ...state.seen, [key]: (state.seen[key] || 0) + 1 };
      const s = { board, side: next, turns: state.turns + 1, quiet: take ? 0 : state.quiet + 1, seen, last: { from, to, take: take ? { track: take.track, start: take.start, dir: take.dir, steps: take.steps, loops: take.loops } : null }, over: null };
      // the end: nothing left, nothing to do, the same position a third time, or fifty turns of peace. Then whoever has more pieces wins.
      const why = !count(board, next) ? 'all' : !moves(s).length ? 'stuck' : seen[key] >= 3 ? 'repeat' : s.quiet >= Rules.QUIET ? 'quiet' : null;
      if (why) { const mine = count(board, side), theirs = count(board, next); s.over = { why, winner: mine > theirs ? side : theirs > mine ? next : null }; }
      return s;
    },
  };
  if (typeof module !== 'undefined') module.exports = Rules; else root.SurakartaRules = Rules;
})(typeof window === 'undefined' ? globalThis : window);
