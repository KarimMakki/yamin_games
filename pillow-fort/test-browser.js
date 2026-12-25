// Real play in Chrome: one TV and up to eight phones with real touches. Run through test.js: node pillow-fort/test.js browser [two four eight teams4 teams8 extra lost slow rooms]
const assert = require('assert'), path = require('path'), fs = require('fs'), os = require('os'), net = require('net'), { openPhones } = require('../tools/browser.js');
const ID = 'pillow-fort', wait = (ms) => new Promise((r) => setTimeout(r, ms)), OUT = path.join(os.tmpdir(), 'cozy-check', ID + '-play');
const ask = (p, fn, ...a) => p.page.evaluate(fn, ...a), until = (p, fn, ...a) => p.page.waitForFunction(fn, { timeout: 25000, polling: 50 }, ...a);
const middle = (p, sel) => ask(p, (s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
const tap = async (p, text, sel = '.choices .btn') => { await until(p, (t, s) => [...document.querySelectorAll(s)].some((b) => b.textContent.includes(t) && !b.disabled && b.offsetParent), text, sel); await wait(300); const at = await ask(p, (t, s) => { const r = [...document.querySelectorAll(s)].find((n) => n.textContent.includes(t) && !n.disabled).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, text, sel); await p.page.touchscreen.tap(...at); };
const seed = (options, bots = 0) => ({ settings: { sound: false }, [ID + ':party']: { bots, options } });
const shot = (p, name) => { fs.mkdirSync(OUT, { recursive: true }); return p.page.screenshot({ path: `${OUT}/${name}.png` }); };
/** Let the TV's clock run k times as fast. Every step of the match is still played. */
const speed = (tv, k) => ask(tv, (n) => { if (!window.pace) { const now = performance.now.bind(performance), raf = requestAnimationFrame.bind(window); window.pace = { k: 1, at: now(), base: now() }; performance.now = () => pace.base + (now() - pace.at) * pace.k; window.requestAnimationFrame = (f) => raf(() => f(performance.now())); window.setPace = (v) => { pace.base = performance.now(); pace.at = now(); pace.k = v; }; } setPace(n); }, k);
const fighting = (tv) => until(tv, () => window.fort && fort.phase === 'play' && party.phase === 'play' && !party.paused && !party.counting);
const lock = (p) => ask(p, () => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }), unlock = (p) => ask(p, () => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); });
/** Counts on the TV what everybody does. */
const tally = (tv) => ask(tv, () => { if (window.count) return; window.count = { throws: {}, hits: {}, catches: 0, caught: 0, dreams: 0, rounds: [], rooms: [], waits: [] }; const step = Fort.rules.step; Fort.rules.step = (w, i, dt) => { const list = step(w, i, dt); if (window.fort && fort.w === w) for (const e of list) { const p = fort.players[e.type === 'hit' ? e.by : e.i], add = (o) => { if (p && !p.computer) o[p.name] = (o[p.name] || 0) + 1; }; if (e.type === 'throw') add(count.throws); if (e.type === 'hit') add(count.hits); if (e.type === 'catch') count.catches++; if (e.type === 'caught') count.caught++; if (e.type === 'dream') count.dreams++; if (e.type === 'over') { count.rounds.push(Math.round(w.time)); count.rooms.push(w.id); count.waits.push(Math.round(w.time - Math.min(...w.kids.map((k) => k.at || w.time)))); } } return list; }; });

