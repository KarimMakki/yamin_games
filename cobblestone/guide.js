/* Says in plain words what every choice does, with the real amounts, and holds the full rule behind each "?". */
(function () {
  'use strict';
  const R = CobblestoneRules, { SPACES, GROUPS } = R, { SETS, n0 } = Desk, on = () => Cozy.store.get('cobblestone:explain', true);
  const setName = (g) => (g === 'tram' ? 'all four trams' : g === 'works' ? 'both works' : `the whole ${SETS[g]} set`);
  /** What visitors would pay on `at` if p owned it (and lvl buildings stood there). */
  const rentFor = (s, p, at, lvl = 0) => { const own = s.own.slice(); own[at] = p; const l = s.lvl.slice(); l[at] = lvl; return R.rent({ ...s, own, lvl: l, event: null }, at); };
  const rentText = (s, p, at) => (SPACES[at].type === 'works' ? `${rentFor(s, p, at)} times their spin` : n0(rentFor(s, p, at)));
  const completes = (s, p, at) => R.setOf(at).every((i) => i === at || s.own[i] === p);
  /** The best thing to build now: { at, cost, from, to }, or null. */
  const nextBuild = (s, p) => {
    let best = null;
    for (const g in GROUPS) { const set = GROUPS[g]; if (!R.isStreet(set[0]) || !R.fullSet(s, p, g)) continue; const low = Math.min(...set.map((i) => s.lvl[i])); if (low < 0 || low > 4) continue;
      const at = set.filter((i) => s.lvl[i] === low).pop(), cost = R.housePrice(s, at); if (cost > s.cash[p] || R.plan(s, p, [[at, low + 1]]).why) continue; const from = rentFor(s, p, at, low), to = rentFor(s, p, at, low + 1); if (!best || (to - from) / cost > best.k) best = { at, cost, from, to, k: (to - from) / cost, hotel: low === 4 }; }
    return best;
  };
  /** A set that lacks one property that somebody else has. */
  const missing = (s, p) => { for (const g in GROUPS) { if (!R.isStreet(GROUPS[g][0])) continue; const rest = GROUPS[g].filter((i) => s.own[i] !== p); if (rest.length === 1 && s.own[rest[0]] >= 0 && R.tradeable(s, rest[0])) return { at: rest[0], from: s.own[rest[0]], g }; } return null; };

  const tips = {
    buy: (s, p) => { const at = s.at[p], cost = R.price(s, at); return `${completes(s, p, at) ? `Completes ${setName(SPACES[at].group)}! ` : ''}You keep ${n0(s.cash[p] - cost)}. Visitors pay you ${rentText(s, p, at)}.`; },
    skip: (s) => (s.rules.auction ? 'Everyone may bid, from 10. You too.' : 'Nobody gets it now. It stays for sale.'),
    short: (s, p, need) => `Sell or mortgage something to get ${n0(need - s.cash[p])} more.`,
    auction: (s, p) => { const at = s.auction.at; return `The highest bid wins, and only the winner pays. Usual price ${SPACES[at].price}. Visitors would pay you ${rentText(s, p, at)}${completes(s, p, at) && R.isStreet(at) ? ', and your set would be complete' : ''}.`; },
    act: (s, p, m) => {
      const b = nextBuild(s, p), x = missing(s, p); if (b) return `Manage: ${b.hotel ? 'a hotel' : 'a house'} on ${SPACES[b.at].name} costs ${b.cost} and lifts its rent from ${n0(b.from)} to ${n0(b.to)}.`;
      if (x) return `Trade: ${m.players[x.from].name} has ${SPACES[x.at].name}, the last one of your ${SETS[x.g]} set.`; if (s.round < 3) return 'Trade: swap property and money with anyone. Manage: build, or borrow money on property.'; return '';
    },
    lockSpin: (s, p) => (s.lock[p] === 3 ? 'A pair is free. Otherwise you pay 50 and walk.' : 'Only a pair gets you out: 1 chance in 6.'), lockPay: (s, p) => `Out now, then spin. You keep ${n0(Math.max(0, s.cash[p] - R.FINE))}.`, lockCard: () => 'Out for free, then spin. The card is gone.', lock: () => 'While inside you still collect rent, and pay none.',
    raise: (s, p) => `Sell buildings or mortgage property: ${n0(s.debts[0].n - s.cash[p])} to go.`, quit: (s, p, m) => `You are out. ${s.debts[0].to >= 0 ? `${m.players[s.debts[0].to].name} gets all you own` : 'The bank takes all you own'}.`, sellout: () => 'Swap property for money with somebody.',
    meter: () => 'You pay 10 times the total: from 20 to 120.', pairs: (s) => (s.pairs === 2 ? 'One more pair in a row means the Lock-up.' : ''),
  };

  const RULES = {
    spin: ['Spinning', 'Spin both wheels and walk the total. Two equal numbers are a pair: after your move you have another turn. A third pair in a row sends you straight to the Lock-up. You collect 200 whenever you pass or reach the Town Gate.'],
    move: ['Moving', 'The bright space is where you will land, and the line says what happens there. Press Move, tap the space or tap your pawn. Nothing can change the result of a spin.'],
    buy: ['Buying property', 'Land on a free property and you may buy it for its price. From then on everybody who lands there pays you rent. Own a whole color and the bare rent doubles, and you can build. If you don\'t buy, it is auctioned at once.'],
    auction: ['Auctions', 'Bidding starts at 10 and goes round. Every bid must be higher than the last. Pass, and you are out of this auction. The last bidder pays their bid and gets the property. If nobody bids, it stays for sale.'],
    act: ['The end of your turn', 'Before or after moving you may trade, build, sell buildings and mortgage or open property, as often as you like. Then end your turn.'],
    build: ['Building and mortgages', 'Own every street of a color, none of them mortgaged, and you can build: evenly, one house at a time on each street, and a hotel after four houses. The bank has only 32 houses and 12 hotels. Buildings sell for half of what they cost.</p><p>A mortgage gives you half the price of a property at once. It earns no rent until you pay the money back plus 10 percent. Only property in a set without buildings can be mortgaged.'],
    trade: ['Trading', 'Swap property, money and release cards with any player before or after moving. Streets of a set with buildings can\'t be traded. Whoever receives a mortgaged property pays the bank 10 percent of its mortgage. The other player may accept, refuse, or answer once with a counter-offer.</p><p>Computers show only a mood. They judge by what they need, and don\'t like helping a rival to a full set. Asking again and again makes them less willing.'],
    lock: ['The Lock-up', 'Pay 50 or use a release card before you spin, and move as usual. Or spin: a pair lets you out and you walk the total, without another turn. After the third try without a pair you pay 50 and walk. You collect rent as always while you are inside.'],
    debt: ['Debts', 'You have to pay before the game goes on. Sell buildings for half their cost, mortgage property for half its price, or trade. Only when all of that is not enough can you give up. Then everything goes to the player you owe, or back to the bank.'],
  };
  RULES.meter = ['Rent for the works', 'The card sent you here, so the rent is special: spin both wheels once more and pay the owner 10 times the total.'];
  /** The full rule, with a switch for the short explanations. */
  const rule = (topic, changed) => {
    const [title, text] = RULES[topic], pick = (label, id, was) => Cozy.el('fieldset', { class: 'field' }, Cozy.el('legend', {}, label), Cozy.seg([{ value: true, label: 'On' }, { value: false, label: 'Off' }], Cozy.store.get(id, was), (v) => { Cozy.store.set(id, v); changed?.(); }, label));
    return Cozy.dialog({ title, body: Cozy.el('div', {}, Cozy.el('div', { html: `<p>${text}</p>` }), topic === 'move' ? pick('Move by itself after a spin', 'cobblestone:auto', false) : null, pick('Explain my choices', 'cobblestone:explain', true)), actions: [{ label: 'Got it', value: null, primary: true }] });
  };
  /** The small "?" button. */
  const ask = (topic, changed) => Cozy.el('button', { type: 'button', class: 'ask', 'aria-label': `The full rule: ${RULES[topic][0]}`, title: RULES[topic][0], onclick: () => { Cozy.sound('tap'); rule(topic, changed); } }, '?');
  window.Guide = { on, auto: () => Cozy.store.get('cobblestone:auto', false), tips, rule, ask, nextBuild, missing, rentFor };
})();
