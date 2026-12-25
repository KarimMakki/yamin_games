// node barnyard-football/test.js                  rules, pumpkin, surprises, computers. Under a minute.
// node barnyard-football/test.js balance [n]       n matches (default 700) for each team size: animals and sides must be even
// node barnyard-football/test.js browser [part]    real Chrome with phones, one browser at a time. Parts: solo teams eight lost cup
const assert = require('assert'), { spawn } = require('child_process');
const R = require('./rules.js'), AI = require('./ai.js'), { rng } = require('../shared/core.js'), K = R.KINDS;
const NONE = { x: 0, y: 0, hold: false, tap: false, tackle: false }, [mode, a1, a2, a3] = process.argv.slice(2);
const roster = (n, m = n, kind = 'sheep') => [...Array(n).fill(0), ...Array(m).fill(1)].map((team, i) => ({ team, kind: Array.isArray(kind) ? kind[i % kind.length] : kind }));
/** A whole match between computers. levels: one for each animal. each(s) sees every step. */
const match = ({ who, levels, seed, surprises = true, seconds = 180, each }) => { const r = rng(seed), s = R.create({ roster: who, surprises, seconds, random: r }), think = AI.brain(r); while (s.phase !== 'over') { assert(s.t < 1200, 'a match must end'); R.step(s, think(s, levels)); each?.(s); if (s.phase === 'after') R.resume(s); } return s; };
const still = (s, n, inputs = [], each) => { for (let i = 0; i < n; i++) { R.step(s, typeof inputs === 'function' ? inputs(i) : inputs); each?.(s); } };
const begin = (who, opt = {}) => { const s = R.create({ roster: who, surprises: false, random: rng(3), ...opt }); still(s, 60); assert.equal(s.phase, 'play'); return s; };
const place = (a, x, y, face = 0) => Object.assign(a, { x, y, vx: 0, vy: 0, face, state: 'run', rest: 0, safe: 0, deaf: 0 }), put = (s, x, y, vx = 0, vy = 0) => Object.assign(s.ball, { x, y, vx, vy, z: 0, vz: 0, holder: -1, ax: x, ay: y, still: 0, heat: 0, falling: false });

