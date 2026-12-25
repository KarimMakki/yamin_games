// node cobblestone/test.js : rules, edge cases, and whole games between computers. Takes about 20 seconds.
const assert = require('assert');
const { playout, players } = require('../tools/playout.js'), { rng } = require('../shared/core.js');
const R = require('./rules.js'), AI = require('./ai.js'), { SPACES, GROUPS, PROPS, Cards } = R;
const ok = (name, fn) => { try { fn(); console.log('ok  ' + name); } catch (e) { console.error('FAILED  ' + name); throw e; } };
const fresh = (n = 3, options = {}) => R.create({ players: players(n), options }, rng(1));
/** A position with some things changed: at({ own: { 1: 0 }, lvl: { 1: 2 }, cash: [..] }). */
const at = (more = {}, n = 3, options) => {
  const s = fresh(n, options), { own = {}, lvl = {}, ...rest } = more;
  Object.assign(s, rest); for (const i in own) s.own[i] = own[i]; for (const i in lvl) s.lvl[i] = lvl[i]; return s;
};
/** Applies actions. A spin is followed by its move; use R.apply to stop in between. */
const play = (s, ...actions) => actions.reduce((x, a) => { const y = R.apply(x, a); return y.phase === 'move' && !y.debts.length ? R.apply(y, { type: 'move' }) : y; }, s);
const spin = (a, b) => ({ type: 'spin', v: [a, b] });
const not = (s, a, why) => assert.throws(() => R.apply(s, a), why);
const saw = (s, t) => s.news.filter((e) => e.t === t);
const total = (s) => s.cash.reduce((a, b) => a + b, 0);
/** Puts one card on top of a deck. */
const onTop = (s, deck, find) => { const id = Cards[deck].findIndex(find); assert(id >= 0); s.deck[deck] = [id, ...s.deck[deck].filter((x) => x !== id)]; s.top[deck] = 0; return s; };
const full = (g, p, extra = {}) => Object.fromEntries(GROUPS[g].map((i) => [i, p]).concat(Object.entries(extra)));

