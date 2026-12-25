// Quick Hands in real Chrome, with real touches. One browser at a time.
//   node quick-hands/play-test.js minis [from=1|16] [part=1..6] [ids,with,commas]   two phones win, two fail; upright and sideways
//   node quick-hands/play-test.js pics  [from=1] [part=1..6] [bots=3] [ids]          pictures of every mini-game, on contact sheets
//   node quick-hands/play-test.js two | eight | lives                                whole matches with a rematch; how long they take, how much work a frame is
//   node quick-hands/play-test.js slow | lock | pause | stale                              a slow connection; locked, reloaded and leaving phones; fingers that are still busy with the last game
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), { openPhones } = require('../tools/browser.js'), LIST = require('./minis/list.js');
const [mode = 'minis', ...rest] = process.argv.slice(2), arg = (k, v) => rest.find((r) => r.startsWith(k + '='))?.slice(k.length + 1) ?? v, wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = path.join(os.tmpdir(), 'cozy-check', 'quick-hands'); fs.mkdirSync(out, { recursive: true });
const from = +arg('from', 1), part = +arg('part', 0), ids = rest.find((r) => !r.includes('='))?.split(',') || (part ? LIST.filter((_, i) => i % 6 === part - 1) : LIST);

/** Lets a computer's brain move a real finger on this phone. skill: 'win' plays nearly perfectly, 'fail' makes every mistake there is, 'medium' plays like a person. */
const finger = async (p, skill) => {
  const cdp = await p.page.createCDPSession(), queue = []; let busy = false; p.touches = 0;
  const work = async () => { if (busy) return; busy = true; while (queue.length) { const [what, x, y] = queue.shift(); if (what === 'move' && queue[0]?.[0] === 'move') continue; p.touches++; await cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[what], touchPoints: what === 'up' ? [] : [{ x, y, id: 1 }] }).catch(() => {}); } busy = false; };
  await p.page.exposeFunction('touchFor', (...a) => { queue.push(a); work(); });
  await p.page.evaluate((skill) => {
    let bot = null, run = null; const act = (what, q) => { const b = quickHands.canvas.getBoundingClientRect(); touchFor(what, b.left + (q.x / 1000) * b.width, b.top + (q.y / 1000) * b.height); };
    const think = () => {
      requestAnimationFrame(think); if (window.resting) return; const now = window.quickHands; if (!now?.run || now.spec.phase !== 'go' || now.spec.sit) { if (bot?.held) { bot.held = false; act('up', bot); } bot = run = null; return; }
      if (now.run !== run) { if (bot?.held) act('up', bot); run = now.run; bot = new QH.Bot({ get s() { return run.s; }, get t() { return Math.max(0, now.at * run.me.pace); }, me: run.me, finger: act }, skill === 'medium' ? 'medium' : 'hard', Math.random); if (skill === 'win') Object.assign(bot, { react: 0.21, sd: 0.012, err: 0, aim: 0.15, quick: 1.25 }); if (skill === 'fail') Object.assign(bot, { react: 0.75, sd: 0.3, err: 9, aim: 6, quick: 0.35 }); }
      if (now.at < 0.32) return; if (run.done) { if (bot.held) bot.up(); return; } const t = now.at * run.me.pace; if (bot.lift && t >= bot.lift) bot.up(); run.m.bot(bot, run.s, run.d, t, run.me);
    }; think();
  }, skill);
};
const look = (tv) => tv.page.evaluate(() => QH.test?.look?.() || { phase: party.phase });
const until = async (tv, fn, ms = 40000, ...a) => tv.page.waitForFunction(fn, { timeout: ms, polling: 30 }, ...a);
const sheet = async (o, files, name, cols, w) => { const html = `<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:6px;font:700 15px sans-serif;color:#fff">${files.map((f) => `<div>${path.basename(f, '.jpeg')}<img style="width:${w}px;display:block" src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}"></div>`).join('')}`; const page = await o.browser.newPage(); await page.setViewport({ width: cols * (w + 6), height: 600 }); await page.setContent(html); await page.screenshot({ path: `${out}/${name}.png`, fullPage: true }); await page.close(); files.forEach((f) => fs.unlinkSync(f)); console.log(`${out}/${name}.png`); };
const begin = async (o, { test, bots = 0, options = {} } = {}) => { await o.tv.page.evaluate((test, bots, options) => { Cozy.settings.sound = false; if (test) QH.test = test; for (const [k, v] of Object.entries(options)) party.setOption(k, v); party.setBots(bots); party.command('start'); }, test, bots, options); for (const p of o.phones) { await p.page.waitForFunction(() => window.quickHands && document.querySelector('.qh-ask .primary')?.offsetParent && !document.querySelector('.qh-ask .primary').disabled, { timeout: 9000 }); await p.page.tap('.qh-ask .primary'); } };
const errors = (o) => { const all = [o.tv, ...o.phones].flatMap((p) => p.errors.map((e) => `${p.size}: ${e}`)); assert.deepEqual(all, []); };

