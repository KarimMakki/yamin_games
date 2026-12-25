/* Chinese Checkers: the star board and the rules. Pure: no drawing, no randomness.
   A hole is a number 0..120, counted row by row from the top. A point is 0..5, clockwise from the top. */
(function (root) {
  'use strict';
  const COLORS = ['red', 'yellow', 'charcoal', 'blue', 'green', 'purple']; // who starts in which point
  const SEATS = { 2: ['blue', 'red'], 3: ['blue', 'purple', 'yellow'], 4: ['blue', 'green', 'red', 'yellow'], 6: ['blue', 'green', 'purple', 'red', 'yellow', 'charcoal'] };
  const MARBLES = 10;

  /* ----- the star: cube coordinates q + r + s = 0, the overlap and tips of two big triangles ----- */
  const HOLES = [], byKey = new Map(), key = (q, r) => q + ',' + r;
  for (let r = -8; r <= 8; r++) for (let q = -8; q <= 8; q++) {
    const s = -q - r;
    if (!((q <= 4 && r <= 4 && s <= 4) || (q >= -4 && r >= -4 && s >= -4))) continue;
    const point = r < -4 ? 0 : q > 4 ? 1 : s < -4 ? 2 : r > 4 ? 3 : q < -4 ? 4 : s > 4 ? 5 : -1;
    byKey.set(key(q, r), HOLES.length);
    HOLES.push({ q, r, s, x: q + r / 2, y: (r * Math.sqrt(3)) / 2, point }); // x and y in hole-to-hole distances from the center
  }
  const find = (q, r) => byKey.get(key(q, r)) ?? -1;
  const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
  /** NEXT[hole][direction] is the neighboring hole, or -1. */
  const NEXT = HOLES.map((h) => DIRS.map(([q, r]) => find(h.q + q, h.r + r)));
  /** TURNED[hole] is where a hole goes when the star is turned one point clockwise. */
  const TURNED = HOLES.map((h) => find(-h.r, -h.s));
  const POINTS = COLORS.map((_, p) => HOLES.map((_h, i) => i).filter((i) => HOLES[i].point === p));
  const opposite = (point) => (point + 3) % 6;

  /* ----- reading a state ----- */
  /** Which seat has a marble in each hole, or -1. */
  const board = (state) => { const b = new Array(HOLES.length).fill(-1); state.at.forEach((list, seat) => list.forEach((h) => (b[h] = seat))); return b; };
  const target = (state, seat) => opposite(state.home[seat]);
  /** How many of a player's marbles have arrived. */
  const arrived = (state, seat) => state.at[seat].filter((h) => HOLES[h].point === target(state, seat)).length;

  /** Every hole the marble in `from` can reach: Map of hole -> shortest path [from, ..., hole]. */
  const reach = (b, from) => {
    const paths = new Map([[from, [from]]]), queue = [from];
    for (let i = 0; i < queue.length; i++) {
      const at = queue[i];
      for (let d = 0; d < 6; d++) {
        const over = NEXT[at][d]; if (over < 0 || over === from || b[over] < 0) continue; // its own starting hole is empty now
        const to = NEXT[over][d]; if (to < 0 || b[to] >= 0 || paths.has(to)) continue;
        paths.set(to, [...paths.get(at), to]); queue.push(to);
      }
    }
    for (const to of NEXT[from]) if (to >= 0 && b[to] < 0) paths.set(to, [from, to]);
    paths.delete(from);
    return paths;
  };
  /** Every legal move of a seat: Map of hole with a marble -> reach(). Marbles that cannot move are left out. */
  const moves = (state, seat) => {
    const b = board(state), all = new Map();
    for (const from of state.at[seat]) { const paths = reach(b, from); if (paths.size) all.set(from, paths); }
    return all;
  };
  const canMove = (state, seat, b = board(state)) => state.at[seat].some((from) => NEXT[from].some((n, d) => n >= 0 && (b[n] < 0 || (NEXT[n][d] >= 0 && b[NEXT[n][d]] < 0))));

  /**
   * Finished: the opposite point is full, and at least one marble in it is yours. A rival cannot block by leaving a marble there.
   * While playing on after a win: marbles still sitting in a start point where somebody else has already finished
   * may be locked in for good, so those count as arrived.
   */
  const finished = (state, seat, b = board(state)) => {
    const goal = target(state, seat), holes = POINTS[goal];
    if (!holes.some((h) => b[h] === seat)) return false;
    if (holes.every((h) => b[h] >= 0)) return true;
    return state.places.some((p) => target(state, p) === state.home[seat])
      && state.at[seat].every((h) => HOLES[h].point === goal || HOLES[h].point === state.home[seat]);
  };
  /** Null when the path is fine, otherwise what is wrong with it. */
  const problem = (b, seat, path) => {
    if (!Array.isArray(path) || path.length < 2 || !path.every((h) => Number.isInteger(h) && h >= 0 && h < HOLES.length)) return 'not a path';
    if (b[path[0]] !== seat) return 'not your marble';
    if (new Set(path).size !== path.length) return 'visits a hole twice';
    if (path.length === 2 && NEXT[path[0]].includes(path[1])) return b[path[1]] < 0 ? null : 'that hole is taken';
    for (let i = 1; i < path.length; i++) {
      const d = NEXT[path[i - 1]].findIndex((n) => n >= 0 && NEXT[n][DIRS.findIndex((_, k) => NEXT[path[i - 1]][k] === n)] === path[i]);
      if (d < 0) return 'neither a step nor a hop';
      if (b[NEXT[path[i - 1]][d]] < 0 || NEXT[path[i - 1]][d] === path[0]) return 'no marble to hop over';
      if (b[path[i]] >= 0) return 'that hole is taken';
    }
    return null;
  };

  /** The next player who is still racing and can move. Fills state.skipped on the way. */
  const pass = (state, from) => {
    const n = state.at.length, b = board(state);
    state.skipped = [];
    for (let i = 1; i <= n; i++) {
      const seat = (from + i) % n;
      if (state.places.includes(seat)) continue;
      if (canMove(state, seat, b)) { state.seat = seat; return; }
      state.skipped.push(seat);
    }
    state.over = true; // nobody can move at all
  };

  const Rules = {
    COLORS, SEATS, MARBLES, HOLES, NEXT, POINTS, TURNED, opposite, board, target, arrived, reach, moves, finished,
    create(setup) {
      const home = setup.players.map((p) => COLORS.indexOf(p.color));
      return {
        home, at: home.map((p) => POINTS[p].slice()), // at[seat][k] follows one marble through the whole game
        people: setup.players.map((p) => p.kind !== 'computer'),
        seat: (setup.round || 0) % home.length,
        places: [], asking: null, over: false, // asking: the seat that decides whether to play on for the next place
        last: null, was: home.map(() => null), skipped: [], turns: 0,
      };
    },
    turn(state) { return state.over ? null : state.asking ?? state.seat; },
    apply(state, action) {
      if (state.over) throw new Error('the game is over');
      const next = { ...state, at: state.at.slice(), places: state.places.slice(), was: state.was.slice(), skipped: [] };
      if (state.asking != null) {
        if (action.type !== 'on' || typeof action.play !== 'boolean') throw new Error('first decide whether to play on');
        next.asking = null;
        if (action.play) pass(next, state.seat); else next.over = true;
        return next;
      }
      if (action.type !== 'move') throw new Error('unknown action');
      const seat = state.seat, { path } = action, wrong = problem(board(state), seat, path);
      if (wrong) throw new Error(wrong);
      const from = path[0], to = path[path.length - 1], n = state.at.length;
      next.at[seat] = state.at[seat].map((h) => (h === from ? to : h));
      next.last = { seat, path: path.slice() }; next.was[seat] = [from, to]; next.turns++;
      // a move can also fill somebody else's point, so look at everyone, the mover first
      const b = board(next), racing = () => next.at.map((_, i) => (seat + i) % n).filter((s) => !next.places.includes(s));
      for (let again = true; again; ) { again = false; for (const s of racing()) if (finished(next, s, b)) { next.places.push(s); again = true; } }
      const left = racing();
      if (left.length < 2) { next.places.push(...left); next.over = true; return next; } // the last one takes the last place
      if (next.places.length > state.places.length) {
        const order = [...left.filter((s) => s !== seat), ...left.filter((s) => s === seat), ...next.places.slice().reverse()];
        next.asking = order.find((s) => state.people[s]) ?? null;
        if (next.asking != null) return next;
      }
      pass(next, seat);
      return next;
    },
  };
  if (typeof module !== 'undefined') module.exports = Rules; else root.StarRules = Rules;
})(typeof window === 'undefined' ? globalThis : window);
