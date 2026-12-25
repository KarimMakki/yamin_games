// node hnefatafl/play-test.js [touch|double|unarmed|mouse|keys|online|taps]     plays whole games in real Chrome, one browser at a time.
// The robot asks the medium computer what to do, does it with real (slightly sloppy) taps, and checks that exactly that happened.
const assert = require('assert'), { open, openOnline } = require('../tools/browser.js'), { rng } = require('../shared/core.js'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FAST = () => { Cozy.settings.sound = false; Cozy.ms = (t) => t * 0.03; Object.assign(HnefataflAI.SKILL.hard, { ms: 60 }); };
const press = (page, text) => page.evaluate((t) => { const b = [...document.querySelectorAll('dialog[open] .btn')].find((n) => n.textContent.includes(t)); if (!b) throw new Error('no button ' + t); b.click(); }, text);
const where = (page, i) => page.evaluate((k) => { const h = document.getElementById('hall'), n = +h.dataset.n, r = h.getBoundingClientRect(), u = r.width / (n + 1.6); return [r.left + u * ((k % n) + 1.3), r.top + u * (Math.floor(k / n) + 1.3), u]; }, i);
const setup = async (page, board, side = 'king', kinds = [], level = 'easy', king = 'armed') => {
  await page.waitForSelector('dialog[open] [aria-label="Board"]'); await page.evaluate(FAST);
  await page.evaluate((b, s, k, l, c) => { const tick = (v) => document.querySelector(`dialog[open] input[value="${v}"]`).click(); tick(b); tick(s); tick(l); if (b === 7) tick(c); document.querySelectorAll('dialog[open] .seat').forEach((n, i) => k[i] && n.querySelector(`input[value="${k[i]}"]`).click()); }, board, side, kinds, level, king);
  await press(page, 'Start game');
};
const at = (page) => page.evaluate(() => { if (!window.match?.state) return {}; const s = match.state, seat = HnefataflRules.turn(s); return { done: match.done, count: match.count(), over: seat == null, why: s.over?.why, mine: seat != null && match.kind(seat) === 'human', ready: !!document.querySelector('#pieces .ready') }; });
/** The screen must show exactly the pieces of the state, each on its own square. */
const same = (page) => page.evaluate(() => { const b = match.state.board, n = match.state.size, seen = [...document.querySelectorAll('#pieces .p:not(.gone):not(.fallen)')].map((p) => [+p.style.getPropertyValue('--y') * n + +p.style.getPropertyValue('--x'), p.classList.contains('a') ? 'a' : p.classList.contains('k') ? 'k' : 'd']); return seen.length === [...b].filter((c) => c !== '.').length && seen.every(([i, k]) => b[i] === k); });
const robot = async ({ page }, how, { stop = () => false, random = rng(5) } = {}) => {
  let moves = 0, last = Date.now();
  for (let calm = Date.now(); ; ) {
    const s = await at(page); if (s.over || (s.done != null && stop(s))) return { ...s, moves };
    assert(Date.now() - calm < 20000, 'stuck: ' + JSON.stringify(s)); if (!s.mine || !s.ready || s.count > s.done) { await wait(12); continue; }
    if (how !== 'keys') await wait(Math.max(0, last + 380 - Date.now())); // people need a moment too; quicker taps are ignored on purpose
    assert(await same(page), 'screen and state differ at move ' + s.done);
    const { from, to } = await page.evaluate(() => HnefataflAI.think(match.state, { level: 'medium' }));
    const touch = async (i) => { const [x, y, u] = await where(page, i), a = random() * 6.283, d = random() * 0.3 * u, p = [x + Math.cos(a) * d, y + Math.sin(a) * d]; if (how === 'touch') await page.touchscreen.tap(...p); else await page.mouse.click(...p); };
    if (how === 'keys') for (const i of [from, to]) { await page.evaluate((n) => document.querySelector(`#cells [data-i="${n}"]`).focus(), i); await page.keyboard.press('Enter'); }
    else {
      await touch(from); await touch(to);
      if (how === 'touch') { assert.equal((await at(page)).count, s.count, 'one tap on a square must only show what happens'); if (moves % 2) { if (moves === 1) { await touch(to); assert.equal((await at(page)).count, s.count, 'a fast double tap must not play'); } await wait(360); await touch(to); } else { const b = await (await page.$('#go')).boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); } }
    }
    await page.waitForFunction((n) => match.count() > n, { timeout: 5000 }, s.count).catch(() => assert.fail(`move ${from} to ${to} was not played`));
    const got = await page.evaluate((n) => match.entry(n), s.count); assert.deepEqual([got.from, got.to], [from, to], 'a different move was played'); moves++; calm = last = Date.now();
  }
};
const text = (page, id) => page.$eval('#' + id, (n) => n.textContent), won = (page) => page.waitForFunction(() => /wins!/.test(document.querySelector('dialog[open] h2')?.textContent || ''));
const tapOn = async (page, i) => { const [x, y] = await where(page, i); await page.touchscreen.tap(x, y); };

