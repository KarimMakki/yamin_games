// node ludo/test.js : rules, edge cases, whole computer games, and proof that the three skills differ. The real page is tested by play-test.js.
const assert = require('assert');
const R = require('./rules.js'), AI = require('./ai.js'), W = require('./words.js'), { rng } = require('../shared/core.js'), { playout } = require('../tools/playout.js');
const SEATS = { 2: ['red', 'yellow'], 3: ['red', 'green', 'yellow'], 4: ['red', 'green', 'yellow', 'blue'] };
const setup = (n, options = {}, people = []) => ({ players: SEATS[n].map((color, id) => ({ id, color, name: color, kind: people.includes(id) ? 'human' : 'computer' })), options });
const spin = (value) => ({ type: 'spin', value }), move = (piece) => ({ type: 'move', piece });
const at = (n, pos, extra = {}, options, people) => ({ ...R.create(setup(n, options, people)), ...extra, pos });
const run = (s, ...actions) => actions.reduce(R.apply, s);
const Y = -1, H = 56;
let count = 0;
const test = (name, f) => { try { f(); count++; } catch (e) { e.message = `${name}: ${e.message}`; throw e; } };

test('path: 13 between starts, stars 8 on, shared squares line up', () => {
  const s = R.create(setup(4));
  assert.deepEqual([0, 1, 2, 3].map((i) => R.square(s, i, 0)), [0, 13, 26, 39]);
  assert.equal(R.square(s, 0, 13), R.square(s, 1, 0)); assert.equal(R.square(s, 3, 13), 0);
  assert.equal(R.square(s, 0, 50), 50); assert.equal(R.square(s, 0, 51), -1);
  assert.deepEqual(Array.from({ length: 52 }, (_, i) => i).filter(R.isSafe), [0, 8, 13, 21, 26, 34, 39, 47]);
});
test('a 6 is needed to come out, and lands on the start square', () => {
  const s = R.create(setup(2));
  assert.equal(run(s, spin(5)).seat, 1);
  const six = run(s, spin(6)); assert.equal(six.phase, 'move'); assert.equal(R.choices(six).length, 1); assert.equal(R.choices(six)[0].pieces.length, 4);
  const out = run(six, move(2)); assert.equal(out.pos[0][2], 0); assert.equal(out.seat, 0); assert.equal(out.again, 'six');
});
test('exact number to reach the center, which gives another spin', () => {
  const s = at(2, [[53, H, H, 0], [Y, Y, Y, Y]]);
  assert.deepEqual(R.legal(run(s, spin(4))), [3]); assert.deepEqual(R.legal(run(s, spin(3))), [0, 3]);
  const home = run(s, spin(3), move(0)); assert.equal(home.pos[0][0], H); assert.equal(home.again, 'home'); assert.equal(home.seat, 0);
});
test('no legal move passes the turn, except that a 6 still spins again', () => {
  const s = at(2, [[53, H, H, H], [Y, Y, Y, Y]]);
  assert.equal(run(s, spin(5)).seat, 1);
  const six = run(s, spin(6)); assert.deepEqual([six.seat, six.phase, six.again], [0, 'spin', 'six']);
});
test('third 6 in a row is not played; a different number in between starts the count again', () => {
  const s = at(2, [[1, 20, Y, Y], [Y, Y, Y, Y]]);
  const two = run(s, spin(6), move(0), spin(6), move(0)); assert.equal(two.sixes, 2);
  const three = run(two, spin(6)); assert.equal(three.seat, 1); assert.deepEqual(three.pos, two.pos); assert.equal(three.sixes, 0);
  const cap = at(2, [[1, 20, Y, Y], [47, Y, Y, Y]], { sixes: 2 }); // yellow 47 = square 21, a star: safe
  assert.equal(run(cap, spin(1), move(1)).again, null);
  const hit = at(2, [[1, 20, Y, Y], [48, Y, Y, Y]], { sixes: 2 }); // yellow 48 = square 22
  const after = run(hit, spin(2), move(1)); assert.equal(after.again, 'capture'); assert.equal(after.sixes, 0); assert.equal(after.seat, 0);
});
test('captures send every opponent on the square home, stacks too, and give one spin', () => {
  const s = at(3, [[1, Y, Y, Y], [46, 46, Y, Y], [33, Y, Y, Y]]); // all three on square 7
  assert.equal(R.square(s, 1, 46), 7); assert.equal(R.square(s, 2, 33), 7);
  const a = run(s, spin(6), move(0));
  assert.deepEqual(a.pos, [[7, Y, Y, Y], [Y, Y, Y, Y], [Y, Y, Y, Y]]); assert.equal(a.again, 'capture'); assert.deepEqual(a.caught, [3, 0, 0]); assert.deepEqual(a.bumped, [0, 2, 1]);
  assert.equal(run(a, spin(1), move(0)).seat, 1);
});
test('safe squares are shared: stars and every start square', () => {
  const star = at(2, [[5, Y, Y, Y], [34, Y, Y, Y]]); assert.equal(R.square(star, 1, 34), 8);
  const a = run(star, spin(3), move(0)); assert.deepEqual([a.pos[0][0], a.pos[1][0], a.seat], [8, 34, 1]);
  const start = at(2, [[Y, Y, Y, Y], [26, Y, Y, Y]]); assert.equal(R.square(start, 1, 26), 0);
  assert.equal(run(start, spin(6), move(0)).pos[1][0], 26);
});
test('pieces in different home columns never meet', () => {
  const s = at(2, [[51, Y, Y, Y], [52, Y, Y, Y]]); assert.equal(run(s, spin(1), move(0)).pos[1][0], 52);
});
test('blocks: cannot be passed or landed on, only when switched on, and never stop their owner', () => {
  const pos = [[1, Y, Y, Y], [31, 31, Y, Y]]; // yellow pair on square 5
  assert.deepEqual(R.legal(run(at(2, pos), spin(5))), [0]);
  const on = at(2, pos, {}, { blocks: true });
  assert.equal(R.problem(on, 0, 0, 4), 'block'); assert.equal(R.problem(on, 0, 0, 5), 'block'); assert.equal(R.problem(on, 0, 0, 3), null);
  assert.equal(run(on, spin(5)).seat, 1);
  const own = at(2, [[1, 3, 3, Y], [Y, Y, Y, Y]], {}, { blocks: true }); assert.equal(R.problem(own, 0, 0, 5), null);
  const shut = at(2, [[Y, Y, Y, Y], [26, 26, Y, Y]], {}, { blocks: true }); assert.equal(R.problem(shut, 0, 0, 6), 'block');
  const single = at(2, [[1, Y, Y, Y], [31, Y, Y, Y]], {}, { blocks: true }); assert.equal(run(single, spin(4), move(0)).again, 'capture');
});
test('illegal actions throw', () => {
  const s = R.create(setup(2));
  for (const a of [spin(0), spin(7), spin(2.5), spin('6'), move(0), { type: 'more', go: true }, { type: 'x' }]) assert.throws(() => R.apply(s, a));
  const m = run(at(2, [[1, Y, Y, Y], [Y, Y, Y, Y]]), spin(3)); for (const a of [move(1), move(9), spin(3)]) assert.throws(() => R.apply(m, a));
});
test('two players: the winner ends the game', () => {
  const s = run(at(2, [[H, H, H, 50], [3, Y, Y, Y]]), spin(6), move(3)); assert.equal(R.turn(s), null); assert.deepEqual(s.places, [0, 1]);
});
test('playing on for the other places', () => {
  const last = [H, H, H, 55], far = [3, 3, 3, 3];
  let s = run(at(4, [last, far, last, far], {}, {}, [1, 2]), spin(1), move(3));
  assert.equal(s.phase, 'more'); assert.equal(R.turn(s), 1, 'a person is asked, not the computer that won');
  assert.equal(R.turn(run(s, { type: 'more', go: false })), null);
  s = run(s, { type: 'more', go: true }); assert.equal(s.seat, 1); s = run(s, spin(1), move(0), spin(1), move(3));
  assert.deepEqual(s.places, [0, 2]); assert.equal(s.phase, 'spin'); assert.equal(s.seat, 3); // one person still racing: carry on
  s = run(s, spin(1), move(0)); assert.equal(s.seat, 1, 'finished players are skipped');
  const solo = { ...at(4, [[H, H, H, H], last, far, far], {}, {}, [1]), seat: 1, places: [0] };
  const done = run(solo, spin(1), move(3)); assert.equal(done.phase, 'more', 'only computers left: ask again');
  const bots = run(at(3, [last, far, far]), spin(1), move(3)); assert.equal(R.turn(bots), null);
});
test('starting player rotates in rematches', () => { assert.equal(R.create({ ...setup(3), round: 4 }).seat, 1); });
test('chance of being hit counts extra spins after a 6', () => {
  const near = (x, y) => assert(Math.abs(x - y) < 1e-9, `${x} is not ${y}`);
  near(AI.hitChance([3], 0), 1 / 6 + 1 / 36 + 1 / 216); // 3, or 6 with another piece and then 3, or 6 6 3
  near(AI.hitChance([6], 0), 1 / 6); near(AI.hitChance([8], 0), 1 / 36 + 1 / 216); // 6 2, or 6 6 2
  near(AI.hitChance([], 4), 1 / 36 + 1 / 216); near(AI.hitChance([], 0), 0); near(AI.hitChance([17], 0), 1 / 216);
});
test('hard steps off a dangerous square instead of running ahead', () => {
  // red on 20 has yellow 2 behind it; red on 40 is alone. Moving 1 brings the first to the star on 21.
  const s = run(at(2, [[20, 40, Y, Y], [44, Y, Y, Y]]), spin(1)); assert.equal(AI.choose(s, 'hard', rng(1)), 0);
});

