/* Cobblestone rules. Plain JSON state, no randomness outside create(), no drawing.
   Seats are 0..n-1. Owner -1 is the bank. Money may also go to -2, the pile on the Village Green (house rule).

   Who decides, from the top: an open trade offer, then a debt, then an auction, then the player whose turn it is.
   phase of that player: 'spin', 'move' (the wheels have landed; steps says how far), 'meter' (spin for the rent of a works),
   'buy', 'act' (free to trade and build, then end). After a third pair, 'move' goes to the Lock-up.
   lvl of a property: -1 mortgaged, 0 plain, 1 to 4 houses, 5 hotel.
   news: what the last action caused, in order. The screen animates exactly this list. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const Town = node ? require('./town.js') : root.Town, Cards = node ? require('./cards.js') : root.TownCards;
  const { shuffle } = node ? require('../shared/core.js') : root.Cozy;
  const { SPACES, LOCKUP } = Town, BANK = -1, POT = -2, FINE = 50, STEP = 10;

  const GROUPS = {};
  SPACES.forEach((s, i) => { if (s.group) (GROUPS[s.group] = GROUPS[s.group] || []).push(i); });
  const PROPS = SPACES.map((_, i) => i).filter((i) => SPACES[i].group);
  const setOf = (at) => GROUPS[SPACES[at].group];
  const isStreet = (at) => SPACES[at].type === 'street';
  const half = (at) => SPACES[at].price / 2;
  const fee = (at) => Math.ceil(half(at) / 10);
  const need = (ok, why) => { if (!ok) throw new Error(why); };
  const EVENTS = {
    festival: { name: 'Lantern Festival', text: 'The streets are full. All rents are doubled this round.' },
    storm: { name: 'The big storm', text: 'Everybody stays indoors. No rent is paid this round.' },
    market: { name: 'Market day', text: 'Property and buildings cost a quarter less this round.' },
  };

  /* ---------- questions about a state (also used by ai.js and the screen) ---------- */
  const living = (s) => s.out.map((o, i) => (o ? -1 : i)).filter((i) => i >= 0);
  const owned = (s, p) => PROPS.filter((i) => s.own[i] === p);
  const fullSet = (s, p, group) => p >= 0 && GROUPS[group].every((i) => s.own[i] === p);
  const discount = (s, n) => (s.event === 'market' ? Math.ceil(n * 0.75) : n);
  const price = (s, at) => discount(s, SPACES[at].price);
  const housePrice = (s, at) => discount(s, SPACES[at].house);
  const liftCost = (at) => half(at) + fee(at);
  const rentTimes = (s) => (s.event === 'festival' ? 2 : s.event === 'storm' ? 0 : 1);
  const houses = (lvl) => lvl.reduce((n, l) => n + (l > 0 && l < 5 ? l : 0), 0);
  const hotels = (lvl) => lvl.reduce((n, l) => n + (l === 5 ? 1 : 0), 0);
  /** Rent for landing on a property now. For a works, `spin` is the total of the wheels; without it you get the multiplier. */
  const rent = (s, at, spin = 1) => {
    const sp = SPACES[at], p = s.own[at];
    if (p < 0 || s.lvl[at] < 0) return 0;
    const count = setOf(at).filter((i) => s.own[i] === p).length;
    const base = sp.type === 'tram' ? sp.rents[count - 1] : sp.type === 'works' ? sp.times[count - 1] * spin
      : s.lvl[at] ? sp.rents[s.lvl[at]] : sp.rents[0] * (fullSet(s, p, sp.group) ? 2 : 1);
    return base * rentTimes(s);
  };
  /** Extra cash from selling every building and mortgaging everything. */
  const raisable = (s, p) => owned(s, p).reduce((n, i) => n + (s.lvl[i] > 0 ? (s.lvl[i] * SPACES[i].house) / 2 : 0) + (s.lvl[i] >= 0 ? half(i) : 0), 0);
  const worth = (s, p) => s.cash[p] + owned(s, p).reduce((n, i) => n + (s.lvl[i] < 0 ? half(i) : SPACES[i].price) + Math.max(0, s.lvl[i]) * (SPACES[i].house || 0), 0);
  const minBid = (s) => Math.max(STEP, s.auction.n + STEP);
  const nearest = (at, group) => { for (let i = 1; ; i++) if (SPACES[(at + i) % 40].group === group) return (at + i) % 40; };
  /** Streets with buildings anywhere in their set can't be traded. */
  const tradeable = (s, at) => s.own[at] >= 0 && setOf(at).every((i) => s.lvl[i] <= 0);

  /** Checks a building and mortgage plan [[space, new level], ...]. Returns { net, lvl } or { why }. net is the change in cash. */
  const plan = (s, p, to) => {
    const lvl = s.lvl.slice(); let net = 0;
    if (!Array.isArray(to)) return { why: 'No plan' };
    for (const [at, l] of to) {
      if (!SPACES[at]?.group || s.own[at] !== p) return { why: 'That is not yours' };
      if (!Number.isInteger(l) || l < -1 || l > 5 || (l > 0 && !isStreet(at))) return { why: 'That is not possible' };
      lvl[at] = l;
    }
    for (const at of PROPS) {
      const a = s.lvl[at], b = lvl[at]; if (a === b) continue;
      const up = Math.max(b, 0) - Math.max(a, 0);
      net += up > 0 ? -up * housePrice(s, at) : (-up * (SPACES[at].house || 0)) / 2;
      if (a < 0) net -= liftCost(at); if (b < 0) net += half(at);
      const set = setOf(at), ls = set.map((i) => lvl[i]);
      if (Math.max(...ls) > 0) {
        if (!fullSet(s, p, SPACES[at].group)) return { why: 'You need the whole color set first' };
        if (Math.min(...ls) < 0) return { why: 'Nothing in the set may be mortgaged' };
        if (Math.max(...ls) - Math.min(...ls) > 1) return { why: 'Build and sell evenly' };
      }
    }
    if (houses(lvl) > Town.HOUSES) return { why: 'The bank has no more houses' };
    if (hotels(lvl) > Town.HOTELS) return { why: 'The bank has no more hotels' };
    if (s.cash[p] + net < 0) return { why: 'Not enough money' };
    return { net, lvl };
  };

  /** A deal: a gives `give`, `gc` release cards and `pay` money (negative: receives) to b, for `take` and `tc`. Returns null when it is allowed, or why not. */
  const dealProblem = (s, a, b, d) => {
    const { give, take, pay, gc = 0, tc = 0 } = d, whole = (n) => Number.isInteger(n) && n >= 0;
    if (!(b >= 0 && b < s.cash.length) || a === b || s.out[a] || s.out[b]) return 'Pick a player';
    if (![give, take].every((l) => Array.isArray(l) && new Set(l).size === l.length) || !Number.isInteger(pay) || !whole(gc) || !whole(tc)) return 'That is not a deal';
    if (!give.length && !take.length && !gc && !tc) return 'Add a property or a release card';
    if (give.some((i) => s.own[i] !== a) || take.some((i) => s.own[i] !== b) || gc > s.cards[a].length || tc > s.cards[b].length) return 'That has another owner';
    if ([...give, ...take].some((i) => !tradeable(s, i))) return 'Sell the buildings in that set first';
    const fees = (l) => l.reduce((n, i) => n + (s.lvl[i] < 0 ? fee(i) : 0), 0);
    if (s.cash[a] - pay - fees(take) < 0) return 'a:short'; // the screen turns these two into names
    if (s.cash[b] + pay - fees(give) < 0) return 'b:short';
    return null;
  };

  /* ---------- changing a state (always a fresh copy) ---------- */
  const tell = (s, t, more) => { s.news.push({ t, ...more }); };
  const owe = (s, from, to, n, why, at) => {
    if (n <= 0) return;
    if (to === BANK && s.rules.green && why !== 'fee') to = POT;
    s.debts.push({ from, to, n, why, ...(at == null ? {} : { at }) });
  };
  const earn = (s, p, n, why) => { s.cash[p] += n; tell(s, 'pay', { p: BANK, to: p, n, why }); };
  const lock = (s, p) => { s.at[p] = LOCKUP; s.lock[p] = 1; s.again = false; s.phase = 'act'; tell(s, 'lock', { p }); };

  const walk = (s, by, special) => {
    const p = s.seat, from = s.at[p], to = (from + by + 40) % 40;
    const pay = by > 0 && from + by >= 40 ? SPACES[0].pay * (to === 0 && s.rules.gate ? 2 : 1) : 0;
    s.at[p] = to; s.cash[p] += pay;
    tell(s, 'move', { p, from, by, pay }); land(s, special);
  };
  const walkTo = (s, at, special) => walk(s, (at - s.at[s.seat] + 40) % 40, special);

  const land = (s, special) => {
    const p = s.seat, at = s.at[p], sp = SPACES[at];
    s.phase = 'act';
    if (sp.type === 'tax') return owe(s, p, BANK, sp.amount, 'tax', at);
    if (sp.type === 'caught') return lock(s, p);
    if (sp.type === 'telegram' || sp.type === 'fund') return drawCard(s, sp.type);
    if (sp.type === 'green' && s.pot) { const n = s.pot; s.pot = 0; s.cash[p] += n; return tell(s, 'pay', { p: POT, to: p, n, why: 'green' }); }
    if (!sp.group) return;
    const o = s.own[at];
    if (o < 0) {
      if (s.cash[p] + raisable(s, p) >= price(s, at)) { s.phase = 'buy'; return; }
      tell(s, 'poor', { p, at }); return decline(s, at);
    }
    if (o === p) return;
    if (s.lvl[at] < 0 || !rentTimes(s)) return tell(s, 'norent', { p, at, why: s.lvl[at] < 0 ? 'closed' : 'storm' });
    if (special === 'works') { s.phase = 'meter'; return; }
    owe(s, p, o, rent(s, at, s.spin[0] + s.spin[1]) * (special === 'tram' ? 2 : 1), 'rent', at);
  };

  const drawCard = (s, deck) => {
    const p = s.seat; let id;
    // a release card stays out of the deck while somebody holds it
    do { id = s.deck[deck][s.top[deck]]; s.top[deck] = (s.top[deck] + 1) % 16; } while (Cards[deck][id].do[0] === 'keep' && s.cards.some((c) => c.includes(deck)));
    const [what, n, m] = Cards[deck][id].do, others = living(s).filter((o) => o !== p);
    tell(s, 'card', { p, deck, id });
    if (what === 'go') walkTo(s, n);
    if (what === 'tram' || what === 'works') walkTo(s, nearest(s.at[p], what), what);
    if (what === 'back') walk(s, -n);
    if (what === 'lock') lock(s, p);
    if (what === 'keep') s.cards[p].push(deck);
    if (what === 'get') earn(s, p, n, 'card');
    if (what === 'pay') owe(s, p, BANK, n, 'card');
    if (what === 'fix') owe(s, p, BANK, owned(s, p).reduce((t, i) => t + (s.lvl[i] === 5 ? m : Math.max(0, s.lvl[i]) * n), 0), 'card');
    if (what === 'each') others.forEach((o) => (n > 0 ? owe(s, o, p, n, 'card') : owe(s, p, o, -n, 'card')));
  };

  const decline = (s, at) => { if (s.rules.auction) s.lots.push(at); s.phase = 'act'; };
  const openAuction = (s, at) => {
    s.auction = { at, n: 0, by: -1, in: living(s), seat: s.seat };
    tell(s, 'auction', { at }); nextBidder(s);
  };
  const nextBidder = (s) => {
    const a = s.auction, n = s.cash.length;
    a.in = a.in.filter((p) => p === a.by || s.cash[p] + raisable(s, p) >= minBid(s)); // cannot bid any more
    if (!a.in.length || (a.in.length === 1 && a.in[0] === a.by)) {
      s.auction = null;
      if (a.by >= 0) { s.cash[a.by] -= a.n; s.own[a.at] = a.by; }
      return tell(s, 'sold', { p: a.by, at: a.at, n: a.n });
    }
    do a.seat = (a.seat + 1) % n; while (!a.in.includes(a.seat));
  };

  const bankrupt = (s, p, to) => {
    for (const i of owned(s, p)) if (s.lvl[i] > 0) { s.cash[p] += (s.lvl[i] * SPACES[i].house) / 2; s.lvl[i] = 0; }
    const left = s.cash[p], props = owned(s, p);
    tell(s, 'broke', { p, to: Math.max(to, BANK), n: left });
    s.cash[p] = 0; s.out[p] = 1; s.lock[p] = 0; s.debts = s.debts.filter((d) => d.from !== p && d.to !== p);
    if (to >= 0) {
      s.cash[to] += left; s.cards[to].push(...s.cards[p]);
      props.forEach((i) => { s.own[i] = to; });
      const fees = props.reduce((n, i) => n + (s.lvl[i] < 0 ? fee(i) : 0), 0);
      if (fees) s.debts.unshift({ from: to, to: BANK, n: fees, why: 'fee' });
    } else {
      if (to === POT) s.pot += left;
      props.forEach((i) => { s.own[i] = BANK; s.lvl[i] = 0; if (s.rules.auction) s.lots.push(i); });
    }
    s.cards[p] = [];
  };

  const nextTurn = (s) => {
    s.pairs = 0; s.again = false; s.steps = 0; s.spin = null; s.asked = 0; s.phase = 'spin';
    do {
      s.seat = (s.seat + 1) % s.cash.length;
      if (s.seat === s.first) {
        s.round++;
        if (s.rules.limit && s.round > s.rules.limit) { s.round--; return finish(s); }
        const was = s.event;
        s.event = s.rules.events && s.round % 5 === 0 ? s.fair[(s.round / 5 - 1) % s.fair.length] : null;
        if (s.event !== was) tell(s, 'event', { id: s.event });
      }
    } while (s.out[s.seat]);
  };
  const finish = (s) => { const all = living(s).map((p) => [p, worth(s, p)]), best = Math.max(...all.map((a) => a[1])); s.win = all.filter((a) => a[1] === best).map((a) => a[0]); };

  /** Does everything that needs no decision: pays debts, opens auctions, moves on. Stops where somebody has to choose. */
  const settle = (s) => {
    while (!s.win) {
      const left = living(s);
      if (left.length === 1) { s.win = left; return; }
      if (s.debts.length) {
        const d = s.debts[0];
        if (s.cash[d.from] >= d.n) {
          s.debts.shift(); s.cash[d.from] -= d.n; if (d.to >= 0) s.cash[d.to] += d.n; if (d.to === POT) s.pot += d.n;
          tell(s, 'pay', { p: d.from, to: d.to, n: d.n, why: d.why, ...(d.at == null ? {} : { at: d.at }) });
        } else if (!owned(s, d.from).length && !s.cards[d.from].length) bankrupt(s, d.from, d.to);
        else return;
      } else if (s.auction) return;
      else if (s.lots.length) openAuction(s, s.lots.shift());
      else if (s.out[s.seat]) nextTurn(s);
      else { if (s.phase === 'act' && s.again) { s.phase = 'spin'; s.again = false; } return; }
    }
  };

  const ready = (s, steps) => { s.steps = steps; s.phase = 'move'; };
  /** Where the waiting move leads: { to, jail, pay (at the Gate), rent, owner }. Only in phase 'move'. */
  const ahead = (s) => {
    const p = s.seat, from = s.at[p]; if (s.pairs === 3) return { to: LOCKUP, jail: true, pay: 0, rent: 0, owner: BANK };
    const to = (from + s.steps) % 40, o = s.own[to], pay = from + s.steps >= 40 ? SPACES[0].pay * (to === 0 && s.rules.gate ? 2 : 1) : 0;
    return { to, jail: SPACES[to].type === 'caught', pay, owner: o, rent: o >= 0 && o !== p ? rent(s, to, s.spin[0] + s.spin[1]) : 0 };
  };

  const isSpin = (v) => Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n) && n >= 1 && n <= 6);
  const wheelNumber = (s, v) => {
    const p = s.seat, total = v[0] + v[1], pair = v[0] === v[1];
    if (s.phase === 'meter') { const at = s.at[p]; s.phase = 'act'; return owe(s, p, s.own[at], total * 10 * rentTimes(s), 'rent', at); }
    s.spin = v;
    if (s.lock[p]) {
      if (pair) { s.lock[p] = 0; tell(s, 'free', { p, by: 'pair' }); return ready(s, total); }
      if (s.lock[p] < 3) { s.lock[p]++; s.phase = 'act'; return tell(s, 'stay', { p, left: 4 - s.lock[p] }); }
      s.lock[p] = 0; ready(s, total); tell(s, 'free', { p, by: 'time' });
      return owe(s, p, BANK, FINE, 'lock');
    }
    if (pair && ++s.pairs === 3) { tell(s, 'third', { p }); return ready(s, 0); }
    s.again = pair; ready(s, total);
  };

  const DO = {
    spin(s, p, a) { need(!s.debts.length && !s.auction && (s.phase === 'spin' || s.phase === 'meter'), 'Not now'); need(isSpin(a.v), 'Not a spin'); wheelNumber(s, a.v); },
    move(s, p) { need(!s.debts.length && !s.auction && s.phase === 'move', 'Nothing to move'); const n = s.steps; s.steps = 0; if (s.pairs === 3) lock(s, p); else walk(s, n); },
    free(s, p, a) {
      need(!s.debts.length && !s.auction && s.phase === 'spin' && s.lock[p], 'You are not in the Lock-up');
      if (a.by === 'card') { need(s.cards[p].length, 'You have no release card'); s.cards[p].pop(); }
      else { need(a.by === 'pay' && s.cash[p] >= FINE, 'Not enough money'); owe(s, p, BANK, FINE, 'lock'); }
      s.lock[p] = 0; tell(s, 'free', { p, by: a.by });
    },
    buy(s, p) {
      const at = s.at[p], n = price(s, at); need(!s.debts.length && !s.auction && s.phase === 'buy', 'Nothing to buy'); need(s.cash[p] >= n, 'Not enough money');
      s.cash[p] -= n; s.own[at] = p; s.phase = 'act'; tell(s, 'buy', { p, at, n });
    },
    skip(s, p) { need(!s.debts.length && !s.auction && s.phase === 'buy', 'Nothing to decline'); tell(s, 'skip', { p, at: s.at[p] }); decline(s, s.at[p]); },
    bid(s, p, { n }) { need(s.auction, 'No auction'); need(Number.isInteger(n) && n >= minBid(s) && n <= s.cash[p], 'That bid is not possible'); s.auction.n = n; s.auction.by = p; tell(s, 'bid', { p, n }); nextBidder(s); },
    pass(s, p) { need(s.auction, 'No auction'); s.auction.in = s.auction.in.filter((x) => x !== p); tell(s, 'pass', { p }); nextBidder(s); },
    manage(s, p, { to }) {
      const r = plan(s, p, to); need(!r.why, r.why); need(!((s.debts.length || s.auction) && r.net <= 0), 'First raise the money');
      const what = PROPS.filter((i) => r.lvl[i] !== s.lvl[i]).map((i) => [i, s.lvl[i], r.lvl[i]]); need(what.length, 'Nothing to do');
      s.lvl = r.lvl; s.cash[p] += r.net; tell(s, 'manage', { p, n: r.net, what });
    },
    offer(s, p, a) {
      need(s.debts.length || (!s.auction && (s.phase === 'spin' || s.phase === 'act')), 'Trade before or after moving');
      propose(s, p, a.to, a, false); s.asked++;
    },
    counter(s, p, a) { need(s.offer && !s.offer.counter, 'Only one counter-offer'); propose(s, p, s.offer.a, a, true); },
    accept(s) {
      const { a, b, give, take, pay, gc, tc } = s.offer; s.offer = null;
      const fees = (l) => l.reduce((n, i) => n + (s.lvl[i] < 0 ? fee(i) : 0), 0), fa = fees(take), fb = fees(give);
      s.cash[a] -= pay + fa; s.cash[b] += pay - fb;
      give.forEach((i) => { s.own[i] = b; }); take.forEach((i) => { s.own[i] = a; });
      const ca = s.cards[a].splice(0, gc), cb = s.cards[b].splice(0, tc); s.cards[a].push(...cb); s.cards[b].push(...ca);
      tell(s, 'deal', { a, b, give, take, pay, gc, tc, fa, fb });
    },
    decline(s) {
      const { a, b, counter, give, take } = s.offer; s.offer = null; tell(s, 'nodeal', { a, b });
      // remembered as [who asked, whom, round, wanted, given], so that computers don't nag
      s.no = [...s.no, counter ? [b, a, s.round, give, take] : [a, b, s.round, take, give]].slice(-24);
    },
    end(s) { need(!s.debts.length && !s.auction && s.phase === 'act', 'Not now'); nextTurn(s); },
    quit(s, p) { const d = s.debts[0]; need(d && s.cash[p] + raisable(s, p) < d.n, 'You can still pay'); bankrupt(s, p, d.to); },
    /** Only when every person is out: the richest computer wins at once. */
    finish(s) { need(living(s).every((p) => s.bot[p]) && !s.bot.every(Boolean), 'People are still playing'); finish(s); },
  };
  const propose = (s, a, b, d, counter) => {
    const { give, take, pay, gc = 0, tc = 0 } = d, why = dealProblem(s, a, b, { give, take, pay, gc, tc }); need(!why, why);
    s.offer = { a, b, give, take, pay, gc, tc, counter }; tell(s, 'offer', { a, b, counter });
  };

  const Rules = {
    Town, Cards, SPACES, GROUPS, PROPS, EVENTS, BANK, POT, FINE,
    living, owned, fullSet, price, housePrice, liftCost, half, fee, rent, raisable, worth, houses, hotels, minBid, tradeable, plan, dealProblem, setOf, isStreet, nearest, ahead,
    create({ players, options = {}, round = 0 }, random) {
      const n = players.length, first = round % n, { length = 'classic', green = false, gate = false, auction = true, events = false } = options;
      const own = SPACES.map(() => BANK), list = (v) => players.map(() => v);
      if (length === 'quick') {
        const left = shuffle(PROPS, random);
        for (let i = 0; i < 2 * n; i++) { const p = i % n, k = left.findIndex((at) => !setOf(at).some((x) => own[x] === p)); own[left.splice(k, 1)[0]] = p; }
      }
      const pile = (deck) => shuffle(Cards[deck].map((_, i) => i), random);
      return {
        rules: { limit: { evening: 30, quick: 15 }[length] || 0, green, gate, auction, events }, bot: players.map((p) => p.kind === 'computer'),
        round: 1, first, seat: first, phase: 'spin', pairs: 0, again: false, steps: 0, spin: null, asked: 0,
        cash: list(Town.CASH), at: list(0), lock: list(0), out: list(0), cards: players.map(() => []), own, lvl: SPACES.map(() => 0),
        deck: { telegram: pile('telegram'), fund: pile('fund') }, top: { telegram: 0, fund: 0 }, fair: shuffle(Object.keys(EVENTS), random), event: null, pot: 0,
        debts: [], lots: [], auction: null, offer: null, no: [], win: null, news: [],
      };
    },
    turn(s) { return s.win ? null : s.offer ? s.offer.b : s.debts.length ? s.debts[0].from : s.auction ? s.auction.seat : s.seat; },
    apply(state, action) {
      const p = Rules.turn(state); need(p != null && Object.hasOwn(DO, action.type), 'Unknown action');
      need(!state.offer || ['accept', 'decline', 'counter'].includes(action.type), 'Answer the offer first'); need(state.offer || !['accept', 'decline', 'counter'].includes(action.type), 'There is no offer');
      // games saved before 'move' existed walked at once: their next action implies it
      if (state.phase === 'move' && !state.debts.length && !state.auction && !state.offer && action.type !== 'move') return Rules.apply(Rules.apply(state, { type: 'move' }), action);
      const s = JSON.parse(JSON.stringify(state)); s.news = [];
      DO[action.type](s, p, action); settle(s);
      for (const g in GROUPS) if (g !== 'tram' && g !== 'works') { const o = s.own[GROUPS[g][0]]; if (fullSet(s, o, g) && !fullSet(state, o, g)) tell(s, 'set', { p: o, group: g }); }
      return s;
    },
  };
  if (node) module.exports = Rules; else root.CobblestoneRules = Rules;
})(typeof window === 'undefined' ? globalThis : window);
