/* Honeycomb Isle, the rules. Pure: the state is plain JSON, apply() never draws random numbers. */
(function (root) {
  'use strict';
  const Core = typeof module !== 'undefined' ? require('../shared/core.js') : root.Cozy;

  const RES = ['wood', 'clay', 'wheat', 'wool', 'stone'], NONE = [0, 0, 0, 0, 0];
  const LAND = { forest: 0, pit: 1, field: 2, meadow: 3, mountain: 4, waste: -1 };
  const COST = { road: [1, 1, 0, 0, 0], town: [1, 1, 1, 1, 0], city: [0, 0, 2, 0, 3], card: [0, 0, 1, 1, 1] };
  const PIECES = { roads: 15, towns: 5, cities: 4 };
  const CARDS = { ranger: 14, point: 5, roads: 2, harvest: 2, monopoly: 2 };
  const DISCS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
  /** How many of the 36 wheel results give this number: the dots on a disc. */
  const pips = (n) => (n ? 6 - Math.abs(7 - n) : 0);

  /* ---------- the island's geometry; one hexagon side = 1 ---------- */
  const map = (() => {
    const hexes = [], verts = [], edges = [], vAt = new Map(), eAt = new Map(), W = Math.sqrt(3);
    const key = (x, y) => Math.round(x * 100) + ',' + Math.round(y * 100);
    for (let r = -2; r <= 2; r++) for (let q = Math.max(-2, -2 - r); q <= Math.min(2, 2 - r); q++) hexes.push({ x: W * (q + r / 2), y: 1.5 * r, verts: [], edges: [], near: [] });
    hexes.forEach((h, id) => {
      for (let i = 0; i < 6; i++) {
        const a = ((60 * i - 90) * Math.PI) / 180, x = h.x + Math.cos(a), y = h.y + Math.sin(a), k = key(x, y);
        if (!vAt.has(k)) { vAt.set(k, verts.length); verts.push({ x, y, hexes: [], edges: [], near: [] }); }
        const v = vAt.get(k); h.verts.push(v); verts[v].hexes.push(id);
      }
      for (let i = 0; i < 6; i++) {
        const a = h.verts[i], b = h.verts[(i + 1) % 6], k = Math.min(a, b) + '-' + Math.max(a, b);
        if (!eAt.has(k)) {
          const e = edges.length; eAt.set(k, e);
          edges.push({ a, b, x: (verts[a].x + verts[b].x) / 2, y: (verts[a].y + verts[b].y) / 2, hexes: [] });
          verts[a].edges.push(e); verts[b].edges.push(e); verts[a].near.push(b); verts[b].near.push(a);
        }
        const e = eAt.get(k); h.edges.push(e); edges[e].hexes.push(id);
      }
    });
    hexes.forEach((h, i) => hexes.forEach((o, j) => { if (i !== j && Math.hypot(h.x - o.x, h.y - o.y) < 1.8) h.near.push(j); }));
    const coast = edges.map((e, i) => i).filter((i) => edges[i].hexes.length === 1).sort((i, j) => Math.atan2(edges[i].y, edges[i].x) - Math.atan2(edges[j].y, edges[j].x));
    const harbors = []; for (let i = 0, at = 1; i < 9; i++) { harbors.push(coast[at % 30]); at += i % 3 === 2 ? 4 : 3; }
    const harborAt = verts.map(() => -1); harbors.forEach((e, i) => { harborAt[edges[e].a] = i; harborAt[edges[e].b] = i; });
    return { hexes, verts, edges, coast, harbors, harborAt };
  })();
  const { hexes: H, verts: V, edges: E } = map;

  /* ---------- small helpers ---------- */
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const add = (a, b, k = 1) => a.map((x, i) => x + k * b[i]);
  const has = (hand, cost) => cost.every((c, i) => hand[i] >= c);
  const one = (r, n = 1) => NONE.map((_, i) => (i === r ? n : 0));
  const need = (ok, why) => { if (!ok) throw new Error(why); };
  const isHand = (a) => Array.isArray(a) && a.length === 5 && a.every((n) => Number.isInteger(n) && n >= 0);

  /* ---------- making an island ---------- */
  const layout = (random) => {
    const lands = Core.shuffle([...Array(4).fill('forest'), ...Array(4).fill('meadow'), ...Array(4).fill('field'), ...Array(3).fill('pit'), ...Array(3).fill('mountain'), 'waste'], random);
    const red = (n) => n === 6 || n === 8;
    let hexes;
    do { const discs = Core.shuffle(DISCS, random); hexes = lands.map((land) => ({ land, n: land === 'waste' ? 0 : discs.pop() })); }
    while (hexes.some((h, i) => red(h.n) && H[i].near.some((j) => red(hexes[j].n))));
    return { hexes, harbors: Core.shuffle(['any', 'any', 'any', 'any', 0, 1, 2, 3, 4], random) };
  };
  /** Lower is fairer: penalises clumps of one land, strong corners, lopsided resources and harbors next to their own land. */
  const unfairness = ({ hexes, harbors }) => {
    let bad = 0; const total = [0, 0, 0, 0, 0];
    hexes.forEach((h, i) => {
      if (LAND[h.land] >= 0) total[LAND[h.land]] += pips(h.n);
      for (const j of H[i].near) if (j > i) { if (hexes[j].land === h.land) bad += 4; if (h.n && hexes[j].n === h.n) bad += 5; }
    });
    for (const v of V) { const p = sum(v.hexes.map((i) => pips(hexes[i].n))); if (p > 11) bad += 3 * (p - 11); }
    [12.4, 9.5, 12.4, 12.4, 9.5].forEach((ideal, r) => { bad += 1.3 * Math.abs(total[r] - ideal); });
    harbors.forEach((t, i) => { if (t === 'any') return; for (const v of [E[map.harbors[i]].a, E[map.harbors[i]].b]) for (const h of V[v].hexes) if (LAND[hexes[h].land] === t) bad += pips(hexes[h].n) / 2; });
    return bad;
  };

  /* ---------- reading a state ---------- */
  const others = (s, seat) => s.players.map((_, i) => i).filter((i) => i !== seat);
  const free = (s, v) => !s.towns[v] && V[v].near.every((n) => !s.towns[n]);
  const touches = (s, seat, v) => V[v].edges.some((e) => s.roads[e] === seat);
  /** Every corner where this seat may put a settlement. */
  const townSpots = (s, seat, start = false) => V.map((_, v) => v).filter((v) => free(s, v) && (start || touches(s, seat, v)));
  const citySpots = (s, seat) => V.map((_, v) => v).filter((v) => s.towns[v]?.p === seat && !s.towns[v].city);
  const roadFits = (s, seat, e) => s.roads[e] < 0 && [E[e].a, E[e].b].some((v) => (s.towns[v] ? s.towns[v].p === seat : V[v].edges.some((x) => x !== e && s.roads[x] === seat)));
  const roadSpots = (s, seat) => (s.phase === 'setup-road' ? V[s.placed].edges.filter((e) => s.roads[e] < 0) : E.map((_, e) => e).filter((e) => roadFits(s, seat, e)));
  /** Bank price for each resource: 4, 3 or 2. */
  const prices = (s, seat) => {
    const p = [4, 4, 4, 4, 4];
    s.towns.forEach((t, v) => {
      const h = map.harborAt[v]; if (t?.p !== seat || h < 0) return;
      if (s.harbors[h] === 'any') p.forEach((x, r) => { p[r] = Math.min(x, 3); }); else p[s.harbors[h]] = 2;
    });
    return p;
  };
  /** Points everyone can see. */
  const points = (s, seat) => { let n = (s.longest === seat ? 2 : 0) + (s.guard === seat ? 2 : 0); for (const t of s.towns) if (t?.p === seat) n += t.city ? 2 : 1; return n; };
  /** All points, with secret cards. */
  const total = (s, seat) => points(s, seat) + s.players[seat].cards.filter((c) => c === 'point').length;
  /** Length of a seat's longest unbroken road, and its edges. */
  const longestPath = (s, seat) => {
    let best = []; const used = new Set(), path = [];
    const walk = (v) => {
      if (path.length > best.length) best = path.slice();
      if (path.length && s.towns[v] && s.towns[v].p !== seat) return;
      for (const e of V[v].edges) if (s.roads[e] === seat && !used.has(e)) { used.add(e); path.push(e); walk(E[e].a === v ? E[e].b : E[e].a); path.pop(); used.delete(e); }
    };
    const ends = new Set(); s.roads.forEach((p, e) => { if (p === seat) { ends.add(E[e].a); ends.add(E[e].b); } });
    ends.forEach((v) => walk(v));
    return best;
  };
  /** What a total gives everyone, with the bank's limits: { gain: [per seat], from: [{ hex, v, seat, res, n }], short: [resources the bank could not pay] }. */
  const harvestOf = (s, value) => {
    const gain = s.players.map(() => NONE.slice()), from = [], short = [];
    s.hexes.forEach((h, i) => {
      const r = LAND[h.land]; if (h.n !== value || r < 0 || s.fox === i) return;
      for (const v of H[i].verts) { const t = s.towns[v]; if (t) { gain[t.p][r] += t.city ? 2 : 1; from.push({ hex: i, v, seat: t.p, res: r, n: t.city ? 2 : 1 }); } }
    });
    for (let r = 0; r < 5; r++) {
      const owed = sum(gain.map((g) => g[r])); if (owed <= s.bank[r]) continue;
      short.push(r); const who = gain.filter((g) => g[r]);
      let left = 0; if (who.length === 1) left = who[0][r] = s.bank[r]; else who.forEach((g) => { g[r] = 0; });
      for (const f of from) if (f.res === r) { f.n = Math.min(f.n, left); left -= f.n; }
    }
    return { gain, from: from.filter((f) => f.n), short };
  };
  const sheltered = (s, seat) => s.friendly && points(s, seat) <= 2;
  /** Hexagons the Fox may go to now. With the Friendly Fox he stays away from players with only 2 points, if he can. */
  const foxSpots = (s, seat) => {
    const all = H.map((_, i) => i).filter((i) => i !== s.fox);
    if (!s.friendly) return all;
    const kind = all.filter((i) => H[i].verts.every((v) => !s.towns[v] || s.towns[v].p === seat || !sheltered(s, s.towns[v].p)));
    return kind.length ? kind : all;
  };
  /** Seats the Fox can steal from on that hexagon. */
  const victims = (s, seat, hex) => [...new Set(H[hex].verts.map((v) => s.towns[v]?.p).filter((p) => p != null && p !== seat))].filter((p) => sum(s.players[p].res) && !sheltered(s, p)).sort();
  /** Every card in a hand as a list, to pick one at random from. */
  const listOf = (hand) => hand.flatMap((n, r) => Array(n).fill(r));

  /** Why this cannot be built or bought now, or '' when it can. { missing } is the list of cards still needed. */
  const blocked = (s, seat, what) => {
    const p = s.players[seat], missing = COST[what].map((c, r) => Math.max(0, c - p.res[r]));
    let why = '';
    if (what === 'road') why = p.roads ? (roadSpots(s, seat).length ? '' : 'There is no free path beside your roads') : 'All 15 of your roads are on the island';
    if (what === 'town') why = p.towns ? (townSpots(s, seat).length ? '' : 'No free corner on your roads. Build a road first') : 'All 5 settlements are placed. Turn one into a city first';
    if (what === 'city') why = p.cities ? (citySpots(s, seat).length ? '' : 'You need a settlement to turn into a city') : 'All 4 of your cities are on the island';
    if (what === 'card') why = s.deck.length ? '' : 'No growth cards are left';
    return { why, missing, ok: !why && !sum(missing) };
  };
  /** Why this growth card cannot be played now, or ''. */
  const cardBlocked = (s, seat, card) => {
    const p = s.players[seat];
    if (card === 'point') return 'It counts by itself. Keep it secret until you win';
    if (s.seat !== seat || !['spin', 'main'].includes(s.phase)) return 'You can play it on your own turn';
    if (s.played) return 'Only one growth card per turn';
    if (p.cards.filter((c) => c === card).length <= p.fresh.filter((c) => c === card).length) return 'You bought it this turn. Play it from your next turn on';
    if (card === 'roads' && (!p.roads || !roadSpots(s, seat).length)) return 'You have no place for a road';
    if (card === 'harvest' && !sum(s.bank)) return 'The bank is empty';
    return '';
  };
  /** Cheapest bank trades that would pay for `cost`, as { give, want }, or null. Never gives away cards the cost needs. */
  const bankFor = (s, seat, cost) => {
    const hand = s.players[seat].res, price = prices(s, seat), want = cost.map((c, r) => Math.max(0, c - hand[r])), give = NONE.slice();
    let left = sum(want); if (!left || !has(s.bank, want)) return null;
    const spare = hand.map((n, r) => Math.max(0, n - cost[r]));
    for (const r of [0, 1, 2, 3, 4].sort((a, b) => price[a] - price[b] || spare[b] - spare[a])) while (left && spare[r] - give[r] >= price[r] && !want[r]) { give[r] += price[r]; left--; }
    return left ? null : { give, want };
  };
  const tradeOk = (give, want) => isHand(give) && isHand(want) && sum(give) > 0 && sum(want) > 0 && give.every((n, r) => !n || !want[r]);

  /* ---------- changing a state (only ever a fresh copy) ---------- */
  const pay = (s, seat, cost) => { const p = s.players[seat]; need(has(p.res, cost), 'not enough cards'); p.res = add(p.res, cost, -1); s.bank = add(s.bank, cost); };
  const take = (s, seat, cards) => { need(has(s.bank, cards), 'the bank does not have that'); s.players[seat].res = add(s.players[seat].res, cards); s.bank = add(s.bank, cards, -1); };
  const swap = (s, a, b, give, want) => {
    need(has(s.players[a].res, give) && has(s.players[b].res, want), 'someone does not have those cards');
    s.players[a].res = add(add(s.players[a].res, give, -1), want); s.players[b].res = add(add(s.players[b].res, want, -1), give);
  };
  const judgeRoads = (s) => {
    const len = s.players.map((p, i) => (p.length = longestPath(s, i).length)), best = Math.max(...len), top = len.flatMap((n, i) => (n === best ? [i] : []));
    if (best < 5) s.longest = -1; else if (!top.includes(s.longest)) s.longest = top.length === 1 ? top[0] : -1;
  };
  const newTurn = (s) => {
    s.players[s.seat].fresh = []; s.seat = (s.seat + 1) % s.players.length; s.phase = 'spin'; s.played = false; s.offers = 0; s.turn++;
  };
  const answered = (s) => {
    const { offer } = s; if (offer.ask.length) return;
    const yes = offer.said.filter((a) => a.yes);
    if (offer.aloud.length || yes.length > 1 || (!yes.length && offer.said.some((a) => a.give))) { s.phase = 'choose'; return; }
    if (yes.length) swap(s, s.seat, yes[0].seat, offer.give, offer.want);
    s.offer = null; s.phase = 'main';
  };

  /** Checks one answer to an offer that asks for `asked`, and returns it ready to store. */
  const reply = (s, seat, { yes, give, want }, asked) => {
    need(typeof yes === 'boolean', 'yes or no');
    if (yes) need(has(s.players[seat].res, asked), 'you do not have those cards');
    if (yes || !give) return { seat, yes };
    need(tradeOk(give, want) && has(s.players[seat].res, want), 'not a trade'); return { seat, yes, give, want };
  };

  const pays = (s) => { const t = s.spun[0] + s.spun[1]; return t === 7 || harvestOf(s, t).from.length > 0; };
  /** What a spin does, once it has been collected. */
  const land = (s) => {
    const t = s.spun[0] + s.spun[1], n = s.players.length;
    if (t !== 7) { harvestOf(s, t).gain.forEach((g, i) => take(s, i, g)); s.phase = 'main'; return; }
    s.back = 'main'; s.queue = Array.from({ length: n }, (_, i) => (s.seat + i) % n).filter((i) => sum(s.players[i].res) > 7);
    s.phase = s.queue.length ? 'discard' : 'fox';
  };

  const steps = {
    town(s, { v }, me) {
      const start = s.phase === 'setup-town';
      need((start || s.phase === 'main') && Number.isInteger(v) && V[v] && free(s, v) && me.towns && (start || touches(s, s.seat, v)), 'no settlement can go there');
      if (!start) pay(s, s.seat, COST.town);
      s.towns[v] = { p: s.seat, city: false }; me.towns--;
      if (start) {
        s.placed = v; s.phase = 'setup-road';
        if (s.step >= s.players.length) for (const h of V[v].hexes) { const r = LAND[s.hexes[h].land]; if (r >= 0) take(s, s.seat, one(r)); }
      }
      judgeRoads(s);
    },
    road(s, { e }, me) {
      const start = s.phase === 'setup-road';
      need((start || s.phase === 'main' || s.phase === 'free') && Number.isInteger(e) && E[e] && me.roads && s.roads[e] < 0, 'no road can go there');
      need(start ? V[s.placed].edges.includes(e) : roadFits(s, s.seat, e), 'that road touches nothing of yours');
      if (s.phase === 'main') pay(s, s.seat, COST.road);
      s.roads[e] = s.seat; me.roads--; judgeRoads(s);
      if (start) {
        const n = s.players.length; s.step++; s.placed = -1;
        if (s.step === 2 * n) { s.seat = s.first; s.phase = 'spin'; s.turn = 1; }
        else { s.seat = (s.first + (s.step < n ? s.step : 2 * n - 1 - s.step)) % n; s.phase = 'setup-town'; }
      } else if (s.phase === 'free' && (!--s.free || !me.roads || !roadSpots(s, s.seat).length)) { s.free = 0; s.phase = s.back; }
    },
    city(s, { v }, me) {
      need(s.phase === 'main' && me.cities && s.towns[v]?.p === s.seat && !s.towns[v].city, 'no city can go there');
      pay(s, s.seat, COST.city); s.towns[v] = { p: s.seat, city: true }; me.cities--; me.towns++;
    },
    buy(s, _, me) {
      need(s.phase === 'main' && s.deck.length, 'no card to buy');
      pay(s, s.seat, COST.card); const c = s.deck.pop(); me.cards.push(c); me.fresh.push(c);
    },
    /** hold: the result waits for the spinner's own `collect`. When there is nothing to collect it never waits. */
    spin(s, { value, hold }) {
      need(s.phase === 'spin' && Array.isArray(value) && value.length === 2 && value.every((n) => Number.isInteger(n) && n >= 1 && n <= 6), 'not a spin');
      s.spun = value.slice(); if (hold === true && pays(s)) s.phase = 'collect'; else land(s);
    },
    collect(s) { need(s.phase === 'collect', 'nothing to collect'); land(s); },
    discard(s, { cards }) {
      const seat = s.queue[0]; need(s.phase === 'discard' && isHand(cards) && sum(cards) === Math.floor(sum(s.players[seat].res) / 2), 'wrong number of cards');
      pay(s, seat, cards); s.queue.shift(); if (!s.queue.length) s.phase = 'fox';
    },
    fox(s, { hex, from, card }) {
      need(s.phase === 'fox' && foxSpots(s, s.seat).includes(hex), 'the Fox cannot go there');
      const list = victims(s, s.seat, hex);
      need(list.length ? list.includes(from) && Number.isInteger(card) && s.players[from].res[card] > 0 : from == null, 'nothing to steal there');
      s.fox = hex; if (list.length) swap(s, s.seat, from, NONE, one(card)); s.phase = s.back;
    },
    play(s, { card, cards, res }, me) {
      need(Object.hasOwn(CARDS, card) && !cardBlocked(s, s.seat, card), 'that card cannot be played');
      me.cards.splice(me.cards.indexOf(card), 1); s.played = true;
      if (card === 'ranger') { me.rangers++; if (me.rangers >= 3 && (s.guard < 0 || me.rangers > s.players[s.guard].rangers)) s.guard = s.seat; s.back = s.phase; s.phase = 'fox'; }
      if (card === 'roads') { s.back = s.phase; s.phase = 'free'; s.free = Math.min(2, me.roads); }
      if (card === 'harvest') { need(isHand(cards) && sum(cards) === Math.min(2, sum(s.bank)), 'take two cards'); take(s, s.seat, cards); }
      if (card === 'monopoly') { need(Number.isInteger(res) && res >= 0 && res < 5, 'name a resource'); for (const o of others(s, s.seat)) swap(s, s.seat, o, NONE, one(res, s.players[o].res[res])); }
    },
    bank(s, { give, want }) {
      need(s.phase === 'main' && tradeOk(give, want), 'not a trade'); const p = prices(s, s.seat);
      need(give.every((n, r) => n % p[r] === 0) && sum(give.map((n, r) => n / p[r])) === sum(want), 'that is not the bank\'s price');
      need(has(s.bank, want), 'the bank does not have that'); pay(s, s.seat, give); take(s, s.seat, want);
    },
    /** ask: seats that answer for themselves. said: answers that come with the offer, from computers on a shared screen.
        Everyone else agrees out loud, and the active player picks them. */
    offer(s, { give, want, ask, said = [] }, me) {
      need(s.phase === 'main' && tradeOk(give, want) && has(me.res, give), 'not a trade');
      need(Array.isArray(ask) && Array.isArray(said), 'nobody to ask');
      const named = [...ask, ...said.map((a) => a?.seat)]; need(new Set(named).size === named.length && named.every((i) => others(s, s.seat).includes(i)), 'nobody to ask');
      const known = said.map((a) => reply(s, a.seat, a, want));
      s.offer = { give, want, ask: ask.slice(), aloud: others(s, s.seat).filter((i) => !named.includes(i)), said: known }; s.offers++; s.phase = 'answer'; me.asked = [s.turn, give.join('') + want.join('')];
      answered(s);
    },
    /** give and want, from the active player's side, make a counteroffer. */
    answer(s, { yes, give, want }) {
      need(s.phase === 'answer', 'nobody asked'); const seat = s.offer.ask.shift();
      s.offer.said.push(reply(s, seat, { yes, give, want }, s.offer.want)); answered(s);
    },
    deal(s, { seat }) {
      need(s.phase === 'choose', 'no offer to settle'); const a = s.offer.said.find((x) => x.seat === seat);
      need(a ? a.yes || a.give : s.offer.aloud.includes(seat), 'that player did not agree');
      swap(s, s.seat, seat, a?.give || s.offer.give, a?.want || s.offer.want); s.offer = null; s.phase = 'main';
    },
    cancel(s) { need(s.phase === 'choose', 'no offer to cancel'); s.offer = null; s.phase = 'main'; },
    end(s) { need(s.phase === 'main', 'not now'); newTurn(s); },
  };

  const Rules = {
    RES, LAND, COST, CARDS, PIECES, NONE, map, pips, sum, add, has, one, others, townSpots, citySpots, roadSpots, prices, points, total, longestPath, harvestOf, foxSpots, victims, listOf, blocked, cardBlocked, bankFor, tradeOk, unfairness,
    create(setup, random) {
      const n = setup.players.length, first = (setup.round || 0) % n, { target = 10, board = 'random', fox = 'classic' } = setup.options || {};
      let isle = layout(random);
      if (board === 'balanced') for (let i = 0, bad = unfairness(isle); i < 400; i++) { const next = layout(random), b = unfairness(next); if (b < bad) { isle = next; bad = b; } }
      return {
        ...isle, fox: isle.hexes.findIndex((h) => h.land === 'waste'), target: Number(target), friendly: fox === 'friendly',
        towns: V.map(() => null), roads: E.map(() => -1), bank: [19, 19, 19, 19, 19],
        deck: Core.shuffle(Object.entries(CARDS).flatMap(([c, k]) => Array(k).fill(c)), random),
        players: setup.players.map(() => ({ res: NONE.slice(), cards: [], fresh: [], rangers: 0, length: 0, ...PIECES, asked: [0, ''] })),
        first, seat: first, step: 0, placed: -1, phase: 'setup-town', back: 'main', free: 0, played: false, queue: [], offer: null, offers: 0, turn: 0, spun: null, longest: -1, guard: -1, winner: -1,
      };
    },
    turn(s) { return s.phase === 'over' ? null : s.phase === 'discard' ? s.queue[0] : s.phase === 'answer' ? s.offer.ask[0] : s.seat; },
    apply(state, action) {
      need(state.phase !== 'over' && action && Object.hasOwn(steps, action.type), 'unknown action');
      const s = JSON.parse(JSON.stringify(state));
      steps[action.type](s, action, s.players[s.seat]);
      // points only win on your own turn, and only once the island is settled
      if (s.turn && total(s, s.seat) >= s.target) { s.winner = s.seat; s.phase = 'over'; s.offer = null; s.queue = []; }
      return s;
    },
  };
  if (typeof module !== 'undefined') module.exports = Rules; else root.IsleRules = Rules;
})(typeof window === 'undefined' ? globalThis : window);
