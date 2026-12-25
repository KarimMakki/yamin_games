// node world-conquest/test.js            everything, about a minute
// node world-conquest/test.js rules|map|computer    one part
const assert = require('assert');
const { playout, players } = require('../tools/playout.js'), Core = require('../shared/core.js');
const R = require('./rules.js'), id = (name) => R.IDS.indexOf(name), part = process.argv[2];
const make = (n = 3, options = {}, seed = 1, round = 0) => R.create({ players: players(n), options, round }, Core.rng(seed));
const copy = (s) => JSON.parse(JSON.stringify(s));
/** Everything belongs to seat 1 with one army each, except what is listed: { alaska: [0, 5] }. Seat 0 may attack. */
const scene = (map, n = 3, options = {}, change = {}) => {
  const s = Object.assign(copy(make(n, options)), { phase: 'attack', seat: 0, pools: Array(n).fill(0) }, change);
  s.owner.fill(1); s.armies.fill(1); for (const [r, [o, a]] of Object.entries(map)) { s.owner[id(r)] = o; s.armies[id(r)] = a; }
  return s;
};
const fight = (from, to, risk, rounds) => ({ type: 'fight', from: id(from), to: id(to), risk, rounds });
const bad = (s, a, why) => assert.throws(() => R.apply(s, a), why);
const tests = { rules: {}, map: {}, computer: {} };

