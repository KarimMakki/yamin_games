// Real play in Chrome: one TV and up to eight phones with real touches. Run through test.js: node leaf-blowers/test.js browser [two four eight teams lost slow]
const assert = require('assert'), path = require('path'), fs = require('fs'), os = require('os'), net = require('net'), { openPhones } = require('../tools/browser.js');
const ID = 'leaf-blowers', wait = (ms) => new Promise((r) => setTimeout(r, ms)), OUT = path.join(os.tmpdir(), 'cozy-check', ID + '-play');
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
const flying = (tv) => until(tv, () => window.leafblowers && leafblowers.phase === 'play' && party.phase === 'play' && !party.paused && !party.counting);
/** Write down how every round ended, before it is counted. */
const tally = (tv) => ask(tv, () => { window.rounds = []; window.did = {}; const step = Blow.rules.step; Blow.rules.step = (w, input, dt) => { const ev = step(w, input, dt); if (leafblowers.w !== w) return ev; for (const e of ev) if (['gust', 'cocoa', 'duel', 'net', 'goldOver', 'guest'].includes(e.type)) did[e.type] = (did[e.type] || 0) + 1; if (w.over) rounds.push({ place: w.id, t: Math.round(w.t), leaves: leafblowers.garden.map((g) => { let c = 0; for (let i = 0; i < w.n; i++) if (Blow.rules.ownerAt(w, w.x[i], w.y[i]) === g) c += Blow.rules.WORTH[w.kind[i]]; return c; }), sent: leafblowers.players.map((p, i) => (p.auto ? -1 : Math.round(w.people[i].stats.sent))) }); return ev; }; });

