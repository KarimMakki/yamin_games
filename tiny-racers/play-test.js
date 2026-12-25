// node tiny-racers/play-test.js [part ...]   real Chrome, a TV and real phones. Parts: cup2 cup8 lost controls speed. Everything runs one after the other, one browser at a time.
// The thumbs are moved by this script: it asks the TV where a driver would steer, then drags on the phone. laps shortens the races where the length does not matter.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { openPhones } = require('../tools/browser.js');
const ID = 'tiny-racers', OUT = path.join(os.tmpdir(), 'cozy-check', 'tiny-racers-play'), wait = (ms) => new Promise((r) => setTimeout(r, ms)); fs.mkdirSync(OUT, { recursive: true });
const on = (p, fn, ...a) => p.page.evaluate(fn, ...a), until = (p, fn, timeout = 20000, ...a) => p.page.waitForFunction(fn, { timeout, polling: 60 }, ...a), shot = (p, name) => p.page.screenshot({ path: `${OUT}/${name}.png` });
const tap = async (p, text, sel = '.choices .btn') => { await until(p, (t, s) => [...document.querySelectorAll(s)].some((b) => b.textContent.includes(t) && !b.disabled && b.offsetParent), 20000, text, sel); await wait(280); const [x, y] = await on(p, (t, s) => { const b = [...document.querySelectorAll(s)].find((n) => n.textContent.includes(t) && !n.disabled); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, text, sel); await p.page.touchscreen.tap(x, y); };
const middle = (p, sel) => on(p, (s) => { const n = document.querySelector(s); if (!n || !n.offsetParent) return null; const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; }, sel);
/** Lets the page see the running race, and a ghost driver for every phone that says where to steer. */
const spy = (tv) => on(tv, () => { const think = Scene.prototype.draw; Scene.prototype.draw = function (...a) { window.scene = this; return think.apply(this, a); }; const step = Racing.Race.prototype.step; window.steps = 0; window.wants = []; window.log = []; Racing.Race.prototype.step = function (dt, input) { const t0 = performance.now(); if (window.race !== this) { window.race = this; window.ghosts = this.cars.map(() => new Drivers.Driver('medium')); } step.call(this, dt, input); window.wants = this.cars.map((c, i) => ghosts[i].think(this, c, dt)); window.stepMs = Math.max(window.stepMs || 0, performance.now() - t0); steps++; for (const e of this.events) if (['lap', 'done', 'back', 'use'].includes(e.type)) log.push([e.type, e.car.i, +this.t.toFixed(2), e.car.lap]); }; });
/** One pair of thumbs: joystick or buttons, whatever the phone shows, plus the big button now and then. */
class Thumbs {
  constructor(p, seat) { this.p = p; this.seat = seat; this.finger = null; this.kind = ''; this.key = ''; }
  async off() { try { await this.finger?.end(); } catch { /* the page moved on */ } this.finger = null; this.key = ''; }
  async move(want, use) {
    const { page } = this.p; if (!want) return this.off(); const kind = await on(this.p, () => (phone.view !== 'pad' || !document.querySelector('#veil').hidden ? '' : document.querySelector('.stick') ? 'stick' : 'keys')); if (kind !== this.kind) { await this.off(); this.kind = kind; this.at = null; } if (!kind) return;
    if (kind === 'stick') { if (!this.finger) { this.at = await middle(this.p, '.zone.left'); if (!this.at) return; this.finger = await page.touchscreen.touchStart(this.at[0], this.at[1]); } await this.finger.move(this.at[0] + want.x * 75, this.at[1] + want.y * 75); }
    else { const key = want.turn > 0.14 ? 'right' : want.turn < -0.14 ? 'left' : ''; if (key !== this.key) { await this.off(); if (key) { const m = await middle(this.p, `[data-button=${key}]`); if (m) this.finger = await page.touchscreen.touchStart(m[0], m[1]); } this.key = key; } }
    if (use) { const m = await middle(this.p, '[data-button=item]'); if (m) { const t = await page.touchscreen.touchStart(m[0], m[1]); await t.end(); } }
  }
}
/** Drives all phones until `end` is true on the TV. Returns how often each phone moved. */
const drive = async (tv, phones, end, { each, limit = 200000 } = {}) => {
  const thumbs = phones.map((p, i) => new Thumbs(p, i)), t0 = Date.now(); let n = 0;
  for (;;) {
    const s = await on(tv, (f) => ({ end: (0, eval)(f)(), live: party.phase === 'play' && !party.paused && !party.counting, wants: (window.wants || []).map((w, i) => ({ x: w.x, y: w.y, use: w.use || (race.cars[i].item && Math.random() < 0.06), turn: Racing.angle(Math.atan2(w.y, w.x) - race.cars[i].h - race.cars[i].w * 0.12) })), seats: party.phones.people.map((x) => party.players.findIndex((y) => y.id === x.id)) }), `(${end})`);
    if (s.end) break; assert(Date.now() - t0 < limit, 'this takes too long'); n++; await Promise.all(thumbs.map((t, i) => t.move(s.live && s.seats[i] >= 0 ? s.wants[s.seats[i]] : null, s.live && s.wants[s.seats[i]]?.use).catch((e) => { if (!/Target closed|touch/i.test(e.message)) throw e; t.finger = null; }))); await each?.(s, n); await wait(20);
  }
  await Promise.all(thumbs.map((t) => t.off())); return { rounds: n, seconds: (Date.now() - t0) / 1000 };
};
const start = async (tv, set) => { await on(tv, (o) => { Object.assign(party.options, o); party.sync(); party.command('start'); }, set); await until(tv, () => party.phase === 'play'); };
const clean = (o) => { for (const [n, p] of [['TV', o.tv], ...o.phones.map((x, i) => ['phone ' + i, x])]) assert.deepEqual(p.errors.filter((e) => !/WebSocket|ERR_CONNECTION|ERR_INTERNET/.test(e)), [], n + ' errors'); };
const lapsRight = (tv, laps, count) => on(tv, (n, k) => { const bad = []; for (let i = 0; i < k; i++) { const mine = log.filter((e) => e[1] === i), l = mine.filter((e) => e[0] === 'lap').map((e) => e[3]); l.forEach((v, j) => { if (v !== j + 2) bad.push([i, l]); }); if (mine.some((e) => e[0] === 'done') && l.length !== n - 1) bad.push([i, 'finished after', l]); } log.length = 0; return bad; }, laps, count);
const quick = { settings: { sound: true, speed: 'cozy' } };

const parts = {
  /* a whole cup of three real races with two phones, one on each way of steering, then a rematch */
  async cup2() {
    const o = await openPhones(ID, 2, { options: quick }), { tv, phones } = o; try {
      await spy(tv); await start(tv, { races: 3, track: 'kitchen' }); await until(phones[0], () => /How do you want/.test(document.querySelector('.say')?.textContent)); await shot(tv, 'cup2-intro'); await tap(phones[0], 'Point'); await tap(phones[1], 'Classic'); const out = [];
      for (let r = 1; r <= 3; r++) {
        await until(tv, (n) => window.scene && !party.counting && window.race && race.t > 0 && race.t < 5 && window.seen !== race, 30000); await on(tv, () => { window.seen = race; }); let half = false; const d = await drive(tv, phones, () => race.over, { each: async () => { if (!half && (await on(tv, () => race.t > 35))) { half = true; await shot(tv, `cup2-race${r}`); await shot(phones[0], 'phone-point'); await shot(phones[1], 'phone-classic'); } } });
        const res = await on(tv, () => ({ track: race.track.id, end: race.t, res: race.result(), backs: race.cars.map((c) => c.backs) })); out.push(`${res.track}: ${res.res.map((x) => (x.time ? x.time.toFixed(1) : 'late')).join(' ')} s`); assert.deepEqual(await lapsRight(tv, 3, 2), [], 'laps'); assert(res.end < 125, 'the race takes too long'); assert(d.rounds > 60);
        await until(tv, () => document.querySelector('.boardbox'), 8000); await wait(900); await shot(tv, `cup2-board${r}`); if (r < 3) { await wait(600); await shot(phones[0], 'phone-board'); await tap(phones[0], 'Next race'); await tap(phones[1], 'Next race'); }
      }
      await until(tv, () => party.phase === 'results', 15000); await wait(1900); await shot(tv, 'cup2-results'); assert.match(await on(tv, () => document.querySelector('.results h2').textContent), /wins the cup/); await tap(phones[0], 'Play again'); await until(tv, () => party.phase === 'play' && party.round === 2 && race.t === 0 || (party.round === 2 && !party.counting && party.now > 6000), 20000); assert.equal(await on(tv, () => document.querySelectorAll('.race').length), 1, 'one race on the screen');
      await until(tv, () => window.race && race.t > 1 && race.t < 20, 20000); clean(o); return 'a cup of three with two phones and a rematch. ' + out.join('; ');
    } finally { await o.close(); }
  },
  /* eight phones: a cup, both ways of steering, and speed */
  async cup8() {
    const o = await openPhones(ID, 8, { tvSize: 'tv', options: quick }), { tv, phones } = o; try {
      await spy(tv); await start(tv, { races: 3, track: 'desk', laps: 1 }); await until(tv, () => party.phase === 'play'); await wait(800); await shot(tv, 'cup8-intro'); for (const [i, p] of phones.entries()) await tap(p, i % 2 ? 'Classic' : 'Point'); await until(tv, () => party.counting, 15000); await wait(900); await shot(tv, 'cup8-count'); const out = [];
      for (let r = 1; r <= 3; r++) {
        await until(tv, () => !party.counting && window.race && race.t > 0 && race.t < 6 && window.seen !== race, 30000); await on(tv, () => { window.seen = race; }); let a = false, b = false; await drive(tv, phones, () => race.over, { each: async () => { const t = await on(tv, () => [race.t, race.first]); if (!a && t[0] > 9) { a = true; await shot(tv, `cup8-race${r}`); } if (!b && t[1]) { b = true; await shot(tv, `cup8-finish${r}`); } } });
        assert.deepEqual(await lapsRight(tv, 1, 8), []); out.push(await on(tv, () => `${race.track.id}: all home after ${race.t.toFixed(1)} s, first ${race.first.toFixed(1)}`)); await until(tv, () => document.querySelector('.boardbox'), 8000); await wait(3800); await shot(tv, `cup8-board${r}`); if (r < 3) for (const p of phones) await tap(p, 'Next race');
      }
      await until(tv, () => party.phase === 'results', 15000); await wait(1900); await shot(tv, 'cup8-results'); await shot(phones[3], 'phone-results'); await tap(phones[0], 'Play again'); await until(tv, () => party.round === 2 && party.phase === 'play'); clean(o); return 'a cup with eight phones and a rematch. ' + out.join('; ');
    } finally { await o.close(); }
  },
  /* a phone locks and returns, another reloads, somebody pauses, somebody leaves for good */
  async lost() {
    const o = await openPhones(ID, 3, { options: quick }), { tv, phones } = o, [a, b, c] = phones; try {
      await spy(tv); await start(tv, { races: 1, track: 'bath' }); for (const p of phones) await tap(p, 'Point'); await until(tv, () => window.race && race.t > 3, 30000);
      const hide = (p, h) => on(p, (v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); }, h);
      await hide(b, true); await until(tv, () => party.paused?.late.length === 1, 8000); const t0 = await on(tv, () => race.t); await wait(500); assert.equal(await on(tv, () => race.t), t0, 'the race stands still'); await shot(tv, 'lost-pause'); await hide(b, false); await until(tv, () => !party.paused && !party.counting, 12000); await until(tv, (t) => race.t > t + 0.5, 8000, t0);
      // away for longer: the computer drives, and the phone gets its car back
      await hide(b, true); await until(tv, () => party.paused?.late.length === 1, 8000); await tap(a, 'Play on without'); await until(tv, () => !party.paused && !party.counting, 9000); const p0 = await on(tv, () => race.cars[1].P); await wait(5000); const p1 = await on(tv, () => [race.cars[1].P, party.players[1].auto, race.cars[1].human]); assert(p1[0] > p0 + 600 && p1[1] && !p1[2], 'the computer drives on: ' + p1); await shot(tv, 'lost-autopilot'); await hide(b, false); await until(tv, () => !party.players[1].auto, 8000); await until(b, () => phone.view === 'pad'); { const m = await middle(b, '.zone.left'), f = await b.page.touchscreen.touchStart(m[0], m[1]); await f.move(m[0] + 80, m[1]); await wait(150); assert(await on(tv, () => party.players[1].pad.x > 0.9), 'the thumb works again'); await f.end(); }
      await c.page.reload(); await until(tv, () => !party.paused && !party.counting && party.phones.people[2]?.online, 15000); await until(c, () => phone.view === 'pad');
      await a.page.tap('.strip .icon-btn'); await tap(a, 'Pause the game', 'dialog .btn'); await until(tv, () => party.paused); await tap(a, 'Continue'); await until(tv, () => !party.paused && !party.counting, 9000);
      await c.page.tap('.strip .icon-btn'); await tap(c, 'Leave the game', 'dialog .btn'); await until(tv, () => party.players[2].auto, 8000); await drive(tv, [a, b], () => race.over); await until(tv, () => party.phase === 'results', 12000); assert.equal(await on(tv, () => document.querySelectorAll('.places li').length), 3); await until(a, () => /win|place/.test(document.querySelector('.say')?.textContent)); await tap(a, 'Play again'); await until(tv, () => party.phase === 'play' && party.players.length === 2); clean(o); return 'locked, away, back, reloaded, paused and left';
    } finally { await o.close(); }
  },
  /* the controls themselves: honking, switching by holding, pickups, and driving the wrong way */
  async controls() {
    const o = await openPhones(ID, 2, { options: quick }), { tv, phones } = o, [a, b] = phones; try {
      await spy(tv); await start(tv, { races: 1, track: 'toys' }); for (const p of phones) await tap(p, 'Point'); await until(tv, () => party.counting > 0, 20000); await on(tv, () => { window.honks = 0; const h = Sounds.prototype.honk; Sounds.prototype.honk = function (...x) { honks++; return h.apply(this, x); }; }); await wait(300); { const m = await middle(a, '[data-button=item]'); await a.page.touchscreen.tap(m[0], m[1]); } await until(tv, () => honks === 1, 3000); await until(tv, () => window.race?.t > 1 && !party.counting, 12000);
      { const m = await middle(b, '[data-button=steer]'); await b.page.touchscreen.tap(m[0], m[1]); await wait(300); assert(await middle(b, '.stick'), 'a short tap does not switch'); const f = await b.page.touchscreen.touchStart(m[0], m[1]); await until(b, () => document.querySelector('[data-button=left]'), 4000); await f.end(); } await wait(200); await shot(b, 'phone-switched');
      { const m = await middle(b, '[data-button=right]'), f = await b.page.touchscreen.touchStart(m[0], m[1]); await wait(150); assert(await on(tv, () => party.players[1].pad.down('right') && race.cars[1].u > 0.9), 'the button steers'); await f.end(); }
      await on(tv, () => { race.cars[0].item = 'fizz'; }); await until(a, () => document.querySelector('[data-button=item]').textContent.includes('Fizz'), 3000); { const m = await middle(a, '[data-button=item]'); await a.page.touchscreen.tap(m[0], m[1]); } await until(tv, () => race.cars[0].boost > 0 && !race.cars[0].item, 2000);
      // somebody who drives backwards is turned around, and gains no lap
      const before = await on(tv, () => { const c = race.cars[0]; c.h += Math.PI; c.vx *= -1; c.vy *= -1; return [c.backs, c.P]; }), m = await middle(a, '.zone.left'), f = await a.page.touchscreen.touchStart(m[0], m[1]), t0 = Date.now(); let now; do { const q = await on(tv, () => { const c = race.cars[0], p = Tracks.point(race.track.main, c.s); return [-p.tx, -p.ty, c.backs, c.P]; }); await f.move(m[0] + q[0] * 80, m[1] + q[1] * 80); now = q; } while (now[2] === before[0] && Date.now() - t0 < 5000); await f.end(); assert(now[2] > before[0] && now[3] <= before[1] + 20, `turned around: ${before} then ${now}`);
      await on(tv, () => party.end()); await until(tv, () => party.phase === 'lobby'); assert.equal(await on(tv, () => document.querySelector('#stage').childElementCount), 0, 'the stage is empty again'); clean(o); return 'honk, switch, pickup, wrong way, ending early';
    } finally { await o.close(); }
  },
  /* eight cars on every track at 1080p: one step and one picture must stay far below 8 ms */
  async speed() {
    const o = await openPhones(ID, 1, { tvSize: 'tv', options: quick }), { tv } = o; try {
      const out = await on(tv, async () => { const cols = Object.keys(Cozy.COLORS), pl = cols.map((c, i) => ({ name: 'Player ' + i, color: c, hex: Cozy.COLORS[c].hex })), out = []; for (const { id } of Tracks.list) { const run = new Racing.Race({ track: id, count: 8 }), ds = pl.map(() => new Drivers.Driver('hard')), s = new Scene(document.getElementById('stage'), run, pl), a = [], b = []; s.fit(); for (let i = 0; i < 1500; i++) { let t = performance.now(); run.step(1 / 60, run.cars.map((c, k) => ds[k].think(run, c, 1 / 60))); run.events.forEach((e) => s.event(e)); s.step(1 / 60, 1 / 60); a.push(performance.now() - t); if (i % 3 === 0) { t = performance.now(); s.draw(1, { order: run.order() }); b.push(performance.now() - t); } if (i % 60 === 0) await new Promise(requestAnimationFrame); } s.remove(); const top = (l) => l.sort((x, y) => x - y)[Math.floor(l.length * 0.99)]; out.push([id, top(a), top(b)]); } return out; });
      for (const [id, a, b] of out) assert(a < 8 && b < 8, `${id}: step ${a}, draw ${b}`); clean(o); return 'slowest 1% of steps and pictures in ms: ' + out.map(([id, a, b]) => `${id} ${a.toFixed(1)}/${b.toFixed(1)}`).join(', ');
    } finally { await o.close(); }
  },
};
(async () => { const want = process.argv.slice(2); for (const name of want.length ? want : Object.keys(parts)) { const t = Date.now(); console.log(`${name}: ${await parts[name]()} (${Math.round((Date.now() - t) / 1000)} s)`); } console.log('Screenshots: ' + OUT); process.exit(0); })().catch((e) => { console.error(e); process.exit(1); });
