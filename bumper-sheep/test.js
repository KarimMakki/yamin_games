// node bumper-sheep/test.js            the rules and the computers, without a browser, about 20 seconds
// node bumper-sheep/test.js two        a whole game with two real phones, at real speed, and a rematch, about 90 seconds
// node bumper-sheep/test.js eight      eight players, three phones among them, three times as fast
// node bumper-sheep/test.js lost       phones that lock, reload and leave; pausing; frame times
// The last three open Chrome: run them one after another.
const assert = require('assert'), path = require('path'), { spawn } = require('child_process');
const R = require('./rules.js'), A = require('./ai.js'), { rng } = require('../shared/core.js');
const ISLES = Object.keys(R.ISLANDS), DT = 1 / 60, still = () => ({ x: 0, y: 0, down: false, tap: false }), len = Math.hypot;
const quiet = (w) => { w.next = 1e9; return w; }, world = (count = 2, island = 'meadow', seed = 1) => R.create({ count, island, random: rng(seed) });
/** Runs a world with inputs(w, i) and gathers the events. */
const run = (w, seconds, inputs = () => still(), until = () => false) => { const all = []; for (let n = 0; n < seconds * 60 && !until(w); n++) all.push(...R.step(w, w.sheep.map((s, i) => inputs(w, i)), DT)); return all; };
const place = (s, x, y, more = {}) => Object.assign(s, { x, y, vx: 0, vy: 0, ...more });
/** A whole round of computers. sky changes only what those on clouds do. */
const round = (levels, island, seed, sky = 0) => {
  const w = world(levels.length, island, seed), own = levels.map((_, i) => rng(seed * 31 + i)), lost = rng(seed * 99 + sky), minds = own.map((r) => A.mind(r)), inputs = levels.map(still), log = [];
  while (!w.over && w.time < 90) { w.sheep.forEach((s, i) => { if (s.state === 'ride' && sky) Object.assign(inputs[i], { x: lost() * 2 - 1, y: lost() * 2 - 1, down: lost() < 0.9 }); else A.think(w, s, minds[i], levels[i], own[i], DT, inputs[i]); }); for (const e of R.step(w, inputs, DT)) log.push({ ...e, at: w.time }); for (const s of w.sheep) assert([s.x, s.y, s.z, s.vx, s.vy, s.face].every(Number.isFinite), 'a sheep got lost in the numbers'); }
  return { w, log };
};

