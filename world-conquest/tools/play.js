// Plays the real page in one Chrome with real clicks and taps, and photographs it on the way.
//   node world-conquest/tools/play.js local [size] [players] [goal] [level] [seconds]     one person against computers
//   node world-conquest/tools/play.js shared        two people on one device, with missions and "hold to see"
//   node world-conquest/tools/play.js online        two devices
//   node world-conquest/tools/play.js taps          double taps on a phone, on one screen and on a slow connection
// Pictures land in the system's temporary folder under cozy-check/world-conquest-play.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { open, openOnline } = require('../../tools/browser.js'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dir = path.join(os.tmpdir(), 'cozy-check', 'world-conquest-play'); fs.mkdirSync(dir, { recursive: true });
const [kind = 'local', size = 'desktop', count = '4', goal = 'world', level = 'medium', secs = '100'] = process.argv.slice(2);
const photo = (p, name) => p.page.screenshot({ path: `${dir}/${name}.png` });
const press = (p, text, where = '#controls, dialog[open]') => p.page.evaluate((t, w) => { const b = [...document.querySelectorAll(w.split(', ').map((x) => x + ' button').join(','))].find((x) => x.textContent.includes(t) && !x.disabled); b?.click(); return !!b; }, text, where);
/** A real click or tap on the badge of a region. */
const tap = async (p, r) => {
  await p.page.evaluate((x) => map.look(x), r); await wait(60);
  const [x, y] = await p.page.evaluate((q) => { const b = map.badge[q].getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, r); p.touch ? await p.page.touchscreen.tap(x, y) : await p.page.mouse.click(x, y); await wait(60);
};
const quick = (p) => p.page.evaluate(() => { Cozy.settings.speed = 'quick'; Cozy.settings.sound = false; });
const start = async (p, { players = 2, goal: g = 'world', level: l = 'medium', humans = 1, rounds } = {}) => {
  await p.page.waitForSelector('dialog[open] [aria-label="Number of players"]');
  await p.page.evaluate(({ players, g, l, humans, rounds }) => { const c = (s) => document.querySelector('dialog[open] ' + s)?.click(); c(`[aria-label="Number of players"] input[value="${players}"]`); [...document.querySelectorAll('dialog[open] .seat')].forEach((s, i) => s.querySelector(`input[value="${i < humans ? 'human' : 'computer'}"]`).click()); c(`[aria-label="Computer skill"] input[value="${l}"]`); c(`[aria-label="Goal"] input[value="${g}"]`); if (rounds) c(`[aria-label="Length"] input[value="${rounds}"]`); }, { players, g, l, humans, rounds });
  await press(p, 'Start game'); await wait(150);
};
/** One decision of the person whose turn it is, chosen by the hard computer but carried out by hand. Returns false when it is not a person's turn. */
const step = async (p) => {
  const s = await p.page.evaluate(async () => {
    const m = window.match, st = m?.state; if (!st || st.winners) return { over: !!st?.winners }; if (m.kind(st.seat) !== 'human') return { wait: true };
    if (document.querySelector('dialog[open] .set')) return { set: true }; if (document.querySelector('dialog[open]') || !document.querySelector('#controls .btn')) return { wait: true };
    return { phase: st.phase, setup: st.phase === 'setup', done: m.done, a: st.phase === 'setup' ? null : await ConquestAI.choose(st, st.seat, { level: 'hard', pick: () => Cozy.pick([1, 2, 3, 4, 5, 6]) }) };
  });
  if (s.over || s.wait) return s; if (s.set) { await p.page.click('dialog[open] .set'); return s; }
  const next = () => p.page.waitForFunction((n) => match.done > n, { timeout: 25000 }, s.done);
  if (s.setup) { assert(await press(p, 'Place all')); await next(); return s; }
  if (s.a.type === 'trade') { assert(await press(p, 'Trade a set')); await p.page.waitForSelector('dialog[open] .set'); await p.page.click('dialog[open] .set'); await next(); return { ...s, traded: true }; }
  if (s.a.type === 'place') { for (const [r, n] of s.a.put) for (let i = 0; i < n; i++) { if (i === 0 && s.a.put.length === 1 && n > 3) { await p.page.evaluate(() => [...document.querySelectorAll('.by input')].pop()?.click()); await tap(p, r); break; } await tap(p, r); } if (!(await press(p, 'Start attacking')) && !(await press(p, 'Back to battle'))) throw new Error('cannot finish placing'); await next(); return s; }
  if (s.a.type === 'fight') { if (await p.page.evaluate((r) => map.glow.childElementCount === 0 || !map.badge[r].classList.contains('chosen'), s.a.from)) await tap(p, s.a.from); if (await p.page.evaluate((r) => !map.badge[r].classList.contains('chosen'), s.a.from)) await tap(p, s.a.from); await tap(p, s.a.to); assert(await press(p, 'Fight to the end'), 'no battle offered'); await next(); return { ...s, fought: true }; }
  if (s.a.type === 'move') { assert(await press(p, 'Send') || await press(p, 'Nobody else')); await next(); return s; }
  await press(p, 'Done attacking'); await wait(50); if (s.a.n) { await tap(p, s.a.from); await tap(p, s.a.to); assert(await press(p, 'and end turn'), 'no move offered'); } else assert(await press(p, 'End turn'), 'cannot end the turn'); await next(); return { ...s, ended: true };
};
const over = (p) => p.page.waitForFunction(() => document.querySelector('dialog[open] .final'), { timeout: 15000 });
const tests = {
  async local() {
    const p = await open('world-conquest/index.html', size); p.touch = ['phone', 'small', 'tablet'].includes(size); const t0 = Date.now(), turns = []; let shots = 0, s, turn = 0, last = 0;
    try {
      await quick(p); await start(p, { players: +count, goal, level }); let ended = 0;
      while (!(s = await step(p)).over) {
        if (Date.now() - t0 > +secs * 1000) { console.log('stopped after', secs, 'seconds in round', await p.page.evaluate(() => match.state.round)); break; }
        if (s.ended) { turn++; ended = Date.now(); if (turn % 3 === 0) await photo(p, `${size}-turn-${turn}`); } if (s.phase === 'place' && ended) { turns.push(Date.now() - ended); ended = 0; await photo(p, `${size}-place-${turn}`); }
        if (s.fought && ++shots % 6 === 1) await photo(p, `${size}-fight-${shots}`); if (s.traded) await photo(p, `${size}-traded`);
        if (s.wait) { await wait(60); if (Date.now() - last > 9000) { last = Date.now(); await photo(p, `${size}-others`); } if (await press(p, 'Skip to the end', '#controls')) console.log('skipped to the end'); }
      }
      if (s.over) { await over(p); await wait(500); await photo(p, `${size}-end`); console.log('winner:', await p.page.evaluate(() => document.querySelector('dialog[open] h2').textContent + ' ' + document.querySelector('dialog[open] p').textContent)); }
      console.log(`turns ${turn}, computers took ${turns.length ? (turns.reduce((a, b) => a + b, 0) / turns.length / 1000).toFixed(1) : '-'} s between my turns (quick speed), ${((Date.now() - t0) / 1000).toFixed(0)} s in all`); assert.deepEqual(p.errors, []);
    } finally { await p.browser.close(); }
  },
  async shared() {
    const p = await open('world-conquest/index.html', 'laptop');
    try {
      await quick(p); await start(p, { players: 3, goal: 'missions', humans: 2, level: 'easy' }); let n = 0, held = false;
      while (n < 14) { const s = await step(p); if (s.over) break; if (s.wait) { await wait(60); continue; } n++;
        if (!held && s.phase && (await p.page.$('.hold'))) {
          assert(await p.page.evaluate(() => document.querySelector('.peek').hidden), 'the mission is on show without holding'); const b = await (await p.page.$('.hold')).boundingBox(); await p.page.mouse.move(b.x + 40, b.y + 15); await p.page.mouse.down(); await wait(120);
          assert(await p.page.evaluate(() => !document.querySelector('.peek').hidden && /mission/.test(document.querySelector('.peek').textContent)), 'holding shows nothing'); await photo(p, 'shared-peek'); await p.page.mouse.up(); await wait(60); assert(await p.page.evaluate(() => document.querySelector('.peek').hidden)); held = true; } }
      assert(held); await wait(600);
      // reload and continue: the same moves come back
      const log = await p.page.evaluate(() => JSON.stringify(match.log)); await p.page.reload(); await p.page.waitForSelector('dialog[open]'); await press(p, 'Continue'); await wait(200); const again = await p.page.evaluate(() => JSON.stringify(match.log)); assert(again.startsWith(log.slice(0, -1)) && log.length > 100, 'the continued game is different');
      // a new game started halfway
      await quick(p); await p.page.click('[aria-label="New game"]'); await wait(200); await press(p, 'Start game'); await wait(400); assert((await p.page.evaluate(() => match.done)) < 8, 'no new game'); await step(p); assert.deepEqual(p.errors, []); console.log('ok  two people on one device, hold to see, continue after reload, new game halfway');
    } finally { await p.browser.close(); }
  },
  /** The second tap of a double tap never makes another choice, and a button that is already gone cannot stop the game. Quick taps that are meant still count. */
  async taps() {
    const A = 0, at = (p, what) => p.page.evaluate((q) => { const n = typeof q === 'number' ? map.badge[q] : [...document.querySelectorAll('#controls .btn, .wheel.ready, #arena .count')].find((b) => (q[0] === '.' ? b.matches(q) : b.textContent.includes(q) && !b.disabled)), b = n.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, what);
    const hit = async (p, what, times = 2, gap = 260) => { // sent on time, even while the page is busy with the first one
      const [x, y] = await at(p, what), c = (p.cdp ??= await p.page.createCDPSession()), all = [];
      for (let i = 0; i < times; i++) { if (i) await wait(gap); all.push(c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }), c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })); } await Promise.all(all);
    };
    /** Everybody continues from here: Alaska with 9 armies belongs to the first player, and so does one neighbor. Then these regions and buttons are pressed. */
    const put = async (devices, change, ...steps) => {
      for (const p of devices) await p.page.evaluate(async (change, A) => {
        const R = ConquestRules; match.halt(); await Cozy.sleep(50); window.create ??= R.create; Cozy.settings.sound = false; Cozy.settings.speed = 'quick';
        R.create = (setup) => { const s = Object.assign(create(setup, Cozy.rng(1)), { phase: 'attack', seat: 0, first: 0, pools: setup.players.map(() => 0) }, change); s.owner.fill(1); s.armies.fill(3); for (const [r, n] of [[A, 9], [R.NEAR[A][0], 4]]) { s.owner[r] = 0; s.armies[r] = n; } return s; };
        document.querySelectorAll('dialog').forEach((d) => d.remove()); match.launch(match.start || { version: 1, game: 'world-conquest', seed: 1, setup: { level: 'easy', options: {}, players: ['red', 'yellow', 'blue'].map((color, id) => ({ id, color, name: color, kind: 'human' })) } }, []);
      }, change, A);
      for (const x of steps) await devices[0].page.evaluate((x) => { typeof x === 'number' ? map.ontap(x) : [...document.querySelectorAll('#controls .btn')].find((b) => b.textContent.includes(x)).click(); }, x); await devices[0].page.evaluate((r) => map.look(r), A); await wait(600);
    };
    const now = async (p) => { await wait(500); await p.page.waitForFunction(() => match.count() === match.done && document.querySelector('#controls .btn') && map.ontap, { timeout: 15000 }); return p.page.evaluate(() => [match.done, [...document.querySelectorAll('#controls .btn:not(:disabled)')].map((b) => b.textContent).join()]); };
    const p = await open('world-conquest/index.html', 'phone'), foe = await p.page.evaluate((r) => ConquestRules.NEAR[r][1], A), place = { phase: 'place', pool: 3 };
    try {
      await p.page.waitForSelector('dialog[open]');
      await put([p], {}, A); await hit(p, 'Done attacking'); assert.deepEqual(await now(p), [0, 'Attack more,End turn'], 'Done attacking does not end the turn too');
      await put([p], place, A, A, A); await hit(p, 'Start attacking'); assert.deepEqual(await now(p), [1, 'Done attacking'], 'Start attacking does not skip the attack');
      await put([p], {}, A, foe); await hit(p, '.wheel'); await wait(300); assert(await p.page.evaluate(() => match.done === 0 && match.count() === 1), 'one battle, and its wheels are still turning'); assert.equal((await now(p))[0], 1, 'a double tap on a wheel fights once');
      await put([p], {}); await hit(p, A); assert.match((await now(p))[1], /Other region/, 'a double tap keeps the region chosen');
      // on touch screens the second tap can reach a button that is already gone: the next player must still be able to play
      await put([p], {}, 'Done attacking'); await p.page.evaluate(() => { window.old = [...document.querySelectorAll('#controls .btn')]; old.at(-1).click(); }); await now(p).catch(() => {}); await p.page.waitForFunction(() => match.done === 1); await wait(300);
      const before = await p.page.evaluate(() => document.getElementById('controls').textContent); await p.page.evaluate(() => old.forEach((b) => b.click())); assert.equal(await p.page.evaluate(() => map.ontap && document.getElementById('controls').textContent), before, 'an old button changes nothing');
      // quick taps that are meant
      await put([p], place); await hit(p, A, 3, 90); assert.match((await now(p))[1], /Start attacking/, 'three quick taps place three armies'); await wait(500); await hit(p, 'Undo', 3, 90); await wait(300); assert(await p.page.evaluate(() => [...document.querySelectorAll('#controls .btn')].every((b) => b.disabled)), 'three quick taps on Undo take them back');
      await put([p], {}, A, foe); await p.page.evaluate(() => { Cozy.settings.speed = 'cozy'; }); const t0 = Date.now(); await hit(p, 'Fight to the end', 1); await wait(500); await hit(p, '.count', 1); await p.page.waitForFunction(() => match.done === 1, { timeout: 15000 }); assert(Date.now() - t0 < 2300, `a tap beside the wheels skips the battle, took ${Date.now() - t0} ms`);
      assert.deepEqual(p.errors, []);
    } finally { await p.browser.close(); }
    const { host, guest, close } = await openOnline('world-conquest', ['phone', 'phone']);
    try { // every move needs a second to arrive
      await put([host, guest], {}, A, foe); await host.page.evaluate(() => { const send = fetch; window.fetch = async (u, o) => { if (o?.method === 'PUT') await Cozy.sleep(1000); return send(u, o); }; });
      await hit(host, '.wheel'); assert.equal((await now(host))[0], 1); await host.page.evaluate(() => [...document.querySelectorAll('#controls .btn')].find((b) => b.textContent === 'Stop')?.click()); await wait(500);
      await hit(host, 'Done attacking'); assert.deepEqual(await now(host), [1, 'Attack more,End turn']); await wait(500); await hit(host, 'End turn'); for (const q of [host, guest]) await q.page.waitForFunction(() => match.done >= 2 && match.count() === match.done, { timeout: 15000 });
      assert.equal(...(await Promise.all([host, guest].map((q) => q.page.evaluate(() => JSON.stringify(match.states[2])))))); assert.deepEqual([...host.errors, ...guest.errors], []);
    } finally { await close(); }
    console.log('ok  double taps: placing, attacking, wheels, end of turn and old buttons, on one screen and on a slow connection');
  },
  async online() {
    const { host, guest, close } = await openOnline('world-conquest');
    try {
      guest.touch = true; for (const p of [host, guest]) await quick(p); const t0 = Date.now(); let n = 0;
      while (Date.now() - t0 < +(process.argv[3] || 70) * 1000) { const a = await step(host), b = await step(guest); if (a.over || b.over) break; if (!a.wait || !b.wait) n++; else await wait(50); if (n === 12) { await photo(host, 'online-host'); await photo(guest, 'online-guest'); n++; } }
      await host.page.waitForFunction(() => match.done === match.room.length); await wait(1500); const states = []; for (const p of [host, guest]) states.push(await p.page.evaluate(() => JSON.stringify(match.states.slice(0, 40)) + match.players.length)); assert.equal(states[0], states[1], 'the devices disagree');
      const done = []; for (const p of [host, guest]) done.push(await p.page.evaluate(() => [match.done, !!match.state.winners])); console.log('ok  two devices agree, moves:', JSON.stringify(done), 'errors:', host.errors, guest.errors); assert.deepEqual([...host.errors, ...guest.errors], []);
    } finally { await close(); }
  },
};
const limit = setTimeout(() => { console.error('Timed out'); process.exit(1); }, (+secs + 60) * 1000); limit.unref();
tests[kind]().then(() => { console.log('Pictures: ' + dir); process.exit(0); }, (e) => { console.error(e); process.exit(1); });