/* ---------- rules ---------- */
const rules = () => {
  { // dribble it to the right, turn round with it, and score by walking in
    const s = begin(roster(3)), a = s.animals[0]; s.animals.slice(1).forEach((o, i) => place(o, -500, -250 + i * 90)); place(s.animals[5], s.hw - 60, -320); place(a, -100, 200); put(s, -40, 200); still(s, 60, [{ ...NONE, x: 1 }]); assert.equal(s.ball.holder, 0, 'walking into the pumpkin takes it'); assert(a.x > 120, 'runs at once'); assert(s.ball.x > a.x + 30, 'the pumpkin is in front');
    still(s, 45, [{ ...NONE, x: -1 }]); assert.equal(s.ball.holder, 0, 'a quick turn does not lose it'); assert(s.ball.x < a.x - 30); let n = 0; while (s.phase === 'play' && n++ < 900) still(s, 1, [{ ...NONE, x: 1, y: (0 - a.y) / 200 }]); assert.deepEqual([s.score, a.goals], [[1, 0], 1]); assert(s.ball.inside);
    still(s, 200); assert.equal(s.phase, 'after'); R.resume(s); assert.equal(s.phase, 'ready'); const near = (t) => Math.min(...s.animals.filter((o) => o.team === t).map((o) => Math.hypot(o.x, o.y))); assert(near(1) < near(0), 'the team that conceded kicks off');
  }
  { // holding makes a harder kick; a tap still counts when it is pressed and released between two steps; a goat kicks harder than a chicken
    const shoot = (kind, hold) => { const s = begin(roster(3, 3, kind)); s.animals.slice(1).forEach((o, i) => place(o, 550, -300 + i * 40)); place(s.animals[0], -300, 250); put(s, -250, 250); still(s, 3); let top = 0; still(s, hold + 12, (i) => [{ ...NONE, x: -1, tap: i === 0, hold: i < hold }], () => { if (s.ball.holder === -1) top = Math.max(top, Math.hypot(s.ball.vx, s.ball.vy)); }); return top; };
    assert(shoot('sheep', 40) > shoot('sheep', 0) * 1.8, 'hold for power'); assert(shoot('sheep', 0) > 350, 'a tap passes'); for (const k of ['sheep', 'pig', 'chicken']) assert(shoot('goat', 40) > shoot(k, 40) * 1.1, 'the goat kicks harder than the ' + k);
  }
  { // pressed a little too early: it leaves as soon as the pumpkin arrives
    const s = begin(roster(3)); s.animals.slice(1).forEach((o, i) => place(o, 550, -300 + i * 40)); place(s.animals[0], 0, 0); put(s, 130, 0, -420, 0); let kicked = false; still(s, 30, (i) => [{ ...NONE, tap: i === 0, x: 0.2, y: 0.9 }], () => { kicked = kicked || s.events.some((e) => e.type === 'kick'); }); assert(kicked, 'an early press is remembered');
  }
  { // help: a pass bends to a teammate, a shot into the door, but never a kick in quite another direction
    const s = begin(roster(3)), [a, b] = s.animals; s.animals.slice(2).forEach((o, i) => place(o, -500, -300 + i * 40)); place(a, 0, 0); put(s, 50, 0); place(b, 300, 120); const to = Math.atan2(120, 250); let k = R.aim(s, a, to - 0.35, 0.05); assert.equal(k.kind, 'pass'); assert.equal(k.to, 1); assert(Math.abs(k.dir - to) < 0.12); k = R.aim(s, a, Math.PI * 0.9, 0.05); assert.equal(k.to, -1); assert(Math.abs(k.dir - Math.PI * 0.9) < 1e-9);
    place(b, -400, 300); put(s, 350, 0); k = R.aim(s, a, 0.45, 1); assert.equal(k.kind, 'shot'); assert(Math.abs(350 + 0 * k.dir) && Math.abs(Math.tan(k.dir) * (s.hw - 350)) < s.gh + 12, 'nearly on target goes in');
  }
  { // tackles: a hit tumbles and frees the pumpkin, a miss slides, teammates are safe, nobody is hit twice in a row
    const s = begin(roster(3)), [a, m] = s.animals, o = s.animals[3], away = [m, s.animals[2], s.animals[4], s.animals[5]]; away.forEach((p, i) => place(p, -550, -200 + i * 90)); place(a, 0, 0); place(o, 150, 0, Math.PI); put(s, 100, 0); still(s, 2); assert.equal(s.ball.holder, 3); still(s, 25, (i) => [{ ...NONE, x: 1, tackle: i === 0 }]); assert.equal(o.state, 'tumble'); assert.notEqual(s.ball.holder, 3); assert.equal(a.tackles, 1); still(s, 80); assert.equal(o.state, 'run'); assert(o.safe > 0); a.rest = 0; place(a, o.x - 120, o.y); o.safe = 1; still(s, 20, (i) => [{ ...NONE, x: 1, tackle: i === 0 }]); assert.notEqual(o.state, 'tumble', 'a moment of peace after a tumble');
    place(a, 0, -200); place(m, 90, -200); a.rest = 0; let slid = false; still(s, 40, (i) => [{ ...NONE, x: 1, tackle: i === 0 }], () => { slid = slid || a.state === 'slide'; assert.notEqual(m.state, 'tumble'); }); assert(slid, 'a miss ends in the mud');
  }
  { // fences: it comes back, stays inside and never rests in a corner, on every pitch
    for (const n of [1, 2, 3, 4]) for (let i = 0; i < 40; i++) { const r = rng(i), s = begin(roster(n), { random: r }); s.animals.forEach((a, k) => place(a, 0, -20 + k)); put(s, (r() < 0.5 ? -1 : 1) * (s.hw - 60), (r() < 0.5 ? -1 : 1) * (s.hh - 40), (r() - 0.5) * 1600, (r() - 0.5) * 1600); s.ball.damage = 0; still(s, 420, [], () => { if (s.phase === 'play') assert(Math.abs(s.ball.x) <= s.hw && Math.abs(s.ball.y) <= s.hh, 'inside'); }); if (s.phase === 'play' && s.ball.holder < 0) assert(!(Math.abs(s.ball.x) > s.hw - 45 && Math.abs(s.ball.y) > s.hh - 45), 'not in a corner'); }
  }
  { // a crowd pushing from all sides, and somebody hiding it in a corner: it always gets out
    const s = begin(roster(4)); s.animals.forEach((a, i) => place(a, s.hw - 90 + Math.cos(i) * 60, s.hh - 90 + Math.sin(i) * 60)); put(s, s.hw - 60, s.hh - 60); s.ball.damage = -9; const x = s.ball.x, y = s.ball.y; let out = false; still(s, 420, () => s.animals.map((a) => { const d = Math.hypot(s.hw - a.x, s.hh - a.y) || 1; return { ...NONE, x: (s.hw - a.x) / d, y: (s.hh - a.y) / d }; }), () => { out = out || Math.hypot(s.ball.x - x, s.ball.y - y) > 170; }); assert(out, 'it squirts out of a crowd');
  }
  { // cracks, bursts, a new one falls near by but never next to a goal
    const s = begin(roster(3)); s.animals.forEach((a, i) => place(a, -300, -200 + i * 60)); put(s, s.hw - 80, -200, 0, -700); s.ball.damage = 0.999; const seen = []; still(s, 200, [], () => seen.push(...s.events.map((e) => e.type))); for (const e of ['bounce', 'burst', 'fresh', 'land']) assert(seen.includes(e), e); assert(Math.abs(s.ball.x) < s.hw * 0.75); assert(s.ball.damage < 0.1);
  }
  { // own goals count for the others and cost the scorer no point; a save and an assist are remembered
    const s = begin(roster(3)); s.animals.forEach((a, i) => place(a, 0, -200 + i * 60)); place(s.animals[0], -s.hw + 130, 0, Math.PI); place(s.animals[1], -s.hw + 35, 200); put(s, -s.hw + 80, 0); still(s, 120, [{ ...NONE, x: -1 }]); assert.deepEqual(s.score, [0, 1]); assert(s.last.own && s.animals[0].own === 1 && s.animals[0].goals === 0);
    const q = begin(roster(3)); q.animals.forEach((a, i) => place(a, -300, -250 + i * 80)); q.ball.by = 1; q.ball.prev = 0; q.ball.prevAt = q.t; put(q, q.hw - 60, 0, 700, 0); still(q, 20); assert.deepEqual([q.last.by, q.last.assist], [1, 0]);
  }
  { // three or four: the goose comes out when the whole team ran off, goes home again, and stays in while somebody is at home
    const go = (home) => { const s = begin(roster(3)), g = s.geese[1]; s.animals.forEach((a, i) => place(a, -300, -250 + i * 80)); if (home) place(s.animals[4], s.hw - 90, -150); assert.equal(g.out, 0); put(s, 40, -200, 420, 0); s.ball.damage = -9; let out = 0; still(s, 90, [], () => { out = Math.max(out, g.out); }); if (!home) { assert(out === 1 && Math.abs(g.y) < s.gh); put(s, -200, 200); still(s, 40); } assert.equal(g.out, 0); return out; }; assert.equal(go(false), 1); assert.equal(go(true), 0);
  }
  { // time: a shot on its way still counts; a draw goes on, the fences move, everybody stays inside, the next goal ends it
    let s = begin(roster(3)); s.animals.forEach((a, i) => place(a, -300, -250 + i * 80)); s.clock = 0.05; place(s.animals[5], s.hw - 40, -300); s.ball.shotBy = 0; s.ball.by = 0; put(s, s.hw - 400, 0, 900, 0); s.ball.shot = 1.6; still(s, 60); assert.deepEqual(s.score, [1, 0], 'the last shot counts'); still(s, 200); R.resume(s); assert.equal(s.phase, 'over');
    s = begin(roster(4)); s.clock = 0.1; const { hw, hh } = s; still(s, 60 * 50, [], () => s.animals.forEach((a) => assert(Math.abs(a.x) < s.hw && Math.abs(a.y) < s.hh))); assert(s.golden > 0 && s.hw < hw * 0.8 && s.hh < hh * 0.6); put(s, s.hw - 40, 0, 800, 0); s.ball.by = 0; still(s, 220); R.resume(s); assert.equal(s.phase, 'over');
  }
  { // every surprise is announced at least 1.8 seconds before anything happens, comes and goes, and can be turned off
    for (const kind of ['rain', 'tractor', 'dog']) { const s = begin(roster(3)); R.announce(s, kind); assert.deepEqual(s.events.map((e) => e.type), ['announce']); still(s, 100, [], () => { assert(s.rain === 0 && (!s.tractor || Math.abs(s.tractor.y) > s.hh + 60) && (!s.dog || s.dog.state === 'wait')); }); still(s, 60 * 25, [], () => { if (s.phase === 'after') R.resume(s); }); assert(!s.now && !s.tractor && !s.dog && s.rain === 0, kind + ' ends'); }
    let n = 0; for (let i = 0; i < 6; i++) match({ who: roster(3), levels: Array(6).fill('medium'), seed: i, surprises: false, each: (s) => { n += s.events.filter((e) => e.type === 'announce').length; } }); assert.equal(n, 0, 'surprises off');
  }
  console.log('rules: dribbling, kicking, aiming, tackling, fences, crowds, bursting, own goals, extra time, surprises');
};

