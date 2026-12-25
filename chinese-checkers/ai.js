/* Chinese Checkers: the computer players.
   Two players: alpha-beta search. More players: look ahead over your own turns while everyone else makes the move that helps them most.
   Near the end: look for the shortest way to bring everybody home, so games finish cleanly. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const Rules = node ? require('./rules.js') : root.StarRules, { breather } = node ? require('../shared/core.js') : root.Cozy;
  const { HOLES, POINTS, opposite } = Rules, N = HOLES.length, WALL = N;
  const NEXT = new Int16Array((N + 1) * 6).fill(WALL);
  HOLES.forEach((_, h) => Rules.NEXT[h].forEach((n, d) => { NEXT[h * 6 + d] = n < 0 ? WALL : n; }));
  const far = (a, b) => Math.max(Math.abs(HOLES[a].q - HOLES[b].q), Math.abs(HOLES[a].r - HOLES[b].r), Math.abs(HOLES[a].s - HOLES[b].s));
  const DIST = HOLES.map((_, a) => Int8Array.from(HOLES, (_h, b) => far(a, b)));
  const TIP = POINTS.map((list, p) => list.reduce((best, h) => (far(h, POINTS[opposite(p)][0]) + far(h, POINTS[opposite(p)][9]) > far(best, POINTS[opposite(p)][0]) + far(best, POINTS[opposite(p)][9]) ? h : best)));
  const INSIDE = POINTS.map((list) => { const a = new Uint8Array(N); list.forEach((h) => (a[h] = 1)); return a; });
  /** WORTH[point][hole]: how good it is to have a marble there when racing to that point. Far behind costs extra, and so does straying sideways. */
  const worth = (behind, side_, inside) => POINTS.map((_, p) => Float64Array.from(HOLES, (h, i) => {
    const t = HOLES[TIP[p]], d = far(i, TIP[p]), side = Math.abs(h.x * t.y - h.y * t.x) / Math.hypot(t.x, t.y);
    return -(d + behind * d * d + side_ * side * side) + (INSIDE[p][i] ? inside : 0);
  }));

  const SOON = 0.3;
  const LEVELS = {
    easy: { behind: 0.028, noise: 4.2, depth: 1, beam: 12, late: 8 },
    medium: { behind: 0.028, noise: 1, depth: 2, width: 12, own: 0, beam: 40, late: 7 },
    hard: { behind: 0.045, side: 0.08, clear: 0.12, noise: 0.04, depth: 5, width: 18, own: 1, crowd: 14, beam: 70, late: 8 },
  };

  for (const l of Object.values(LEVELS)) l.map = worth(l.behind, l.side ?? 0.05, l.inside ?? 0.6);

  /* ----- moving marbles quickly: a move is from * 128 + to ----- */
  const seen = new Int32Array(N + 1), queue = new Int16Array(N); let stamp = 0;
  const generate = (b, list, out) => {
    out.length = 0;
    for (let k = 0; k < 10; k++) {
      const from = list[k], seat = b[from]; stamp++; seen[from] = stamp; b[from] = -1;
      for (let d = 0; d < 6; d++) { const to = NEXT[from * 6 + d]; if (b[to] < 0) { seen[to] = stamp; out.push(from * 128 + to); } }
      let n = 1; queue[0] = from;
      // a hole next door may also be a stop on a longer chain, so hops keep their own "seen" marks
      stamp++; seen[from] = stamp;
      for (let i = 0; i < n; i++) for (let d = 0; d < 6; d++) {
        const over = NEXT[queue[i] * 6 + d]; if (b[over] < 0 || over === WALL) continue;
        const to = NEXT[over * 6 + d]; if (b[to] >= 0 || seen[to] === stamp) continue;
        seen[to] = stamp; queue[n++] = to; if (DIST[from][to] > 1) out.push(from * 128 + to);
      }
      b[from] = seat;
    }
    return out;
  };

  class Table {
    constructor(state, skill) {
      this.map = skill.map; this.clear = skill.clear || 0;
      this.n = state.at.length; this.goal = state.home.map(opposite);
      this.b = new Int8Array(N + 1).fill(-1); this.b[WALL] = 9;
      this.at = state.at.map((l) => Int16Array.from(l)); this.at.forEach((l, s) => l.forEach((h) => (this.b[h] = s)));
      this.gone = state.at.map((_, s) => state.places.includes(s));
      this.worth = this.at.map((l, s) => l.reduce((sum, h) => sum + this.map[this.goal[s]][h], 0));
      this.home = state.home; this.me = -1; this.early = state.turns < 45 * this.n; // see cheap()
      this.nodes = 0; this.lists = Array.from({ length: 40 }, () => []);
    }
    play(seat, move) { const from = move >> 7, to = move & 127, w = this.map[this.goal[seat]]; this.at[seat][this.at[seat].indexOf(from)] = to; this.b[from] = -1; this.b[to] = seat; this.worth[seat] += w[to] - w[from]; }
    back(seat, move) { this.play(seat, ((move & 127) << 7) | (move >> 7)); }
    won(seat) { const holes = POINTS[this.goal[seat]], { b } = this; let mine = false; for (let i = 0; i < 10; i++) { const s = b[holes[i]]; if (s < 0) return false; if (s === seat) mine = true; } return mine; }
    /** Filling a point that is still mostly full of the rival's own marbles wins by the rules, but it is no fun to lose to. Computers don't go for it. */
    cheap(seat) { if (!this.early) return false; let n = 0; for (const h of this.at[seat]) n += INSIDE[this.goal[seat]][h]; return n < 7; }
    /** ...but they do guard against it: our own start point nearly full again, with a visitor inside. */
    danger(seat) {
      const holes = POINTS[this.home[seat]], { b } = this; let open = 0, mine = 0, guest = 0;
      for (let i = 0; i < 10; i++) { const s = b[holes[i]]; if (s < 0) open++; else if (s === seat) mine++; else if (this.goal[s] === this.home[seat]) guest++; }
      return (mine > 1 && guest && open < 4 ? [30, 9, 4, 1.5][open] : 0) + mine * guest * this.clear; // marbles left at home also save the visitors a trip
    }
    gain(seat, move) { const w = this.map[this.goal[seat]]; return w[move & 127] - w[move >> 7]; }
    /** Moves worth looking at, best looking first. */
    good(seat, width, ply) {
      const list = generate(this.b, this.at[seat], this.lists[ply]), w = this.map[this.goal[seat]];
      list.sort((x, y) => w[y & 127] - w[y >> 7] - w[x & 127] + w[x >> 7]);
      if (list.length > width) list.length = width;
      return list;
    }
    greedy(seat) {
      const list = generate(this.b, this.at[seat], this.lists[39]), w = this.map[this.goal[seat]]; let best = 0, top = -1e9;
      for (const m of list) { const g = w[m & 127] - w[m >> 7]; if (g > top) { top = g; best = m; } }
      return best;
    }
    /** Alpha-beta for two players. */
    duel(seat, depth, alpha, beta, width, ply) {
      this.nodes++;
      const rival = 1 - seat;
      if (this.won(rival)) return rival === this.me && this.cheap(rival) ? 40 : -1000 + ply;
      if (this.won(seat)) return seat === this.me && this.cheap(seat) ? -40 : 1000 - ply;
      if (depth === 0) return this.worth[seat] - this.worth[rival] - this.danger(seat) + this.danger(rival) * 0.3 + 0.6;
      const list = this.good(seat, width, ply); if (!list.length) return this.worth[seat] - this.worth[rival];
      for (const m of list) {
        this.play(seat, m); const v = -this.duel(rival, depth - 1, -beta, -alpha, width, ply + 1); this.back(seat, m);
        if (v > alpha) { alpha = v; if (alpha >= beta) break; }
      }
      return alpha;
    }
    /** Several players: everyone else plays their own best looking move, then it is our turn again. */
    crowd(seat, turns, width, ply) {
      this.nodes++;
      if (this.won(seat)) return this.cheap(seat) ? -240 : 1000 - ply;
      if (turns === 0) return this.worth[seat] - this.danger(seat);
      const done = [];
      for (let i = 1; i < this.n; i++) {
        const s = (seat + i) % this.n; if (this.gone[s]) continue;
        const m = this.greedy(s); if (!m) continue;
        this.play(s, m); done.push([s, m]);
        if (this.won(s)) break;
      }
      let best = -1e9; const lost = done.length && this.won(done[done.length - 1][0]);
      if (lost) best = -500 + this.worth[seat] + ply;
      else { const list = this.good(seat, turns === 1 ? 1 : width, ply); if (!list.length) best = this.worth[seat]; for (const m of list) { this.play(seat, m); best = Math.max(best, this.crowd(seat, turns - 1, width, ply + 1) + SOON * this.gain(seat, m)); this.back(seat, m); } }
      while (done.length) this.back(...done.pop());
      return best;
    }
    /** How far from done, for the way home: every open hole of the point is matched with a marble outside it. */
    left(list, goal, b, seat) {
      const open = POINTS[goal].filter((h) => b[h] < 0 || b[h] === seat).filter((h) => !list.includes(h)); if (!open.length) return 0;
      const out = list.filter((h) => !INSIDE[goal][h]); let sum = 0;
      open.sort((x, y) => DIST[x][TIP[goal]] - DIST[y][TIP[goal]]);
      for (const hole of open) { let k = 0; for (let i = 1; i < out.length; i++) if (DIST[out[i]][hole] < DIST[out[k]][hole]) k = i; if (!out.length) break; sum += 1.5 + DIST[out[k]][hole]; out.splice(k, 1); }
      return sum;
    }
    /** Beam search with everyone else standing still. Returns the first move of the shortest way home, or 0. */
    async wayHome(seat, width, breathe) {
      const goal = this.goal[seat], b = this.b, start = [...this.at[seat]], blank = b.slice(); start.forEach((h) => (blank[h] = -1));
      let beam = [{ list: start, first: 0 }]; const known = new Set([start.slice().sort((x, y) => x - y).join()]), out = [], w = this.map[goal];
      for (let depth = 0; depth < 26; depth++) {
        const next = [];
        for (const { list, first } of beam) {
          const mine = blank.slice(); list.forEach((h) => (mine[h] = seat));
          for (const m of generate(mine, list, out)) {
            const from = m >> 7, to = m & 127; if (w[to] - w[from] < -1.6) continue;
            const l = list.map((h) => (h === from ? to : h)), id = l.slice().sort((x, y) => x - y).join(); if (known.has(id)) continue;
            known.add(id); const rest = this.left(l, goal, blank, seat), move = first || m; if (rest === 0) return move;
            let deep = 0; for (const h of l) deep += w[h];
            next.push({ list: l, first: move, rest: rest - deep * 0.35 });
          }
          await breathe();
        }
        if (!next.length) return 0;
        next.sort((x, y) => x.rest - y.rest); beam = next.slice(0, width);
      }
      return 0;
    }
  }

  /** Is anybody still in anybody's way? Compares how far along the same line the two sides are. */
  const apart = (state, seat) => {
    const t = HOLES[TIP[opposite(state.home[seat])]], along = (h) => HOLES[h].x * t.x + HOLES[h].y * t.y;
    const mine = Math.min(...state.at[seat].map(along));
    return state.at.every((l, s) => s === seat || state.places.includes(s) || l.every((h) => along(h) < mine));
  };

  /** Resolves { type: 'move', path } or { type: 'on', play: true }. */
  const think = async (state, seat, { level = 'medium', random = Math.random, slow = 1200 } = {}) => {
    if (state.asking != null) return { type: 'on', play: true };
    const skill = LEVELS[level], table = Object.assign(new Table(state, skill), { me: seat }), breathe = breather(), b = Rules.board(state);
    const action = (m) => ({ type: 'move', path: Rules.reach(b, m >> 7).get(m & 127) });
    for (const m of table.good(seat, 999, 0).slice()) { table.play(seat, m); const won = table.won(seat) && !table.cheap(seat); table.back(seat, m); if (won) return action(m); }
    if (Rules.arrived(state, seat) >= (level === 'hard' && state.at.length === 2 ? 4 : skill.late) || (level === 'hard' && apart(state, seat))) { const m = await table.wayHome(seat, skill.beam, breathe); if (m) { table.play(seat, m); const cheap = table.won(seat) && table.cheap(seat); table.back(seat, m); if (!cheap) return action(m); } }

    const back = state.was[seat], noise = () => (random() + random() - 1) * skill.noise;
    const cheap = (m) => { table.play(seat, m); const yes = table.won(seat); table.back(seat, m); return yes; };
    let roots = table.good(seat, 999, 0).slice().map((m) => ({ m, extra: noise() - (back && m === back[1] * 128 + back[0] ? 3 : 0) - (cheap(m) ? 60 : 0), v: table.gain(seat, m) }));
    const duel = state.at.length === 2, until = Date.now() + slow;
    const order = () => roots.sort((x, y) => y.v + y.extra - x.v - x.extra);
    order();
    if (skill.depth > 1) {
      roots = roots.slice(0, skill.width * 2);
      for (let depth = 2; depth <= (duel ? skill.depth : skill.own + 1); depth++) {
        let alpha = -1e9, done = true;
        for (const r of roots) {
          if (Date.now() > until || table.nodes > 40000) { done = false; break; }
          table.play(seat, r.m);
          r.next = duel ? -table.duel(1 - seat, depth - 1, -1e9, -(alpha - r.extra), skill.width, 1) : table.crowd(seat, depth - 1, skill.crowd, 1) + SOON * 2 * table.gain(seat, r.m);
          table.back(seat, r.m);
          if (r.next + r.extra > alpha + 1e-6) alpha = r.next + r.extra; else r.next = alpha - r.extra - 1; // cut off: only known to be no better
          await breathe();
        }
        if (!done) break; // keep the last depth that was looked at completely
        for (const r of roots) r.v = r.next;
        order();
      }
    }
    return action(roots[0].m);
  };
  const Ai = { think, LEVELS, worth };
  if (node) module.exports = Ai; else root.StarAi = Ai;
})(typeof window === 'undefined' ? globalThis : window);