const parts = {
  async touch() {
    const p = await open('hnefatafl/index.html', 'phone'), { page } = p; page.setDefaultTimeout(9000);
    try {
      await setup(page, 7); await page.waitForSelector('#pieces .ready'); await wait(400);
      // the lesson, start to end
      await page.tap('#learn'); await page.waitForSelector('.mini'); for (const [a, b] of [[15, 1], [20, 17], [3, 0], [34, 31]]) { await wait(400); for (const i of [a, b]) { const box = await (await page.$$('.mini button'))[i].boundingBox(); await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); } await page.waitForSelector('.next:not([hidden])', { visible: true }); await wait(400); await page.tap('.next'); await wait(400); }
      await page.waitForFunction(() => !document.querySelector('dialog[open]')); assert(!(await page.$('.new-here')));
      // looking at things plays nothing
      let n = (await at(page)).count; const foe = await page.evaluate(() => match.state.board.indexOf('a')); await tapOn(page, foe); assert.match(await text(page, 'tip'), /Blue's attacker/); assert(await page.$('#spots .ghost'));
      await tapOn(page, 0); assert.match(await text(page, 'tip'), /corner/); await tapOn(page, 23); assert.match(await text(page, 'tip'), /can go to/); await tapOn(page, 0); assert.match(await text(page, 'tip'), /straight/); await tapOn(page, 23); assert.equal((await at(page)).count, n);
      await page.tap('#players li:nth-child(2) button'); assert.match(await text(page, 'tip'), /wants to catch the king/);
      await page.tap('#hint'); await page.waitForFunction(() => !document.getElementById('go').disabled); assert.match(await text(page, 'tip'), /yellow button/); assert.equal((await at(page)).count, n);
      await page.tap('#ask'); await page.evaluate(() => document.querySelector('dialog[open] [aria-label="Explanations"] input[value="false"]').click()); await press(page, 'Got it'); await wait(400); assert(await page.$('.quiet')); await page.tap('#ask'); await page.evaluate(() => document.querySelector('dialog[open] [aria-label="Explanations"] input[value="true"]').click()); await press(page, 'Got it'); await wait(400); assert(!(await page.$('.quiet')));
      await page.tap('#go'); await page.waitForFunction((k) => match.done >= k + 2 && document.querySelector('#pieces .ready'), {}, n); await page.tap('#undo'); await page.waitForFunction((k) => match.done === k && document.querySelector('#pieces .ready'), {}, n); assert(await same(page), 'undo');
      const before = await page.evaluate(() => JSON.stringify(match.log)); await page.reload(); await page.waitForSelector('dialog[open]'); await press(page, 'Continue'); await page.evaluate(FAST); assert.equal(await page.evaluate(() => JSON.stringify(match.log)), before);
      const end = await robot(p, 'touch'); await won(page); assert(await same(page), 'end');
      await press(page, 'Play again'); await page.waitForFunction(() => match.setup.round === 1); assert.equal(await page.evaluate(() => match.state.kingSeat), 1, 'sides swap');
      await robot(p, 'touch', { stop: (s) => s.done >= 6 }); await page.tap('[aria-label="New game"]'); await setup(page, 11, 'attackers'); await page.waitForFunction(() => match.state.size === 11 && match.done < 3); assert.equal(await page.$$eval('#pieces .p', (l) => l.length), 37);
      await robot(p, 'touch', { stop: (s) => s.done >= 8 && s.mine && s.ready });
      // hammering the board while others move skips, and never plays anything by accident
      await page.evaluate(() => { Cozy.ms = (t) => t; }); n = (await at(page)).count; await page.tap('#hint'); await page.waitForFunction(() => !document.getElementById('go').disabled); await page.tap('#go'); const t = Date.now(); while (!(await page.evaluate((k) => match.done >= k + 2, n))) { await page.touchscreen.tap(195, 640); await page.evaluate(() => document.querySelector('.board').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }))); await wait(30); assert(Date.now() - t < 15000); } assert.equal((await at(page)).count, n + 2); assert(await same(page), 'after skipping');
      assert.deepEqual(p.errors, []); return `phone, touch: lesson, inspecting, hint, explanations, undo, continue after reload, whole game of ${end.done} moves (${end.why}), rematch with swapped sides, new game midway, skipping`;
    } finally { await p.browser.close(); }
  },
  /** Quick double taps everywhere: the second tap must never do anything by itself. */
  async double() {
    const p = await open('hnefatafl/index.html', 'phone'), { page } = p, wrong = []; page.setDefaultTimeout(9000);
    const must = (ok, what) => { if (!ok) wrong.push(what); };
    const twice = async (x, y, gap = 90) => { await page.touchscreen.tap(x, y); await wait(gap); await page.touchscreen.tap(x + 3, y - 2); await wait(420); };
    const middle = async (what) => { const h = await page.evaluateHandle((t) => (t.startsWith('=') ? [...document.querySelectorAll('dialog[open] .btn')].find((b) => b.textContent.includes(t.slice(1))) : document.querySelector(t)), what); const b = await h.asElement().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const on = async (what, gap) => twice(...(await middle(what)), gap), title = () => page.evaluate(() => document.querySelector('dialog[open] h2')?.textContent || '');
    const start = async (...a) => { await setup(page, ...a); await page.waitForSelector('#pieces .ready'); await wait(450); }, up = () => page.evaluate(() => [...document.querySelectorAll('#pieces .up')].length);
    const count = async () => (await at(page)).count;
    try {
      await page.evaluateOnNewDocument(() => localStorage.setItem('cozy:hnefatafl:taught', 'true')); await page.reload();
      // Start game: nothing under the closing popup is touched
      await page.waitForSelector('dialog[open] [aria-label="Board"]'); await page.evaluate(FAST); await page.evaluate(() => { window.clicked = []; document.addEventListener('click', (e) => window.clicked.push(e.target.id || e.target.textContent)); [...document.querySelectorAll('dialog[open] .seat')].forEach((n) => n.querySelector('input[value="human"]').click()); window.clicked = []; });
      await wait(400); await on('=Start game'); must((await page.evaluate(() => window.clicked.length)) === 1 && !(await title()), 'Start game: second tap hit something else'); await page.waitForSelector('#pieces .ready');
      // the board: choosing stays chosen, looking stays looking, and previewing does not play
      let k = await page.evaluate(() => match.state.board.indexOf('a')); await twice(...(await where(page, k))); must((await up()) === 1, 'board: double tap on a piece dropped it again');
      await twice(...(await where(page, k + 1))); must((await count()) === 0 && !(await page.$eval('#go', (b) => b.disabled)), 'board: double tap on a square did not just preview');
      // the move button: one move, shown in full
      await page.evaluate(() => { Cozy.ms = (t) => t * 5; }); await on('#go'); must((await count()) === 1 && (await at(page)).done === 0, 'Move: second tap played or skipped something'); await page.waitForFunction(() => match.done === 1 && document.querySelector('#pieces .ready')); await page.evaluate(FAST); await wait(400);
      // second tap on the square plays it; an extra quick tap must not skip the animation or touch the next player's pieces
      await tapOn(page, 17); await wait(60); await tapOn(page, 18); await wait(450); await page.evaluate(() => { Cozy.ms = (t) => t * 5; }); await twice(...(await where(page, 18))); must((await count()) === 2 && (await at(page)).done === 1, 'board: extra tap after playing skipped the move');
      await page.waitForFunction(() => match.done === 2 && document.querySelector('#pieces .ready')); await wait(400);
      // tapping quickly to skip: the second tap must not reach the next player's piece
      await page.evaluate(() => { const s = match.state; window.t = HnefataflRules.legal(s).find((m) => !m.taken.length); }); const [f, t] = await page.evaluate(() => [window.t.from, window.t.to]); await tapOn(page, f); await wait(60); await tapOn(page, t); await wait(450); await tapOn(page, t); await wait(500); await twice(...(await where(page, 18)), 120); must((await count()) === 3 && !(await up()), 'skipping: second tap reached the board'); await page.waitForFunction(() => match.done === 3); await page.evaluate(FAST); await wait(450);
      // undo takes back one move, the hint gives one hint
      await on('#undo'); must((await count()) === 2, `Undo: double tap took back ${3 - (await count())} moves`); await wait(400); k = await count(); await on('#hint'); await page.waitForFunction(() => !document.getElementById('go').disabled); must((await count()) === k, 'Hint: played something');
      // popups: stay open, change nothing, and closing one touches nothing below
      for (const [what, head] of [['[aria-label="New game"]', 'Hnefatafl'], ['[aria-label="Settings"]', 'Settings'], ['[aria-label="How to play"]', 'How to play'], ['#ask', '']]) {
        const before = await page.evaluate(() => JSON.stringify(localStorage)); await on(what, 60); const got = await title(); must(got && got.startsWith(head), `${what}: popup opened and closed again`); must(before === (await page.evaluate(() => JSON.stringify(localStorage))), `${what}: a setting changed`);
        if (!got) continue; const close = await page.evaluate(() => [...document.querySelectorAll('dialog[open] .btn')].map((b) => b.textContent).find((x) => /Keep|Done|Got it/.test(x))); await page.evaluate(() => { window.clicked = []; }); await on('=' + close); must(!(await title()) && (await count()) === k && (await page.evaluate(() => window.clicked.length)) === 1, `${close}: second tap hit what was under the popup`); await wait(200);
      }
      // the lesson: a double tap keeps a piece chosen, and its last button touches nothing below
      await page.evaluate(() => { TaflLesson.open({ attackers: '#2f72b3', kings: '#cf4030' }); }); await wait(500); const box = async (i) => { const b = await (await page.$$('.mini button'))[i].boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
      await twice(...(await box(15))); must(await page.evaluate(() => document.querySelectorAll('.mini .up').length === 1), 'lesson: double tap dropped the piece');
      for (const [i, [a, b]] of [[15, 1], [20, 17], [3, 0], [34, 31]].entries()) { if (i || !(await page.$('.mini .up'))) { await page.touchscreen.tap(...(await box(a))); await wait(100); } await twice(...(await box(b))); await page.waitForSelector('.next:not([hidden])', { visible: true }); await wait(400); await page.evaluate(() => { window.clicked = []; }); await on('.next'); must((await page.evaluate(() => window.clicked.length)) === 1, `lesson step ${i + 1}: second tap hit something`); await wait(200); }
      must(!(await title()) && (await count()) === k, 'lesson: end');
      // the end: tapping along must not press a button of the popup that appears, and Play again starts one game
      await page.evaluate(() => { const st = { ...match.state, board: '..k................d............a................'.slice(0, 49), side: 'd', seen: [], last: null, moves: 6 }, real = HnefataflRules.create; HnefataflRules.create = () => st; match.begin({ ...match.setup, round: 0 }); HnefataflRules.create = real; }); await wait(450);
      await tapOn(page, 2); await wait(60); await tapOn(page, 0); await wait(420); await tapOn(page, 0); await won(page); await wait(450); await on('=Play again'); must((await page.evaluate(() => match.setup.round)) === 1 && !(await title()) && (await count()) === 0, 'Play again: more than one thing happened');
      assert.deepEqual(p.errors, []); assert.deepEqual(wrong, []); return 'phone, quick double taps: board, move, skipping, undo, hint, popups, lesson, play again';
    } catch (e) { if (wrong.length) console.error('found so far', wrong); throw e; } finally { await p.browser.close(); }
  },
  /** The unarmed king: offered only on the small board, explained everywhere, and kept through reload and rematch. */
  async unarmed() {
    const p = await open('hnefatafl/index.html', 'phone'), { page } = p; page.setDefaultTimeout(9000);
    const shown = () => page.evaluate(() => { const n = document.querySelector('dialog[open] [aria-label="King"]'); return n.checkVisibility(); }), howTo = async () => { await page.evaluate(() => document.querySelector('[aria-label="How to play"]').click()); const t = await page.evaluate(() => document.querySelector('dialog[open]').textContent); await press(page, 'Got it'); return t; };
    const state = (k) => page.evaluate((x) => match.state[x], k);
    try {
      await page.evaluateOnNewDocument(() => localStorage.setItem('cozy:hnefatafl:taught', 'true')); await page.reload(); await page.waitForSelector('dialog[open] [aria-label="King"]');
      assert(await page.evaluate(() => document.querySelector('dialog[open] input[value="armed"]').checked), 'off by default'); assert(await shown()); assert.match(await page.evaluate(() => document.querySelector('.explain').textContent), /can't help capture.*fairer for the attackers/);
      const pick = (v) => page.evaluate((x) => document.querySelector(`dialog[open] input[value="${x}"]`).click(), v); await pick('unarmed'); await pick(11); assert(!(await shown()), 'not on the large board'); await press(page, 'Start game'); await page.waitForFunction(() => match.state); assert.equal(await state('unarmed'), false, 'a choice made before switching boards does not count'); assert.doesNotMatch(await howTo(), /Nothing is captured/);
      await page.evaluate(() => document.querySelector('[aria-label="New game"]').click()); await setup(page, 7, 'king', [], 'medium', 'unarmed'); await page.waitForFunction(() => match.state.size === 7 && document.querySelector('#pieces .ready')); assert.equal(await state('unarmed'), true);
      const rulesText = await howTo(); assert.match(rulesText, /can't help capture, which makes the game fairer/); assert.doesNotMatch(rulesText, /The king can help/); assert.match(await page.$eval('#players', (n) => n.textContent), /Unarmed king/);
      await robot(p, 'touch', { stop: (s) => s.done >= 6 && s.mine && s.ready }); const log = await page.evaluate(() => JSON.stringify(match.log)); await page.reload(); await page.waitForSelector('dialog[open]'); await press(page, 'Continue'); await page.evaluate(FAST); assert.equal(await state('unarmed'), true, 'reload'); assert.equal(await page.evaluate(() => JSON.stringify(match.log)), log);
      await wait(400); const end = await robot(p, 'touch'); await won(page); assert(await same(page)); await press(page, 'Play again'); await page.waitForFunction(() => match.setup.round === 1); assert.equal(await state('unarmed'), true, 'rematch');
      // what the texts say where an armed king would have captured
      const stage = (board, side, unarmed) => page.evaluate((b, sd, u) => { const real = HnefataflRules.create, st = { size: 7, unarmed: u, board: b.replace(/ /g, ''), side: sd, kingSeat: 0, seen: [], last: null, moves: 2, over: null }; HnefataflRules.create = () => st; match.begin({ ...match.setup, round: 0, players: match.setup.players.map((x) => ({ ...x, kind: 'human' })) }); HnefataflRules.create = real; }, board, side, unarmed);
      for (const [unarmed, want] of [[true, /captures nothing, because the king is unarmed/], [false, /captures 1 attacker/]]) { await stage('....... .ka.d.. ....... ....... ....... ....... ......a', 'd', unarmed); await wait(400); if (unarmed) assert.match(await text(page, 'tip'), /unarmed and can't help/); else assert.doesNotMatch(await text(page, 'tip'), /unarmed/); await tapOn(page, 11); await wait(60); assert.equal(!!(await page.$('#spots .burst')), !unarmed); await tapOn(page, 10); assert.match(await text(page, 'tip'), want); }
      await stage('....... .ka.d.. ....... ....... ....... ....... ......a', 'd', true); await wait(400); await page.evaluate(() => document.getElementById('ask').click()); assert.match(await page.evaluate(() => document.querySelector('dialog[open]').textContent), /Unarmed king/); await press(page, 'lesson'); await page.waitForSelector('.mini'); await wait(450);
      const box = async (i) => { const b = await (await page.$$('.mini button'))[i].boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); }; for (const [a, b] of [[15, 1], [20, 17]]) { await box(a); await wait(60); await box(b); await page.waitForSelector('.next:not([hidden])', { visible: true }); if (b === 17) assert.match(await page.$eval('.teach', (n) => n.textContent), /he can't help capture/); await wait(400); await page.tap('.next'); await wait(400); } await press(page, 'Skip');
      // a game saved before the option existed opens with the old rule
      await page.evaluate(() => { match.newGame(true); }); await setup(page, 7, 'king', [], 'easy'); await page.waitForFunction(() => match.done >= 1 && document.querySelector('#pieces .ready')); await page.evaluate(() => { const k = 'cozy:hnefatafl:save', v = JSON.parse(localStorage.getItem(k)); delete v.start.setup.options.king; localStorage.setItem(k, JSON.stringify(v)); }); await page.reload(); await page.waitForSelector('dialog[open]'); await press(page, 'Continue'); await page.evaluate(FAST); assert.equal(await state('unarmed'), false, 'old save'); assert((await at(page)).count >= 1); await wait(400); await robot(p, 'touch', { stop: (s) => s.done >= 5 });
      assert.deepEqual(p.errors, []); return `phone, unarmed king: whole game of ${end.done} moves (${end.why}), only on the small board, rules, lesson, previews, reload, rematch, older save`;
    } finally { await p.browser.close(); }
  },
  async mouse() {
    const p = await open('hnefatafl/index.html', 'laptop');
    try { await setup(p.page, 11, 'king', ['human', 'human']); const end = await robot(p, 'mouse', { stop: (s) => s.done >= 70 }); assert(end.done >= 20); if (end.over) await won(p.page); assert(await same(p.page)); assert.deepEqual(p.errors, []); return `laptop, mouse: large board, two people on one screen, ${end.done} moves${end.over ? ', ' + end.why : ''}`; } finally { await p.browser.close(); }
  },
  async keys() {
    const p = await open('hnefatafl/index.html', 'desktop'), { page } = p; page.setDefaultTimeout(9000);
    try {
      await setup(page, 7, 'attackers'); await page.waitForSelector('#pieces .ready'); await page.evaluate(() => document.activeElement.blur());
      for (const k of ['ArrowUp', 'ArrowRight', 'Enter', 'ArrowUp']) await page.keyboard.press(k); assert.match(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), /attacker at|Move to/); await page.keyboard.press('Escape');
      const end = await robot(p, 'keys'); await won(page); assert.deepEqual(p.errors, []); return `desktop, keyboard only: playing the attackers, ${end.done} moves (${end.why})`;
    } finally { await p.browser.close(); }
  },
  /** Online, over a slow connection: double taps on the move button and popups, with the unarmed king. */
  async taps() {
    const { host, guest, link, visit, close } = await openOnline('hnefatafl'), twice = async (page, x, y) => { await page.touchscreen.tap(x, y); await wait(90); await page.touchscreen.tap(x + 3, y - 2); };
    const middle = async (page, t) => { const h = await page.evaluateHandle((x) => (x.startsWith('=') ? [...document.querySelectorAll('dialog[open] .btn')].find((b) => b.textContent.includes(x.slice(1))) : document.querySelector(x)), t), b = await h.asElement().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    try {
      for (const p of [host, guest]) { p.page.setDefaultTimeout(9000); await p.page.evaluate(FAST); await p.page.evaluate(() => { document.querySelector('#later').click(); const slow = window.fetch; window.fetch = async (...a) => { await new Promise((r) => setTimeout(r, 500)); return slow(...a); }; }); }
      // red has the king by default, so the guest (blue) moves first. Both sides play by double taps only
      const g = guest.page; for (let i = 0; i < 3; i++) {
        await g.waitForFunction((n) => match.done === n && document.querySelector('#pieces .ready'), {}, i * 2); await wait(400); const m = await g.evaluate(() => { const l = HnefataflRules.legal(match.state).filter((x) => !x.taken.length); return l[Math.floor(l.length / 2)]; });
        const [fx, fy] = await where(g, m.from), [tx, ty] = await where(g, m.to); await twice(g, fx, fy); assert.equal(await g.evaluate(() => document.querySelectorAll('#pieces .up').length), 1); await wait(60); await twice(g, tx, ty); await wait(400); assert.equal((await at(g)).count, i * 2, 'preview only'); await twice(g, ...(await middle(g, '#go'))); await wait(1500); assert.equal((await at(g)).count, i * 2 + 1, 'exactly one move, although the connection is slow');
        await host.page.waitForFunction((n) => match.done === n && document.querySelector('#pieces .ready'), {}, i * 2 + 1); await wait(400); const b = await host.page.evaluate(() => { const l = HnefataflRules.legal(match.state).filter((x) => !x.taken.length); return l[Math.floor(l.length / 2)]; }); await host.page.mouse.click(...(await where(host.page, b.from)).slice(0, 2)); await wait(60); const spot = (await where(host.page, b.to)).slice(0, 2); await host.page.mouse.click(...spot, { count: 2, delay: 5 }); await wait(1000); assert.equal((await at(host.page)).count, i * 2 + 2, 'a double click with the mouse is one move');
      }
      // choosing a seat with a double tap touches nothing behind the popup
      const extra = await visit(link, 'phone'); await extra.page.waitForSelector('dialog[open] .btn'); await wait(450); await extra.page.evaluate(() => { window.clicked = 0; document.addEventListener('click', () => window.clicked++); }); await twice(extra.page, ...(await middle(extra.page, '=Just watch'))); await wait(500); assert.equal(await extra.page.evaluate(() => window.clicked), 1); assert(!(await extra.page.$('dialog[open]'))); await extra.page.close();
      assert.equal(await host.page.evaluate(() => JSON.stringify(match.state)), await g.evaluate(() => JSON.stringify(match.state))); assert.deepEqual([...host.errors, ...guest.errors, ...extra.errors], []); return 'two devices online, slow connection: double taps and double clicks make one move each, joining';
    } finally { await close(); }
  },
  async online() {
    const { host, guest, close } = await openOnline('hnefatafl');
    try {
      for (const p of [host, guest]) await p.page.evaluate(FAST); assert(await guest.page.$eval('#undo', (n) => n.hidden));
      // a new room with the unarmed king, chosen in the form; the guest opens the new link
      await host.page.goto(host.page.url().split('#')[0]); await host.page.waitForSelector('dialog[open] .btn'); await press(host.page, 'New game'); await setup(host.page, 7, 'king', ['human', 'online'], 'easy', 'unarmed'); const link = await (await host.page.waitForSelector('input.link')).evaluate((n) => n.value); await press(host.page, 'Done');
      await guest.page.goto('about:blank'); await guest.page.goto(link); await guest.page.waitForSelector('dialog[open] .btn.primary'); await press(guest.page, 'Blue'); await guest.page.waitForFunction(() => window.match?.state && !document.querySelector('dialog[open]')); await guest.page.evaluate(FAST); for (const p of [host, guest]) assert.equal(await p.page.evaluate(() => match.state.unarmed), true);
      await Promise.all([robot(host, 'mouse', { stop: (s) => s.done >= 8 }), robot(guest, 'touch', { stop: (s) => s.done >= 8 })]);
      await guest.page.reload(); await guest.page.waitForFunction(() => window.match?.done >= 8, { timeout: 15000 }); await guest.page.evaluate(FAST);
      const [a] = await Promise.all([robot(host, 'mouse'), robot(guest, 'touch')]); for (const p of [host, guest]) { await won(p.page); assert(await same(p.page)); }
      assert.equal(await host.page.evaluate(() => JSON.stringify(match.state)), await guest.page.evaluate(() => JSON.stringify(match.state)));
      await press(guest.page, 'Play again'); for (const p of [host, guest]) { await p.page.waitForFunction(() => match.setup.round === 1); assert.equal(await p.page.evaluate(() => match.state.unarmed), true, 'rematch keeps the unarmed king'); } assert.deepEqual([...host.errors, ...guest.errors], []); return `two devices online, unarmed king: ${a.done} moves (${a.why}), one reload, same final state, rematch`;
    } finally { await close(); }
  },
};
(async () => { const only = process.argv[2]; for (const [name, run] of Object.entries(parts)) if (!only || only === name) { const t = Date.now(); console.log('ok  ' + (await run()) + ` (${((Date.now() - t) / 1000).toFixed(0)} s)`); } process.exit(0); })().catch((e) => { console.error(e); process.exit(1); });
