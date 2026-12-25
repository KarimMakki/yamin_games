// node firefly-jar/test.js            the rules and the computers, without a browser, under a minute
// node firefly-jar/test.js two        a whole game with two real phones, at real speed, and a rematch, about 3 minutes
// node firefly-jar/test.js eight      eight players, three phones among them, three times as fast
// node firefly-jar/test.js lost       phones that lock, reload and leave; pausing; frame times
// The last three open Chrome: run them one after another.
const assert = require('assert'), path = require('path'), { spawn } = require('child_process');
const R = require('./rules.js'), A = require('./ai.js'), { rng } = require('../shared/core.js');
const MEADOWS = Object.keys(R.ARENAS), DT = 1 / 60, T = R.T, len = Math.hypot, still = () => ({ x: 0, y: 0, light: false });
/** A meadow with nothing in it and nothing coming: no bushes, no owl, no mushrooms, no new fireflies. The test puts there what it needs. */
const bare = (count = 2) => { const w = R.create({ count, arena: 'meadow', random: rng(1) }); w.random = () => 0.999; w.blocks = []; w.flies = []; w.owl.t = 1e9; w.itemIn = 1e9; w.goldIn = 1e9; w.gnomes.forEach((s, i) => { s.x = -300 + i * 600; s.y = i > 1 ? 250 : 0; }); return w; };
const bug = (w, x, y, kind = 'plain') => { const f = { id: w.ids++, kind, x, y, vx: 0, vy: 0, a: 0, v: 40, ph: 0, free: 0, age: 0, to: -1 }; w.flies.push(f); return f; };
/** Runs a world with inputs(w, i) and gathers the events. */
const run = (w, seconds, inputs = still, until = () => false) => { const all = []; for (let n = 0; n < Math.round(seconds * 60) && !until(w, all); n++) all.push(...R.step(w, w.gnomes.map((_, i) => inputs(w, i)), DT)); return all; };
const types = (events) => events.map((e) => e.type), toward = (s, x, y) => { const d = len(x - s.x, y - s.y) || 1; return { x: (x - s.x) / d, y: (y - s.y) / d }; };
/** One whole night between computers. */
const night = (levels, arena, seed) => { const random = rng(seed), w = R.create({ count: levels.length, arena, random }), minds = levels.map(() => A.mind(random)), inputs = levels.map(still), seen = {}; let steps = 0; while (!w.over) { levels.forEach((l, i) => A.think(w, w.gnomes[i], minds[i], l, random, DT, inputs[i])); for (const e of R.step(w, inputs, DT)) { const name = e.type === 'scare' ? (e.by == null ? 'owl' : 'boo') : e.type === 'caught' && e.kind === 'gold' ? 'golden' : e.type; seen[name] = (seen[name] || 0) + 1; } assert(++steps < 4000, 'the night does not end'); } return { w, seen }; };

