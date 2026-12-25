// node hnefatafl/test.js : rules, edge cases, whole computer games, and proof that the three skills differ.
const assert = require('assert'), rules = require('./rules.js');
const { playout, players } = require('../tools/playout.js');

/* ---------- rules ---------- */
const setup = (board = 11, side = 'king', round = 0) => ({ players: players(2), level: 'medium', options: { board, side }, round });
/** A position from a drawing; rows are separated by spaces. */
const pos = (rows, side) => { const board = rows.trim().split(/\s+/).join(''), size = Math.sqrt(board.length); assert(size === 7 || size === 11, 'bad drawing'); return { size, board, side, kingSeat: 0, seen: [side + board], last: null, moves: 0, over: null }; };
/** Square from its name, such as c4. */
const sq = (s, name) => (s.size - Number(name.slice(1))) * s.size + 'abcdefghijk'.indexOf(name[0]);
const move = (s, from, to) => rules.apply(s, { type: 'move', from: sq(s, from), to: sq(s, to) });
const at = (s, name) => s.board[sq(s, name)];
const illegal = (s, from, to, why) => assert.throws(() => move(s, from, to), why);
const tests = {
  'starting boards'() {
    for (const [size, a, d] of [[11, 24, 12], [7, 8, 4]]) {
      const s = rules.create(setup(size)), n = (p) => [...s.board].filter((x) => x === p).length;
      assert.deepEqual([s.board.length, n('a'), n('d'), n('k')], [size * size, a, d, 1]);
      assert.equal(s.board.indexOf('k'), rules.geo(size).throne); assert.equal([...s.board].reverse().join(''), s.board, 'symmetric');
      assert.equal(rules.turn(s), 1, 'attackers first');
    }
    assert.equal(rules.create(setup(7, 'king')).kingSeat, 0); assert.equal(rules.create(setup(7, 'attackers')).kingSeat, 1);
    assert.equal(rules.create(setup(7, 'king', 1)).kingSeat, 1, 'rematch swaps sides'); assert.equal(rules.create(setup(7, 'king', 2)).kingSeat, 0);
  },
  'sliding, blocking, throne and corners'() {
    const s = pos('a..d... ....... .k..... ....... ....... ....... d..a...', 'd'.replace('d', 'a'));
    illegal(s, 'd1', 'a1', /cannot/); illegal(s, 'd1', 'e2', /cannot/); illegal(s, 'd1', 'd7', /cannot/); illegal(s, 'd1', 'g1', /cannot/); illegal(s, 'b5', 'b6', /cannot/);
    illegal(s, 'd1', 'd4', /cannot/); assert.equal(at(move(s, 'd1', 'd5'), 'd5'), 'a', 'passes over the empty throne'); assert.equal(at(move(s, 'd1', 'f1'), 'f1'), 'a');
    const k = pos('....... ....... ....... .k.d... ....... ....... ...a.a.', 'd'); illegal(k, 'b4', 'd4', /cannot/);
    const k2 = pos('....... ....... ....... .k..... ...d... ....... ...a.a.', 'd'); assert.equal(at(move(k2, 'b4', 'd4'), 'd4'), 'k', 'the king may go home'); illegal(k2, 'd3', 'd4', /cannot/);
  },
  'capturing'() {
    let s = move(pos('....... .ad..a. ....... ...k... ....... ....... .......', 'a'), 'f6', 'd6'); assert.equal(at(s, 'c6'), '.'); assert.deepEqual(s.last.taken.length, 1);
    s = move(pos('....... .a.a... ....... ..dk... ....... ....... a......', 'd'), 'c4', 'c6'); assert.equal(at(s, 'c6'), 'd', 'moving between two enemies is safe');
    s = move(pos('....... ..a.... ..d.... ad..da. ....... ....k.. ..a....', 'a'), 'c1', 'c4'); assert.equal(s.last.taken.length, 2, 'two at once');
    s = move(pos('....... .ka.d.. ....... ....... ....... ....... a......', 'd'), 'e6', 'd6'); assert.equal(at(s, 'c6'), '.', 'the king helps as a partner');
    s = move(pos('....... ..ad... k...... ....... ....... ....... a......', 'd'), 'a5', 'b5'); assert.equal(s.last.taken.length, 0);
    s = move(pos('....... ..ad... .k..... ....... ....... ....... a......', 'd'), 'b5', 'b6'); assert.equal(at(s, 'c6'), '.', 'the king captures himself');
    s = move(pos('.d..... ....... ..a.... ...k... ....... ....... .......', 'a'), 'c5', 'c7'); assert.equal(at(s, 'b7'), '.', 'corner helps attackers');
    s = move(pos('.a..... ....... ..d.... ...k... ....... ....... a......', 'd'), 'c5', 'c7'); assert.equal(at(s, 'b7'), '.', 'corner helps defenders');
    s = move(pos('....... ....... ...d... ....... ....... .k..... a......', 'a').board.length && pos('....... ....... ...d... ....... ....... .k..... a......', 'a'), 'a1', 'a6'); assert.equal(s.last.taken.length, 0);
    s = move(pos('a...... ...d... ....... ....... ....... .k..... .......', 'a'), 'a7', 'd7'); assert.equal(s.last.taken.length, 0);
    s = move(pos('....... a...... ...d... ....... ....... .k..... .......', 'a'), 'a6', 'd6'); assert.equal(at(s, 'd5'), '.', 'the empty throne is an enemy of defenders');
    s = move(pos('....... a...... ...d... ...k... ....... ....... .......', 'a'), 'a6', 'd6'); assert.equal(at(s, 'd5'), 'd', 'but not while the king sits there');
    s = move(pos('....... d...... ...a... ....... ....... .k..... a......', 'd'), 'a6', 'd6'); assert.equal(at(s, 'd5'), '.', 'the empty throne is an enemy of attackers');
    s = move(pos('....... d...... ...a... ...k... ....... ....... a......', 'd'), 'a6', 'd6'); assert.equal(at(s, 'd5'), '.', 'the king on his throne helps capture');
  },
  'the unarmed king'() {
    const both = (rows, side, from, to) => [false, true].map((unarmed) => move({ ...pos(rows, side), unarmed }, from, to).last.taken.length);
    assert.deepEqual(both('....... .ka.d.. ....... ....... ....... ....... a......', 'd', 'e6', 'd6'), [1, 0], 'no partner');
    assert.deepEqual(both('....... ..ad... .k..... ....... ....... ....... a......', 'd', 'b5', 'b6'), [1, 0], 'does not capture himself');
    assert.deepEqual(both('.a..... ....... ..k.... ....... ....... ....... a......', 'd', 'c5', 'c7'), [1, 0], 'not with a corner either');
    assert.deepEqual(both('....... d...... ...a... ....... ....... .k..... a......', 'd', 'a6', 'd6'), [1, 1], 'defenders capture as before'); assert.deepEqual(both('....... d...... ...a... ...k... ....... ....... a......', 'd', 'a6', 'd6'), [1, 0], 'nor from his throne');
    for (const unarmed of [false, true]) { let s = move({ ...pos('....... .ak..a. ....... ....... ....... ....... ...d...', 'a'), unarmed }, 'f6', 'd6'); assert.equal(s.over.why, 'caught'); s = move({ ...pos('..k.... ....... ....... ....... ....... ....... ...a.d.', 'd'), unarmed }, 'c7', 'a7'); assert.equal(s.over.why, 'corner'); }
    const make = (options) => rules.create({ ...setup(), options }).unarmed; assert.equal(make({ board: 7, side: 'king', king: 'unarmed' }), true); assert.equal(make({ board: 7, side: 'king', king: 'armed' }), false); assert.equal(make({ board: 7, side: 'king' }), false, 'older saved games keep the old rule'); assert.equal(make({ board: 11, side: 'king', king: 'unarmed' }), false, 'small board only');
    const s = rules.create({ ...setup(), options: { board: 7, side: 'king', king: 'unarmed' } }); assert.equal(rules.apply(s, rules.legal(s).map(({ from, to }) => ({ type: 'move', from, to }))[0]).unarmed, true, 'kept from move to move');
  },
  'catching the king, large board'() {
    const E = ' ........... ', big = (...rows) => rows.join(' ');
    let s = pos(big(E, E, '...a.......', '..aka......', E, '...a.......', E, E, E, E, '.......d...'), 'a'); s = move(s, 'd6', 'd7'); assert.deepEqual(s.over, { winner: 'a', why: 'caught' });
    s = pos(big(E, E, '...a.......', '..ak.......', E, '...a.......', E, E, E, E, '.......d...'), 'a'); s = move(s, 'd6', 'd7'); assert.equal(s.over, null, 'three sides are not enough');
    s = pos(big(E, E, E, E, '.....a.....', '...ak......', '....a......', E, E, E, '.......d...'), 'a'); s = move(s, 'f7', 'e7'); assert.deepEqual(s.over, { winner: 'a', why: 'caught' }, 'three sides and the throne');
    s = pos(big('..aka......', E, '...a.......', E, E, E, E, E, E, E, '.......d...'), 'a'); s = move(s, 'd9', 'd10'); assert.equal(s.over, null, 'safe against the edge');
    s = pos(big(E, E, E, E, '.....a.....', '....aka....', E, '.....a.....', E, E, '.......d...'), 'a'); s = move(s, 'f4', 'f5'); assert.equal(s.over.why, 'caught', 'on the throne, four sides');
    s = pos(big(E, E, E, E, '.....a.....', '....akd....', E, '.....a.....', E, E, '...........'), 'a'); s = move(s, 'f4', 'f5'); assert.equal(s.over, null);
    s = pos(big(E, E, '...a.......', '..a.a......', '...a.......', E, E, '...k.......', E, E, '.......d...').replace('...a....... ........... ', '........... ...a....... '), 'd'); assert.equal(s.over, null);
    s = pos(big(E, E, '...a.......', '..a.a......', E, E, E, '...k.......', E, E, '.......da..'), 'd'); s = move(s, 'd4', 'd8'); assert.equal(s.over, null, 'walking in is safe'); s = move(s, 'i1', 'i2'); assert.equal(s.over, null);
  },
  'catching the king, small board'() {
    let s = move(pos('....... .ak..a. ....... ....... ....... ....... ...d...', 'a'), 'f6', 'd6'); assert.equal(s.over.why, 'caught', 'two sides');
    s = move(pos('....... .ak.... ....... ..a.... ....... ....... ...d...', 'a'), 'c4', 'c5'); assert.equal(s.over, null);
    s = move(pos('....... ....... .a.a... ..k.... ....... ..a.... ...d...', 'a'), 'b5', 'b4'); assert.equal(s.over, null, 'beside the throne two are not enough');
    s = move(pos('....... ....... .aa.... ..k.... ..a.... ....... ...d...', 'a'), 'b5', 'b4'); assert.equal(s.over.why, 'caught', 'beside the throne, three and the throne');
    s = move(pos('....... ....... ...a... ..ak... ...aa.. ....... ...d...', 'a'), 'e3', 'e4'); assert.equal(s.over.why, 'caught', 'on the throne, four');
    s = move(pos('....... ....... ....... ..ak... ....a.. ....... ...d...', 'a'), 'e3', 'e4'); assert.equal(s.over, null);
    s = move(pos('.k..... ....... ..a.... ....... ....... ....... ...d...', 'a'), 'c5', 'c7'); assert.equal(s.over.why, 'caught', 'an attacker and a corner');
    s = move(pos('....... ....... k...... ....... ....... ...a... ...d...', 'a'), 'd2', 'b2'); assert.equal(s.over, null);
    s = move(pos('....... a...... k...... .a..... ....... ....... ...d...', 'a'), 'b4', 'a4'); assert.equal(s.over.why, 'caught', 'along the edge');
  },
  'the king escapes'() {
    const s = pos('..k.... ....... ....... ....... ....... ....... ...a.d.', 'd'); assert.equal(rules.openRoads(s).length, 2);
    const e = move(s, 'c7', 'a7'); assert.deepEqual(e.over, { winner: 'd', why: 'corner' }); assert.equal(rules.turn(e), null); illegal(e, 'd1', 'd2', /over/);
  },
  'the closed ring'() {
    let s = move(pos('....... ..aa... .a..a.. .a.kda. ..a.a.. ....... ...a...', 'a'), 'd1', 'd2'); assert.equal(s.over.why, 'ring', 'diagonal links hold');
    s = move(pos('....... ..aa... .a..a.. .a.kda. ..a.a.. ....... d..a...', 'a'), 'd1', 'd2'); assert.equal(s.over, null, 'a defender outside');
    s = move(pos('....... ..aa... .a..a.. .a.kda. ..a.... ....... ...a...', 'a'), 'd1', 'd2'); assert.equal(s.over, null, 'a gap');
  },
  'no move left loses'() {
    const s = move(pos('....... ....... ....... .....d. ....... ..k.... .....a.', 'd').board && pos('....... ....... ....... ....... .....d. ....... k...d.a', 'd'.replace('d', 'd')), 'e1', 'e2'); assert.equal(s.over, null);
    const t = pos('..k.... ......d ......a ......d ....... ....... ....d..', 'd'); // capture nothing, but take away the last free step
    const u = move(t, 'e1', 'e5'); assert.equal(u.over, null, 'it can still step to f5');
    const v = move({ ...u, board: u.board, side: 'd', seen: [] }, 'e5', 'f5'); assert.deepEqual(v.over, { winner: 'd', why: 'stuck' });
  },
  'third repetition'() {
    let s = rules.create(setup(7)); const step = [['d7', 'e7'], ['d5', 'e5'], ['e7', 'd7'], ['e5', 'd5']];
    for (let i = 0; i < 7; i++) s = move(s, ...step[i % 4]);
    illegal(s, 'e5', 'd5', /third time/); assert(rules.movesFrom(s, sq(s, 'e5')).find((m) => m.to === sq(s, 'd5')).repeat); assert(!rules.legal(s).some((m) => m.from === sq(s, 'e5') && m.to === sq(s, 'd5')));
    s = move(s, 'e5', 'f5'); assert.equal(s.over, null);
  },
  'nonsense is refused'() {
    const s = rules.create(setup(7));
    for (const a of [{}, { type: 'move' }, { type: 'move', from: -1, to: 3 }, { type: 'move', from: 3, to: 900 }, { type: 'move', from: 0, to: 1 }, { type: 'pass' }, { type: 'move', from: 24, to: 25 }]) assert.throws(() => rules.apply(s, a));
  },
};
/* ---------- whole computer games ---------- */
const ai = require('./ai.js'), { rng } = require('../shared/core.js');
const FAIR = { easy: {}, medium: { ms: 1e9 }, hard: { ms: 1e9 } }; // counts positions instead of seconds, so a busy computer gives the same result
/** One game between two skills. Returns { winner: 'a' | 'd' | null, why, moves }; null when it takes too long. */
const game = async (board, levels, seed, max = 140, king = 'armed') => {
  const random = rng(seed); let s = rules.create({ ...setup(board), options: { board, side: 'king', king } });
  while (!s.over && s.moves < max) { const level = levels[s.side], m = await ai.think(s, { level, random, ...FAIR[level], ...(level === 'hard' ? { nodes: board === 7 ? 12000 : 40000 } : {}) }); s = rules.apply(s, { type: 'move', from: m.from, to: m.to }); }
  return { winner: s.over?.winner ?? null, why: s.over?.why, moves: s.moves };
};
/** Points for the better skill, playing each side equally often. An unfinished game counts half. */
const duel = async (board, strong, weak, pairs) => {
  const points = { a: 0, d: 0 };
  for (let i = 0; i < pairs; i++) for (const side of ['a', 'd']) { const { winner } = await game(board, { [side]: strong, [side === 'a' ? 'd' : 'a']: weak }, 40 + i); points[side] += winner === null ? 0.5 : winner === side ? 1 : 0; }
  const share = (points.a + points.d) / (2 * pairs); console.log(`    ${board}x${board} ${strong} against ${weak}: ${Math.round(share * 100)}% (as attackers ${points.a}, as the king ${points.d}, of ${pairs} each)`); return share;
};
const balance = async (board, level, n, king) => {
  const won = { a: 0, d: 0, none: 0 }; let moves = 0; for (let i = 0; i < n; i++) { const g = await game(board, { a: level, d: level }, 900 + i, 140, king); won[g.winner ?? 'none']++; moves += g.moves; }
  console.log(`    ${board}x${board} ${level} against itself${king ? `, ${king} king` : ''}: king ${won.d}, attackers ${won.a}${won.none ? `, unfinished after 140 moves ${won.none}` : ''} (${Math.round(moves / n)} moves on average)`);
};
const slow = {
  async 'complete games follow the engine\'s contract'() {
    for (const [board, n] of [[7, 12], [11, 3]]) for (let seed = 0; seed < n; seed++) {
      const random = rng(seed); const { state } = await playout({ rules, setup: setup(board, seed % 2 ? 'king' : 'attackers', seed), seed, max: 1500, choose: async (s) => { const m = await ai.think(s, { level: 'easy', random }); return { type: 'move', from: m.from, to: m.to }; },
        check: (s) => { const n = (c) => [...s.board].filter((x) => x === c).length; assert(n('k') === (s.over?.why === 'caught' ? 0 : 1)); assert.equal(s.seen.at(-1), s.side + s.board); if (!s.over) assert(rules.legal(s).length); } });
      assert(['corner', 'caught', 'ring', 'stuck'].includes(state.over.why));
    }
  },
  async 'the computer knows exactly the same captures as the rules'() {
    for (const king of ['armed', 'unarmed']) for (let seed = 0; seed < 60; seed++) {
      const random = rng(seed), brain = new ai.Brain(7); let s = rules.create({ ...setup(7), options: { board: 7, side: 'king', king } }); brain.unarmed = s.unarmed;
      while (!s.over && s.moves < 80) {
        const all = rules.legal(s), attacker = s.side === 'a'; brain.load(s.board); brain.marks(attacker); const n = brain.list(0, attacker, 0, true), quick = new Set(Array.from(brain.moves[0].slice(0, n), (m) => `${brain.cells[m & 255]}-${brain.cells[m >> 8]}`));
        for (const m of all) { const took = brain.go(brain.pad[m.from], brain.pad[m.to]); assert.equal(took >= 100 ? took - 99 : took, m.taken.length, 'same number taken'); brain.back(); if (m.taken.length) assert(quick.has(`${m.from}-${m.to}`), 'capture found'); else assert(!quick.has(`${m.from}-${m.to}`), 'no false capture'); }
        const caps = all.filter((m) => m.taken.length), m = (caps.length && random() < 0.5 ? caps : all)[Math.floor(random() * (caps.length && random() < 0.5 ? caps.length : all.length))] || all[0]; s = rules.apply(s, { type: 'move', from: m.from, to: m.to });
      }
    }
  },
  async 'complete games with an unarmed king'() {
    for (let seed = 0; seed < 6; seed++) { const random = rng(seed), { state } = await playout({ rules, setup: { ...setup(7, 'king', seed), options: { board: 7, side: 'king', king: 'unarmed' } }, seed, max: 1500, choose: async (s) => { const m = await ai.think(s, { level: 'medium', random }); return { type: 'move', from: m.from, to: m.to }; } }); assert(state.unarmed && state.over); }
  },
  async 'three different skills, from both sides'() {
    assert(await duel(7, 'medium', 'easy', 30) > 0.75); assert(await duel(7, 'hard', 'medium', 6) > 0.7);
    assert(await duel(11, 'medium', 'easy', 5) > 0.7); assert(await duel(11, 'hard', 'medium', 2) > 0.55);
  },
  async 'thinking stops when asked, and two questions never mix'() {
    const s = rules.create(setup(11)), pause = () => new Promise((r) => setTimeout(r, 0)), stop = new AbortController();
    const first = ai.think(s, { level: 'hard', breathe: pause, signal: stop.signal }); setTimeout(() => stop.abort(), 20); assert.equal(await first, null);
    const old = ai.think(s, { level: 'hard', ms: 400, breathe: pause }), fresh = ai.think(s, { level: 'hard', ms: 200, breathe: pause }); assert.equal(await old, null, 'the older question gives way'); const m = await fresh; rules.apply(s, { type: 'move', from: m.from, to: m.to });
  },
  async 'balance between equal computers (only measured)'() { for (const king of ['armed', 'unarmed']) { await balance(7, 'easy', 200, king); await balance(7, 'medium', 60, king); await balance(7, 'hard', 6, king); } await balance(11, 'easy', 20); await balance(11, 'medium', 10); },
};
module.exports = { setup, pos, sq, move, tests, game };
if (require.main === module) (async () => {
  for (const [name, run] of Object.entries({ ...tests, ...slow })) { const t = Date.now(); await run(); console.log('ok  ' + name + (Date.now() - t > 1000 ? ` (${((Date.now() - t) / 1000).toFixed(0)} s)` : '')); }
})().catch((e) => { console.error(e); process.exit(1); });