ok('board and cards', () => {
  assert.equal(SPACES.length, 40); assert.equal(PROPS.length, 28); assert.equal(Cards.telegram.length, 16); assert.equal(Cards.fund.length, 16);
  assert.deepEqual([7, 22, 36].map((i) => SPACES[i].type), Array(3).fill('telegram')); assert.deepEqual([2, 17, 33].map((i) => SPACES[i].type), Array(3).fill('fund'));
});
ok('moving, the Gate, pairs and the third pair', () => {
  let s = play(at(), spin(1, 3)); assert.equal(s.at[0], 4); assert.equal(s.cash[0], 1300); assert.equal(s.phase, 'act');
  not(s, spin(1, 2)); s = play(s, { type: 'end' }); assert.equal(s.seat, 1);
  s = play(at({ at: [38, 0, 0] }), spin(2, 3)); assert.equal(s.at[0], 3); assert.equal(s.cash[0], 1700); assert.equal(s.phase, 'buy');
  s = play(at({ at: [34, 0, 0] }), spin(2, 4)); assert.equal(s.at[0], 0); assert.equal(s.cash[0], 1700, 'landing on the Gate pays once');
  s = play(at({ at: [34, 0, 0] }, 3, { gate: true }), spin(2, 4)); assert.equal(s.cash[0], 1900, 'house rule');
  s = play(at({ at: [18, 0, 0] }), spin(1, 1)); assert.equal(s.phase, 'spin', 'a pair spins again'); assert.equal(s.seat, 0);
  s = play({ ...s, pairs: 2 }, spin(5, 5)); assert.equal(s.at[0], 10); assert.equal(s.lock[0], 1); assert.equal(s.phase, 'act', 'no extra turn from the Lock-up');
  not(at(), { type: 'spin', v: [0, 7] }); not(at(), { type: 'spin', v: [3] }); not(at(), { type: 'dance' }); not(at(), { type: 'toString' });
});
ok('the wheels land first, the pawn moves after', () => {
  let s = R.apply(at({ own: { 3: 1 } }), spin(1, 2)); assert.equal(s.phase, 'move'); assert.equal(s.at[0], 0); assert.equal(R.turn(s), 0); assert.deepEqual(R.ahead(s), { to: 3, jail: false, pay: 0, owner: 1, rent: 4 });
  s = R.apply(s, { type: 'move' }); assert.equal(s.at[0], 3); assert.equal(s.cash[0], 1496); not(s, { type: 'move' }); not(at(), { type: 'move' });
  s = R.apply(at({ at: [36, 0, 0] }), spin(3, 4)); assert.equal(R.ahead(s).pay, 200); assert.equal(s.cash[0], 1500);
  s = R.apply(at({ pairs: 2 }), spin(2, 2)); assert.equal(R.ahead(s).jail, true); assert.equal(s.lock[0], 0); assert.equal(R.apply(s, { type: 'move' }).lock[0], 1);
  s = R.apply(at({ at: [10, 0, 0], lock: [3, 0, 0], cash: [10, 1500, 1500], own: { 39: 0 } }), spin(6, 4)); not(s, { type: 'move' }, 'the 50 comes first'); s = R.apply(s, { type: 'manage', to: [[39, -1]] }); assert.equal(s.phase, 'move'); assert.equal(R.ahead(s).to, 20);
  const old = R.apply(R.apply(at(), spin(1, 2)), { type: 'buy' }); assert.equal(old.own[3], 0, 'games saved before this step still continue');
});
ok('buying and declining', () => {
  let s = play(at(), spin(1, 2)); s = play(s, { type: 'buy' }); assert.equal(s.own[3], 0); assert.equal(s.cash[0], 1440); assert.equal(s.phase, 'act');
  s = play(at({ cash: [20, 1500, 1500], own: { 39: 0 } }), spin(1, 2)); not(s, { type: 'buy' }); s = play(s, { type: 'manage', to: [[39, -1]] }, { type: 'buy' }); assert.equal(s.cash[0], 160);
  s = play(at({ cash: [20, 1500, 1500] }), spin(1, 2)); assert(saw(s, 'poor').length && s.auction, 'cannot pay at all: straight to auction');
  s = play(at({}, 3, { auction: false }), spin(1, 2), { type: 'skip' }); assert.equal(s.own[3], -1); assert.equal(s.auction, null);
});
ok('auctions', () => {
  let s = play(at(), spin(1, 2), { type: 'skip' }); assert.equal(R.turn(s), 1); not(s, { type: 'bid', n: 9 });
  s = play(s, { type: 'bid', n: 10 }, { type: 'bid', n: 30 }); assert.equal(R.turn(s), 0, 'the one who declined may bid'); not(s, { type: 'bid', n: 35 }); not(s, { type: 'bid', n: 1510 });
  s = play(s, { type: 'bid', n: 45 }, { type: 'pass' }, { type: 'pass' }); assert.equal(s.own[3], 0); assert.equal(s.cash[0], 1455); assert.equal(s.auction, null); assert.equal(s.phase, 'act');
  s = play(at(), spin(1, 2), { type: 'skip' }, { type: 'pass' }, { type: 'pass' }); assert.equal(R.turn(s), 0, 'the last one may still open'); s = play(s, { type: 'pass' }); assert.equal(s.own[3], -1); assert.equal(s.seat, 0);
  s = play(at({ cash: [1500, 5, 1500] }), spin(1, 2), { type: 'skip' }); assert.equal(R.turn(s), 2, 'no money, no bid');
  s = play(at({ cash: [1500, 5, 1500], own: { 39: 1 } }), spin(1, 2), { type: 'skip' }); assert.equal(R.turn(s), 1); not(s, { type: 'manage', to: [] }); s = play(s, { type: 'manage', to: [[39, -1]] }, { type: 'bid', n: 200 }); assert.equal(s.auction.by, 1);
});
ok('rent', () => {
  const pay = (more, a, b, start = 0) => { const s = play(at({ at: [start, 0, 0], ...more }), spin(a, b)); return 1500 - s.cash[0]; };
  assert.equal(pay({ own: { 3: 1 } }, 1, 2), 4); assert.equal(pay({ own: { 1: 1, 3: 1 } }, 1, 2), 8, 'full set doubles'); assert.equal(pay({ own: { 1: 1, 3: 1 }, lvl: { 1: -1 } }, 1, 2), 8);
  assert.equal(pay({ own: { 1: 1, 3: 1 }, lvl: { 1: 3, 3: 3 } }, 1, 2), 180); assert.equal(pay({ own: { 1: 1, 3: 1 }, lvl: { 1: 5, 3: 5 } }, 1, 2), 450);
  assert.equal(pay({ own: { 3: 1 }, lvl: { 3: -1 } }, 1, 2), 0, 'mortgaged'); assert.equal(pay({ own: { 3: 0 } }, 1, 2), 0, 'own street');
  [25, 50, 100, 200].forEach((n, k) => assert.equal(pay({ own: Object.fromEntries([5, 15, 25, 35].slice(0, k + 1).map((i) => [i, 1])) }, 2, 3), n));
  assert.equal(pay({ own: { 12: 1 } }, 1, 3, 8), 16); assert.equal(pay({ own: { 12: 1, 28: 1 } }, 1, 3, 8), 40);
  assert.equal(pay({ own: { 3: 1 }, lock: [0, 2, 0], at: [0, 10, 0] }, 1, 2), 4, 'owners in the Lock-up collect');
  assert.equal(pay({ own: { 3: 1 }, event: 'festival' }, 1, 2), 8); assert.equal(pay({ own: { 3: 1 }, event: 'storm' }, 1, 2), 0);
});
ok('the Lock-up', () => {
  const inside = (more) => at({ at: [10, 0, 0], lock: [1, 0, 0], ...more });
  let s = play(inside(), { type: 'free', by: 'pay' }); assert.equal(s.cash[0], 1450); assert.equal(s.phase, 'spin'); s = play(s, spin(5, 5)); assert.equal(s.at[0], 20); assert.equal(s.phase, 'spin', 'after paying, a pair counts as usual');
  s = play(inside({ cards: [['fund'], [], []] }), { type: 'free', by: 'card' }); assert.equal(s.cash[0], 1500); assert.deepEqual(s.cards[0], []); not(inside(), { type: 'free', by: 'card' });
  s = play(inside(), spin(5, 5)); assert.equal(s.at[0], 20); assert.equal(s.phase, 'act', 'no extra turn'); assert.equal(s.lock[0], 0);
  s = play(inside(), spin(5, 4)); assert.equal(s.at[0], 10); assert.equal(s.lock[0], 2); assert.equal(s.phase, 'act'); assert.equal(saw(s, 'stay')[0].left, 2);
  s = play(inside({ lock: [3, 0, 0] }), spin(6, 4)); assert.equal(s.at[0], 20); assert.equal(s.cash[0], 1450); assert.equal(s.lock[0], 0);
  s = play(inside({ lock: [3, 0, 0], cash: [10, 1500, 1500], own: { 39: 0 } }), spin(6, 4)); assert.equal(R.turn(s), 0); assert.equal(s.at[0], 10, 'pays before moving');
  s = play(s, { type: 'manage', to: [[39, -1]] }); assert.equal(s.at[0], 20); assert.equal(s.cash[0], 160);
  s = play(at({ at: [25, 0, 0] }), spin(2, 3)); assert.equal(s.at[0], 10); assert.equal(s.cash[0], 1500); not(at(), { type: 'free', by: 'pay' });
});
ok('building, selling and mortgages', () => {
  const s = at({ own: full('orange', 0, { 39: 0, 12: 0 }) });
  const plan = (x, ...to) => R.plan(x, 0, to);
  assert.equal(plan(s, [16, 1]).net, -100); assert(plan(s, [16, 2]).why, 'evenly'); assert.equal(plan(s, [16, 2], [18, 1], [19, 1]).net, -400); assert(plan(s, [39, 1]).why); assert(plan(s, [12, 1]).why); assert(plan(s, [1, 0]).why); assert(plan(s, [16, 6]).why); assert(plan(s, [16, 0.5]).why);
  assert(plan(s, [16, -1], [18, 1]).why, 'nothing mortgaged in the set'); assert.equal(plan(s, [39, -1]).net, 200); assert.equal(plan({ ...s, lvl: s.lvl.map((l, i) => (i === 39 ? -1 : l)) }, [39, 0]).net, -220);
  const up = play(s, { type: 'manage', to: [[16, 3], [18, 3], [19, 3]] }); assert.equal(up.cash[0], 600); assert.equal(plan(up, [16, 2]).net, 50); assert(plan(up, [16, 1]).why); assert(plan(up, [16, -1]).why);
  assert(plan({ ...s, cash: [50, 0, 0] }, [16, 1]).why, 'money');
  const lvl = {}; ['red', 'yellow'].forEach((g) => GROUPS[g].forEach((i) => { lvl[i] = 4; })); GROUPS.green.forEach((i) => { lvl[i] = 2; }); // 30 houses
  const short = at({ own: { ...full('red', 1), ...full('yellow', 1), ...full('green', 1), ...full('orange', 0) }, lvl });
  assert(!plan(short, [16, 1], [18, 1]).why); assert(plan(short, [16, 1], [18, 1], [19, 1]).why, 'only two houses left');
  const inn = at({ own: { ...full('red', 1), ...full('yellow', 1), ...full('green', 1), ...full('orange', 0) }, lvl: { ...lvl, 16: 5, 18: 5, 19: 5 } });
  assert(plan(inn, [16, 4]).why, 'a hotel needs houses to be broken up'); assert.equal(plan(inn, [16, 0], [18, 1], [19, 1]).net, 650);
  assert.equal(R.plan(at({ own: full('orange', 0), event: 'market' }), 0, [[16, 1]]).net, -75);
});
ok('trading', () => {
  const s = at({ own: { 1: 0, 3: 1, 39: 1, 16: 0, 18: 0, 19: 0, 5: 1 }, lvl: { 39: -1, 16: 1 }, cards: [['fund'], [], []] });
  const deal = { type: 'offer', to: 1, give: [1], take: [39], pay: 100, gc: 1, tc: 0 };
  let t = play(s, deal); assert.equal(R.turn(t), 1); not(t, { type: 'end' }); const done = play(t, { type: 'accept' });
  assert.equal(done.own[39], 0); assert.equal(done.own[1], 1); assert.equal(done.cash[0], 1500 - 100 - 20, '10 percent of the mortgage'); assert.equal(done.cash[1], 1600); assert.deepEqual(done.cards, [[], ['fund'], []]); assert.equal(R.turn(done), 0);
  assert.equal(saw(done, 'set')[0].group, 'brown');
  t = play(s, deal, { type: 'counter', give: [39], take: [1], pay: -300, gc: 0, tc: 0 }); assert.equal(R.turn(t), 0); not(t, { type: 'counter', give: [1], take: [39], pay: 0, gc: 0, tc: 0 }); assert.equal(play(t, { type: 'accept' }).cash[1], 1800);
  t = play(t, { type: 'decline' }); assert.equal(R.turn(t), 0); assert.deepEqual(t.no[0], [0, 1, 1, [39], [1]]);
  for (const bad of [{ give: [16] }, { give: [18] }, { give: [3] }, { take: [1] }, { give: [], take: [], gc: 0 }, { pay: 1600 }, { pay: -1501 }, { to: 0 }, { to: 7 }, { gc: 2 }, { give: [1, 1] }, { pay: 0.5 }]) not(s, { ...deal, ...bad });
  not(play(s, spin(4, 5)), deal, 'not while deciding to buy'); play(play(s, spin(1, 3)), deal);
});
ok('dealing with a person: moods, round prices, refusals', () => {
  const base = { own: { 6: 0, 8: 0, 9: 1, 16: 1, 18: 1, 19: 0 }, bot: [false, true, true] }, d = { give: [], take: [9], pay: 0, gc: 0, tc: 0 }; let promised = 0, kept = 0, exact = 0;
  for (let seed = 1; seed < 60; seed++) for (const level of ['medium', 'hard']) {
    const s = { ...at({ ...base, round: 3 + (seed % 9) }), deck: { telegram: Array.from({ length: 16 }, (_, i) => (i * 7 + seed) % 16), fund: at().deck.fund } }, moods = Array.from({ length: 60 }, (_, k) => AI.mood(s, 0, 1, { ...d, pay: k * 20 }, level));
    moods.forEach((k, i) => assert(!i || k >= moods[i - 1], 'more money never lowers the mood')); const yes = (pay, x = s) => AI.think({ ...x, offer: { a: 0, b: 1, ...d, pay, counter: false } }, 1, level).type === 'accept', least = AI.balance(s, 0, 1, d, level), likes = moods.indexOf(3) * 20;
    if (likes >= 0) { promised++; kept += yes(likes); } if (likes === least) exact++;
    const pay = AI.suggest(s, 0, 1, d, level); if (pay != null) assert.equal(pay % (Math.abs(pay) < 100 ? 10 : Math.abs(pay) < 400 ? 25 : 50), 0, 'a round price');
    const first = Array.from({ length: 75 }, (_, k) => k * 20).find((n) => yes(n)), tired = { ...s, no: [[0, 1, s.round, [9], []], [0, 1, s.round, [9], []]] }; if (first != null) assert(!yes(first, tired), 'asking again and again makes it harder');
  }
  assert(promised > 60 && kept / promised > 0.6 && kept < promised, `the mood is a hint, not a promise: ${kept} of ${promised}`); assert(exact < promised * 0.15, 'the mood must not give the limit away');
  const s = at(base), w = AI.wish({ ...s, own: s.own.map((o, i) => (i === 19 ? 0 : o)) }, 0, 1, { ...d, take: [9], pay: 10 }, 'medium'); assert(w.want === 19 || w.more || w.set === 9);
});
ok('cards', () => {
  const draw = (deck, find, more = {}, options) => play(onTop(at({ at: [deck === 'fund' ? 30 : 4, 0, 0], ...more }, 3, options), deck, find), spin(1, 2));
  const is = (...w) => (c) => w.every((x, i) => c.do[i] === x);
  assert.equal(draw('telegram', is('go', 39)).at[0], 39); let s = draw('telegram', is('go', 0)); assert.equal(s.cash[0], 1700); assert.equal(s.at[0], 0); s = draw('telegram', is('go', 5)); assert.equal(s.at[0], 5); assert.equal(s.cash[0], 1700);
  s = draw('telegram', is('tram'), { own: { 15: 1, 5: 1 } }); assert.equal(s.at[0], 15); assert.equal(s.cash[0], 1400, 'double rent'); assert.equal(draw('telegram', is('tram')).phase, 'buy');
  s = draw('telegram', is('works'), { own: { 12: 1 } }); assert.equal(s.phase, 'meter'); assert.equal(play(s, spin(3, 3)).cash[0], 1440); assert.equal(play(s, spin(3, 3)).phase, 'act', 'spinning for rent gives no extra turn');
  assert.equal(draw('telegram', is('works'), { own: { 12: 1 }, event: 'storm' }).phase, 'act');
  s = draw('telegram', is('back')); assert.equal(s.at[0], 4); assert.equal(s.cash[0], 1300, 'pays the tax there'); s = draw('telegram', is('lock')); assert.equal(s.lock[0], 1); assert.equal(s.cash[0], 1500);
  s = draw('telegram', is('keep')); assert.deepEqual(s.cards[0], ['telegram']); const skip = play(onTop(at({ at: [4, 0, 0], cards: [[], ['telegram'], []] }), 'telegram', is('keep')), spin(1, 2)); assert.notEqual(Cards.telegram[saw(skip, 'card')[0].id].do[0], 'keep', 'a held card is not in the deck');
  assert.equal(draw('telegram', is('fix'), { own: { 1: 0, 3: 0, ...full('orange', 0) }, lvl: { 1: 5, 3: 4 } }).cash[0], 1300); s = draw('telegram', is('each')); assert.deepEqual(s.cash, [1400, 1550, 1550]); s = draw('fund', is('each')); assert.deepEqual(s.cash, [1520, 1490, 1490]);
  s = draw('fund', is('pay', 100), {}, { green: true }); assert.equal(s.pot, 100); s = play({ ...s, at: [16, 0, 0], phase: 'spin' }, spin(1, 3)); assert.equal(s.pot, 0); assert.equal(s.cash[0], 1500);
  s = fresh(); for (let i = 0; i < 40; i++) { s.at[0] = 4; s.phase = 'spin'; s.cash = [5000, 5000, 5000]; s.seat = 0; s.debts = []; s.auction = null; s.lock = [0, 0, 0]; s = play(s, spin(1, 2)); } assert(s.top.telegram < 16, 'the deck starts again');
});
ok('debts and bankruptcy', () => {
  const s = at({ cash: [100, 1500, 1500], own: { ...full('orange', 0), 39: 1, 37: 1, 5: 0 }, lvl: { 16: 1, 18: 1, 19: 1, 39: 3, 37: 3 }, at: [34, 0, 0] });
  let t = play(s, spin(1, 4)); assert.equal(R.turn(t), 0); assert.equal(t.debts[0].n, 1400); not(t, { type: 'end' }); not(t, spin(1, 2)); not(t, { type: 'manage', to: [[16, 2]] });
  t = play(t, { type: 'quit' }); assert.equal(t.out[0], 1); assert.equal(t.cash[1], 1500 + 100 + 150); assert(GROUPS.orange.every((i) => t.own[i] === 1 && t.lvl[i] === 0)); assert.equal(R.turn(t), 1);
  t = play({ ...s, cash: [1240, 1500, 1500] }, spin(1, 4)); not(t, { type: 'quit' }, 'must pay when possible'); t = play(t, { type: 'manage', to: [[16, 0], [18, 0], [19, 0], [5, -1]] }); assert.equal(t.cash[0], 90); assert.equal(t.phase, 'act'); assert.equal(R.turn(t), 0);
  t = play({ ...s, cash: [100, 1500, 3000] }, spin(1, 4)); t = play(t, { type: 'offer', to: 2, give: [5], take: [], pay: -1300, gc: 0, tc: 0 }, { type: 'accept' }); assert.equal(t.cash[0], 0, 'a trade can save you'); assert.equal(t.phase, 'act');
  t = play(at({ cash: [50, 1500, 1500], own: { 39: 0, 5: 0 }, lvl: { 39: -1, 5: -1 } }), spin(1, 3), { type: 'quit' }); assert.equal(t.auction.at, 5); t = play(t, { type: 'pass' }, { type: 'bid', n: 10 }); assert.equal(t.own[5], 2); assert.equal(t.lvl[5], 0); assert.equal(t.auction.at, 39, 'the estate goes to auction');
  t = play(t, { type: 'pass' }, { type: 'pass' }); assert.equal(t.own[39], -1); assert.equal(R.turn(t), 1); assert.equal(t.phase, 'spin');
  t = play(at({ cash: [0, 1, 1500], own: { 3: 1, 39: 0 }, lvl: { 39: -1 } }), spin(1, 2)); t = play(t, { type: 'quit' }); assert.equal(R.turn(t), 1, 'the new owner owes 10 percent'); assert.equal(t.debts[0].n, 20);
  t = play(at({ cash: [5, 1500] }, 2), spin(1, 3)); assert.deepEqual(t.win, [1]); assert.equal(R.turn(t), null, 'with nothing to sell it ends at once');
});
ok('timed games, quick deals, town events, finishing without people', () => {
  let s = fresh(4, { length: 'quick' }); for (let p = 0; p < 4; p++) assert.equal(R.owned(s, p).length, 2); assert.deepEqual(s.cash, [1500, 1500, 1500, 1500]);
  s = at({ round: 15, seat: 2, phase: 'act', own: { 39: 1, 37: 0 }, lvl: { 37: -1 } }, 3, { length: 'quick' }); s.own = s.own.map((o, i) => (i === 39 ? 1 : i === 37 ? 0 : -1)); s = play(s, { type: 'end' }); assert.deepEqual(s.win, [1]); assert.equal(R.worth(s, 0), 1675); assert.equal(R.worth(s, 1), 1900);
  s = play(at({ round: 4, seat: 2, phase: 'act' }, 3, { events: true }), { type: 'end' }); assert.equal(s.event, s.fair[0]); s = play({ ...s, seat: 2, phase: 'act' }, { type: 'end' }); assert.equal(s.event, null);
  assert.equal(R.create({ players: players(3), round: 4 }, rng(1)).seat, 1);
  not(at(), { type: 'finish' }); s = at({ out: [1, 0, 0], seat: 1, bot: [false, true, true], own: { 39: 2 } }); assert.deepEqual(play(s, { type: 'finish' }).win, [2]);
});