const parts = {
  rules() {
    // a new night
    for (const arena of MEADOWS) for (const n of [2, 5, 8]) { const w = R.create({ count: n, arena, random: rng(n) }); assert.equal(w.gnomes.length, n); assert.equal(w.flies.length, T.flies(n)); for (const s of w.gnomes) assert(!R.blocked(w, s.x, s.y) && Math.abs(s.x) <= T.HX && Math.abs(s.y) <= T.HY, `${arena}: a gnome starts where it cannot stand`); for (const f of w.flies) assert(Math.abs(f.x) <= T.HX && Math.abs(f.y) <= T.HY); for (const a of w.gnomes) for (const b of w.gnomes) if (a.i < b.i) assert(len(a.x - b.x, a.y - b.y) > 100, 'gnomes start apart'); }

    // the lantern calls fireflies, the dark does not
    let w = bare(), [a, b] = w.gnomes, f = bug(w, -300 + 200, 0), ev = run(w, 4, (_, i) => ({ x: 0, y: 0, light: i === 0 }));
    assert.deepEqual(types(ev), ['on', 'caught']); assert.equal(a.jar, 1); assert.equal(a.caught, 1); assert.equal(w.flies.length, 0, 'a caught firefly is gone from the meadow');
    w = bare(); [a, b] = w.gnomes; f = bug(w, -300 + 200, 0); run(w, 4); assert.equal(a.jar, 0); assert(len(f.x - a.x, f.y - a.y) > 60, 'without a light it only drifts');
    w = bare(); [a, b] = w.gnomes; f = bug(w, -300 + T.lure + 60, 0); f.a = 0; run(w, 1.5, (_, i) => ({ x: 0, y: 0, light: i === 0 })); assert(f.x - a.x > T.lure, 'too far away for the lantern'); assert.equal(f.to, -1);
    // two lanterns: it goes to the nearer one
    w = bare(); [a, b] = w.gnomes; a.x = -100; b.x = 140; f = bug(w, 0, 0); run(w, 3, () => ({ x: 0, y: 0, light: true })); assert.deepEqual([a.jar, b.jar], [1, 0]);
    // in the dark you catch what you walk into
    w = bare(); [a, b] = w.gnomes; f = bug(w, -150, 0); ev = run(w, 2, (_, i) => (i ? still() : { x: 1, y: 0, light: false })); assert(types(ev).includes('caught')); assert.equal(a.jar, 1);

    // walking: the lantern makes you slower, the stick is never faster than full, nobody leaves the meadow
    const walked = (set) => { const w = bare(), s = w.gnomes[0]; set?.(s); s.x = 0; w.gnomes[1].y = 300; run(w, 1, (_, i) => (i ? still() : { x: 1, y: 0, light: !!s.wantLight })); return s.x; };
    const plain = walked(), lit = walked((s) => { s.wantLight = true; }), fast = walked((s) => { s.swift = 5; }); assert(plain > 210 && plain < T.walk, `a second of walking: ${plain}`); assert(Math.abs(lit / plain - T.slow) < 0.02, 'slower with the lantern up'); assert(Math.abs(fast / plain - T.boost) < 0.03, 'quick boots');
    w = bare(); run(w, 8, (_, i) => ({ x: i ? 9 : -9, y: i ? 9 : -9, light: false })); assert.deepEqual([w.gnomes[0].x, w.gnomes[0].y, w.gnomes[1].x, w.gnomes[1].y], [-T.HX, -T.HY, T.HX, T.HY]);
    w = bare(); w.gnomes[0].x = 0; run(w, 1, (_, i) => (i ? still() : { x: 5, y: 0, light: false })); assert(Math.abs(w.gnomes[0].x - plain) < 0.001, 'a stick pushed past its edge is no faster');
    // around bushes, the pond and trees
    for (const arena of MEADOWS) { w = R.create({ count: 2, arena, random: rng(3) }); w.owl.t = 1e9; const s = w.gnomes[0], block = w.blocks[0]; s.x = block.x - block.rx - 120; s.y = block.y + block.ry * 0.25; run(w, 10, (_, i) => (i ? still() : { x: 1, y: 0, light: false }), () => { assert(!R.blocked(w, s.x, s.y, T.r * 0.99), `${arena}: walked into a ${block.type}`); return false; }); assert(s.x > block.x + block.rx, `${arena}: the gnome must slide around a ${block.type}`); }

    // Boo! Out of the dark into a lantern
    const meet = (jar, set) => { const w = bare(), [a, b] = w.gnomes; b.x = 0; a.x = -160; b.jar = jar; set?.(a, b, w); return { w, a, b, ev: run(w, 2, (_, i) => (i ? { x: 0, y: 0, light: true } : { x: 1, y: 0, light: false }), (_, all) => all.some((e) => e.type === 'scare' || e.type === 'saved')) }; };
    let m = meet(10), e = m.ev.find((x) => x.type === 'scare'); assert.deepEqual(e, { type: 'scare', i: 1, by: 0, lost: 4, got: 2 }); assert.deepEqual([m.a.jar, m.b.jar, m.b.lost, m.a.won, m.a.sneaks], [2, 6, 4, 2, 1]); assert.equal(m.b.lit, false); assert(m.b.stun > 0); assert.equal(m.w.flies.length, 2, 'the others fly off'); assert(m.w.flies.every((x) => x.free > 0));
    // they cannot be caught again at once, and the lantern stays down for a moment
    run(m.w, 0.5, (_, i) => ({ x: 0, y: 0, light: i === 1 })); assert.deepEqual([m.a.jar, m.b.jar, m.b.lit, m.w.flies.length], [2, 6, false, 2]);
    // right after a fright nothing more can happen to you; later it can
    ev = run(m.w, 2.5, (_, i) => (i ? { x: 0, y: 0, light: true } : toward(m.a, m.b.x, m.b.y))); assert(!types(ev).includes('scare'), 'safe for a while'); m.w.flies = []; ev = run(m.w, 4, (_, i) => (i ? { x: 0, y: 0, light: true } : toward(m.a, m.b.x, m.b.y))); assert.equal(ev.filter((x) => x.type === 'scare').length, 1, 'and then again');
    for (const [jar, lost, got] of [[1, 1, 1], [2, 2, 2], [4, 2, 2], [5, 3, 2], [20, 6, 2], [33, 8, 2]]) { m = meet(jar); e = m.ev.find((x) => x.type === 'scare'); assert.deepEqual([e.lost, e.got, m.b.jar, m.a.jar, m.w.flies.length], [lost, got, jar - lost, got, lost - got], `a jar of ${jar}`); }
    assert(!types(meet(0).ev).includes('scare'), 'an empty jar has nothing to lose');
    assert(!types(meet(9, (a) => { a.rest = 9; }).ev).includes('scare'), 'out of breath after a Boo');
    assert(!types(meet(9, (a, b) => { b.safe = 9; }).ev).includes('scare'));
    // dark meets dark, light meets light: nothing
    for (const lights of [[false, false], [true, true]]) { w = bare(); [a, b] = w.gnomes; b.x = 0; a.x = -160; a.jar = b.jar = 9; ev = run(w, 2, (_, i) => ({ x: i ? 0 : 1, y: 0, light: lights[i] })); assert(!types(ev).includes('scare')); assert.deepEqual([a.jar, b.jar], [9, 9]); assert(b.x - a.x >= T.r * 1.49, 'gnomes push each other aside'); }
    // the jar lid
    m = meet(10, (a, b) => { b.lid = true; }); assert.deepEqual(m.ev.find((x) => x.type === 'saved'), { type: 'saved', i: 1, by: 0 }); assert.deepEqual([m.b.jar, m.b.lid, m.a.jar, m.b.stun], [10, false, 0, 0]); assert(m.b.safe > 0 && m.a.rest > 0);

    // the owl: it hoots, then comes for a lantern that is still up
    const owl = (lights, set) => { const w = bare(); w.owl.t = 0.01; w.gnomes[0].jar = 9; w.gnomes[1].jar = 9; set?.(w); const ev = run(w, 12, (w, i) => ({ x: 0, y: 0, light: lights(w, i) }), (_, all) => all.some((e) => e.type === 'gone')); return { w, ev, a: w.gnomes[0], b: w.gnomes[1] }; };
    let o = owl(() => true); assert.deepEqual(types(o.ev).filter((x) => x !== 'on' && x !== 'off'), ['hoot', 'dive', 'scare', 'gone']); e = o.ev.find((x) => x.type === 'scare'); assert.equal(e.by, null); assert.deepEqual([e.lost, e.got], [5, 0]); assert.deepEqual([o.a.jar + o.b.jar, o.w.flies.length], [13, 5], 'half of one jar gets out'); assert(o.w.gnomes[e.i].stun > 0);
    o = owl((w) => w.owl.state === 'away'); assert.deepEqual(types(o.ev).filter((x) => x === 'scare' || x === 'hoot' || x === 'gone'), ['hoot', 'gone'], 'lanterns down: the owl finds nobody'); assert.deepEqual([o.a.jar, o.b.jar], [9, 9]);
    o = owl((w, i) => i === 1); assert.equal(o.ev.find((x) => x.type === 'scare').i, 1, 'it takes the one with the lantern'); assert.deepEqual([o.a.jar, o.b.jar], [9, 4]);
    o = owl(() => true, (w) => { w.gnomes[0].lid = true; w.gnomes[1].lid = true; }); assert(types(o.ev).includes('saved') && !types(o.ev).includes('scare')); assert.deepEqual([o.a.jar, o.b.jar], [9, 9]);
    o = owl(() => true, (w) => { w.gnomes[0].jar = 1; w.gnomes[1].jar = 1; }); assert.equal(o.ev.find((x) => x.type === 'scare').lost, 1); o = owl(() => true, (w) => { w.gnomes[0].jar = 0; w.gnomes[1].jar = 0; }); assert.equal(o.ev.find((x) => x.type === 'scare').lost, 0);
    w = bare(); w.owl.t = 0.01; const warned = run(w, 30, still, (_, all) => all.some((x) => x.type === 'dive')); assert(Math.abs(w.time - T.owlWarn) < 0.05, 'the hoot comes a good moment before the owl'); assert.equal(warned[0].type, 'hoot');
    w = bare(); w.owl.t = 0.01; w.time = T.night - T.dawn - 2; assert(!types(run(w, 5)).includes('hoot'), 'no owl in the morning');

    // the golden firefly: three, and shy of light
    w = bare(); [a, b] = w.gnomes; b.y = 300; f = bug(w, -300 + 150, 0, 'gold'); run(w, 2.5, (_, i) => ({ x: i ? 0 : 1, y: 0, light: i === 0 })); assert.equal(a.jar, 0, 'it flees from a lantern faster than the lantern walks'); assert(len(f.x - a.x, f.y - a.y) > 120);
    w = bare(); [a, b] = w.gnomes; f = bug(w, -300 + 150, 0, 'gold'); ev = run(w, 2.5, (w, i) => (i ? still() : { ...toward(w.gnomes[0], f.x, f.y), light: false }), (w) => w.gnomes[0].jar > 0); assert.deepEqual([a.jar, a.caught], [T.gold, T.gold]); assert.equal(ev.find((x) => x.type === 'caught').kind, 'gold');
    w = bare(); w.goldIn = 0.01; ev = run(w, 0.1); assert.equal(ev[0].type, 'gold'); assert.equal(w.flies.filter((x) => x.kind === 'gold').length, 1); assert(Math.abs(w.flies[0].x) > T.HX - 60, 'it comes in from the side'); w.goldIn = 0.01; run(w, 0.1); assert.equal(w.flies.filter((x) => x.kind === 'gold').length, 1, 'never two at once');

    // mushrooms
    for (const type of Object.keys(R.ITEMS)) { w = bare(); [a, b] = w.gnomes; w.items.push({ id: 9, type, x: -200, y: 0, t: 1 }); ev = run(w, 1.5, (_, i) => ({ x: i ? 0 : 1, y: 0, light: false }), (_, all) => all.length > 0); assert.deepEqual(ev[0], { type: 'item', i: 0, item: type, x: -200, y: 0 }); assert.equal(w.items.length, 0); assert(type === 'lid' ? a.lid === true : a[type] > R.ITEMS[type].t - 0.1, type); }
    w = bare(); w.items.push({ id: 9, type: 'honey', x: 0, y: 300, t: 0 }); ev = run(w, T.itemLife + 0.5); assert.deepEqual(types(ev), ['wilt']); assert.equal(w.items.length, 0);
    w = bare(); w.itemIn = 0.01; w.random = rng(5); w.flies = []; ev = run(w, 0.1); assert.equal(ev[0].type, 'sprout'); const q = w.items[0]; assert(R.ITEMS[q.type] && w.gnomes.every((s) => len(s.x - q.x, s.y - q.y) >= 150), 'a mushroom never comes up under a gnome');
    // honey calls them in the dark, from further than a lantern, and runs out
    w = bare(); [a, b] = w.gnomes; a.honey = 7; f = bug(w, -300 + T.lure + 50, 0); ev = run(w, 8); assert.equal(a.jar, 1); assert.equal(a.lit, false); assert.deepEqual(types(ev), ['caught', 'spent']); assert.equal(a.honey, 0);
    w = bare(); [a, b] = w.gnomes; a.swift = 0.5; assert.deepEqual(run(w, 1).map((x) => [x.type, x.item]), [['spent', 'swift']]);
    // frightened: no walking and no lantern for a moment
    w = bare(); [a, b] = w.gnomes; a.stun = 0.5; run(w, 0.4, () => ({ x: 1, y: 0, light: true })); assert.deepEqual([a.x, a.lit], [-300, false]); run(w, 0.3, () => ({ x: 1, y: 0, light: true })); assert(a.x > -300 && a.lit);

    // fireflies never run out, and never crowd
    w = R.create({ count: 4, arena: 'meadow', random: rng(8) }); w.flies = []; w.owl.t = 1e9; run(w, 30); const some = w.flies.filter((x) => x.kind === 'plain').length; assert(some >= 15 && some <= T.flies(4), `new fireflies in half a minute: ${some}`); run(w, 29); assert(w.flies.filter((x) => x.kind === 'plain').length <= T.flies(4));

    // sunrise
    w = bare(3); const [p0, p1, p2] = w.gnomes; p0.jar = 4; p1.jar = 9; p2.jar = 4; ev = run(w, T.night + 1); assert.deepEqual(types(ev), ['dawn', 'end']); assert(w.over && Math.abs(w.time - T.night) < 0.02); assert.deepEqual(w.gnomes.map((s) => s.place), [2, 1, 2], 'equal jars share a place'); assert.equal(R.sun(w), 1); assert.deepEqual(R.step(w, [], DT), [], 'nothing happens after the end');
    w = bare(); w.time = T.night - T.dawn / 2; assert.equal(R.sun(w), 0.5); w.time = 10; assert.equal(R.sun(w), 0);

    // the same night twice, from the same start
    const twice = () => { const { w } = night(['hard', 'easy', 'medium', 'hard'], 'pond', 77); return JSON.stringify({ ...w, random: 0, kind: 0 }); }; assert.equal(twice(), twice(), 'a night must not depend on anything but its random numbers');
    // meadows: never the same two nights running, and all three before one comes again
    for (const n of [2, 3, 5]) for (let seed = 1; seed < 40; seed++) { const way = R.route(n, rng(seed)); assert.equal(way.length, n); way.forEach((m, i) => { assert(R.ARENAS[m]); if (i) assert.notEqual(m, way[i - 1]); }); assert.equal(new Set(way.slice(0, 3)).size, Math.min(3, n)); }
    return 'rules: lantern, Boo, lid, owl, golden firefly, mushrooms, sunrise';
  },

  nights() {
    const out = [];
    for (const n of [2, 4, 8]) {
      let best = 0, low = 1e9, high = 0, sum = 0, count = 0; const seen = {};
      for (let k = 0; k < 36; k++) {
        const level = ['easy', 'medium', 'hard'][k % 3], { w, seen: s } = night(Array(n).fill(level), MEADOWS[(k / 3 | 0) % 3], 40 + k); for (const t in s) seen[t] = (seen[t] || 0) + s[t];
        assert(Math.abs(w.time - T.night) < 0.02, 'a night lasts exactly as long as it says'); assert(s.hoot >= 2 && s.hoot <= 5, `the owl came ${s.hoot} times`); assert.equal(s.dawn, 1);
        for (const g of w.gnomes) { assert.equal(g.jar, g.caught - g.lost + g.won, 'every firefly in a jar was caught or won'); assert(g.jar >= 0 && Number.isInteger(g.jar)); assert(Number.isFinite(g.x + g.y) && Math.abs(g.x) <= T.HX && Math.abs(g.y) <= T.HY && !R.blocked(w, g.x, g.y, T.r * 0.99), 'a gnome left the meadow'); assert(g.caught >= 3, `${level} ${n}: a computer caught only ${g.caught}`); sum += g.jar; count++; }
        for (const f of w.flies) assert(Number.isFinite(f.x + f.y) && Math.abs(f.x) <= T.HX + 10 && Math.abs(f.y) <= T.HY + 10); assert(w.flies.length <= T.flies(n) + 40);
        const top = Math.max(...w.gnomes.map((g) => g.jar)); best += top / 36; low = Math.min(low, top); high = Math.max(high, top);
      }
      assert(best > 18 && best < 60, `the fullest jar with ${n}: ${best}`); assert(seen.boo > 20 && seen.item > 30 && seen.golden > 3 && seen.owl > 2 && seen.saved > 3, JSON.stringify(seen));
      out.push(`${n} players: fullest jar ${low} to ${high}, usually ${Math.round(best)}, a jar ${Math.round(sum / count)}; a night has ${(seen.boo / 36).toFixed(1)} Boos, ${(seen.owl / 36).toFixed(1)} owl catches`);
    }
    return 'nights: ' + out.join('. ');
  },

  skill() {
    const out = []; for (const [a, b] of [['hard', 'medium'], ['medium', 'easy']]) for (const n of [2, 4, 8]) { const N = n === 8 ? 60 : 120; let won = 0; for (let k = 0; k < N; k++) { const levels = Array.from({ length: n }, (_, i) => ((i + (k / 4 | 0)) % 2 ? a : b)), { w } = night(levels, MEADOWS[k % 3], 500 + k), best = w.gnomes.filter((g) => g.place === 1); won += best.filter((g) => levels[g.i] === a).length / best.length; } const p = Math.round((won / N) * 100); out.push(`${a} over ${b} with ${n}: ${p}%`); assert(p >= 62, out.at(-1)); }
    return 'skill: ' + out.join(', ');
  },

  /* ----- in real Chrome, with real thumbs ----- */
  two: () => browser(2, { nights: 2, bots: 0 }, async (o, h) => {
    const { tv, phones } = o; await h.start(); assert.match(await h.ask(phones[1], () => document.querySelector('.pad-head').textContent), /Fill your jar|Lantern/); let dawn = false; const look = setInterval(() => h.ask(tv, () => FireflyGame.phase === 'play' && FireflyRules.sun(FireflyGame.w) > 0.5).then((v) => { if (v && !dawn) { dawn = true; h.shot('two-dawn'); } }).catch(() => {}), 400);
    try { await h.thumbs(phones, () => h.phase('results')); } finally { clearInterval(look); } const end = await h.ask(tv, () => ({ title: document.querySelector('.results h2').textContent, rows: [...document.querySelectorAll('.places li')].map((n) => n.textContent), total: FireflyGame.total })); assert.equal(end.rows.length, 2); assert(end.total[0] >= 8 && end.total[1] >= 8, `two thumbs must fill a jar: ${end.total}`); assert(dawn, 'nobody saw the sun come up'); await h.shot('two-results');
    // a rematch starts with empty jars
    await h.tap(phones[0], 'Play again'); await h.until(tv, () => party.phase === 'play' && FireflyGame.no === 0 && FireflyGame.total.every((x) => x === 0)); await h.playing(); return `two phones, a whole game at real speed: ${end.title} ${end.rows.join(' | ')}. Rematch started.`;
  }),
  eight: () => browser(3, { nights: 2, bots: 5 }, async (o, h) => {
    const { tv, phones } = o; await h.start(); assert.equal(await h.ask(tv, () => party.players.length), 8); await h.wait(2500); await h.shot('eight-night'); await h.hurry(3); let board = false; const look = setInterval(() => h.ask(tv, () => FireflyGame.phase === 'score').then((v) => { if (v && !board) { board = true; setTimeout(() => h.shot('eight-board').catch(() => {}), 1300); } }).catch(() => {}), 300);
    try { await h.thumbs(phones, () => h.phase('results')); } finally { clearInterval(look); } assert(board, 'nobody saw the scores between the nights'); await h.shot('eight-results'); const rows = await h.ask(tv, () => [...document.querySelectorAll('.places li')].map((n) => n.textContent)); assert.equal(rows.length, 8); await h.tap(phones[0], 'Play again'); await h.playing(); return `eight players, a whole game: ${rows.slice(0, 3).join(' | ')}. Rematch started.`;
  }),
  lost: () => browser(3, { nights: 5, bots: 5 }, async (o, h) => {
    const { tv, phones } = o, [a, b, c] = phones, set = (p, off) => h.ask(p, (v) => { if (v) { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); } else { delete document.hidden; delete document.visibilityState; } document.dispatchEvent(new Event('visibilitychange')); }, off), says = (t) => h.until(tv, (x) => document.querySelector('.party h2')?.textContent.includes(x), t);
    await h.until(b, () => /You.re in/.test(document.querySelector('.say')?.textContent)); await h.start(); await h.wait(150); assert.match(await h.ask(b, () => document.querySelector('.pad-head').textContent), /Fill your jar/, 'the phone must say what to do as soon as the night starts');
    // a held button lights the lantern, and letting go puts it out
    const at = await h.ask(a, () => { const r = document.querySelector('[data-button="light"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }), hold = await a.page.touchscreen.touchStart(...at); await h.until(tv, () => FireflyGame.w.gnomes[0].lit); await h.wait(300); assert.equal(await h.ask(tv, () => FireflyGame.w.gnomes[0].lit), true, 'it stays up while the thumb is down'); await hold.end(); await h.until(tv, () => !FireflyGame.w.gnomes[0].lit);
    // frames, while eight gnomes are out
    await h.wait(2500); const slow = await h.ask(tv, () => new Promise((done) => { const times = []; let last = 0, n = 0; const f = (t) => { if (last) times.push(t - last); last = t; ++n < 180 ? requestAnimationFrame(f) : done({ mid: times.sort((x, y) => x - y)[90], worst: times[175] }); }; requestAnimationFrame(f); })), cost = await h.ask(tv, () => { const m = (f) => { const l = []; for (let i = 0; i < 90; i++) { const t = performance.now(); f(); l.push(performance.now() - t); } return +l.sort((x, y) => x - y)[86].toFixed(2); }; return { step: FireflyGame.phase === 'play' ? m(() => FireflyGame.step(1 / 60)) : 0, draw: m(() => FireflyGame.draw(0)) }; }); assert(cost.step < 8 && cost.draw < 8, JSON.stringify(cost));
    // a phone locks: everything waits, then goes on by itself
    await set(b, true); await says('Waiting for Sam'); const t0 = await h.ask(tv, () => FireflyGame.w.time); await h.wait(400); assert.equal(await h.ask(tv, () => FireflyGame.w.time), t0, 'the meadow must stand still'); await set(b, false); await h.playing(); await h.until(tv, (t) => FireflyGame.w.time > t || FireflyGame.no > 0, t0);
    // play on without it: a computer steers, until the phone is back
    await set(b, true); await says('Waiting for Sam'); await h.tap(a, 'Play on without them'); await h.playing(); assert.equal(await h.ask(tv, () => party.players[1].auto), true); await h.until(tv, () => { const { x, y } = party.players[1].pad; return x || y || FireflyGame.phase !== 'play'; }); await set(b, false); await h.until(tv, () => !party.players[1].auto); await h.until(b, () => phone.view === 'pad');
    // a phone reloads and has its controls again
    await c.page.reload(); await h.until(c, () => window.phone?.view === 'pad'); await h.playing();
    // somebody pauses and goes on; somebody leaves; the leader ends it
    await b.page.tap('.strip .icon-btn'); await h.tap(b, 'Pause the game', 'dialog .btn'); await h.until(tv, () => party.paused); await h.tap(b, 'Continue'); await h.playing(); await c.page.tap('.strip .icon-btn'); await h.tap(c, 'Leave the game', 'dialog .btn'); await h.until(tv, () => party.players[2].auto); await h.wait(500); assert.equal(await h.ask(tv, () => party.phase), 'play');
    await h.ask(tv, () => party.pause('menu')); await h.tap(a, 'End this game'); await h.until(tv, () => party.phase === 'lobby'); return `held lantern, lost phones, reload, pause, leaving. Frames: ${slow.mid.toFixed(1)} ms, slowest ${slow.worst.toFixed(1)}; step ${cost.step} ms, draw ${cost.draw} ms`;
  }),
};

/** One TV and some phones; h has the hands. */
const browser = async (many, { nights, bots }, play) => {
  const fs = require('fs'), dir = path.join(require('os').tmpdir(), 'cozy-check', 'firefly-jar'); fs.mkdirSync(dir, { recursive: true });
  const o = await require('../tools/browser.js').openPhones('firefly-jar', many, { options: { settings: { sound: false, speed: 'quick' }, 'firefly-jar:party': { options: { nights, level: 'medium' }, bots } } }), { tv } = o;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), ask = (p, f, ...a) => p.page.evaluate(f, ...a), until = (p, f, ...a) => p.page.waitForFunction(f, { timeout: 20000, polling: 50 }, ...a), h = {
    wait, ask, until, phase: (n) => ask(tv, (x) => party.phase === x, n), playing: () => until(tv, () => party.phase === 'play' && !party.paused && !party.counting && FireflyGame.phase === 'play'), shot: (n) => tv.page.screenshot({ path: `${dir}/${n}.png` }),
    async tap(p, text, sel = '.choices .btn') { await until(p, (t, s) => [...document.querySelectorAll(s)].some((b) => b.textContent.includes(t) && !b.disabled && b.offsetParent), text, sel); await wait(280); const [x, y] = await ask(p, (t, s) => { const b = [...document.querySelectorAll(s)].find((n) => n.textContent.includes(t) && !n.disabled); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, text, sel); await p.page.touchscreen.tap(x, y); },
    async start() { await h.tap(o.phones[0], 'Start'); await until(tv, () => window.FireflyGame); await h.playing(); },
    hurry: (n) => ask(tv, (k) => { setInterval(() => { for (let i = 0; i < k - 1 && party.phase === 'play' && !party.frozen && FireflyGame.phase === 'play'; i++) FireflyGame.step(1 / 60); }, 16); }, n),
    /** Every phone is played by two real thumbs: one steers to the nearest firefly, the other holds the lantern up, and lets go when the owl hoots. */
    async thumbs(list, done) {
      let over = false; const one = async (p, i) => {
        const mid = (s) => ask(p, (q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && [r.left + r.width / 2, r.top + r.height / 2]; }, s); let left = null, right = null; const drop = async () => { if (right) { await right.end().catch(() => {}); right = null; } };
        while (!over) {
          const aim = await ask(tv, (n) => { if (party.phase !== 'play' || FireflyGame.phase !== 'play' || party.frozen) return null; const { w } = FireflyGame, s = w.gnomes[n]; let best = null, d = 1e9; for (const f of w.flies) { const q = Math.hypot(f.x - s.x, f.y - s.y); if (f.kind === 'plain' && q < d) { d = q; best = f; } } return [best ? best.x - s.x : 0, best ? best.y - s.y : 0, w.owl.state === 'warn' || w.owl.state === 'dive' ? 0 : 1]; }, i).catch(() => null);
          const at = await mid('.zone.left').catch(() => null); if (!aim || !at) { if (left) { await left.end().catch(() => {}); left = null; } await drop(); await wait(90); continue; }
          const n = len(aim[0], aim[1]) || 1, x = at[0] + (aim[0] / n) * 85, y = at[1] + (aim[1] / n) * 85; try { if (!left) left = await p.page.touchscreen.touchStart(...at); await left.move(x, y); if (!aim[2]) await drop(); else if (!right) right = await p.page.touchscreen.touchStart(...(await mid('[data-button="light"]'))); } catch { left = right = null; } await wait(70);
        } if (left) await left.end().catch(() => {}); await drop();
      };
      const all = list.map(one), end = Date.now() + 260000; try { while (!(await done())) { assert(Date.now() < end, 'the game takes too long'); await wait(200); } } finally { over = true; await Promise.all(all); }
    },
  };
  try { const text = await play(o, h); assert.deepEqual([tv, ...o.phones].flatMap((p) => p.errors).filter((e) => !/WebSocket/.test(e)), []); return text; } catch (e) { await h.shot('failed').catch(() => {}); console.error('Picture: ' + dir + '/failed.png', tv.errors); throw e; } finally { await o.close(); }
};

const wanted = process.argv.slice(2), quick = ['rules', 'nights', 'skill'];
if (wanted.length === 1) Promise.resolve().then(() => parts[wanted[0]]()).then((t) => { console.log('ok  ' + t); process.exit(0); }, (e) => { console.error(`FAILED ${wanted[0]}\n`, e); process.exit(1); });
else Promise.all((wanted.length ? [wanted] : quick.map((p) => [p])).map(async (list) => { let bad = 0; for (const p of list) bad += (await new Promise((r) => spawn(process.execPath, [__filename, p], { stdio: 'inherit' }).on('close', r))) ? 1 : 0; return bad; })).then((n) => process.exit(n.some(Boolean) ? 1 : 0)); // the browser parts one after another