const parts = {
  rules() {
    // islands: enough room to start, in one piece at every moment
    for (const island of ISLES) for (let count = 2; count <= 8; count++) for (let seed = 1; seed <= 4; seed++) {
      const w = world(count, island, seed), name = `${island} ${count} ${seed}`; assert.equal(w.sheep.length, count); assert(w.order.length >= 30, name + ' is too small');
      w.sheep.forEach((s, i) => { assert(R.rim(w, s.x, s.y).d >= 40, name + ': starts at the rim'); assert(!w.shrooms.some((m) => len(m.x - s.x, m.y - s.y) < 90), name + ': starts in a mushroom'); w.sheep.slice(i + 1).forEach((o) => assert(len(s.x - o.x, s.y - o.y) > 150, name + ': starts too close')); });
      for (const share of R.KEEP) { const keep = Math.max(1, Math.round(w.order.length * share)), rest = new Set(w.order.slice(0, keep)), seen = new Set([w.order[0]]), todo = [w.order[0]]; while (todo.length) for (const n of R.around(w, todo.pop())) if (n && rest.has(n) && !seen.has(n)) { seen.add(n); todo.push(n); } assert.equal(seen.size, keep, name + ' falls into pieces'); }
    }
    // what is announced: every tile shakes for more than three seconds before it falls, and nothing falls unannounced
    for (const island of ISLES) { const w = world(2, island, 5), warned = new Map(); w.sheep.forEach((s) => (s.state = 'stand')); let fell = 0; for (let n = 0; n < 60 * 80 && w.left > 0; n++) { w.over = false; for (const e of R.step(w, w.sheep.map(still), DT)) { if (e.type === 'warn') e.tiles.forEach((t) => warned.set(t, w.time)); if (e.type === 'crumble') { fell++; assert(w.time - warned.get(e.tile) > 3.2, 'the ground fell without a warning'); } } } assert(fell > 25); }
    // nobody walks off, in any direction, on grass or ice; not even when the button is held
    for (const island of ISLES) for (let k = 0; k < 12; k++) for (const down of [false, true]) { const w = quiet(world(2, island, 3)), a = (k / 12) * Math.PI * 2; place(w.sheep[1], w.order[0].x, w.order[0].y); const log = run(w, 5, (v, i) => ({ ...still(), x: i ? 0 : Math.cos(a), y: i ? 0 : Math.sin(a), down: !i && down })); assert(!log.some((e) => e.type === 'fall'), `${island}: walked off the island`); }
    // holding longer goes further and hits harder; charging is slow
    const shot = (seconds) => { const w = quiet(world()); place(w.sheep[0], -300, 0, { face: 0 }); place(w.sheep[1], 0, 250); let t = 0; const log = run(w, 3, (v, i) => ({ ...still(), down: !i && (t += DT) < seconds })); assert.equal(log.filter((e) => e.type === 'launch').length, 1); return w.sheep[0].x + 300; };
    assert(shot(0.1) > 60 && shot(0.5) > shot(0.1) * 1.5 && shot(1.2) > shot(0.5) * 1.3, `reach ${[0.1, 0.5, 1.2].map(shot).map(Math.round)}`);
    const hit = (seconds, wool = 1) => { const w = quiet(world(6)); w.sheep.slice(2).forEach((s, i) => place(s, -80 + i * 90, 270)); place(w.sheep[0], -300, 0, { face: 0 }); place(w.sheep[1], -180, 0, { wool }); let t = 0; const log = run(w, 3, (v, i) => ({ ...still(), down: !i && (t += DT) < seconds })), e = log.find((x) => x.type === 'hit'); assert(e && e.a === 0 && e.b === 1, 'no hit'); return w.sheep[1].x + 180; };
    assert(hit(0.9) > hit(0.2) * 1.5, 'a longer hold bumps further'); assert(hit(0.5, 0.2) > hit(0.5) * 1.3, 'less wool flies further');
    { const w = quiet(world()); place(w.sheep[0], -300, 0); place(w.sheep[1], 0, 250); run(w, 1, (v, i) => ({ ...still(), x: i ? 0 : 1, down: !i })); assert(w.sheep[0].x < -205, 'charging must be slow'); }
    { const w = quiet(world()); place(w.sheep[0], -100, 0, { face: 0 }); const log = run(w, 0.5, (v, i) => ({ ...still(), tap: !i && v.time < DT / 2 })); assert(log.some((e) => e.type === 'launch'), 'even the quickest tap jumps'); }
    // a bump takes the steam away, and head-on both fly
    { const w = quiet(world()); place(w.sheep[0], -200, 0, { face: 0, state: 'ram', power: 1, vx: 900 }); place(w.sheep[1], -80, 0, { charge: 0.8 }); run(w, 0.12, (v, i) => ({ ...still(), down: !!i })); w.sheep[1].charge = w.sheep[1].state === 'tumble' ? w.sheep[1].charge : 9; assert.equal(w.sheep[1].charge, -1); assert(w.sheep[1].wool < 1); }
    { const w = quiet(world()); place(w.sheep[0], -150, 0, { face: 0, state: 'ram', power: 1, vx: 900 }); place(w.sheep[1], 0, 0, { face: Math.PI, state: 'ram', power: 0.3, vx: -600 }); const log = run(w, 0.3); assert(log.some((e) => e.type === 'hit' && e.clash)); assert(w.sheep[0].vx < 0 && w.sheep[1].vx > -w.sheep[0].vx, 'the weaker one flies further'); }
    // the rim: too fast flies off, middling teeters, steering back saves
    const edge = (() => { const w = world(); let x = 0; while (R.rim(w, x, 0).d > 0) x += 2; return x; })(), slide = (speed, steer) => { const w = quiet(world()); place(w.sheep[0], edge - 60, 0, { state: 'tumble', vx: speed, last: { by: 1, t: 0 } }); place(w.sheep[1], -200, 0); return run(w, 3, (v, i) => ({ ...still(), x: !i && v.sheep[0].state === 'teeter' ? steer : 0 })); }, has = (log, type) => log.some((e) => e.type === type);
    assert(has(slide(900, -1), 'fall') && !has(slide(900, -1), 'teeter')); { const s = slide(520, -1); assert(has(s, 'teeter') && has(s, 'saved') && !has(s, 'fall')); } { const s = slide(520, 0), f = s.find((e) => e.type === 'fall'); assert(has(s, 'teeter') && f); assert.equal(f.by, 1, 'the bumper gets the credit'); } assert(!has(slide(200, 0), 'fall'), 'a slow slide stops by itself');
    // bowling: whoever started it gets the credit
    { const w = quiet(world(6)); w.sheep.slice(3).forEach((s, i) => place(s, -200 + i * 90, 280)); place(w.sheep[0], edge - 330, 0, { face: 0, state: 'ram', power: 1, vx: 980 }); place(w.sheep[1], edge - 210, 0, { wool: 0 }); place(w.sheep[2], edge - 80, 0, { wool: 0 }); const f = run(w, 3).filter((e) => e.type === 'fall' && e.i === 2); assert.equal(f[0]?.by, 0, 'a bowled over sheep counts for the first bumper'); }
    // the end of a round: places, shared places, and a winner who can't fall any more
    { const w = quiet(world(3)); place(w.sheep[0], 900, 0); run(w, DT); assert.equal(w.sheep[0].place, 3); place(w.sheep[1], 900, 0); const log = run(w, DT * 2); assert(w.over && has(log, 'end')); assert.deepEqual(w.sheep.map((s) => s.place), [3, 2, 1]); place(w.sheep[2], edge - 40, 0, { state: 'skid', vx: 900, power: 1 }); assert(!has(run(w, 2), 'fall')); assert.deepEqual(R.score(w, [0, 1, 2]).map((p) => p.points), [0, 3, 5]); }
    { const w = quiet(world(2)); place(w.sheep[0], 900, 0); place(w.sheep[1], -900, 0); run(w, DT); assert(w.over); assert.deepEqual(w.sheep.map((s) => s.place), [1, 1], 'falling together shares the place'); assert.deepEqual(R.score(w, [0, 0]).map((p) => p.points), [3, 3]); }
    // the way through the islands
    for (let seed = 0; seed < 50; seed++) { const list = R.route(7, rng(seed), true); assert.equal(list[0], 'meadow'); assert.equal(new Set(list.slice(0, 6)).size, 6); list.forEach((x, i) => assert(x !== list[i - 1], 'the same island twice in a row')); }
    return 'rules: islands, warnings, rim, bumps, credit, places';
  },
  clouds() {
    // whatever those on clouds do, the round goes exactly the same way
    let stars = 0; for (let seed = 1; seed <= 24; seed++) { const id = ISLES[seed % 6], levels = Array(seed % 3 ? 6 : 8).fill('medium'), a = round(levels, id, seed), b = round(levels, id, seed, 1), c = round(levels, id, seed, 2), tale = (g) => JSON.stringify([g.w.time, g.w.sheep.map((s) => s.place), g.log.filter((e) => ['hit', 'fall', 'launch', 'crumble', 'eat'].includes(e.type)).map((e) => [e.type, e.i, e.a, e.b, e.at, e.by])]); assert.equal(tale(a), tale(b)); assert.equal(tale(b), tale(c)); stars += a.w.sheep.reduce((n, s) => n + s.stars, 0); }
    assert(stars > 60, 'there must be stars to catch: ' + stars); return `clouds: they never change the round (${stars} stars caught)`;
  },
  rounds() {
    const times = { 2: [], 4: [], 8: [] }; let shared = 0, all = 0; for (const n of [2, 4, 8]) for (let seed = 0; seed < 42; seed++) { const { w } = round(Array(n).fill(['easy', 'medium', 'hard'][seed % 3]), ISLES[(seed * 5 + (seed / 6 | 0)) % 6], seed + 1); assert(w.over && w.time < 75, 'a round must end'); times[n].push(w.time); all++; shared += w.sheep.filter((s) => s.place === 1).length > 1; }
    assert(shared / all < 0.15, 'too many shared wins'); return 'rounds: ' + Object.entries(times).map(([n, t]) => { t.sort((a, b) => a - b); return `${n} players ${Math.round(t[4])} to ${Math.round(t[37])} s, usually ${Math.round(t[21])}`; }).join('; ') + `; shared wins ${shared} of ${all}`;
  },
  skill() {
    const out = []; for (const [a, b] of [['hard', 'medium'], ['medium', 'easy']]) for (const n of [2, 4, 8]) { const N = n === 2 ? 200 : 90; let won = 0; for (let k = 0; k < N; k++) { const levels = Array.from({ length: n }, (_, i) => ((i + (k / 6 | 0)) % 2 ? a : b)), { w } = round(levels, ISLES[k % 6], 500 + k), best = w.sheep.filter((s) => s.place === 1); won += best.filter((s) => levels[s.i] === a).length / best.length; } const p = Math.round((won / N) * 100); out.push(`${a} over ${b} with ${n}: ${p}%`); assert(p >= 60, out.at(-1)); }
    return 'skill: ' + out.join(', ');
  },

  /* ----- in real Chrome, with real thumbs ----- */
  two: () => browser(2, { rounds: 3, bots: 0 }, async (o, h) => {
    const { tv, phones } = o; await h.start(); await h.thumbs(phones, () => h.phase('results')); const end = await h.ask(tv, () => ({ title: document.querySelector('.results h2').textContent, rows: [...document.querySelectorAll('.places li')].map((n) => n.textContent), total: SheepGame.total })); assert.equal(end.rows.length, 2); assert(end.total[0] + end.total[1] >= 9, 'three rounds give at least nine points');
    // a rematch starts on another route, with fresh scores
    await h.tap(phones[0], 'Play again'); await h.until(tv, () => party.phase === 'play' && SheepGame.no === 0 && SheepGame.total.every((x) => x === 0)); await h.playing(); await h.shot('two-rematch'); return `two phones, a whole game at real speed: ${end.title} ${end.rows.join(' | ')}. Rematch started.`;
  }),
  eight: () => browser(3, { rounds: 3, bots: 5 }, async (o, h) => {
    const { tv, phones } = o; await h.start(); assert.equal(await h.ask(tv, () => party.players.length), 8); await h.hurry(3); let clouds = 0; const look = setInterval(() => h.ask(tv, () => SheepGame.w.sheep.slice(0, 3).some((s) => s.state === 'ride')).then((v) => { if (v && !clouds++) h.shot('eight-clouds'); }).catch(() => {}), 500); try { await h.thumbs(phones, () => h.phase('results')); } finally { clearInterval(look); }
    assert(clouds, 'nobody saw a cloud'); await h.shot('eight-results'); const rows = await h.ask(tv, () => [...document.querySelectorAll('.places li')].map((n) => n.textContent)); assert.equal(rows.length, 8); await h.tap(phones[0], 'Play again'); await h.playing(); return `eight players, a whole game: ${rows.slice(0, 3).join(' | ')}. Rematch started.`;
  }),
  lost: () => browser(3, { rounds: 7, bots: 5 }, async (o, h) => {
    const { tv, phones } = o, [a, b, c] = phones, set = (p, off) => h.ask(p, (v) => { if (v) { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); } else { delete document.hidden; delete document.visibilityState; } document.dispatchEvent(new Event('visibilitychange')); }, off), says = (t) => h.until(tv, (x) => document.querySelector('.party h2')?.textContent.includes(x), t);
    await h.until(b, () => /You.re in/.test(document.querySelector('.say')?.textContent)); await h.start(); await h.wait(150); assert.match(await h.ask(b, () => document.querySelector('.pad-head').textContent), /Bump the others off|Steer back|cloud|Baaa/, 'the phone must say what to do as soon as the round starts');
    // frames, while eight sheep fight
    const slow = await h.ask(tv, () => new Promise((done) => { const s = SheepGame.step, times = []; let last = 0, n = 0; const f = (t) => { if (last) times.push(t - last); last = t; ++n < 180 ? requestAnimationFrame(f) : done({ mid: times.sort((x, y) => x - y)[90], worst: times[175] }); }; requestAnimationFrame(f); })), cost = await h.ask(tv, () => { const m = (f) => { const l = []; for (let i = 0; i < 90; i++) { const t = performance.now(); f(); l.push(performance.now() - t); } return +l.sort((x, y) => x - y)[86].toFixed(2); }; return { step: SheepGame.phase === 'play' ? m(() => SheepGame.step(1 / 60)) : 0, draw: m(() => SheepGame.draw(0)) }; }); assert(cost.step < 8 && cost.draw < 8, JSON.stringify(cost));
    // a phone locks: everything waits, then goes on by itself
    await set(b, true); await says('Waiting for Sam'); const t0 = await h.ask(tv, () => SheepGame.w.time); await h.wait(400); assert.equal(await h.ask(tv, () => SheepGame.w.time), t0, 'the island must stand still'); await set(b, false); await h.playing(); await h.until(tv, (t) => SheepGame.w.time > t || SheepGame.no > 0, t0);
    // play on without it: a computer steers, until the phone is back
    await set(b, true); await says('Waiting for Sam'); await h.tap(a, 'Play on without them'); await h.playing(); assert.equal(await h.ask(tv, () => party.players[1].auto), true); await h.until(tv, () => { const { x, y, held } = party.players[1].pad; return x || y || held.size; }); await set(b, false); await h.until(tv, () => !party.players[1].auto); await h.until(b, () => phone.view === 'pad');
    // a phone reloads and has its controls again
    await c.page.reload(); await h.until(c, () => window.phone?.view === 'pad'); await h.playing();
    // somebody pauses and goes on; somebody leaves; the leader ends it
    await b.page.tap('.strip .icon-btn'); await h.tap(b, 'Pause the game', 'dialog .btn'); await h.until(tv, () => party.paused); await h.tap(b, 'Continue'); await h.playing(); await c.page.tap('.strip .icon-btn'); await h.tap(c, 'Leave the game', 'dialog .btn'); await h.until(tv, () => party.players[2].auto); await h.wait(500); assert.equal(await h.ask(tv, () => party.phase), 'play');
    await h.ask(tv, () => party.pause('menu')); await h.tap(a, 'End this game'); await h.until(tv, () => party.phase === 'lobby'); return `lost phones, reload, pause, leaving. Frames: ${slow.mid.toFixed(1)} ms, slowest ${slow.worst.toFixed(1)}; step ${cost.step} ms, draw ${cost.draw} ms`;
  }),
};