const NAMES = ['Red', 'Green', 'Yellow', 'Blue'], tell = (s) => R.choices(s).map((c) => W.move(s, c, NAMES).text);
test('explanations say what happens', () => {
  const at3 = (pos, v, o) => tell(run(at(3, pos, {}, o), spin(v)));
  assert.deepEqual(at3([[1, Y, Y, Y], [46, 46, Y, Y], [Y, Y, Y, Y]], 6), ['Captures Green (2 pieces) and spins again', 'Comes out, safe on the start square']);
  assert.deepEqual(at3([[5, 20, Y, Y], [Y, Y, Y, Y], [43, Y, Y, Y]], 3), ['Safe here, on a star', 'Could be hit by Yellow']); // yellow on 17, red lands on 23
  assert.deepEqual(at3([[48, H, H, H], [Y, Y, Y, Y], [Y, Y, Y, Y]], 4), ['Safe for good in the home lane']); assert.deepEqual(at3([[53, 1, H, H], [Y, Y, Y, Y], [Y, Y, Y, Y]], 3), ['Gets home and spins again', 'Nobody is close enough to hit it']);
  assert.deepEqual(at3([[53, H, H, H], [Y, Y, Y, Y], [Y, Y, Y, Y]], 3), ['Wins the game!']); assert.deepEqual(at3([[3, 5, H, H], [Y, Y, Y, Y], [Y, Y, Y, Y]], 2, { blocks: true })[0], 'Makes a block that nobody can pass');
  assert.equal(W.hopes(at(2, [[Y, Y, Y, Y], [Y, Y, Y, Y]]), NAMES), 'You need a 6 to bring a piece out'); assert.equal(W.hopes(at(2, [[1, Y, Y, Y], [30, Y, Y, Y]]), ['Red', 'Yellow']), 'Hoping for a 3 to capture Yellow, or a 6 to bring a piece out');
});
test('"safe" is never followed by a capture, and "nobody" is really nobody', () => {
  const random = rng(5); let seen = 0;
  for (let g = 0; g < 12; g++) {
    let s = R.create(setup(4, g % 2 ? { blocks: true } : {}));
    while (R.turn(s) != null) {
      if (s.phase === 'spin') { W.hopes(s, NAMES); s = R.apply(s, spin(1 + Math.floor(random() * 6))); continue; }
      const c = R.choices(s)[Math.floor(random() * R.choices(s).length)], w = W.move(s, c, NAMES), me = s.seat, after = R.apply(s, move(c.pieces[0])), sq = R.square(after, me, c.to);
      assert(w.text.length < 75, w.text); assert(W.RULE[w.topic], w.topic); W.piece(s, me, c.pieces[0], NAMES); W.player(s, me);
      if (sq >= 0 && (['safe', 'lane'].includes(w.kind) || w.text.startsWith('Nobody'))) for (let o = 0; o < 4; o++) if (o !== me && !s.places.includes(o)) for (let v = 1; v <= 6; v++) for (const m of R.choices({ ...after, seat: o, phase: 'move', value: v })) { seen++; assert(!m.captures.some((x) => x.seat === me && after.pos[me][x.piece] === c.to), w.text); }
      s = after;
    }
  }
  assert(seen > 1000);
});