tests.rules['regions, continents and borders'] = () => {
  assert.equal(R.COUNT, 42); assert.equal(R.NEAR.flat().length, 166); R.NEAR.forEach((l, r) => l.forEach((q) => assert(R.NEAR[q].includes(r))));
  assert.deepEqual(R.CONT.map((c) => [c.regions.length, c.bonus]), [[9, 5], [4, 2], [7, 5], [6, 3], [12, 7], [4, 2]]);
};
tests.rules['dealing out the world'] = () => {
  for (let n = 2; n <= 6; n++) for (let seed = 0; seed < 20; seed++) {
    const s = make(n, {}, seed, seed), counts = players(n).map((_, i) => R.regionsOf(s, i).length);
    assert.equal(s.seat, seed % n); assert(Math.max(...counts) - Math.min(...counts) <= 1);
    counts.forEach((c, i) => assert.equal(c + s.pools[i], [0, 0, 40, 35, 30, 25, 20][n]));
    if (n === 2) { assert.deepEqual(counts, [14, 14]); assert.equal(R.armiesOf(s, 2), 40); }
  }
};
tests.rules['placing in turns of five, or all at once'] = () => {
  let s = make(3); const mine = (i) => R.regionsOf(s, i)[0];
  bad(s, { type: 'setup', put: [[mine(0), 4]] }); bad(s, { type: 'setup', put: [[mine(1), 5]] }); bad(s, { type: 'setup', put: [[mine(0), 6], [mine(0), -1]] });
  s = R.apply(s, { type: 'setup', put: [[mine(0), 5]] }); assert.equal(s.seat, 1); assert.equal(s.pools[0], 16);
  s = R.apply(s, { type: 'setup', put: [[mine(1), 21]], all: true }); s = R.apply(s, { type: 'setup', put: [[mine(2), 5]] }); assert.equal(s.seat, 0);
  s = R.apply(s, { type: 'setup', put: [[mine(0), 16]], all: true }); assert.equal(s.seat, 2, 'seat 1 has nothing left to place');
  s = R.apply(s, { type: 'setup', put: [[mine(2), 16]], all: true }); assert.equal(s.phase, 'place'); assert.equal(s.seat, 0); assert.equal(s.pool, 4 + R.continentsOf(s, 0).reduce((n, c) => n + R.CONT[c].bonus, 0));
};
tests.rules['reinforcements'] = () => {
  const s = scene({ alaska: [0, 1] }); assert.equal(R.income(s, 0), 3); assert.equal(R.income(s, 1), 13 + 2 + 5 + 3 + 7 + 2);
  for (const r of R.CONT[5].regions) s.owner[r] = 0; assert.equal(R.income(s, 0), 3 + 2);
};
tests.rules['battles: pairs, ties, limits'] = () => {
  assert.deepEqual(R.compare([1, 6, 4], [5, 2]), { attacker: 0, defender: 2 }); assert.deepEqual(R.compare([6, 1, 1], [6]), { attacker: 1, defender: 0 });
  assert.deepEqual(R.compare([5, 3], [5, 2]), { attacker: 1, defender: 1 }); assert.deepEqual(R.compare([4], [3, 4]), { attacker: 1, defender: 0 });
  const s = scene({ alaska: [0, 5], arctic: [1, 3] });
  let t = R.apply(s, fight('alaska', 'arctic', 4, '641-52')); assert.equal(t.armies[id('alaska')], 5); assert.equal(t.armies[id('arctic')], 1); assert.equal(t.phase, 'attack');
  bad(s, fight('alaska', 'arctic', 5, '641-52'), /not a legal attack/); bad(s, fight('alaska', 'arctic', 4, '64-52'), /wheels/); bad(s, fight('alaska', 'arctic', 4, '641-5'), /wheels/);
  bad(s, fight('alaska', 'west', 4, '641-5'), /neighbors/); bad(s, fight('alaska', 'arctic', 4, '641-72'), /unreadable/); bad(scene({ alaska: [0, 5], arctic: [0, 3] }), fight('alaska', 'arctic', 4, '641-52'));
  bad(s, fight('alaska', 'arctic', 4, '641-52 641-5 641-1'), /already over/);
  t = R.apply(s, fight('alaska', 'arctic', 2, '11-66')); assert.equal(t.armies[id('alaska')], 3); bad(s, fight('alaska', 'arctic', 2, '11-66 1-6'), /already over/); // never loses more than was risked
  // taking it: the winners of the last round move in, more may follow, one stays
  t = R.apply(s, fight('alaska', 'arctic', 4, '641-52 641-5')); assert.equal(t.owner[id('arctic')], 0); assert.equal(t.phase, 'move'); assert.deepEqual([t.armies[id('alaska')], t.armies[id('arctic')], t.move.max], [2, 3, 1]);
  bad(t, { type: 'end' }); bad(t, { type: 'move', n: 2 }); t = R.apply(t, { type: 'move', n: 1 }); assert.deepEqual([t.armies[id('alaska')], t.armies[id('arctic')], t.phase], [1, 4, 'attack']);
  t = R.apply(scene({ alaska: [0, 2] }), fight('alaska', 'arctic', 1, '6-5')); assert.equal(t.phase, 'attack', 'nobody left to follow, so no question'); assert.equal(t.armies[id('alaska')], 1);
};
tests.rules['odds are exact'] = () => {
  assert.deepEqual(R.CHANCE[3][2].map((x) => Math.round(x * 7776)), [2275, 2611, 2890]); assert.equal(Math.round(R.CHANCE[1][1][1] * 36), 15);
  assert.equal(R.odds(0, 3).win, 0); assert.equal(R.odds(3, 0).win, 1); assert(Math.abs(R.odds(3, 1).win - 0.9164) < 1e-4); assert(R.odds(2000, 1800).win > 0.9);
  const random = Core.rng(5), pick = () => 1 + Math.floor(random() * 6); // and agree with real battles
  for (const [a, d] of [[4, 3], [7, 8], [12, 9]]) {
    let wins = 0, left = 0; const n = 20000;
    for (let i = 0; i < n; i++) { let x = a, y = d; for (const round of R.drawBattle(a, d, pick).split(' ')) { const [p, q] = round.split('-').map((t) => [...t].map(Number)), l = R.compare(p, q); x -= l.attacker; y -= l.defender; } if (!y) { wins++; left += x; } }
    const o = R.odds(a, d); assert(Math.abs(wins / n - o.win) < 0.015, `${a} against ${d}`); assert(Math.abs(left / wins - o.left) < 0.1);
  }
};
tests.rules['a huge battle fits in one action and can be continued'] = () => {
  let s = scene({ alaska: [0, 900], arctic: [1, 800] }), n = 0; const random = Core.rng(2), pick = () => 1 + Math.floor(random() * 6);
  while (s.phase === 'attack' && s.armies[id('alaska')] > 1) { const a = fight('alaska', 'arctic', s.armies[id('alaska')] - 1, R.drawBattle(s.armies[id('alaska')] - 1, s.armies[id('arctic')], pick)); assert(JSON.stringify(a).length < 4000); s = R.apply(s, a); n++; }
  assert(n > 1);
};
tests.rules['cards: sets and their worth'] = () => {
  assert.equal(R.setKind([0, 3, 6]), 0); assert.equal(R.setKind([0, 1, 2]), 3); assert.equal(R.setKind([0, 3, 1]), null); assert.equal(R.setKind([0, 3, 42]), 0); assert.equal(R.setKind([0, 1, 43]), 3); assert.equal(R.setKind([5, 42, 43]), 3); assert.equal(R.setKind([0, 0, 0]), null);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(R.rising), [4, 6, 8, 10, 12, 15, 20, 25]);
  for (let i = 0; i < 300; i++) { const s = make(3); s.hands[0] = Core.shuffle(Array.from({ length: 44 }, (_, k) => k), Core.rng(i)).slice(0, 5); assert(R.findSets(s, 0).length, 'five cards always hold a set'); }
  let s = scene({ alaska: [0, 1], rockies: [0, 1] }, 3, {}, { phase: 'place', pool: 3, hands: [[0, 3, 6, 9, 4], [], []] }); // alaska and rockies are cards 0 and 3
  bad(s, { type: 'place', put: [[0, 3]] }, /trade a set/); bad(s, { type: 'trade', cards: [0, 3, 4], bonus: 0 }); bad(s, { type: 'trade', cards: [0, 3, 6] }, /choose where/); bad(s, { type: 'trade', cards: [0, 3, 6], bonus: 6 });
  s = R.apply(s, { type: 'trade', cards: [0, 3, 6], bonus: 3 }); assert.deepEqual([s.pool, s.armies[3], s.hands[0], s.discard], [7, 3, [9, 4], [0, 3, 6]]);
  s = copy(s); s.hands[0] = [9, 0, 3]; s = R.apply(s, { type: 'trade', cards: [9, 0, 3] }); assert.equal(s.pool, 13, 'the second set is worth 6, without another bonus');
  const f = scene({ alaska: [0, 1] }, 3, { sets: 'fixed' }); assert.deepEqual([[1, 4, 7], [2, 5, 8], [6, 7, 8], [6, 9, 12]].map((c) => R.setValue(f, c)), [6, 8, 10, 4]);
};
tests.rules['a card for a turn with a conquest'] = () => {
  const s = scene({ alaska: [0, 5], greenland: [2, 1] }); let t = R.apply(s, { type: 'end' }); assert.equal(t.hands[0].length, 0); assert.equal(t.seat, 1); assert.equal(t.phase, 'place');
  t = R.apply(R.apply(R.apply(s, fight('alaska', 'arctic', 3, '641-5')), { type: 'move', n: 0 }), { type: 'end' }); assert.deepEqual(t.hands[0], [s.deck.at(-1)]); assert.equal(t.deck.length, 43);
  const e = Object.assign(copy(s), { deck: [], discard: [1, 2, 3], took: true }); t = R.apply(e, { type: 'end' }); assert.equal(t.deck.length + t.hands[0].length, 3); assert.deepEqual(t.discard, []);
};
tests.rules['beating a player'] = () => {
  let s = scene({ alaska: [0, 5], arctic: [2, 1] }, 3, {}, { hands: [[1, 2], [], [4, 5, 7, 8, 9]] });
  s = R.apply(s, fight('alaska', 'arctic', 4, '641-5')); assert(s.out[2]); assert.equal(s.hands[0].length, 7); assert.equal(s.hands[2].length, 0); assert.equal(s.phase, 'move');
  s = R.apply(s, { type: 'move', n: 1 }); assert.equal(s.phase, 'place'); assert(R.mustTrade(s)); bad(s, { type: 'place', put: [] });
  const set = R.findSets(s, 0)[0]; s = R.apply(s, { type: 'trade', cards: set.cards, ...(set.mine.length && { bonus: set.mine[0] }) }); assert.equal(s.hands[0].length, 4); assert(!R.mustTrade(s));
  if (R.findSets(s, 0).length) bad(s, { type: 'trade', cards: R.findSets(s, 0)[0].cards }, /no trading/);
  s = R.apply(s, { type: 'place', put: [[id('alaska'), s.pool]] }); assert.equal(s.phase, 'attack'); s = R.apply(s, { type: 'end' }); assert.equal(s.seat, 1);
  s = R.apply(Object.assign(copy(s), { phase: 'attack' }), { type: 'end' }); assert.equal(s.seat, 0, 'a beaten player is passed over'); assert.equal(s.round, 2);
  s = scene({ alaska: [0, 5], arctic: [2, 1] }, 3, {}, { hands: [[1], [], [4, 5, 7, 8]] }); s = R.apply(R.apply(s, fight('alaska', 'arctic', 4, '641-5')), { type: 'move', n: 0 }); assert.equal(s.phase, 'attack', 'five cards may wait until the next turn');
};
tests.rules['moving at the end of a turn'] = () => {
  const land = { alaska: [0, 6], rockies: [0, 1], west: [0, 1], japan: [0, 1] }; const s = scene(land), go = (from, to, n) => ({ type: 'end', from: id(from), to: id(to), n });
  assert.deepEqual(R.path(s, id('alaska'), id('west')).map((r) => R.IDS[r]), ['alaska', 'rockies', 'west']);
  const t = R.apply(s, go('alaska', 'west', 5)); assert.equal(t.armies[id('west')], 6); assert.equal(t.seat, 1);
  bad(s, go('alaska', 'west', 6)); bad(s, go('alaska', 'japan', 2), /no way/); bad(scene(land, 3, { fortify: 'neighbors' }), go('alaska', 'west', 2), /no way/); R.apply(scene(land, 3, { fortify: 'neighbors' }), go('alaska', 'rockies', 2));
};
tests.rules['every way to win'] = () => {
  const almost = Object.fromEntries(R.IDS.map((r) => [r, [0, 2]])), last = { ...almost, arctic: [1, 1] }, hit = fight('alaska', 'arctic', 1, '6-1');
  let s = R.apply(scene(last, 2), hit); assert.deepEqual([s.winners, s.why, R.turn(s)], [[0], 'world', null]); bad(s, { type: 'end' }, /over/);
  s = R.apply(scene({ ...last, japan: [2, 3] }, 2), hit); assert.deepEqual(s.winners, [0], 'the neutral army does not have to be beaten');
  s = R.apply(scene({ ...last, japan: [2, 3] }, 3), hit); assert.equal(s.winners, null);
  const some = (n) => Object.fromEntries([...R.IDS.filter((r) => r !== 'arctic').slice(0, n).map((r) => [r, [0, 3]]), ['arctic', [1, 1]]]), hit2 = fight('alaska', 'arctic', 2, '66-1');
  s = R.apply(scene(some(23), 3, { goal: 'short' }), hit2); assert.equal(s.why, 'short'); assert.equal(R.apply(scene(some(22), 3, { goal: 'short' }), hit2).winners, null);
  const mission = (m, map, a = hit2) => R.apply(scene(map, 3, { goal: 'missions' }, { missions: [m, { type: 'defeat', seat: 2 }, { type: 'regions', n: 24 }] }), a);
  assert.equal(mission({ type: 'regions', n: 24 }, some(23)).why, 'mission'); assert.equal(mission({ type: 'spread', n: 18 }, some(18)).why, 'mission'); assert.equal(mission({ type: 'spread', n: 18 }, some(15)).winners, null);
  const conts = Object.fromEntries([0, 3].flatMap((c) => R.CONT[c].regions).map((r) => [R.IDS[r], [0, 3]]));
  assert.equal(mission({ type: 'continents', list: [0, 3], extra: 0 }, { ...conts, arctic: [1, 1] }).why, 'mission'); assert.equal(mission({ type: 'continents', list: [0, 3], extra: 1 }, { ...conts, arctic: [1, 1] }).winners, null);
  assert.equal(mission({ type: 'defeat', seat: 2 }, { alaska: [0, 3], arctic: [2, 1] }).why, 'mission');
  assert.deepEqual(mission({ type: 'spread', n: 18 }, { alaska: [0, 3], arctic: [2, 1] }).missions[1], { type: 'regions', n: 24, was: 2 }, 'somebody else got there first');
  for (let seed = 0; seed < 200; seed++) make(2 + (seed % 5), { goal: 'missions' }, seed).missions.forEach((m, i) => assert(!(m.type === 'defeat' && m.seat === i)));
  s = scene({ alaska: [0, 9], greenland: [2, 5] }, 3, { rounds: 15 }, { round: 15, seat: 2 }); s = R.apply(s, { type: 'end' }); assert.deepEqual([s.winners, s.why], [[1], 'rounds']);
  assert.equal(R.apply(scene({ alaska: [0, 9] }, 3, { rounds: 15 }, { round: 15, seat: 1, out: [false, false, true] }), { type: 'end' }).why, 'rounds');
};
tests.map['regions that touch are exactly the land links'] = () => {
  const M = require('./map.js'), World = require('./world.js'), owners = new Map(), touch = new Map();
  assert.deepEqual(Object.keys(M.regions).sort(), R.IDS.slice().sort());
  for (const [name, { d }] of Object.entries(M.regions)) for (const part of d.split('M').slice(1)) {
    const n = part.match(/-?(?:\d+\.\d+|\d+|\.\d+)/g).map(Number), pts = [[n[0], n[1]]]; for (let i = 2; i < n.length; i += 2) { const [x, y] = pts.at(-1); pts.push([+(x + n[i]).toFixed(1), +(y + n[i + 1]).toFixed(1)]); }
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], key = [p, q].map(String).sort().join('|'); assert(p[0] >= 0 && p[0] <= M.width && p[1] >= 0 && p[1] <= M.height); if (!owners.has(key)) owners.set(key, new Set()); owners.get(key).add(name); });
  }
  for (const [key, set] of owners) if (set.size > 1) { const name = [...set].sort().join('-'), [a, b] = key.split('|').map((t) => t.split(',').map(Number)); touch.set(name, (touch.get(name) || 0) + Math.hypot(a[0] - b[0], a[1] - b[1])); }
  const sea = new Set(World.SEA.map((l) => l.slice().sort().join('-'))), land = new Set(); R.IDS.forEach((a, i) => R.NEAR[i].forEach((j) => { const k = [a, R.IDS[j]].sort().join('-'); if (!sea.has(k)) land.add(k); }));
  const extra = [...touch.keys()].filter((k) => !land.has(k)), missing = [...land].filter((k) => !touch.has(k)); assert.deepEqual({ extra, missing }, { extra: [], missing: [] }); return `${land.size} land borders, ${sea.size} sea routes`;
};
const AI = require('./ai.js');
const game = async (levels, seed, options = {}, checked = false, round = seed) => {
  const random = Core.rng(seed * 17 + 3), pick = () => 1 + Math.floor(random() * 6), choose = (s, seat) => AI.choose(s, seat, { level: levels[seat], pick, random });
  if (checked) return (await playout({ rules: R, setup: { players: players(levels.length), options, round }, seed, choose, check: sane })).state;
  let s = make(levels.length, options, seed, round), n = 0; while (!s.winners) { assert(++n < 20000, 'the game does not end'); s = R.apply(s, await choose(s, s.seat)); } return s;
};
const sane = (s) => { assert(s.armies.every((n) => n >= 1), 'an empty region'); assert.equal(s.deck.length + s.discard.length + s.hands.flat().length, 44, 'a card is missing'); s.out.forEach((o, i) => assert.equal(o, !s.owner.includes(i))); };
/** How often `a` wins, seats taking turns, as a multiple of a fair share. */
const share = async (a, b, n, seats, options) => { let wins = 0; for (let g = 0; g < n; g++) { const levels = Array(seats).fill(b); levels[g % seats] = a; const s = await game(levels, 5000 + g * 3, options, false, Math.floor(g / seats)); if (s.winners.some((w) => levels[w] === a)) wins++; } return (wins / n) * seats; };
tests.computer['complete games follow the rules and always end'] = async () => {
  const goals = ['world', 'short', 'missions'], levels = ['easy', 'medium', 'hard'], rounds = []; let n = 0;
  for (let seats = 2; seats <= 6; seats++) for (const goal of goals) for (const sets of ['rising', 'fixed']) for (const limit of ['0', '15']) { const s = await game(Array.from({ length: seats }, (_, i) => levels[(i + n) % 3]), n, { goal, sets, rounds: limit, fortify: n % 3 ? 'connected' : 'neighbors' }, true); n++; rounds.push(s.round); if (limit === '15') assert(s.round <= 15); }
  for (const level of levels) for (const sets of ['rising', 'fixed']) for (let seed = 0; seed < 8; seed++) { const s = await game(Array(2 + (seed % 5)).fill(level), seed, { sets }); n++; rounds.push(s.round); }
  rounds.sort((a, b) => a - b); return `${n} games, usually ${rounds[n >> 1]} rounds, longest ${rounds.at(-1)}`;
};
tests.computer['hard beats medium, medium beats easy'] = async () => {
  const out = [];
  for (const [a, b] of [['medium', 'easy'], ['hard', 'medium']]) { const two = (await share(a, b, 120, 2)) / 2, four = await share(a, b, 160, 4); assert(two > 0.62, `${a} wins only ${two} of the games against ${b}`); assert(four > 1.25, `${a} among three ${b} wins ${four} times a fair share`); out.push(`${a} beats ${b} in ${Math.round(two * 100)}% of duels and wins ${four.toFixed(1)} times its fair share against three`); }
  return out.join('; ');
};
tests.computer['computers finish their secret missions'] = async () => { const why = {}; for (let g = 0; g < 60; g++) { const s = await game(['hard', 'medium', 'hard', 'medium'], g, { goal: 'missions' }); why[s.why] = (why[s.why] || 0) + 1; } assert(why.mission > 45); return JSON.stringify(why); };

(async () => {
  const t0 = Date.now(), limit = setTimeout(() => { console.error('Timed out'); process.exit(1); }, 170000); limit.unref();
  for (const [group, list] of Object.entries(tests)) if (!part || part === group) for (const [name, run] of Object.entries(list)) { const t = Date.now(), note = await run(); console.log(`ok  ${name}${note ? ': ' + note : ''}  (${((Date.now() - t) / 1000).toFixed(1)}s)`); }
  console.log(`All good in ${((Date.now() - t0) / 1000).toFixed(0)} seconds.`);
})().catch((e) => { console.error(e); process.exit(1); });
