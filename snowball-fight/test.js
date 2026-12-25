// node snowball-fight/test.js            the rules and the computers, without a browser, about 20 seconds
// node snowball-fight/test.js two        a whole game with two real phones, at real speed, and a rematch, about 90 seconds
// node snowball-fight/test.js eight      eight players, three phones among them, three times as fast
// node snowball-fight/test.js lost       phones that lock, reload and leave; pausing; frame times
// The last three open Chrome: run them one after another.
const assert = require('assert'), path = require('path'), { spawn } = require('child_process');
const R = require('./rules.js'), A = require('./ai.js'), { rng } = require('../shared/core.js');
const YARDS = Object.keys(R.ARENAS), DT = 1 / 60, T = R.T, still = () => ({ x: 0, y: 0, throw: false, slide: false }), len = Math.hypot;
const world = (count = 2, arena = 'garden', seed = 1) => R.create({ count, arena, random: rng(seed) });
/** A yard with nothing in it, no blizzard and no parcels: two penguins and whatever the test puts there. */
const bare = (count = 2) => { const w = world(count); w.blocks = []; w.zone.calm = 1e9; w.giftIn = 1e9; w.penguins.forEach((p, i) => place(p, -300 + i * 600, i > 1 ? 280 : 0, { face: i ? Math.PI : 0 })); return w; };
/** Runs a world with inputs(w, i) and gathers the events. */
const run = (w, seconds, inputs = () => still(), until = () => false) => { const all = []; for (let n = 0; n < Math.round(seconds * 60) && !until(w); n++) all.push(...R.step(w, w.penguins.map((p, i) => inputs(w, i, n)), DT)); return all; };
const place = (p, x, y, more = {}) => Object.assign(p, { x, y, vx: 0, vy: 0, ...more }), has = (log, type) => log.some((e) => e.type === type), count = (log, type) => log.filter((e) => e.type === type).length;
/** One press of Throw by the first penguin, at the very start. */
const once = (w, i, n) => ({ ...still(), throw: !i && !n });
/** A whole round of computers. sky changes only what those on clouds do. */
const round = (levels, arena, seed) => {
  const w = world(levels.length, arena, seed), own = levels.map((_, i) => rng(seed * 31 + i)), minds = own.map((r) => A.mind(r)), inputs = levels.map(still), log = [];
  while (!w.over && w.time < 120) { w.penguins.forEach((p, i) => A.think(w, p, minds[i], levels[i], own[i], DT, inputs[i])); for (const e of R.step(w, inputs, DT)) log.push({ ...e, at: w.time }); for (const p of w.penguins) assert([p.x, p.y, p.vx, p.vy, p.face].every(Number.isFinite), 'a penguin got lost in the numbers'); }
  return { w, log };
};

