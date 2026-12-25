// Test helper: real Chrome, driven by puppeteer-core. Usage is in ../CLAUDE.md.
const path = require('path');
const puppeteer = require('puppeteer-core');
const SIZES = { desktop: [1440, 900], laptop: [1280, 720], phone: [390, 844], small: [360, 640], tablet: [820, 1180] };
/** open('ludo/index.html', 'phone') resolves { page, browser, errors }. `errors` collects page errors and failed loads. Pass a browser from launch() to reuse it. */
exports.launch = () => puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
exports.SIZES = SIZES;
exports.open = async (file, size = 'desktop', shared) => {
  const browser = shared || (await exports.launch());
  const page = await (await browser.createBrowserContext()).newPage(), errors = [], [width, height] = SIZES[size];
  await page.setViewport({ width, height, deviceScaleFactor: size === 'desktop' || size === 'laptop' ? 1 : 2, hasTouch: width < 900, isMobile: width < 900 });
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); page.on('requestfailed', (r) => errors.push('failed: ' + r.url()));
  await page.goto(/^https?:/.test(file) ? file : 'file://' + path.resolve(__dirname, '..', file)); await page.evaluate(() => document.fonts.ready);
  return { page, browser, errors };
};

/**
 * Two people on two devices, through a private local server.
 *   const { host, guest, close } = await openOnline('ludo');   host and guest are { page, errors }
 * The host plays the first seat and the guest the second; other seats keep their default.
 */
exports.openOnline = async (id, sizes = ['laptop', 'phone'], db) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const server = await require('./serve.js').serve({ port: 0 }), browser = await exports.launch();
  const close = async () => { await browser.close(); server.close(); };
  try {
    const url = `${server.url}/${id}/index.html`, visit = async (address, size) => {
      const page = await (await browser.createBrowserContext()).newPage(), errors = [], [width, height] = SIZES[size];
      if (db) { await page.setRequestInterception(true); page.on('request', (r) => (r.url().endsWith('online-config.js') ? r.respond({ contentType: 'text/javascript', body: `window.COZY_DB=${JSON.stringify(db)}` }) : r.continue())); }
      await page.setViewport({ width, height, deviceScaleFactor: 1, hasTouch: width < 900, isMobile: width < 900 });
      page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await page.goto(address); return { page, errors };
    };
    const host = await visit(url, sizes[0]);
    await host.page.waitForSelector('dialog[open] input[value="online"]');
    await host.page.evaluate(() => document.querySelectorAll('dialog[open] .seat')[1].querySelector('input[value="online"]').click());
    await host.page.evaluate(() => document.querySelector('dialog[open] .btn.primary').click());
    const link = await (await host.page.waitForSelector('input.link')).evaluate((e) => e.value);
    await host.page.evaluate(() => document.querySelector('dialog[open] .btn.primary').click());
    const guest = await visit(link, sizes[1]);
    await guest.page.waitForSelector('dialog[open] .btn.primary'); await wait(200);
    await guest.page.evaluate(() => document.querySelector('dialog[open] .btn.primary').click()); await wait(400);
    return { host, guest, link, visit, close };
  } catch (e) { await close(); throw e; }
};

/**
 * A big screen and phones as controllers, for phone games.
 *   const { tv, phones, server, join, close } = await openPhones('snake-garden', 3);   tv and phones[i] are { page, errors }
 * phones[0] is the leader. join(name, size) adds another phone. TV sizes: 'tv' 'desktop' 'laptop'; phones: 'phone' 'small' 'landscape' 'tablet'.
 */
exports.openPhones = async (id, count = 2, { tvSize = 'laptop', sizes = ['phone', 'small', 'landscape'], options, port = 0 } = {}) => {
  const all = { ...SIZES, tv: [1920, 1080], landscape: [844, 390] }, NAMES = ['Mia', 'Sam', 'Noor', 'Leo', 'Ada', 'Max', 'Zoe', 'Ali'];
  const server = await require('./serve.js').serve({ port }), browser = await exports.launch(), close = async () => { await browser.close(); server.close(); };
  try {
    const visit = async (address, size, touch) => {
      const page = await (await browser.createBrowserContext()).newPage(), errors = [], [width, height] = all[size];
      await page.setViewport({ width, height, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch, isLandscape: width > height });
      page.on('pageerror', (e) => errors.push(e.message || String(e))); page.on('console', (m) => m.type() === 'error' && errors.push(m.text())); page.on('dialog', (d) => d.accept().catch(() => {}));
      if (!touch) await page.evaluateOnNewDocument((o) => { if (sessionStorage.seeded) return; sessionStorage.seeded = 1; for (const [k, v] of Object.entries(o || {})) localStorage.setItem('cozy:' + k, JSON.stringify(v)); }, options);
      await page.goto(address); await page.evaluate(() => document.fonts.ready); return { page, errors, size };
    };
    const tv = await visit(`${server.url}/${id}/index.html`, tvSize, false), phones = [];
    await tv.page.waitForFunction(() => window.party?.phones?.code, { timeout: 10000 });
    const join = async (name = NAMES[phones.length], size = sizes[phones.length % sizes.length]) => {
      const p = await visit(await tv.page.evaluate(() => party.phones.url), size, true);
      await p.page.waitForSelector('.join .colors', { visible: true }); await p.page.type('input[aria-label="Your name"]', name); await p.page.tap('.join .btn.primary');
      await p.page.waitForFunction(() => phone.joined && phone.view, { timeout: 5000 }); phones.push(p); return p;
    };
    for (let i = 0; i < count; i++) await join();
    return { tv, phones, server, browser, join, visit, close };
  } catch (e) { await close(); throw e; }
};
