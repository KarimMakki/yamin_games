// node cobblestone/play-test.js [local|online|taps]     whole games in real Chrome with real clicks. One browser at a time.
const assert = require('assert');
const { open, openOnline } = require('../tools/browser.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const did = {};
/** Finds what a person could press now, marks it, and says what it is. Runs in the page. */
const look = () => {
  document.querySelectorAll('[data-hit]').forEach((e) => e.removeAttribute('data-hit'));
  const hit = (e, what) => { e.setAttribute('data-hit', ''); return what; }, box = [...document.querySelectorAll('dialog[open]')].at(-1), find = (root, sel, text) => [...root.querySelectorAll(sel)].find((b) => !b.disabled && (!text || b.textContent.includes(text))), T = (window.T = window.T || { trade: -9, manage: -9 });
  if (box) {
    const title = box.querySelector('h2').textContent;
    if (/wins?!$/.test(title)) return 'over';
    if (box.querySelector('.deal')) {
      const send = find(box, '.foot .primary'), got = box.querySelectorAll('.cols>div:last-child .prop[aria-pressed=true]').length, tries = (T.tries = (T.tries || 0) + 1);
      if (tries > 6) { T.tries = 0; return hit(find(box, '.btn', 'Cancel'), 'cancel trade'); }
      if (!got) { const p = find(box, '.cols>div:last-child .prop'); return p ? hit(p, 'pick property') : hit(find(box, '.btn', 'Cancel'), 'cancel trade'); }
      if (/not interested|unsure/.test(box.textContent) && tries < 5) return hit(find(box, '.btn', 'Suggest'), 'suggest a price');
      T.tries = 0; return send ? hit(send, title === 'Trade' ? 'send offer' : 'send counter') : hit(find(box, '.btn', 'Cancel'), 'cancel trade');
    }
    if (box.querySelector('.manage')) {
      const go = find(box, '.foot .primary'), auto = find(box, '.btn', 'Do it for me'), plus = find(box, '.step.plus'), n = (T.steps = (T.steps || 0) + 1);
      if (go && (n > 3 || !plus || title === 'Raise money')) { T.steps = 0; return hit(go, title === 'Raise money' ? 'raise money' : 'build'); }
      if (title === 'Raise money' && auto && n < 3) return hit(auto, 'do it for me'); if (plus && n < 5 && title !== 'Raise money') return hit(plus, 'plus'); T.steps = 0; return hit(find(box, '.btn', 'Cancel'), 'cancel manage');
    }
    if (find(box, '.btn', 'Counter')) return hit(find(box, '.btn', match.done % 3 ? (match.done % 3 === 1 ? 'Accept' : 'Decline') : 'Counter'), 'answer an offer');
    return hit(find(box, '.btn.primary') || find(box, '.btn'), 'dialog: ' + title);
  }
  const act = [...document.querySelectorAll('#choices .btn')].filter((b) => !b.disabled), wheel = document.querySelector('.wheel.ready'); if (!act.length && !wheel) return null;
  const free = (id, gap) => { const b = document.getElementById('tools').children[id]; return !b.disabled && match.state.round >= T[id ? 'manage' : 'trade'] + gap && b; }, by = (t) => act.find((b) => b.textContent.includes(t));
  if (by('End turn') && free(1, 1)) { T.manage = match.state.round; return hit(free(1, 0), 'open manage'); }
  if (by('End turn') && free(0, 3)) { T.trade = match.state.round; return hit(free(0, 0), 'open trade'); }
  if (by('Give up')) return hit(by('Give up'), 'give up'); if (by('Bid')) return hit(match.state.auction.n > 90 ? by('Pass') : by('Bid'), 'auction');
  if (by('Buy') && match.done % 4 === 0) return hit(by('Auction'), 'decline'); const main = act.find((b) => b.classList.contains('primary')); return main ? hit(main, main.textContent.replace(/[\d,]+/, '#')) : wheel ? hit(wheel, 'spin') : hit(act[0], act[0].textContent);
};
const step = async (p) => { const what = await p.page.evaluate(look); if (!what || what === 'over') return what; did[what] = (did[what] || 0) + 1; const e = await p.page.$('[data-hit]'); if (e) await e.click().catch(() => {}); return what; };
const calm = async (p) => { await p.page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await p.page.evaluate(() => { Cozy.settings.sound = false; Cozy.settings.speed = 'quick'; Cozy.ms = (t) => t * 0.03; }); };
const drive = async (p, until, limit) => { const end = Date.now() + limit; for (;;) { if (await until()) return; assert(Date.now() < end, 'took too long: ' + (await p.page.evaluate(() => `${document.getElementById('status').textContent} / round ${match.state.round} / ${match.done}`))); await step(p); await wait(8); } };
const over = (p) => () => p.page.evaluate(() => /wins?!$/.test(document.querySelector('dialog[open] h2')?.textContent || ''));

const local = async () => {
  const p = await open('cobblestone/index.html', 'phone');
  try {
    const { page } = p; await page.waitForSelector('dialog[open]'); await page.evaluate(() => document.querySelector('dialog[open] input[value="quick"]').click()); await calm(p);
    await page.evaluate(() => [...document.querySelectorAll('dialog[open] .btn')].at(-1).click());
    await drive(p, () => page.evaluate(() => match.done > 40), 30000);
    const before = await page.evaluate(() => JSON.stringify(match.log)); await page.reload(); await page.waitForSelector('dialog[open]'); await calm(p); await page.evaluate(() => document.querySelector('dialog[open] .btn.primary').click()); await wait(60);
    assert((await page.evaluate(() => JSON.stringify(match.log))).startsWith(before.slice(0, -1)), 'continued game differs'); console.log('ok  continues after a reload');
    // a new game in the middle of one
    await drive(p, () => page.evaluate(() => !document.querySelector('dialog[open]') && !!document.querySelector('.wheel.ready')), 15000); await page.click('[aria-label="New game"]'); await page.waitForSelector('dialog[open] input[value="quick"]'); await page.evaluate(() => [...document.querySelectorAll('dialog[open] .btn')].at(-1).click()); await page.waitForFunction(() => match.state.round === 1 && match.done < 12); console.log('ok  new game started midway');
    for (let game = 0; game < 2; game++) {
      await drive(p, over(p), 60000); console.log('ok  finished:', await page.evaluate(() => document.querySelector('dialog[open] h2').textContent + ' ' + document.querySelector('dialog[open] table').innerText.replace(/\s+/g, ' ')));
      await page.evaluate(() => [...document.querySelectorAll('dialog[open] .btn')].at(-1).click()); await page.waitForFunction((n) => match.setup.round === n && match.done < 60, {}, game + 1); console.log('ok  play again, round', game + 1);
    }
    assert.deepEqual(p.errors, []);
  } finally { await p.browser.close(); }
};
const online = async () => {
  const { host, guest, close } = await openOnline('cobblestone');
  try {
    await calm(host); await calm(guest); const same = () => Promise.all([host, guest].map((p) => p.page.evaluate(() => JSON.stringify([match.done, match.state]))));
    let n = 0; const both = (test, limit) => drive(host, async () => { await step(guest); if (++n % 40 === 0) await wait(5); return test(); }, limit);
    await both(() => host.page.evaluate(() => match.done > 60), 60000);
    await guest.page.reload(); await guest.page.waitForFunction(() => window.match?.done > 50); await calm(guest); console.log('ok  guest came back after a reload');
    await both(async () => (await over(host)()) && (await over(guest)()), 170000);
    const [a, b] = await same(); assert.equal(a, b, 'devices disagree'); console.log('ok  both devices end in the same state:', await host.page.evaluate(() => `${document.querySelector('dialog[open] h2').textContent} ${match.done} actions, ${match.state.round} rounds`));
    assert.deepEqual([...host.errors, ...guest.errors], []);
  } finally { await close(); }
};
/** Double taps on a phone: the second one never chooses for the next player and never opens or closes a popup. Quick taps that are meant still count. */
const taps = async () => {
  const at = (p, sel) => p.page.evaluate((q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, sel);
  const tap = async (p, sel, times = 2, gap = 260) => { // sent on time, even while the page is busy with the first one
    const [x, y] = await at(p, sel), c = (p.cdp ??= await p.page.createCDPSession()), all = [];
    for (let i = 0; i < times; i++) { if (i) await wait(gap); all.push(c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }), c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })); } await Promise.all(all);
  };
  /** Everybody continues from this position: some property for the first two players, then these actions. */
  const put = async (devices, ...actions) => { for (const p of devices) await p.page.evaluate(async (actions) => { match.halt(); await Cozy.sleep(50); const R = CobblestoneRules; window.create ??= R.create; Cozy.settings.sound = false; Cozy.settings.speed = 'quick'; R.create = (setup) => { const s = create(setup, Cozy.rng(1)); s.seat = s.first = 0; for (const [i, o] of [[1, 0], [3, 0], [6, 1]]) s.own[i] = o; return actions.reduce(R.apply, s); }; document.querySelectorAll('dialog').forEach((d) => d.remove()); match.launch(match.start || { version: 1, game: 'cobblestone', seed: 1, setup: { level: 'easy', options: {}, players: ['red', 'blue'].map((color, id) => ({ id, color, name: color, kind: 'human' })) } }, []); }, actions); await wait(600); };
  const now = (p) => p.page.evaluate(() => ({ done: match.done, popup: document.querySelector('dialog[open] h2')?.textContent || '' })), still = async (p) => { await wait(400); await p.page.waitForFunction(() => match.count() === match.done && document.querySelector('#choices .btn, .wheel.ready'), { timeout: 15000 }); await wait(300); return now(p); };
  const spin = (...v) => ({ type: 'spin', v }), move = { type: 'move' }, once = { done: 1, popup: '' }, none = { done: 0, popup: '' };
  const p = await open('cobblestone/index.html', 'phone');
  try {
    await p.page.waitForSelector('dialog[open]');
    for (const sel of ['.cell.target', '.pawn.go']) { await put([p], spin(4, 5)); await tap(p, sel); assert.deepEqual(await still(p), once, `${sel}: moves, and no popup covers what comes next`); }
    for (const sel of ['.btn', '.btn.primary']) { await put([p], spin(4, 5), move, { type: 'skip' }); await tap(p, '#choices ' + sel); assert.deepEqual(await still(p), once, `auction ${sel}: the next player still decides`); }
    await put([p], spin(4, 6), move); await tap(p, '#choices .primary'); assert.deepEqual(await still(p), once, 'End turn does not spin for the next player');
    await put([p], spin(4, 6), move); await tap(p, '#tools .btn'); assert.deepEqual(await still(p), { done: 0, popup: 'Trade' }, 'Trade opens and stays open');
    await tap(p, '.cash-row [aria-label="Add 50"]', 3, 90); assert.equal(await p.page.$eval('.cash-row output', (e) => e.textContent), '150', 'three quick taps add three times'); await wait(500);
    await tap(p, 'dialog[open] .foot .row .btn'); assert.deepEqual(await still(p), none, 'Cancel closes it for good');
    // tapping the board still hurries the pawn along
    await put([p], spin(5, 5)); await p.page.evaluate(() => { Cozy.settings.speed = 'cozy'; }); const t0 = Date.now(); await tap(p, '#choices .primary', 1); await wait(120); await tap(p, '#square', 1); await p.page.waitForFunction(() => match.done === 1, { timeout: 15000 }); assert(Date.now() - t0 < 1500, `a tap on the board skips ahead, took ${Date.now() - t0} ms`);
    assert.deepEqual(p.errors, []);
  } finally { await p.browser.close(); }
  const { host, guest, close } = await openOnline('cobblestone', ['phone', 'phone']);
  try { // every move needs a second to arrive
    await put([host, guest], spin(4, 5)); await host.page.evaluate(() => { const send = fetch; window.fetch = async (u, o) => { if (o?.method === 'PUT') await Cozy.sleep(1000); return send(u, o); }; });
    await tap(host, '.cell.target'); await wait(300); assert.deepEqual(await now(host), none, 'nothing opens while the move is on its way'); await host.page.waitForFunction(() => match.done === 1 && document.querySelector('#choices .primary'), { timeout: 15000 }); await wait(500);
    assert.deepEqual(await now(host), once); await tap(host, '#choices .primary'); await host.page.waitForFunction(() => match.done === 2, { timeout: 15000 }); await guest.page.waitForFunction(() => match.done === 2, { timeout: 15000 });
    assert.equal(...(await Promise.all([host, guest].map((q) => q.page.evaluate(() => JSON.stringify(match.state)))))); assert.deepEqual([...host.errors, ...guest.errors], []);
  } finally { await close(); }
  console.log('ok  double taps: moving, auction, end of turn and popups, on one screen and on a slow connection');
};
(async () => { const what = process.argv[2]; if (!what || what === 'taps') await taps(); if (!what || what === 'local') await local(); if (!what || what === 'online') await online(); console.log('pressed:', JSON.stringify(did)); process.exit(0); })().catch((e) => { console.error(e, JSON.stringify(did)); process.exit(1); });