/* ---------- whole matches ---------- */
const matches = () => {
  for (const [n, m] of [[1, 1], [2, 2], [3, 3], [4, 4]]) {
    const total = { goals: 0, bursts: 0, news: 0, golden: 0, stuck: 0, longest: 0 }, N = 24; for (let i = 0; i < N; i++) { let ax = 0, ay = 0, t = 0; const s = match({ who: roster(n, m, K), levels: Array(n + m).fill('medium'), seed: 50 + i, each: (q) => {
      for (const e of q.events) { if (e.type === 'burst') total.bursts++; if (e.type === 'announce') total.news++; } const b = q.ball; assert(Number.isFinite(b.x + b.y + b.vx + b.z) && q.animals.every((a) => Number.isFinite(a.x + a.y + a.face)), 'numbers'); if (q.phase === 'play' && !b.falling) assert(Math.abs(b.x) <= q.hw + 1 && Math.abs(b.y) <= q.hh + 1, 'the pumpkin stays inside');
      if (Math.hypot(b.x - ax, b.y - ay) > 80 || q.phase !== 'play') { ax = b.x; ay = b.y; t = q.t; } total.longest = Math.max(total.longest, q.t - t); } }); total.goals += s.score[0] + s.score[1]; total.golden += s.golden > 0; total.stuck = Math.max(total.stuck, s.golden); assert.notEqual(s.score[0], s.score[1]); }
    assert(total.longest < 6.5, `the pumpkin stood still for ${total.longest.toFixed(1)} s`); assert(total.goals / N > 3 && total.goals / N < 18); assert(total.stuck < 150, 'extra time must not drag on'); console.log(`${n} against ${m}: ${(total.goals / N).toFixed(1)} goals, ${(total.bursts / N).toFixed(1)} bursts, ${(total.news / N).toFixed(1)} surprises a match; ${total.golden} of ${N} to extra time, at most ${total.stuck.toFixed(0)} s; pumpkin in one place at most ${total.longest.toFixed(1)} s`);
  }
};
const levels = () => { for (const n of [1, 2, 4]) for (const [a, b] of [['medium', 'easy'], ['hard', 'medium']]) { const N = 30; let won = 0; for (let i = 0; i < N; i++) { const f = i % 2, who = roster(n, n, K), s = match({ who, levels: who.map((p) => (p.team === f ? a : b)), seed: 500 + i }); won += s.score[f] > s.score[1 - f]; } assert(won / N > 0.62, `${a} beats ${b} only ${won} of ${N}`); console.log(`${n} against ${n}: ${a} beats ${b} ${Math.round((won / N) * 100)}%`); } };
/** One computer plays with people-like partner 0: is that partner included, and does the team keep its shape? */
const mates = () => { for (const level of ['easy', 'medium', 'hard']) { const passes = [0, 0, 0, 0]; let near = 0, n = 0; for (let i = 0; i < 8; i++) { const r = rng(i + 1), who = roster(4), s = R.create({ roster: who, random: r }), one = AI.brain(r), two = AI.brain(r); while (s.phase !== 'over') { const x = one(s, who.map((_, k) => (k ? level : null))), y = two(s, who.map((_, k) => (k ? null : 'medium'))); assert.equal(x[0], null, 'never steers a person'); R.step(s, x.map((v, k) => v || y[k])); for (const e of s.events) if (e.type === 'kick' && e.kind === 'pass' && e.a > 0 && e.a < 4 && s.ball.passTo >= 0) passes[s.ball.passTo]++; if (s.phase === 'after') R.resume(s); if (s.phase === 'play') { n++; near += s.animals.filter((a) => a.team && Math.hypot(a.x - s.ball.x, a.y - s.ball.y) < 130).length; } } } const mean = passes.reduce((a, b) => a + b) / 4; assert(passes[0] > mean * 0.7, 'the person gets the pumpkin too'); assert(near / n < 2, 'not everybody chases the pumpkin'); console.log(`${level} teammates: ${passes[0]} passes to the person, ${(mean).toFixed(0)} on average; ${(near / n).toFixed(1)} of 4 near the pumpkin`); } };