const MODES = {
  async minis() {
    const o = await openPhones('quick-hands', 4, { sizes: ['small', 'landscape', 'small', 'landscape'] }), { tv, phones } = o; const odd = [];
    try {
      for (const i of [1, 3]) await phones[i].page.setViewport({ width: 640, height: 360, deviceScaleFactor: 1, hasTouch: true, isMobile: true, isLandscape: true }); await Promise.all(phones.map((p, i) => finger(p, i < 2 ? 'win' : 'fail'))); await begin(o, { test: { from, list: ids, quick: true } });
      for (const id of ids) { await until(tv, (id) => QH.test.look?.().phase === 'show' && QH.test.look().id === id, 45000, id); const l = await look(tv), rs = l.actors.map((a) => a.r); console.log(id.padEnd(10), rs.map((r) => `${r.ok ? 'made' : 'miss'} ${r.note}${r.flop ? ' / ' + r.flop : ''}`.padEnd(32)).join('')); const shared = ['together', 'potato', 'tug', 'pies'].includes(id); if (!shared) { if (!rs[0].ok) odd.push(`${id}: upright could not win (${rs[0].note})`); if (!rs[1].ok) odd.push(`${id}: sideways could not win (${rs[1].note})`); if (rs[2].ok && rs[3].ok) odd.push(`${id}: nobody could fail`); } if (id === 'together') assert(rs.every((r) => r.ok === rs[0].ok), 'all or nobody'); await until(tv, (id) => QH.test.look().id !== id || party.phase !== 'play', 9000, id).catch(() => {}); if (id === ids.at(-1)) break; }
      console.log('touches per phone', phones.map((p) => p.touches).join(' ')); console.log(odd.length ? 'ODD\n' + odd.join('\n') : 'all as expected'); errors(o);
    } finally { await o.close(); }
  },
  async pics() {
    const bots = +arg('bots', 3), o = await openPhones('quick-hands', 2, { sizes: ['phone', 'landscape'] }), { tv, phones } = o, files = [], small = [], shot = async (p, name, list) => { const f = `${out}/${name}.jpeg`; await p.page.screenshot({ path: f, type: 'jpeg', quality: 72 }); list.push(f); };
    try { await Promise.all(phones.map((p) => finger(p, 'medium'))); await tv.page.evaluate(() => document.querySelector('.topbar').style.display = 'none'); await begin(o, { test: { from, list: ids, quick: true }, bots, options: { level: 'easy' } });
      for (const id of ids) { await until(tv, (id) => { const l = QH.test.look?.(); return l?.id === id && l.phase === 'go' && l.real > -0.5; }, 45000, id); await shot(tv, id + ' card', files); await shot(phones[0], id + ' upright, card', small); await until(tv, (id) => { const l = QH.test.look(); return l.id === id && (l.phase === 'show' || l.real > 2.3); }, 9000, id); await shot(tv, id + ' play', files); await shot(phones[0], id + ' upright', small); await shot(phones[1], id + ' sideways', small); await until(tv, (id) => { const l = QH.test.look(); return l.id === id && l.phase === 'show' && l.since > 0.62; }, 40000, id); await shot(tv, id + ' result', files); }
      for (let i = 0; i < files.length; i += 12) await sheet(o, files.slice(i, i + 12), `tv-${bots}-${from}-${part}-${i / 12 + 1}`, 3, 620); for (let i = 0; i < small.length; i += 15) await sheet(o, small.slice(i, i + 15), `phone-${from}-${part}-${i / 15 + 1}`, 6, 290); errors(o);
    } finally { await o.close(); }
  },
  /* ---------- whole matches ---------- */
  async two() { await match(2, { options: { length: 20 }, sizes: ['small', 'landscape'] }); },
  async eight() { await match(8, { options: { length: 10 }, sizes: ['small', 'landscape', 'phone'], tvSize: 'tv' }); },
  async lives() { await match(2, { options: { length: 20, goal: 'lives' }, bots: 2, sizes: ['small', 'landscape'], again: false }); },

  /** One phone on a bad connection next to a good one: 200 to 450 ms each way, unevenly. Both must be able to win everything, and start together. */
  async slow() {
    const o = await openPhones('quick-hands', 2, { sizes: ['small', 'phone'] }), { tv, phones } = o, list = ['toast', 'clock', 'cups', 'opposite', 'together', 'rope'];
    try {
      await phones[1].page.evaluateOnNewDocument(() => { const Real = window.WebSocket; let out = 0, back = 0; const later = (last, fn) => { const at = Math.max(last, performance.now() + 200 + Math.random() * 250); setTimeout(fn, at - performance.now()); return at; }; window.WebSocket = class extends Real { send(x) { out = later(out, () => this.readyState === 1 && super.send(x)); } set onmessage(fn) { this.addEventListener('message', (e) => { back = later(back, () => fn(e)); }); } }; });
      await phones[1].page.reload(); await phones[1].page.waitForFunction(() => window.phone?.joined && phone.view, { timeout: 15000 }); await Promise.all(phones.map((p) => finger(p, 'win'))); await begin(o, { test: { from: 1, list, quick: true } });
      for (const id of list) {
        await until(tv, (id) => { const l = QH.test.look?.(); return l?.id === id && l.phase === 'go' && l.real > 0.4; }, 45000, id); const at = await Promise.all(phones.map((p) => p.page.evaluate(() => ({ at: performance.timeOrigin + performance.now() - quickHands.at * 1000, trip: quickHands.trip })))); console.log(id.padEnd(10), 'started', Math.round(at[1].at - at[0].at), 'ms apart, best round trip', at.map((a) => Math.round(a.trip) + ' ms').join(' and ')); if (['together', 'rope', 'cups'].includes(id)) assert(Math.abs(at[1].at - at[0].at) < 160, 'the shared start is off');
        await until(tv, (id) => { const l = QH.test.look(); return l.id === id && l.phase === 'show'; }, 40000, id); const l = await look(tv); console.log('          ', l.actors.map((a) => `${a.name}: ${a.r.ok ? 'made' : 'MISS'} ${a.r.note}`).join('   ')); assert(l.actors.every((a) => a.r.ok), id + ': the connection decided');
      }
      errors(o);
    } finally { await o.close(); }
  },

  /** Phones that lock, reload and leave in the middle of a mini-game. */
  async lock() {
    const o = await openPhones('quick-hands', 3, { sizes: ['small', 'landscape', 'phone'] }), { tv, phones } = o, list = ['circle', 'tea', 'apples', 'flock', 'wind', 'tug', 'bell', 'birds'], mid = (id, real = 1) => until(tv, (id, real) => { const l = QH.test.look?.(); return l?.id === id && l.phase === 'go' && l.real > real && !party.paused; }, 45000, id, real), shown = async (id) => { await until(tv, (id) => { const l = QH.test.look(); return l.id === id && l.phase === 'show'; }, 45000, id); return look(tv); };
    const hide = (p, v) => p.page.evaluate((v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: v ? 'hidden' : 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v), sock = (p) => p.page.evaluate(() => dispatchEvent(new Event('pagehide')));
    try {
      await Promise.all(phones.map((p) => finger(p, 'win'))); await begin(o, { test: { from: 1, list, quick: true } });
      await mid('circle', 0.5); const g0 = (await look(tv)).token; await hide(phones[1], true); await sock(phones[1]); await until(tv, () => party.paused, 9000); await wait(1200); await hide(phones[1], false); await phones[1].page.evaluate(() => dispatchEvent(new Event('pageshow'))); await until(tv, () => !party.paused, 12000); let l = await shown('circle'); assert(l.token > g0, 'the interrupted game starts again'); assert(l.actors.every((a) => a.r.ok), JSON.stringify(l.actors)); console.log('locked and back: the same mini-game again, everybody made it');
      await mid('tea', 0.3); await phones[2].page.reload(); await phones[2].page.waitForFunction(() => window.quickHands?.run || window.quickHands?.spec?.phase, { timeout: 12000 }); l = await shown('tea'); console.log('reloaded in the middle:', l.actors.map((a) => `${a.name} ${a.r.ok ? 'made' : 'missed'} ${a.r.note}`).join(', ')); await finger(phones[2], 'win').catch(() => {});
      await mid('apples'); await tv.page.evaluate(() => party.pause('menu')); await wait(900); const f = await look(tv); await wait(400); assert.equal((await look(tv)).real, f.real); await tv.page.evaluate(() => party.command('resume')); l = await shown('apples'); console.log('after the pause:', l.actors.map((a) => a.r.note).join(', ')); assert(l.actors.slice(0, 2).every((a) => a.r.ok)); console.log('paused in the middle: the same mini-game again, everybody made it');
      await mid('flock', 0.5); await hide(phones[1], true); await sock(phones[1]); await until(tv, () => party.paused, 9000); await wait(300); await tv.page.evaluate(() => party.command('without')); await until(tv, () => party.players[1].auto, 9000); l = await shown('flock'); console.log('played on without Sam, a computer took over:', l.actors[1].r.note); await hide(phones[1], false); await phones[1].page.evaluate(() => dispatchEvent(new Event('pageshow'))); await until(tv, () => !party.players[1].auto, 9000); l = await shown('wind'); l = await shown('tug'); console.log('Sam is back:', l.actors[1].r.note);
      await mid('bell', 0.5); await phones[2].page.tap('.strip .icon-btn'); await wait(400); await phones[2].page.evaluate(() => [...document.querySelectorAll('dialog[open] .btn, .btn')].find((b) => b.textContent.includes('Leave the game')).click()); await until(tv, () => party.players[2].auto, 9000); l = await shown('bell'); l = await shown('birds'); console.log('a player left, a computer finished:', l.actors[2].r.note); await until(tv, () => party.phase === 'results', 20000); errors(o);
    } finally { await o.close(); }
  },

  /** A pause in the middle of every kind of finger work: dragging, holding, tapping. Afterwards everybody must be able to win. */
  async pause() {
    const o = await openPhones('quick-hands', 2, { sizes: ['small', 'landscape'] }), { tv, phones } = o, list = ['apples', 'snail', 'still', 'rope', 'wipe', 'tiptoe'];
    try {
      await Promise.all(phones.map((p) => finger(p, 'win'))); await begin(o, { test: { from: 1, list, quick: true } }); const bad = [];
      for (const id of list) { await until(tv, (id) => { const l = QH.test.look?.(); return l?.id === id && l.phase === 'go' && l.real > 0.9; }, 45000, id); await tv.page.evaluate(() => party.pause('menu')); await wait(700); await tv.page.evaluate(() => party.command('resume')); await until(tv, (id) => { const l = QH.test.look(); return l.id === id && l.phase === 'show'; }, 45000, id); const l = await look(tv); console.log(id.padEnd(8), l.actors.map((a) => `${a.r.ok ? 'made' : 'MISS'} ${a.r.note}`).join('   ')); if (!l.actors.every((a) => a.r.ok)) bad.push(id, await phones[0].page.evaluate(() => JSON.stringify(quickHands.spec.r))); }
      assert.deepEqual(bad, []); errors(o);
    } finally { await o.close(); }
  },

  /** Fingers that hammer and hold on from one mini-game into the next. "Don't touch!" would notice. */
  async stale() {
    const o = await openPhones('quick-hands', 2, { sizes: ['small', 'phone'] }), { tv, phones } = o, list = ['circle', 'nothing', 'tea', 'toast'], ts = [];
    try {
      for (const p of phones) ts.push(await p.page.createCDPSession()); await begin(o, { test: { from: 1, list, quick: true } }); const touch = (i, type, x = 180, y = 400) => ts[i].send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
      await until(tv, () => { const l = QH.test.look?.(); return l?.id === 'nothing' && l.phase === 'go'; }, 45000); await touch(1, 'touchStart'); for (;;) { const at = await phones[0].page.evaluate(() => quickHands.at); if (at > 0.12) break; await touch(0, 'touchStart'); await wait(25); await touch(0, 'touchEnd'); await wait(15); }
      await wait(300); assert(await phones[1].page.evaluate(() => !quickHands.run.done), 'a finger that was already down counted'); await touch(1, 'touchMove', 200, 420); await wait(100); await touch(1, 'touchEnd'); await until(tv, () => QH.test.look().phase === 'show' && QH.test.look().id === 'nothing', 20000); let l = await look(tv); console.log('nothing', l.actors.map((a) => a.r.note).join(', ')); assert(l.actors.every((a) => a.r.ok), 'old taps counted');
      await until(tv, () => { const l = QH.test.look(); return l.id === 'tea' && l.phase === 'go'; }, 9000); await touch(0, 'touchStart'); await until(tv, () => QH.test.look().id === 'tea' && QH.test.look().real > 1, 9000); const s = await phones[0].page.evaluate(() => quickHands.run.s); console.log('tea, finger still down from before:', JSON.stringify(s).slice(0, 80)); assert(!s.r); await phones[0].page.screenshot({ path: `${out}/lift.png` }); await touch(0, 'touchEnd'); errors(o);
    } finally { await o.close(); }
  },
};
/** A whole match with believable people, a look at the results, and the start of a rematch. */
const match = async (count, { options, bots = 0, sizes, tvSize, again = true }) => {
  const o = await openPhones('quick-hands', count, { sizes, tvSize }), { tv, phones } = o;
  try {
    await Promise.all(phones.map((p) => finger(p, 'medium')));
    await tv.page.evaluate(() => { window.work = { step: [], draw: [], ids: [] }; const loop = party.loop.bind(party); party.loop = (x) => { const timed = (k, fn) => (...a) => { const t = performance.now(), r = fn(...a); work[k].push(performance.now() - t); return r; }; return loop({ ...x, step: timed('step', x.step), draw: timed('draw', x.draw) }); }; });
    const t0 = Date.now(); await begin(o, { bots, options }); const played = []; let shots = 0;
    for (;;) { const l = await phones[0].page.evaluate(() => ({ id: quickHands.spec.mini, phase: quickHands.spec.phase, game: quickHands.spec.game })), phase = await tv.page.evaluate(() => party.phase); if (l.phase === 'go' && played.at(-1) !== l.id) played.push(l.id); if (l.phase === 'table' && !shots) { shots = 1; await wait(1800); await tv.page.screenshot({ path: `${out}/table-${mode}.png` }); await phones[0].page.screenshot({ path: `${out}/table-${mode}-phone.png` }); } if (l.phase === 'final' && shots < 50) { shots = 50; await wait(2500); await tv.page.screenshot({ path: `${out}/final-${mode}.png` }); } if (phase === 'results') break; assert(Date.now() - t0 < 560000, 'the match does not end'); await wait(120); }
    const secs = (Date.now() - t0) / 1000; await wait(900); await tv.page.screenshot({ path: `${out}/results-${mode}.png` }); console.log(`${played.length} mini-games in ${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, '0')}  ${played.join(' ')}`); assert.equal(new Set(played).size, played.length); if (options.goal !== 'lives') assert.equal(played.length, options.length);
    const w = await tv.page.evaluate(() => Object.fromEntries(['step', 'draw'].map((k) => { const a = work[k].sort((p, q) => p - q); return [k, [a.length, a[Math.floor(a.length / 2)], a[Math.floor(a.length * 0.99)], a.at(-1)].map((v) => Math.round(v * 100) / 100)]; }))); console.log('count, middle, 99%, worst ms:', JSON.stringify(w)); assert(w.step[2] + w.draw[2] < 8, 'too slow');
    console.log((await tv.page.evaluate(() => document.querySelector('.places')?.innerText || '')).replace(/\n+/g, ' ')); 
    if (again) { await phones[0].page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => b.textContent.includes('Play again') && b.offsetParent), { timeout: 9000 }); await phones[0].page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Play again') && b.offsetParent).click()); await phones[0].page.waitForFunction((old) => quickHands.spec.phase === 'go' && quickHands.at > 0.5, { timeout: 30000 }); console.log('rematch started with', await phones[0].page.evaluate(() => quickHands.spec.mini)); await phones[0].page.waitForFunction(() => quickHands.spec.phase === 'show' && quickHands.spec.r, { timeout: 30000 }); }
    errors(o);
  } finally { await o.close(); }
};
(MODES[mode] || (() => { throw new Error('modes: ' + Object.keys(MODES).join(' ')); }))().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
