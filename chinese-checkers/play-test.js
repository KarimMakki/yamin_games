// node chinese-checkers/play-test.js [touch|mouse|keys|online]     plays whole games in real Chrome, one browser at a time.
// The robot asks the hard computer player what to do, does it with real (slightly sloppy) taps, and checks that exactly that happened.
const assert = require('assert'), { open, openOnline } = require('../tools/browser.js'), { rng } = require('../shared/core.js'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FAST = () => { Cozy.settings.sound = false; Cozy.ms = (t) => t * 0.03; };
const press = (page, text) => page.evaluate((t) => { const b = [...document.querySelectorAll('dialog[open] .btn')].find((n) => n.textContent.includes(t)); if (!b) throw new Error('no button ' + t); b.click(); }, text);
const where = (page, h) => page.evaluate((n) => { const b = document.querySelector(`#cells [data-h="${n}"]`).style, r = document.getElementById('star').getBoundingClientRect(); return [r.left + (r.width * parseFloat(b.left)) / 100, r.top + (r.height * parseFloat(b.top)) / 100, r.width / 14.1]; }, h);
const setup = async (page, count, kinds = []) => {
  await page.waitForSelector('dialog[open] [aria-label="Number of players"]'); await page.evaluate(FAST);
  await page.evaluate((n, k) => { document.querySelector(`dialog[open] [aria-label="Number of players"] input[value="${n}"]`).click(); document.querySelectorAll('dialog[open] .seat').forEach((s, i) => k[i] && s.querySelector(`input[value="${k[i]}"]`).click()); }, count, kinds);
  await press(page, 'Start game');
};
const at = (page) => page.evaluate(() => { if (!window.match?.state) return {}; const s = match.state, seat = StarRules.turn(s); return { done: match.done, count: match.count(), over: seat == null, seat, asking: s.asking, mine: seat != null && match.kind(seat) === 'human', ready: !!document.querySelector('.m.ready'), dialog: document.querySelector('dialog[open] h2')?.textContent }; });
/** Plays every seat of this device until stop() or the end. */
const robot = async ({ page }, how, { stop = () => false, random = rng(5) } = {}) => {
  let moves = 0;
  for (let calm = Date.now(); ; ) {
    const s = await at(page); if (s.over || (s.done != null && stop(s))) return { ...s, moves };
    assert(Date.now() - calm < 20000, 'stuck: ' + JSON.stringify(s));
    if (s.asking != null && s.mine && s.dialog) { await press(page, 'Play on'); await wait(40); continue; }
    if (!s.mine || !s.ready || s.count > s.done) { await wait(12); continue; }
    const { path } = await page.evaluate((seat) => StarAi.think(match.state, seat, { level: 'medium' }), s.seat), from = path[0], to = path.at(-1);
    const touch = async (h, sloppy = 0.3) => { const [x, y, u] = await where(page, h), a = random() * 6.283, d = random() * sloppy * u, p = [x + Math.cos(a) * d, y + Math.sin(a) * d]; if (how === 'touch') await page.touchscreen.tap(...p); else await page.mouse.click(...p); };
    if (how === 'keys') { for (const h of [from, to]) { await page.evaluate((n) => document.querySelector(`#cells [data-h="${n}"]`).focus(), h); await page.keyboard.press('Enter'); } }
    else {
      await touch(from); await touch(to);
      if (how === 'touch') { assert.equal((await at(page)).count, s.count, 'one tap on a hole must only show the way'); if (moves % 2) { if (moves === 1) { await touch(to); assert.equal((await at(page)).count, s.count, 'a fast double tap must not play'); } await wait(360); await touch(to); } else { const b = await (await page.$('#go')).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); } }
    }
    await page.waitForFunction((n) => match.count() > n, { timeout: 5000 }, s.count).catch(() => assert.fail(`move ${from} to ${to} was not played`));
    const got = (await page.evaluate((n) => match.entry(n), s.count)).path; assert.deepEqual([got[0], got.at(-1)], [from, to], 'a different move was played'); moves++; calm = Date.now();
  }
};
const text = (page, id) => page.$eval('#' + id, (n) => n.textContent);