/* ---------- balance ---------- */
const balance = (n, N, from, level) => {
  const r = rng(from), X = [], Y = []; let left = 0; for (let i = 0; i < N; i++) { const who = roster(n, n).map((p) => ({ ...p, kind: K[Math.floor(r() * 4)] })), s = match({ who, levels: who.map(() => level), seed: from * 7919 + i }); X.push(K.map((k) => who.filter((p) => p.kind === k && !p.team).length - who.filter((p) => p.kind === k && p.team).length)); Y.push(s.score[0] > s.score[1] ? 0.5 : -0.5); left += s.score[0] > s.score[1]; }
  let b = [0, 0, 0, 0]; for (let k = 0; k < 2500; k++) { const g = [0, 0, 0, 0]; X.forEach((x, i) => { const e = x.reduce((a, v, j) => a + v * b[j], 0) - Y[i]; x.forEach((v, j) => { g[j] += e * v; }); }); b = b.map((v, j) => v - (g[j] / N) * 0.3); const m = b.reduce((a, v) => a + v) / 4; b = b.map((v) => v - m); } // how much one of them changes the chance to win
  console.log(`${n} against ${n}, ${level}, ${N} matches: Foxes win ${((left / N) * 100).toFixed(1)}%; ${K.map((k, i) => `${k} ${b[i] >= 0 ? '+' : ''}${(b[i] * 100).toFixed(1)}%`).join(', ')}`);
};
const parallel = (jobs) => Promise.all(jobs.map((args) => new Promise((done, fail) => spawn(process.execPath, [__filename, ...args.map(String)], { stdio: 'inherit' }).on('exit', (c) => (c ? fail(new Error(args.join(' '))) : done())))));

module.exports = { match, roster };
if (require.main === module) (async () => {
  if (mode === 'balance' && a2) return balance(+a1, +a2, +a3 || 1, process.argv[6] || 'medium');
  if (mode === 'balance') return parallel([1, 2, 3, 4].map((n) => ['balance', n, a1 || 700, n]));
  if (mode === 'browser') return require('./test-browser.js')(a1);
  if (mode) return { rules, matches, levels, mates }[mode]();
  await parallel([['rules'], ['matches'], ['levels'], ['mates']]); console.log('All good. Also run: node barnyard-football/test.js browser');
})().catch((e) => { console.error(e); process.exit(1); });
