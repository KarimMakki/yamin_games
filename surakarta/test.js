// node surakarta/test.js : the rules, whole games through the engine's contract, and the three computer skills. About 15 seconds, no browser.
const assert = require('assert');
const R = require('./rules.js'), AI = require('./ai.js'), { rng } = require('../shared/core.js'), { playout, players } = require('../tools/playout.js');
const at = R.at, put = (pieces, side = 0) => { const b = Array(R.CELLS).fill('.'); for (const [i, c] of pieces) b[i] = c; const board = b.join(''); return { board, side, turns: 0, quiet: 0, seen: { [board + side]: 1 }, last: null, over: null }; };
const takes = (s, from) => R.capturesFrom(s.board, from).map((m) => m.to).sort((x, y) => x - y), fails = (f, text) => assert.throws(f, text);

const parts = {
  rules() {
    // the start: twelve each, red at the bottom, 16 steps and nothing to capture
    const s = R.create({ players: players(2) }); assert.equal(s.board.length, 36); assert.equal(R.count(s.board, 0), 12); assert.equal(R.count(s.board, 1), 12); assert.equal(s.board.slice(24), 'a'.repeat(12)); assert.equal(R.turn(s), 0);
    assert.equal(R.moves(s).length, 16, 'the front row steps forward: the two at the ends to two crossings, the four between to three'); assert(!R.moves(s).some((m) => m.steps)); assert.equal(R.create({ players: players(2), round: 1 }).side, 1, 'a rematch lets the other one begin');
    // the two tracks: 24 crossings each, every crossing of a looped line once or twice, the corners and the rest of the edge on none or one
    R.TRACKS.forEach((t, k) => { assert.equal(t.length, 24); const lines = [k + 1, 4 - k]; t.forEach((c) => assert(lines.includes(R.row(c)) || lines.includes(R.col(c)))); for (let i = 0; i < 36; i++) assert.equal(t.filter((c) => c === i).length, lines.includes(R.row(i)) + lines.includes(R.col(i))); });
    for (const c of [0, 5, 30, 35]) assert(!R.TRACKS.some((t) => t.includes(c)), 'no loop reaches a corner');
    // stepping: one crossing, eight ways, only to empty ones
    { const s = put([[at(2, 2), 'a'], [at(2, 3), 'a'], [at(1, 1), 'b']]); assert.deepEqual(R.stepsFrom(s.board, at(2, 2)).map((m) => m.to).sort((x, y) => x - y), [at(1, 2), at(1, 3), at(2, 1), at(3, 1), at(3, 2), at(3, 3)]); assert.equal(R.stepsFrom(s.board, 0).length, 0);
      fails(() => R.apply(s, { from: at(2, 2), to: at(4, 2) }), /steps one/); fails(() => R.apply(s, { from: at(2, 2), to: at(2, 3) })); fails(() => R.apply(s, { from: at(1, 1), to: at(0, 0) }), /not your piece/); fails(() => R.apply(s, { from: 99, to: 0 })); fails(() => R.apply(s, { from: at(2, 2) }));
      const t = R.apply(s, { from: at(2, 2), to: at(1, 2) }); assert.equal(t.board[at(1, 2)], 'a'); assert.equal(t.board[at(2, 2)], '.'); assert.equal(t.side, 1); assert.equal(t.quiet, 1); assert.equal(t.last.take, null); assert.equal(s.board[at(2, 2)], 'a', 'apply must not change the old state'); }
    // capturing: along a line, around at least one loop, onto an enemy; nothing in the way
    { const s = put([[at(4, 2), 'a'], [at(2, 1), 'b']]), m = R.capturesFrom(s.board, at(4, 2)); assert.deepEqual(m.map((x) => x.to), [at(2, 1)]); assert.equal(m[0].track, 0); assert.equal(m[0].loops, 1); assert.equal(m[0].steps, 6);
      assert.deepEqual(R.path(m[0]).map((p) => (p.cell != null ? p.cell : 'loop' + p.loop)), [at(4, 2), at(4, 1), at(4, 0), 'loop3', at(5, 1), at(4, 1), at(3, 1), at(2, 1)]);
      const t = R.apply(s, { from: at(4, 2), to: at(2, 1) }); assert.equal(t.board[at(2, 1)], 'a'); assert.equal(R.count(t.board, 1), 0); assert.equal(t.quiet, 0); assert.deepEqual(t.over, { why: 'all', winner: 0 }); assert.equal(R.turn(t), null); assert.equal(t.last.take.track, 0); }
    { const s = put([[at(4, 2), 'a'], [at(2, 1), 'b'], [at(3, 1), 'b'], [at(0, 2), 'a'], [at(4, 4), 'a']]); assert.deepEqual(takes(s, at(4, 2)), [at(3, 1)], 'the first piece on the way is the one that is captured'); } // the two own pieces close the other ways round
    { const s = put([[at(4, 2), 'a'], [at(2, 1), 'b'], [at(4, 0), 'a'], [at(3, 4), 'a'], [at(0, 2), 'a']]); assert.deepEqual(takes(s, at(4, 2)), [], 'an own piece in the way stops the capture'); fails(() => R.apply(s, { from: at(4, 2), to: at(2, 1) }), /no way around/); }
    // no loop, no capture: straight along a line is not enough
    { const direct = put([[at(2, 0), 'a'], [at(2, 5), 'b'], [at(0, 3), 'a'], [at(5, 2), 'a'], [at(0, 2), 'a'], [at(5, 3), 'a']]); assert.deepEqual(takes(direct, at(2, 0)), [], 'along the line without a loop is no capture'); }
    // the piece's own crossing counts as empty, and the shortest of several ways is the one used
    { const s = put([[at(3, 3), 'a'], [at(2, 3), 'b']]), m = R.capturesFrom(s.board, at(3, 3)); assert.equal(m.length, 1); assert.equal(m[0].track, 1); assert.equal(m[0].steps, 6); assert(R.path(m[0]).filter((p) => p.cell === at(3, 3)).length === 2, 'the way must pass over where it started'); }
    // edge lines have no loops; corners are safe and harmless
    { const s = put([[0, 'a'], [5, 'b'], [35, 'a']], 1); assert.deepEqual(takes(s, 0), []); assert.deepEqual(takes(s, 5), []); assert.deepEqual(R.threats(s.board, 0), []); }
    { const s = put([[at(0, 1), 'a'], [at(1, 0), 'b']]); assert.deepEqual(takes(s, at(0, 1)), [at(1, 0)], 'a piece on the edge can still go round the loop that starts there'); assert.equal(R.capturesFrom(s.board, at(0, 1))[0].steps, 1); }
    // capturing is never forced
    { const s = put([[at(4, 2), 'a'], [at(2, 1), 'b'], [at(0, 0), 'b']]); assert(R.moves(s).some((m) => m.steps) && R.moves(s).some((m) => !m.steps)); assert.equal(R.apply(s, { from: at(4, 2), to: at(4, 3) }).side, 1); }
    // threats: what the other one could take right now
    { const s = put([[at(4, 2), 'a'], [at(2, 1), 'b'], [at(5, 5), 'a']]); assert.deepEqual(R.threats(s.board, 1), [at(2, 1)]); assert.deepEqual(R.threats(s.board, 0), [at(4, 2)]); }
    // the end: stuck, the same position three times, fifty quiet turns. More pieces wins, the same number is a draw.
    { const s = put([[0, 'a'], [1, 'b'], [6, 'b'], [7, 'b'], [35, 'b'], [20, 'b']], 1), t = R.apply(s, { from: 35, to: 34 }); assert.deepEqual(t.over, { why: 'stuck', winner: 1 }); }
    { let s = put([[0, 'a'], [35, 'b']]); const loop = [[0, 1], [35, 34], [1, 0], [34, 35]]; for (let n = 0; n < 8 && !s.over; n++) s = R.apply(s, { from: loop[n % 4][0], to: loop[n % 4][1] }); assert.deepEqual(s.over, { why: 'repeat', winner: null }); assert.equal(s.turns, 8); }
    { let s = put([[0, 'a'], [6, 'a'], [35, 'b']]); s.quiet = R.QUIET - 1; s = R.apply(s, { from: 0, to: 1 }); assert.deepEqual(s.over, { why: 'quiet', winner: 0 }); fails(() => R.apply(s, { from: 35, to: 34 }), /over/); }
    return 'rules: start, tracks, steps, captures, blocked ways, own crossing, edges and corners, threats, the four endings';
  },
  async games() {
    // whole games, through the engine's contract: plain JSON, nothing changed in place, nothing random in apply
    const why = {}; let turns = 0, most = 0; for (let seed = 0; seed < 60; seed++) { const level = ['easy', 'medium'][seed % 2], random = rng(seed + 9), { state, actions } = await playout({ rules: R, setup: { players: players(2), round: seed % 2 }, seed, max: 2000, choose: async (s) => { const m = await AI.choose(s, s.side ? level : 'easy', random); return { from: m.from, to: m.to }; }, check: (s) => { assert.equal(R.count(s.board, 0) + R.count(s.board, 1) + [...s.board].filter((c) => c === '.').length, 36); assert(s.quiet <= R.QUIET); } });
      why[state.over.why] = (why[state.over.why] || 0) + 1; turns += actions.length; most = Math.max(most, actions.length); assert(JSON.stringify(actions.at(-1)).length < 4000); }
    // every capture the rules offer can be played, and its way starts at the piece and ends on the enemy
    const random = rng(4); for (let g = 0; g < 30; g++) { let s = R.create({ players: players(2) }); for (let n = 0; n < 60 && !s.over; n++) { const list = R.moves(s); for (const m of list.filter((x) => x.steps)) { const p = R.path(m); assert.equal(p[0].cell, m.from); assert.equal(p.at(-1).cell, m.to); assert.equal(p.filter((x) => x.loop != null).length, m.loops); assert(m.loops >= 1); p.slice(1, -1).forEach((x) => x.cell != null && assert(x.cell === m.from || s.board[x.cell] === '.', 'something stands in the way')); R.apply(s, m); } const m = list[Math.floor(random() * list.length)]; s = R.apply(s, { from: m.from, to: m.to }); } }
    return `games: 60 whole games, ${Math.round(turns / 60)} turns on average, ${most} at most; endings ${JSON.stringify(why)}`;
  },
  async skill() {
    const out = [], game = async (levels, seed) => { const random = rng(seed); let s = R.create({ players: players(2), round: seed % 2 }); while (!s.over) { const m = await AI.choose(s, levels[s.side], random); s = R.apply(s, { from: m.from, to: m.to }); } return s; };
    for (const [a, b, N] of [['medium', 'easy', 40], ['hard', 'medium', 24]]) { let won = 0, drawn = 0; for (let k = 0; k < N; k++) { const levels = k % 2 ? [a, b] : [b, a], s = await game(levels, 300 + k); if (s.over.winner == null) drawn++; else if (levels[s.over.winner] === a) won++; } out.push(`${a} beats ${b} in ${won} of ${N}${drawn ? `, ${drawn} drawn` : ''}`); assert(won >= N * 0.75, out.at(-1)); }
    // a capture that is there to take is taken, and a piece is not left where it can be taken for nothing
    const free = { board: '......' + '.b....' + '......' + '......' + '..a...' + '.....a', side: 0, turns: 0, quiet: 0, seen: {}, last: null, over: null }; for (const level of ['medium', 'hard']) { const m = await AI.choose(free, level, rng(1)); assert.deepEqual([m.from, m.to], [at(4, 2), at(1, 1)].map((x, i) => (i ? R.capturesFrom(free.board, at(4, 2))[0].to : x)), level + ' must take the free piece'); }
    let slow = 0; { let s = R.create({ players: players(2) }); const random = rng(2); for (let n = 0; n < 30 && !s.over; n++) { const t = Date.now(), m = await AI.choose(s, 'hard', random); slow = Math.max(slow, Date.now() - t); s = R.apply(s, { from: m.from, to: m.to }); } assert(slow < 1500, 'hard thinks too long: ' + slow); }
    return `skill: ${out.join('; ')}; hard needs at most ${slow} ms for a move here`;
  },
};
// node surakarta/test.js play : real Chrome, real clicks. The lesson, a game against the computer with undo, a reload in the middle, a win, a rematch.
const browser = {
  async play() {
    const { open } = require('../tools/browser.js'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), p = await open('surakarta/index.html', 'phone'), { page } = p;
    const tap = async (scope, i) => (await page.$$(scope + ' .cells .cell'))[i].tap(), goals = (scope) => page.evaluate((s) => [...document.querySelectorAll(s + ' .cells .cell')].map((c, i) => (c.classList.contains('goal') ? i : -1)).filter((i) => i >= 0), scope), text = () => page.evaluate(() => document.querySelector('dialog[open] .teach').textContent);
    const mine = () => page.waitForFunction(() => window.match?.state && (match.state.over || (match.kind(SurakartaRules.turn(match.state)) === 'human' && document.querySelector('#mat .cell.mine'))), { timeout: 30000 });
    const best = () => page.evaluate(async () => { const m = await SurakartaAI.choose(match.state, 'hard', Math.random); return [m.from, m.to]; }), quiet = () => page.evaluate(() => { Cozy.settings.sound = false; Cozy.settings.speed = 'quick'; });
    try {
      await quiet(); await page.waitForSelector('dialog[open]'); await page.evaluate(() => [...document.querySelectorAll('dialog[open] .btn.primary')].at(-1).click()); await wait(500);
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.hello')).display), 'flex', 'a newcomer is offered the lesson');
      // the lesson: only the taught move is on offer, three times
      await page.tap('#learn'); await page.waitForSelector('dialog[open] .lesson'); const D = 'dialog[open]';
      for (const [from, n, next] of [[26, 8, /ringed/], [26, 1, /long way/], [21, 1, /That is Surakarta/]]) { await wait(250); await tap(D, from); await wait(250); const g = await goals(D); assert.equal(g.length, n, 'the lesson offers ' + g.length); await tap(D, g[0]); await page.waitForFunction((r) => new RegExp(r).test(document.querySelector('dialog[open] .teach').textContent), { timeout: 15000 }, next.source); }
      assert(/Capture every enemy piece/.test(await text())); await page.evaluate(() => document.querySelector('dialog[open] .actions .btn').click()); await wait(400);
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.hello')).display), 'none'); assert.equal(await page.evaluate(() => Cozy.store.get('surakarta:taught')), true);
      // against the easy computer
      await page.evaluate(() => match.begin({ level: 'easy', options: {}, round: 0, players: [{ id: 0, color: 'red', kind: 'human', name: 'Red' }, { id: 1, color: 'charcoal', kind: 'computer', name: 'Charcoal' }] })); await mine();
      // a wrong tap changes nothing; a piece shows where it can go; tapping it again puts it down
      await tap('#mat', 14); assert.equal((await goals('#mat')).length, 0); await tap('#mat', 26); await wait(150); assert.deepEqual(await goals('#mat'), [19, 20, 21]); await tap('#mat', 26); await wait(150); assert.equal((await goals('#mat')).length, 0);
      let turns = 0, undone = false, again = false;
      for (; turns < 200; turns++) {
        await mine(); if (await page.evaluate(() => !!match.state.over)) break;
        if (turns === 6 && !undone) { await page.waitForFunction(() => match.canUndo() && !document.getElementById('undo').disabled); const n = await page.evaluate(() => match.done); await page.tap('#undo'); await page.waitForFunction((k) => match.done === k - 2, {}, n); undone = true; continue; }
        if (turns === 9 && !again) { const log = await page.evaluate(() => JSON.stringify(match.log)); await page.reload(); await page.waitForSelector('dialog[open]'); await page.evaluate(() => [...document.querySelectorAll('dialog[open] .btn')].find((b) => b.textContent.includes('Continue')).click()); await page.waitForFunction(() => window.match?.state); await quiet(); assert.equal(await page.evaluate(() => JSON.stringify(match.log)), log, 'the game continues where it was'); again = true; continue; }
        const [from, to] = await best(); await tap('#mat', from); await wait(60); assert((await goals('#mat')).includes(to)); await tap('#mat', to);
      }
      await page.waitForFunction(() => /wins/.test(document.querySelector('dialog[open] h2')?.textContent || ''), { timeout: 20000 }); assert.equal(await page.evaluate(() => document.querySelector('dialog[open] h2').textContent), 'Red wins!');
      await page.evaluate(() => [...document.querySelectorAll('dialog[open] .btn')].find((b) => b.textContent.includes('Play again')).click()); await page.waitForFunction(() => match.setup.round === 1 && match.state.board.split('a').length === 13 && match.done >= 1, { timeout: 20000 }); // the computer begins the rematch
      assert.deepEqual(p.errors, []);
      return `play: the lesson, wrong taps, undo, a reload in the middle, a win in ${turns} turns, a rematch the other one begins`;
    } finally { await p.browser.close(); }
  },
};
setTimeout(() => { console.error('Timed out'); process.exit(1); }, 170000).unref();
(async () => { for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(parts)) console.log('ok  ' + (await (parts[name] || browser[name])())); })().catch((e) => { console.error(e); process.exit(1); });
