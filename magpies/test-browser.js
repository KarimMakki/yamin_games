// Real play in Chrome: one TV and up to eight phones with real touches. Run through test.js: node magpies/test.js browser [two four eight teams lost slow]
const assert = require('assert'), path = require('path'), fs = require('fs'), os = require('os'), net = require('net'), { openPhones } = require('../tools/browser.js');
const ID = 'magpies', wait = (ms) => new Promise((r) => setTimeout(r, ms)), OUT = path.join(os.tmpdir(), 'cozy-check', ID + '-play');
const ask = (p, fn, ...a) => p.page.evaluate(fn, ...a), until = (p, fn, ...a) => p.page.waitForFunction(fn, { timeout: 25000, polling: 50 }, ...a);
const spot = (p, sel) => ask(p, (s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
/** The middle of a control, once it has stopped gliding to its place. */
const middle = async (p, sel) => { let a = await spot(p, sel); for (let i = 0; i < 20; i++) { await wait(60); const b = await spot(p, sel); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5 && b[0] > 24) return b; a = b; } return a; };
const tap = async (p, text, sel = '.choices .btn') => { await until(p, (t, s) => [...document.querySelectorAll(s)].some((b) => b.textContent.includes(t) && !b.disabled && b.offsetParent), text, sel); await wait(300); const at = await ask(p, (t, s) => { const b = [...document.querySelectorAll(s)].find((n) => n.textContent.includes(t) && !n.disabled); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, text, sel); await p.page.touchscreen.tap(...at); };
const seed = (options, bots = 0) => ({ settings: { sound: false, speed: 'quick' }, [ID + ':party']: { bots, options } });
const shot = (p, name) => { fs.mkdirSync(OUT, { recursive: true }); return p.page.screenshot({ path: `${OUT}/${name}.png` }); };
const clean = ({ tv, phones }) => { assert.deepEqual(tv.errors, [], 'TV errors'); phones.forEach((p, i) => assert.deepEqual(p.errors.filter((e) => !/WebSocket|ERR_/.test(e)), [], `phone ${i}`)); };
/** Let the TV's clock run k times as fast. Every step of the round is still played. */
const speed = (tv, k) => ask(tv, (n) => { if (!window.pace) { const now = performance.now.bind(performance), raf = requestAnimationFrame.bind(window); window.pace = { k: 1, at: now(), base: now() }; performance.now = () => pace.base + (now() - pace.at) * pace.k; window.requestAnimationFrame = (f) => raf(() => f(performance.now())); window.setPace = (v) => { pace.base = performance.now(); pace.at = now(); pace.k = v; }; } setPace(n); }, k);
const flying = (tv) => until(tv, () => window.Magpies && Magpies.phase === 'play' && party.phase === 'play' && !party.paused && !party.counting);
/** Count what people do, and whether anything ever vanishes. */
const tally = (tv) => ask(tv, () => { window.seen = { home: {}, swoop: {}, pull: {}, hit: 0, shoo: 0, caught: 0, rounds: [] }; const step = Magpie.step; Magpie.step = (w, input, dt) => { const ev = step(w, input, dt); if (window.Magpies?.w === w) for (const e of ev) { const c = Magpies.birds[e.i], n = c && !c.player.auto ? c.name : ''; if (seen[e.type] && typeof seen[e.type] === 'object' && !Array.isArray(seen[e.type]) && n) seen[e.type][n] = (seen[e.type][n] || 0) + 1; else if (typeof seen[e.type] === 'number') seen[e.type]++; if (e.type === 'over') seen.rounds.push({ place: w.place, nests: w.nests.map((q) => Magpie.worth(q.pile)), t: Math.round(w.t) }); } return ev; }; });

/** Two thumbs on every phone, until done() on the TV is true. They fetch, carry home, raid, swoop and chase, like eager children. */
const play = async (o, done, limit = 170000) => {
  const hands = await Promise.all(o.phones.map(async (p) => ({ p, name: await ask(p, () => phone.me.name), thumb: null, press: null, hold: 0 }))), end = Date.now() + limit; let seen = 0;
  const lift = async (h) => { await h.press?.end().catch(() => {}); await h.thumb?.end().catch(() => {}); h.press = h.thumb = null; };
  try {
    while (!(await ask(o.tv, done))) {
      assert(Date.now() < end, 'took too long'); const now = await ask(o.tv, (names) => {
        if (!window.Magpies || party.phase !== 'play' || Magpies.phase !== 'play' || party.counting) return null; const { w, birds } = Magpies; return names.map((n) => {
          const i = birds.findIndex((c) => c.name === n), b = w.birds[i]; if (!b) return null; const home = w.nests[b.team], far = (p) => Math.hypot(p.x - b.x, p.y - b.y), kilos = Magpie.weight(b), kind = i % 4, near = (l, f) => l.filter(f).sort((p, q) => far(p) - far(q))[0];
          const raid = kind === 1 && !w.gentle && kilos < 4 && near(w.nests, (q) => q !== home && q.pile.length && !(q.rest > 0)), prey = kind === 2 && kilos < 3 && near(w.birds, (q) => q.team !== b.team && q.load.length > 1 && !(q.safe > 0) && far(q) < 380), item = near(w.items, (q) => !q.rider && q.z < 60 && kilos + Magpie.KINDS[q.kind].weight < Magpie.T.strong);
          let to = home.raider >= 0 && far(home) < 700 ? home : kilos > 3 || (w.left < 8 && kilos) ? home : b.pulling >= 0 ? w.nests[b.pulling] : prey || raid || item || home; const d = far(to) || 1, stop = to === raid && d < 30 ? 0 : d < 70 && to !== home ? 0.55 : 1;
          return { x: ((to.x - b.x) / d) * stop, y: ((to.y - b.y) / d) * stop, tap: to === item && b.target && !b.down, swoop: (to === prey && d < 300) || (d > 600 && kilos < 2) };
        });
      }, hands.map((h) => h.name));
      if (!now) { await Promise.all(hands.map(lift)); await wait(60); continue; } seen++;
      await Promise.all(hands.map(async (h, i) => {
        const q = now[i], t = h.p.page.touchscreen; if (!q) return; h.stick ??= await middle(h.p, '.stick'); h.act ??= await middle(h.p, '[data-button=act]'); if (!h.thumb) h.thumb = await t.touchStart(...h.stick); await h.thumb.move(h.stick[0] + q.x * 80, h.stick[1] + q.y * 80);
        if (h.press) { if (Date.now() > h.hold) { await h.press.end(); h.press = null; } } else if (q.tap || q.swoop) { h.press = await t.touchStart(...h.act); if (q.tap) { await h.press.end(); h.press = null; } else h.hold = Date.now() + 220; }
      }));
    }
  } finally { await Promise.all(hands.map(lift)); }
  assert(seen > 15, 'the thumbs hardly had a chance');
};
const over = () => party.phase === 'results', rows = (tv) => ask(tv, () => [...document.querySelectorAll('.places li')].map((n) => n.textContent.replace(/\s+/g, ' ').trim()));
/** What was counted is what lay in the nests, and the list at the end adds up. */
const adds = async (tv, rounds, nests) => { const got = await ask(tv, () => ({ ...seen, total: [...Magpies.total] })); assert.equal(got.rounds.length, rounds); assert.equal(new Set(got.rounds.map((r) => r.place)).size, Math.min(3, rounds), 'every round another place'); for (let i = 0; i < nests; i++) assert.equal(got.total[i], got.rounds.reduce((a, r) => a + r.nests[i], 0), 'the points add up'); return got; };
const full = async (o, k, people = o.phones.length, rounds = 3) => { const { tv, phones } = o; await tally(tv); await tap(phones[0], 'Start'); await flying(tv); if (o.real) await play(o, () => Magpies.phase === 'count', 260000); await speed(tv, k); await play(o, over, 280000); await speed(tv, 1); const nests = await ask(tv, () => Magpies.total.length), got = await adds(tv, rounds, nests); assert(got.rounds.every((r) => r.t === 180), 'three full minutes each'); assert(Object.keys(got.home).length >= people - (people > 4 ? 1 : 0), 'everybody brought something home: ' + JSON.stringify(got.home)); return got; };
const brief = (g) => `${g.rounds.map((r) => `${r.place} ${r.nests.join('/')}`).join(', ')}; brought home ${JSON.stringify(g.home)}, pulled ${JSON.stringify(g.pull)}, swoops ${JSON.stringify(g.swoop)}, ${g.hit} hits, ${g.shoo} chased, ${g.caught} caught`;
const lock = (p, off) => ask(p, (v) => { if (v) { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); } else { delete document.hidden; delete document.visibilityState; } document.dispatchEvent(new Event('visibilitychange')); }, off);

const parts = {
  /* a whole match for two, and a rematch */
  async two(o) {
    const { tv, phones } = o, got = await full(o, 5); await wait(1500); await shot(tv, 'two-results'); assert.equal((await rows(tv)).length, 2);
    await tap(phones[0], 'Play again'); await flying(tv); assert.deepEqual(await ask(tv, () => [party.round, Magpies.no, Magpies.total, Magpies.w.nests.map((n) => n.pile.length)]), [2, 0, [0, 0], [0, 0]], 'a fresh match'); await until(phones[1], () => phone.view === 'pad' && document.querySelector('[data-button=act]')); return `two: ${brief(got)}; rematch started`;
  },
  async four(o) { const look = setInterval(async () => { if (await ask(o.tv, () => Magpies.phase === 'done' && document.querySelectorAll('.awards li').length > 1).catch(() => 0)) { clearInterval(look); await wait(450); await shot(o.tv, 'awards').catch(() => {}); } }, 200); const got = await full(o, 4); clearInterval(look); await wait(1500); await shot(o.tv, 'four-results'); assert.equal((await rows(o.tv)).length, 4); return `four: ${brief(got)}`; },
  /* eight people, and how much work the TV has with them */
  async eight(o) {
    const { tv, phones } = o; await tally(tv); await tap(phones[0], 'Start'); await flying(tv); await speed(tv, 4); const watch = play(o, over, 280000); await wait(12000); const cost = await ask(tv, () => { const m = (f) => { const l = []; for (let i = 0; i < 90; i++) { const t = performance.now(); f(); l.push((performance.now() - t) / pace.k); } return +l.sort((x, y) => x - y)[84].toFixed(2); }; return { step: Magpies.phase === 'play' ? m(() => Magpies.step(1 / 60)) : 0, draw: m(() => Magpies.draw(0)) }; }); await shot(tv, 'eight'); await watch; await speed(tv, 1);
    const got = await adds(tv, 3, 8); assert(Object.keys(got.home).length >= 7, JSON.stringify(got.home)); assert(cost.step < 8 && cost.draw < 8, JSON.stringify(cost)); await wait(1500); await shot(tv, 'eight-results'); assert.equal((await rows(tv)).length, 8); await tap(phones[0], 'Play again'); await flying(tv); return `eight: step ${cost.step} ms, draw ${cost.draw} ms; ${brief(got)}; rematch started`;
  },
  /* three people in two teams, gentle: a computer helps out, nests are safe */
  async teams(o) {
    const { tv, phones } = o; await tally(tv); await tap(phones[0], 'Start'); await until(tv, () => window.Magpies); assert.deepEqual(await ask(tv, () => [Magpies.birds.length, Magpies.w.nests.length, Magpies.birds.filter((b) => b.spare).length]), [4, 2, 1]); await flying(tv); await speed(tv, 4); await play(o, over); await speed(tv, 1); const got = await adds(tv, 1, 2); assert.deepEqual(got.pull, {}); assert.match(await ask(tv, () => document.querySelector('.results h2').textContent), /win/); await wait(1500); await shot(tv, 'teams-results'); return `teams, gentle: ${brief(got)}`;
  },
  /* phones that lock, reload, pause and leave */
  async lost(o) {
    const { tv, phones } = o, [a, b, c] = phones, sam = () => ask(tv, () => { const i = Magpies.birds.findIndex((x) => x.name === 'Sam'), q = Magpies.w.birds[i]; return { x: q.x, y: q.y, auto: Magpies.birds[i].player.auto, px: Magpies.birds[i].player.pad.x, flown: q.stats.flown }; }); await tap(a, 'Start'); await flying(tv);
    const at = await middle(b, '.stick'), t = await b.page.touchscreen.touchStart(...at); await t.move(at[0] - 80, at[1]); await wait(300); assert((await sam()).px < -0.8); await lock(b, true); await until(tv, () => party.paused); const t0 = await ask(tv, () => Magpies.w.t); await wait(500); assert.equal(await ask(tv, () => Magpies.w.t), t0, 'the village waits'); await shot(tv, 'waiting'); await lock(b, false); await flying(tv); assert.equal((await sam()).auto, false); await t.end().catch(() => {}); await wait(250); assert.equal((await sam()).px, 0, 'the stick let go');
    await lock(b, true); await until(tv, () => party.paused); await tap(a, 'Play on without'); await flying(tv); const f0 = (await sam()).flown; await wait(2500); const now = await sam(); assert(now.auto && now.flown > f0 + 200, 'the computer flies for Sam'); await lock(b, false); await until(tv, () => !party.players[1].auto); await until(b, () => phone.view === 'pad'); const s = await b.page.touchscreen.touchStart(...(await middle(b, '.stick'))); await s.move(at[0] + 80, at[1]); await wait(300); assert((await sam()).px > 0.8, 'Sam flies again'); await s.end();
    await c.page.reload(); await until(c, () => window.phone?.view === 'pad'); await flying(tv); await b.page.tap('.strip .icon-btn'); await tap(b, 'Pause the game', 'dialog .btn'); await until(tv, () => party.paused); await tap(b, 'Continue'); await flying(tv);
    await c.page.tap('.strip .icon-btn'); await tap(c, 'Leave the game', 'dialog .btn'); await until(tv, () => party.players[2].auto); const n0 = await ask(tv, () => Magpies.w.birds[2].stats.flown); await wait(2000); assert(await ask(tv, () => Magpies.w.birds[2].stats.flown) > n0 + 150, 'a computer took over from Noor'); assert.equal(await ask(tv, () => party.phase), 'play');
    const late = await o.join('Leo'); assert.match(await ask(late, () => document.querySelector('.say').textContent), /already started/); await ask(tv, () => party.pause('menu')); await tap(a, 'End this game'); await until(tv, () => party.phase === 'lobby'); await tap(a, 'Start'); await flying(tv); assert.deepEqual(await ask(tv, () => party.players.filter((p) => !p.computer).map((p) => p.name)), ['Mia', 'Sam', 'Leo']); await until(late, () => phone.view === 'pad'); o.phones.splice(2, 1); return 'lost: locked and back, played by the computer and back, reload, pause, leaving, joining late, ended by the leader';
  },
  /* a whole match with every message 80 to 200 ms late */
  async slow(o) {
    const { tv } = o, target = +new URL(o.server.url).port, pipes = new Set(), proxy = net.createServer((s) => { const d = net.connect(target, '127.0.0.1'); pipes.add(s); for (const [f, t] of [[s, d], [d, s]]) { let at = 0; f.on('data', (x) => { at = Math.max(at, Date.now() + 80 + Math.random() * 120); setTimeout(() => t.destroyed || t.write(x), at - Date.now()); }); f.on('close', () => { pipes.delete(s); setTimeout(() => t.destroy(), 200); }); f.on('error', () => {}); } }).listen(0, '127.0.0.1'); await wait(50);
    try {
      const code = await ask(tv, () => party.phones.code); for (const [i, size] of ['phone', 'landscape'].entries()) { const p = await o.visit(`http://localhost:${proxy.address().port}/join/${code}`, size, true); await until(p, () => document.querySelector('.join .colors')?.offsetParent); await p.page.type('input[aria-label="Your name"]', ['Mia', 'Sam'][i]); await p.page.tap('.join .btn.primary'); await until(p, () => phone.view); o.phones.push(p); }
      o.real = true; /* the first round in real time, or the delay would count three times */ const got = await full(o, 3); return `slow connection: ${brief(got)}`;
    } finally { proxy.close(); pipes.forEach((s) => s.destroy()); }
  },
};
const SET = { two: [2, seed({})], four: [4, seed({})], eight: [8, seed({})], teams: [3, seed({ rounds: 1, teams: 'two', rules: 'gentle' })], lost: [3, seed({}, 1)], slow: [0, seed({}, 2)] };
module.exports = async (only) => {
  const list = only.length ? only : Object.keys(parts);
  for (const name of list) { // one browser at a time: this Mac has 8 GB
    const t = Date.now(), [n, options] = SET[name], o = await openPhones(ID, n, { options, tvSize: 'laptop' });
    try { const text = await parts[name](o); clean(o); console.log(`ok  ${text} (${Math.round((Date.now() - t) / 1000)} s)`); }
    catch (e) { for (const [k, p] of [['tv', o.tv], ...o.phones.slice(0, 3).map((x, i) => ['phone' + i, x])]) await shot(p, `failed-${name}-${k}`).catch(() => {}); console.error('Pictures: ' + OUT, JSON.stringify([o.tv.errors, o.phones.map((p) => p.errors)])); process.exitCode = 1; console.error(name, e); }
    finally { await Promise.race([o.close(), wait(5000)]); }
  }
  process.exit();
};