const invariants = (s) => s.pos.forEach((ps, seat) => ps.forEach((p) => {
  assert(p >= -1 && p <= 56); const sq = R.square(s, seat, p);
  if (sq >= 0 && !R.isSafe(sq)) assert.equal(R.enemies(s, seat, sq).length, 0, 'two colors on an open square');
}));
const play = async (levels, seed, options, people) => {
  const random = rng(seed + 1);
  return playout({ rules: R, seed, setup: { ...setup(levels.length, options, people), round: seed }, check: invariants,
    choose: (s, seat) => (s.phase === 'spin' ? spin(1 + Math.floor(random() * 6)) : s.phase === 'more' ? { type: 'more', go: true } : move(AI.choose(s, levels[seat], random))) });
};
// quick loop without the contract checks, for the skill comparison
const winner = (levels, seed, options) => {
  const random = rng(seed); let s = R.create({ ...setup(2, options), round: seed & 1 });
  while (R.turn(s) != null) s = R.apply(s, s.phase === 'spin' ? spin(1 + Math.floor(random() * 6)) : move(AI.choose(s, levels[s.seat], random)));
  return s.places[0];
};
const share = (a, b, options, games = 1200) => { let won = 0; for (let i = 0; i < games; i++) { const swap = (i >> 1) & 1; if (winner(swap ? [b, a] : [a, b], i, options) === swap) won++; } return won / games; };

(async () => {
  for (const n of [2, 3, 4]) for (const options of [{}, { pieces: 2 }, { blocks: true }]) for (let seed = 0; seed < 5; seed++) {
    const { state } = await play(['hard', 'medium', 'easy', 'hard'].slice(0, n), seed, options, [1]);
    assert.equal(state.places.length, n); assert.equal(new Set(state.places).size, n);
  }
  console.log(`ok  ${count} rule tests, 45 complete games`);
  for (const [name, options, least] of [['classic', {}, 0.62], ['blocks', { blocks: true }, 0.62], ['quick game', { pieces: 2 }, 0.53]]) {
    const hm = share('hard', 'medium', options), me = share('medium', 'easy', options);
    assert(hm > least && me > least, `${name}: hard-medium ${hm}, medium-easy ${me}`);
    console.log(`ok  ${name}: hard beats medium ${(hm * 100).toFixed(0)}%, medium beats easy ${(me * 100).toFixed(0)}% of 1200 games`);
  }
})().catch((e) => { console.error(e); process.exit(1); });
