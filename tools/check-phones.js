// node tools/check-phones.js snake-garden [seconds] [option=value ...] [mix=name]
// For games with phones as controllers: opens a TV and four phones, starts a game, reports problems and saves pictures. Seconds: how long to play before the pictures, default 6.
const fs = require('fs'), os = require('os'), path = require('path');
const { openPhones } = require('./browser.js');
const [id, ...rest] = process.argv.slice(2), root = path.resolve(__dirname, '..'), seconds = Number(rest.find((r) => /^\d+$/.test(r)) || 6), chosen = Object.fromEntries(rest.filter((r) => r.includes('=')).map((r) => r.split('=')));
if (!id) { console.error('usage: node tools/check-phones.js <game folder> [seconds] [option=value]'); process.exit(2); }
const problems = [], outDir = path.join(os.tmpdir(), 'cozy-check', id.replace(/\W+/g, '-')), wait = (ms) => new Promise((r) => setTimeout(r, ms)); fs.mkdirSync(outDir, { recursive: true });
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]));
for (const f of walk(path.join(root, id)).filter((f) => /\.(html|css|js|svg)$/.test(f))) fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => { if (/\bdices?\b|\bdie\b|[\u2680-\u2685]|\u{1F3B2}/iu.test(line)) problems.push(`mentions dice: ${path.relative(root, f)}:${i + 1}`); });

(async () => {
  const o = await openPhones(id, 4, { tvSize: 'tv', sizes: ['phone', 'small', 'landscape', 'tablet'] }), { tv, phones } = o, shot = (p, name) => p.page.screenshot({ path: `${outDir}/${name}.png` });
  const fits = async (name) => {
    for (const p of phones) { const bad = await p.page.evaluate(() => { const out = [...document.querySelectorAll('#screen *, .strip *')].filter((n) => n.offsetParent && !n.closest('.stick,.arrow,.hand,[aria-hidden]')).filter((n) => { const r = n.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1); }); const page = document.querySelector('.panel'); return [out[0]?.className ?? (out[0] && out[0].tagName), page && page.scrollHeight - page.clientHeight > 2 ? page.scrollHeight - page.clientHeight : 0]; }); if (bad[0]) problems.push(`${p.size}, ${name}: "${bad[0]}" is wider than the phone`); if (bad[1]) problems.push(`${p.size}, ${name}: the phone has to scroll by ${bad[1]}px`); }
  };
  const tvFits = async (name) => { const over = await tv.page.evaluate(() => { const c = document.querySelector('.party'), s = document.documentElement; return [s.scrollWidth - innerWidth, c && !c.hidden ? c.scrollHeight - c.clientHeight : 0]; }); if (over[0] > 0) problems.push(`TV, ${name}: wider than the screen`); if (over[1] > 2) problems.push(`TV, ${name}: has to scroll by ${over[1]}px`); };
  try {
    await tv.page.evaluate((c) => { Cozy.settings.sound = false; for (const [k, v] of Object.entries(c)) { const opt = (party.game.options || []).find((x) => x.id === k), pick = opt?.choices.find((x) => String(x.value) === v); const mod = party.modList.find((x) => x.id === k), to = mod?.choices.find((x) => String(x.value) === v); if (pick) party.setOption(k, pick.value); else if (to) party.setMod(k, to.value); else if (k === 'mix') party.command('mix-' + v); else console.error(`no option ${k}=${v}`); } if (party.game.computers) party.setBots(8); }, chosen);
    const SIZES = { tv: [1920, 1080], desktop: [1440, 900], laptop: [1280, 720] }, all = async (name) => { for (const [size, [width, height]] of Object.entries(SIZES)) { await tv.page.setViewport({ width, height, deviceScaleFactor: 1 }); await wait(250); await tvFits(`${size}, ${name}`); await shot(tv, `tv-${size}-${name}`); } };
    await wait(600); await all('lobby'); await fits('lobby'); await shot(phones[0], 'phone-lobby');
    if (await tv.page.evaluate(() => party.modList.length)) { // the modifications, on the TV and in the leader's hand
      await tv.page.evaluate(() => party.command('mods')); await wait(400); await all('mods'); await shot(phones[0], 'phone-mods'); for (const part of ['settings', 'extras']) { await tv.page.evaluate((x) => party.command('mods-' + x), part); await wait(400); await shot(phones[0], 'phone-mods-' + part); await tv.page.evaluate(() => party.command('mods-back')); } await tv.page.evaluate(() => party.command('mods-done')); await wait(200);
    }
    await tv.page.evaluate(() => party.command('start')); await tv.page.waitForFunction(() => party.phase === 'play' && !party.counting && party.now > 0, { timeout: 15000 }); await wait(seconds * 1000);
    await fits('play'); for (const p of phones) await shot(p, `${p.size}-play`); await tv.page.evaluate(() => party.pause('menu')); await wait(300); await all('paused'); await tv.page.evaluate(() => { document.querySelector('.party').style.visibility = 'hidden'; }); await all('play');
    for (const p of [tv, ...phones]) p.errors.forEach((e) => problems.push(`${p.size}: ${e}`));
  } finally { await o.close(); }
  console.log(problems.length ? 'PROBLEMS\n' + [...new Set(problems)].map((p) => '- ' + p).join('\n') : 'No problems found.'); console.log('Screenshots, look at them: ' + outDir); process.exit(problems.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
