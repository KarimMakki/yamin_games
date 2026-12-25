// node tiny-racers/test.js [track]   many simulated races: laps, places, skill, starting places, steering, stuck cars. No browser. The tracks run at the same time.
const assert = require('assert'), { spawn } = require('child_process'), T = require('./tracks.js'), R = require('./rules.js'), { Driver } = require('./ai.js'), { rng, shuffle } = require('../shared/core.js');
const DT = 1 / 60, eight = (l) => Array(8).fill(l), avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
/** A whole race between computers. watch(race) sees every step. */
const race = ({ track, levels, seed, grid, classic = [], human = [], items = true, watch }) => {
  const random = rng(seed), run = new R.Race({ track, count: levels.length, random, grid: grid || shuffle(levels.map((_, i) => i), random) }), drivers = levels.map((l) => new Driver(l, random)); if (!items) run.boxes = []; run.cars.forEach((c, i) => { c.drive = drivers[i].pace; c.human = !!human[i]; });
  while (!run.over) { run.step(DT, run.cars.map((c, i) => { const s = drivers[i].think(run, c, DT); return classic[i] ? drivers[i].classic(s, c, DT) : s; })); watch?.(run); } return run;
};

/* ---------- things that are the same everywhere ---------- */
const basics = () => {
  const { Cup } = R; let cup = Cup.create(3), step = Cup.add(cup, [{ i: 2 }, { i: 0 }, { i: 1 }]); assert.deepEqual([step.gain, step.points], [[8, 6, 10], [8, 6, 10]]); cup = step; assert.deepEqual(Cup.grid(cup), [1, 0, 2], 'the leader starts at the back');
  cup = Cup.add(Cup.add(cup, [{ i: 0 }, { i: 2 }, { i: 1 }]), [{ i: 1 }, { i: 2 }, { i: 0 }]); assert.deepEqual(cup.points, [24, 22, 26]); assert.deepEqual(Cup.standings(cup), [2, 0, 1]);
  let tie = Cup.create(2); tie = Cup.add(Cup.add(tie, [{ i: 0 }, { i: 1 }]), [{ i: 1 }, { i: 0 }]); assert.deepEqual(Cup.standings(tie), [1, 0], 'equal points and wins: the last race decides');
  // cars at the back get more boosts, never a sure thing
  const run = new R.Race({ track: 'kitchen', count: 8, random: rng(3) }), draws = (c) => { const n = {}; for (let i = 0; i < 4000; i++) { const x = run.draw(c); n[x] = (n[x] || 0) + 1; } return n; }; run.cars.forEach((c, i) => { c.P = 900 - i * 120; }); const first = draws(run.cars[0]), last = draws(run.cars[7]); assert(!first.windup && last.windup > 300 && last.fizz > first.fizz * 2 && first.jam > last.jam * 2, JSON.stringify([first, last]));
  // finished cars are ordered by the exact moment, even within one step
  const two = new R.Race({ track: 'toys', count: 2 }), goal = 3 * two.length; two.cars[0].P = goal + 1; two.cars[0].speed = 200; two.cars[1].P = goal + 3; two.cars[1].speed = 200; two.t = 70; two.finish(); assert.equal(two.order()[0].i, 1);
  return 'points, ties, starting order, pickup odds and photo finishes';
};

