/* Hnefatafl, the Viking king game: pure rules, see BRIEF.md.
   Sides: 'a' attackers, 'd' the king's side. The board is one string, row by row: '.', 'a', 'd' (defender) or 'k' (king). */
(function (root) {
  'use strict';
  const START = {
    11: '...aaaaa...' + '.....a.....' + '...........' + 'a....d....a' + 'a...ddd...a' + 'aa.ddkdd.aa' + 'a...ddd...a' + 'a....d....a' + '...........' + '.....a.....' + '...aaaaa...',
    7: '...a...' + '...a...' + '...d...' + 'aadkdaa' + '...d...' + '...a...' + '...a...',
  };
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const GEO = {};
  /** Per board size: throne, corners, and for each square the four rays leading away from it. */
  const geo = (size) => GEO[size] || (GEO[size] = (() => {
    const throne = (size * size - 1) / 2, corners = [0, size - 1, size * (size - 1), size * size - 1], rays = [], edge = [];
    for (let i = 0; i < size * size; i++) {
      const x = i % size, y = (i - x) / size;
      edge.push(x === 0 || y === 0 || x === size - 1 || y === size - 1);
      rays.push(DIRS.map(([dx, dy]) => { const ray = []; for (let a = x + dx, b = y + dy; a >= 0 && b >= 0 && a < size && b < size; a += dx, b += dy) ray.push(b * size + a); return ray; }));
    }
    return { size, throne, corners, rays, edge, special: new Set([throne, ...corners]) };
  })());
  const other = (side) => (side === 'a' ? 'd' : 'a');
  const sideOf = (piece) => (piece === 'k' ? 'd' : piece);
  const key = (side, board) => side + board;

  /** Squares a piece can slide to, ignoring the repetition rule. */
  const reach = (board, size, from) => {
    const g = geo(size), out = [];
    for (const ray of g.rays[from]) for (const to of ray) {
      if (board[to] !== '.') break;
      if (board[from] === 'k' || !g.special.has(to)) out.push(to);
    }
    return out;
  };
  /** An empty corner or an empty throne closes a trap for either side. */
  const hostile = (board, g, at) => at !== undefined && board[at] === '.' && g.special.has(at);

  /** Is the king caught, given that an attacker has just moved next to him? */
  const caught = (board, size, king, by) => {
    const g = geo(size), sides = g.rays[king].map((r) => r[0]), foe = (i) => i !== undefined && board[i] === 'a';
    const nearThrone = king === g.throne || sides.includes(g.throne);
    if (size === 7 && !nearThrone) { const d = sides.indexOf(by), far = sides[(d + 2) % 4]; return foe(far) || hostile(board, g, far); }
    return sides.every((i) => foe(i) || (i === g.throne && board[i] === '.')); // against the edge one side is missing, so he is safe
  };
  /** What moving from -> to does to the board: { board, taken } where taken lists captured squares. An unarmed king never helps to capture. */
  const play = (board, size, from, to, unarmed = false) => {
    const g = geo(size), piece = board[from], side = sideOf(piece), b = board.split(''), taken = [];
    b[from] = '.'; b[to] = piece;
    if (unarmed && piece === 'k') return { board: b.join(''), taken };
    for (const ray of g.rays[to]) {
      const [victim, far] = ray;
      if (victim === undefined || b[victim] === '.' || sideOf(b[victim]) === side) continue;
      if (b[victim] === 'k') { if (caught(b, size, victim, to)) taken.push(victim); continue; }
      if (far !== undefined && ((b[far] !== '.' && sideOf(b[far]) === side && !(unarmed && b[far] === 'k')) || hostile(b, g, far))) taken.push(victim);
    }
    for (const t of taken) b[t] = '.';
    return { board: b.join(''), taken };
  };
  /** Have the attackers closed a ring around the king and every defender? Pieces never move diagonally, so diagonal links count. */
  const ringed = (board, size) => {
    const g = geo(size), seen = new Uint8Array(size * size), todo = [];
    g.edge.forEach((e, i) => { if (e && board[i] !== 'a') { seen[i] = 1; todo.push(i); } });
    while (todo.length) {
      const i = todo.pop();
      if (board[i] !== '.') return false;
      for (const [n] of g.rays[i]) if (n !== undefined && !seen[n] && board[n] !== 'a') { seen[n] = 1; todo.push(n); }
    }
    return true;
  };
  /** Positions that have been on the board twice already since the last capture; making one again is not allowed. */
  const twice = (state) => { const once = new Set(), two = new Set(); for (const k of state.seen) (once.has(k) ? two : once).add(k); return two; };

  /** All moves of the side to move from one square: [{ to, taken, repeat }]. Those with repeat are not allowed. */
  const movesFrom = (state, from, two = twice(state)) => {
    if (state.over || sideOf(state.board[from]) !== state.side) return [];
    return reach(state.board, state.size, from).map((to) => {
      const { board, taken } = play(state.board, state.size, from, to, state.unarmed);
      return { to, taken, repeat: two.size > 0 && two.has(key(other(state.side), board)) };
    });
  };
  const canMove = (state) => {
    const two = twice(state);
    for (let i = 0; i < state.board.length; i++) if (sideOf(state.board[i]) === state.side && movesFrom(state, i, two).some((m) => !m.repeat)) return true;
    return false;
  };
  /** Every allowed move: [{ from, to, taken }]. */
  const legal = (state) => {
    const two = twice(state), out = [];
    for (let from = 0; from < state.board.length; from++) if (state.board[from] !== '.') for (const m of movesFrom(state, from, two)) if (!m.repeat) out.push({ from, to: m.to, taken: m.taken });
    return out;
  };
  /** Corners the king could reach in one move, as paths of squares. */
  const openRoads = (state) => {
    const g = geo(state.size), king = state.board.indexOf('k');
    if (king < 0) return [];
    return g.rays[king].filter((ray) => ray.length && g.corners.includes(ray[ray.length - 1]) && ray.every((i) => state.board[i] === '.'));
  };
  /** Attacker moves that would catch the king right now. */
  const kingThreats = (state) => legal({ ...state, side: 'a', seen: [], over: null }).filter((m) => m.taken.some((t) => state.board[t] === 'k'));

  const Rules = {
    START, geo, sideOf, other, movesFrom, legal, openRoads, kingThreats, ringed, play,
    /** Which side a seat plays, 'a' or 'd'. */
    side: (state, seat) => (seat === state.kingSeat ? 'd' : 'a'),
    seat: (state, side) => (side === 'd' ? state.kingSeat : 1 - state.kingSeat),
    /** Square name for people: a1 is the bottom left. */
    square: (size, i) => 'ABCDEFGHIJK'[i % size] + (size - Math.floor(i / size)),
    create(setup) {
      const { board: size, side, king } = { board: 7, side: 'king', king: 'armed', ...setup.options }, board = START[size];
      // games saved before this choice existed have no `king` option, and keep the old rule
      return { size, unarmed: size === 7 && king === 'unarmed', board, side: 'a', kingSeat: ((side === 'king' ? 0 : 1) + (setup.round || 0)) % 2, seen: [key('a', board)], last: null, moves: 0, over: null };
    },
    turn(state) { return state.over ? null : Rules.seat(state, state.side); },
    apply(state, action) {
      const { type, from, to } = action, { size, side } = state;
      if (state.over) throw new Error('the game is over');
      if (type !== 'move' || !Number.isInteger(from) || !Number.isInteger(to)) throw new Error('unknown action');
      const move = movesFrom(state, from).find((m) => m.to === to);
      if (!move) throw new Error('that piece cannot move there');
      if (move.repeat) throw new Error('that would repeat the same position a third time');
      const { board, taken } = play(state.board, size, from, to, state.unarmed), next = other(side), now = key(next, board);
      const after = { size, unarmed: !!state.unarmed, board, side: next, kingSeat: state.kingSeat, seen: taken.length ? [now] : [...state.seen, now], last: { from, to, taken }, moves: state.moves + 1, over: null };
      const end = (winner, why) => { after.over = { winner, why }; return after; };
      if (board.indexOf('k') < 0) return end('a', 'caught');
      if (state.board[from] === 'k' && geo(size).corners.includes(to)) return end('d', 'corner');
      if (side === 'a' && ringed(board, size)) return end('a', 'ring');
      if (!canMove(after)) return end(side, 'stuck');
      return after;
    },
  };
  if (typeof module !== 'undefined') module.exports = Rules; else root.HnefataflRules = Rules;
})(typeof window === 'undefined' ? globalThis : window);
