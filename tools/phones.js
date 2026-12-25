// Phones as controllers: passes messages between one big screen (the "host" page) and up to 8 phones, over WebSockets.
// The game itself runs in the host page. This file only knows who is in which room; it never looks inside game messages.
// Used by serve.js. The page side is shared/link.js, shared/phones.js and phone/.
const crypto = require('crypto');
const LETTERS = 'BCDFGHJKMNPRSTVWXZ'; // no vowels, so codes never spell words; no letters that look like numbers
const COLORS = ['red', 'blue', 'yellow', 'green', 'purple', 'pink', 'charcoal', 'teal'];
const MAX_PEOPLE = 8, MAX_ROOMS = 40, TICK = 2000, MISSED = 3;
const FORGET_PERSON = 10 * 60e3, FORGET_ROOM = 30 * 60e3;

const text = (v, max) => (typeof v === 'string' ? [...v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim() : '');
const isCode = (v) => typeof v === 'string' && v.length === 4 && [...v].every((c) => LETTERS.includes(c));
const isSecret = (v) => typeof v === 'string' && /^[a-z0-9]{12,40}$/.test(v);

/** address() gives { base, wifi }. busy(true|false) says whether anybody is playing with a phone. */
exports.attach = ({ server, address, busy = () => {} }) => {
  const { WebSocketServer } = require('ws');
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024, perMessageDeflate: false });
  const rooms = new Map();
  let base = address().base, wasBusy = false;

  const send = (ws, msg) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); };
  const pub = (p) => ({ id: p.id, name: p.name, color: p.color, online: !!p.ws, ms: p.ms });
  const links = () => { const { base, wifi } = address(); return { base, wifi }; };
  const lookAt = (room) => ({ t: 'look', code: room.code, title: room.title, taken: [...room.people.values()].map((p) => p.color), full: room.people.size >= MAX_PEOPLE });
  const changed = (room) => {
    send(room.host, { t: 'people', people: [...room.people.values()].map(pub) });
    for (const ws of room.lookers) send(ws, lookAt(room));
    const now = [...rooms.values()].some((r) => [...r.people.values()].some((p) => p.ws));
    if (now !== wasBusy) busy((wasBusy = now));
  };
  const hostState = (room) => ({ t: 'host', on: !!room.host, title: room.title, game: room.game, custom: room.custom });
  const toPhones = (room, msg) => { for (const p of room.people.values()) send(p.ws, msg); };
  const detach = (ws, why) => { ws.role = null; if (why) send(ws, { t: why }); };

  /* ---------- the big screen ---------- */
  const host = (ws, m) => {
    if (!isSecret(m.key)) return;
    let room = isCode(m.code) ? rooms.get(m.code) : null;
    if (room && room.key !== m.key) room = null;
    if (!room) {
      if (rooms.size >= MAX_ROOMS) { const spare = [...rooms.values()].find((r) => !r.host); if (!spare) return send(ws, { t: 'busy' }); end(spare); }
      // a server that was restarted gets the same code back, so phones find their game again
      let code = isCode(m.code) && !rooms.has(m.code) ? m.code : null;
      while (!code || rooms.has(code)) code = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join('');
      room = { code, key: m.key, host: null, hostSeen: Date.now(), people: new Map(), lookers: new Set(), title: '', game: '', custom: false };
      rooms.set(code, room);
    }
    if (room.host && room.host !== ws) detach(room.host, 'moved');
    room.host = ws; ws.role = 'host'; ws.room = room;
    room.title = text(m.title, 40); room.game = /^[a-z0-9/-]{1,60}$/.test(m.game) ? m.game : ''; room.custom = m.custom === true;
    send(ws, { t: 'room', code: room.code, ...links(), people: [...room.people.values()].map(pub) });
    toPhones(room, hostState(room));
    for (const w of room.lookers) send(w, lookAt(room));
  };
  const end = (room) => {
    rooms.delete(room.code);
    toPhones(room, { t: 'ended' });
    for (const p of room.people.values()) if (p.ws) { p.ws.role = null; p.ws = null; }
    for (const w of room.lookers) { w.role = null; send(w, { t: 'look', code: room.code, gone: true }); }
  };

  /* ---------- a phone ---------- */
  const find = (code) => {
    if (isCode(code)) return rooms.get(code) || null;
    const open = [...rooms.values()].filter((r) => r.host); // no code typed: fine when only one game is open
    return !code && open.length === 1 ? open[0] : null;
  };
  const look = (ws, m) => {
    if (ws.role === 'phone') { const l = lookAt(ws.room); return send(ws, { ...l, taken: l.taken.filter((c) => c !== ws.person.color), full: false }); } // changing name or color
    ws.room?.lookers.delete(ws);
    const room = find(m.code);
    if (!room) { ws.role = null; ws.room = null; return send(ws, { t: 'look', code: isCode(m.code) ? m.code : '', gone: true }); }
    ws.role = 'look'; ws.room = room; room.lookers.add(ws); send(ws, lookAt(room));
  };
  const join = (ws, m) => {
    if (!isSecret(m.token)) return;
    const room = find(m.code);
    if (!room) return send(ws, { t: 'gone' });
    const id = crypto.createHash('sha256').update(m.token).digest('hex').slice(0, 10); // the same phone is always the same person
    let p = room.people.get(id);
    if (!p && room.people.size >= MAX_PEOPLE) {
      const lost = [...room.people.values()].find((x) => !x.ws && Date.now() - x.seen > 60e3); // somebody who has been gone for a while makes room
      if (!lost) return send(ws, { t: 'full' });
      room.people.delete(lost.id);
    }
    if (ws.role === 'phone' && (ws.room !== room || ws.person !== p)) drop(ws);
    const others = [...room.people.values()].filter((x) => x !== p), taken = new Set(others.map((x) => x.color));
    const color = COLORS.includes(m.color) && !taken.has(m.color) ? m.color : p && !taken.has(p.color) ? p.color : COLORS.find((c) => !taken.has(c));
    const wish = text(m.name, 12) || color[0].toUpperCase() + color.slice(1);
    let name = wish;
    for (let n = 2; others.some((x) => x.name.toLowerCase() === name.toLowerCase()); n++) name = `${[...wish].slice(0, 10).join('').trim()} ${n}`;
    if (!p) room.people.set(id, (p = { id, ms: null }));
    if (p.ws && p.ws !== ws) detach(p.ws, 'replaced');
    room.lookers.delete(ws); if (ws.room && ws.room !== room) ws.room.lookers.delete(ws);
    Object.assign(p, { name, color, ws, seen: Date.now() });
    Object.assign(ws, { role: 'phone', room, person: p });
    send(ws, { t: 'joined', code: room.code, me: { id, name, color } });
    send(ws, hostState(room));
    changed(room);
    send(room.host, { t: 'fresh', id }); // it shows nothing yet, whether it is new, back or reloaded
  };
  /** This connection stops being a phone. The person stays in the room, shown as offline. */
  const drop = (ws) => {
    const { person: p, room } = ws; ws.role = null; ws.person = null;
    if (p && p.ws === ws) { p.ws = null; p.seen = Date.now(); changed(room); }
  };
  const remove = (room, id, why) => {
    const p = room.people.get(id); if (!p) return;
    room.people.delete(id); if (p.ws) { const w = p.ws; p.ws = null; w.person = null; detach(w, why); }
    changed(room);
  };

  /* ---------- messages ---------- */
  const receive = (ws, m) => {
    if (m.t === 'ping') {
      send(ws, { t: 'pong', n: m.n });
      if (ws.role === 'phone' && Number.isFinite(m.ms)) { ws.person.ms = Math.round(Math.min(9999, Math.max(0, m.ms))); send(ws.room.host, { t: 'ms', id: ws.person.id, ms: ws.person.ms }); }
      return;
    }
    if (m.t === 'host' && (!ws.role || ws.role === 'host')) return host(ws, m);
    if (m.t === 'look') return ws.role !== 'host' && look(ws, m);
    if (m.t === 'join') return ws.role !== 'host' && join(ws, m);
    if (ws.role === 'phone') {
      if (m.t === 'in') send(ws.room.host, { t: 'in', from: ws.person.id, d: m.d });
      if (m.t === 'leave') remove(ws.room, ws.person.id, 'left');
    } else if (ws.role === 'host') {
      if (m.t === 'out') { const raw = { t: 'out', d: m.d }; if (Array.isArray(m.to)) m.to.forEach((id) => send(ws.room.people.get(id)?.ws, raw)); else toPhones(ws.room, raw); }
      if (m.t === 'kick') remove(ws.room, m.id, 'kicked');
      if (m.t === 'end') end(ws.room);
    }
  };
  const lost = (ws) => {
    if (ws.role === 'phone') drop(ws);
    if (ws.role === 'look') ws.room.lookers.delete(ws);
    if (ws.role === 'host' && ws.room.host === ws) { ws.room.host = null; ws.room.hostSeen = Date.now(); toPhones(ws.room, hostState(ws.room)); }
    ws.role = null;
  };
  wss.on('connection', (ws) => {
    ws.missed = 0;
    ws._socket?.setNoDelay(true);
    ws.on('pong', () => { ws.missed = 0; });
    ws.on('message', (data, binary) => {
      ws.missed = 0;
      if (binary) return;
      let m; try { m = JSON.parse(data); } catch { return; }
      if (m && typeof m === 'object') try { receive(ws, m); } catch (e) { console.error('phones:', e); }
    });
    ws.on('close', () => lost(ws));
    ws.on('error', () => ws.terminate());
  });

  // Counting missed answers, not seconds, so a computer that was asleep doesn't throw everybody out when it wakes up.
  const timer = setInterval(() => {
    for (const ws of wss.clients) { if (++ws.missed > MISSED) { ws.terminate(); continue; } ws.ping(); send(ws, { t: 'beat' }); }
    const now = Date.now(), here = address().base;
    if (here !== base) { base = here; for (const r of rooms.values()) send(r.host, { t: 'links', ...links() }); }
    for (const room of [...rooms.values()]) {
      for (const p of [...room.people.values()]) if (!p.ws && now - p.seen > FORGET_PERSON) remove(room, p.id);
      if (!room.host && now - room.hostSeen > FORGET_ROOM) end(room);
    }
  }, TICK);
  timer.unref();

  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    const refuse = () => { socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); };
    if (req.url.split('?')[0] !== '/phones') return refuse();
    // other websites must not be able to talk to this server through somebody's browser
    if (req.headers.origin) { let from; try { from = new URL(req.headers.origin).host; } catch { /* "null" */ } if (from !== req.headers.host) return refuse(); }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });
  return { rooms, close: () => { clearInterval(timer); for (const ws of wss.clients) ws.terminate(); wss.close(); if (wasBusy) busy((wasBusy = false)); } };
};