const parts = {
  rules() {
    // yards: everybody has room, nothing stands on a starting place or outside the fence
    for (const arena of YARDS) for (let n = 2; n <= 8; n++) for (let seed = 1; seed <= 5; seed++) {
      const w = world(n, arena, seed), name = `${arena} ${n} ${seed}`; assert.equal(w.penguins.length, n); assert(w.blocks.length >= 4, name + ': nowhere to hide');
      w.penguins.forEach((p, i) => { assert(Math.abs(p.x) < w.a - T.r && Math.abs(p.y) < w.b - T.r, name + ': starts outside'); assert(R.calm(w, p.x, p.y) > 0); w.blocks.forEach((k) => assert(len(k.x - p.x, k.y - p.y) > k.r + 100, name + ': starts in a heap')); w.penguins.slice(i + 1).forEach((q) => assert(len(p.x - q.x, p.y - q.y) > (n > 6 ? 200 : 260), name + ': starts too close')); });
      w.blocks.forEach((k, i) => { assert(Math.abs(k.x) < w.a - k.r && Math.abs(k.y) < w.b - k.r, name + ': a heap in the fence'); w.blocks.slice(i + 1).forEach((o) => assert(len(k.x - o.x, k.y - o.y) > 20, name + ': two heaps in one place')); });
      if (arena === 'pines') assert(w.blocks.some((k) => k.type === 'tree')); if (arena === 'pond') assert(w.ice && w.blocks.every((k) => !R.onIce(w, k.x, k.y)));
    }
    // walking: the stick moves, the fence and the heaps stop
    { const w = bare(); run(w, 1, (v, i) => ({ ...still(), x: i ? 0 : 1 })); assert(w.penguins[0].x > -300 + T.walk * 0.8 && Math.abs(w.penguins[0].face) < 0.05); run(w, 6, (v, i) => ({ ...still(), x: i ? 0 : -1, y: i ? 0 : -1 })); assert.equal(w.penguins[0].x, -w.a + T.r); assert.equal(w.penguins[0].y, -w.b + T.r); }
    { const w = bare(); w.blocks.push({ id: 99, type: 'mound', x: -150, y: 0, r: 36, hp: 3 }); run(w, 2, (v, i) => ({ ...still(), x: i ? 0 : 1 })); assert(len(w.penguins[0].x + 150, w.penguins[0].y) > 36 + T.r * 0.8, 'walked into a heap'); }
    // standing still turns to the nearest one
    { const w = bare(3); place(w.penguins[0], 0, 0, { face: 0 }); place(w.penguins[1], -200, 0); place(w.penguins[2], 0, 300); run(w, 1); assert(Math.abs(R.wrap(w.penguins[0].face - Math.PI)) < 0.05, 'does not look at the nearest'); }
    // a throw: flies, costs a snowball, lands after its reach; three in hand, scooped again one by one
    { const w = bare(); place(w.penguins[1], 0, 300); w.penguins[0].face = 0; const log = run(w, 0.1, once); assert(has(log, 'throw')); assert.equal(w.balls.length, 1); assert.equal(w.penguins[0].ammo, T.ammo - 1); const b = w.balls[0], x0 = b.x; assert(Math.abs(b.vy) < 1 && b.vx > T.speed * 0.99); const end = run(w, 2, undefined, (v) => !v.balls.length); assert(has(end, 'poof')); assert(Math.abs(b.x - x0 + T.speed * 0.1 - T.reach) < 30, 'reach ' + (b.x - x0)); }
    { const w = bare(); place(w.penguins[1], 0, 300); const log = run(w, 1.2, (v, i) => ({ ...still(), throw: !i })); assert.equal(count(log, 'throw'), T.ammo + 1, 'three in hand, and one scooped in that time'); run(w, T.scoop * T.ammo + 0.2); assert.equal(w.penguins[0].ammo, T.ammo); }
    // it bends to somebody who stands nearly in line, and to nobody else
    const shot = (off) => { const w = bare(); place(w.penguins[1], 300 * Math.cos(off), 300 * Math.sin(off) - 0, {}); place(w.penguins[0], 0, 0, { face: 0, still: -9 }); const log = run(w, 1.5, once); return log.find((e) => e.type === 'hit'); };
    assert(shot(0) && shot(0.2) && shot(-0.2), 'a throw nearly in line must hit'); assert(!shot(0.4) && !shot(-0.5), 'a throw far off must miss');
    // three hits make a snowman, and the thrower gets the credit; right after a hit nothing can hit
    { const w = bare(3); place(w.penguins[2], 0, 300); place(w.penguins[0], 0, 0, { face: 0 }); place(w.penguins[1], 250, 0); const log = run(w, 6, (v, i, n) => ({ ...still(), throw: !i && n % 80 === 0 }), (v) => !R.up(v.penguins[1])); assert.equal(count(log, 'hit'), 3); assert.deepEqual(log.filter((e) => e.type === 'hit').map((e) => e.warm), [2, 1, 0]); const out = log.find((e) => e.type === 'out'); assert(out && out.i === 1 && out.by === 0); assert(w.blocks.some((k) => k.type === 'snowman' && k.owner === 1)); assert.equal(w.penguins[1].place, 3); }
    { const w = bare(); place(w.penguins[0], 0, 0, { face: 0 }); place(w.penguins[1], 200, 0); w.penguins[0].power = { type: 'rapid', t: 9 }; const log = run(w, 0.8, (v, i) => ({ ...still(), throw: !i })); assert(count(log, 'throw') >= 4); assert.equal(count(log, 'hit'), 1, 'hit again while it still blinks'); }
    // heaps stop snowballs, three times
    { const w = bare(); place(w.penguins[0], 0, 0, { face: 0, still: -99 }); place(w.penguins[1], 300, 0, { still: -99 }); w.blocks.push({ id: 99, type: 'mound', x: 150, y: 0, r: 36, hp: T.mound }); const log = run(w, 5, (v, i, n) => ({ ...still(), throw: !i && n % 70 === 0 && n < 280 })); assert.equal(count(log, 'chip'), 2); assert.equal(count(log, 'crumble'), 1); assert.equal(count(log, 'hit'), 1, 'the fourth one gets through'); assert(!w.blocks.length); }
    // sliding: fast, and too low to hit
    { const w = bare(); place(w.penguins[1], 0, 300); const log = run(w, T.slideTime, (v, i, n) => ({ ...still(), x: i ? 0 : 1, slide: !i && !n })); assert(has(log, 'slide')); assert(w.penguins[0].x > -300 + T.slide * T.slideTime * 0.75); run(w, 0.1); assert.equal(w.penguins[0].state, 'walk'); assert(!has(run(w, 1, (v, i) => ({ ...still(), slide: !i })), 'slide'), 'sliding needs a rest'); }
    { const w = bare(); place(w.penguins[0], 0, 0, { face: 0 }); place(w.penguins[1], 190, -90, { face: Math.PI / 2 }); const log = run(w, 1.2, (v, i, n) => ({ ...still(), throw: !i && !n, y: i ? 1 : 0, slide: !!i && n === 8 })); assert(has(log, 'slide') && !has(log, 'hit'), 'a sliding penguin was hit'); }
    // what is in the parcels
    const gift = (type, more = {}) => { const w = bare(); place(w.penguins[0], 0, 0, { face: 0, still: -99, ...more }); place(w.penguins[1], 260, 0, { still: -99 }); w.gifts.push({ id: 77, type, x: 0, y: 0, t: 5, wait: 0 }); const log = run(w, DT * 2); assert(log.some((e) => e.type === 'gift' && e.gift === type && e.i === 0), type + ' was not picked up'); assert(!w.gifts.length); return w; };
    { const w = gift('triple'); const log = run(w, 0.1, once); assert.equal(w.balls.length, 3); assert.equal(w.penguins[0].power.n, R.GIFTS.triple.n - 1); run(w, 8, (v, i, n) => ({ ...still(), throw: !i && n % 30 === 0 })); assert.equal(w.penguins[0].power, null, 'the triple throw never ends'); assert(log.length); }
    { const w = gift('giant'); w.blocks.push({ id: 99, type: 'mound', x: 130, y: 0, r: 36, hp: T.mound }); const log = run(w, 2, once); assert(has(log, 'crumble'), 'the giant one must roll through a heap'); const hit = log.find((e) => e.type === 'hit'); assert(hit && hit.big && hit.warm === T.warm - 2); assert.equal(w.penguins[0].power, null); }
    { const w = gift('rapid'); const log = run(w, 2, (v, i) => ({ ...still(), throw: !i })); assert(count(log, 'throw') > 10); run(w, R.GIFTS.rapid.t); assert.equal(w.penguins[0].power, null); }
    { const w = gift('bouncy'); place(w.penguins[1], 0, 300); w.penguins[0].face = 0; const log = run(w, 3, once); assert(count(log, 'boing') >= 1, 'it must come back from the fence'); }
    { const w = gift('shield'); place(w.penguins[1], 250, 0, { face: Math.PI }); const log = run(w, 4, (v, i, n) => ({ ...still(), throw: !!i && n % 90 === 0 })); assert.equal(count(log, 'block'), 1); assert.equal(w.penguins[0].warm, T.warm - 2, 'only the first hit bounces off'); }
    { const w = gift('cocoa', { warm: 1 }); assert.equal(w.penguins[0].warm, 2); assert(w.penguins[0].boost > 0); const full = gift('cocoa'); assert.equal(full.penguins[0].warm, T.warm); }
    // parcels come by themselves, land in the calm, and never when nobody is cold does cocoa come
    { const w = world(4, 'garden', 3); w.zone.calm = 1e9; w.penguins.forEach((p) => (p.warm = T.warm)); const log = run(w, 60), got = log.filter((e) => e.type === 'parcel'); assert(got.length >= 6, 'too few parcels: ' + got.length); assert(!got.some((e) => e.gift === 'cocoa')); got.forEach((e) => { assert(Math.abs(e.x) < w.a - 60 && Math.abs(e.y) < w.b - 60); assert(w.blocks.every((k) => len(k.x - e.x, k.y - e.y) > k.r + 40), 'a parcel in a heap'); }); assert(has(log, 'melt')); }
    // the blizzard: it is announced, it costs a heart every few seconds, the last hit before it gets the credit, and it ends every round by itself
    const small = () => { const w = bare(3); Object.assign(w.zone, { t: 100, calm: 60, hold: 1e6, tx: 0, ty: 0 }); place(w.penguins[2], 0, 0); return w; }; // the blizzard has left only the middle
    { const w = bare(); w.zone.calm = 5; const log = run(w, 5); assert(has(log, 'storm')); assert.equal(w.zone.f, 1); run(w, 20); assert(w.zone.f < 0.7); }
    { const w = small(); place(w.penguins[0], w.a - 40, w.b - 40, { last: { by: 1, t: -9 } }); place(w.penguins[1], 0, 60); const log = run(w, T.freeze * 3 + 0.2, undefined, (v) => !R.up(v.penguins[0])); assert.equal(count(log, 'frost'), 3); assert.equal(log.find((e) => e.type === 'out').by, null, 'an old hit gets no credit'); assert.equal(w.penguins[1].warm, T.warm, 'the middle must stay calm'); }
    { const w = small(); place(w.penguins[0], w.a - 40, w.b - 40, { warm: 1 }); place(w.penguins[1], 0, 60); w.penguins[0].last = { by: 1, t: w.time }; const log = run(w, T.freeze + 0.2); assert.equal(log.find((e) => e.type === 'out')?.by, 1, 'a fresh hit keeps its credit'); }
    for (const arena of YARDS) { const w = world(8, arena, 4); run(w, 120, undefined, (v) => v.over); assert(w.over && w.time < 100, arena + ': a round where nobody moves must end, took ' + w.time); }
    // clouds: snow from above slows, and never costs a heart
    { const w = bare(3); place(w.penguins[0], 0, 0); place(w.penguins[1], 300, 0); Object.assign(w.penguins[2], { state: 'cloud', t: 1, x: 300, y: 0, warm: 0, place: 3 }); const log = run(w, 1, (v, i, n) => ({ ...still(), throw: i === 2 && !n })), s = log.find((e) => e.type === 'splat'); assert(has(log, 'drop') && s, 'the cloud dropped nothing'); assert.deepEqual(s.got, [1]); assert(w.penguins[1].chill > 0); assert.equal(w.penguins[1].warm, T.warm); assert.equal(w.penguins[2].splats, 1);
      const a = bare(), b = bare(); b.penguins[0].chill = 2; for (const v of [a, b]) run(v, 1, (q, i) => ({ ...still(), x: i ? 0 : 1 })); assert(b.penguins[0].x < a.penguins[0].x - 80, 'snow from a cloud must slow'); const again = run(w, 3, (v, i, n) => ({ ...still(), throw: i === 2 && n === 100 })).find((e) => e.type === 'splat'); assert.deepEqual(again.got, [], 'nobody is slowed twice in a row'); }
    // the end of a round: places, shared places, and a winner who can't lose any more
    { const w = bare(3); const o = (i, by) => { w.penguins[i].warm = 1; w.penguins[i].last = { by, t: w.time }; w.penguins[i].cold = T.freeze; w.zone.rx = 0; }; w.zone.calm = -1e9; w.zone.small = 0; w.penguins[0].cold = T.freeze; w.penguins[0].warm = 1; run(w, DT); assert.equal(w.penguins[0].place, 3); w.penguins[1].warm = 1; w.penguins[1].cold = T.freeze; w.penguins[2].cold = 0; const log = run(w, DT); assert(w.over && has(log, 'end')); assert.deepEqual(w.penguins.map((p) => p.place), [3, 2, 1]); run(w, 10); assert(R.up(w.penguins[2]), 'the winner has won'); assert.deepEqual(R.score(w, [0, 1, 2]).map((p) => p.points), [0, 3, 5]); assert(o); }
    { const w = bare(2); w.zone.calm = -1e9; w.penguins.forEach((p) => { p.warm = 1; p.cold = T.freeze; }); run(w, DT); assert(w.over); assert.deepEqual(w.penguins.map((p) => p.place), [1, 1], 'going out together shares the place'); assert.deepEqual(R.score(w, [0, 0]).map((p) => p.points), [3, 3]); }
    // the way through the yards
    for (let seed = 0; seed < 50; seed++) { const list = R.route(7, rng(seed), true); assert.equal(list[0], 'garden'); assert.equal(new Set(list.slice(0, 4)).size, 4); list.forEach((x, i) => assert(x !== list[i - 1], 'the same yard twice in a row')); }
    return 'rules: yards, walking, throws, hits, heaps, sliding, parcels, blizzard, clouds, places';
  },
  rounds() {
    const times = { 2: [], 4: [], 8: [] }, seen = {}; let shared = 0, all = 0; for (const n of [2, 4, 8]) for (let seed = 0; seed < 42; seed++) { const { w, log } = round(Array(n).fill(['easy', 'medium', 'hard'][seed % 3]), YARDS[(seed + (seed / 4 | 0)) % 4], seed + 1); assert(w.over && w.time < 110, 'a round must end'); times[n].push(w.time); all++; shared += w.penguins.filter((p) => p.place === 1).length > 1; log.forEach((e) => { seen[e.type] = (seen[e.type] || 0) + 1; if (e.type === 'gift') seen[e.gift] = (seen[e.gift] || 0) + 1; }); }
    for (const type of ['throw', 'hit', 'out', 'chip', 'crumble', 'slide', 'parcel', 'block', 'storm', 'splat', ...Object.keys(R.GIFTS)]) assert(seen[type] > 5, `never saw "${type}" in 126 rounds`);
    assert(shared / all < 0.1, 'too many shared wins'); return 'rounds: ' + Object.entries(times).map(([n, t]) => { t.sort((a, b) => a - b); return `${n} players ${Math.round(t[4])} to ${Math.round(t[37])} s, usually ${Math.round(t[21])}`; }).join('; ') + `; shared wins ${shared} of ${all}`;
  },
  skill() {
    const out = []; for (const [a, b] of [['hard', 'medium'], ['medium', 'easy']]) for (const n of [2, 4, 8]) { const N = n === 2 ? 200 : 90; let won = 0; for (let k = 0; k < N; k++) { const levels = Array.from({ length: n }, (_, i) => ((i + (k / 4 | 0)) % 2 ? a : b)), { w } = round(levels, YARDS[k % 4], 500 + k), best = w.penguins.filter((p) => p.place === 1); won += best.filter((p) => levels[p.i] === a).length / best.length; } const p = Math.round((won / N) * 100); out.push(`${a} over ${b} with ${n}: ${p}%`); assert(p >= 60, out.at(-1)); }
    return 'skill: ' + out.join(', ');
  },

  /* ----- in real Chrome, with real thumbs ----- */
  two: () => browser(2, { rounds: 3, bots: 0 }, async (o, h) => {
    const { tv, phones } = o; await h.start(); await h.thumbs(phones, () => h.phase('results')); const end = await h.ask(tv, () => ({ title: document.querySelector('.results h2').textContent, rows: [...document.querySelectorAll('.places li')].map((n) => n.textContent), total: SnowGame.total })); assert.equal(end.rows.length, 2); assert(end.total[0] + end.total[1] >= 9, 'three rounds give at least nine points');
    // a rematch starts on another route, with fresh scores
    await h.tap(phones[0], 'Play again'); await h.until(tv, () => party.phase === 'play' && SnowGame.no === 0 && SnowGame.total.every((x) => x === 0)); await h.playing(); await h.shot('two-rematch'); return `two phones, a whole game at real speed: ${end.title} ${end.rows.join(' | ')}. Rematch started.`;
  }),
  eight: () => browser(3, { rounds: 3, bots: 5 }, async (o, h) => {
    const { tv, phones } = o; await h.start(); assert.equal(await h.ask(tv, () => party.players.length), 8); await h.hurry(3); let clouds = 0; const look = setInterval(() => h.ask(tv, () => SnowGame.w.penguins.slice(0, 3).some((p) => p.state === 'cloud')).then((v) => { if (v && !clouds++) h.shot('eight-clouds'); }).catch(() => {}), 500); try { await h.thumbs(phones, () => h.phase('results')); } finally { clearInterval(look); }
    assert(clouds, 'nobody saw a cloud'); await h.shot('eight-results'); const rows = await h.ask(tv, () => [...document.querySelectorAll('.places li')].map((n) => n.textContent)); assert.equal(rows.length, 8); await h.tap(phones[0], 'Play again'); await h.playing(); return `eight players, a whole game: ${rows.slice(0, 3).join(' | ')}. Rematch started.`;
  }),
  lost: () => browser(3, { rounds: 7, bots: 5 }, async (o, h) => {
    const { tv, phones } = o, [a, b, c] = phones, set = (p, off) => h.ask(p, (v) => { if (v) { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); } else { delete document.hidden; delete document.visibilityState; } document.dispatchEvent(new Event('visibilitychange')); }, off), says = (t) => h.until(tv, (x) => document.querySelector('.party h2')?.textContent.includes(x), t);
    await h.until(b, () => /You.re in/.test(document.querySelector('.say')?.textContent)); await h.start(); await h.wait(150); assert.match(await h.ask(b, () => document.querySelector('.pad-head').textContent), /last one warm|snow|Snow|cloud|!/, 'the phone must say what to do as soon as the round starts');
    // frames, while eight penguins fight
    const slow = await h.ask(tv, () => new Promise((done) => { const times = []; let last = 0, n = 0; const f = (t) => { if (last) times.push(t - last); last = t; ++n < 180 ? requestAnimationFrame(f) : done({ mid: times.sort((x, y) => x - y)[90], worst: times[175] }); }; requestAnimationFrame(f); })), cost = await h.ask(tv, () => { const m = (f) => { const l = []; for (let i = 0; i < 90; i++) { const t = performance.now(); f(); l.push(performance.now() - t); } return +l.sort((x, y) => x - y)[86].toFixed(2); }; return { step: SnowGame.phase === 'play' ? m(() => SnowGame.step(1 / 60)) : 0, draw: m(() => SnowGame.draw(0)) }; }); assert(cost.step < 8 && cost.draw < 8, JSON.stringify(cost));
    // a phone locks: everything waits, then goes on by itself
    await set(b, true); await says('Waiting for Sam'); const t0 = await h.ask(tv, () => SnowGame.w.time); await h.wait(400); assert.equal(await h.ask(tv, () => SnowGame.w.time), t0, 'the yard must stand still'); await set(b, false); await h.playing(); await h.until(tv, (t) => SnowGame.w.time > t || SnowGame.no > 0, t0);
    // play on without it: a computer steers, until the phone is back
    await set(b, true); await says('Waiting for Sam'); await h.tap(a, 'Play on without them'); await h.playing(); assert.equal(await h.ask(tv, () => party.players[1].auto), true); await h.until(tv, () => { const { x, y } = party.players[1].pad; return x || y || SnowGame.phase !== 'play'; }); await set(b, false); await h.until(tv, () => !party.players[1].auto); await h.until(b, () => phone.view === 'pad');
    // a phone reloads and has its controls again
    await c.page.reload(); await h.until(c, () => window.phone?.view === 'pad'); await h.playing();
    // somebody pauses and goes on; somebody leaves; the leader ends it
    await b.page.tap('.strip .icon-btn'); await h.tap(b, 'Pause the game', 'dialog .btn'); await h.until(tv, () => party.paused); await h.tap(b, 'Continue'); await h.playing(); await c.page.tap('.strip .icon-btn'); await h.tap(c, 'Leave the game', 'dialog .btn'); await h.until(tv, () => party.players[2].auto); await h.wait(500); assert.equal(await h.ask(tv, () => party.phase), 'play');
    await h.ask(tv, () => party.pause('menu')); await h.tap(a, 'End this game'); await h.until(tv, () => party.phase === 'lobby'); return `lost phones, reload, pause, leaving. Frames: ${slow.mid.toFixed(1)} ms, slowest ${slow.worst.toFixed(1)}; step ${cost.step} ms, draw ${cost.draw} ms`;
  }),
};

