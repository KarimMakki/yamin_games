// node shared/example/test.js : the engine's own check, in a real browser: local play, saving, and two devices online.
const assert = require('assert');
const { playout, players } = require('../../tools/playout.js'), { open, openOnline } = require('../../tools/browser.js'), rules = require('./rules.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const quick = (p) => p.page.evaluate(() => { Cozy.settings.speed = 'quick'; Cozy.settings.sound = false; });
const press = (p) => p.page.evaluate(() => { window.auto = setInterval(() => document.querySelector('.wheel:not(:disabled)')?.click(), 40); });
const rest = (p) => p.page.evaluate(() => clearInterval(window.auto));
const log = (p) => p.page.evaluate(() => JSON.stringify(match.states.at(-1)) + match.done);
const won = (p) => p.page.waitForFunction(() => /wins/.test(document.querySelector('dialog[open] h2')?.textContent || ''), { timeout: 30000 });
const click = (p, text) => p.page.evaluate((t) => [...document.querySelectorAll('dialog[open] .btn')].find((b) => b.textContent.includes(t)).click(), text);

const local = async () => {
  const p = await open('shared/example/index.html', 'phone');
  try {
    await quick(p); await p.page.waitForSelector('dialog[open]'); await click(p, 'Start game'); await press(p);
    await p.page.waitForFunction(() => match.done >= 3); await rest(p); await wait(1500);
    const moves = () => p.page.evaluate(() => JSON.stringify(match.log)), before = await moves(); await p.page.reload(); await p.page.waitForSelector('dialog[open]'); await click(p, 'Continue'); await wait(100);
    assert((await moves()).startsWith(before.slice(0, -1)) && before.length > 40, 'continued game differs');
    await quick(p); await press(p); await won(p); await click(p, 'Play again'); await p.page.waitForFunction(() => match.done >= 1 && match.setup.round === 1);
    assert.deepEqual(p.errors, []);
  } finally { await p.browser.close(); }
  return 'local play, continue after reload, play again';
};
const online = async (db) => {
  const { host, guest, link, visit, close } = await openOnline('shared/example', undefined, db);
  try {
    await quick(host); await quick(guest); await press(host); await press(guest);
    await host.page.waitForFunction(() => match.done >= 2);
    await guest.page.reload(); await guest.page.waitForFunction(() => window.match?.done >= 2); await quick(guest); await press(guest); // comes back into the same seat
    await Promise.all([won(host), won(guest)]); assert.equal(await log(host), await log(guest), 'devices disagree');
    await click(guest, 'Play again'); // the other device follows by itself
    await host.page.waitForFunction((l) => location.href !== l && match.setup.round === 1 && match.done >= 1, {}, link);
    await guest.page.waitForFunction(() => match.setup.round === 1 && match.done >= 1);
    assert.equal(await host.page.evaluate(() => match.room.id), await guest.page.evaluate(() => match.room.id));
    await rest(host); await rest(guest); await guest.page.close();
    // the friend left: hand the seat to the computer
    await host.page.evaluate(() => { match.invite(); }); await host.page.evaluate(() => document.querySelector('dialog[open] input[value="true"]').click()); await click(host, 'Done');
    await press(host); await won(host);
    assert.deepEqual([...host.errors, ...guest.errors], []);
    // both writing the same move: exactly one wins
    const r = await host.page.evaluate(async () => { const { room } = match, n = room.length; return Promise.all([room.put('log/a' + String(n).padStart(5, '0'), '1'), room.put('log/a' + String(n).padStart(5, '0'), '2')]); });
    assert.deepEqual(r.sort(), [false, true]);
  } finally { await close(); }
  return `two devices online${db ? ' (Firebase test database)' : ''}`;
};
setTimeout(() => { console.error('Timed out'); process.exit(1); }, 60000).unref();
(async () => {
  for (let seed = 0; seed < 200; seed++) await playout({ rules, setup: { players: players(3) }, seed, choose: () => ({ type: 'spin', value: 1 + (seed * 7 + 3) % 6 }) });
  console.log((await Promise.all([local(), online(process.env.COZY_TEST_DB)])).map((t) => 'ok  ' + t).join('\n'));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