const parts = {
  async touch() {
    const p = await open('chinese-checkers/index.html', 'phone'), { page } = p;
    try {
      await setup(page, 2); await robot(p, 'touch', { stop: (s) => s.done >= 6 && s.mine && s.ready });
      // a tap on something else explains itself and plays nothing
      let n = (await at(page)).count; const other = await page.evaluate(() => match.state.at[1].find((h) => StarRules.NEXT[h].every((k) => k < 0 || !match.state.at[0].includes(k))));
      await page.touchscreen.tap(...(await where(page, other)).slice(0, 2)); assert.match(await text(page, 'tip'), /Red's marble/); assert.equal((await at(page)).count, n);
      // looking at a player, the hint, explanations off and on
      await page.tap('#players li:nth-child(2) button'); assert.match(await text(page, 'tip'), /Red has \d+ of 10.*last move/); assert(await page.$('#last path'));
      await page.tap('#hint'); await page.waitForFunction(() => !document.getElementById('go').disabled); assert.match(await text(page, 'tip'), /yellow button/); assert.equal((await at(page)).count, n);
      await page.tap('#ask'); await page.evaluate(() => document.querySelector('dialog[open] input[value="false"]').click()); await press(page, 'Got it'); assert(await page.$('.quiet')); await page.tap('#ask'); await page.evaluate(() => document.querySelector('dialog[open] input[value="true"]').click()); await press(page, 'Got it'); assert(!(await page.$('.quiet')));
      // undo goes back to the choice before
      await page.tap('#go'); await page.waitForFunction((k) => match.done >= k + 2 && document.querySelector('.m.ready'), {}, n); await page.tap('#undo'); await page.waitForFunction((k) => match.done === k && document.querySelector('.m.ready'), {}, n);
      // reload and continue
      const before = await page.evaluate(() => JSON.stringify(match.log)); await page.reload(); await page.waitForSelector('dialog[open]'); await press(page, 'Continue'); await page.evaluate(FAST); assert.equal(await page.evaluate(() => JSON.stringify(match.log)), before);
      const end = await robot(p, 'touch'); await page.waitForFunction(() => /wins!/.test(document.querySelector('dialog[open] h2')?.textContent || ''));
      const same = await page.evaluate(() => { const b = StarRules.board(match.state); return match.state.at.flat().length === 20 && document.querySelectorAll('.m').length === 20 && b.filter((x) => x >= 0).length === 20; }); assert(same);
      await press(page, 'Play again'); await page.waitForFunction(() => match.setup.round === 1 && match.done >= 1);
      // a new game in the middle of one
      await robot(p, 'touch', { stop: (s) => s.done >= 5 }); await page.tap('[aria-label="New game"]'); await setup(page, 6); await page.waitForFunction(() => match.players.length === 6 && match.done < 3);
      // hammering the board while the others move skips, and never plays anything by accident
      await robot(p, 'touch', { stop: (s) => s.done >= 12 && s.mine && s.ready }); await page.evaluate(() => { Cozy.ms = (t) => t; }); n = (await at(page)).count;
      await page.tap('#hint'); await page.waitForFunction(() => !document.getElementById('go').disabled); await page.tap('#go'); const t = Date.now(); while (!(await page.evaluate((k) => match.done >= k + 5, n))) { await page.touchscreen.tap(195, 330); assert(Date.now() - t < 20000); } assert((await at(page)).count <= n + 6);
      assert.deepEqual(p.errors, []); return `phone, touch: whole game of ${end.done} moves, undo, hint, explanations, continue after reload, rematch, new game midway, skipping`;
    } finally { await p.browser.close(); }
  },
  async mouse() {
    const p = await open('chinese-checkers/index.html', 'laptop');
    try { await setup(p.page, 4, ['human', 'computer', 'human', 'computer']); const end = await robot(p, 'mouse'); await p.page.waitForFunction(() => /wins!/.test(document.querySelector('dialog[open] h2')?.textContent || '')); assert.equal(await p.page.evaluate(() => match.state.places.length), 4); assert.deepEqual(p.errors, []); return `laptop, mouse: 4 players to the last place, ${end.done} moves`; } finally { await p.browser.close(); }
  },
  async keys() {
    const p = await open('chinese-checkers/index.html', 'desktop'), { page } = p;
    try {
      await setup(page, 3, ['human', 'computer', 'computer']); await page.waitForSelector('.m.ready'); await page.evaluate(() => document.activeElement.blur());
      for (const k of ['ArrowUp', 'ArrowRight', 'Enter', 'ArrowUp']) await page.keyboard.press(k); assert.match(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), /hole|marble/); await page.keyboard.press('Escape');
      const end = await robot(p, 'keys'); await page.waitForFunction(() => /wins!/.test(document.querySelector('dialog[open] h2')?.textContent || '')); assert.deepEqual(p.errors, []); return `desktop, keyboard only: 3 players, ${end.done} moves`;
    } finally { await p.browser.close(); }
  },
  async online() {
    const { host, guest, close } = await openOnline('chinese-checkers');
    try {
      for (const p of [host, guest]) await p.page.evaluate(FAST);
      // each person sits at the bottom of their own screen
      const low = (p) => p.page.evaluate(() => { const s = match.locals()[0], y = match.state.at[s].map((h) => parseFloat(document.querySelector(`#cells [data-h="${h}"]`).style.top)); return Math.min(...y); }); assert(await low(host) > 70 && await low(guest) > 70, 'own marbles must start at the bottom');
      assert(await guest.page.$eval('#undo', (n) => n.hidden));
      await Promise.all([robot(host, 'mouse', { stop: (s) => s.done >= 20 }), robot(guest, 'touch', { stop: (s) => s.done >= 20 })]);
      await guest.page.reload(); await guest.page.waitForFunction(() => window.match?.done >= 20, { timeout: 15000 }); await guest.page.evaluate(FAST);
      const [a] = await Promise.all([robot(host, 'mouse'), robot(guest, 'touch')]); for (const p of [host, guest]) await p.page.waitForFunction(() => /wins!/.test(document.querySelector('dialog[open] h2')?.textContent || ''));
      assert.equal(await host.page.evaluate(() => JSON.stringify(match.state)), await guest.page.evaluate(() => JSON.stringify(match.state)));
      await press(guest.page, 'Play again'); await host.page.waitForFunction(() => match.setup.round === 1); assert.deepEqual([...host.errors, ...guest.errors], []); return `two devices online: ${a.done} moves, one reload, same final state, rematch`;
    } finally { await close(); }
  },
};
(async () => { const only = process.argv[2]; for (const [name, run] of Object.entries(parts)) if (!only || only === name) { const t = Date.now(); console.log('ok  ' + (await run()) + ` (${((Date.now() - t) / 1000).toFixed(0)} s)`); } process.exit(0); })().catch((e) => { console.error(e); process.exit(1); });
