/* Ludo rules. No drawing, no random numbers.
   Where a piece is, seen from its own color:
     -1 in the yard, 0 on its start square, 1..50 on the shared track, 51..55 in its home column, 56 home.
   Shared squares are numbered 0..51 clockwise from red's start square. */
(function (root) {
  'use strict';
  const YARD = -1, LAST_SHARED = 50, HOME = 56, TRACK = 52;
  const CORNER = { red: 0, green: 1, yellow: 2, blue: 3 };

  const Rules = {
    YARD, LAST_SHARED, HOME, TRACK, CORNER,

    create(setup) {
      const n = setup.players.length, count = setup.options?.pieces === 2 ? 2 : 4, zero = () => setup.players.map(() => 0);
      return {
        corners: setup.players.map((p) => CORNER[p.color]),
        people: setup.players.map((p) => p.kind !== 'computer'),
        blocks: !!setup.options?.blocks,
        pos: setup.players.map(() => Array(count).fill(YARD)),
        seat: (setup.round || 0) % n,
        phase: 'spin',   // spin, move, more (play on for the other places?), over
        value: null,     // the number to move with
        sixes: 0,        // sixes in a row in this turn
        again: null,     // why this player spins again: six, capture, home
        asker: null,     // who answers "play on?"
        places: [],      // seats in finishing order
        caught: zero(), bumped: zero(), // for the summary at the end
      };
    },

    turn(s) { return s.phase === 'over' ? null : s.phase === 'more' ? s.asker : s.seat; },

    /** Shared square under a piece, or -1 when it is in the yard, a home column or home. */
    square(s, seat, p) { return p < 0 || p > LAST_SHARED ? -1 : (s.corners[seat] * 13 + p) % TRACK; },
    isStart: (sq) => sq % 13 === 0,
    isStar: (sq) => sq % 13 === 8,
    isSafe: (sq) => sq % 13 === 0 || sq % 13 === 8,

    /** Opposing pieces on a shared square: [{ seat, piece }] */
    enemies(s, seat, sq) {
      const list = [];
      if (sq >= 0) s.pos.forEach((ps, e) => { if (e !== seat) ps.forEach((p, piece) => { if (Rules.square(s, e, p) === sq) list.push({ seat: e, piece }); }); });
      return list;
    },
    /** Does another color hold this square with two or more pieces? Only matters with blocks on. */
    walled(s, seat, sq) { return s.blocks && s.pos.some((ps, e) => e !== seat && ps.filter((p) => Rules.square(s, e, p) === sq).length > 1); },

    /** Why a piece cannot use this number: 'home', 'six', 'exact', 'block'; or null when it can. */
    problem(s, seat, piece, value) {
      const from = s.pos[seat][piece];
      if (from === HOME) return 'home';
      if (from === YARD) return value !== 6 ? 'six' : Rules.walled(s, seat, Rules.square(s, seat, 0)) ? 'block' : null;
      if (from + value > HOME) return 'exact';
      if (s.blocks) for (let p = from + 1; p <= Math.min(from + value, LAST_SHARED); p++) if (Rules.walled(s, seat, Rules.square(s, seat, p))) return 'block';
      return null;
    },
    /** Pieces that may move with the number just spun. */
    legal(s, seat = s.seat, value = s.value) { return s.pos[seat].map((_, i) => i).filter((i) => !Rules.problem(s, seat, i, value)); },
    /** Really different moves: pieces standing together count once. [{ from, to, pieces, captures }] */
    choices(s) {
      const by = new Map();
      for (const i of Rules.legal(s)) { const from = s.pos[s.seat][i]; by.has(from) ? by.get(from).pieces.push(i) : by.set(from, { from, pieces: [i], ...Rules.outcome(s, i) }); }
      return [...by.values()];
    },
    /** What moving this piece does: { to, captures } */
    outcome(s, piece) {
      const from = s.pos[s.seat][piece], to = from === YARD ? 0 : from + s.value, sq = Rules.square(s, s.seat, to);
      return { to, captures: sq < 0 || Rules.isSafe(sq) ? [] : Rules.enemies(s, s.seat, sq) };
    },

    apply(state, action) {
      const s = { ...state, pos: state.pos.map((p) => p.slice()), places: state.places.slice(), caught: state.caught.slice(), bumped: state.bumped.slice() };
      const need = (phase) => { if (state.phase !== phase) throw new Error(`cannot ${action.type} now`); };
      if (action.type === 'spin') {
        need('spin');
        const v = action.value;
        if (!Number.isInteger(v) || v < 1 || v > 6) throw new Error('not a number on the wheel');
        s.again = null; s.sixes = v === 6 ? s.sixes + 1 : 0;
        if (s.sixes === 3) return next(s);
        if (Rules.legal(s, s.seat, v).length) { s.phase = 'move'; s.value = v; return s; }
        if (v === 6) { s.again = 'six'; return s; }
        return next(s);
      }
      if (action.type === 'move') {
        need('move');
        if (!Rules.legal(s).includes(action.piece)) throw new Error('that piece cannot move');
        const { to, captures } = Rules.outcome(s, action.piece);
        s.pos[s.seat][action.piece] = to;
        for (const c of captures) { s.pos[c.seat][c.piece] = YARD; s.bumped[c.seat]++; s.caught[s.seat]++; }
        const six = s.value === 6; s.value = null; s.phase = 'spin';
        if (s.pos[s.seat].every((p) => p === HOME)) return finished(s);
        s.again = captures.length ? 'capture' : to === HOME ? 'home' : six ? 'six' : null;
        return s.again ? s : next(s);
      }
      if (action.type === 'more') {
        need('more'); s.asker = null;
        if (action.go === true) return next(s);
        if (action.go !== false) throw new Error('play on, or not?');
        s.phase = 'over'; return s;
      }
      throw new Error('unknown action');
    },
  };

  const next = (s) => {
    do s.seat = (s.seat + 1) % s.pos.length; while (s.places.includes(s.seat));
    return Object.assign(s, { phase: 'spin', value: null, sixes: 0, again: null });
  };
  const finished = (s) => {
    s.places.push(s.seat); s.again = null; s.sixes = 0;
    const n = s.pos.length, racing = s.pos.map((_, i) => i).filter((i) => !s.places.includes(i));
    if (racing.length === 1) { s.places.push(racing[0]); s.phase = 'over'; return s; }
    if (!s.people.includes(true)) { s.phase = 'over'; return s; }
    // offer to stop after the winner, and again when the last person has finished and only computers are left
    if (s.places.length === 1 || (s.people[s.seat] && !racing.some((i) => s.people[i]))) {
      s.phase = 'more'; s.asker = s.seat;
      while (!s.people[s.asker]) s.asker = (s.asker + 1) % n;
      return s;
    }
    return next(s);
  };

  if (typeof module !== 'undefined') module.exports = Rules; else root.LudoRules = Rules;
})(typeof window === 'undefined' ? globalThis : window);
