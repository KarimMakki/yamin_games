// node snakes-and-ladders/test.js : rules, edge cases and complete games
const assert = require('assert');
const { playout, players } = require('../tools/playout.js'), { rng } = require('../shared/core.js'), rules = require('./rules.js');
const start = (options, at, round) => ({ ...rules.create({ players: players(2), options, round }), ...(at && { at }) });
const spin = (state, value) => rules.apply(state, { type: 'spin', value }), move = (state) => rules.apply(state, { type: 'move' });
const go = (state, value) => { const next = spin(state, value); return next.spun ? move(next) : next; };

// ladders, snakes, and only when you stop there
for (const [from, to] of Object.entries({ ...rules.LADDERS, ...rules.SNAKES })) assert.equal(go(start({}, [from - 1, 0]), 1).at[0], to);
assert(Object.entries(rules.LADDERS).every(([a, b]) => b > a) && Object.entries(rules.SNAKES).every(([a, b]) => b < a));
const ends = [...Object.entries(rules.LADDERS), ...Object.entries(rules.SNAKES)].flat().map(Number);
assert.equal(new Set(ends).size, 34, 'no two may share a square');
assert.deepEqual(go(start({}), 5), { ...start({}), at: [5, 0], seat: 1 });
// a spin waits for the move, and nothing else is allowed until then; a number that is too much passes the turn at once
assert.deepEqual(spin(start({}), 5), { ...start({}), spun: 5 });
assert.throws(() => spin(spin(start({}), 5), 5)); assert.throws(() => move(start({}))); assert.throws(() => rules.apply(start({}), { type: 'jump' }));
assert.deepEqual(spin(start({}, [97, 0]), 4), { ...start({}, [97, 0]), seat: 1 });
// finishing
assert.equal(go(start({}, [97, 0]), 4).at[0], 97); assert.equal(rules.turn(go(start({}, [97, 0]), 4)), 1);
assert.equal(rules.turn(go(start({}, [97, 0]), 3)), null);
assert.equal(go(start({}, [97, 0]), 1).at[0], 79);
assert.equal(rules.turn(go(start({ finish: 'any' }, [97, 0]), 6)), null);
assert.throws(() => go(start({}, [100, 0]), 1));
// a 6 spins again, only with the option, also when it was too much
assert.equal(go(start({}), 6).seat, 1); assert.equal(go(start({ sixAgain: true }), 6).seat, 0); assert.equal(go(start({ sixAgain: true }), 5).seat, 1);
assert.equal(go(start({ sixAgain: true }, [97, 0]), 6).seat, 0);
assert.equal(start({}, null, 3).seat, 1);
for (const bad of [0, 7, 1.5, '3', null]) assert.throws(() => go(start({}), bad));

(async () => {
  for (const finish of ['exact', 'any']) for (const sixAgain of [false, true]) {
    let spins = 0; const games = 150;
    for (let seed = 0; seed < games; seed++) {
      const random = rng(seed + 1000), n = 2 + (seed % 5);
      const { state, actions } = await playout({ rules, seed, setup: { players: players(n), options: { finish, sixAgain }, round: seed }, choose: (state) => (state.spun ? { type: 'move' } : { type: 'spin', value: 1 + Math.floor(random() * 6) }) });
      assert.equal(state.at.filter((a) => a === 100).length, 1); spins += actions.filter((a) => a.type === 'spin').length / n;
    }
    console.log(`ok  ${games} games, finish ${finish}, 6 again ${sixAgain}: about ${Math.round(spins / games)} rounds each`);
  }
})().catch((e) => { console.error(e); process.exit(1); });
