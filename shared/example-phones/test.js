// node shared/example-phones/test.js [live cards screens lost rough]   the phone system's own check, in real Chrome: one TV and several phones.
// Without arguments every part runs, two at a time. Each part takes under a minute.
const assert = require('assert'), net = require('net'), path = require('path'), { spawn } = require('child_process');
const { openPhones } = require('../../tools/browser.js');
const ID = 'shared/example-phones', wait = (ms) => new Promise((r) => setTimeout(r, ms));
const quick = { settings: { sound: false, speed: 'quick' } };
const ask = (p, fn, ...a) => p.page.evaluate(fn, ...a), until = (p, fn, ...a) => p.page.waitForFunction(fn, { timeout: 15000, polling: 50 }, ...a);
const tap = async (p, text, sel = '.choices .btn') => { // a real finger on a real place, once the button can be pressed
  await until(p, (t, s) => [...document.querySelectorAll(s)].some((b) => b.textContent.includes(t) && !b.disabled && b.offsetParent), text, sel); await wait(280);
  const [x, y] = await ask(p, (t, s) => { const b = [...document.querySelectorAll(s)].find((n) => n.textContent.includes(t) && !n.disabled); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, text, sel); await p.page.touchscreen.tap(x, y);
};
const middle = (p, sel) => ask(p, (s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
const phase = (tv, name) => until(tv, (n) => party.phase === n && !party.paused, name), started = async (tv) => { await phase(tv, 'play'); await until(tv, () => !party.counting && party.now > 0); };
const pad = (tv, i, f) => ask(tv, (n, k) => { const v = party.players[n].pad[k]; return v instanceof Set ? [...v] : v; }, i, f);
/** Pictures of every screen when something fails. */
const caught = async (o, e) => { const dir = path.join(require('os').tmpdir(), 'cozy-phones'); require('fs').mkdirSync(dir, { recursive: true }); for (const [n, p] of [['tv', o.tv], ...o.phones.map((x, i) => ['phone' + i, x])]) await p.page.screenshot({ path: `${dir}/${n}.png` }).catch(() => {}); console.error('Screenshots: ' + dir, JSON.stringify([o.tv.errors, o.phones.map((p) => p.errors)])); throw e; };
const clean = ({ tv, phones }) => { assert.deepEqual(tv.errors.filter((e) => !/WebSocket connection/.test(e)), [], 'TV errors'); phones.forEach((p, i) => assert.deepEqual(p.errors.filter((e) => !/WebSocket connection|ERR_CONNECTION|ERR_INTERNET/.test(e)), [], `phone ${i} errors`)); };
/** What a phone shows is what the big screen thinks it shows. */
const agree = async ({ tv, phones }) => { for (const p of phones) { let me, there; for (let i = 0; i < 15; i++) { me = await ask(p, () => phone.me && [phone.me.id, phone.id]); there = me && (await ask(tv, (id) => party.phones.of(id).id, me[0])); if (!me || there === me[1]) break; await wait(100); } if (me) assert.equal(there, me[1], 'phone and TV disagree about the screen'); } };

const parts = {
  /* joystick, buttons, pause, results, rematch, late joiners */
  async live() {
    const o = await openPhones(ID, 2, { options: quick }), { tv, phones } = o, [a, b] = phones;
    try {
      assert.deepEqual(await ask(tv, () => party.phones.people.map((p) => p.name)), ['Mia', 'Sam']); assert.equal(await ask(b, () => document.querySelectorAll('.choices .btn').length), 0, 'only the leader gets buttons');
      await tap(a, 'Fireflies time'); await until(tv, () => party.options.time === 90); await tap(a, 'Fireflies time'); await until(tv, () => party.options.time === 20); await tap(a, 'Add a computer'); await until(tv, () => party.extra === 1);
      await tap(a, 'Start'); await started(tv); assert.equal(await ask(tv, () => party.players.length), 3);
      // two thumbs at once: steering goes on while the other thumb taps
      const [sx, sy] = await middle(a, '.stick'), [bx, by] = await middle(a, '.big'), left = await a.page.touchscreen.touchStart(sx, sy); await left.move(sx + 120, sy); await wait(120); assert(await pad(tv, 0, 'x') > 0.95);
      await ask(tv, () => { window.presses = 0; party.phones.on('tap', () => presses++); }); for (let i = 0; i < 12; i++) { const t = await a.page.touchscreen.touchStart(bx, by); assert(i || (await wait(40), (await pad(tv, 0, 'held')).includes('dash'))); await t.end(); } await wait(150);
      assert.equal(await ask(tv, () => presses), 12, 'every quick tap arrives exactly once'); assert(await pad(tv, 0, 'x') > 0.95, 'the stick stayed'); assert.deepEqual(await pad(tv, 0, 'held'), []);
      await left.move(sx, sy - 90); await wait(100); assert(await pad(tv, 0, 'y') < -0.6); await left.end(); await wait(100); assert.deepEqual([await pad(tv, 0, 'x'), await pad(tv, 0, 'y')], [0, 0], 'letting go stops');
      // pause from the other phone; time stands still; the stick lets go
      const hold = await b.page.touchscreen.touchStart(...(await middle(b, '.stick'))); await hold.move(20, 400); await wait(80); await hold.end();
      await b.page.tap('.strip .icon-btn'); await tap(b, 'Pause the game', 'dialog .btn'); await until(tv, () => party.paused); const t0 = await ask(tv, () => party.now); await wait(500); assert.equal(await ask(tv, () => party.now), t0, 'the clock stops in a pause');
      const late = await o.join('Noor'); assert.match(await ask(late, () => document.querySelector('.say').textContent), /already started/);
      await tap(b, 'Continue'); await started(tv); await wait(200); assert(await ask(tv, () => party.now) > t0);
      // to the end
      await tv.page.waitForFunction(() => party.phase === 'results', { timeout: 30000 }); assert.match(await ask(tv, () => document.querySelector('.results h2').textContent), /win|tie/); assert.equal(await ask(a, () => document.querySelectorAll('.choices .btn').length), 0, 'nothing to press by accident right after the end');
      await tap(a, 'Play again'); await started(tv); assert.deepEqual(await ask(tv, () => [party.round, party.players.map((p) => p.name).slice(0, 3)]), [2, ['Mia', 'Sam', 'Noor']]);
      // the leader ends it; the lobby comes back
      await ask(tv, () => party.pause('menu')); await tap(a, 'End this game'); await phase(tv, 'lobby'); await until(b, () => /You’re in/.test(document.querySelector('.say')?.textContent)); await agree(o); clean(o);
    } catch (e) { await caught(o, e); } finally { await o.close(); } return 'live game: two thumbs, pause, late joiner, rematch';
  },

  /* cards, typing, voting, double taps, reloads */
  async cards() {
    const o = await openPhones(ID, 3, { options: { ...quick, 'example-phones:party': { options: { game: 'cards' } } } }), { tv, phones } = o, [a, b, c] = phones;
    const asked = (p, t) => until(p, (x) => document.querySelector('.panel.asking .say')?.textContent.includes(x), t), left = () => ask(tv, () => party.asks.size), card = (p, n) => ask(p, (k) => { const r = document.querySelectorAll('.card')[k].getBoundingClientRect(); return [r.left + 18, r.top + r.height / 2]; }, n);
    try {
      await tap(a, 'Start'); await phase(tv, 'play'); await Promise.all(phones.map((p) => asked(p, 'Pick a card'))); await wait(300);
      // the hand fits every phone, and each card can be reached
      for (const p of phones) { const bad = await ask(p, () => { const h = document.querySelector('.hand').getBoundingClientRect(); return [...document.querySelectorAll('.card')].filter((n) => { const r = n.getBoundingClientRect(); return r.left < -6 || r.right > innerWidth + 6 || r.top < h.top - 30 || r.bottom > innerHeight; }).length; }); assert.equal(bad, 0, p.size + ': cards leave the screen'); }
      // flick
      let [x, y] = await card(a, 0); let t = await a.page.touchscreen.touchStart(x, y); await t.move(x + 4, y - 50); await t.end(); await wait(150); assert.equal(await left(), 3, 'a short nudge plays nothing');
      t = await a.page.touchscreen.touchStart(x, y); for (let i = 1; i <= 5; i++) await t.move(x, y - i * 30); await t.end(); await until(tv, () => party.asks.size === 2);
      // choose, change your mind, then a frantic double tap on Play
      for (const n of [1, 3]) { await wait(60); await b.page.touchscreen.tap(...(await card(b, n))); } await wait(260); assert.equal(await ask(b, () => document.querySelectorAll('.card.chosen').length), 1);
      const [px, py] = await middle(b, '.choices .btn'); await b.page.touchscreen.tap(px, py); await b.page.touchscreen.tap(px, py); await until(tv, () => party.asks.size === 1);
      // a phone reloads in the middle of its question and gets it again
      await c.page.reload(); await asked(c, 'Pick a card'); assert.equal(await ask(c, () => phone.me.name), 'Noor'); await wait(300); await c.page.touchscreen.tap(...(await card(c, 2))); await tap(c, 'Play');
      // round two: with cards gone, and one player on the keyboard
      await Promise.all(phones.map((p) => asked(p, 'Pick a card'))); assert.deepEqual(await Promise.all(phones.map((p) => ask(p, () => document.querySelectorAll('.card').length))), [4, 4, 4]); await wait(300);
      await a.page.focus('.card'); await a.page.keyboard.press('Enter'); await tap(a, 'Play'); for (const p of [b, c]) { await p.page.touchscreen.tap(...(await card(p, 0))); await tap(p, 'Play'); }
      // typing: half a word survives a pause
      await Promise.all(phones.map((p) => asked(p, 'silly word'))); await a.page.type('.write', 'pud'); await ask(tv, () => party.pause('menu')); await until(a, () => /Paused/.test(document.querySelector('.say').textContent)); await tap(a, 'Continue'); await asked(a, 'silly word'); assert.equal(await ask(a, () => document.querySelector('.write').value), 'pud');
      await a.page.focus('.write'); await a.page.keyboard.press('End'); await a.page.keyboard.type('ding <b>'); await a.page.keyboard.press('Enter'); await b.page.type('.write', '   '); await b.page.keyboard.press('Enter'); await wait(100); assert.equal(await left(), 2, 'blank answers are not sent'); await b.page.type('.write', 'x'.repeat(50)); await tap(b, 'Send', '.typing .btn'); await c.page.type('.write', 'moose'); await tap(c, 'Send', '.typing .btn');
      await until(tv, () => /Once upon/.test(document.querySelector('.show p').textContent)); const story = await ask(tv, () => document.querySelector('.show p').textContent); assert(story.includes('pudding <b>') && story.includes('moose') && !story.includes('x'.repeat(15)), story);
      // drawing: the game's own phone screen, line by line onto the TV
      await Promise.all(phones.map((p) => until(p, () => phone.view === 'draw'))); const ink = (i) => ask(tv, (n) => { const g = document.querySelectorAll('.art')[n].getContext('2d').getImageData(0, 0, 360, 360).data; let k = 0; for (let j = 3; j < g.length; j += 4) k += g[j] > 0; return k; }, i);
      for (const [i, p] of phones.entries()) { const [mx, my] = await middle(p, 'canvas'), f = await p.page.touchscreen.touchStart(mx - 60, my); for (let k = 0; k < 8; k++) await f.move(mx - 60 + k * 15, my + (k % 2) * 40); await wait(120); assert(await ink(i) > 300, 'the drawing appears while it is drawn'); await f.end(); }
      await tap(a, 'Start over', '.btn'); await wait(100); assert.equal(await ink(0), 0); { const [mx, my] = await middle(a, 'canvas'), f = await a.page.touchscreen.touchStart(mx, my); await f.move(mx + 50, my + 50); await f.end(); } for (const p of phones) await tap(p, 'Done', '.btn');
      // voting: not for yourself. Then the phones stay connected when the TV opens another page.
      await Promise.all(phones.map((p) => asked(p, 'drawing is best'))); assert.deepEqual(await ask(b, () => [...document.querySelectorAll('.choices b')].map((n) => n.textContent)), ['Mia', 'Noor']); await tap(a, 'Sam'); await tap(b, 'Noor'); await tap(c, 'Sam');
      await phase(tv, 'results'); await until(a, () => /win|place/.test(document.querySelector('.say').textContent)); await agree(o);
      await tv.page.goto(o.server.url + '/index.html'); await until(b, () => !document.querySelector('#veil').hidden); await tv.page.goto(`${o.server.url}/${ID}/index.html`); await until(tv, () => window.party?.phase === 'lobby'); assert.equal(await ask(tv, () => party.online.length), 3); await until(b, () => document.querySelector('#veil').hidden && /You’re in/.test(document.querySelector('.say').textContent)); await agree(o); clean(o);
    } catch (e) { await caught(o, e); } finally { await o.close(); } return 'cards, typing and voting: flicks, double taps, reloads, another page on the TV';
  },

  /* every control the playground itself does not use */
  async screens() {
    const o = await openPhones(ID, 3, { options: quick }), { tv, phones } = o, [a, b, c] = phones, ids = await ask(tv, () => { party.sync = () => {}; party.phones.cover(null, null); return party.phones.people.map((p) => p.id); });
    const show = async (p, spec) => { await ask(tv, (id, s) => party.phones.show(id, s), ids[phones.indexOf(p)], spec); await until(p, (v) => phone.view === v, spec.view || 'panel'); await wait(330); }, padOf = (i) => ask(tv, (id) => { const { x, y, held, taps, turns } = party.phones.person(id).pad; return { x, y, held: [...held], taps: taps.splice(0), turns: turns.splice(0) }; }, ids[i]);
    const question = (p, spec) => ask(tv, (id, s) => { window.answer = undefined; party.phones.ask(id, s).then((v) => { answer = v; }); }, ids[phones.indexOf(p)], spec), answer = async () => { await until(tv, () => window.answer !== undefined); return ask(tv, () => answer); };
    try {
      // swiping: one finger draws a path; a diagonal wobble is not a turn; a button next to it; the keyboard
      for (const [i, p] of phones.entries()) {
        await show(p, { view: 'pad', title: 'Swipe', swipe: true, buttons: [{ id: 'go', label: 'Go' }] }); const [x, y] = await middle(p, '.zone.left'); let f = await p.page.touchscreen.touchStart(x, y); await f.move(x + 30, y); await f.move(x + 55, y); await f.move(x + 55, y + 30); await f.move(x + 25, y + 32); await f.end(); await wait(60); assert.deepEqual((await padOf(i)).turns, ['right', 'down', 'left'], p.size);
        f = await p.page.touchscreen.touchStart(x, y); await f.move(x + 20, y + 19); await f.end(); await wait(60); assert.deepEqual((await padOf(i)).turns, []); await p.page.touchscreen.tap(...(await middle(p, '.big'))); await p.page.keyboard.press('ArrowUp'); await p.page.keyboard.press('Space'); await wait(60); const v = await padOf(i); assert.deepEqual([v.turns, v.taps, v.held], [['up'], ['go', 'go'], []]);
      }
      // steering left and right with two buttons, action buttons on the other side, one of them resting
      const race = { view: 'pad', buttons: [{ id: 'l', label: 'Left', side: 'left' }, { id: 'r', label: 'Right', side: 'left' }, { id: 'jam', label: 'Jam' }, { id: 'boost', label: 'Boost', off: true }] };
      for (const [i, p] of phones.entries()) { await show(p, race); const f = await p.page.touchscreen.touchStart(...(await middle(p, '[data-button=l]'))); await wait(50); assert.deepEqual((await padOf(i)).held, ['l']); await ask(tv, (id, s) => party.phones.show(id, s), ids[i], { ...race, title: 'Lap 2' }); await wait(80); assert.deepEqual((await padOf(i)).held, ['l'], 'a new title must not lift the thumb'); await p.page.touchscreen.tap(...(await middle(p, '[data-button=boost]'))); await f.end(); await wait(60); const v = await padOf(i); assert.deepEqual([v.held, v.taps], [[], []]); }
      await show(a, { view: 'pad', stick: 'x' }); { const [x, y] = await middle(a, '.stick'), f = await a.page.touchscreen.touchStart(x, y); await f.move(x - 90, y + 90); await wait(60); const v = await padOf(0); assert(v.x < -0.9 && v.y === 0); await f.end(); await a.page.keyboard.down('KeyD'); await wait(60); assert.equal((await padOf(0)).x, 1); await a.page.keyboard.up('KeyD'); await wait(60); assert.equal((await padOf(0)).x, 0); }
      // a hand of 24, and picking two to three cards
      const many = Array.from({ length: 24 }, (_, i) => ({ id: 'k' + i, text: i % 10, hex: ['#cf4030', '#2f72b3', '#3f8f4f', '#eeae25'][i % 4], off: i === 5 }));
      for (const p of phones) {
        await question(p, { title: 'Put down apples', cards: many, pick: { min: 2, max: 3 }, buttons: [{ id: 'down', label: 'Put down', primary: true, cards: true }, { id: 'liar', label: 'Liar!' }] }); await until(p, () => document.querySelectorAll('.card').length === 24); await wait(600);
        const spots = await ask(p, () => [...document.querySelectorAll('.card')].map((n) => { const r = n.getBoundingClientRect(); for (let x = r.left + 3; x < r.right; x += 3) if (document.elementFromPoint(x, r.top + r.height * 0.4)?.closest('.card') === n) { let e = x; while (document.elementFromPoint(e, r.top + r.height * 0.4)?.closest('.card') === n) e++; return [(x + e) / 2, r.top + r.height * 0.4, e - x]; } return null; }));
        assert(spots.every((s) => s && s[2] >= 22), `${p.size}: a card in a hand of 24 is too hard to reach: ${Math.min(...spots.map((s) => (s ? Math.round(s[2]) : 0)))} px`);
        const press = async (n) => { await p.page.touchscreen.tap(spots[n][0], spots[n][1]); await wait(40); }, chosen = () => ask(p, () => document.querySelectorAll('.card.chosen').length); await press(5); assert.equal(await chosen(), 0, 'a card that is off'); await press(0); assert.equal(await ask(p, () => document.querySelector('.choices .btn').disabled), true); await press(9); await press(17); await press(23); assert.equal(await chosen(), 3, 'no more than three'); await tap(p, 'Put down'); assert.deepEqual(await answer(), { button: 'down', cards: ['k0', 'k9', 'k17'] });
      }
      // a button that appears under a finger is safe from the second tap; a question that changes places too
      await question(b, { title: 'First', buttons: [{ id: 'one', label: 'One' }] }); await until(b, () => document.querySelector('.panel.asking')); await wait(300); const [x, y] = await middle(b, '.choices .btn'); await ask(tv, (id) => { const { ask } = party.phones; window.second = undefined; const wait = setInterval(() => { if (answer !== undefined) { clearInterval(wait); ask.call(party.phones, id, { title: 'Second', buttons: [{ id: 'two', label: 'Two' }] }).then((v) => { second = v; }); } }, 1); }, ids[1]); await b.page.touchscreen.tap(x, y); await wait(110); await b.page.touchscreen.tap(x, y); await wait(200); assert.deepEqual(await ask(tv, () => [answer, second ?? null]), [{ button: 'one' }, null]); await b.page.touchscreen.tap(x, y); await until(tv, () => window.second?.button === 'two');
      // answers nobody could have given
      assert.deepEqual(await ask(tv, () => { const { legal } = Cozy.phones, s = { cards: [{ id: 'a' }, { id: 'b', off: true }], pick: { max: 1 }, buttons: [{ id: 'x' }, { id: 'y', off: true }], input: { max: 3 } }; return [{ cards: ['a'] }, { cards: ['b'] }, { cards: ['zz'] }, { cards: ['a', 'a'] }, { cards: [] }, { cards: 'a' }, { button: 'x' }, { button: 'y' }, { button: '__proto__' }, { text: ' a  bcd' }, { text: ' ' }, { text: 5 }, {}, null, 7].map((a) => legal(s, a)); }), [{ cards: ['a'] }, null, null, null, null, null, { button: 'x' }, null, null, { text: 'a b' }, null, null, null, null, null]);
      // game time: pauses, limits, skipped players
      await ask(tv, () => { delete party.sync; party.command('start'); }); await started(tv); assert(await ask(tv, async () => { const t = performance.now(), w = party.wait(400); setTimeout(() => party.pause('menu'), 100); setTimeout(() => { party.paused = null; party.overlay(''); party.thaw(); }, 600); await w; return performance.now() - t; }) > 850, 'wait() stands still in a pause');
      assert.deepEqual(await ask(tv, () => party.ask(party.players[0], { title: 'Quick', buttons: [{ id: 'q', label: 'Q' }] }, { seconds: 0.4, auto: () => 'late' })), 'late'); assert.equal(await ask(tv, () => party.phones.asking(party.players[0].id)), false);
      await ask(tv, () => party.end()); await phase(tv, 'lobby'); clean(o);
    } catch (e) { await caught(o, e); } finally { await o.close(); } return 'screens: swipes, steering, 24 cards, picking several, second taps, impossible answers, game time';
  },

  /* phones and servers that disappear */
  async lost() {
    const o = await openPhones(ID, 3, { options: { ...quick, 'example-phones:party': { options: { time: 90 } } } }), { tv, phones } = o, [a, b, c] = phones;
    const lock = (p) => ask(p, () => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }), unlock = (p) => ask(p, () => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); });
    const says = (t) => until(tv, (x) => document.querySelector('.party h2')?.textContent.includes(x), t);
    try {
      await tap(a, 'Start'); await started(tv);
      // a glance at another app is no reason to stop; a locked phone is, and the game goes on by itself afterwards
      const t = await b.page.touchscreen.touchStart(...(await middle(b, '.stick'))); await t.move(5, 300); await wait(80); assert(await pad(tv, 1, 'x') < -0.5); await lock(b); await until(tv, () => !party.players[1].person.online); assert.equal(await pad(tv, 1, 'x'), 0, 'a locked phone lets go'); await unlock(b); await wait(700); assert.equal(await ask(tv, () => !!party.paused), false); await t.end().catch(() => {});
      await lock(b); await says('Waiting for Sam'); await unlock(b); await started(tv);
      // play on without somebody, who then comes back
      await lock(c); await says('Waiting for Noor'); await tap(a, 'Play on without them'); await started(tv); assert.equal(await ask(tv, () => party.players[2].auto), true); await wait(300); assert.notEqual(await pad(tv, 2, 'x'), 0, 'the computer steers'); await unlock(c); await until(tv, () => !party.players[2].auto); await until(c, () => phone.view === 'pad');
      // the leader disappears: the next one can carry on
      await lock(a); await says('Waiting for Mia'); await tap(b, 'Play on without them'); await started(tv); await unlock(a); await until(tv, () => !party.players[0].auto);
      // the server restarts in the middle of the game
      const { port } = new URL(o.server.url); o.server.close(); await says('Reconnecting'); await until(a, () => /Reconnecting/.test(document.querySelector('#veil').textContent) && !document.querySelector('#veil').hidden); await wait(600);
      o.server = await require('../../tools/serve.js').serve({ port: +port }); await started(tv); assert.deepEqual(await ask(tv, () => party.players.map((p) => [p.name, p.auto])), [['Mia', false], ['Sam', false], ['Noor', false]]); await until(a, () => document.querySelector('#veil').hidden && phone.view === 'pad'); await agree(o);
      // a second window takes the phones, and gives them back
      const other = await tv.page.browserContext().newPage(); await other.goto(`${o.server.url}/${ID}/index.html`); await other.waitForFunction(() => window.party?.phase === 'lobby' && party.online.length === 3); await says('moved to another window'); await other.close(); await tv.page.bringToFront(); await ask(tv, () => [...document.querySelectorAll('.party .btn')].find((n) => /Bring/.test(n.textContent)).click()); await says('Paused'); await tap(a, 'Continue'); await started(tv); /* opening that window paused the game */ await until(b, () => phone.view === 'pad' && document.querySelector('#veil').hidden);
      // the same phone in a second tab; leaving; a new name; being removed
      const tab = await c.page.browserContext().newPage(); await tab.goto(await ask(tv, () => party.phones.url)); await tab.waitForFunction(() => window.phone?.joined || document.querySelector('.join .colors')?.offsetParent); await tab.evaluate(() => { if (!phone.joined) document.querySelector('.join .btn.primary').click(); }); await until(tv, () => party.online.length === 3); await tab.close(); await c.page.bringToFront(); await until(c, () => phone.view === 'pad' && phone.link.open && document.querySelector('#veil').hidden); await until(tv, () => party.online.length === 3);
      await ask(c, () => phone.link.receive({ t: 'replaced' })); await tap(c, 'Use this one', '.join .btn'); await until(c, () => phone.view === 'pad'); await until(tv, () => !party.paused && !party.counting);
      await c.page.tap('.strip .icon-btn'); await tap(c, 'Leave the game', 'dialog .btn'); await until(tv, () => party.players[2].auto && party.phones.people.length === 2); await until(c, () => document.querySelector('.join .colors')?.offsetParent);
      await b.page.tap('.strip .icon-btn'); await tap(b, 'Change name', 'dialog .btn'); await b.page.waitForSelector('dialog .write'); await ask(b, () => { document.querySelector('dialog .write').value = 'Samira'; document.querySelector('dialog input[value="teal"]').click(); }); await tap(b, 'Save', 'dialog .btn'); await until(tv, () => party.phones.people.some((p) => p.name === 'Samira' && p.color === 'teal')); await until(b, () => phone.view === 'pad');
      await ask(tv, () => party.phones.kick(party.phones.people[1].id)); await until(b, () => /removed/.test(document.querySelector('.say-error')?.textContent)); await tap(b, 'Join', '.join .btn'); await until(tv, () => !party.players[1].auto);
      // everybody leaves: back to the lobby instead of a game with nobody in it
      for (const p of [a, b]) { await p.page.tap('.strip .icon-btn'); await tap(p, 'Leave the game', 'dialog .btn'); } await phase(tv, 'lobby'); clean(o);
    } catch (e) { await caught(o, e); } finally { o.server.close(); await o.close(); } return 'lost: locked phones, server restart, second window, leaving, removing';
  },

  /* bad Wi-Fi and wild fingers: 80 to 200 ms late, connections cut at random, random taps everywhere */
  async rough() {
    const o = await openPhones(ID, 0, { options: { ...quick, 'example-phones:party': { options: { time: 20 } } } }), { tv } = o, target = +new URL(o.server.url).port, pipes = new Set(); let cuts = 0;
    const proxy = net.createServer((s) => { const d = net.connect(target, '127.0.0.1'); pipes.add(s); for (const [f, t] of [[s, d], [d, s]]) { let at = 0; f.on('data', (x) => { at = Math.max(at, Date.now() + 80 + Math.random() * 120); setTimeout(() => t.destroyed || t.write(x), at - Date.now()); }); f.on('close', () => { pipes.delete(s); setTimeout(() => t.destroy(), 200); }); f.on('error', () => {}); } }).listen(0, '127.0.0.1'); await wait(50);
    try {
      const code = await ask(tv, () => party.phones.code), phones = (o.phones = []);
      for (const [i, size] of ['phone', 'small', 'landscape'].entries()) { const p = await o.visit(`http://localhost:${proxy.address().port}/join/${code}`, size, true); await until(p, () => document.querySelector('.join .colors')?.offsetParent); await p.page.type('input[aria-label="Your name"]', 'P' + i); await p.page.tap('.join .btn.primary'); await until(p, () => phone.view); phones.push(p); }
      const end = Date.now() + 32000, seen = new Set(); let games = 0;
      const wild = async (p) => { const { width, height } = p.page.viewport(); while (Date.now() < end) { const x = Math.random() * width, y = 60 + Math.random() * (height - 62); try { const t = await p.page.touchscreen.touchStart(x, y); if (Math.random() < 0.5) await t.move(Math.random() * width, 60 + Math.random() * (height - 62)); await t.end(); if (Math.random() < 0.1) await p.page.keyboard.type('hi'); if (Math.random() < 0.05) await p.page.keyboard.press('Enter'); } catch { /* the page reloaded */ } await wait(Math.random() * 60); } };
      const cutter = async () => { while (Date.now() < end) { await wait(1500 + Math.random() * 1500); const l = [...pipes]; if (l.length) { l[Math.floor(Math.random() * l.length)].destroy(); cuts++; } } };
      const watcher = async () => { let was = ''; while (Date.now() < end) { const s = await ask(tv, () => party.phase + ':' + party.options.game); seen.add(s); if (s !== was && s.startsWith('play')) games++; was = s; if (s.startsWith('lobby') || s.startsWith('results')) await ask(tv, () => { if (Math.random() < 0.5) { party.options.game = Math.random() < 0.5 ? 'cards' : 'live'; party.command(party.phase === 'lobby' ? 'start' : 'again'); } }); if (s.startsWith('play') && Math.random() < 0.02) await ask(tv, () => party.end()); if (Math.random() < 0.05) await ask(tv, () => party.paused && party.command('without')); await wait(150); } };
      await Promise.all([...phones.map(wild), cutter(), watcher()]);
      for (const p of phones) { await p.page.keyboard.press('Escape'); await until(p, () => !phone.joined || (phone.link.open && document.querySelector('#veil').hidden)); } await wait(900); await agree(o); clean(o);
      assert(cuts > 5 && games > 0, `too quiet: ${cuts} cuts, ${games} games`);
      assert.equal(await ask(tv, () => [...party.phones.layers.values()].filter((l) => l.ask).length), await ask(tv, () => party.asks.size), 'a question was left behind');
      return `rough: ${cuts} cut connections, up to 200 ms late, ${games} games started, ${[...seen].join(' ')}`;
    } catch (e) { await caught(o, e); } finally { proxy.close(); pipes.forEach((s) => s.destroy()); await o.close(); }
  },
};

const wanted = process.argv.slice(2);
if (wanted.length === 1) {
  setTimeout(() => { console.error(wanted[0] + ': timed out'); process.exit(1); }, 90000).unref();
  parts[wanted[0]]().then((t) => { console.log('ok  ' + t); process.exit(0); }, (e) => { console.error(`FAILED ${wanted[0]}\n`, e); process.exit(1); });
} else (async () => {
  const list = wanted.length ? wanted : Object.keys(parts); let bad = 0;
  const worker = async () => { for (let p; (p = list.shift());) bad += (await new Promise((r) => spawn(process.execPath, [path.resolve(__filename), p], { stdio: 'inherit' }).on('close', r))) ? 1 : 0; };
  await Promise.all([worker(), worker()]); process.exit(bad ? 1 : 0); // two browsers at most: this Mac has 8 GB
})();
