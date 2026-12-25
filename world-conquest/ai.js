/* Computer players. They know what a person at the table knows: the map, everyone's number of cards, their own hand and mission.
   ConquestAI.choose(state, seat, { level, pick, breathe }) resolves one action. pick() gives a fair 1..6 from the wheel. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const R = node ? require('./rules.js') : root.ConquestRules;
  const { COUNT, NEAR, CONT, CONT_OF } = R, ALL = R.IDS.map((_, r) => r);
  const EDGE = CONT.map((c, k) => c.regions.filter((r) => NEAR[r].some((q) => CONT_OF[q] !== k))); // the doors of each continent
  const best = (list, score) => { let top = null, v = -Infinity; for (const x of list) { const s = score(x); if (s > v) { v = s; top = x; } } return top; };
  const any = (list, random) => list[Math.floor(random() * list.length)];
  const enemies = (s, r) => NEAR[r].filter((q) => s.owner[q] !== s.owner[r]);
  const asPut = (map) => [...map].filter(([, n]) => n > 0);

  /* ----- things every level does the same way ----- */
  const fight = (s, from, to, pick, risk = s.armies[from] - 1) => ({ type: 'fight', from, to, risk, rounds: R.drawBattle(risk, s.armies[to], pick) });
  const trade = (s, set) => ({ type: 'trade', cards: set.cards, ...(set.mine.length && { bonus: best(set.mine, (r) => enemies(s, r).length * 10 + s.armies[r]) }) });
  const setups = (s, seat, weight, random, all) => { // the opening: spread over the best borders, more on the better ones
    const left = s.pools[seat], n = all ? left : Math.min(R.GROUP, left), mine = R.regionsOf(s, seat), put = new Map();
    for (let i = 0; i < n; i++) { const r = best(mine, (q) => weight(q) / (s.armies[q] + (put.get(q) || 0) + 0.5) + random() * 0.05); put.set(r, (put.get(r) || 0) + 1); }
    return { type: 'setup', put: asPut(put), ...(all && { all: true }) };
  };
  /** How much each region of mine matters at the start: continents I nearly hold, and small ones, first. */
  const openingWeight = (s, seat) => {
    const share = CONT.map((c) => c.regions.filter((r) => s.owner[r] === seat).length / c.regions.length), wish = CONT.map((c, k) => (share[k] ** 2 * c.bonus) / Math.sqrt(EDGE[k].length + c.regions.length * 0.4));
    return (r) => { const foes = enemies(s, r).length; return foes ? 0.15 + wish[CONT_OF[r]] * 3 + foes * 0.03 : 0.01; };
  };

  /* ===== easy: attacks at random when stronger, forgets to defend ===== */
  const easy = {
    place(s, seat, { random }) { const at = R.regionsOf(s, seat).filter((r) => enemies(s, r).length), put = new Map(); for (let left = s.pool; left > 0; ) { const r = any(at, random), n = Math.min(left, 1 + Math.floor(random() * 3)); put.set(r, (put.get(r) || 0) + n); left -= n; } return asPut(put); },
    attack(s, seat, { random, pick }) {
      const list = []; for (const r of R.regionsOf(s, seat)) if (s.armies[r] > 2) for (const q of enemies(s, r)) if (s.armies[r] > s.armies[q] + 1) list.push([r, q]);
      if (!list.length || random() < (s.took ? Math.max(0, 0.45 - s.round * 0.012) : 0.12)) return null;
      const [from, to] = random() < s.round / 60 ? best(list, ([a, b]) => s.armies[a] - s.armies[b]) : any(list, random); // long games make it bolder
      return fight(s, from, to, pick);
    },
    move: (s, seat, { random }) => Math.floor(random() * (s.move.max + 1)),
    fortify(s, seat, { random }) { const from = best(R.regionsOf(s, seat).filter((r) => s.armies[r] > 1 && !enemies(s, r).length), (r) => s.armies[r]); if (from == null) return null; const to = R.reach(s, from).filter((r) => enemies(s, r).length); return to.length ? { from, to: any(to, random), n: s.armies[from] - 1 } : null; },
  };

  /* ===== medium: picks a continent, takes it, keeps its borders ===== */
  const aims = (s, seat) => { // the continent worth going for now
    const m = s.missions?.[seat], score = CONT.map((c, k) => {
      const mine = c.regions.filter((r) => s.owner[r] === seat), foe = c.regions.filter((r) => s.owner[r] !== seat); if (!foe.length) return -1;
      const near = mine.concat(ALL.filter((r) => s.owner[r] === seat && NEAR[r].some((q) => foe.includes(q)))), power = near.reduce((n, r) => n + s.armies[r], 0), wall = foe.reduce((n, r) => n + s.armies[r], 0);
      return near.length ? ((power + s.pool + 1) / (wall + 1)) * Math.sqrt(c.bonus) * (0.5 + mine.length / c.regions.length) * (m?.type === 'continents' && m.list.includes(k) ? 3 : 1) : -1;
    });
    return score.indexOf(Math.max(...score));
  };
  const medium = {
    place(s, seat) {
      const aim = aims(s, seat), mine = R.regionsOf(s, seat).filter((r) => enemies(s, r).length), put = new Map(); let left = s.pool; const add = (r, n) => { put.set(r, (put.get(r) || 0) + n); left -= n; };
      // first the doors of continents already held
      for (const k of R.continentsOf(s, seat)) for (const r of EDGE[k]) { const foe = Math.max(0, ...enemies(s, r).map((q) => s.armies[q])), want = Math.min(left, Math.ceil(foe * 0.8) + 1 - s.armies[r]); if (foe && want > 0 && left > s.pool / 2) add(r, Math.min(want, Math.ceil(s.pool / 3))); }
      const start = best(mine.filter((r) => NEAR[r].some((q) => CONT_OF[q] === aim && s.owner[q] !== seat)), (r) => s.armies[r] + NEAR[r].filter((q) => CONT_OF[q] === aim && s.owner[q] !== seat).length) ?? best(mine, (r) => s.armies[r]);
      if (left > 0) add(start, left); return asPut(put);
    },
    attack(s, seat, { pick }) {
      const aim = aims(s, seat), list = [], m = s.missions?.[seat], total = s.owner.reduce((n, o, r) => n + (o === seat ? s.armies[r] : 0), 0), all = s.armies.reduce((a, b) => a + b, 0), bold = total / all > 0.45 || s.round > 25;
      for (const from of R.regionsOf(s, seat)) if (s.armies[from] > 1) for (const to of enemies(s, from)) {
        const o = R.odds(s.armies[from] - 1, s.armies[to]), k = CONT_OF[to], owner = s.owner[to], breaks = owner < s.out.length && R.holds(s, owner, k), last = R.regionsOf(s, owner).length === 1 && owner < s.out.length, chase = m?.type === 'defeat' && m.seat === owner;
        const why = (k === aim ? 2 : 0) + (breaks ? 1.5 : 0) + (last ? 2 : 0) + (chase ? 1.5 : 0) + (s.took ? 0 : 1.2) + (bold ? 1 : 0); if (!why || o.win < (why > 1.6 ? 0.62 : 0.75)) continue;
        const guard = R.continentsOf(s, seat).some((c) => EDGE[c].includes(from)) && k !== aim ? 1 : 0; list.push({ from, to, v: why + o.win * 2 - guard });
      }
      const x = best(list, (l) => l.v); return x && fight(s, x.from, x.to, pick);
    },
    move(s, seat) { const { from, to, max } = s.move, a = enemies(s, from).length, b = enemies(s, to).length; return !a ? max : !b ? 0 : R.continentsOf(s, seat).some((k) => EDGE[k].includes(from)) ? Math.floor(max / 2) : max; },
    fortify(s, seat) {
      const from = best(R.regionsOf(s, seat).filter((r) => s.armies[r] > 1 && !enemies(s, r).length), (r) => s.armies[r]); if (from == null) return null;
      const own = R.continentsOf(s, seat), to = best(R.reach(s, from).filter((r) => enemies(s, r).length), (r) => (own.some((k) => EDGE[k].includes(r)) ? 20 : 0) + Math.max(...enemies(s, r).map((q) => s.armies[q])) - s.armies[r] * 0.5); return to == null ? null : { from, to, n: s.armies[from] - 1 };
    },
  };

  /* ===== hard: imagines whole campaigns and compares the worlds they lead to ===== */
  const CHANCES = (a, d) => R.odds(Math.round(a), Math.round(d));
  /** Everything about this moment that does not change while planning. */
  const outlook = (s, seat) => {
    const n = s.out.length, living = R.alive(s), setNow = s.sets === 'fixed' ? 7 : R.rising(s.traded), total = s.armies.reduce((a, b) => a + b, 0);
    return { s, seat, n, living, foes: living.filter((p) => p !== seat).length, card: Math.min(setNow, total * 0.25) / 3.4, cards: s.hands.map((h) => h.length), mission: s.missions?.[seat], last: s.limit && s.round >= s.limit, near: s.limit ? s.round / s.limit : 0, late: Math.min(1, Math.max(0, (s.round - 14) / 20)), old: Math.min(1, Math.max(0, (s.round - 30) / 25)) };
  };
  /** What matters how much. Tuned by letting thousands of games play out. */
  const W = { safe: 3.928, held: 1.635, part: 0.558, income: 0.516, border: 0.19, idle: 0.072, power: 0.95, might: 0.843, rich: 0.832, each: 0.598, base: 0.046, top: 0.164, out: 38.781, loot: 0.812, card: 0.755, gain: 0.109, least: 0.261, bruise: 0.416, fear: 0.383, keep: 1 };
  /** How good a world is for me, counted in armies. */
  const worth = (c, owner, armies, took) => {
    const { seat, n } = c, count = new Array(n + 1).fill(0), power = new Array(n + 1).fill(0), bonus = new Array(n + 1).fill(0); let v = 0, spread = 0;
    for (let r = 0; r < COUNT; r++) { count[owner[r]]++; power[owner[r]] += armies[r]; if (owner[r] === seat && armies[r] >= 2) spread++; }
    // the danger for one region of mine: the strongest neighbor after its next reinforcements
    const danger = (r) => { let worst = 0; for (const q of NEAR[r]) { const o = owner[q]; if (o === seat || o >= n) continue; const more = Math.max(3, count[o] / 3) * 0.6 + (c.cards[o] >= 4 ? c.card * 1.6 : 0), w = CHANCES(armies[q] - 1 + more, armies[r]).win; if (w > worst) worst = w; } return worst; };
    for (let k = 0; k < CONT.length; k++) {
      const { regions, bonus: b } = CONT[k], first = owner[regions[0]]; let mine = 0, foe = 0, whole = true;
      for (const r of regions) { if (owner[r] !== first) whole = false; if (owner[r] === seat) mine++; else foe += armies[r]; }
      const wanted = c.mission?.type === 'continents' && c.mission.list.includes(k) ? 2.6 : 1;
      if (whole && first === seat) { let safe = 1; for (const r of EDGE[k]) safe *= 1 - W.fear * danger(r); v += b * wanted * (W.held + W.safe * safe); }
      else { if (whole) bonus[first] += b; v += b * wanted * W.part * (mine / regions.length) ** 2 * (power[seat] / (power[seat] + foe * 1.5)); }
    }
    const income = Math.max(3, count[seat] / 3); v += income * W.income;
    let border = 0, idle = 0; for (let r = 0; r < COUNT; r++) if (owner[r] === seat) { let open = false; for (const q of NEAR[r]) if (owner[q] !== seat) { open = true; break; } if (open) { border++; if (armies[r] > 3) v += Math.min(4, armies[r] * 0.05); } else idle += armies[r] - 1; }
    v -= border * W.border + idle * W.idle; v += power[seat] * W.power * (1 - 0.35 * c.late - 0.6 * c.old); // the longer it lasts, the less an army is worth keeping
    // rivals: their strength counts against me, the strongest one most of all
    const each = 1 / Math.max(1, c.foes); let top = 0;
    for (const p of c.living) if (p !== seat) {
      if (!count[p]) { v += W.out + c.cards[p] * c.card * W.loot; continue; }
      const might = power[p] * W.might + (Math.max(3, count[p] / 3) + bonus[p] * 1.25) * W.rich; v -= might * (each * W.each + W.base); if (might > top) top = might;
      if (count[p] < 4) v += (4 - count[p]) * 0.35 * (1 + c.cards[p] * 0.5);
    }
    v -= top * W.top; if (count[n]) v -= power[n] * 0.12;
    if (took) v += c.card * W.card;
    // goals other than the whole world
    const m = c.mission, goal = c.s.goal;
    if (goal === 'short') { v += count[seat] >= 24 ? 900 : Math.max(0, count[seat] - 12) ** 2 * 0.09; for (const p of c.living) if (p !== seat && count[p] > 15) v -= (count[p] - 15) ** 2 * 0.25; }
    if (m) {
      if (m.type === 'regions') v += count[seat] >= m.n ? 900 : Math.max(0, count[seat] - 12) ** 2 * 0.09;
      if (m.type === 'spread') v += spread >= m.n ? 900 : count[seat] * 0.25 + spread * 0.3 + Math.max(0, spread - 9) ** 2 * 0.12;
      if (m.type === 'defeat') v += count[m.seat] ? (COUNT - count[m.seat]) * 0.45 - power[m.seat] * 0.25 : 900;
      if (m.type === 'continents') { const held = CONT.map((x) => x.regions.every((r) => owner[r] === seat)), have = m.list.filter((k) => held[k]).length; if (have === m.list.length && held.filter(Boolean).length >= m.list.length + m.extra) v += 900; }
    }
    if (c.near) v += count[seat] * (c.last ? 5 : c.near ** 3 * 1.5) + (c.last ? power[seat] * 0.02 : 0);
    if (c.living.length > 1 && c.living.every((p) => p === seat || !count[p])) v += 1e6;
    return v;
  };
  /**
   * The best campaign for the stack in `from`: region after region, always moving on with everything that is left.
   * Weighs each step by the chance of getting that far. Returns { value, to, win } where `to` is the first target.
   */
  const campaign = (c, owner, armies, from, took, wide = 7, deep = 9) => {
    const lost = armies[from]; let top = { value: -Infinity, to: null, win: 0 };
    let front = [{ owner, armies, at: from, stack: armies[from], win: 1, sum: 0, first: null, took, pass: 0 }];
    for (let step = 0; step < deep && front.length; step++) {
      const next = [];
      for (const f of front) for (const q of NEAR[f.at]) {
        const o = f.owner[q]; if (o === c.seat || f.stack < 2) continue;
        const { win, left } = CHANCES(f.stack - 1, f.armies[q]); if (win * f.win < W.least) continue;
        const own = f.owner.slice(), arm = f.armies.slice(), keep = Math.max(1, left); own[q] = c.seat; arm[f.at] = 1; arm[q] = keep;
        // what is left when this step fails: the stack is gone, the defenders are bruised
        const broken = f.armies.slice(); broken[f.at] = 1; broken[q] = Math.max(1, f.armies[q] * W.bruise); const fail = f.sum + f.win * (1 - win) * worth(c, f.owner, broken, f.took);
        const reached = f.win * win, value = fail + reached * worth(c, own, arm, true), x = { owner: own, armies: arm, at: q, stack: keep, win: reached, sum: fail, first: f.first ?? q, took: true, value };
        if (value > top.value) top = { value, to: x.first, win: reached, lost }; next.push(x);
      }
      next.sort((a, b) => b.value - a.value); front = next.slice(0, wide);
    }
    return top;
  };
  const stacks = (s, seat) => R.regionsOf(s, seat).filter((r) => enemies(s, r).length);
  /** Places n armies one group at a time where they are worth most. */
  const guard = (c, owner, armies, n) => { const arm = armies.slice(), put = new Map(), at = ALL.filter((r) => owner[r] === c.seat && NEAR[r].some((q) => owner[q] !== c.seat)), group = Math.max(1, Math.ceil(n / 6)); for (let left = n; left > 0; ) { const k = Math.min(group, left), r = best(at, (q) => { arm[q] += k; const v = worth(c, owner, arm, false); arm[q] -= k; return v; }); arm[r] += k; put.set(r, (put.get(r) || 0) + k); left -= k; } return { arm, put }; };
  const hard = {
    async plan(s, seat, pool, breathe) { // where to place, together with the campaign that follows
      const c = outlook(s, seat), calm = guard(c, s.owner, s.armies, pool); let top = { value: worth(c, s.owner, calm.arm, false), put: calm.put };
      const at = stacks(s, seat).map((r) => { const arm = s.armies.slice(); arm[r] += pool; return { r, arm, ...campaign(c, s.owner, arm, r, false, 3, 5) }; }).sort((a, b) => b.value - a.value).slice(0, 5); await breathe?.();
      for (const x of at) {
        for (const part of pool > 5 ? [1, 0.6] : [1]) {
          const n = Math.ceil(pool * part), rest = pool - n, arm = s.armies.slice(); arm[x.r] += n; const g = rest ? guard(c, s.owner, arm, rest) : { arm, put: new Map() }, p = campaign(c, s.owner, g.arm, x.r, false);
          if (p.value > top.value) { g.put.set(x.r, (g.put.get(x.r) || 0) + n); top = { value: p.value, put: g.put }; } await breathe?.();
        }
      }
      return top;
    },
    async place(s, seat, { breathe }) { return asPut((await hard.plan(s, seat, s.pool, breathe)).put); },
    async attack(s, seat, { pick, breathe }) {
      const c = outlook(s, seat), now = worth(c, s.owner, s.armies, s.took); let top = null;
      for (const r of stacks(s, seat)) if (s.armies[r] > 1) { const p = campaign(c, s.owner, s.armies, r, s.took); if (p.to != null && (!top || p.value > top.value)) top = { ...p, from: r }; await breathe?.(); }
      return top && top.value > now + W.gain ? fight(s, top.from, top.to, pick) : null;
    },
    async move(s, seat, { breathe }) {
      const { from, to, max } = s.move, c = outlook(s, seat); let top = { v: -Infinity, n: max };
      for (const n of new Set([max, 0, Math.round(max / 2), Math.round(max * 0.75), Math.round(max * 0.25)])) {
        const arm = s.armies.slice(); arm[from] -= n; arm[to] += n; let v = worth(c, s.owner, arm, true); for (const r of [from, to]) if (arm[r] > 1) v = Math.max(v, campaign(c, s.owner, arm, r, true, 5, 7).value); if (v > top.v + 1e-9) top = { v, n }; await breathe?.();
      }
      return top.n;
    },
    async fortify(s, seat, { breathe }) {
      const c = outlook(s, seat), now = worth(c, s.owner, s.armies, s.took); let top = { v: now + 0.05 };
      for (const from of R.regionsOf(s, seat)) if (s.armies[from] > 1) { const all = s.armies[from] - 1; for (const to of R.reach(s, from)) for (const n of all > 2 ? [all, Math.round(all / 2)] : [all]) { const arm = s.armies.slice(); arm[from] -= n; arm[to] += n; const v = worth(c, s.owner, arm, s.took); if (v > top.v) top = { v, from, to, n }; } await breathe?.(); }
      return top.n ? top : null;
    },
    /** A set grows in worth while it waits, so keep it, unless it wins something big today or the hand gets dangerous to hold. */
    async wantsTrade(s, seat, sets, { breathe }) {
      if (!W.keep || s.sets === 'fixed' || s.hands[seat].length >= 4 || s.limit && s.limit - s.round < 3) return true;
      if (R.armiesOf(s, seat) < 14) return true; const plain = await hard.plan(s, seat, s.pool, breathe), rich = await hard.plan(s, seat, s.pool + sets[0].value, breathe); return rich.value - plain.value > sets[0].value * 1.5;
    },
  };

  const LEVELS = { easy, medium, hard };
  const choose = async (s, seat, { level = 'medium', pick, random = Math.random, breathe, all } = {}) => {
    const me = LEVELS[level] || medium, o = { pick, random, breathe };
    if (s.phase === 'setup') return setups(s, seat, level === 'easy' ? (r) => (enemies(s, r).length ? 1 : 0.2) : openingWeight(s, seat), random, all);
    if (s.phase === 'place') {
      const sets = !s.mid || R.mustTrade(s) ? R.findSets(s, seat) : [];
      if (sets.length && (R.mustTrade(s) || !me.wantsTrade || (await me.wantsTrade(s, seat, sets, o)))) return trade(s, sets[0]);
      return { type: 'place', put: await me.place(s, seat, o) };
    }
    if (s.phase === 'move') return { type: 'move', n: await me.move(s, seat, o) };
    const hit = await me.attack(s, seat, o); if (hit) return hit;
    const f = await me.fortify(s, seat, o); return f ? { type: 'end', from: f.from, to: f.to, n: f.n } : { type: 'end' };
  };
  const AI = { W, choose, openingWeight, setups, enemies };
  if (node) module.exports = AI; else root.ConquestAI = AI;
})(typeof window === 'undefined' ? globalThis : window);
