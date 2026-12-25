/* World Conquest: the pure rules. Regions are numbers everywhere: the position of their id in Rules.IDS.
   Seats are 0..n-1; with two players a neutral army holds seat number 2 and never has a turn. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const World = node ? require('./world.js') : root.World, Core = node ? require('../shared/core.js') : root.Cozy;

  const IDS = Object.keys(World.REGIONS), COUNT = IDS.length;
  const NEAR = IDS.map((id) => World.REGIONS[id].links.map((l) => IDS.indexOf(l)));
  const CONT = Object.entries(World.CONTINENTS).map(([id, c]) => ({ id, name: c.name, bonus: c.bonus, regions: Object.keys(c.regions).map((r) => IDS.indexOf(r)) }));
  const CONT_OF = IDS.map((_, r) => CONT.findIndex((c) => c.regions.includes(r)));
  const START = { 2: 40, 3: 35, 4: 30, 5: 25, 6: 20 };
  const SYMBOLS = ['Scout', 'Rider', 'Cannon', 'Wild'];
  const FIXED = [4, 6, 8, 10]; // three scouts, three riders, three cannons, one of each
  const GROUP = 5, MAX_ROUNDS = 480; // the longest battle that fits in one action
  const need = (ok, why) => { if (!ok) throw new Error(why); };
  const whole = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

  /* ----- cards: 0..41 are regions, 42 and 43 are wild ----- */
  const symbol = (card) => (card >= COUNT ? 3 : card % 3);
  /** What three cards are worth: { kind: 0..2 three alike, 3 one of each }, or null. */
  const setKind = (cards) => {
    if (cards.length !== 3 || new Set(cards).size !== 3) return null;
    const tame = cards.map(symbol).filter((s) => s < 3), kinds = new Set(tame).size;
    if (kinds === tame.length) return 3; // all different, wild cards fill the gaps: the best a set can be
    return kinds === 1 ? tame[0] : null;
  };
  const rising = (n) => (n < 5 ? 4 + 2 * n : 15 + 5 * (n - 5)); // 4 6 8 10 12 15 20 25 ...
  const setValue = (s, cards) => { const k = setKind(cards); return k == null ? 0 : s.sets === 'fixed' ? FIXED[k] : rising(s.traded); };
  /** Every set in a hand, best first: most armies, then a region of mine on it, then fewest wild cards. */
  const findSets = (s, seat) => {
    const h = s.hands[seat], out = [];
    for (let a = 0; a < h.length; a++) for (let b = a + 1; b < h.length; b++) for (let c = b + 1; c < h.length; c++) {
      const cards = [h[a], h[b], h[c]]; if (setKind(cards) == null) continue;
      out.push({ cards, value: setValue(s, cards), mine: s.bonusUsed ? [] : cards.filter((r) => r < COUNT && s.owner[r] === seat), wild: cards.filter((r) => r >= COUNT).length });
    }
    return out.sort((x, y) => y.value - x.value || x.wild - y.wild || y.mine.length - x.mine.length);
  };
  const mustTrade = (s) => s.phase === 'place' && s.hands[s.seat].length >= 5;

  /* ----- counting ----- */
  const regionsOf = (s, seat) => { const l = []; for (let r = 0; r < COUNT; r++) if (s.owner[r] === seat) l.push(r); return l; };
  const armiesOf = (s, seat) => s.owner.reduce((n, o, r) => n + (o === seat ? s.armies[r] : 0), 0);
  const holds = (s, seat, c) => CONT[c].regions.every((r) => s.owner[r] === seat);
  const continentsOf = (s, seat) => CONT.map((_, c) => c).filter((c) => holds(s, seat, c));
  const income = (s, seat) => Math.max(3, Math.floor(regionsOf(s, seat).length / 3)) + continentsOf(s, seat).reduce((n, c) => n + CONT[c].bonus, 0);
  /** Regions that `from` can send armies to at the end of a turn. */
  const reach = (s, from) => {
    const seat = s.owner[from];
    if (s.fortify === 'neighbors') return NEAR[from].filter((r) => s.owner[r] === seat);
    const seen = new Set([from]), todo = [from];
    while (todo.length) for (const r of NEAR[todo.pop()]) if (s.owner[r] === seat && !seen.has(r)) { seen.add(r); todo.push(r); }
    seen.delete(from); return [...seen];
  };
  /** Shortest way from one region to another through the owner's own land, both ends included. */
  const path = (s, from, to) => {
    const seat = s.owner[from], back = new Map([[from, null]]), todo = [from];
    while (todo.length) { const r = todo.shift(); if (r === to) break; for (const q of NEAR[r]) if (s.owner[q] === seat && !back.has(q)) { back.set(q, r); todo.push(q); } }
    const way = []; for (let r = to; r != null; r = back.get(r)) way.unshift(r);
    return way;
  };
  const targets = (s, from) => (s.armies[from] > 1 ? NEAR[from].filter((r) => s.owner[r] !== s.owner[from]) : []);

  /* ----- missions ----- */
  const CONTINENT_MISSIONS = [['europe', 'oceania', 1], ['europe', 'southAmerica', 1], ['northAmerica', 'africa'], ['northAmerica', 'oceania'], ['asia', 'africa'], ['asia', 'southAmerica']];
  const missionDeck = (n) => [
    ...CONTINENT_MISSIONS.map(([a, b, extra]) => ({ type: 'continents', list: [a, b].map((id) => CONT.findIndex((c) => c.id === id)), extra: extra || 0 })),
    { type: 'regions', n: 24 }, { type: 'spread', n: 18 }, ...(n > 2 ? Array.from({ length: n }, (_, seat) => ({ type: 'defeat', seat })) : [])];
  /** { done, have, want } for one mission; a "defeat" mission is finished inside apply. */
  const progress = (s, seat, m = s.missions[seat]) => {
    if (m.type === 'regions') { const have = regionsOf(s, seat).length; return { have, want: m.n, done: have >= m.n }; }
    if (m.type === 'spread') { const have = regionsOf(s, seat).filter((r) => s.armies[r] >= 2).length; return { have, want: m.n, done: have >= m.n }; }
    if (m.type === 'continents') {
      const mine = continentsOf(s, seat), have = m.list.filter((c) => mine.includes(c)).length, other = Math.min(m.extra, mine.length - have);
      return { have: have + other, want: m.list.length + m.extra, done: have === m.list.length && other === m.extra };
    }
    return { have: s.out[m.seat] ? 1 : 0, want: 1, done: false };
  };

  /* ----- battle odds, exact ----- */
  // CHANCE[a][d][k]: a attacking and d defending wheels, the chance that the defender loses k armies
  const CHANCE = [0, 1, 2, 3].map((a) => [0, 1, 2].map((d) => {
    const out = [0, 0, 0], n = a + d, total = 6 ** n; if (!a || !d) return out;
    for (let i = 0; i < total; i++) { const v = []; for (let k = 0, x = i; k < n; k++, x = Math.floor(x / 6)) v.push(1 + (x % 6)); out[compare(v.slice(0, a), v.slice(a)).defender]++; }
    return out.map((x) => x / total);
  }));
  /** Losses of one round. Highest against highest, second against second, the defender wins ties. */
  function compare(attack, defend) {
    const a = attack.slice().sort((x, y) => y - x), d = defend.slice().sort((x, y) => y - x), pairs = Math.min(a.length, d.length);
    let defender = 0; for (let i = 0; i < pairs; i++) if (a[i] > d[i]) defender++;
    return { attacker: pairs - defender, defender };
  }
  const LIMIT = 512; let size = 0, WIN, LEFT;
  const grow = (n) => {
    size = n; WIN = new Float64Array((n + 1) * (n + 1)); LEFT = new Float64Array(WIN.length);
    for (let a = 1; a <= n; a++) {
      WIN[a * (n + 1)] = 1; LEFT[a * (n + 1)] = a;
      for (let d = 1; d <= n; d++) {
        const c = CHANCE[Math.min(3, a)][Math.min(2, d)], pairs = Math.min(a, d, 2); let w = 0, l = 0;
        for (let k = 0; k <= pairs; k++) { const i = (a - pairs + k) * (n + 1) + d - k; w += c[k] * WIN[i]; l += c[k] * LEFT[i]; }
        WIN[a * (n + 1) + d] = w; LEFT[a * (n + 1) + d] = l;
      }
    }
  };
  /** Fighting to the end while risking `risk` armies against `defenders`: { win: 0..1, left: average attackers left when it is won }. */
  const odds = (risk, defenders) => {
    if (risk < 1) return { win: 0, left: 0 }; if (defenders < 1) return { win: 1, left: risk };
    const big = Math.max(risk, defenders);
    if (big > LIMIT) { const k = LIMIT / big, o = odds(Math.max(1, Math.round(risk * k)), Math.max(1, Math.round(defenders * k))); return { win: o.win, left: o.left / k }; }
    if (big > size) { let n = 64; while (n < big) n *= 2; grow(n); }
    const i = risk * (size + 1) + defenders, win = WIN[i];
    return { win, left: win > 0 ? LEFT[i] / win : 0 };
  };

  /* ----- fighting ----- */
  /** Draws the numbers of a battle. pick() gives a fair 1..6. once: one round only. Returns text such as "164-25 31-6". */
  const drawBattle = (risk, defenders, pick, once) => {
    const rounds = [], take = (n) => Array.from({ length: n }, pick);
    while (risk > 0 && defenders > 0 && rounds.length < MAX_ROUNDS) {
      const a = take(Math.min(3, risk)), d = take(Math.min(2, defenders)), l = compare(a, d);
      rounds.push(a.join('') + '-' + d.join('')); risk -= l.attacker; defenders -= l.defender;
      if (once) break;
    }
    return rounds.join(' ');
  };
  /** Follows a battle round by round: { rounds: [{ attack, defend, lost, killed, from, to }], from, to, taken, wheels }, armies counted after each round. */
  const trace = (s, action) => {
    let from = s.armies[action.from], to = s.armies[action.to], risk = action.risk, wheels = 0;
    const rounds = action.rounds.split(' ').map((text) => {
      need(/^[1-6]{1,3}-[1-6]{1,2}$/.test(text), 'unreadable round'); need(risk > 0 && to > 0, 'the battle was already over');
      const [attack, defend] = text.split('-').map((t) => [...t].map(Number)); wheels = Math.min(3, risk);
      need(attack.length === wheels && defend.length === Math.min(2, to), 'wrong number of wheels');
      const l = compare(attack, defend); risk -= l.attacker; from -= l.attacker; to -= l.defender;
      return { attack, defend, lost: l.attacker, killed: l.defender, from, to };
    });
    return { rounds, from, to, taken: to === 0, wheels };
  };

  /* ----- turns ----- */
  const alive = (s) => s.out.map((_, i) => i).filter((i) => !s.out[i]);
  const startTurn = (s, seat) => { s.seat = seat; s.phase = 'place'; s.pool = income(s, seat); s.took = false; s.bonusUsed = false; s.mid = false; };
  const win = (s, seats, why) => { s.winners = seats; s.why = why; s.phase = 'over'; };
  const checkWin = (s) => {
    const seat = s.seat;
    if (alive(s).length === 1) return win(s, [seat], 'world');
    if (s.goal === 'short' && regionsOf(s, seat).length >= 24) return win(s, [seat], 'short');
    if (s.goal === 'missions' && progress(s, seat).done) win(s, [seat], 'mission');
  };
  const place = (s, put, total) => {
    need(Array.isArray(put) && put.length <= COUNT, 'nothing to place'); let sum = 0;
    for (const [r, n] of put) { need(whole(r, 0, COUNT - 1) && whole(n, 1, total) && s.owner[r] === s.seat, 'not your region'); s.armies[r] += n; sum += n; }
    need(sum === total, 'wrong number of armies');
  };
  const nextSeat = (s, fits) => { const n = s.out.length; for (let k = 1; k <= n; k++) { const i = (s.seat + k) % n; if (fits(i)) return i; } };
  const endTurn = (s) => {
    if (s.took) {
      if (!s.deck.length) { s.deck = Core.shuffle(s.discard, Core.rng(s.seed)); s.seed = (s.seed * 31 + 7) % 2147483647; s.discard = []; }
      if (s.deck.length) s.hands[s.seat].push(s.deck.pop());
    }
    const n = s.out.length, order = (i) => (i - s.first + n) % n, next = nextSeat(s, (i) => !s.out[i]);
    if (order(next) <= order(s.seat)) {
      if (s.limit && s.round >= s.limit) {
        const score = alive(s).map((i) => ({ i, v: regionsOf(s, i).length * 1e6 + armiesOf(s, i) })), top = Math.max(...score.map((x) => x.v));
        return win(s, score.filter((x) => x.v === top).map((x) => x.i), 'rounds');
      }
      s.round++;
    }
    startTurn(s, next);
  };
  // after moving in: cards won from a beaten player may have to be traded at once
  const afterTaking = (s) => { s.move = null; s.phase = 'attack'; if (s.hands[s.seat].length >= 6) { s.phase = 'place'; s.pool = 0; s.mid = true; } };

  const ACTIONS = {
    /** The start: groups of five in turns, or everything at once with all: true. */
    setup(s, { put, all }) {
      need(s.phase === 'setup', 'the game has started'); const left = s.pools[s.seat], n = all ? left : Math.min(GROUP, left);
      place(s, put, n); s.pools[s.seat] -= n;
      const next = nextSeat(s, (i) => s.pools[i] > 0);
      if (next == null) startTurn(s, s.first); else s.seat = next;
    },
    trade(s, { cards, bonus }) {
      need(s.phase === 'place' && (!s.mid || mustTrade(s)), 'no trading now');
      const hand = s.hands[s.seat], set = findSets(s, s.seat).find((x) => Array.isArray(cards) && cards.length === 3 && x.cards.every((c) => cards.includes(c)));
      need(set, 'not a set');
      if (bonus != null) { need(set.mine.includes(bonus), 'no extra armies there'); s.armies[bonus] += 2; s.bonusUsed = true; }
      else need(!set.mine.length, 'choose where the extra armies go');
      s.pool += set.value; s.traded++; s.hands[s.seat] = hand.filter((c) => !set.cards.includes(c)); s.discard.push(...set.cards); checkWin(s);
    },
    place(s, { put }) {
      need(s.phase === 'place' && !mustTrade(s), 'trade a set first'); place(s, put, s.pool); s.pool = 0; s.phase = 'attack'; s.mid = false; checkWin(s);
    },
    fight(s, a) {
      const { from, to, risk } = a; need(s.phase === 'attack', 'no fighting now');
      need(whole(from, 0, COUNT - 1) && whole(to, 0, COUNT - 1) && NEAR[from].includes(to), 'not neighbors');
      need(s.owner[from] === s.seat && s.owner[to] !== s.seat && whole(risk, 1, s.armies[from] - 1) && typeof a.rounds === 'string', 'not a legal attack');
      const t = trace(s, a), loser = s.owner[to]; s.armies[from] = t.from; s.armies[to] = t.to;
      s.last = { from, to, seat: s.seat, taken: t.taken }; if (!t.taken) return;
      // move in with the armies that won the last round; more may follow
      s.owner[to] = s.seat; s.armies[to] = t.wheels; s.armies[from] -= t.wheels; s.took = true;
      if (loser < s.out.length && !regionsOf(s, loser).length) {
        s.out[loser] = true; s.hands[s.seat].push(...s.hands[loser]); s.hands[loser] = [];
        if (s.goal === 'missions') {
          const m = s.missions[s.seat]; if (m.type === 'defeat' && m.seat === loser) { win(s, [s.seat], 'mission'); return; }
          s.missions = s.missions.map((x) => (x.type === 'defeat' && x.seat === loser ? { type: 'regions', n: 24, was: loser } : x));
        }
      }
      checkWin(s); if (s.winners) return;
      if (s.armies[from] > 1) { s.phase = 'move'; s.move = { from, to, max: s.armies[from] - 1 }; } else afterTaking(s);
    },
    /** n more armies follow into the region just taken. */
    move(s, { n }) { need(s.phase === 'move' && whole(n, 0, s.move.max), 'not a legal move'); s.armies[s.move.from] -= n; s.armies[s.move.to] += n; afterTaking(s); checkWin(s); },
    /** Ends the turn, after moving n armies from one region to another if given. */
    end(s, { from, to, n }) {
      need(s.phase === 'attack', 'the turn cannot end now');
      if (n) { need(whole(from, 0, COUNT - 1) && s.owner[from] === s.seat && whole(n, 1, s.armies[from] - 1) && reach(s, from).includes(to), 'no way through'); s.armies[from] -= n; s.armies[to] += n; checkWin(s); if (s.winners) return; }
      endTurn(s);
    },
  };

  const Rules = {
    IDS, COUNT, NEAR, CONT, CONT_OF, SYMBOLS, FIXED, GROUP, MAX_ROUNDS, START,
    name: (r) => World.REGIONS[IDS[r]].name, isSea: (a, b) => World.SEA.some(([x, y]) => (x === IDS[a] && y === IDS[b]) || (x === IDS[b] && y === IDS[a])),
    symbol, setKind, setValue, rising, findSets, mustTrade, regionsOf, armiesOf, holds, continentsOf, income, reach, path, targets, progress, compare, CHANCE, odds, drawBattle, trace, alive,
    create({ players, options = {}, round = 0 }, random) {
      const n = players.length, first = round % n, owner = Array(COUNT).fill(0), armies = Array(COUNT).fill(1), hold = n === 2 ? 3 : n;
      Core.shuffle(owner.map((_, r) => r), random).forEach((r, i) => { owner[r] = n === 2 ? (i % 3 === 2 ? 2 : (first + (i % 3)) % 2) : (first + i) % n; });
      const s = {
        goal: options.goal || 'world', limit: +options.rounds || 0, sets: options.sets || 'rising', fortify: options.fortify || 'connected',
        owner, armies, seat: first, first, round: 1, phase: 'setup', pool: 0, out: players.map(() => false), winners: null, why: null,
        pools: players.map((_, i) => START[n] - owner.filter((o) => o === i).length),
        deck: Core.shuffle(Array.from({ length: COUNT + 2 }, (_, i) => i), random), discard: [], hands: players.map(() => []), traded: 0, seed: 1 + Math.floor(random() * 2147483645),
        took: false, bonusUsed: false, mid: false, move: null, last: null, missions: null,
      };
      if (hold === 3 && n === 2) { // the neutral army spreads its 40 evenly enough that no spot is a gift
        const mine = owner.map((o, r) => r).filter((r) => owner[r] === 2);
        for (let left = START[2] - mine.length; left > 0; ) { const r = mine[Math.floor(random() * mine.length)]; if (armies[r] < 4) { armies[r]++; left--; } }
      }
      if (s.goal === 'missions') s.missions = Core.shuffle(missionDeck(n), random).slice(0, n).map((m, i) => (m.type === 'defeat' && m.seat === i ? { type: 'regions', n: 24 } : m));
      return s;
    },
    turn: (s) => (s.winners ? null : s.seat),
    apply(state, action) {
      need(!state.winners, 'the game is over'); need(Object.hasOwn(ACTIONS, action.type), 'unknown action');
      const s = JSON.parse(JSON.stringify(state)); ACTIONS[action.type](s, action); return s;
    },
  };
  if (node) module.exports = Rules; else root.ConquestRules = Rules;
})(typeof window === 'undefined' ? globalThis : window);