/** Two thumbs on every phone until done() on the TV is true. They play like eager children: run to a pillow, turn to somebody, tap or hold. */
const play = async (o, done, { limit = 280000, each } = {}) => {
  const hands = await Promise.all(o.phones.map(async (p) => ({ p, stick: await middle(p, '.stick'), act: await middle(p, '[data-button=act]'), thumb: null, press: null, since: 0, name: await ask(p, () => phone.me.name) }))), end = Date.now() + limit;
  try {
    while (!(await ask(o.tv, done))) {
      assert(Date.now() < end, 'took too long'); await each?.();
      const plan = await ask(o.tv, (names) => { if (!window.fort || fort.phase !== 'play' || party.paused || party.counting) return names.map(() => null); const { w } = fort, R = Fort.rules; return names.map((n) => {
        const i = fort.players.findIndex((p) => p.name === n), k = w.kids[i]; if (!k) return null; if (!R.up(k)) return { x: Math.cos(w.time + i), y: Math.sin(w.time * 0.7 + i), press: k.dream.rest <= 0 ? 'tap' : '' }; if (w.guest?.kind === 'parent') return { x: 0, y: 0, press: '' };
        const foes = w.kids.filter((q) => R.up(q) && R.foes(w, i, q.i)), near = (l) => l.slice().sort((a, b) => Math.hypot(a.x - k.x, a.y - k.y) - Math.hypot(b.x - k.x, b.y - k.y))[0], foe = near(foes), at = k.hold ? foe : near(w.pillows.filter((p) => p.state === 'lie' && R.warm(w, p.x, p.y))) || foe; if (!at) return null;
        const f = R.T.warm[w.stage], cold = !R.warm(w, k.x, k.y, 40, true), far = Math.hypot(at.x - k.x, at.y - k.y) || 1, to = cold ? [-k.x, -k.y] : k.hold && far < 200 ? [-(at.y - k.y), at.x - k.x] : Fort.ai.way(w, k.x, k.y, at.x, at.y).map((v, j) => v - (j ? k.y : k.x)), d = Math.hypot(...to) || 1, clear = R.lane(w, k, at.x, at.y);
        return k.hold && !cold && far < 560 && clear && f ? { x: (at.x - k.x) / far, y: (at.y - k.y) / far, press: far < 290 ? 'tap' : 'hold' } : { x: to[0] / d, y: to[1] / d, press: !k.hold && Math.random() < 0.06 ? 'tap' : '' };
      }); }, hands.map((h) => h.name));
      await Promise.all(hands.map(async (h, i) => { const w = plan[i], t = h.p.page.touchscreen; if (h.press && (!w || w.press !== 'hold' || Date.now() - h.since > h.long)) { await h.press.end(); h.press = null; h.since = Date.now(); return; } if (!w) { await h.thumb?.end(); h.thumb = null; return; } if (!h.thumb) h.thumb = await t.touchStart(...h.stick); await h.thumb.move(h.stick[0] + w.x * 80, h.stick[1] + w.y * 80); if (w.press && !h.press && Date.now() - h.since > 120) { h.press = await t.touchStart(...h.act); h.since = Date.now(); h.long = 900 / (o.pace || 1); if (w.press === 'tap') { await h.press.end(); h.press = null; } } }));
    }
  } finally { for (const h of hands) { await h.press?.end().catch(() => {}); await h.thumb?.end().catch(() => {}); } }
};
/** A whole match from the lobby to the results. */
const match = async (o, { pace = 3, start = 'Start', ready, name = '' } = {}) => {
  const { tv, phones } = o; await tally(tv); await ask(tv, () => Object.assign(count, { throws: {}, hits: {}, catches: 0, caught: 0, dreams: 0, rounds: [], rooms: [], waits: [] })); if (start) await tap(phones[0], start); await ready?.(); await fighting(tv); await until(phones.at(-1), () => phone.view === 'pad' && document.querySelector('[data-button=act]')); o.pace = pace; await speed(tv, pace); let shots = 0;
  await play(o, () => party.phase === 'results', { each: async () => { if (name && shots < 3 && (await ask(tv, () => fort.phase === 'play' && fort.w.time > 25)) && (await ask(tv, () => fort.no)) === shots) { shots++; await shot(tv, `${name}-${shots}`); } } }); await speed(tv, 1); await wait(300);
  const got = await ask(tv, () => ({ ...count, wins: fort.wins, names: party.places.flat().map((x) => x.player.name), first: party.places[0].map((x) => x.player.name), title: document.querySelector('.results h2').textContent })), people = phones.length; assert.equal(got.names.length, await ask(tv, () => fort.players.length)); assert(Object.keys(got.throws).length >= people * 0.99, 'everybody threw: ' + JSON.stringify(got.throws)); return got;
};
const brief = (g) => `${g.title} rounds won ${g.wins.join(' ')} (${g.rooms.map((r, i) => `${r} ${g.rounds[i]} s, first asleep waited ${g.waits[i]} s`).join('; ')}); throws ${JSON.stringify(g.throws)}, hits ${JSON.stringify(g.hits)}, catches ${g.catches}, dream pillows ${g.dreams}`;
/** How long a step and a picture take, and how even the pictures come, while everybody fights. */
const cost = async (tv) => { const c = await ask(tv, async () => { const time = (f, n) => { const l = []; for (let i = 0; i < n; i++) { const t = performance.now(); f(); l.push(performance.now() - t); } return +l.sort((a, b) => a - b)[Math.floor(n * 0.95)].toFixed(2); }; const gaps = []; let last = 0; await new Promise((done) => { const f = (t) => { if (last) gaps.push(t - last); last = t; gaps.length < 240 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); }); gaps.sort((a, b) => a - b); return { step: time(() => fort.step(1 / 60), 60), draw: time(() => fort.draw(0.5), 60), middle: +gaps[120].toFixed(1), late: +gaps[228].toFixed(1) }; }); assert(c.step < 8 && c.draw < 8, JSON.stringify(c)); return `step ${c.step} ms, draw ${c.draw} ms, pictures every ${c.middle} ms (19 of 20 within ${c.late})`; };