/* ---------- one track ---------- */
const checks = {
  road(id) {
    const t = T.get(id), m = t.main, tight = 1 / Math.max(...m.bend.map(Math.abs)); assert(tight > 70, `${id}: a corner is too tight`); assert(t.length > 4600 && t.length < 5600);
    for (let i = 0; i < m.n; i += 2) { assert(m.X[i] > 85 && m.X[i] < 1515 && m.Y[i] > 155 && m.Y[i] < 815, `${id}: the road leaves the screen`); for (let j = i + 60; j < m.n; j += 2) { if (Math.min(j - i, m.n - j + i) * m.step < 330 || t.onBridge(i * m.step) !== t.onBridge(j * m.step)) continue; assert(Math.hypot(m.X[i] - m.X[j], m.Y[i] - m.Y[j]) > 2 * (T.HALF + T.WALL), `${id}: two roads touch`); } }
    assert(t.cut && t.cut.a > 200 && t.cut.b < t.length - 200, 'the shortcut stays away from the finish'); assert(t.boxes.length >= 12); return `${Math.round(t.length)} long, shortcut ${Math.round(t.cut.main.length)} instead of ${Math.round(t.cut.b - t.cut.a)}`;
  },
  /** Whatever a player does: they stay on the road or are put back, are never stuck for long, and only get laps they drove. */
  mischief(id) {
    const t = T.get(id), L = t.length, q = {}; let worst = 0, turned = 0;
    const ways = {
      backwards: (r, c, m) => { if (r.t > (m.at || 2) && c.fall <= 0) { m.at = r.t + 3; c.h += Math.PI; c.vx = -c.vx; c.vy = -c.vy; } const p = T.point(t.main, c.s); return { x: -p.tx, y: -p.ty }; }, circles: () => ({ x: 0, y: 0, mode: 'classic', right: true }), nothing: () => ({ x: 0, y: 0 }), corner: () => ({ x: -0.7, y: 0.7 }),
      wobble: (r, c, m) => { if (r.t > (m.at || 0)) { m.at = r.t + 0.2 + r.random() * 1.2; m.a = r.random() * 6.3; } return { x: Math.cos(m.a), y: Math.sin(m.a), use: r.random() < 0.03 }; },
      mash: (r, c, m) => { if (r.t > (m.at || 0)) { m.at = r.t + 0.1 + r.random() * 0.7; m.k = Math.floor(r.random() * 4); } return { mode: 'classic', left: m.k === 1 || m.k === 3, right: m.k === 2 || m.k === 3, use: true }; },
      // back and forth over the line, hoping for laps
      line: (r, c, m) => { if (c.P > 60) m.back = true; if (c.P < -200) m.back = false; const p = T.point(t.main, c.s); return m.back ? { x: -p.tx, y: -p.ty } : { x: p.tx, y: p.ty }; },
    };
    for (const [name, way] of Object.entries(ways)) for (let seed = 1; seed <= 3; seed++) {
      const r = new R.Race({ track: id, count: 6, random: rng(seed) }), mem = r.cars.map(() => ({})), far = r.cars.map((c) => ({ P: c.P, t: 0, sum: c.P, s: c.s })); r.cars.forEach((c) => { c.human = true; });
      for (let k = 0; k < 60 * 40; k++) {
        r.step(DT, r.cars.map((c, i) => way(r, c, mem[i])));
        r.cars.forEach((c, i) => {
          const f = far[i]; assert(Number.isFinite(c.x + c.y + c.vx + c.P + c.h), 'numbers'); T.project(t.main, c.x, c.y, c.s, 300, q); let off = Math.abs(q.d) - T.HALF; if (c.path === 'cut') off = T.project(t.cut.main, c.x, c.y, c.t, 200).dist - t.cut.half; assert(off < 4 || c.fall > 0 || t.isOpen(q.s, Math.sign(q.d)), `${id} ${name}: a car is off the road by ${off}`);
          let ds = c.s - f.s; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L; f.sum += ds; f.s = c.s; assert(Math.abs(f.sum - c.P) < 1e-3 && Math.abs(ds) < 330, `${id} ${name}: distance jumps by ${ds}`); assert(c.lap <= Math.max(1, Math.floor(c.P / L) + 1) || c.P < 0 || c.lap === 1, 'a lap that was not driven'); assert(!c.done || c.P >= 3 * L);
          if (name === 'backwards') { const ahead = Math.cos(c.h) * q.tx + Math.sin(c.h) * q.ty; mem[i].wrong = c.path === 'main' && ahead < -0.2 && c.fall <= 0 ? (mem[i].wrong || 0) + DT : 0; turned = Math.max(turned, mem[i].wrong); } if (name !== 'nothing') return; if (c.P > f.P + 40) { f.P = c.P; f.t = r.t; } worst = Math.max(worst, r.t - f.t); // hands off: the car still gets along
        });
      }
      if (name === 'backwards' || name === 'line' || name === 'circles') r.cars.forEach((c) => assert(c.lap === 1 && c.P < L, `${id} ${name}: got a lap`)); if (name === 'backwards') { r.cars.forEach((c) => assert(c.backs > 6, `${id}: turned around but not put back`)); assert(turned < 1.4, `${id}: driving the wrong way for ${turned} s`); }
    }
    assert(worst < 4, `${id}: stuck for ${worst.toFixed(1)} s with the hands off`); return `no free laps, never off the road; turned around for at most ${turned.toFixed(1)} s; with hands off never stuck longer than ${worst.toFixed(1)} s`;
  },
  /** Mixed company: the best driver usually wins, the skills differ, nobody is far behind, hits are short, nobody is stuck. */
  skill(id) {
    const N = 26, levels = ['hard', 'medium', 'medium', 'medium', 'medium', 'easy', 'easy', 'easy']; let wins = 0, duel = 0, backs = 0, halt = 0; const place = { hard: [], medium: [], easy: [] }, last = [], end = [], first = [];
    for (let k = 1; k <= N; k++) {
      const slow = levels.map(() => 0), gap = levels.map(() => [0, 0]), r = race({ track: id, levels, seed: k, human: eight(1), watch: (x) => x.cars.forEach((c, i) => { slow[i] = !c.fall && x.t > 2 && !c.done && c.speed < 45 ? slow[i] + DT : 0; halt = Math.max(halt, slow[i]); if (c.P > gap[i][0] + 30 || c.done) gap[i] = [c.P, x.t]; assert(x.t - gap[i][1] < 5, `${id}: car ${i} is stuck at ${Math.round(c.x)}, ${Math.round(c.y)}`); }) });
      const o = r.order(); if (o[0].i === 0) wins++; o.forEach((c, at) => place[levels[c.i]].push(at + 1)); last.push(r.t - o[0].done); end.push(r.t); first.push(o[0].done); backs += r.cars.reduce((s, c) => s + c.backs, 0); assert(r.t - o[0].done <= R.WAIT + 0.1);
      for (const c of r.cars) if (c.done) assert(c.lap === 3 && c.P >= 3 * r.length);
      if (race({ track: id, levels: ['hard', 'medium'], seed: k + 300 }).order()[0].i === 0) duel++;
    }
    const [h, m, e] = ['hard', 'medium', 'easy'].map((l) => avg(place[l])); assert(wins / N > 0.55 && wins / N <= 1, `${id}: hard wins ${wins}/${N}`); assert(h < m - 0.8 && m < e - 0.8, `${id}: places ${h} ${m} ${e}`); assert(duel / N > 0.7); assert(halt < 1, `${id}: a car stood still for ${halt} s`); assert(backs / N < 3, `${id}: put back ${backs / N} times a race`);
    let easy = 0; for (let k = 1; k <= N; k++) if (race({ track: id, levels: ['medium', 'easy'], seed: k + 900 }).order()[0].i === 0) easy++; assert(easy / N > 0.7, `${id}: medium beats easy ${easy}/${N}`);
    return `the hard driver wins ${Math.round((wins / N) * 100)}% against seven (places ${h.toFixed(1)} / ${m.toFixed(1)} / ${e.toFixed(1)}), hard beats medium ${Math.round((duel / N) * 100)}%, medium beats easy ${Math.round((easy / N) * 100)}%; winner after ${avg(first).toFixed(0)} s, all home ${avg(last).toFixed(1)} s later; put back ${(backs / N).toFixed(1)} times a race; longest halt ${halt.toFixed(2)} s`;
  },
  /** Eight equal drivers: neither the starting place nor the way of steering decides. */
  fair(id) {
    const N = 80, place = eight(0), wins = eight(0), way = [0, 0]; for (let k = 1; k <= N; k++) race({ track: id, levels: eight('medium'), seed: k + 2000, grid: [0, 1, 2, 3, 4, 5, 6, 7], classic: eight(0).map((_, i) => (i + k) % 2) }).order().forEach((c, at) => { if (!at) wins[c.i]++; place[c.i] += (at + 1) / N; way[(c.i + k) % 2] += (at + 1) / N / 4; });
    const alone = [0, 0]; for (const l of ['medium', 'hard']) for (let k = 1; k <= 6; k++) for (const c of [0, 1]) alone[c] += race({ track: id, levels: [l], seed: k, classic: [c], items: false }).order()[0].done;
    const ratio = alone[1] / alone[0]; assert(Math.max(...place) - Math.min(...place) < 2.4, `${id}: starting places ${place.map((p) => p.toFixed(1))}`); assert(Math.max(...wins) / N < 0.34, `${id}: wins by starting place ${wins}`); assert(Math.abs(ratio - 1) < 0.025, `${id}: buttons take ${ratio} of the joystick's time`); assert(Math.abs(way[0] - way[1]) < 1.1, `${id}: places ${way}`);
    return `average place from the front to the back of the start ${place.map((p) => p.toFixed(1)).join(' ')}; buttons need ${((ratio - 1) * 100).toFixed(1)}% more time than the joystick, average place ${way[0].toFixed(2)} joystick, ${way[1].toFixed(2)} buttons`;
  },
};

const only = process.argv[2];
if (only) for (const [name, check] of Object.entries(checks)) console.log(`  ${name}: ${check(only)}`);
else (async () => {
  console.log('rules: ' + basics()); const t0 = Date.now();
  const all = await Promise.all(T.list.map(({ id }) => new Promise((done) => { let out = ''; const p = spawn(process.execPath, [__filename, id]); p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => { console.log(id + '\n' + out.trimEnd()); done(code); }); })));
  if (all.some(Boolean)) { console.error('FAILED'); process.exit(1); } console.log(`All good (${Math.round((Date.now() - t0) / 1000)} s)`);
})();
