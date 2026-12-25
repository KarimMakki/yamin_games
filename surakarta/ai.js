/* Surakarta's computer players: alpha-beta search that follows every capture to its end, in small slices so the page never freezes.
   Skill is how far they look. Easy sees its own move and sometimes plays any old one; medium also sees the answer; hard looks as deep as its budget allows. */
(function (root) {
  'use strict';
  const R = root.SurakartaRules || require('./rules.js'), { CELLS, TRACKS, NEAR, N } = R, LONG = 24, WIN = 100000;
  const LEVELS = { easy: { depth: 1, nodes: 0, slip: 0.3, calm: false }, medium: { depth: 2, nodes: 0, slip: 0, calm: true }, hard: { depth: 8, nodes: 34000, slip: 0, calm: true } }; // nodes: how much may be looked at beyond two moves deep
  const SPOTS = TRACKS.map((t) => { const s = Array.from({ length: CELLS }, () => []); t.forEach((cell, p) => s[cell].push(p)); return s; });
  // a piece in the middle can go round more loops than one on the edge; the four corners can't go round any
  const WORTH = Array.from({ length: CELLS }, (_, i) => { const r = R.row(i), c = R.col(i), edge = (r === 0 || r === N - 1) + (c === 0 || c === N - 1); return edge === 2 ? -4 : edge === 1 ? 1 : 4; });

  /** Captures of one side, as from * 64 + to, each pair once. b: array of 0 (empty), 1 and 2. */
  const captures = (b, me, out) => {
    for (let from = 0; from < CELLS; from++) {
      if (b[from] !== me) continue; const first = out.length;
      for (let k = 0; k < 2; k++) { const t = TRACKS[k], spots = SPOTS[k][from]; for (let s = 0; s < spots.length; s++) for (let dir = 1; dir >= -1; dir -= 2) {
        let p = spots[s], loops = 0;
        for (let steps = 1; steps <= LONG; steps++) { if (dir > 0 ? p % N === N - 1 : p % N === 0) loops++; p = (p + dir + LONG) % LONG; const cell = t[p], what = cell === from ? 0 : b[cell]; if (!what) continue; if (what !== me && loops) { const m = from * 64 + cell; let dup = false; for (let i = first; i < out.length; i++) if (out[i] === m) dup = true; if (!dup) out.push(m); } break; }
      } }
    }
    return out;
  };
  const steps = (b, me, out) => { for (let from = 0; from < CELLS; from++) if (b[from] === me) { const near = NEAR[from]; for (let i = 0; i < near.length; i++) if (!b[near[i]]) out.push(from * 64 + near[i]); } return out; };
  const value = (b, me) => { let v = 0; for (let i = 0; i < CELLS; i++) if (b[i]) v += b[i] === me ? 100 + WORTH[i] : -100 - WORTH[i]; return v; };

  /** The best move for whoever is to play in `state`, as { from, to, score, depth }. breathe: from Cozy.breather(), or nothing in tests. */
  const choose = async (state, level, random = Math.random, breathe) => {
    const L = LEVELS[level] || LEVELS.medium, b = Array.from(state.board, (c) => (c === '.' ? 0 : c === 'a' ? 1 : 2)), me = state.side + 1, legal = [...captures(b, me, []), ...steps(b, me, [])]; if (!legal.length) return null;
    const pack = (m, score = 0, depth = 0) => ({ from: m >> 6, to: m & 63, score, depth });
    if (random() < L.slip) return pack(legal[Math.floor(random() * legal.length)]);
    let nodes = 0, stop = false, cap = Infinity;
    /** Only captures, until the board is quiet: otherwise the search stops looking just before a piece is lost. */
    const quiet = (side, alpha, beta, ply) => {
      nodes++; const stand = value(b, side); if (!L.calm || ply > 12) return stand; if (stand >= beta) return stand; let best = stand; if (stand > alpha) alpha = stand;
      const list = captures(b, side, []); for (let i = 0; i < list.length; i++) { const from = list[i] >> 6, to = list[i] & 63, was = b[to]; b[to] = side; b[from] = 0; const v = -quiet(3 - side, -beta, -alpha, ply + 1); b[from] = side; b[to] = was; if (v > best) best = v; if (v >= beta) return v; if (v > alpha) alpha = v; }
      return best;
    };
    const search = (side, depth, alpha, beta, ply) => {
      if (nodes > cap) { stop = true; return 0; } if (depth <= 0) return quiet(side, alpha, beta, ply); nodes++;
      const list = captures(b, side, []), takes = list.length; steps(b, side, list); if (!list.length) { const v = value(b, side); return v > 0 ? WIN - ply : v < 0 ? -WIN + ply : 0; } // stuck: the pieces are counted
      let best = -Infinity;
      for (let i = 0; i < list.length; i++) {
        const from = list[i] >> 6, to = list[i] & 63, was = b[to]; b[to] = side; b[from] = 0; let v;
        if (was && !b.includes(3 - side)) v = WIN - ply; else v = -search(3 - side, depth - 1 - (i >= takes + 6 && depth > 2 ? 1 : 0), -beta, -alpha, ply + 1); // late quiet steps are looked at less deeply
        b[from] = side; b[to] = was; if (stop) return 0; if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
      }
      return best;
    };
    // the same position a third time ends the game, and so does long peace: then the pieces are counted
    const ends = (m) => { const from = m >> 6, to = m & 63, was = b[to]; if (was) return null; const cells = [...state.board]; cells[from] = '.'; cells[to] = R.MARK[state.side]; const again = (state.seen[cells.join('') + (1 - state.side)] || 0) >= 2; if (!again && state.quiet + 1 < R.QUIET) return null; const v = value(b, me); return v > 40 ? WIN / 2 : v < -40 ? -WIN / 2 : 0; };
    let order = legal.map((m) => ({ m, v: (b[m & 63] ? 1000 : 0) + random() })).sort((x, y) => y.v - x.v).map((x) => x.m), best = pack(order[0]);
    for (let depth = 1; depth <= L.depth && !stop; depth++) {
      const scores = []; let alpha = -Infinity; cap = depth > 2 ? L.nodes : Infinity; // the first two looks are always finished
      for (const m of order) {
        const from = m >> 6, to = m & 63, was = b[to], end = ends(m); b[to] = me; b[from] = 0; let v;
        if (end != null) v = end; else if (was && !b.includes(3 - me)) v = WIN; else v = -search(3 - me, depth - 1, -Infinity, -alpha + 1e-9, 1);
        b[from] = me; b[to] = was; if (stop) break; scores.push({ m, v: v > alpha ? v + random() * 0.5 : v - 1 }); if (v > alpha) alpha = v; if (breathe) await breathe(); // a move that is no better is only known to be no better
      }
      if (stop && scores.length < order.length) { // out of budget halfway: the last best move was looked at first, so the best of what was finished is at least as good
        const top = scores.sort((x, y) => y.v - x.v)[0]; if (top) best = pack(top.m, top.v, depth); break;
      }
      scores.sort((x, y) => y.v - x.v); order = scores.map((x) => x.m); best = pack(order[0], scores[0].v, depth); if (scores[0].v > WIN / 2 + 100) break;
    }
    return best;
  };
  /** A move worth showing as a hint: what the hard computer would play. */
  const hint = (state, breathe) => choose(state, 'hard', Math.random, breathe);

  const api = { LEVELS, choose, hint, value };
  if (typeof module !== 'undefined') module.exports = api; else root.SurakartaAI = api;
})(typeof window === 'undefined' ? globalThis : window);