/** Two thumbs on every phone, until done() on the TV is true. They walk behind leaves, blow them next door, tap gusts and fetch cocoa. */
const play = async (o, done, limit = 280000) => {
  const hands = await Promise.all(o.phones.map(async (p) => ({ p, name: await ask(p, () => phone.me.name), thumb: null, press: null, tapped: 0 }))), end = Date.now() + limit; let seen = 0;
  const lift = async (h) => { await h.press?.end().catch(() => {}); await h.thumb?.end().catch(() => {}); h.press = h.thumb = null; };
  try {
    while (!(await ask(o.tv, done))) {
      assert(Date.now() < end, 'took too long'); const now = await ask(o.tv, (names) => {
        if (!window.leafblowers || party.phase !== 'play' || leafblowers.phase !== 'play' || party.counting || party.paused) return null; const { w, players } = leafblowers, R = Blow.rules;
        return names.map((n) => {
          const i = players.findIndex((c) => c.name === n), p = w.people[i]; if (!p || players[i].auto) return null; const far = (x, y) => Math.hypot(x - p.x, y - p.y), mug = !p.cocoa && i % 2 && w.mugs.filter((q) => q.on && q.garden !== p.garden).sort((a, b) => far(a.x, a.y) - far(b.x, b.y))[0]; if (mug && far(mug.x, mug.y) < 420) return { x: (mug.x - p.x) / far(mug.x, mug.y), y: (mug.y - p.y) / far(mug.x, mug.y), blow: false };
          let best = null, low = 1e9; for (let k = 0; k < w.n; k += 1) if (w.own[k] === p.garden) { const d = far(w.x[k], w.y[k]) - R.CELL * w.dens[w.slot[k]] * 4; if (d < low) { low = d; best = k; } } if (best === null) return { x: 0, y: 0, blow: false };
          const x = w.x[best], y = w.y[best]; let to = null, near = 1e9; for (let j = 0; j < 2; j++) { const q = w.rays[(p.garden + j) % w.N], a = Math.max(q.inner + 30, Math.min(q.end - 60, (x - R.CX) * q.dx + (y - R.CY) * q.dy)), bx = R.CX + q.dx * a, by = R.CY + q.dy * a, d = Math.hypot(bx - x, by - y); if (d < near && !w.net[(p.garden + (j ? 1 : w.N - 1)) % w.N]) { near = d; to = [bx, by]; } } if (!to) to = [R.CX, R.CY];
          const l = Math.hypot(to[0] - x, to[1] - y) || 1, dx = (to[0] - x) / l, dy = (to[1] - y) / l, sx = x - dx * 70, sy = y - dy * 70, s = far(sx, sy); if (s > 46 && !p.on) return { x: (sx - p.x) / s, y: (sy - p.y) / s, blow: false }; return { x: dx * 0.8, y: dy * 0.8, blow: far(x, y) < 230, tap: p.cocoa || (p.ready >= 1 && near < 130) };
        });
      }, hands.map((h) => h.name));
      if (!now) { await Promise.all(hands.map(lift)); await wait(60); continue; } seen++;
      await Promise.all(hands.map(async (h, i) => {
        const q = now[i], t = h.p.page.touchscreen; if (!q) return; h.stick ??= await middle(h.p, '.stick'); h.act ??= await middle(h.p, '[data-button=act]'); if (!h.thumb) h.thumb = await t.touchStart(...h.stick); await h.thumb.move(h.stick[0] + q.x * 80, h.stick[1] + q.y * 80);
        if (h.press && (!q.blow || q.tap)) { await h.press.end(); h.press = null; } else if (!h.press && q.blow) { h.press = await t.touchStart(...h.act); if (q.tap) { await h.press.end(); h.press = null; } }
      }));
    }
  } finally { await Promise.all(hands.map(lift)); }
  assert(seen > 15, 'the thumbs hardly had a chance');
};
const over = () => party.phase === 'results', rows = (tv) => ask(tv, () => [...document.querySelectorAll('.places li')].map((n) => n.textContent.replace(/\s+/g, ' ').trim()));
/** What was counted is what really lay there, and the list at the end adds up. */
const adds = async (tv, n) => { const got = await ask(tv, () => ({ rounds, did, leaves: [...leafblowers.leaves], points: [...leafblowers.points] })); assert.equal(got.rounds.length, n); assert.equal(new Set(got.rounds.map((r) => r.place)).size, Math.min(3, n), 'every round another place'); got.leaves.forEach((v, i) => assert.equal(v, got.rounds.reduce((a, r) => a + r.leaves[i], 0), 'the leaves add up')); if (got.leaves.length > 2) got.points.forEach((v, i) => assert.equal(v, got.rounds.reduce((a, r) => a + r.leaves.filter((x) => x > r.leaves[i]).length, 0), 'the points add up')); got.rounds.forEach((r) => r.sent.forEach((s) => assert(s < 0 || s > 0, 'everybody sent something: ' + r.sent))); return got; };
const full = async (o, k, rounds = 3, seconds = 120) => { const { tv, phones } = o; await tally(tv); await tap(phones[0], 'Start'); await flying(tv); if (o.real) await play(o, () => leafblowers.phase === 'count'); await speed(tv, k); await play(o, over); await speed(tv, 1); const got = await adds(tv, rounds); assert(got.rounds.every((r) => r.t === seconds), 'every round as long as it should be'); return got; };
const brief = (g) => `${g.rounds.map((r) => `${r.place} ${r.leaves.join('/')}`).join(', ')}; ${JSON.stringify(g.did)}`;
const lock = (p, off) => ask(p, (v) => { if (v) { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); } else { delete document.hidden; delete document.visibilityState; } document.dispatchEvent(new Event('visibilitychange')); }, off);
const at = (o, name, when) => { let k = 0; const look = setInterval(async () => { if (!k && (await ask(o.tv, when).catch(() => 0))) { k = 1; clearInterval(look); await shot(o.tv, name).catch(() => {}); } }, 150); return () => clearInterval(look); };