const parts = {
  async two(o) {
    const got = await match(o, { name: 'two' }), { tv, phones } = o; assert(Math.max(...got.wins) === 2 || got.rounds.length === 5); await shot(tv, 'two-results'); await shot(phones[0], 'two-results-phone');
    await tap(phones[0], 'Play again'); await until(tv, () => party.round === 2 && fort.phase === 'intro'); assert.deepEqual(await ask(tv, () => [fort.wins, fort.no]), [[0, 0], 0]); await tap(phones[1], 'Hop', '[data-button]'); const again = await match(o, { start: '', pace: 4 }); return `${brief(got)}\n  rematch: ${brief(again)}`;
  },
  async four(o) { const got = await match(o, { name: 'four' }); await shot(o.tv, 'four-results'); return brief(got); },
  async eight(o) { const { tv, phones } = o; await tap(phones[0], 'Start'); await fighting(tv); const c = await cost(tv), got = await match(o, { start: '', name: 'eight' }); await shot(tv, 'eight-results'); return `${brief(got)}\n  ${c}`; },
  /* four people choose their teams on the phones, somebody changes sides */
  async teams4(o) {
    const { tv, phones } = o, ready = async () => { await until(phones[1], () => [...document.querySelectorAll('.choices .btn')].some((b) => /Join the/.test(b.textContent))); const before = await ask(tv, () => document.querySelectorAll('.side.t0 .kid').length); await tap(phones[1], 'Join the Moons'); await tap(phones[0], 'Join the Stars'); await until(tv, (n) => document.querySelectorAll('.side.t0 .kid').length === n, before); await shot(tv, 'teams-choose'); for (const p of phones) await tap(p, 'ready'); };
    const got = await match(o, { ready, name: 'teams4' }); assert.deepEqual(await ask(tv, () => fort.teams), [1, 0, 0, 1]); assert.equal(got.first.length, 2); const won = got.wins[0] > got.wins[1] ? ['Noor', 'Sam'] : ['Leo', 'Mia']; if (got.wins[0] !== got.wins[1]) assert.deepEqual(got.first.sort(), won); await wait(1500); await shot(tv, 'teams4-results'); await tap(phones[0], 'Play again'); await until(tv, () => party.round === 2 && fort.phase === 'intro'); assert.deepEqual(await ask(tv, () => fort.teams), [1, 0, 0, 1], 'a rematch keeps the teams'); return brief(got);
  },
  async teams8(o) { const { tv, phones } = o, got = await match(o, { ready: async () => { for (const p of phones) await tap(p, 'ready'); }, name: 'teams8' }); assert.equal(got.first.length % 4, 0); await shot(tv, 'teams8-results'); return brief(got); },
  /* a small child gets two extra hearts; two computers fill up */
  async extra(o) {
    const { tv, phones } = o, got = await match(o, { ready: async () => { await tap(phones[1], 'Extra hearts'); await until(phones[1], () => document.querySelector('.choices').textContent.includes('+1')); await tap(phones[1], 'Extra hearts'); await until(phones[1], () => document.querySelector('.choices').textContent.includes('+2')); await shot(phones[1], 'extra-phone'); for (const p of phones) await tap(p, 'ready'); } }); assert.deepEqual(await ask(tv, () => fort.w.kids.map((k) => k.full)), [3, 5, 3, 3]); return brief(got);
  },
  /* phones that lock, reload and leave; a pause; joining late; ended by the leader */
  async lost(o) {
    const { tv, phones } = o, [a, b, c] = phones, i = (n) => ask(tv, (x) => fort.players.findIndex((k) => k.name === x), n); await tap(a, 'Start'); await fighting(tv); await ask(tv, () => { const s = Fort.rules.step; Fort.rules.step = (w, x, dt) => { w.kids.forEach((k) => { if (k.state === 'up') k.hearts = Math.max(k.hearts, 2); }); return s(w, x, dt); }; });
    // a locked phone lets go of the button without throwing, the game waits, and goes on by itself
    const n = await i('Sam'), st = await middle(b, '.stick'), t = await b.page.touchscreen.touchStart(...st); await t.move(st[0] - 80, st[1]); await wait(250); assert(await ask(tv, (k) => fort.players[k].pad.x < -0.8, n)); await lock(b); await until(tv, () => party.paused); const clock = await ask(tv, () => fort.w.time); await wait(500); assert.equal(await ask(tv, () => fort.w.time), clock); await shot(tv, 'paused'); await unlock(b); await fighting(tv); assert.equal(await ask(tv, (k) => fort.players[k].auto, n), false); await t.end().catch(() => {});
    // the others go on; the computer plays for Sam until the phone is back
    await lock(b); await until(tv, () => party.paused); await tap(a, 'Play on without'); await fighting(tv); const from = await ask(tv, (k) => [fort.w.kids[k].x, fort.w.kids[k].y], n); await wait(2500); const to = await ask(tv, (k) => [fort.w.kids[k].x, fort.w.kids[k].y], n); assert(Math.hypot(from[0] - to[0], from[1] - to[1]) > 5, 'the computer plays for Sam'); await unlock(b); await until(tv, (k) => !fort.players[k].auto, n); await until(b, () => phone.view === 'pad'); const s2 = await b.page.touchscreen.touchStart(...(await middle(b, '.stick'))); await s2.move((await middle(b, '.stick'))[0] + 80, (await middle(b, '.stick'))[1]); await wait(250); assert(await ask(tv, (k) => fort.players[k].pad.x > 0.8, n), 'Sam steers again'); await s2.end();
    // a phone that reloads gets its child back
    await c.page.reload(); await until(c, () => window.phone?.view === 'pad' && document.querySelector('.fort-me canvas')); await fighting(tv);
    // a pause while the button is held: afterwards nobody has thrown by accident
    const me = await i('Mia'); await until(tv, (k) => { const q = fort.w.kids[k]; q.hold = q.hold || 'plain'; return q.tumble <= 0 && !fort.w.guest; }, me); const hold = await a.page.touchscreen.touchStart(...(await middle(a, '[data-button=act]'))); await until(tv, (k) => fort.w.kids[k].charge >= 0, me); await b.page.tap('.strip .icon-btn'); await tap(b, 'Pause the game', 'dialog .btn'); await until(tv, () => party.paused); await hold.end().catch(() => {}); await tap(b, 'Continue'); await fighting(tv); await wait(200);
    // somebody leaves for good, the match goes on; somebody new waits; the leader ends it
    await c.page.tap('.strip .icon-btn'); await tap(c, 'Leave the game', 'dialog .btn'); await until(tv, () => fort.players.find((x) => x.name === 'Noor').auto); await wait(500); assert.equal(await ask(tv, () => party.phase), 'play'); const late = await o.join('Leo'); assert.match(await ask(late, () => document.querySelector('.say').textContent), /already started/); await ask(tv, () => party.pause('menu')); await tap(a, 'End this game'); await until(tv, () => party.phase === 'lobby'); await tap(a, 'Start'); await until(late, () => phone.view === 'pad'); o.phones.splice(2, 1);
    return 'lost phones: locked and back, played by the computer and back, reload, pause while holding, leaving, joining late, ended by the leader';
  },
  /* a whole match with every message 80 to 200 ms late */
  async slow(o) {
    const { tv } = o, target = +new URL(o.server.url).port, pipes = new Set(), proxy = net.createServer((s) => { const d = net.connect(target, '127.0.0.1'); pipes.add(s); for (const [f, t] of [[s, d], [d, s]]) { let at = 0; f.on('data', (x) => { at = Math.max(at, Date.now() + 80 + Math.random() * 120); setTimeout(() => t.destroyed || t.write(x), at - Date.now()); }); f.on('close', () => { pipes.delete(s); setTimeout(() => t.destroy(), 200); }); f.on('error', () => {}); } }).listen(0, '127.0.0.1'); await wait(50);
    try {
      const code = await ask(tv, () => party.phones.code); for (const [i, size] of ['phone', 'landscape'].entries()) { const p = await o.visit(`http://localhost:${proxy.address().port}/join/${code}`, size, true); await until(p, () => document.querySelector('.join .colors')?.offsetParent); await p.page.type('input[aria-label="Your name"]', ['Mia', 'Sam'][i]); await p.page.tap('.join .btn.primary'); await until(p, () => phone.view); o.phones.push(p); }
      return 'slow connection: ' + brief(await match(o, { pace: 2 }));
    } finally { proxy.close(); pipes.forEach((s) => s.destroy()); }
  },
};
const SET = { two: [2, seed({ match: 2 })], four: [4, seed({ match: 2 })], eight: [8, seed({ match: 2 })], teams4: [4, seed({ match: 2, mode: 'teams' })], teams8: [8, seed({ match: 2, mode: 'teams' })], extra: [2, seed({ match: 2, extra: 'pick', surprises: 'off' }, 2)], lost: [3, seed({ surprises: 'off' })], slow: [0, seed({ match: 2, level: 'easy' }, 2)] };
module.exports = async (...only) => {
  for (const name of only.length ? only : Object.keys(parts)) {
    const t = Date.now(), [n, options] = SET[name], o = await openPhones(ID, n, { options, tvSize: 'laptop' });
    try { const text = await parts[name](o); assert.deepEqual(o.tv.errors, [], 'TV errors'); o.phones.forEach((p, i) => assert.deepEqual(p.errors.filter((e) => !/WebSocket|ERR_/.test(e)), [], `phone ${i}`)); console.log(`${name}: ${text} (${Math.round((Date.now() - t) / 1000)} s)`); }
    catch (e) { for (const [k, p] of [['tv', o.tv], ...o.phones.slice(0, 3).map((x, i) => ['phone' + i, x])]) await shot(p, 'failed-' + k).catch(() => {}); console.error('Pictures: ' + OUT, JSON.stringify([o.tv.errors, o.phones.map((p) => p.errors)])); process.exitCode = 1; console.error(name, e); }
    finally { await Promise.race([o.close(), wait(5000)]); }
  }
  process.exit();
};
