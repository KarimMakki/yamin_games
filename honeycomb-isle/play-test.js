// node honeycomb-isle/play-test.js [touch|mouse|sofa|keys|collect|online|cozy desktop|cozy phone|cozy online]     plays whole games in real Chrome, one browser at a time.
// The robot asks the computer player what to do, then does it with real taps and checks that exactly that happened.
const assert = require('assert'), { open, openOnline } = require('../tools/browser.js'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FAST = () => { Cozy.settings.sound = false; Cozy.settings.speed = 'quick'; Cozy.ms = (t) => t * 0.03; };

/** Where to tap for the next step of `action`, or null when the page is not ready for it. Runs in the page. */
const nextTap = (action, seat) => {
  const p = document.getElementById('panel'), mid = (n) => { if (!n || n.disabled) return null; if (n.closest('dialog')) n.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = n.getBoundingClientRect(); return b.width ? [b.left + b.width / 2, b.top + b.height / 2] : null; };
  const button = (t) => [...p.querySelectorAll('.btn')].find((b) => b.textContent.includes(t)), view = p.dataset.view, main = view === 'build', RES = IsleRules.RES;
  const map = (x, y) => { const b = document.getElementById('tray').getBoundingClientRect(); return [b.left + ((x * 100 + 535) / 1070) * b.width, b.top + ((y * 100 + 482) / 964) * b.height]; };
  const count = (n) => { const e = n.querySelector('em'); return !e || e.hidden ? 0 : Number(e.textContent); };
  const fill = (cells, cards) => { if (cells.length < 5) return null; for (let r = 0; r < 5; r++) if (count(cells[r]) !== cards[r]) return mid(cells[r]); return null; };
  const make = { road: 'Road', town: 'Settlement', city: 'City', buy: 'Growth card' }[action.type];
  // a tap that landed just as the panel changed may have opened something else: go back, as a person would
  const astray = { end: ['place', 'need', 'trade', 'buy'], buy: ['place', 'need', 'trade'], bank: ['place', 'need', 'buy'], offer: ['place', 'need', 'buy'], town: ['need', 'trade', 'buy'], city: ['need', 'trade', 'buy'], road: ['need', 'trade', 'buy'], play: ['place', 'need', 'trade', 'buy'] }[action.type];
  // a popup from an earlier state must have closed by itself; one that is still current gets closed, as a person would
  const pop = document.querySelector('dialog[open]:has(.growths)');
  if (pop) { pop.dataset.at ??= match.done; if (Number(pop.dataset.at) !== match.done) { window.stale = (window.stale || 0) + 1; } if (action.type !== 'play') return mid([...pop.querySelectorAll('.btn')].at(-1)); }
  if (astray?.includes(view) && match.state.phase === 'main' && button('Back')) { window.astray = (window.astray || 0) + 1; return mid(button('Back')); }
  if (!document.getElementById('tip').hidden) return mid([...document.querySelectorAll('#tip .btn')].at(-1)); // a note opened by a stray tap
  switch (action.type) {
    case 'collect': return view === 'collect' ? mid(button('')) : null;
    case 'spin': { const w = document.querySelector('.wheel.ready'); return w && mid(w); }
    case 'town': case 'city': case 'road': if (main) return mid([...p.querySelectorAll('.make')].find((b) => b.textContent.includes(make))); if (view !== 'place') return null; { const { edges: E, verts: V } = IsleRules.map, o = action.type === 'road' ? E[action.e] : V[action.v]; return map(o.x, o.y); }
    case 'buy': return main ? mid([...p.querySelectorAll('.make')].at(-1)) : view === 'buy' ? mid(button('Buy for')) : null;
    case 'end': return main ? mid(button('End turn')) : null;
    case 'discard': return fill(p.querySelectorAll('.res'), action.cards) || mid(button('Give back'));
    case 'fox': { if (view === 'fox') { const h = IsleRules.map.hexes[action.hex]; return map(h.x, h.y); } return view === 'choose' ? mid(button(match.players[action.from].name)) : null; }
    case 'bank': case 'offer': { if (main) return mid(button('Trade')); const c = [...p.querySelectorAll('.res')]; return fill(c.slice(0, 5), action.want) || fill(c.slice(5), action.give) || mid(button(action.type === 'bank' ? 'Bank' : 'Ask')); }
    case 'answer': if (action.yes) return mid(button('Accept')); if (!action.give) return mid(button('No thanks')); if (view === 'answer') return mid(button('Other deal')); { const c = [...p.querySelectorAll('.res')]; return fill(c.slice(0, 5), action.give) || fill(c.slice(5), action.want) || mid(button('Suggest')); }
    case 'deal': return mid(button(match.players[action.seat].name));
    case 'cancel': return mid(button('Never mind'));
    case 'play': {
      if (view === 'pick') { const c = [...p.querySelectorAll('.res')]; if (action.card === 'monopoly') return mid(c[action.res]); return fill(c, action.cards) || mid(button('Take them')); }
      const row = [...document.querySelectorAll('dialog[open] .growthrow')].find((n) => n.textContent.includes(IsleArt.CARD[action.card].name)); return row ? mid(row.querySelector('.btn')) : mid(document.querySelector('.card.growth'));
    }
  }
};
/** Plays every local seat of one page until stop() or the end. */
// rude: a random function; the robot then taps twice, opens popups at bad moments and reloads in the middle of its turn
const robot = async (p, { touch, stop = () => false, seats, kinds, tag = '', rude, cozy, look }) => {
  const { page } = p, tap = async ([x, y]) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  if (!cozy) await page.evaluate(() => { window.skip = setInterval(() => document.querySelector('#panel .wheel:not(.ready):not(:disabled)')?.click(), 60); });
  let idle = Date.now(), taps = 0;
  for (;;) {
    const s = await page.evaluate((mine) => {
      if (!window.match?.state) return { wait: 1 }; const st = match.state, seat = IsleRules.turn(st); if (seat == null) return { over: true, done: match.done, turn: st.turn };
      const d = document.querySelector('dialog[open]'); if (d && !d.querySelector('.growthrow')) { const b = [...d.querySelectorAll('.btn')].at(-1); return { dialog: d.querySelector('h2').textContent, at: b && [b.getBoundingClientRect().left + 30, b.getBoundingClientRect().top + 15] }; }
      return { done: match.done, seat, turn: st.turn, mine: match.kind(seat) === 'human' && (!mine || mine.includes(seat)), phase: st.phase, log: match.count() };
    }, seats);
    if (s.over || (s.done != null && stop(s))) { await page.evaluate(() => clearInterval(window.skip)); return { ...s, taps }; }
    assert(Date.now() - idle < (cozy ? 240000 : 60000), `${tag} stuck: ${JSON.stringify(s)}`);
    if (s.dialog) { await wait(60); await tap(s.at); taps++; await wait(60); continue; }
    if (!s.mine || s.log > s.done) { await wait(25); continue; }
    if (rude && rude() < 0.03) { // reload in the middle of the turn
      await page.reload(); await page.waitForFunction(() => window.match?.state && !document.querySelector('dialog[open]'), { timeout: 30000 }); await page.evaluate(FAST); await page.evaluate(() => { window.skip = setInterval(() => document.querySelector('#panel .wheel:not(.ready):not(:disabled)')?.click(), 60); }); idle = Date.now(); continue;
    }
    if (rude && rude() < 0.08) await page.evaluate(() => document.querySelector('.card.growth')?.click()); // a popup left open
    const action = await page.evaluate((seat) => { let x = 12345 + match.done; const others = IsleRules.others(match.state, seat).filter((o) => match.kind(o) !== 'human'); const { hint, ...a } = IsleAI.think(match.state, seat, 'hard', Cozy.rng(x), others); return a; }, s.seat); // people give no hints
    for (const t0 = Date.now(); ; ) {
      if (await page.evaluate((n) => match.count() > n, s.done)) break;
      const at = await page.evaluate(nextTap, action, s.seat); if (at) { if (cozy) await wait(350); await tap(at); taps++; if (rude && rude() < 0.3) await tap(at); } await wait(at ? 12 : 25);
      if (Date.now() - t0 > (cozy ? 40000 : 10000)) assert.fail(`${tag} could not do ${JSON.stringify(action)}, stuck at ${await page.evaluate(() => `${document.getElementById('panel').dataset.view} / ${document.getElementById('status').textContent} / popup: ${document.querySelector('dialog[open]')?.textContent.slice(0, 60)} / moves ${match.done} of ${match.count()} / toast: ${document.querySelector('.toast')?.textContent}`)}`);
    }
    const did = await (await page.waitForFunction((n) => match.entry(n), { timeout: 20000 }, s.done)).jsonValue(); /* after a reconnect the newest move can be missing for a moment */ await look?.(p, action, s); kinds?.add(action.type === 'play' ? action.card : action.type);
    if (rude) { idle = Date.now(); continue; } // its second taps may well have changed the plan
    if (action.type === 'spin') assert.equal(did.type, 'spin'); else if (action.type === 'fox') assert.deepEqual([did.hex, did.from], [action.hex, action.from]); else if (action.type === 'offer') assert.deepEqual([did.give, did.want], [action.give, action.want]); else if (action.type !== 'bank') assert.deepEqual(did, action); else assert.deepEqual(did.want, action.want);
    idle = Date.now();
  }
};
const press = (p, text) => p.page.evaluate((t) => [...document.querySelectorAll('dialog[open] .btn')].find((b) => b.textContent.includes(t)).click(), text);
const dialog = (p, re) => p.page.waitForFunction((r) => new RegExp(r).test(document.querySelector('dialog[open] h2')?.textContent || ''), { timeout: 30000 }, re);
const seatKinds = (p, count, kinds) => p.page.evaluate((c, ks) => { document.querySelectorAll('dialog[open] [aria-label="Number of players"] input')[c - 3].click(); [...document.querySelectorAll('dialog[open] .seat')].forEach((s, i) => s.querySelector(`input[value="${ks[i]}"]`).click()); }, count, kinds);
const state = (p) => p.page.evaluate(() => JSON.stringify(match.state));

const alone = async (touch) => {
  const p = await open('honeycomb-isle/index.html', touch ? 'phone' : 'laptop'), kinds = new Set();
  try {
    await p.page.evaluate(FAST); await p.page.waitForSelector('dialog[open]'); await seatKinds(p, 4, ['human', 'computer', 'computer', 'computer']); await press(p, 'Start game');
    await robot(p, { touch, kinds, stop: (s) => s.turn >= 10 });
    // reload in the middle and go on
    await wait(200); const before = await p.page.evaluate(() => JSON.stringify(match.log)); await p.page.reload(); await dialog(p, 'Welcome back'); await p.page.evaluate(FAST); await press(p, 'Continue'); await wait(60);
    assert((await p.page.evaluate(() => JSON.stringify(match.log))).startsWith(before.slice(0, -1)), 'continued game differs');
    const end = await robot(p, { touch, kinds }); await dialog(p, 'win'); await wait(300);
    await press(p, 'Play again'); await p.page.waitForFunction(() => match.setup.round === 1); await robot(p, { touch, kinds, stop: (s) => s.turn >= 6 });
    // a new game started midway
    await p.page.evaluate(() => document.querySelector('.topbar [aria-label="New game"]').click()); await wait(100); await press(p, 'Start game'); await p.page.waitForFunction(() => match.setup.round === undefined || match.state.turn === 0); await robot(p, { touch, kinds, stop: (s) => s.turn >= 3 });
    assert.deepEqual(p.errors, []); return `${touch ? 'phone, taps' : 'laptop, mouse'}: whole game (${end.turn} turns, ${end.taps} taps), reload, rematch, new game midway. Did: ${[...kinds].sort().join(' ')}`;
  } finally { await p.browser.close(); }
};
const sofa = async () => {
  const p = await open('honeycomb-isle/index.html', 'tablet'), kinds = new Set();
  try { await p.page.evaluate(FAST); await p.page.waitForSelector('dialog[open]'); await seatKinds(p, 3, ['human', 'human', 'computer']); await press(p, 'Start game'); const end = await robot(p, { touch: true, kinds }); await dialog(p, 'win'); assert.deepEqual(p.errors, []); return `two people and a computer on one tablet: whole game (${end.turn} turns). Did: ${[...kinds].sort().join(' ')}`; } finally { await p.browser.close(); }
};
const human = (page, phase) => page.waitForFunction((f) => (!f || match.state.phase === f) && match.kind(IsleRules.turn(match.state)) === 'human' && match.count() === match.done && !document.getElementById('panel').inert, { timeout: 30000 }, phase);
/** No mouse, no motion: Tab, arrows, Enter and Space only, for a whole game. */
const keys = async () => {
  const p = await open('honeycomb-isle/index.html', 'laptop'), { page } = p;
  try {
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await page.evaluate(FAST); await page.waitForSelector('dialog[open]'); await seatKinds(p, 3, ['human', 'computer', 'computer']); await press(p, 'Start game');
    const on = (s) => page.evaluate((x) => document.activeElement?.matches(x), s), reach = async (sel) => { await page.waitForSelector(sel); for (let i = 0; i < 90; i++) { if (await on(sel)) return; await page.keyboard.press('Tab'); } assert.fail('Tab never reaches ' + sel); };
    const enter = async (sel, phase, key = 'Enter') => { await human(page, phase); await reach(sel); const n = await page.evaluate(() => match.done); await page.keyboard.press(key); await page.waitForFunction((k) => match.done > k, { timeout: 20000 }, n); };
    for (let i = 0; i < 2; i++) { await human(page, 'setup-town'); await page.waitForSelector('.spot'); await page.evaluate(() => { const v = IsleAI.think(match.state, 0, 'hard', Cozy.rng(1)).v; document.querySelectorAll('.spot')[IsleRules.townSpots(match.state, 0, true).indexOf(v)].id = 'good'; }); await enter('#good', 'setup-town'); await enter('.spot', 'setup-road'); }
    let turns = 0, collects = 0, builds = 0, looked = false; const over = () => page.evaluate(() => match.state.phase === 'over'), t0 = Date.now();
    for (;;) {
      await page.waitForFunction(() => match.state.phase === 'over' || (match.kind(IsleRules.turn(match.state)) === 'human' && match.count() === match.done && !document.getElementById('panel').inert), { timeout: 60000 }); if (await over()) break; assert(Date.now() - t0 < 400000, 'too long'); const phase = await page.evaluate(() => match.state.phase);
      if (phase === 'spin') await enter('.wheel', phase, turns % 2 ? ' ' : 'Enter');
      else if (phase === 'collect') { await wait(500); assert(await on('.collect'), 'the Collect button takes over the focus'); await enter('.collect', phase, collects++ % 2 ? 'Enter' : ' '); }
      else if (phase === 'main') {
        await page.waitForFunction(() => document.getElementById('panel').dataset.view === 'build');
        if (!looked) { // look around with the keyboard: a hexagon, its neighbor, and back out
          await reach('.tok'); await page.keyboard.press('Enter'); await page.waitForSelector('#tip:not([hidden])'); await page.keyboard.press('Escape'); assert(await page.evaluate(() => document.getElementById('tip').hidden), 'Escape closes the note');
          const a = await page.evaluate(() => document.activeElement.getAttribute('aria-label')); await page.keyboard.press('ArrowRight'); assert.notEqual(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), a, 'arrows move along the island'); looked = true;
        }
        if (await page.evaluate(() => !!document.querySelector('.make.can'))) { // build the most valuable thing there is
          await page.evaluate(() => { const l = [...document.querySelectorAll('.make')]; ([2, 1, 0, 3].map((i) => l[i]).find((b) => b.classList.contains('can'))).id = 'try'; }); const n = await page.evaluate(() => match.done); await reach('#try'); await page.keyboard.press('Enter'); await page.waitForFunction(() => ['place', 'buy'].includes(document.getElementById('panel').dataset.view)); await reach('.spot, #panel[data-view="buy"] .btn.primary'); await page.keyboard.press('Enter'); await page.waitForFunction((k) => match.done > k, { timeout: 20000 }, n); builds++; continue;
        }
        const n = await page.evaluate(() => match.done); await page.waitForSelector('#panel .btn'); for (let i = 0; i < 90 && !(await page.evaluate(() => document.activeElement?.textContent === 'End turn')); i++) await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await page.waitForFunction((k) => match.done > k, { timeout: 20000 }, n); turns++;
      } else if (phase === 'fox') await page.evaluate(() => document.querySelector('.spot').focus()).then(() => page.keyboard.press('Enter')).then(async () => { await wait(80); if (await page.evaluate(() => document.getElementById('panel').dataset.view === 'choose')) { await reach('.deals .btn'); await page.keyboard.press('Enter'); } await page.waitForFunction(() => match.state.phase !== 'fox'); });
      else if (phase === 'answer') await enter('#panel .btn', phase); else if (phase === 'discard') { await page.evaluate(() => [...document.querySelectorAll('#panel .btn')][0].focus()); await page.keyboard.press('Enter'); await enter('#panel .btn.primary', phase); } else assert.fail('unexpected ' + phase);
    }
    await dialog(p, 'win');
    const unnamed = await page.evaluate(() => [...document.querySelectorAll('button, [role=button]')].filter((b) => !(b.getAttribute('aria-label') || b.textContent).trim()).length); assert.equal(unnamed, 0, 'buttons without a name'); assert.deepEqual(p.errors, []);
    return `keyboard only, reduced motion: whole game (${turns} own turns, ${collects} collected, ${builds} built or bought), looked around the island`;
  } finally { await p.browser.close(); }
};
/** The Collect button at the real, cozy speed: double taps, held keys, reloading, empty spins, the 7 and the switch. */
const collect = async () => {
  const R = require('./rules.js'), AI = require('./ai.js'), { rng } = require('../shared/core.js'), p = await open('honeycomb-isle/index.html', 'laptop'), { page } = p, sum = R.sum;
  const setup = { level: 'hard', options: { target: 10, board: 'random', fox: 'classic' }, players: ['Red', 'Blue', 'Yellow'].map((name, id) => ({ id, name, kind: id ? 'computer' : 'human', color: name.toLowerCase() })) }, log = [], r = rng(8); let s = R.create(setup, rng(7));
  while (!(s.phase === 'spin' && s.seat === 0 && s.turn > 12)) { const a = AI.think(s, R.turn(s), 'hard', r); log.push(a); s = R.apply(s, a); }
  const pays = (v, who) => { const { gain } = R.harvestOf(s, v); return who == null ? sum(gain.map(sum)) : sum(gain[who]); }, totals = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12], mine = totals.find((v) => pays(v, 0)), none = totals.find((v) => !pays(v)), pair = (v) => { const a = Math.max(1, v - 6); return [a, v - a]; };
  const fresh = async (v) => {
    await page.evaluate((x) => localStorage.setItem('cozy:honeycomb-isle:save', x), JSON.stringify({ start: { version: 1, game: 'honeycomb-isle', setup, seed: 7 }, log })); await page.reload(); await dialog(p, 'Welcome back'); await page.evaluate((q) => { Cozy.settings.sound = false; const o = Cozy.pick; Cozy.pick = (l) => (q.length ? q.shift() : o(l)); }, pair(v)); await press(p, 'Continue'); await page.waitForSelector('.wheel.ready'); await wait(250);
  }, phase = () => page.evaluate(() => match.state.phase), hands = () => page.evaluate(() => match.state.players.map((x) => IsleRules.sum(x.res))), at = async (sel) => page.evaluate((q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, sel);
  try {
    // a double tap on the wheel spins once, and a burst of taps while it turns only hurries it: nothing is collected
    await fresh(mine); const before = await hands(), w = await at('.wheel.ready'); await page.mouse.click(...w, { count: 2 }); for (let i = 0; i < 14 && (await phase()) === 'spin'; i++) { await page.mouse.click(...w); await wait(90); }
    await page.waitForSelector('.collect'); await page.mouse.click(...(await at('.collect'))); await wait(60); assert.equal(await phase(), 'collect', 'taps meant for the wheel must not collect'); assert.deepEqual(await hands(), before, 'nothing arrives before the button is pressed');
    // reloading before pressing it brings the same choice back
    await page.reload(); await dialog(p, 'Welcome back'); await press(p, 'Continue'); await page.waitForSelector('.collect'); assert(await page.evaluate(() => document.querySelectorAll('.tok.paying').length && document.querySelectorAll('.gift').length), 'lit lands and waiting cards come back'); await wait(600);
    await page.mouse.click(...(await at('.collect'))); await page.waitForFunction(() => match.state.phase === 'main', { timeout: 15000 }); assert.deepEqual(await hands(), before.map((n, i) => n + pays(mine, i)), 'everyone gets what was shown');
    // on touch screens the second of two quick taps can reach a button that is already gone: it must do nothing
    await page.evaluate(() => { window.old = [...document.querySelectorAll('#panel .btn')].find((b) => b.textContent === 'End turn'); old.click(); }); await human(page); const n = await page.evaluate(() => { const c = match.count(); old.click(); return c; }); await wait(200); assert.equal(await page.evaluate(() => match.count()), n, 'an old button must not make a move');
    // a key held down on the wheel does not run on into the button
    await fresh(mine); await page.focus('.wheel'); await page.keyboard.down('Enter'); for (let i = 0; i < 55 && (await phase()) === 'spin'; i++) { await page.keyboard.down('Enter'); await wait(120); } for (let i = 0; i < 6; i++) { await page.keyboard.down('Enter'); await wait(120); } assert.equal(await phase(), 'collect', 'a held key must not collect'); await page.keyboard.up('Enter'); await page.keyboard.press('Space'); await page.waitForFunction(() => match.state.phase === 'main', { timeout: 15000 });
    // nobody gets anything: it says so and goes on without a button
    if (none) { await fresh(none); await page.evaluate(() => { window.saw = false; new MutationObserver(() => { if (document.querySelector('.collect')) window.saw = true; }).observe(document.getElementById('panel'), { childList: true }); }); await page.mouse.click(...(await at('.wheel.ready'))); await page.waitForFunction(() => match.state.phase === 'main', { timeout: 15000 }); assert(!(await page.evaluate(() => window.saw)), 'no button for an empty spin'); }
    // a 7 names what comes next
    await fresh(7); await page.mouse.click(...(await at('.wheel.ready'))); await page.waitForSelector('.collect', { timeout: 15000 }); const label = await page.evaluate(() => document.querySelector('.collect').textContent); assert.match(label, /Give back \d+ cards|See who gives back|Send the Fox away/);
    // by itself
    await page.evaluate(() => localStorage.setItem('cozy:honeycomb-isle:prefs', JSON.stringify({ explain: true, auto: true }))); await fresh(mine); await page.mouse.click(...(await at('.wheel.ready'))); await page.waitForFunction(() => match.state.phase === 'main', { timeout: 15000 }); assert.deepEqual(await hands(), before.map((n, i) => n + pays(mine, i)));
    assert.deepEqual(p.errors, []); return `Collect button at cozy speed: double and early taps, held key, reload, Enter and Space, ${none ? 'empty spin' : '(no empty spin on this island)'}, 7 ("${label}"), by itself`;
  } finally { await p.browser.close(); }
};
const online = async () => {
  const { host, guest, close } = await openOnline('honeycomb-isle');
  try {
    await host.page.evaluate(FAST); await guest.page.evaluate(FAST); const kinds = new Set(), mid = (s) => s.turn >= 12;
    await Promise.all([robot(host, { touch: false, kinds, stop: mid, tag: 'host' }), robot(guest, { touch: true, kinds, stop: mid, tag: 'guest' })]);
    await guest.page.reload(); await guest.page.waitForFunction(() => window.match?.done > 5); await guest.page.evaluate(FAST);
    await Promise.all([robot(host, { touch: false, kinds, tag: 'host' }), robot(guest, { touch: true, kinds, tag: 'guest' })]);
    await Promise.all([dialog(host, 'win'), dialog(guest, 'win')]); assert.equal(await state(host), await state(guest), 'devices disagree'); assert.deepEqual([...host.errors, ...guest.errors], []);
    return `two devices online: same final state on both, guest reloaded midway, ${await guest.page.evaluate(() => window.astray || 0)} stray taps. Did: ${[...kinds].sort().join(' ')}`;
  } finally { await close(); }
};
/** A whole game at the real, cozy speed, nothing skipped: node play-test.js cozy desktop|phone|online. Takes 10 to 20 minutes. */
const cozy = async (size = 'desktop') => {
  if (size === 'online') {
    const { host, guest, close } = await openOnline('honeycomb-isle'), kinds = new Set(), t0 = Date.now();
    try {
      for (const p of [host, guest]) await p.page.evaluate(() => { Cozy.settings.sound = false; });
      const both = (stop) => Promise.all([robot(host, { touch: false, kinds, cozy: true, stop, tag: 'host' }), robot(guest, { touch: true, kinds, cozy: true, stop, tag: 'guest' })]);
      await both((s) => s.turn >= 8); await guest.page.reload(); await guest.page.waitForFunction(() => window.match?.done > 5); const [end] = await both(); await Promise.all([dialog(host, 'win'), dialog(guest, 'win')]);
      assert.equal(await state(host), await state(guest), 'devices disagree'); assert.deepEqual([...host.errors, ...guest.errors], []); return `whole game at cozy speed on two devices: ${end.turn} turns in ${((Date.now() - t0) / 60000).toFixed(1)} minutes, guest reloaded midway, same final state`;
    } finally { await close(); }
  }
  const p = await open('honeycomb-isle/index.html', size), kinds = new Set(), t0 = Date.now(), minutes = () => ((Date.now() - t0) / 60000).toFixed(1);
  try {
    await p.page.evaluate(() => { Cozy.settings.sound = false; }); await p.page.waitForSelector('dialog[open]'); await seatKinds(p, 3, ['human', 'computer', 'computer']); await p.page.evaluate(() => [...document.querySelectorAll('dialog[open] input[value="8"]')].at(-1).click()); await press(p, 'Start game');
    const touch = size === 'phone', shots = process.env.SHOTS, look = shots && (async (q, a) => { const k = a.type; if (look.n[k] > 1) return; look.n[k] = (look.n[k] || 0) + 1; await wait(900); await q.page.screenshot({ path: `${shots}/${size}-${k}${look.n[k]}.png` }); }); if (look) look.n = {};
    await robot(p, { touch, kinds, cozy: true, look, stop: (s) => s.turn >= 8 }); await wait(300); await p.page.reload(); await dialog(p, 'Welcome back'); await press(p, 'Continue');
    const end = await robot(p, { touch, kinds, cozy: true, look }); await dialog(p, 'win'); assert.deepEqual(p.errors, []); return `whole game at cozy speed, ${size}: ${end.turn} turns in ${minutes()} minutes, reloaded midway. Did: ${[...kinds].sort().join(' ')}`;
  } finally { await p.browser.close(); }
};
module.exports = { robot, FAST, dialog, state, press };
if (require.main === module) (async () => {
  const jobs = { touch: () => alone(true), mouse: () => alone(false), sofa, keys, collect, online }, pick = process.argv[2] ? [process.argv[2]] : Object.keys(jobs); jobs.cozy = () => cozy(process.argv[3]);
  for (const j of pick) console.log('ok  ' + (await jobs[j]()));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
