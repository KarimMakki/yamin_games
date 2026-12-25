/* Computer players for Hnefatafl. Alpha-beta search on a compact copy of the board; rules.js stays the judge of what is legal.
   All scores are seen from the king's side: high is good for the king, low is good for the attackers. */
(function (root) {
  'use strict';
  const Rules = typeof module !== 'undefined' ? require('./rules.js') : root.HnefataflRules;
  const Core = typeof module !== 'undefined' ? require('../shared/core.js') : root.Cozy;
  const A = 1, D = 2, K = 3, WALL = 9, WIN = 1e6, NEAR = 9e5;

  /** What matters on each board, for the side that is thinking. Tuned by letting versions of the computer play each other. */
  const WEIGHTS = {
    11: {
      a: { a: 100, d: 103.9, road: 260, two: 148, three: 25.2, gate: 32.9, area: 3.2, closed: 900, step: 3.2, press: 26, trap: 0, guard: 19.4, link: 7, out: 20.6, seal: 25, fork: 139, run: 73.1, ext: 1, cut: 0, pull: 12 },
      d: { a: 100, d: 89.8, road: 260, two: 120, three: 50.3, gate: 34, area: 4.5, closed: 420, step: 4, press: 26, trap: 0, guard: 46, link: 9.6, out: 26, seal: 60, fork: 300, run: 40, ext: 1, cut: 150, pull: 0 },
    },
    7: {
      a: { a: 225, d: 200, road: 260, two: 90, three: 25, gate: 20, area: 5, closed: 321.7, step: 6, press: 26, trap: 90, guard: 22, link: 5, out: 10, seal: 0, fork: 300, run: 63.6, ext: 1, cut: 0, pull: 0 },
      d: { a: 120, d: 200, road: 260, two: 90, three: 56.2, gate: 20, area: 5, closed: 260, step: 9.5, press: 25.2, trap: 90, guard: 22, link: 5, out: 10, seal: 0, fork: 300, run: 30, ext: 1, cut: 150, pull: 0 },
    },
  };

  class Brain {
    constructor(size, weights) {
      this.size = size; this.weights = weights || WEIGHTS[size]; this.w = this.weights.a;
      const W = (this.W = size + 2), n = (this.n = W * W);
      this.b = new Int8Array(n).fill(WALL); this.dirs = [-W, 1, W, -1];
      this.cells = []; this.pad = [];
      for (let i = 0; i < size * size; i++) { const p = (Math.floor(i / size) + 1) * W + (i % size) + 1; this.pad.push(p); this.cells[p] = i; }
      const g = Rules.geo(size);
      this.throne = this.pad[g.throne]; this.corners = g.corners.map((c) => this.pad[c]);
      this.special = new Uint8Array(n); this.special[this.throne] = 1; for (const c of this.corners) this.special[c] = 1;
      this.corner = new Uint8Array(n); for (const c of this.corners) this.corner[c] = 1;
      this.edge = new Uint8Array(n); g.edge.forEach((e, i) => { if (e) this.edge[this.pad[i]] = 1; });
      this.nearThrone = new Uint8Array(n); for (const d of this.dirs) this.nearThrone[this.throne + d] = 1; this.nearThrone[this.throne] = 1;
      // squares from which an attacker shuts a corner: the short diagonal in front of it
      this.guard = new Uint8Array(n);
      for (const c of this.corners) { const dx = this.cells[c] % size ? -1 : 1, dy = this.cells[c] >= size ? -W : W; const k = size === 11 ? 2 : 1; for (let i = 0; i <= k; i++) this.guard[c + dx * i + dy * (k - i)] = 1; }
      // slanting fences that shut a corner off, from the short one right in front of it to the long ones nearer the middle
      this.fences = this.corners.map((c) => { const dx = this.cells[c] % size ? -1 : 1, dy = this.cells[c] >= size ? -W : W, list = []; for (let k = size === 11 ? 2 : 1; k <= (size - 1) / 2; k++) list.push(Array.from({ length: k + 1 }, (_, i) => c + dx * i + dy * (k - i))); return list; });
      this.dist = new Int8Array(n); this.queue = new Int16Array(n); this.mark = new Int32Array(n); this.stamp = 0; this.cap = new Int32Array(n); this.capStamp = 0;
      let seed = 77; const r = Core.rng(seed);
      this.z = Array.from({ length: 4 }, () => Int32Array.from({ length: n }, () => (r() * 4294967296) | 0)); this.z2 = Array.from({ length: 4 }, () => Int32Array.from({ length: n }, () => (r() * 4294967296) | 0));
      this.TT = 1 << 17; this.ttKey = new Int32Array(this.TT); this.ttMove = new Int32Array(this.TT); this.ttScore = new Float64Array(this.TT); this.ttInfo = new Int16Array(this.TT);
      this.hist = [new Int32Array(n * n), new Int32Array(n * n)]; this.killers = new Int32Array(64);
      this.moves = Array.from({ length: 40 }, () => new Int32Array(400)); this.order = Array.from({ length: 40 }, () => new Int32Array(400));
      this.undoStack = []; this.nodes = 0;
    }
    load(board) {
      this.h = 0; this.h2 = 0; this.count = [0, 0, 0, 0];
      for (let i = 0; i < board.length; i++) {
        const p = this.pad[i], v = board[i] === 'a' ? A : board[i] === 'd' ? D : board[i] === 'k' ? K : 0;
        this.b[p] = v; if (v) { this.h ^= this.z[v][p]; this.h2 ^= this.z2[v][p]; this.count[v]++; } if (v === K) this.king = p;
      }
    }
    put(p, v) { this.b[p] = v; this.h ^= this.z[v][p]; this.h2 ^= this.z2[v][p]; }
    lift(p) { const v = this.b[p]; this.b[p] = 0; this.h ^= this.z[v][p]; this.h2 ^= this.z2[v][p]; return v; }

    /** Is the king caught after an attacker arrived at `by`? */
    caught(by) {
      const { b, king: k } = this;
      if (this.size === 7 && !this.nearThrone[k]) { const far = 2 * k - by; return b[far] === A || (b[far] === 0 && this.special[far] === 1); }
      for (const d of this.dirs) { const p = k + d; if (b[p] !== A && !(p === this.throne && b[p] === 0)) return false; }
      return true;
    }
    /** Plays a move. Returns how many pieces it took; the king counts as 100. Undo with back(). */
    go(from, to) {
      const { b } = this, v = this.lift(from); this.put(to, v); if (v === K) this.king = to;
      let took = 0, mask = 0;
      for (let i = 0; i < 4; i++) {
        const d = this.dirs[i], p = to + d, q = b[p];
        if (v === A) {
          if (q === K) { if (this.caught(to)) took += 100; continue; }
          if (q !== D) continue;
          const f = b[p + d]; if (f !== A && !(f === 0 && this.special[p + d])) continue;
        } else {
          if (q !== A || (v === K && this.unarmed)) continue;
          const f = b[p + d]; if (f !== D && (f !== K || this.unarmed) && !(f === 0 && this.special[p + d])) continue;
        }
        this.count[this.lift(p)]--; mask |= 1 << i; took++;
      }
      this.undoStack.push(from, to, mask); return took;
    }
    back() {
      const mask = this.undoStack.pop(), to = this.undoStack.pop(), from = this.undoStack.pop(), v = this.lift(to), foe = v === A ? D : A;
      for (let i = 0; i < 4; i++) if (mask & (1 << i)) { this.put(to + this.dirs[i], foe); this.count[foe]++; }
      this.put(from, v); if (v === K) this.king = from;
    }

    /** Marks every square where a piece of this side would capture something by arriving. */
    marks(attacker) {
      const { b, cap, special, pad } = this, helper = this.unarmed ? D : K, stamp = ++this.capStamp; let any = false;
      for (let i = 0; i < pad.length; i++) {
        const p = pad[i], v = b[p];
        if (attacker ? v !== D : v !== A) continue;
        for (let k = 0; k < 2; k++) {
          const d = this.dirs[k], x = b[p + d], y = b[p - d];
          const fx = attacker ? x === A : x === D || x === helper, fy = attacker ? y === A : y === D || y === helper;
          if (y === 0 && (fx || (x === 0 && special[p + d]))) { cap[p - d] = stamp; any = true; }
          if (x === 0 && (fy || (y === 0 && special[p - d]))) { cap[p + d] = stamp; any = true; }
        }
      }
      if (attacker) {
        const k = this.king; let open = 0, at = 0;
        if (this.size === 7 && !this.nearThrone[k]) {
          for (const d of this.dirs) if (b[k + d] === 0 && (b[k - d] === A || (b[k - d] === 0 && special[k - d]))) { cap[k + d] = stamp; any = true; }
        } else {
          for (const d of this.dirs) { const p = k + d; if (b[p] === A || (p === this.throne && b[p] === 0)) continue; open += b[p] === 0 ? 1 : 9; at = p; }
          if (open === 1) { cap[at] = stamp; any = true; }
        }
      }
      return any;
    }
    /** Fills the move list of this ply; `only` keeps just the captures, and with `run` also every move of the king. */
    list(ply, attacker, best, only, run = false) {
      const { b, special, cap, dirs, pad } = this, moves = this.moves[ply], order = this.order[ply], hist = this.hist[attacker ? 0 : 1], stamp = this.capStamp, killer = this.killers[ply]; let n = 0;
      for (let i = 0; i < pad.length; i++) {
        const from = pad[i], v = b[from];
        if (attacker ? v !== A : v !== D && v !== K) continue;
        for (let k = 0; k < 4; k++) for (let d = dirs[k], to = from + d; b[to] === 0; to += d) {
          if (special[to] && v !== K) continue;
          const takes = cap[to] === stamp && !(v === K && this.unarmed), m = from | (to << 8);
          if (only && !takes && !(v === K && run)) continue;
          moves[n] = m;
          order[n++] = m === best ? 2e9 : v === K && this.corner[to] ? 1.9e9 : takes ? 1e9 : m === killer ? 9e8 : hist[from * this.n + to] + (v === K ? 40 : 0);
        }
      }
      return n;
    }
    /** Next best-looking move of a list, sorted lazily. */
    next(ply, i, n) {
      const m = this.moves[ply], o = this.order[ply]; let k = i;
      for (let j = i + 1; j < n; j++) if (o[j] > o[k]) k = j;
      if (k !== i) { const a = m[i], c = o[i]; m[i] = m[k]; o[i] = o[k]; m[k] = a; o[k] = c; }
      return m[i];
    }

    /** Can no defender and not the king reach the edge? */
    ringed() {
      const { b, mark, queue, dirs } = this, stamp = ++this.stamp; let tail = 0;
      for (const p of this.pad) if (this.edge[p] && b[p] !== A) { if (b[p]) return false; mark[p] = stamp; queue[tail++] = p; }
      for (let head = 0; head < tail; head++) for (let k = 0; k < 4; k++) { const p = queue[head] + dirs[k], v = b[p]; if (v === WALL || v === A || mark[p] === stamp) continue; if (v) return false; mark[p] = stamp; queue[tail++] = p; }
      return true;
    }
    /** How many corners the king could run to from this edge square. */
    open(p) {
      const { b, corner, dirs } = this, k = b[p - 1] === WALL || b[p + 1] === WALL ? 0 : 1; let n = 0;
      for (const d of [dirs[k], dirs[k + 2]]) { let q = p + d; while (b[q] === 0) q += d; if (corner[q - d]) n++; }
      return n;
    }
    /** Must the side to move answer a threat at once: an open corner, or a king about to be caught? */
    urgent(attacker) {
      const { b, king: k, dirs, special } = this;
      if (attacker) return this.edge[k] === 1 && this.open(k) > 0;
      let gap = 0, gaps = 0; const pair = this.size === 7 && !this.nearThrone[k];
      for (const d of dirs) {
        const p = k + d;
        if (pair) { if (b[p] === 0 && (b[k - d] === A || (b[k - d] === 0 && special[k - d])) && this.near(p)) return true; } else if (b[p] !== A && !(p === this.throne && b[p] === 0)) { gaps += b[p] === 0 ? 1 : 9; gap = p; }
      }
      return !pair && gaps === 1 && this.near(gap);
    }
    /** Can an attacker reach this empty square in one move? */
    near(p) { const { b, dirs } = this; if (this.special[p]) return false; for (const d of dirs) { let q = p + d; while (b[q] === 0) q += d; if (b[q] === A) return true; } return false; }
    /** How good is this quiet position for the king's side? */
    evaluate(attackerToMove) {
      const { b, w, dirs, dist, queue, mark, king } = this; let score = this.count[D] * w.d - this.count[A] * w.a;
      // the king's travels: how many of his moves to each corner
      dist.fill(-1); dist[king] = 0; let tail = 1, forks = 0, runs = 0, one = 0, two = 0, three = 0, steps = 0; queue[0] = king;
      for (let head = 0; head < tail; head++) {
        const from = queue[head], t = dist[from] + 1; if (t > 3) break;
        for (let k = 0; k < 4; k++) for (let d = dirs[k], p = from + d; b[p] === 0; p += d) {
          if (t === 1) { steps++; if (this.edge[p]) { const o = this.open(p); if (o) runs++; if (o > 1) forks++; } }
          if (dist[p] >= 0) { if (dist[p] < t) break; continue; }
          dist[p] = t; queue[tail++] = p;
          if (this.corner[p]) t === 1 ? one++ : t === 2 ? two++ : three++;
        }
      }
      if (one) { if (!attackerToMove) return NEAR; if (one > 1) return NEAR - 1000; }
      // a step to the edge with a clear run to two corners can hardly be answered
      if (forks) score += attackerToMove ? (forks > 1 ? w.fork * 2 : w.fork) : w.fork * 8;
      score += runs * w.run + one * w.road + two * w.two + three * w.three + steps * w.step;
      // the ground he could still reach if his own men stepped aside: this is what the attackers' ring takes away
      const stamp = ++this.stamp; tail = 1; queue[0] = king; mark[king] = stamp; let gates = 0, edge = false;
      for (let head = 0; head < tail; head++) for (let k = 0; k < 4; k++) {
        const p = queue[head] + dirs[k], v = b[p]; if (v === WALL || v === A || mark[p] === stamp) continue;
        mark[p] = stamp; queue[tail++] = p; if (this.corner[p]) gates++; if (this.edge[p]) edge = true;
      }
      score += gates * w.gate + tail * w.area; if (!gates) score -= w.closed; if (!edge) score -= w.closed;
      // how close each corner is to being fenced off: the first posts matter little, the last ones a lot
      if (w.seal) for (const fences of this.fences) {
        let best = 9;
        for (const f of fences) { let gap = 0; for (const p of f) if (b[p] !== A) gap += b[p] === 0 ? 1 : 2; if (gap < best) best = gap; }
        score -= best === 0 ? w.seal * 3 : best === 1 ? w.seal * 1.7 : best === 2 ? w.seal * 0.7 : 0;
      }
      // attackers beside the king
      let press = 0; for (let k = 0; k < 4; k++) if (b[king + dirs[k]] === A) press++;
      score -= press * press * w.press;
      if (w.trap && !this.nearThrone[king]) for (let k = 0; k < 4; k++) { const d = dirs[k]; if (b[king + d] === 0 && b[king - d] === A) score -= w.trap; }
      // the attackers' net: corner posts and diagonal links; and defenders who already stand outside it
      const W = this.W, pull = gates ? 0 : w.pull, kx = king % W, ky = (king - kx) / W; // once every corner is shut, the net tightens around the king
      for (let i = 0; i < this.pad.length; i++) {
        const p = this.pad[i], v = b[p];
        if (v === A) { if (pull) { const x = p % W, y = (p - x) / W; score += pull * Math.max(Math.abs(x - kx), Math.abs(y - ky)); } if (this.guard[p]) score -= w.guard; if (b[p + W + 1] === A) score -= w.link; if (b[p + W - 1] === A) score -= w.link; } else if (v === D && mark[p] !== stamp) score += w.out;
      }
      return score;
    }
    /** A little taste, fixed for the length of one move, so that games differ. */
    taste() { return this.noise ? ((((this.h ^ this.salt) * 0x9e3779b1) >>> 16) & 255) / 255 * this.noise : 0; }

    quiet(ply, attacker, alpha, beta, left) {
      this.nodes++;
      const stand = this.evaluate(attacker), v = (attacker ? -stand : stand) + this.taste();
      if (v >= beta || left === 0 || Math.abs(v) >= NEAR - 2000) return v; if (v > alpha) alpha = v;
      if (!this.marks(attacker)) return alpha;
      const n = this.list(ply, attacker, 0, true); let best = v;
      for (let i = 0; i < n; i++) {
        const m = this.next(ply, i, n), took = this.go(m & 255, m >> 8);
        const s = took >= 100 ? WIN - ply : -this.quiet(ply + 1, !attacker, -beta, -alpha, left - 1);
        this.back(); if (s > best) { best = s; if (s > alpha) alpha = s; if (s >= beta) break; }
      }
      return best;
    }
    full() { return this.nodes >= this.limit || ((this.nodes & 255) === 0 && Date.now() > this.deadline) || this.stopped; }
    /** What is remembered about this position? Fills this.slot and this.best; returns a score when that is enough. */
    recall(depth, attacker, alpha, beta) {
      const slot = (this.slot = (this.h ^ (attacker ? 0x55555555 : 0)) & (this.TT - 1)), check = (this.check = this.h2 ^ (attacker ? 0x3c3c3c3c : 0)); this.best = 0;
      if (this.ttKey[slot] !== check || !this.ttInfo[slot]) return null;
      this.best = this.ttMove[slot]; const info = this.ttInfo[slot], s = this.ttScore[slot], kind = info & 3;
      return info >> 2 >= depth && Math.abs(s) < NEAR - 2000 && (kind === 3 || (kind === 1 && s >= beta) || (kind === 2 && s <= alpha)) ? s : null;
    }
    store(slot, check, depth, move, score, low, beta) { this.ttKey[slot] = check; this.ttMove[slot] = move; this.ttScore[slot] = score; this.ttInfo[slot] = (depth << 2) | (score >= beta ? 1 : score <= low ? 2 : 3); }
    /** This move refuted a line: try it early elsewhere too. */
    praise(ply, m, depth, attacker) { this.killers[ply] = m; const h = this.hist[attacker ? 0 : 1], at = (m & 255) * this.n + (m >> 8); h[at] = Math.min(8e8, h[at] + depth * depth); }

    /** The last two moves of the search: fast, never pauses. Takes about a millisecond or two. */
    search(ply, depth, attacker, alpha, beta) {
      if (this.full()) { this.stopped = true; return 0; }
      if (depth <= 0 && this.reduce && this.w.ext && ply < 24 && this.urgent(attacker)) depth = 1; // a forced answer costs no depth
      if (depth <= 0) return this.quiet(ply, attacker, alpha, beta, this.captures);
      this.nodes++;
      const known = this.recall(depth, attacker, alpha, beta); if (known !== null) return known;
      const { slot, check, best } = this, low = alpha; let few = false, top = -WIN + ply, pick = 0;
      // when far behind near the end of the search, only captures and the king's own moves can still turn it around
      if (this.reduce && this.w.cut && Math.abs(alpha) < NEAR - 2000 && !this.urgent(attacker)) { const e = this.evaluate(attacker), v = attacker ? -e : e; if (v + this.w.cut * depth <= alpha) { few = true; top = v; } }
      const any = this.marks(attacker), n = few && !any && attacker ? 0 : this.list(ply, attacker, best, few, true);
      for (let i = 0; i < n; i++) {
        const m = this.next(ply, i, n), s = this.child(m, ply, depth, attacker, alpha, beta, i);
        if (this.stopped) return 0;
        if (s > top) { top = s; pick = m; if (s > alpha) alpha = s; if (s >= beta) { this.praise(ply, m, depth, attacker); break; } }
      }
      this.store(slot, check, depth, pick, top, low, beta); return top;
    }
    /** Plays move m, returns its value for the mover. Later moves get a cheap look first. */
    child(m, ply, depth, attacker, alpha, beta, i) {
      const from = m & 255, to = m >> 8; if (this.corner[to]) return WIN - ply; // only the king can go there
      const took = this.go(from, to); let s;
      if (took >= 100 || (attacker && this.ringed())) s = WIN - ply;
      else if (i === 0) s = -this.search(ply + 1, depth - 1, !attacker, -beta, -alpha);
      else { s = -this.search(ply + 1, depth - 1, !attacker, -alpha - 1, -alpha); if (s > alpha && s < beta && !this.stopped) s = -this.search(ply + 1, depth - 1, !attacker, -beta, -alpha); }
      this.back(); return s;
    }
    /** The same for deeper searches, as a generator: it yields every few milliseconds, so the page can breathe. */
    *deep(ply, depth, attacker, alpha, beta, passed = false) {
      if (depth < 3) return this.search(ply, depth, attacker, alpha, beta);
      if (this.full()) { this.stopped = true; return 0; }
      this.nodes++;
      const known = this.recall(depth, attacker, alpha, beta); if (known !== null) return known;
      const { slot, check, best } = this, low = alpha; let top = -WIN + ply, pick = 0;
      // so good that even passing the move would be enough: no need to look closely
      if (this.reduce && !passed && beta - alpha <= 1 && Math.abs(beta) < NEAR - 2000) {
        const e = this.evaluate(attacker);
        if ((attacker ? -e : e) >= beta) { const s = -(yield* this.deep(ply + 1, depth - 3, !attacker, -beta, -beta + 1, true)); if (this.stopped) return 0; if (s >= beta && s < NEAR - 2000) return s; }
      }
      this.marks(attacker); const n = this.list(ply, attacker, best, false);
      for (let i = 0; i < n; i++) {
        const m = this.next(ply, i, n), s = yield* this.deepChild(m, ply, depth, attacker, alpha, beta, i);
        if (this.stopped) return 0;
        if (s > top) { top = s; pick = m; if (s > alpha) alpha = s; if (s >= beta) { this.praise(ply, m, depth, attacker); break; } }
      }
      this.store(slot, check, depth, pick, top, low, beta); return top;
    }
    *deepChild(m, ply, depth, attacker, alpha, beta, i) {
      if (this.nodes - this.paused > 200) { this.paused = this.nodes; yield; }
      const from = m & 255, to = m >> 8; if (this.corner[to]) return WIN - ply;
      const took = this.go(from, to); let s;
      if (took >= 100 || (attacker && this.ringed())) s = WIN - ply;
      else if (i === 0) s = -(yield* this.deep(ply + 1, depth - 1, !attacker, -beta, -alpha));
      else {
        const less = !this.reduce || took || depth < 3 || i < 5 ? 0 : i < 25 || depth < 4 ? 1 : 2;
        s = -(yield* this.deep(ply + 1, depth - 1 - less, !attacker, -alpha - 1, -alpha));
        if (s > alpha && (less || s < beta) && !this.stopped) s = -(yield* this.deep(ply + 1, depth - 1, !attacker, -beta, -alpha));
      }
      this.back(); return s;
    }
  }

  /* Easy looks one move ahead and is easily distracted. Medium sees your answer. Hard keeps looking deeper while there is time. */
  const SKILL = {
    easy: { depth: 1, captures: 0, noise: 170, slip: 0.3, nodes: 1e9, ms: 1000 },
    medium: { depth: 2, captures: 1, noise: 45, slip: 0, nodes: 40000, ms: 900 },
    hard: { depth: 12, captures: 4, noise: 9, slip: 0, nodes: 1e9, ms: 1500, reduce: true },
  };
  const brains = {};

  /** Picks a move for the side to move. Resolves { from, to, score, depth, nodes }, or null when `signal` aborted. */
  const think = async (state, { level = 'medium', random = Math.random, breathe = () => {}, signal, weights, ...change } = {}) => {
    const skill = { ...SKILL[level], ...change }, attacker = state.side === 'a', size = state.size;
    const brain = change.brain || (weights ? new Brain(size, weights) : null) || brains[size] || (brains[size] = new Brain(size));
    const legal = Rules.legal(state); if (!legal.length) return null;
    const pad = brain.pad, back = brain.cells, answer = (m, more) => ({ from: back[m.from], to: back[m.to], ...more });
    if (legal.length === 1) return { from: legal[0].from, to: legal[0].to };
    brain.unarmed = !!state.unarmed; brain.w = brain.weights[state.side]; brain.load(state.board); brain.undoStack.length = 0;
    // moves that end the game at once need no thought
    const seen = new Set(state.seen);
    const root = legal.map((m) => {
      const after = Rules.play(state.board, size, m.from, m.to, state.unarmed).board;
      const wins = after.indexOf('k') < 0 || (state.board[m.from] === 'k' && brain.corner[pad[m.to]]) || (attacker && Rules.ringed(after, size));
      // going back and forth leads nowhere, so a position seen before costs something
      return { from: pad[m.from], to: pad[m.to], wins, cost: seen.has(Rules.other(state.side) + after) ? 60 : 0, took: m.taken.length, score: 0 };
    });
    const win = root.find((m) => m.wins); if (win) return answer(win, { score: WIN });
    if (random() < skill.slip) { // a daydream: any sensible-looking move, without checking what the other side does next
      const pool = root.filter((m) => m.took); const m = (pool.length && random() < 0.6 ? pool : root)[Math.floor(random() * (pool.length && random() < 0.6 ? pool.length : root.length))];
      if (m) return answer(m, { score: 0 });
    }
    brain.ttInfo.fill(0); brain.hist.forEach((h) => h.fill(0)); brain.killers.fill(0);
    Object.assign(brain, { nodes: 0, limit: skill.nodes, deadline: Date.now() + skill.ms, stopped: false, captures: skill.captures, noise: skill.noise, reduce: !!skill.reduce, salt: Math.floor(random() * 2 ** 31), paused: 0 });
    for (const m of root) m.order = m.took * 1000 + random();
    root.sort((a, b) => b.order - a.order);
    const job = (brain.job = {}); let best = root[0], depth = 0;
    /** Runs one root move to its end, with pauses. Returns null when somebody aborted, or when a newer question took over this brain. */
    const look = async (m, d, low, high, i) => {
      const run = brain.deepChild(m, 0, d, attacker, low, high, i);
      for (let step = run.next(); ; step = run.next()) { if (step.done) return step.value; const pause = breathe(); if (pause) { await pause; if (signal?.aborted || brain.job !== job) return null; } }
    };
    for (let d = 1; d <= skill.depth; d++) {
      let alpha = -Infinity, top = null;
      for (const m of root) {
        const packed = m.from | (m.to << 8), floor = alpha === -Infinity ? -2 * WIN : alpha + m.cost; let s;
        if (top === null) s = await look(packed, d, -2 * WIN, 2 * WIN, 0);
        else { s = await look(packed, d, floor, floor + 1, 0); if (s !== null && s > floor && !brain.stopped) s = await look(packed, d, floor, 2 * WIN, 0); }
        if (s === null) return null;
        if (brain.stopped) break;
        m.score = s - m.cost; if (top === null || m.score > alpha) { alpha = m.score; top = m; }
        const pause = breathe(); if (pause) { await pause; if (signal?.aborted || brain.job !== job) return null; }
      }
      if (top) { best = top; if (!brain.stopped) depth = d; root.splice(root.indexOf(top), 1); root.unshift(top); }
      if (brain.stopped || Math.abs(best.score) >= NEAR - 2000 && d > 3) break;
    }
    return answer(best, { score: best.score, depth, nodes: brain.nodes });
  };

  const AI = { think, Brain, SKILL, WEIGHTS };
  if (typeof module !== 'undefined') module.exports = AI; else root.HnefataflAI = AI;
})(typeof window === 'undefined' ? globalThis : window);