/* ---------- whole games ---------- */
const checkMoney = (s) => {
  assert(s.cash.every((c) => Number.isInteger(c) && c >= 0), 'negative or broken money'); assert(R.houses(s.lvl) <= 32 && R.hotels(s.lvl) <= 12);
  for (const i of PROPS) assert(s.own[i] === -1 ? s.lvl[i] === 0 : !s.out[s.own[i]], 'property of somebody who left');
};
const game = (levels, seed, options = {}) => { // fast: without the contract checks of playout
  const setup = { players: players(levels.length), options, round: seed }, random = rng(seed + 5000); let s = R.create(setup, rng(seed)), n = 0;
  for (let p; (p = R.turn(s)) != null; n++) { assert(s.round < 400 && n < 20000, `game ${seed} of ${levels} does not end`); s = R.apply(s, AI.think(s, p, levels[p], random)); }
  return { s, n };
};
const duel = (strong, weak, games, seats, options) => {
  let won = 0; for (let g = 0; g < games; g++) { const levels = Array.from({ length: seats }, (_, i) => ((i + g) % 2 ? weak : strong)), { s } = game(levels, g, options); won += s.win.filter((p) => levels[p] === strong).length / s.win.length; }
  return won / games;
};
// node test.js           everything, about 20 seconds
// node test.js games     or duels: only the rules and that part
const only = process.argv[2];
(async () => {
  let longest = 0;
  if (!only || only === 'games') {
  for (const [n, options, level] of [[2, {}, 'hard'], [3, { green: true, gate: true, events: true }, 'medium'], [4, { length: 'evening' }, 'hard'], [4, { auction: false }, 'easy'], [5, { length: 'quick', events: true }, 'easy'], [6, {}, 'medium']])
    for (let seed = 0; seed < 3; seed++) {
      const random = rng(seed + 77), { actions } = await playout({ rules: R, setup: { players: players(n), options, round: seed }, seed, choose: (s, p) => AI.think(s, p, level, random), check: checkMoney });
      longest = Math.max(longest, ...actions.map((a) => JSON.stringify(a).length));
    }
  assert(longest < 1000); console.log(`ok  18 checked games in every setup (longest action: ${longest} characters)`);
  for (const level of ['easy', 'medium', 'hard']) { const rounds = []; for (const n of [2, 4, 6]) for (let g = 0; g < 25; g++) rounds.push(game(Array(n).fill(level), 900 + g).s.round); rounds.sort((a, b) => a - b); assert(rounds.at(-1) < 300); console.log(`ok  games of ${level} computers end: usually ${rounds[37]} rounds, at most ${rounds.at(-1)}`); }
  }
  if (!only || only === 'duels') for (const [a, b] of [['hard', 'medium'], ['medium', 'easy']]) {
    const two = duel(a, b, 160, 2), four = duel(a, b, 200, 4), quick = duel(a, b, 80, 4, { length: 'quick' }), pc = (x) => Math.round(x * 100) + '%';
    assert(two > 0.66 && four > 0.58 && quick > 0.55, `${a} against ${b}: ${[two, four, quick].map(pc)}`); console.log(`ok  ${a} beats ${b}: ${pc(two)} of duels, ${pc(four)} with four players, ${pc(quick)} of quick games`);
  }
})().catch((e) => { console.error(e); process.exit(1); });
