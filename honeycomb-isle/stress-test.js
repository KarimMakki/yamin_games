// node honeycomb-isle/stress-test.js [rounds] [seed]     two devices on a bad connection: nobody may ever get stuck.
// A proxy between the devices and the room delays everything, loses replies, and cuts the live stream; the robots tap twice, open popups and reload mid-turn.
const assert = require('assert'), http = require('http'), { launch, SIZES } = require('../tools/browser.js'), { serve } = require('../tools/serve.js'), { robot, FAST, dialog, state } = require('./play-test.js');
const { rng } = require('../shared/core.js'), wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Forwards to the real server, badly. net can be changed while it runs. */
const badProxy = (target, net, random) => new Promise((ready) => {
  const streams = new Set(), port = Number(new URL(target).port);
  const server = http.createServer((req, res) => {
    const db = req.url.startsWith('/db/'), live = (req.headers.accept || '').includes('text/event-stream'), lag = () => (db ? net.lag * (0.4 + random() * 1.6) : 0), chunks = [];
    req.on('data', (c) => chunks.push(c)); req.on('end', () => setTimeout(() => {
      const up = http.request({ host: '127.0.0.1', port, path: req.url, method: req.method, headers: req.headers }, (r) => {
        if (live) { // keep the order of events, each a little late
          res.writeHead(r.statusCode, r.headers); streams.add(res); let queue = Promise.resolve();
          r.on('data', (c) => { queue = queue.then(() => wait(lag())).then(() => { if (!res.destroyed) res.write(c); }); }); res.on('close', () => { streams.delete(res); up.destroy(); }); return;
        }
        const body = []; r.on('data', (c) => body.push(c)); r.on('end', () => setTimeout(() => {
          if (db && req.method === 'PUT' && random() < net.lose) { net.lost++; return res.destroy(); } // stored, but the answer never arrives
          res.writeHead(r.statusCode, r.headers); res.end(Buffer.concat(body));
        }, lag()));
      });
      up.on('error', () => res.destroy()); up.end(Buffer.concat(chunks));
    }, lag()));
  });
  server.listen(0, '127.0.0.1', () => ready({ url: `http://localhost:${server.address().port}`, cut: () => { net.cuts++; streams.forEach((s) => s.destroy()); }, close: () => { server.closeAllConnections(); server.close(); } }));
});

const round = async (browser, seed, lag) => {
  const random = rng(seed), net = { lag: 0, lose: 0, lost: 0, cuts: 0 }, server = await serve({ port: 0 }), proxy = await badProxy(server.url, net, random), open = [];
  const visit = async (url, size) => {
    const context = await browser.createBrowserContext(), page = await context.newPage(), errors = [], [width, height] = SIZES[size]; open.push(context);
    await page.setViewport({ width, height, deviceScaleFactor: 1, hasTouch: width < 900, isMobile: width < 900 }); page.on('pageerror', (e) => errors.push(e.message)); page.on('console', async (m) => { if (m.type() !== 'error' || /Failed to load resource|ERR_/.test(m.text())) return; const parts = await Promise.all(m.args().map((x) => x.evaluate((v) => (v instanceof Error ? v.message : typeof v === 'string' ? v : JSON.stringify(v))).catch(() => '?'))); errors.push(parts.join(' ')); });
    await page.goto(url); return { page, errors };
  };
  let timer, pages = [];
  const look = () => Promise.all(pages.map((p) => p.page.evaluate(() => JSON.stringify({ phase: match.state.phase, seat: match.state.seat, turn: match.state.turn, done: match.done, count: match.count(), round: match.setup.round, view: document.getElementById('panel').dataset.view, status: document.getElementById('status').textContent, dialogs: [...document.querySelectorAll('dialog[open] h2')].map((h) => h.textContent), toast: document.querySelector('.toast')?.textContent })).catch((e) => 'page gone: ' + e.message)));
  try {
    const host = await visit(`${proxy.url}/honeycomb-isle/index.html`, 'laptop'); await host.page.waitForSelector('dialog[open] input[value="online"]');
    await host.page.evaluate(() => { const d = document.querySelector('dialog[open]'); d.querySelectorAll('.seat')[1].querySelector('input[value="online"]').click(); [...d.querySelectorAll('input[value="8"]')].at(-1).click(); d.querySelector('.btn.primary').click(); });
    const link = await (await host.page.waitForSelector('input.link')).evaluate((e) => e.value); await host.page.evaluate(() => document.querySelector('dialog[open] .btn.primary').click());
    const guest = await visit(link, 'phone'); await guest.page.waitForSelector('dialog[open] .btn.primary'); await wait(200); await guest.page.evaluate(() => document.querySelector('dialog[open] .btn.primary').click()); await wait(300);
    await host.page.evaluate(FAST); await guest.page.evaluate(FAST); Object.assign(net, { lag, lose: lag ? 0.06 : 0 });
    timer = setInterval(() => { if (random() < 0.4 && !process.env.NOCUT) proxy.cut(); }, Math.max(1500, lag * 16));
    const play = (p, tag, touch) => robot(p, { touch, tag, rude: process.env.GENTLE ? undefined : random });
    pages = [host, guest]; let games = [play(host, 'host', false), play(guest, 'guest', true)]; games.forEach((g) => g.catch(() => {}));
    let over = false; const watch = (async () => { // stuck means: no new move for 40 seconds. Slow is fine.
      for (let last = -1, since = Date.now(); !over; await wait(1000)) { const n = await host.page.evaluate(() => match.count()).catch(() => last); if (n !== last) { last = n; since = Date.now(); } if (Date.now() - since > 40000) throw new Error('stuck: no move for 40 seconds'); }
    })();
    try { await Promise.race([Promise.all(games), watch]); } finally { over = true; } clearInterval(timer); net.lose = 0;
    await Promise.all([dialog(host, 'win'), dialog(guest, 'win')]); assert.equal(await state(host), await state(guest), 'devices disagree'); for (const p of [host, guest]) assert.equal(await p.page.evaluate(() => window.stale || 0), 0, 'a popup stayed open after the game moved on'); assert.deepEqual([...host.errors, ...guest.errors], []);
    console.log(`ok  seed ${seed}, about ${lag * 2} ms round trip: ${await host.page.evaluate(() => match.done)} moves, ${net.lost} replies lost, stream cut ${net.cuts} times`);
  } catch (e) { e.message += '\n   host  ' + (await look()).join('\n   guest ') + '\n   ' + pages.flatMap((p) => p.errors).join(' | '); throw e;
  } finally { clearInterval(timer); for (const c of open) await c.close().catch(() => {}); proxy.close(); server.close(); }
};
(async () => {
  const [, , rounds = '2', first = '1'] = process.argv, browser = await launch(); let failed = 0;
  try { for (let i = 0; i < +rounds; i++) { const seed = +first + i; try { await round(browser, seed, [40, 150, 15, 300][i % 4]); } catch (e) { failed++; console.error(`FAILED seed ${seed}: ${String(e.message).slice(0, 1800)}`); } } } finally { await browser.close(); }
  process.exit(failed ? 1 : 0);
})();