const parts = {
  /* a whole match for two, and a rematch */
  async two(o) {
    const { tv, phones } = o, got = await full(o, 6); await wait(1200); await shot(tv, 'two-results'); assert.equal((await rows(tv)).length, 2);
    await tap(phones[0], 'Play again'); await flying(tv); assert.deepEqual(await ask(tv, () => [party.round, leafblowers.no, leafblowers.points, leafblowers.leaves]), [2, 0, [0, 0], [0, 0]], 'a fresh match'); await until(phones[1], () => phone.view === 'pad' && document.querySelector('[data-button=act]')); return `two: ${brief(got)}; rematch started`;
  },
  async four(o) { const stop = [at(o, 'counting', () => leafblowers.phase === 'count' && leafblowers.count.at === 2), at(o, 'awards', () => leafblowers.phase === 'done' && document.querySelectorAll('.awards ul li').length > 2)], got = await full(o, 5); stop.forEach((f) => f()); await wait(1200); await shot(o.tv, 'four-results'); await shot(o.phones[1], 'four-phone'); assert.equal((await rows(o.tv)).length, 4); return `four: ${brief(got)}`; },
  /* eight people, and how much work the TV has at the busiest moment */
  async eight(o) {
    const { tv, phones } = o; await tally(tv); await tap(phones[0], 'Start'); await flying(tv); await speed(tv, 5); const watch = play(o, over); watch.catch(() => {}); await until(tv, () => leafblowers.phase === 'play' && leafblowers.w.left < 16); await speed(tv, 1);
    const cost = await ask(tv, async () => { const fps = await new Promise((r) => { let n = 0, t = performance.now(); const f = () => { if (++n < 150) requestAnimationFrame(f); else r(Math.round((149000) / (performance.now() - t))); }; requestAnimationFrame(f); }), m = (f) => { const l = []; for (let i = 0; i < 100; i++) { const t = performance.now(); f(); l.push(performance.now() - t); } l.sort((x, y) => x - y); return [+l[50].toFixed(2), +l[95].toFixed(2)]; }; const leaves = leafblowers.w.n; return { leaves, fps, draw: m(() => leafblowers.draw(0)), step: m(() => leafblowers.step(1 / 60)) }; }); await shot(tv, 'eight'); await speed(tv, 5); await watch; await speed(tv, 1);
    const got = await adds(tv, 3); assert(cost.step[1] < 8 && cost.draw[1] < 8, JSON.stringify(cost)); await wait(1200); await shot(tv, 'eight-results'); assert.equal((await rows(tv)).length, 8); await tap(phones[0], 'Play again'); await flying(tv); return `eight: ${JSON.stringify(cost)}; ${brief(got)}; rematch started`;
  },
  /* three people and a computer change teams and take a stronger blower, all on their phones */
  async teams(o) {
    const { tv, phones } = o, [a, b, c] = phones, side = () => ask(tv, () => [...document.querySelectorAll('.prepare .side')].map((s) => [...s.querySelectorAll('.person b')].map((n) => n.textContent.replace(' ✓', '')))); await tally(tv); await tap(a, 'Start'); await until(tv, () => document.querySelector('.prepare')); assert.deepEqual((await side()).map((l) => l.length), [2, 2]);
    await tap(c, 'Join the Geese'); await wait(300); assert.deepEqual((await side()).map((l) => l.length), [1, 3]); await until(a, () => [...document.querySelectorAll('.choices .btn')].some((n) => n.textContent.includes('Join the') && n.disabled)); await tap(b, 'Stronger blower'); await wait(200); await shot(tv, 'teams-prepare'); await shot(b, 'teams-phone'); for (const p of phones) await tap(p, 'ready');
    await flying(tv); const power = await ask(tv, () => leafblowers.w.people.map((p) => +p.power.toFixed(2))); assert(power[0] > 2 && power[1] > 1.5 && power[2] === 1, 'alone against three is stronger: ' + power); await speed(tv, 5); await play(o, over); await speed(tv, 1); const got = await adds(tv, 1); assert.match(await ask(tv, () => document.querySelector('.results h2').textContent), /win|draw|tie/i); await wait(1200); await shot(tv, 'teams-results');
    await tap(a, 'Play again'); await flying(tv); assert.deepEqual(await ask(tv, () => leafblowers.side), [0, 1, 1, 1], 'the same teams in a rematch'); return `teams: ${brief(got)}; rematch with the same teams`;
  },
  /* phones that lock, reload, pause and leave */
  async lost(o) {
    const { tv, phones } = o, [a, b, c] = phones, sam = () => ask(tv, () => { const i = leafblowers.players.findIndex((x) => x.name === 'Sam'), q = leafblowers.w.people[i]; return { auto: leafblowers.players[i].auto, px: leafblowers.players[i].pad.x, on: q.on, walked: q.stats.walked }; }); await tap(a, 'Start'); await flying(tv);
    const s0 = await middle(b, '.stick'), act = await middle(b, '[data-button=act]'), t = await b.page.touchscreen.touchStart(...s0); await t.move(s0[0] - 80, s0[1]); const h = await b.page.touchscreen.touchStart(...act); await wait(450); let q = await sam(); assert(q.px < -0.8 && q.on, 'walks and blows at once'); await lock(b, true); await until(tv, () => party.paused); const t0 = await ask(tv, () => leafblowers.w.t); await wait(500); assert.equal(await ask(tv, () => leafblowers.w.t), t0, 'the gardens wait'); await shot(tv, 'waiting'); await lock(b, false); await flying(tv); assert.equal((await sam()).auto, false); await t.end().catch(() => {}); await h.end().catch(() => {}); await wait(300); q = await sam(); assert(q.px === 0 && !q.on, 'both thumbs let go');
    await lock(b, true); await until(tv, () => party.paused); await tap(a, 'Play on without'); await flying(tv); const f0 = (await sam()).walked; await wait(2500); q = await sam(); assert(q.auto && q.walked > f0 + 100, 'a computer blows for Sam'); await lock(b, false); await until(tv, () => !party.players[1].auto); await until(b, () => phone.view === 'pad'); const s = await b.page.touchscreen.touchStart(...(await middle(b, '.stick'))); await s.move(s0[0] + 80, s0[1]); await wait(300); assert((await sam()).px > 0.8, 'Sam walks again'); await s.end();
    await c.page.reload(); await until(c, () => window.phone?.view === 'pad'); await flying(tv); await b.page.tap('.strip .icon-btn'); await tap(b, 'Pause the game', 'dialog .btn'); await until(tv, () => party.paused); await tap(b, 'Continue'); await flying(tv);
    await c.page.tap('.strip .icon-btn'); await tap(c, 'Leave the game', 'dialog .btn'); await until(tv, () => party.players[2].auto); const n0 = await ask(tv, () => leafblowers.w.people[2].stats.walked); await wait(2500); assert(await ask(tv, () => leafblowers.w.people[2].stats.walked) > n0 + 100, 'a computer took over from Noor'); assert.equal(await ask(tv, () => party.phase), 'play');
    const late = await o.join('Leo'); assert.match(await ask(late, () => document.querySelector('.say').textContent), /already started/); await ask(tv, () => party.pause('menu')); await tap(a, 'End this game'); await until(tv, () => party.phase === 'lobby'); await tap(a, 'Start'); await flying(tv); assert.deepEqual(await ask(tv, () => party.players.filter((p) => !p.computer).map((p) => p.name)), ['Mia', 'Sam', 'Leo']); await until(late, () => phone.view === 'pad'); o.phones.splice(2, 1); return 'lost: locked and back, played by the computer and back, reload, pause, leaving, joining late, ended by the leader';
  },
  /* a whole match with every message 80 to 200 ms late */
  async slow(o) {
    const { tv } = o, target = +new URL(o.server.url).port, pipes = new Set(), proxy = net.createServer((s) => { const d = net.connect(target, '127.0.0.1'); pipes.add(s); for (const [f, t] of [[s, d], [d, s]]) { let at = 0; f.on('data', (x) => { at = Math.max(at, Date.now() + 80 + Math.random() * 120); setTimeout(() => t.destroyed || t.write(x), at - Date.now()); }); f.on('close', () => { pipes.delete(s); setTimeout(() => t.destroy(), 200); }); f.on('error', () => {}); } }).listen(0, '127.0.0.1'); await wait(50);
    try {
      const code = await ask(tv, () => party.phones.code); for (const [i, size] of ['phone', 'landscape'].entries()) { const p = await o.visit(`http://localhost:${proxy.address().port}/join/${code}`, size, true); await until(p, () => document.querySelector('.join .colors')?.offsetParent); await p.page.type('input[aria-label="Your name"]', ['Mia', 'Sam'][i]); await p.page.tap('.join .btn.primary'); await until(p, () => phone.view); o.phones.push(p); }
      o.real = true; /* the first round in real time, or the delay would count three times */ const got = await full(o, 4, 3, 90); return `slow connection: ${brief(got)}`;
    } finally { proxy.close(); pipes.forEach((s) => s.destroy()); }
  },
};
const SET = { two: [2, seed({})], four: [4, seed({})], eight: [8, seed({})], teams: [3, seed({ rounds: 1, teams: 'two', strong: 'pick' }, 1)], lost: [3, seed({}, 1)], slow: [0, seed({ time: 90 }, 2)] };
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
