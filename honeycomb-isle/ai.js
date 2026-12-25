/* Honeycomb Isle, the computer players. They only use what a person at the table can see: never another hand, card or the deck. */
(function (root) {
  'use strict';
  const R = typeof module !== 'undefined' ? require('./rules.js') : root.IsleRules;
  const { hexes: H, verts: V, edges: E, harborAt } = R.map, { COST, LAND, pips, sum, add, one, NONE } = R;

  /* noise: how blurry a player's judgement is. income: how much long term earnings count. reach: room to grow. patience: spins it plans ahead. offers: trades proposed per turn. */
  const MINDS = {
    easy: { noise: 9, income: 22, reach: 0.12, offers: 1, accept: -1.5, wary: 0, patience: 7, city: 12.5, card: 5.2 },
    medium: { noise: 8, income: 40, reach: 0.18, offers: 1, accept: 0.2, wary: 1, patience: 7, city: 12.5, card: 5.2 },
    hard: { noise: 0, income: 72, reach: 0.25, offers: 1, accept: 0.8, wary: 2, patience: 7, city: 15, card: 6.2 },
  };
  const count = (s, p) => sum(s.players[p].res);

  /** Cards per spin for each resource. A hexagon under the Fox counts for less, since he moves on. */
  const rates = (s, seat, plus) => {
    const rate = [0, 0, 0, 0, 0];
    const put = (v, n) => { for (const h of V[v].hexes) { const r = LAND[s.hexes[h].land]; if (r >= 0) rate[r] += (n * pips(s.hexes[h].n) * (s.fox === h ? 0.6 : 1)) / 36; } };
    s.towns.forEach((t, v) => { if (t?.p === seat) put(v, t.city ? 2 : 1); });
    if (plus != null) put(plus, 1);
    return rate;
  };
  /** About how many spins until `cost` can be paid, starting with `hand` and swapping the surplus at the bank. */
  const spins = (hand, rate, price, cost) => {
    let lack = 0, extra = 0;
    for (let r = 0; r < 5; r++) { const d = hand[r] - cost[r]; if (d < 0) lack -= d; else extra += Math.floor(d / price[r]); }
    if (lack <= extra) return 0;
    // what is still missing falls along a convex line with a few kinks, so Newton's steps land on the exact answer
    let t = 0;
    for (let i = 0; i < 12; i++) {
      let miss = 0, slope = 0;
      for (let r = 0; r < 5; r++) { const d = hand[r] + rate[r] * t - cost[r]; if (d < -1e-9) { miss -= d; slope += rate[r]; } else { miss -= d / price[r]; slope += rate[r] / price[r]; } }
      if (miss < 1e-6) break;
      if (slope < 1e-6) return 60;
      t += miss / slope; if (t >= 60) return 60;
    }
    return Math.max(1, t);
  };
  const SETTLE = add(COST.town, COST.road);
  const income = (rate, price) => 3 / spins(NONE, rate, price, SETTLE) + 3 / spins(NONE, rate, price, COST.city) + 1.5 / spins(NONE, rate, price, COST.card);

  /** Roads still needed from a seat's network to every corner (0..4), walking around other players' towns. */
  const distances = (s, seat, max = 4) => {
    const d = V.map(() => 99); let front = [];
    s.roads.forEach((p, e) => { if (p === seat) for (const v of [E[e].a, E[e].b]) if (d[v]) { d[v] = 0; front.push(v); } });
    s.towns.forEach((t, v) => { if (t?.p === seat && d[v]) { d[v] = 0; front.push(v); } });
    for (let n = 1; n <= max && front.length; n++) {
      const next = [];
      for (const v of front) {
        if (s.towns[v] && s.towns[v].p !== seat) continue;
        for (const e of V[v].edges) if (s.roads[e] < 0) { const w = E[e].a === v ? E[e].b : E[e].a; if (d[w] > n) { d[w] = n; next.push(w); } }
      }
      front = next;
    }
    return d;
  };
  const spotFree = (s, v) => !s.towns[v] && V[v].near.every((n) => !s.towns[n]);
  /** Quick worth of a corner for a seat that already earns `rate`. */
  const spotWorth = (s, v, rate, scarce) => {
    let n = 0; const seen = new Set();
    for (const h of V[v].hexes) { const r = LAND[s.hexes[h].land]; if (r < 0) continue; const p = pips(s.hexes[h].n); n += p * scarce[r]; if (rate[r] < 0.06 && !seen.has(r)) n += 1.6; seen.add(r); }
    const b = harborAt[v]; if (b >= 0) { const t = s.harbors[b]; n += t === 'any' ? 1.1 : 0.4 + 9 * rate[t]; }
    return n;
  };
  const scarcity = (s) => {
    const all = [0, 0, 0, 0, 0]; s.hexes.forEach((h) => { const r = LAND[h.land]; if (r >= 0) all[r] += pips(h.n); });
    return all.map((n, r) => [0.95, 1, 1.12, 0.82, 1.12][r] * Math.min(1.3, Math.max(0.8, Math.sqrt(11.6 / Math.max(1, n)))));
  };

  /** How close a hand is to something useful. Points are worth 10 each. */
  const handWorth = (s, seat, hand, ctx) => {
    const { rate, price, dist, mind } = ctx, p = s.players[seat], goals = [], slow = (t) => Math.exp(-t / mind.patience);
    if (p.cities && ctx.towns) goals.push(mind.city * slow(spins(hand, rate, price, COST.city)));
    if (p.towns) { const d = ctx.nearest; if (d <= 3 && p.roads >= d) goals.push((14 - d) * slow(spins(hand, rate, price, d ? add(COST.town, COST.road, d) : COST.town))); }
    if (s.deck.length) goals.push(mind.card * slow(spins(hand, rate, price, COST.card)));
    if (p.roads && ctx.chase) goals.push(ctx.chase * slow(spins(hand, rate, price, COST.road)));
    goals.sort((a, b) => b - a);
    const n = sum(hand); let v = (goals[0] || 0) + 0.35 * (goals[1] || 0) + 0.1 * (goals[2] || 0) + 0.45 * Math.min(n, 9);
    if (n > 7) v -= (mind.wary ? 0.62 : 0.2) * Math.floor(n / 2) * (1 - (5 / 6) ** s.players.length);
    return v;
  };
  const context = (s, seat, mind) => {
    const rate = rates(s, seat), price = R.prices(s, seat), dist = distances(s, seat), p = s.players[seat];
    let nearest = 99, towns = 0; dist.forEach((d, v) => { if (d < nearest && spotFree(s, v)) nearest = d; }); s.towns.forEach((t) => { if (t?.p === seat && !t.city) towns++; });
    const rival = Math.max(4, ...s.players.map((o, i) => (i === seat ? 0 : o.length)));
    const chase = s.longest === seat ? 0.6 : p.length >= 3 ? Math.max(0.5, 5 - 1.6 * (rival + 1 - p.length)) : 0.4;
    return { rate, price, dist, nearest, towns, chase, rival, mind };
  };
  /** The whole position for a seat, from its own point of view. */
  const worth = (s, seat, mind, scarce) => {
    const p = s.players[seat], c = context(s, seat, mind), pts = R.total(s, seat), left = Math.max(1, s.target - pts);
    if (pts >= s.target) return 1e6;
    let w = 10 * pts + mind.income * (0.25 + 0.75 * (left / s.target)) * income(c.rate, c.price);
    // corners worth walking to, less so when a rival is nearer
    if (p.towns) {
      const foes = mind.wary > 1 ? R.others(s, seat).map((o) => distances(s, o, 2)) : [], list = [];
      c.dist.forEach((d, v) => { if (d > 3 || !spotFree(s, v)) return; const race = foes.length ? Math.min(...foes.map((f) => f[v])) : 9; list.push((8 + spotWorth(s, v, c.rate, scarce)) * 0.68 ** d * (race <= d ? 0.62 : 1)); });
      list.sort((a, b) => b - a); w += mind.reach * ((list[0] || 0) + 0.45 * (list[1] || 0) + 0.2 * (list[2] || 0));
    }
    const goal = s.guard < 0 ? 3 : s.players[s.guard].rangers + 1;
    if (s.guard !== seat) w += 6 * Math.min(1, p.rangers / goal) ** 2; else w += Math.min(3, p.rangers - Math.max(2, ...R.others(s, seat).map((o) => s.players[o].rangers)));
    if (s.longest === seat) w += Math.min(3, 1.2 * (p.length - Math.max(4, c.rival))); else w += 5 * Math.min(1, p.length / (c.rival + 1)) ** 3;
    for (const card of p.cards) w += { ranger: 3.6, roads: 5, harvest: 4.5, monopoly: 5.5, point: 0 }[card];
    return w + handWorth(s, seat, p.res, c);
  };

  const threat = (s, seat) => R.points(s, seat) + 0.12 * count(s, seat) + 0.35 * s.players[seat].cards.length;

  /* ---------- single decisions ---------- */
  const placeTown = (s, seat, mind, roll) => {
    const scarce = scarcity(s), have = rates(s, seat), second = s.step >= s.players.length, price = [4, 4, 4, 4, 4];
    const score = (v) => {
      let w = spotWorth(s, v, have, scarce);
      if (second && mind.wary) w += 26 * income(rates(s, seat, v), price);
      if (mind.wary > 1) { // room to grow: the best free corners two roads away
        const next = [...new Set(V[v].near.flatMap((n) => V[n].near))].filter((x) => x !== v && spotFree(s, x) && !V[v].near.includes(x)).map((x) => spotWorth(s, x, have, scarce)).sort((a, b) => b - a);
        w += 0.12 * (next[0] || 0) + 0.06 * (next[1] || 0);
      }
      return w + roll() * mind.noise;
    };
    return { type: 'town', v: best(R.townSpots(s, seat, true), score) };
  };
  const best = (list, score) => { let top = -Infinity, pick = list[0]; for (const x of list) { const w = score(x); if (w > top) { top = w; pick = x; } } return pick; };
  const placeRoad = (s, seat, mind, roll) => {
    const scarce = scarcity(s), rate = rates(s, seat);
    return { type: 'road', e: best(R.roadSpots(s, seat), (e) => {
      const far = E[e].a === s.placed ? E[e].b : E[e].a;
      const next = V[far].near.filter((v) => v !== s.placed && spotFree(s, v)).map((v) => spotWorth(s, v, rate, scarce)).sort((a, b) => b - a);
      return (next[0] || 0) + 0.4 * (next[1] || 0) + 1.5 * roll() * mind.noise;
    }) };
  };
  const moveFox = (s, seat, mind, roll) => {
    const pick = best(R.foxSpots(s, seat).flatMap((hex) => { const v = R.victims(s, seat, hex); return (v.length ? v : [null]).map((from) => ({ hex, from })); }), ({ hex, from }) => {
      let w = from == null ? -4 : mind.wary ? 1.2 * Math.max(0, threat(s, from) - 1) + Math.min(3, count(s, from)) * 0.5 : 0;
      for (const v of H[hex].verts) { const t = s.towns[v]; if (t) w += pips(s.hexes[hex].n) * (t.city ? 2 : 1) * (t.p === seat ? -3 : mind.wary > 1 ? (threat(s, t.p) / 4) ** 2 : mind.wary ? 1 : 0.1); }
      return w + roll() * mind.noise * 2;
    });
    if (pick.from == null) return { type: 'fox', hex: pick.hex, from: null };
    const cards = R.listOf(s.players[pick.from].res); // drawn blind, like taking a card from a closed hand
    return { type: 'fox', hex: pick.hex, from: pick.from, card: cards[Math.floor(roll() * cards.length)] };
  };
  const giveBack = (s, seat, mind, roll) => {
    let hand = s.players[seat].res; const c = context(s, seat, mind), cards = NONE.slice();
    for (let n = Math.floor(sum(hand) / 2); n > 0; n--) { const r = best([0, 1, 2, 3, 4].filter((x) => hand[x]), (x) => handWorth(s, seat, add(hand, one(x), -1), c) + roll() * mind.noise); cards[r]++; hand = add(hand, one(r), -1); }
    return { type: 'discard', cards };
  };
  /** How much a swap helps this seat. */
  const gain = (s, seat, give, want, c) => { const h = s.players[seat].res; return handWorth(s, seat, add(add(h, give, -1), want), c) - handWorth(s, seat, h, c); };
  const answer = (s, seat, mind, roll) => {
    const { give, want } = s.offer, me = s.players[seat].res, close = s.target - R.points(s, s.seat);
    if (mind.wary && close <= mind.wary) return { type: 'answer', yes: false, hint: 'leader' }; // nobody helps the leader over the line
    // every further offer in one turn has to be a little better, so nobody can feel out the exact limit
    const c = context(s, seat, mind), tired = mind.wary ? 0.7 * Math.max(0, s.offers - 1) : 0, bar = mind.accept + tired + (mind.wary > 1 ? 0.25 * Math.max(0, R.points(s, s.seat) - R.points(s, seat)) : 0) - roll() * mind.noise * 0.3;
    if (R.has(me, want) && gain(s, seat, want, give, c) > bar) return { type: 'answer', yes: true };
    if (mind.wary && sum(give) === 1 && R.has(me, want)) { // "I would, for one more"
      const extra = best([0, 1, 2, 3, 4].filter((r) => !want[r]), (r) => gain(s, seat, want, add(give, one(r)), c)), more = add(give, one(extra));
      if (gain(s, seat, want, more, c) > bar + 0.8) return { type: 'answer', yes: false, give: more, want };
    }
    // the hint only says what this player is after, never what is or is not in their hand
    const wish = best([0, 1, 2, 3, 4], (r) => gain(s, seat, NONE, one(r), c) + roll() * 1.2);
    return { type: 'answer', yes: false, hint: tired > 1 && roll() < 0.6 ? 'tired' : roll() < 0.8 ? wish : 'no' };
  };
  /**
   * How a computer seems to feel about an offer that is still being put together: 'keen', 'unsure', 'cool' or 'wary'.
   * Made only from what everybody can see, and blurred differently each turn. It is a mood, not an answer.
   */
  const mood = (s, seat, level, give, want) => {
    const mind = MINDS[level] || MINDS.medium; if (!sum(give) || !sum(want)) return null;
    if (mind.wary && s.target - R.points(s, s.seat) <= mind.wary) return 'wary';
    const rate = rates(s, seat), scarce = scarcity(s), like = (r) => (scarce[r] * 0.55) / (0.3 + rate[r]), blur = Math.sin((s.turn + 1) * 12.9898 + (seat + 1) * 78.233 + give.indexOf(Math.max(...give)) * 3.7 + want.indexOf(Math.max(...want)) * 9.1) * 0.55;
    const v = give.reduce((t, n, r) => t + Math.sqrt(n) * like(r), 0) - 1.15 * want.reduce((t, n, r) => t + n * like(r), 0) + blur + (level === 'easy' ? 0.5 : 0);
    return v > 0.55 ? 'keen' : v < -0.75 ? 'cool' : 'unsure';
  };
  const settle = (s, seat, mind) => {
    const { offer } = s, c = context(s, seat, mind), mine = s.players[seat].res;
    const list = offer.said.filter((a) => a.yes || (a.give && R.has(mine, a.give))).map((a) => ({ seat: a.seat, w: gain(s, seat, a.give || offer.give, a.want || offer.want, c) - 0.3 * threat(s, a.seat) + 1.5 })).sort((a, b) => b.w - a.w);
    return list.length && list[0].w > 0.3 ? { type: 'deal', seat: list[0].seat } : { type: 'cancel' };
  };
  /** The most useful offer to the table, or null. */
  const propose = (s, seat, mind, ask) => {
    const p = s.players[seat]; if (s.offers >= mind.offers || !sum(p.res) || !R.others(s, seat).some((o) => count(s, o))) return null;
    const c = context(s, seat, mind); let top = mind.wary > 1 ? 2.4 : 2.8, pick = null;
    for (let g = 0; g < 5; g++) for (let w = 0; w < 5; w++) for (const n of [1, 2]) {
      if (g === w || p.res[g] < n || c.price[g] <= n) continue;
      const give = one(g, n), want = one(w), v = gain(s, seat, give, want, c) - (n - 1) * 0.8, key = give.join('') + want.join('');
      if (v > top && !(p.asked[1] === key && s.turn - p.asked[0] < 2 * s.players.length + (s.turn === p.asked[0] ? 1 : 0))) { top = v; pick = { type: 'offer', give, want, ask }; }
    }
    return pick;
  };

  /** Everything worth considering in the building phase. */
  const options = (s, seat) => {
    const me = s.players[seat], ok = (what) => R.blocked(s, seat, what).ok, list = [];
    if (s.phase === 'main') {
      if (ok('city')) for (const v of R.citySpots(s, seat)) list.push({ type: 'city', v });
      if (ok('town')) for (const v of R.townSpots(s, seat)) list.push({ type: 'town', v });
      if (ok('road')) for (const e of R.roadSpots(s, seat)) list.push({ type: 'road', e });
      if (ok('card')) list.push({ type: 'buy' });
      const price = R.prices(s, seat);
      for (let g = 0; g < 5; g++) if (me.res[g] >= price[g]) for (let w = 0; w < 5; w++) if (w !== g && s.bank[w]) list.push({ type: 'bank', give: one(g, price[g]), want: one(w) });
    }
    if (!R.cardBlocked(s, seat, 'roads') && me.cards.includes('roads')) list.push({ type: 'play', card: 'roads' });
    if (!R.cardBlocked(s, seat, 'harvest') && me.cards.includes('harvest') && sum(s.bank) > 1) for (let a = 0; a < 5; a++) for (let b = a; b < 5; b++) { const cards = add(one(a), one(b)); if (R.has(s.bank, cards)) list.push({ type: 'play', card: 'harvest', cards }); }
    if (!R.cardBlocked(s, seat, 'monopoly') && me.cards.includes('monopoly')) for (let res = 0; res < 5; res++) list.push({ type: 'play', card: 'monopoly', res });
    return list;
  };
  const build = (s, seat, mind, roll, ask) => {
    const scarce = scarcity(s), me = s.players[seat], now = worth(s, seat, mind, scarce);
    if (me.cards.includes('ranger') && !R.cardBlocked(s, seat, 'ranger')) {
      const stuck = H[s.fox].verts.some((v) => s.towns[v]?.p === seat) && s.hexes[s.fox].n, holder = s.guard < 0 ? 2 : s.players[s.guard].rangers;
      if (stuck || (s.guard !== seat && me.rangers >= holder) || (s.phase === 'main' && (mind.wary < 2 || me.cards.filter((c) => c === 'ranger').length > 1 || roll() < 0.35))) return { type: 'play', card: 'ranger' };
    }
    if (s.phase === 'spin') return null; // other cards wait until the wheels have landed
    const table = R.others(s, seat).map((o) => ({ n: count(s, o), rate: rates(s, o), all: sum(rates(s, o)) || 1 }));
    let top = 0.15, pick = null;
    for (const a of options(s, seat)) {
      let v;
      if (a.type === 'buy') { const after = JSON.parse(JSON.stringify(s)); after.players[seat].res = add(me.res, COST.card, -1); v = worth(after, seat, mind, scarce) + (s.target - R.total(s, seat) <= 2 ? 8 : 5.6); }
      else if (a.card === 'monopoly') { // guess from what the others earn, not from their hands
        const n = Math.round(table.reduce((t, o) => t + (o.n * o.rate[a.res]) / o.all, 0) * 0.85), after = JSON.parse(JSON.stringify(s));
        after.players[seat].res = add(me.res, one(a.res, n)); after.players[seat].cards.splice(me.cards.indexOf('monopoly'), 1); v = worth(after, seat, mind, scarce);
      } else if (a.card === 'roads') v = now + (me.length + 2 > Math.max(4, ...s.players.map((o) => o.length)) && s.longest !== seat ? 14 : s.turn > 4 * s.players.length ? 2 : -1);
      else v = worth(R.apply(s, a), seat, mind, scarce);
      v += (roll() - 0.5) * mind.noise - now;
      if (v > top) { top = v; pick = a; }
    }
    if (!pick || pick.type === 'bank') { const offer = propose(s, seat, mind, ask); if (offer) return offer; }
    return pick || { type: 'end' };
  };

  const AI = {
    /** roll() gives 0 <= x < 1. ask: the seats that can be asked for a trade. */
    think(s, seat, level, roll, ask = R.others(s, seat)) {
      const mind = MINDS[level] || MINDS.medium;
      switch (s.phase) {
        case 'setup-town': return placeTown(s, seat, mind, roll);
        case 'collect': return { type: 'collect' };
        case 'setup-road': return placeRoad(s, seat, mind, roll);
        case 'discard': return giveBack(s, seat, mind, roll);
        case 'fox': return moveFox(s, seat, mind, roll);
        case 'answer': return answer(s, seat, mind, roll);
        case 'choose': return settle(s, seat, mind);
        case 'free': { const scarce = scarcity(s); return { type: 'road', e: best(R.roadSpots(s, seat), (e) => worth(R.apply(s, { type: 'road', e }), seat, mind, scarce) + roll() * mind.noise) }; }
        case 'spin': { const card = build(s, seat, mind, roll, ask); if (card) return card; const one6 = () => 1 + Math.floor(roll() * 6); return { type: 'spin', value: [one6(), one6()] }; }
        default: {
          if (level === 'easy') { // builds whatever comes along, and forgets to look around now and then
            const list = options(s, seat).filter((a) => a.type !== 'bank' && a.type !== 'play');
            if (list.length && roll() < 0.75) { const kinds = [...new Set(list.map((a) => a.type))], kind = kinds[Math.floor(roll() * kinds.length)], some = list.filter((a) => a.type === kind); return some[Math.floor(roll() * some.length)]; }
            if (roll() < 0.35) return { type: 'end' };
          }
          return build(s, seat, mind, roll, ask);
        }
      }
    },
    MINDS, worth, scarcity, mood,
  };
  if (typeof module !== 'undefined') module.exports = AI; else root.IsleAI = AI;
})(typeof window === 'undefined' ? globalThis : window);
