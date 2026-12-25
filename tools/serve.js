// Serves the website and online rooms from this computer. No packages, no accounts.
//   node tools/serve.js          this computer only, http://localhost:8123
//   node tools/serve.js --wifi   everyone on the same Wi-Fi can join
// Phones as controllers connect here too, see phones.js.
// It answers like a Firebase Realtime Database with online/database.rules.json, so shared/online.js works with either.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SAVE = path.join(__dirname, '.rooms.json');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

/** Same decisions as online/database.rules.json. */
const allowed = (rooms, id, field, name, value) => {
  const room = Object.hasOwn(rooms, id) ? rooms[id] : null;
  if (!/^[a-z0-9]{12,40}$/.test(id) || typeof value !== 'string') return false;
  if (field === 'start') return !name && !room?.start && value.length < 8000;
  if (!room?.start) return false;
  if (field === 'log') return /^a[0-9]{5}$/.test(name) && room.log?.[name] === undefined && value.length < 4000;
  if (field === 'seats') return /^s[0-9]$/.test(name) && value.length < 40;
  if (field === 'next') return !name && !room.next && value.length < 40;
  return false;
};

/** This computer's address on the home network. Real network cards first; VPNs and virtual machines last. */
const lan = () => {
  const rank = ({ name, address: a }) => (/^(en|eth|wl)/.test(name) ? 0 : 4) + (/^192\.168\./.test(a) ? 0 : /^(10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a) ? 1 : /^169\.254\./.test(a) ? 3 : 2);
  return Object.entries(os.networkInterfaces()).flatMap(([name, list]) => list.filter((n) => n.family === 'IPv4' && !n.internal).map((n) => ({ name, address: n.address }))).sort((a, b) => rank(a) - rank(b))[0]?.address;
};

exports.serve = ({ port = 8123, wifi = false, keep = false, busy } = {}) => new Promise((resolve, reject) => {
  let rooms = {}, timer;
  if (keep) try { rooms = JSON.parse(fs.readFileSync(SAVE, 'utf8')); } catch { /* first run */ }
  const save = () => { if (keep) { clearTimeout(timer); timer = setTimeout(() => fs.writeFile(SAVE, JSON.stringify(rooms), () => {}), 500); } };
  const watchers = new Map(); // room id -> open event streams
  const send = (res, event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  const server = http.createServer((req, res) => {
    const reply = (code, body, type = 'application/json') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-cache' }); res.end(body); };
    let where; try { where = decodeURIComponent(req.url.split('?')[0]); } catch { return reply(400, 'Bad address'); }
    const db = /^\/db\/rooms\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?\.json$/.exec(where);
    if (db) {
      const [, id, field, name] = db;
      if (req.method === 'PUT') {
        let body = '';
        req.on('data', (c) => { body += c; if (body.length > 20000) req.destroy(); });
        req.on('end', () => {
          let value; try { value = JSON.parse(body); } catch { return reply(400, '{"error":"Invalid data"}'); }
          if (!allowed(rooms, id, field, name, value)) return reply(401, '{"error":"Permission denied"}');
          const room = (rooms[id] = rooms[id] || {});
          if (name) (room[field] = room[field] || {})[name] = value; else room[field] = value;
          for (const w of watchers.get(id) || []) send(w, 'put', { path: '/' + [field, name].filter(Boolean).join('/'), data: value });
          save(); reply(200, body);
        });
        return;
      }
      const room = Object.hasOwn(rooms, id) ? rooms[id] : null;
      if ((req.headers.accept || '').includes('text/event-stream')) {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
        send(res, 'put', { path: '/', data: room });
        if (!watchers.has(id)) watchers.set(id, new Set());
        watchers.get(id).add(res);
        const beat = setInterval(() => send(res, 'keep-alive', null), 25000).unref();
        res.on('close', () => { clearInterval(beat); watchers.get(id).delete(res); });
        return;
      }
      const value = field ? (name ? room?.[field]?.[name] : room?.[field]) : room;
      return reply(200, JSON.stringify(value ?? null));
    }
    const door = /^\/join(?:\/([a-z]{4}))?\/?$/i.exec(where); // the short address people type or scan
    if (door) { res.writeHead(302, { Location: '/phone/index.html' + (door[1] ? '#' + door[1].toUpperCase() : ''), 'Cache-Control': 'no-store' }); return res.end(); }
    if (where === '/shared/online-config.js') return reply(200, "window.COZY_DB = location.origin + '/db';", 'text/javascript');
    let file = path.join(ROOT, where);
    if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return reply(403, 'No');
    if (path.relative(ROOT, file).split(path.sep).some((p) => p.startsWith('.') && p.length > 1 || p === 'tools')) return reply(404, 'Not found', 'text/plain');
    if (where.endsWith('/')) file = path.join(file, 'index.html');
    fs.readFile(file, (e, data) => (e ? reply(404, 'Not found', 'text/plain') : reply(200, data, TYPES[path.extname(file)] || 'application/octet-stream')));
  });
  const base = () => { const ip = wifi && lan(); return `http://${ip || 'localhost'}:${server.address().port}`; };
  let phones = null;
  server.on('error', reject);
  server.listen(port, wifi ? '0.0.0.0' : '127.0.0.1', () => {
    try { phones = require('./phones.js').attach({ server, busy, address: () => ({ base: base(), wifi: wifi && !!lan() }) }); }
    catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; console.error('  Phones cannot join yet: run "npm install" inside the tools folder once.'); }
    resolve({ url: base(), phones, close: () => { phones?.close(); server.closeAllConnections(); server.close(); } });
  });
});

if (require.main === module) {
  const { execFile, spawn } = require('child_process'), open = (url) => process.argv.includes('--open') && execFile('open', [url]), wifi = process.argv.includes('--wifi');
  let awake = null; // while phones are connected nobody touches the computer, so keep its screen on
  const busy = (on) => { if (process.platform !== 'darwin') return; if (on && !awake) awake = spawn('caffeinate', ['-di', '-w', String(process.pid)], { stdio: 'ignore' }).on('error', () => {}); if (!on && awake) { awake.kill(); awake = null; } };
  exports.serve({ wifi, keep: true, busy }).then(({ url }) => {
    console.log(`\n  The Cozy Shelf is open at  ${url}\n\n  Keep this window open while you play. Close it to stop.\n`);
    open(url);
  }, (e) => {
    if (e.code !== 'EADDRINUSE') { console.error(e); process.exit(1); }
    console.error('\n  It is already running in another window. Opening that one.\n  If something looks out of date, close the other window first and try again.\n');
    open(`http://${(wifi && lan()) || 'localhost'}:8123`);
  });
}
