// node chinese-checkers/test.js [rules|games|skill]     rules, edge cases, whole computer games, and proof that the three skills differ
const assert = require('assert'), { playout } = require('../tools/playout.js'), { rng } = require('../shared/core.js');
const R = require('./rules.js'), Ai = require('./ai.js');
const people = (n, kind = 'computer') => R.SEATS[n].map((color, id) => ({ id, color, name: color, kind }));
const start = (n, extra = {}, kind) => R.create({ players: people(n, kind), ...extra });
const move = (...path) => ({ type: 'move', path });
const at = (q, r) => R.HOLES.findIndex((h) => h.q === q && h.r === r);
/** A state with marbles exactly where we want them; missing ones wait in quiet corners. */
const lay = (n, lists, extra = {}, kind) => {
  const s = { ...start(n, {}, kind), ...extra }, used = new Set(lists.flat()), targets = new Set(s.home.map(R.opposite));
  const spare = R.HOLES.map((_, i) => i).filter((i) => !used.has(i) && !targets.has(R.HOLES[i].point) && !s.home.includes(R.HOLES[i].point));
  s.at = s.home.map((_, k) => { const l = (lists[k] || []).slice(); while (l.length < 10) l.push(spare.pop()); return l; });
  return s;
};

const rules = () => {
  assert.equal(R.HOLES.length, 121); assert.deepEqual(R.POINTS.map((p) => p.length), Array(6).fill(10));
  assert.equal(new Set(R.TURNED).size, 121); R.POINTS.forEach((p, i) => p.forEach((h) => assert.equal(R.HOLES[R.TURNED[h]].point, (i + 1) % 6)));
  R.HOLES.forEach((_, h) => R.NEXT[h].forEach((n, d) => n >= 0 && assert.equal(R.NEXT[n][(d + 3) % 6], h)));
  // seats: blue at the bottom, red at the top, clockwise order, opposite pairs for four
  assert.deepEqual(start(2).home, [3, 0]); assert.deepEqual(start(6).home, [3, 4, 5, 0, 1, 2]); assert.deepEqual(start(3).home, [3, 5, 1]); assert.deepEqual(start(4).home, [3, 4, 0, 1]);
  assert.equal(start(3, { round: 4 }).seat, 1);
  // the opening: 7 marbles can move (4 step, 3 hop), 14 moves in all, the same for everyone
  for (const n of [2, 3, 4, 6]) { const s = start(n); s.home.forEach((_, k) => { const m = R.moves(s, k); assert.equal(m.size, 7); assert.equal([...m.values()].reduce((a, p) => a + p.size, 0), 14); }); }

  // chains: change direction, any length, over any color, never over nothing, never mixed with a step
  const c = lay(2, [[at(0, 0), at(1, 0), at(4, -1)], [at(2, 1), at(1, 2)]]), b = R.board(c), paths = R.reach(b, at(0, 0));
  assert.deepEqual(paths.get(at(2, 0)), [at(0, 0), at(2, 0)]); assert.deepEqual(paths.get(at(2, 2)), [at(0, 0), at(2, 0), at(2, 2)]); assert.deepEqual(paths.get(at(0, 2)), [at(0, 0), at(2, 0), at(2, 2), at(0, 2)]);
  assert(paths.has(at(0, 1)) && !paths.has(at(3, 0)) && !paths.has(at(0, 0)));
  const long = R.apply(c, move(at(0, 0), at(2, 0), at(2, 2), at(0, 2))); assert(long.at[0].includes(at(0, 2)) && !long.at[0].includes(at(0, 0))); assert.equal(long.seat, 1); assert.deepEqual(long.last, { seat: 0, path: [at(0, 0), at(2, 0), at(2, 2), at(0, 2)] });
  for (const bad of [move(at(0, 0)), move(at(0, 0), at(0, 0)), move(at(0, 0), at(1, 0)), move(at(0, 0), at(3, 0)), move(at(0, 0), at(0, 2)), move(at(0, 0), at(2, 0), at(2, 1)), move(at(0, 0), at(2, 0), at(3, 0)), move(at(0, 0), at(0, 1), at(0, 2)),
    move(at(0, 0), at(2, 0), at(0, 0)), move(at(2, 1), at(3, 1)), move(at(-1, 0), at(-2, 0)), move(at(0, 0), 500), move('a', 'b'), { type: 'move' }, { type: 'on', play: true }, { type: 'x' }]) assert.throws(() => R.apply(c, bad), JSON.stringify(bad));
  // a marble cannot hop over the hole it just left
  const ring = lay(2, [[at(0, 0), at(1, 0)]]); assert(!R.reach(R.board(ring), at(0, 0)).has(at(-2, 0)));

  // winning: ten of your own, or full with a rival's marble left behind, but not when none is yours
  const goal = R.POINTS[0], front = goal.find((h) => R.NEXT[h].some((n) => n >= 0 && R.HOLES[n].point === -1)), door = R.NEXT[front].find((n) => n >= 0 && R.HOLES[n].point === -1);
  const nine = goal.filter((h) => h !== front);
  const w = R.apply(lay(2, [[...nine, door], []]), move(door, front)); assert.deepEqual([w.over, w.places, R.turn(w)], [true, [0, 1], null]); assert.throws(() => R.apply(w, move(front, door)));
  const mixed = R.apply(lay(2, [[...nine.slice(1), door], [nine[0]]]), move(door, front)); assert.deepEqual([mixed.over, mixed.places[0]], [true, 0]);
  const given = R.apply(lay(2, [nine, [door]], { seat: 1 }), move(door, front)); assert.equal(given.places[0], 0, 'filling a rival\'s point yourself makes them win');
  assert.equal(R.finished(start(2), 0), false);

  // after a win people choose whether to play on; with only computers left over, they just do
  const three = (kind) => R.apply(lay(3, [[...nine, door], [], []], {}, kind), move(door, front));
  const q = three('human'); assert.deepEqual([q.places, q.asking, R.turn(q), q.over], [[0], 1, 1, false]); assert.throws(() => R.apply(q, move(1, 2))); assert.throws(() => R.apply(q, { type: 'on' }));
  assert.equal(R.apply(q, { type: 'on', play: false }).over, true); const on = R.apply(q, { type: 'on', play: true }); assert.deepEqual([on.asking, on.seat, on.over], [null, 1, false]);
  assert.deepEqual([three('computer').asking, three('computer').seat], [null, 1]);
  const lone = lay(3, [[...nine, door], [], []]); lone.people = [true, false, false]; assert.equal(R.apply(lone, move(door, front)).asking, 0, 'the winner decides when only computers are left');

  // no legal move: skipped, and the state says who
  const tip = R.POINTS[5].find((h) => R.NEXT[h].filter((n) => n >= 0).length === 2), two = R.NEXT[tip].filter((n) => n >= 0), more = two.map((n) => R.NEXT[n][R.NEXT[tip].indexOf(n)]);
  const stuck = lay(3, [[at(0, 0)], [tip], [...two, ...more]]); stuck.at[1] = Array(10).fill(tip); // all of purple in one locked hole: enough to test skipping
  const after = R.apply(stuck, move(at(0, 0), at(0, -1))); assert.deepEqual([after.skipped, after.seat], [[1], 2]);
  // a marble locked in behind a finished rival counts as home, so nobody is left racing forever
  const lock = lay(6, [R.POINTS[0].slice(1), [], [], [R.POINTS[0][0], ...R.POINTS[3].slice(1)]], { places: [0] }); assert.equal(R.finished(lock, 3), true); assert.equal(R.finished({ ...lock, places: [] }, 3), false);
  // actions stay small
  assert(JSON.stringify(move(...R.HOLES.map((_, i) => i))).length < 4000);
  return 'rules and edge cases';
};