/** One TV and some phones; h has the hands. */
const browser = async (count, { rounds, bots }, play) => {
  const fs = require('fs'), dir = path.join(require('os').tmpdir(), 'cozy-check', 'bumper-sheep'); fs.mkdirSync(dir, { recursive: true });
  const o = await require('../tools/browser.js').openPhones('bumper-sheep', count, { options: { settings: { sound: false, speed: 'quick' }, 'bumper-sheep:party': { options: { rounds, level: 'medium' }, bots } } }), { tv } = o;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), ask = (p, f, ...a) => p.page.evaluate(f, ...a), until = (p, f, ...a) => p.page.waitForFunction(f, { timeout: 20000, polling: 50 }, ...a), h = {
    wait, ask, until, phase: (n) => ask(tv, (x) => party.phase === x, n), playing: () => until(tv, () => party.phase === 'play' && !party.paused && !party.counting && SheepGame.phase === 'play'), shot: (n) => tv.page.screenshot({ path: `${dir}/${n}.png` }),
    async tap(p, text, sel = '.choices .btn') { await until(p, (t, s) => [...document.querySelectorAll(s)].some((b) => b.textContent.includes(t) && !b.disabled && b.offsetParent), text, sel); await wait(280); const [x, y] = await ask(p, (t, s) => { const b = [...document.querySelectorAll(s)].find((n) => n.textContent.includes(t) && !n.disabled); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, text, sel); await p.page.touchscreen.tap(x, y); },
    async start() { await h.tap(o.phones[0], 'Start'); await until(tv, () => window.SheepGame); await h.playing(); },
    hurry: (n) => ask(tv, (k) => { setInterval(() => { for (let i = 0; i < k - 1 && party.phase === 'play' && !party.frozen && !(SheepGame.phase === 'over'); i++) SheepGame.step(1 / 60); }, 16); }, n),
    /** Every phone is played by two real thumbs: one steers towards the nearest sheep or star, the other holds and lets go. */
    async thumbs(list, done) {
      let over = false; const one = async (p, i) => {
        const mid = (s) => ask(p, (q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r && [r.left + r.width / 2, r.top + r.height / 2]; }, s); let left = null; while (!over) {
          const aim = await ask(tv, (n) => { if (party.phase !== 'play' || SheepGame.phase !== 'play' || party.frozen) return null; const { w } = SheepGame, s = w.sheep[n], e = SheepRules.rim(w, s.x, s.y, true); if (s.state === 'teeter') return [-s.nx, -s.ny, 0]; if (s.state === 'ride') { const g = w.stars[0]; return g ? [g.x - s.x, g.y - s.y, 0] : [0, 1, 0]; } if (!SheepRules.up(s)) return null; if (e.d < 45) return [w.order[0].x - s.x, w.order[0].y - s.y, 0]; const t = w.sheep.filter((q) => q !== s && SheepRules.up(q)).sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]; return t ? [t.x - s.x, t.y - s.y, Math.hypot(t.x - s.x, t.y - s.y) < 330 ? 1 : 0] : null; }, i).catch(() => null);
          const at = await mid('.zone.left').catch(() => null); if (!aim || !at) { if (left) { await left.end().catch(() => {}); left = null; } await wait(90); continue; }
          const n = len(aim[0], aim[1]) || 1, x = at[0] + (aim[0] / n) * 85, y = at[1] + (aim[1] / n) * 85; try { if (!left) left = await p.page.touchscreen.touchStart(...at); await left.move(x, y); if (aim[2]) { const b = await mid('.big'), t = await p.page.touchscreen.touchStart(...b); await wait(250 + Math.random() * 500); await t.end(); } } catch { left = null; } await wait(60);
        } if (left) await left.end().catch(() => {});
      };
      const all = list.map(one), end = Date.now() + 170000; try { while (!(await done())) { assert(Date.now() < end, 'the game takes too long'); await wait(200); } } finally { over = true; await Promise.all(all); }
    },
  };
  try { const text = await play(o, h); assert.deepEqual([tv, ...o.phones].flatMap((p) => p.errors).filter((e) => !/WebSocket/.test(e)), []); return text; } catch (e) { await h.shot('failed').catch(() => {}); console.error('Picture: ' + dir + '/failed.png', tv.errors); throw e; } finally { await o.close(); }
};

const wanted = process.argv.slice(2), quick = ['rules', 'clouds', 'rounds', 'skill'];
if (wanted.length === 1) Promise.resolve().then(() => parts[wanted[0]]()).then((t) => { console.log('ok  ' + t); process.exit(0); }, (e) => { console.error(`FAILED ${wanted[0]}\n`, e); process.exit(1); });
else Promise.all((wanted.length ? [wanted] : quick.map((p) => [p])).map(async (list) => { let bad = 0; for (const p of list) bad += (await new Promise((r) => spawn(process.execPath, [__filename, p], { stdio: 'inherit' }).on('close', r))) ? 1 : 0; return bad; })).then((n) => process.exit(n.some(Boolean) ? 1 : 0)); // the browser parts one after another
