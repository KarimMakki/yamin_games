// node tools/check.js ludo        opens a game at every screen size, reports problems, saves screenshots
const fs = require('fs'), os = require('os'), path = require('path');
const { open, launch, SIZES } = require('./browser.js');
const id = process.argv[2], root = path.resolve(__dirname, '..');
if (!id) { console.error('usage: node tools/check.js <game folder>'); process.exit(2); }
const problems = [], outDir = path.join(os.tmpdir(), 'cozy-check', id.replace(/\W+/g, '-'));
fs.mkdirSync(outDir, { recursive: true });

// the one hard rule: no dice in text, code or artwork
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]));
for (const f of walk(path.join(root, id)).filter((f) => /\.(html|css|js|svg)$/.test(f)))
  fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => { if (/\bdices?\b|\bdie\b|[\u2680-\u2685]|\u{1F3B2}/iu.test(line)) problems.push(`mentions dice: ${path.relative(root, f)}:${i + 1}`); });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await launch();
  try {
    await Promise.all(Object.keys(SIZES).map(async (size) => {
      const { page, errors } = await open(`${id}/index.html`, size, browser);
      await wait(600);
      // most players is the tightest layout; laptop keeps the game's default
      if (size !== 'laptop') await page.evaluate(() => { const c = document.querySelectorAll('dialog[open] [aria-label="Number of players"] input'); c[c.length - 1]?.click(); });
      await page.screenshot({ path: `${outDir}/${size}-setup.png` });
      await page.evaluate(() => [...document.querySelectorAll('dialog[open] .btn.primary')].at(-1)?.click());
      await wait(1500);
      await page.screenshot({ path: `${outDir}/${size}-play.png` });
      const [x, y] = await page.evaluate(() => [document.documentElement.scrollWidth - document.documentElement.clientWidth, document.documentElement.scrollHeight - innerHeight]);
      const wide = await page.evaluate((w) => [...document.querySelectorAll('.side *, .topbar *')].some((n) => n.getBoundingClientRect().right > w + 1), SIZES[size][0]);
      if (x > 0 || wide) problems.push(`${size}: something is wider than the screen`);
      if (y > 0) problems.push(`${size}: page scrolls by ${y}px during play`);
      errors.forEach((e) => problems.push(`${size}: ${e}`));
    }));
  } finally { await browser.close(); }
  console.log(problems.length ? 'PROBLEMS\n' + problems.map((p) => '- ' + p).join('\n') : 'No problems found.');
  console.log('Screenshots, look at them: ' + outDir);
  process.exit(problems.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
