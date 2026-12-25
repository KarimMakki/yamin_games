/* Computer players. AI.think(state, seat, level, random) returns one action; random() is only for easy's whims.
   easy    buys on a whim, hoards or overspends, builds late and one house at a time, judges trades by price alone
   medium  keeps a fixed reserve, likes complete sets, trades to finish them
   hard    values property by the rent it will really earn, builds right before others move, keeps what the road ahead may cost,
           and looks at what a trade gives the other side */
(function (root) {
  'use strict';
  const R = typeof module !== 'undefined' ? require('./rules.js') : root.CobblestoneRules;
  const { SPACES, GROUPS, PROPS } = R, NAMES = Object.keys(GROUPS);
  // how often a player lands on each space, per turn (measured over 80,000 turns)
  const LAND = [37, 25, 25, 24, 28, 35, 28, 28, 28, 28, 28, 33, 30, 28, 30, 35, 33, 36, 35, 37, 34, 35, 33, 32, 38, 37, 31, 32, 33, 30, 31, 31, 32, 32, 29, 29, 26, 27, 25, 31].map((n) => n / 1000);
  const TURNS = 13; // how far ahead rent counts
  /** What separates the skills. rent: values property by future rent. care: how much the other side's gain matters.
      wary: reserve follows the rent ahead. late: builds after moving. pawn: mortgages loose property to build.
      sit: stays in the Lock-up when the town is dangerous. block: bids against rivals' sets. */
  const LEVELS = {
    easy: { easy: true, care: 0 },
    medium: { care: 0.25, trades: 2, keep: 150, margin: 60 },
    hard: { rent: true, care: 1.25, wary: true, late: true, pawn: true, sit: true, block: true, trades: 1 },
  };
  const count = (own, set, p) => { let n = 0; for (const i of set) if (own[i] === p) n++; return n; };
  const tens = (n) => Math.ceil(n / 10) * 10;

  /* ---------- what is it all worth ---------- */
  /** Extra value of owning a whole color set, given the money left to build with. */
  const setPower = (g, lvl, money, others) => {
    const set = GROUPS[g], per = SPACES[set[0]].house * set.length, now = set.reduce((n, i) => n + Math.max(0, lvl[i]), 0) / set.length;
    const add = Math.min(5 - now, Math.max(0, money) * 0.75 / per), l = Math.min(5, now + add + 0.8), a = Math.floor(l), b = Math.ceil(l);
    const income = set.reduce((n, i) => { const r = SPACES[i].rents; return n + LAND[i] * (r[a] + (r[b] - r[a]) * (l - a)); }, 0);
    return Math.max(SPACES[set[0]].price * 0.5, income * others * TURNS - add * per * 0.5);
  };
  /** Total value of a position for player p, in money. */
  const value = (own, lvl, cash, p, others, level) => {
    let v = cash; if (cash < 150) v -= (150 - cash) * 0.4;
    for (const g of NAMES) {
      const set = GROUPS[g], n = count(own, set, p); if (!n) continue;
      const smart = LEVELS[level].rent;
      for (const i of set) if (own[i] === p) v += lvl[i] < 0 ? SPACES[i].price * 0.35 : SPACES[i].price * (level === 'easy' ? 1 : 0.8);
      if (level === 'easy') continue;
      if (g === 'tram') v += smart ? n * SPACES[5].rents[n - 1] * 0.034 * others * TURNS : [0, 60, 200, 400][n - 1];
      else if (g === 'works') v += smart ? n * [4, 10][n - 1] * 7 * 0.031 * others * TURNS : [0, 100][n - 1];
      else {
        const price = SPACES[set[0]].price * set.length;
        const whole = smart ? setPower(g, lvl, cash, others) : price * 1.3;
        v += n === set.length ? whole : whole * (n === set.length - 1 ? (smart ? 0.22 : 0.12) : 0.05);
      }
    }
    return v;
  };

  /* ---------- trades ---------- */
  /** What a deal changes for both sides. d: { give, take, pay, gc, tc } seen from a. */
  const swing = (s, a, b, d, la, lb) => {
    const others = R.living(s).length - 1, own = s.own.slice(), fees = (l) => l.reduce((n, i) => n + (s.lvl[i] < 0 ? R.fee(i) : 0), 0);
    for (const i of d.give) own[i] = b; for (const i of d.take) own[i] = a;
    const cards = ((d.tc || 0) - (d.gc || 0)) * 40;
    return [value(own, s.lvl, s.cash[a] - d.pay - fees(d.take), a, others, la) - value(s.own, s.lvl, s.cash[a], a, others, la) + cards,
      value(own, s.lvl, s.cash[b] + d.pay - fees(d.give), b, others, lb) - value(s.own, s.lvl, s.cash[b], b, others, lb) - cards];
  };
  /** From 0 to 1: late, with the town sold and nobody able to build, computers become easier to deal with, so that games end. */
  const stuck = (s) => s.round > 50 ? Math.min(1, (s.round - 20) / 60) : (s.round <= 18 || PROPS.some((i) => s.own[i] < 0) || NAMES.some((g) => R.isStreet(GROUPS[g][0]) && R.fullSet(s, s.own[GROUPS[g][0]], g)) ? 0 : Math.min(1, 0.4 + (s.round - 18) / 40));
  /** How much a player likes a deal; 0 or more means yes. mine and theirs are the two gains. */
  const verdict = (s, mine, theirs, level) => {
    if (level === 'easy') return mine + 15;
    const n = R.living(s).length - 1, care = (level === 'medium' ? 0.25 : Math.min(1, LEVELS[level].care / n)) * (1 - stuck(s));
    return Math.min(mine - 15, mine - Math.max(0, theirs) * care - 10);
  };
  /** Would player b say yes? 0 or more is yes, just below is close. */
  const judge = (s, a, b, d, level) => { const [x, y] = swing(s, a, b, d, level, level); return verdict(s, y, x, level); };
  /** The payment by a at which b would just agree, or null when no amount of money works. */
  const balance = (s, a, b, d, level) => {
    const fees = (l) => l.reduce((n, i) => n + (s.lvl[i] < 0 ? R.fee(i) : 0), 0);
    let lo = -Math.floor((s.cash[b] - fees(d.give)) / 10), hi = Math.floor((s.cash[a] - fees(d.take)) / 10); if (hi < lo) return null;
    const yes = (k) => judge(s, a, b, { ...d, pay: k * 10 }, level) >= 0;
    if (!yes(hi)) return null;
    while (lo < hi) { const m = Math.floor((lo + hi) / 2); if (yes(m)) hi = m; else lo = m + 1; }
    return hi * 10;
  };

  /** The best trade p can think of, or null. People are only offered deals that are good for them too. */
  const idea = (s, p, level, theirs = level) => {
    const loose = (o) => R.owned(s, o).filter((i) => R.tradeable(s, i)), mine = loose(p); let best = null;
    const refused = (o, take) => s.no.some(([a, b, r, want]) => (b === o && a === p && (s.round - r < 4 || (s.round - r < 12 && want.join() === take.join()))) || (b === o && !s.bot[o] && r === s.round));
    // groups of property worth asking for: what completes a set, or gets closer to one
    const wishes = (from, to) => { const l = loose(from), out = [];
      for (const g of NAMES) { const set = GROUPS[g], n = count(s.own, set, to), got = set.filter((i) => l.includes(i)); if (!got.length || (n && n + got.length < 2)) continue;
        if (n && n + got.length === set.length) out.unshift(got); else if (n) out.push(...got.map((i) => [i])); }
      return out; };
    for (const o of R.living(s)) {
      if (o === p) continue;
      const wants = wishes(o, p).slice(0, 6), gives = [[], ...wishes(p, o).slice(0, 5)];
      if (gives.length < 4) gives.push(...mine.filter((i) => count(s.own, R.setOf(i), p) === 1).slice(0, 3).map((i) => [i]));
      for (const take of wants) {
        if (refused(o, take)) continue;
        for (const give of gives) {
          if (give.some((i) => R.setOf(i).some((j) => take.includes(j)))) continue;
          const d = { give, take, pay: 0, gc: 0, tc: 0 }; let pay = balance(s, p, o, d, s.bot[o] ? theirs : 'hard'); if (pay == null) continue;
          if (!s.bot[o]) pay = Math.min(tens(pay + 30), Math.max(0, s.cash[p])); // a little extra for people
          d.pay = pay; if (s.cash[p] - pay < 60 || R.dealProblem(s, p, o, d)) continue;
          const [x, y] = swing(s, p, o, d, level, level), score = verdict(s, x, y, level);
          if (score > 25 && (!best || score > best.score)) best = { score, action: { type: 'offer', to: o, give, take, pay, gc: 0, tc: 0 } };
        }
      }
    }
    return best && best.action;
  };

  /* ---------- dealing with people ----------
     Between computers a deal is judged exactly. With a person it depends a little on taste and patience, so that nobody can feel
     out the last coin: taste changes with the package and the round, and every refusal makes the next one more likely. */
  const roll = (s, ...n) => { let h = s.deck.telegram.reduce((x, c) => (x * 17 + c) % 99991, 7); for (const x of n) { h = Math.imul(h ^ (x + 1), 16777619); h ^= h >>> 13; } h = Math.imul(h, 2654435761); return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32; };
  const pack = (d) => [...d.give, 99, ...d.take, d.gc || 0, d.tc || 0], cost = (l) => l.reduce((n, i) => n + SPACES[i].price, 0);
  /** How big a matter of taste may be, in money. */
  const size = (d) => Math.max(60, 0.3 * Math.max(cost(d.give), cost(d.take)));
  const nagged = (s, a, b) => s.no.filter(([x, y, r]) => x === a && y === b && s.round - r < 3).length;
  /** What taste and patience add for b when the person a asks. */
  const whim = (s, a, b, d) => size(d) * (roll(s, a, b, s.round >> 1, ...pack(d)) - 0.55 - 0.35 * nagged(s, a, b));
  /** What b shows of it: 0 not interested, 1 unsure, 2 tempted, 3 likes this. A feeling, not a promise. */
  const mood = (s, a, b, d, level) => { const v = judge(s, a, b, d, level) / size(d) + 1.1 * (roll(s, b, a, 7, s.round >> 1, ...pack(d)) - 0.5) - 0.3 * nagged(s, a, b); return v < -2.6 ? 0 : v < -0.8 ? 1 : v < 0.6 ? 2 : 3; };
  const neat = (n) => { const step = Math.abs(n) < 100 ? 10 : Math.abs(n) < 400 ? 25 : 50; return Math.round(n / step) * step || 0; };
  /** A fair, round price for the package: what a pays, or null when money alone won't settle it. b may still say no. */
  const suggest = (s, a, b, d, level) => {
    const bare = { ...d, pay: 0 }, [x, y] = swing(s, a, b, bare, 'medium', 'medium'), fair = (x - y) / 2; let pay = fair;
    if (s.bot[b]) { const least = balance(s, a, b, bare, level); if (least == null) return null; pay = fair * 0.4 + least * 0.6 + size(d) * (roll(s, b, a, 3, s.round >> 1, ...pack(d)) - 0.35) * 0.8; }
    pay = neat(pay); if (R.dealProblem(s, a, b, { ...d, pay })) pay = neat(pay * 0.8); return R.dealProblem(s, a, b, { ...d, pay }) ? null : pay;
  };
  /** Why b refused: { want: space }, { more: 1 or 2 }, { set: space it won't hand over }, { tired } or { no }. */
  const wish = (s, a, b, d, level) => {
    if (nagged(s, a, b) > 1) return { tired: true }; const now = judge(s, a, b, d, level), unit = size(d); let best = null;
    for (const i of R.owned(s, a)) { if (d.give.includes(i) || !R.tradeable(s, i) || R.setOf(i).some((j) => d.take.includes(j))) continue; const n = count(s.own, R.setOf(i), b); if (!n) continue; const v = judge(s, a, b, { ...d, give: [...d.give, i] }, level); if (v > now + unit * 0.4 && (!best || v > best.v)) best = { v, want: i }; }
    if (best && best.v > -unit * 2.5) return { want: best.want }; const least = balance(s, a, b, d, level); if (least != null) return { more: least - d.pay > unit * 2 ? 2 : 1 };
    const set = d.take.find((i) => R.isStreet(i) && R.setOf(i).every((j) => s.own[j] === a || d.take.includes(j))); return set != null ? { set } : { no: true };
  };

  const answer = (s, p, level) => {
    const o = s.offer;
    if (!s.bot[o.a]) { // a person asks
      if (judge(s, o.a, p, o, level) + whim(s, o.a, p, o) >= 0) return { type: 'accept' };
      const least = o.counter || level === 'easy' ? null : balance(s, o.a, p, o, level); if (least == null) return { type: 'decline' };
      const pay = neat(Math.max(o.pay + 10, least + size(o) * (0.25 + 0.5 * roll(s, p, o.a, 5, s.round, ...pack(o))) - Math.min(0, whim(s, o.a, p, o)))), back = { give: o.take, take: o.give, pay: -pay, gc: o.tc, tc: o.gc };
      return pay > o.pay && pay - o.pay <= 600 && !R.dealProblem(s, p, o.a, back) ? { type: 'counter', ...back } : { type: 'decline' };
    }
    if (judge(s, o.a, p, o, level) >= 0) return { type: 'accept' };
    if (!o.counter && level !== 'easy') {
      const pay = balance(s, o.a, p, o, level);
      if (pay != null && pay - o.pay <= 600 && (!s.bot[o.a] || judge(s, p, o.a, { give: o.take, take: o.give, pay: -pay, gc: o.tc, tc: o.gc }, level) >= 0))
        return { type: 'counter', give: o.take, take: o.give, pay: -pay, gc: o.tc, tc: o.gc };
    }
    return { type: 'decline' };
  };

  /* ---------- money ---------- */
  const income = (s, i, l, others) => LAND[i] * others * (SPACES[i].type === 'street' ? SPACES[i].rents[l] * (l === 0 && R.fullSet(s, s.own[i], SPACES[i].group) ? 2 : 1)
    : SPACES[i].type === 'tram' ? 50 : 40);
  /** The least painful way to have `target` in cash: [[space, level], ...], or null when it can't be done. panic: tears down houses first. */
  const raise = (s, p, target, panic) => {
    if (s.cash[p] + R.raisable(s, p) < target) return null;
    const lvl = s.lvl.slice(), mine = R.owned(s, p), others = R.living(s).length - 1; let cash = s.cash[p];
    const result = () => mine.filter((i) => lvl[i] !== s.lvl[i]).map((i) => [i, lvl[i]]);
    while (cash < target) {
      let best = null;
      for (const i of mine) {
        const set = R.setOf(i), top = Math.max(...set.map((j) => lvl[j]));
        if (lvl[i] === 0 && top <= 0) {
          const n = count(s.own, set, p), loss = income(s, i, 0, others) + (n === set.length ? 9 : n > 1 ? 2 : 0.2);
          const pain = loss / R.half(i) + (panic ? 99 : 0);
          if (!best || pain < best.pain) best = { pain, to: [[i, -1]], gain: R.half(i) };
        } else if (lvl[i] > 0 && lvl[i] === top) {
          // with a shortage of houses a hotel can only be broken up by taking the whole set down
          const free = R.Town.HOUSES - R.houses(lvl), h = SPACES[i].house; let to = [[i, lvl[i] - 1]];
          if (lvl[i] === 5 && free < 4) { const all = free + set.reduce((n, j) => n + (lvl[j] === 5 ? 0 : lvl[j]), 0), l = Math.min(4, Math.floor(all / set.length)); to = set.map((j) => [j, l]); }
          const gain = to.reduce((n, [j, l]) => n + ((lvl[j] - l) * h) / 2, 0), loss = to.reduce((n, [j, l]) => n + income(s, j, lvl[j], others) - income(s, j, l, others), 0) + 1;
          if (gain > 0 && (!best || loss / gain < best.pain)) best = { pain: loss / gain, to, gain };
        }
      }
      if (!best) return null;
      best.to.forEach(([i, l]) => { lvl[i] = l; }); cash += best.gain;
    }
    return result();
  };
  /** Rent the next spin may cost: the level that is reached or passed in one of six spins. */
  const danger = (s, p) => {
    const list = [];
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) { const at = (s.at[p] + a + b) % 40, o = s.own[at]; list.push(o >= 0 && o !== p ? R.rent({ ...s, event: null }, at, a + b) : SPACES[at].amount || 0); }
    return list.sort((x, y) => x - y)[30];
  };
  const reserve = (s, p, level) => (LEVELS[level].wary ? Math.min(700, 40 + danger(s, p) * 0.9) : level !== 'easy' ? LEVELS[level].keep : p % 2 ? 800 : 0);

  /** Build, lift mortgages, and for hard also mortgage loose property to build. */
  const improve = (s, p, level) => {
    const lvl = s.lvl.slice(), keep = reserve(s, p, level), others = R.living(s).length - 1, mine = R.owned(s, p); let cash = s.cash[p];
    const sets = NAMES.filter((g) => R.isStreet(GROUPS[g][0]) && R.fullSet(s, p, g)), whole = (i) => sets.includes(SPACES[i].group);
    const result = () => mine.filter((i) => lvl[i] !== s.lvl[i]).map((i) => [i, lvl[i]]);
    for (const i of mine) if (lvl[i] < 0 && whole(i) && cash - R.liftCost(i) >= keep) { lvl[i] = 0; cash -= R.liftCost(i); }
    let left = R.Town.HOUSES - R.houses(lvl), inns = R.Town.HOTELS - R.hotels(lvl);
    // no houses left in the bank: empty the weakest set, so that the best one can reach hotels, which frees houses again
    const rich = s.round > 50 && left < 3 && cash > keep + 1200;
    if (rich) {
      const built = sets.filter((g) => GROUPS[g].some((i) => lvl[i] > 0 && lvl[i] < 5)).sort((a, b) => income(s, GROUPS[a][0], 3, others) - income(s, GROUPS[b][0], 3, others));
      if (built.length > 1) for (const i of GROUPS[built[0]]) { left += lvl[i] % 5; if (lvl[i] === 5) inns++; cash += (lvl[i] * SPACES[i].house) / 2; lvl[i] = 0; }
    }
    const spare = LEVELS[level].pawn ? mine.filter((i) => lvl[i] === 0 && !whole(i) && (SPACES[i].type !== 'tram' || count(s.own, GROUPS.tram, p) < 3)).sort((a, b) => income(s, a, 0, others) / R.half(a) - income(s, b, 0, others) / R.half(b)) : [];
    for (;;) {
      let best = null;
      for (const g of sets) {
        const set = GROUPS[g], low = Math.min(...set.map((i) => lvl[i])); if (low < 0 || low > 4 || (low === 4 ? !inns : !left) || (level === 'easy' && s.round < 45 && low >= Math.max(1, s.round / 25))) continue; // easy is slow to build high
       
        const i = set.filter((j) => lvl[j] === low).pop(), cost = R.housePrice(s, i), up = Math.max(3, low + 1); // the third house is where rents take off
        const gain = LAND[i] * (SPACES[i].rents[up] - SPACES[i].rents[low]) / (cost * (up - low)) + (rich ? low : 0); // finish sets when houses are short
        if (!best || gain > best.gain) best = { gain, i, cost, low };
      }
      if (!best) break;
      if (cash - best.cost < keep) { // worth closing something small for?
        const i = best.low < 3 ? spare.shift() : null; if (i == null) break;
        lvl[i] = -1; cash += R.half(i); continue;
      }
      lvl[best.i]++; cash -= best.cost; if (best.low === 4) { inns--; left += 4; } else left--;
      if (level === 'easy' && !rich) break; // one building at a time
    }
    if (!sets.some((g) => GROUPS[g].some((i) => lvl[i] >= 0 && lvl[i] < 3)) || !LEVELS[level].rent)
      for (const i of mine) if (lvl[i] < 0 && s.lvl[i] < 0 && cash - R.liftCost(i) >= keep + 150) { lvl[i] = 0; cash -= R.liftCost(i); }
    // property that was closed in vain is opened again
    const to = result(); if (!to.some(([i, l]) => l > s.lvl[i])) return null;
    return R.plan(s, p, to).why ? null : to;
  };

  /* ---------- buying ---------- */
  const completes = (s, at, p) => R.isStreet(at) && R.setOf(at).every((i) => i === at || s.own[i] === p);
  /** The most a player would pay for a property. */
  const limit = (s, p, at, level) => {
    const cost = SPACES[at].price, whim = ((at * 7 + p * 13 + s.round * 5) % 10) / 10;
    if (level === 'easy') return p % 2 ? cost * (0.1 + whim * 0.3) : cost * (0.1 + whim * 0.4);
    const n = count(s.own, R.setOf(at), p), rivals = R.living(s).filter((o) => o !== p);
    if (!LEVELS[level].block) return cost * (completes(s, at, p) ? 1.6 : n ? 1 : 0.85);
    const gain = (o) => { const own = s.own.slice(); own[at] = o; return value(own, s.lvl, s.cash[o], o, rivals.length, 'hard') - value(s.own, s.lvl, s.cash[o], o, rivals.length, 'hard'); };
    return Math.max(gain(p) * 0.85, cost * 0.8) + Math.max(...rivals.map(gain)) * 0.35;
  };
  const buy = (s, p, level, random) => {
    const at = s.at[p], cost = R.price(s, at), cash = s.cash[p], sweet = completes(s, at, p);
    if (cash >= cost) {
      if (level === 'easy') return p % 2 ? cash - cost > 400 && random() < 0.4 : random() < 0.35;
      if (!LEVELS[level].block) return sweet || cash - cost >= LEVELS[level].margin;
      return sweet || limit(s, p, at, level) >= cost * 1.02 && cash - cost >= Math.min(120, danger(s, p) * 0.5);
    }
    return level !== 'easy' && (sweet || (LEVELS[level].block && limit(s, p, at, level) > cost * 1.7));
  };
  const bid = (s, p, level) => {
    const a = s.auction, next = R.minBid(s), keep = level === 'easy' ? 10 : LEVELS[level].block ? 30 : 120;
    const top = Math.min(limit(s, p, a.at, level), s.cash[p] - (completes(s, a.at, p) ? 0 : keep)); if (next > top) return { type: 'pass' };
    // big first steps, small last ones: nobody should sit through forty bids
    const jump = Math.floor((a.n + (top - a.n) * (a.n < SPACES[a.at].price * 0.5 ? 0.55 : 0.3)) / 10) * 10;
    return { type: 'bid', n: Math.max(next, Math.min(jump, s.cash[p])) };
  };

  const spin = (random) => ({ type: 'spin', v: [1 + Math.floor(random() * 6), 1 + Math.floor(random() * 6)] });
  const think = (s, p, level = 'medium', random = Math.random) => {
    if (s.offer) return answer(s, p, level);
    if (s.debts.length) { const to = raise(s, p, s.debts[0].n, level === 'easy'); return to ? { type: 'manage', to } : { type: 'quit' }; }
    if (s.auction) return bid(s, p, level);
    if (s.phase === 'buy') {
      if (!buy(s, p, level, random)) return { type: 'skip' };
      const cost = R.price(s, s.at[p]); if (s.cash[p] >= cost) return { type: 'buy' };
      const to = raise(s, p, cost); return to ? { type: 'manage', to } : { type: 'skip' };
    }
    if (s.phase === 'move') return { type: 'move' };
    if (s.phase === 'meter') return spin(random);
    if (s.phase === 'spin') {
      if (!s.asked && !s.spin && (level === 'easy' ? (s.round + p) % 3 === 0 && stuck(s) : (s.round + p) % LEVELS[level].trades === 0)) { const deal = idea(s, p, level === 'easy' ? 'medium' : level, level); if (deal) return deal; }
      if (!LEVELS[level].late || s.lock[p]) { const to = improve(s, p, level); if (to) return { type: 'manage', to }; }
      if (s.lock[p]) {
        const calm = LEVELS[level].sit && !PROPS.some((i) => s.own[i] < 0) && danger(s, p) > 180; // safer inside
        if (!calm && (level !== 'easy' || random() < 0.3)) { if (s.cards[p].length) return { type: 'free', by: 'card' }; if (s.cash[p] >= R.FINE + (level === 'easy' ? 0 : 100)) return { type: 'free', by: 'pay' }; }
      }
      return spin(random);
    }
    const to = level === 'easy' && random() < (s.round < 45 ? 0.85 : 0.5) ? null : improve(s, p, level); if (to) return { type: 'manage', to };
    return { type: 'end' };
  };

  const AI = { LEVELS, think, judge, balance, raise, idea, swing, value, danger, mood, suggest, wish };
  if (typeof module !== 'undefined') module.exports = AI; else root.CobblestoneAI = AI;
})(typeof window === 'undefined' ? globalThis : window);