/** Whole games to the last place, through the engine's contract checks. */
const games = async () => {
  let n = 0;
  for (const count of [2, 3, 4, 6]) for (const level of ['easy', 'medium', 'hard']) for (let seed = 1; seed <= (level === 'hard' ? 2 : 5); seed++) {
    const random = rng(seed * 31 + count); let marbles = 0;
    const { state } = await playout({ rules: R, setup: { players: people(count), round: seed }, seed, max: count * 90, choose: (s, seat) => Ai.think(s, seat, { level, random, slow: 1e9 }),
      check: (s) => { marbles = new Set(s.at.flat()).size; assert.equal(marbles, count * 10); } });
    assert.equal(new Set(state.places).size, count); n++;
  }
  return `${n} whole games, everybody home every time`;
};

/** Mixed tables: the better skill must win clearly more often than its share of the seats. */
const skill = async () => {
  const out = [];
  for (const [low, high] of [['easy', 'medium'], ['medium', 'hard']]) for (const [count, total] of [[2, high === 'hard' ? 10 : 30], [3, 30], [4, 30], [6, 40]]) {
    let wins = 0, share = 0;
    for (let i = 0; i < total; i++) {
      const random = rng(i + 100), level = people(count).map((_, s) => [low, high][(s + (i >> 1)) % 2]); let s = start(count, { round: i });
      while (!s.places.length) { s = R.apply(s, await Ai.think(s, s.seat, { level: level[s.seat], random, slow: 1e9 })); assert(s.turns < count * 90); }
      wins += level[s.places[0]] === high; share += level.filter((l) => l === high).length / count;
    }
    assert(wins / total > share / total + 0.12, `${high} won only ${wins} of ${total} against ${low} with ${count} players`); out.push(`${high} beats ${low} ${wins}/${total} (${count} players)`);
  }
  return out.join('\n    ');
};
(async () => {
  const t = Date.now(), parts = { rules, games, skill }, only = process.argv[2];
  for (const [name, run] of Object.entries(parts)) if (!only || only === name) console.log('ok  ' + (await run()));
  console.log(`${((Date.now() - t) / 1000).toFixed(1)} s`);
})().catch((e) => { console.error(e); process.exit(1); });
