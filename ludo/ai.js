/* Computer players. LudoAI.choose(state, level, random) returns the piece to move. */
(function (root) {
  'use strict';
  const R = typeof module !== 'undefined' ? require('./rules.js') : root.LudoRules;
  const { YARD, HOME, LAST_SHARED, TRACK } = R;
  /** Weights of the hard player, tuned by letting versions play each other. */
  const W = { out: 16, safe: 3, column: 5, home: 12, again: 9, enemy: 1, danger: 1, later: 0.35, threat: 0.22, wall: 5 };

  /**
   * Chance that a player hits a square in one turn, counting the extra spins after a 6.
   * near: distances from their pieces on the track. yard: distance from their start square if a piece still waits in the yard, else 0.
   */
  const hitChance = (near, yard) => {
    if (!near.length && !yard) return 0;
    let p = 0;
    for (let a = 1; a <= 6; a++) {
      if (near.includes(a)) p += 1 / 6;
      else if (a === 6) for (let b = 1; b <= 6; b++) {
        if (near.includes(b) || near.includes(6 + b) || yard === b) p += 1 / 36;
        else if (b === 6) for (let c = 1; c <= 5; c++) if (near.includes(c) || near.includes(6 + c) || near.includes(12 + c) || (yard && (yard === c || yard === 6 + c))) p += 1 / 216;
      }
    }
    return p;
  };
  /** Chance that `hunter` hits the shared square `sq` in its next turn. */
  const chance = (s, hunter, sq) => {
    if (s.places.includes(hunter)) return 0;
    const near = [], start = s.corners[hunter] * 13;
    let yard = 0;
    const clear = (from, d) => { if (s.blocks) for (let i = 1; i <= d; i++) if (R.walled(s, hunter, (from + i) % TRACK)) return false; return true; };
    for (const p of s.pos[hunter]) {
      if (p > LAST_SHARED) continue;
      const from = p === YARD ? start : R.square(s, hunter, p), d = (sq - from + TRACK) % TRACK;
      if (d < 1 || d > 17 || Math.max(p, 0) + d > LAST_SHARED || !clear(from, d)) continue;
      if (p === YARD) { if (!R.walled(s, hunter, start)) yard = d; } else near.push(d);
    }
    return hitChance(near, yard);
  };
  const worth = (p) => (p === YARD ? 0 : p === HOME ? W.out + HOME + W.home : W.out + p + (p > LAST_SHARED ? W.column : 0));

  /** How good the table looks for `me`, in steps. */
  const value = (s, me) => {
    const others = s.pos.map((_, i) => i).filter((i) => i !== me);
    let v = s.seat === me && s.again ? W.again : 0;
    s.pos[me].forEach((p) => {
      v += worth(p);
      const sq = R.square(s, me, p); if (sq < 0) return;
      if (R.isSafe(sq)) { v += W.safe; return; }
      if (s.blocks && s.pos[me].filter((q) => q === p).length > 1) { v += W.wall; return; }
      let ok = 1; for (const o of others) ok *= 1 - chance(s, o, sq);
      // hit before my next turn, or in the turn after that if I cannot get away
      v -= W.danger * (1 - ok) * (1 + W.later * ok) * worth(p);
    });
    const total = others.map((o) => s.pos[o].reduce((t, p) => t + worth(p), 0)), lead = Math.max(...total);
    others.forEach((o, k) => {
      const w = W.enemy * (total[k] === lead ? 1 : 0.8) * (others.length > 1 ? 0.8 : 1);
      v -= w * total[k];
      for (const p of s.pos[o]) { const sq = R.square(s, o, p); if (sq >= 0 && !R.isSafe(sq)) v += w * W.threat * chance(s, me, sq) * worth(p); }
    });
    return v;
  };

  const best = (list, score) => list.reduce((a, c) => { const v = score(c); return !a || v > a.v ? { c, v } : a; }, null).c;
  const levels = {
    /** Mostly wanders, but likes a capture now and then. */
    easy(s, list, random) { const hit = list.find((c) => c.captures.length); return hit && random() < 0.4 ? hit : list[Math.floor(random() * list.length)]; },
    /** Sees its own chances, never looks over its shoulder. */
    medium(s, list, random) {
      return best(list, (c) => {
        const sq = R.square(s, s.seat, c.to);
        return (c.captures.length ? 100 : 0) + (c.to === HOME ? 60 : 0) + (c.from === YARD ? 50 : 0) + (sq >= 0 && R.isSafe(sq) ? 15 : 0) + c.to / 10 + random() * 12;
      });
    },
    /** Weighs captures, escapes, safety, blocks and progress by the real chance of being hit. */
    hard(s, list) { return best(list, (c) => value(R.apply(s, { type: 'move', piece: c.pieces[0] }), s.seat)); },
  };
  const AI = {
    W, chance, hitChance,
    choose(s, level, random) { const list = R.choices(s); return (list.length === 1 ? list[0] : levels[level](s, list, random)).pieces[0]; },
  };
  if (typeof module !== 'undefined') module.exports = AI; else root.LudoAI = AI;
})(typeof window === 'undefined' ? globalThis : window);
