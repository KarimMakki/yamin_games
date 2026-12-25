// node ludo/play-test.js [careful|sofa|resume|keys|online]     plays in real Chrome with real taps, one browser at a time. Without a name it runs all of them, one after another.
const assert = require('assert'), { open, openOnline } = require('../tools/browser.js'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FAST = () => { Cozy.settings.sound = false; Cozy.settings.speed = 'quick'; Cozy.ms = (t) => t * 0.03; clearInterval(window.skipper); window.skipper = setInterval(() => document.querySelector('.wheel:not(.ready):not(:disabled)')?.click(), 40); };
const click = (p, text) => p.page.evaluate((t) => { const b = [...document.querySelectorAll('dialog[open] .btn')].find((e) => e.textContent.includes(t)); if (!b) throw new Error('no button ' + t); b.click(); }, text);
/** Starts a game through the real form. kinds: human or computer for every seat. */
const start = async (p, kinds, { level = 'hard', pieces = '4', blocks = 'false' } = {}) => {
  await p.page.waitForSelector('dialog[open] .seat');
  await p.page.evaluate((kinds, level, pieces, blocks) => {
    const pick = (label, v) => document.querySelector(`dialog[open] [aria-label="${label}"] input[value="${v}"]`).click(), names = { 2: ['Red', 'Yellow'], 3: ['Red', 'Green', 'Yellow'], 4: ['Red', 'Green', 'Yellow', 'Blue'] }[kinds.length];
    pick('Number of players', kinds.length); kinds.forEach((k, i) => pick(`Who plays ${names[i]}`, k)); if (kinds.includes('computer')) pick('Computer skill', level); pick('Pieces each', pieces); pick('Two together make a block', blocks);
  }, kinds, level, pieces, blocks);
  await click(p, 'Start game'); await p.page.waitForFunction(() => window.match?.state && !document.querySelector('dialog[open]'));
};
/** Where a person would tap now, or null. how: piece, goal or row */
const target = (how) => {
  const mid = (n) => { const b = n.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  if (match.count() > match.done) return null; const d = document.querySelector('dialog[open]'), s = match.state, seat = LudoRules.turn(s); if (d) return { title: d.querySelector('h2').textContent };
  if (seat == null || match.kind(seat) !== 'human') return null;
  if (s.phase === 'spin') { const w = document.querySelector('.wheel.ready'); return w && { at: mid(w), type: 'spin' }; }
  const rows = [...document.querySelectorAll('.choice')], list = LudoRules.choices(s); if (rows.length !== list.length) return null;
  const want = LudoAI.choose(s, 'hard', Math.random), n = list.findIndex((c) => c.pieces.includes(want)), b = document.getElementById('grid').getBoundingClientRect(), [x, y] = how === 'goal' ? (list[n].to === 56 ? [7, 7] : LudoArt.spot(s.corners[seat], list[n].to, 0)) : [];
  if (how === 'goal' && list.some((c) => c !== list[n] && c.from === list[n].to)) how = 'row'; // the piece standing there wins
  if (how === 'row') return { at: mid(rows[n]), type: 'move', pieces: list[n].pieces };
  if (how === 'goal') return { at: [b.left + ((x + 0.5) / 15) * b.width, b.top + ((y + 0.5) / 15) * b.height], type: 'move', pieces: list[n].pieces };
  return { at: mid([...document.querySelectorAll('.piece')].filter((e) => e.classList.contains('can') && list[n].pieces.includes([...document.querySelectorAll('.piece')].indexOf(e) - s.pos.slice(0, seat).flat().length))[0]), type: 'move', pieces: list[n].pieces };
};
/** Plays every local seat with taps until stop() or a dialog comes up. Checks that each tap did what it promised. */
const robot = async (p, { touch, stop = () => false, seen = {}, tag = '' } = {}) => {
  const hows = ['piece', 'goal', 'row']; let idle = Date.now(), k = 0;
  for (;;) {
    assert(Date.now() - idle < 30000, `${tag} stuck at: ${await p.page.evaluate(() => document.getElementById('status').textContent + ' ' + JSON.stringify(match.state))}`);
    const how = hows[k % 3], t = await p.page.evaluate(`(() => { const t = (${target})('${how}'); return { ...t, none: !t, done: match.done }; })()`), { done } = t; if (await stop(done)) return 'stopped';
    if (t.none) { await wait(15); continue; } if (t.title) return t.title;
    if (t.type === 'move') await wait(12); // taps right after an animation are ignored on purpose
    touch ? await p.page.touchscreen.tap(...t.at) : await p.page.mouse.click(...t.at); k++;
    await p.page.waitForFunction((n) => match.count() > n, { timeout: 8000 }, done).catch(() => assert.fail(`${tag}: tapping the ${t.type === 'spin' ? 'wheel' : how} did nothing`));
    const did = await p.page.evaluate((n) => match.entry(n), done); assert.equal(did.type, t.type); if (t.type === 'move') { assert(t.pieces.includes(did.piece), `${tag}: tapped ${how} of ${t.pieces}, moved ${did.piece}`); seen[how] = (seen[how] || 0) + 1; }
    idle = Date.now();
  }
};
/** The screen must show what the state says. */
const same = (p) => p.page.evaluate(() => { const s = match.state, el = [...document.querySelectorAll('.piece')], u = document.getElementById('grid').getBoundingClientRect().width / 15, o = document.getElementById('grid').getBoundingClientRect(); let n = 0; return s.pos.flatMap((ps, seat) => ps.map((v, i) => { const [x, y] = LudoArt.spot(s.corners[seat], v, i, ps.length), m = new DOMMatrix(getComputedStyle(el[n++]).transform); return Math.hypot(m.e / u - x, m.f / u - y); })).every((d) => d < 0.45); });

const TESTS = {
  /** Four people on one phone: a whole game, playing on for every place, then a rematch. */
  async sofa() {
    const p = await open('ludo/index.html', 'phone'), seen = {};
    try {
      await start(p, ['human', 'human', 'human', 'human'], { pieces: '2' }); await p.page.evaluate(FAST);
      let title; while (/Play on|wins|home/.test((title = await robot(p, { touch: true, seen, tag: 'sofa' }))) && (await p.page.evaluate(() => match.state.phase)) === 'more') await click(p, 'Play on');
      assert(/wins!/.test(title)); assert(await same(p)); assert.equal(await p.page.evaluate(() => new Set(match.state.places).size), 4);
      await click(p, 'Play again'); await p.page.waitForFunction(() => match.setup.round === 1 && match.done === 0); assert.equal(await p.page.evaluate(() => match.state.seat), 1);
      await robot(p, { touch: true, stop: (n) => n > 6 }); assert.deepEqual(p.errors, []); return `four people on one phone, every place played out, rematch (${JSON.stringify(seen)})`;
    } finally { await p.browser.close(); }
  },
  /** Nothing moves without a tap; the switches; skipping; inspecting; a new game in the middle; continuing after a reload. */
  async careful() {
    const p = await open('ludo/index.html', 'laptop'), { page } = p, status = () => page.$eval('#status', (e) => e.textContent);
    const set = (pos, sixes = 0, wheel = []) => page.evaluate((pos, sixes, wheel) => { window.real ??= LudoRules.create; window.pick0 ??= Cozy.pick; LudoRules.create = (...a) => ({ ...real(...a), pos, sixes }); const q = [...wheel]; Cozy.pick = (l) => (l.length === 6 && l[0] === 1 && q.length ? q.shift() : pick0(l)); return match.begin({ level: 'hard', options: { pieces: 4 }, players: ['red', 'yellow'].map((color, id) => ({ id, color, name: color, kind: 'human' })) }); }, pos, sixes, wheel);
    const spin = async () => { await page.waitForSelector('.wheel.ready'); await page.evaluate(() => document.querySelector('.wheel').click()); }, Y = -1;
    try {
      await start(p, ['human', 'computer']); await page.evaluate(FAST);
      await set([[5, Y, Y, Y], [Y, Y, Y, Y]], 0, [3]); await spin(); await page.waitForSelector('.choice'); await wait(1500);
      assert.equal(await page.evaluate(() => match.done), 1, 'one possible move must wait for a tap'); assert.equal(await page.$eval('.choice', (e) => e.textContent), 'Safe here, on a star'); assert.equal((await page.$$('.goal')).length, 1);
      await page.click('.why'); await page.waitForSelector('dialog[open]'); assert(/safe for everyone/.test(await page.$eval('dialog[open]', (e) => e.textContent)));
      await page.evaluate(() => { const [auto, explain] = document.querySelectorAll('dialog[open] .switches .seg'); auto.querySelector('input[value="true"]').click(); explain.querySelector('input[value="false"]').click(); }); await click(p, 'Got it');
      assert.equal(await page.$eval('.choice', (e) => getComputedStyle(e).display), 'none'); assert.equal((await page.$$('.goal')).length, 1);
      await set([[5, Y, Y, Y], [Y, Y, Y, Y]], 0, [3]); await spin(); await page.waitForFunction(() => match.state.pos[0][0] === 8, { timeout: 4000 }); // moved by itself
      await page.evaluate(() => { document.querySelector('.topbar [aria-label="Settings"]').click(); const seg = [...document.querySelectorAll('dialog[open] .seg')].slice(-2); seg[0].querySelector('input[value="false"]').click(); seg[1].querySelector('input[value="true"]').click(); }); await click(p, 'Done');
      // third 6: nothing moves, turn over
      await set([[5, Y, Y, Y], [Y, Y, Y, Y]], 2, [6]); await spin(); await page.waitForFunction(() => match.state.seat === 1); assert.equal(await page.evaluate(() => match.state.pos[0][0]), 5);
      // capture, at real speed, skipped with one tap that must not press anything else
      await page.evaluate(() => { Cozy.ms = (t) => t * 1.4; Cozy.settings.speed = 'cozy'; }); await set([[20, 3, Y, Y], [48 - 1, Y, Y, Y]], 0, [1, 2]); // yellow 47 stands on the star at 21
      await spin(); await page.waitForFunction(() => document.querySelectorAll('.choice').length === 2, { timeout: 9000 }); await wait(300); await page.keyboard.press('b'); await page.waitForFunction(() => match.state.pos[0][1] === 4, { timeout: 5000 });
      await set([[20, Y, Y, Y], [48, Y, Y, Y]], 0, [2]); await spin(); await page.waitForSelector('.choice', { timeout: 9000 }); assert(/^Captures yellow and spins again/.test(await page.$eval('.choice', (e) => e.textContent))); await wait(300); await page.click('.choice'); await wait(1300);
      const t0 = Date.now(); await page.mouse.click(400, 500); await page.waitForFunction(() => match.done === 2); assert(Date.now() - t0 < 400, 'a tap skips the animation'); assert.equal(await page.evaluate(() => match.state.pos[1][0]), -1); assert.equal(await page.evaluate(() => match.count()), 2); assert(/capture spins again/.test(await status()));
      // inspecting
      const at = (x, y) => page.evaluate((x, y) => { const b = document.getElementById('grid').getBoundingClientRect(); return [b.left + (x / 15) * b.width, b.top + (y / 15) * b.height]; }, x, y), look = async (x, y) => { await page.mouse.click(...(await at(x, y))); await wait(60); return page.$eval('.tipcard', (e) => e.textContent); };
      assert(/Star square/.test(await look(6.5, 2.5))); assert(/start/.test(await look(8.5, 1.5))); assert(/home lane/.test(await look(3.5, 7.5))); assert(/Home/.test(await look(7.5, 7.5))); assert(/Captured others once/.test(await look(0.5, 4))); assert(/asleep/.test(await look(11, 11.2)));
      await page.click('.players li:nth-child(2) .peek'); assert(/was sent back once/.test(await page.$eval('.tipcard', (e) => e.textContent))); await page.keyboard.press('Escape'); assert.equal(await page.$('.tipcard'), null);
      // a new game while a piece is walking, then a reload in the middle of a turn
      await page.evaluate(() => { LudoRules.create = real; Cozy.pick = pick0; }); await set([[20, Y, Y, Y], [40, Y, Y, Y]], 0, [5]); await spin(); await page.waitForSelector('.choice', { timeout: 9000 }); await wait(300); await page.click('.choice'); await wait(300);
      await page.evaluate(() => { LudoRules.create = real; Cozy.pick = pick0; document.querySelector('.topbar [aria-label="New game"]').click(); }); await start(p, ['human', 'computer', 'computer']); await wait(1500); assert(await same(p)); assert.equal(await page.evaluate(() => match.state.pos.length), 3); assert.deepEqual(p.errors, []); return 'waits for taps, switches, third 6, capture, skip, inspect, new game midway';
    } finally { await p.browser.close(); }
  },
  /** Close the page in the middle of a game against computers, continue and finish. */
  async resume() {
    const p = await open('ludo/index.html', 'laptop'), { page } = p;
    try {
      await start(p, ['human', 'computer', 'computer'], { pieces: '2' }); await page.evaluate(FAST); await robot(p, { stop: (n) => n > 40 }); await page.waitForFunction(() => LudoRules.turn(match.state) === 0 && match.count() === match.done); const before = await page.evaluate(() => JSON.stringify(match.state));
      await page.reload(); await page.waitForSelector('dialog[open]'); await click(p, 'Continue'); await wait(200); assert.equal(await page.evaluate(() => JSON.stringify(match.state)), before); assert(await same(p));
      await page.evaluate(FAST); assert(/wins|home/.test(await robot(p, { tag: 'after reload' }))); assert.deepEqual(p.errors, []); return 'reload in the middle of a game against computers, continue, finish';
    } finally { await p.browser.close(); }
  },
  /** Only the keyboard, with reduced motion. */
  async keys() {
    const p = await open('ludo/index.html', 'laptop'), { page } = p;
    try {
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await page.reload(); await start(p, ['human', 'computer'], { pieces: '2', blocks: 'true' }); await page.evaluate(FAST); await page.evaluate(() => document.activeElement?.blur());
      const t0 = Date.now(); let n = 0;
      while (!(await page.evaluate(() => /wins/.test(document.querySelector('dialog[open] h2')?.textContent || '')))) {
        assert(Date.now() - t0 < 60000, 'keyboard game stuck'); const s = await page.evaluate(() => (match.count() > match.done ? '' : document.querySelector('.wheel.ready') ? 'spin' : document.querySelector('.choice') ? 'move' : ''));
        if (s === 'spin') await page.keyboard.press('Space'); else if (s === 'move') { assert(await page.evaluate(() => !!document.activeElement.closest('.choice,.piece,.flag')), 'focus should be on a move'); if (n++ % 2 && (await page.$$('.choice')).length > 1) await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); } await wait(15);
      }
      assert(await same(p)); assert.equal(await page.evaluate(() => document.querySelector('.fx').childElementCount), 0); assert.deepEqual(p.errors, []); return `keyboard only, reduced motion, blocks on, ${n} moves`;
    } finally { await p.browser.close(); }
  },
  /** Two devices: same game on both, a reload in the middle, and the same end. */
  async online() {
    const { host, guest, close } = await openOnline('ludo');
    try {
      for (const d of [host, guest]) await d.page.evaluate(FAST); const both = (stop) => Promise.all([robot(host, { stop, tag: 'host' }), robot(guest, { touch: true, stop, tag: 'guest' })]);
      let halt = false; await both(async (n) => (halt ||= n > 30)); await guest.page.reload(); await guest.page.waitForFunction(() => window.match?.done > 25, { timeout: 15000 }); await guest.page.evaluate(FAST);
      const titles = await both(() => false); assert.equal(titles[0], titles[1]); const state = (d) => d.page.evaluate(() => JSON.stringify(match.state)); assert.equal(await state(host), await state(guest)); assert((await same(host)) && (await same(guest)));
      await click(guest, 'Play again'); await Promise.all([host, guest].map((d) => d.page.waitForFunction(() => match.setup.round === 1, { timeout: 15000 }))); assert.equal(await host.page.evaluate(() => match.room.id), await guest.page.evaluate(() => match.room.id));
      assert.deepEqual([...host.errors, ...guest.errors], []); return 'two devices online, guest reloads midway, same end on both, rematch';
    } finally { await close(); }
  },
};
(async () => {
  const names = process.argv.slice(2); for (const n of names.length ? names : Object.keys(TESTS)) { const t = Date.now(); console.log(`ok  ${n}: ${await TESTS[n]()} (${((Date.now() - t) / 1000).toFixed(0)}s)`); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