/** One TV and some phones; h has the hands. */
const browser = async (many, { rounds, bots }, play) => {
  const fs = require('fs'), dir = path.join(require('os').tmpdir(), 'cozy-check', 'snowball-fight'); fs.mkdirSync(dir, { recursive: true });
  const o = await require('../tools/browser.js').openPhones('snowball-fight', many, { options: { settings: { sound: false, speed: 'quick' }, 'snowball-fight:party': { options: { rounds, level: 'medium' }, bots } } }), { tv } = o;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), ask = (p, f, ...a) => p.page.evaluate(f, ...a), until = (p, f, ...a) => p.page.waitForFunction(f, { timeout: 20000, polling: 50 }, ...a), h = {
    wait, ask, until, phase: (n) => ask(tv, (x) => party.phase === x, n), playing: () => until(tv, () => party.phase === 'play' && !party.paused && !party.counting && SnowGame.phase === 'play'), shot: (n) => tv.page.screenshot({ path: `${dir}/${n}.png` }),
    async tap(p, text, sel = '.choices .btn') { await until(p, (t, s) => [...document.querySelectorAll(s)].some((b) => b.textContent.includes(t) && !b.disabled && b.offsetParent), text, sel); await wait(280); const [x, y] = await ask(p, (t, s) => { const b = [...document.querySelectorAll(s)].find((n) => n.textContent.includes(t) && !n.disabled); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, text, sel); await p.page.touchscreen.tap(x, y); },
    async start() { await h.tap(o.phones[0], 'Start'); await until(tv, () => window.SnowGame); await h.playing(); },
    hurry: (n) => ask(tv, (k) => { setInterval(() => { for (let i = 0; i < k - 1 && party.phase === 'play' && !party.frozen && !(SnowGame.phase === 'over'); i++) SnowGame.step(1 / 60); }, 16); }, n),
    /** Every phone is played by two real thumbs: one steers towards the nearest penguin, or out of the blizzard, the other throws. */
    async thumbs(list, done) {
      let over = false; const one = async (p, i) => {
        const mid = (s) => ask(p, (q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && [r.left + r.width / 2, r.top + r.height / 2]; }, s); let left = null; while (!over) {
          const aim = await ask(tv, (n) => { if (party.phase !== 'play' || SnowGame.phase !== 'play' || party.frozen) return null; const { w } = SnowGame, s = w.penguins[n], t = SnowRules.nearest(w, s) || w.penguins.find((q) => SnowRules.up(q)); if (s.state === 'out' || !t) return null; const d = Math.hypot(t.x - s.x, t.y - s.y); if (s.state === 'cloud') return [t.x - s.x, t.y - s.y, d < 40 ? 1 : 0]; if (SnowRules.calm(w, s.x, s.y) < 30) return [w.zone.x - s.x, w.zone.y - s.y, 0]; return [t.x - s.x, t.y - s.y, d < 420 ? 1 : 0]; }, i).catch(() => null);
          const at = await mid('.zone.left').catch(() => null); if (!aim || !at) { if (left) { await left.end().catch(() => {}); left = null; } await wait(90); continue; }
          const n = len(aim[0], aim[1]) || 1, x = at[0] + (aim[0] / n) * 85, y = at[1] + (aim[1] / n) * 85; try { if (!left) left = await p.page.touchscreen.touchStart(...at); await left.move(x, y); if (aim[2]) { const b = await mid('[data-button="throw"]'), t = await p.page.touchscreen.touchStart(...b); await wait(40); await t.end(); } } catch { left = null; } await wait(70);
        } if (left) await left.end().catch(() => {});
      };
      const all = list.map(one), end = Date.now() + 230000; try { while (!(await done())) { assert(Date.now() < end, 'the game takes too long'); await wait(200); } } finally { over = true; await Promise.all(all); }
    },
  };
  try { const text = await play(o, h); assert.deepEqual([tv, ...o.phones].flatMap((p) => p.errors).filter((e) => !/WebSocket/.test(e)), []); return text; } catch (e) { await h.shot('failed').catch(() => {}); console.error('Picture: ' + dir + '/failed.png', tv.errors); throw e; } finally { await o.close(); }
};

const wanted = process.argv.slice(2), quick = ['rules', 'rounds', 'skill'];
if (wanted.length === 1) Promise.resolve().then(() => parts[wanted[0]]()).then((t) => { console.log('ok  ' + t); process.exit(0); }, (e) => { console.error(`FAILED ${wanted[0]}\n`, e); process.exit(1); });
else Promise.all((wanted.length ? [wanted] : quick.map((p) => [p])).map(async (list) => { let bad = 0; for (const p of list) bad += (await new Promise((r) => spawn(process.execPath, [__filename, p], { stdio: 'inherit' }).on('close', r))) ? 1 : 0; return bad; })).then((n) => process.exit(n.some(Boolean) ? 1 : 0)); // the browser parts one after another
