// node tools/phones-test.js : the room server on its own, with made-up phones. No browser. A few seconds.
const assert = require('assert'), http = require('http'), WebSocket = require('ws');
const { serve } = require(process.env.SERVE || './serve.js');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const client = (url, headers = {}) => new Promise((resolve, reject) => {
  const ws = new WebSocket(url.replace('http', 'ws') + '/phones', { headers }), got = [];
  const c = { ws, got, send: (m) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)), last: (t) => got.filter((m) => m.t === t).at(-1),
    async next(t, test = () => true) { for (let i = 0; i < 150; i++) { const k = got.findIndex((m) => m.t === t && test(m)); if (k >= 0) return got.splice(k, 1)[0]; await wait(10); } throw new Error(`no "${t}" arrived; have ${JSON.stringify(got).slice(0, 400)}`); } };
  ws.on('message', (d) => got.push(JSON.parse(d))); ws.on('open', () => resolve(c)); ws.on('error', reject);
});
const get = (url) => new Promise((r) => http.get(url, (res) => { res.resume(); r(res); }));
const key = 'k'.repeat(20), tok = (n) => 'token' + String(n).padStart(12, '0');
setTimeout(() => { console.error('Timed out'); process.exit(1); }, 40000).unref();

(async () => {
  const busy = []; let s = await serve({ port: 0, busy: (b) => busy.push(b) }); const { url } = s, port = Number(new URL(url).port);
  const newHost = async (m = {}) => { const h = await client(url); h.send({ t: 'host', key, title: 'Test', game: 'shared/example-phones', ...m }); h.room = await h.next('room'); return h; };
  const newPhone = async (code, n, m = {}) => { const p = await client(url); p.send({ t: 'join', code, token: tok(n), name: 'P' + n, ...m }); return p; };

  let h = await newHost(); const { code } = h.room; assert.match(code, /^[BCDFGHJKMNPRSTVWXZ]{4}$/); assert.equal(h.room.wifi, false);
  // the short address
  let r = await get(`${url}/join/${code.toLowerCase()}`); assert.equal(r.statusCode, 302); assert.equal(r.headers.location, '/phone/index.html#' + code);
  r = await get(`${url}/join`); assert.equal(r.headers.location, '/phone/index.html');
  for (const p of ['/tools/phones.js', '/join/../tools/serve.js', '/%2e%2e/etc/passwd']) assert.notEqual((await get(url + p)).statusCode, 200);

  // looking first, joining, taken colors and names
  const looker = await client(url); looker.send({ t: 'look', code: '' }); assert.equal((await looker.next('look')).code, code, 'the only open game needs no code');
  const a = await newPhone(code, 1, { name: '  Mia\u202e  Rose ', color: 'green' }); let me = (await a.next('joined')).me; assert.deepEqual([me.name, me.color], ['Mia Rose', 'green']);
  assert.equal((await a.next('host')).on, true); assert.deepEqual((await looker.next('look')).taken, ['green']);
  const b = await newPhone(code, 2, { name: 'mia rose', color: 'green' }), mb = (await b.next('joined')).me; assert.equal(mb.name, 'mia rose 2'); assert.notEqual(mb.color, 'green');
  assert.equal((await h.next('people', (m) => m.people.length === 2)).people[0].id, me.id);
  const long = await newPhone(code, 3, { name: '👩‍👩‍👧‍👦'.repeat(30), color: '__proto__' }), ml = (await long.next('joined')).me; assert([...ml.name].length <= 12); assert(ml.color.length < 10);
  long.send({ t: 'leave' }); await long.next('left'); await h.next('people', (m) => m.people.length === 2);

  // messages reach only whom they should
  h.send({ t: 'out', to: [me.id], d: { x: 1 } }); assert.deepEqual((await a.next('out')).d, { x: 1 }); await wait(50); assert(!b.last('out'));
  h.send({ t: 'out', d: { all: 1 } }); await a.next('out'); await b.next('out'); assert(!looker.last('out'));
  b.send({ t: 'in', d: { hi: 1 } }); assert.deepEqual(await h.next('in'), { t: 'in', from: mb.id, d: { hi: 1 } });
  b.send({ t: 'out', d: 'phones cannot pretend to be the screen' }); b.send({ t: 'kick', id: me.id }); b.send({ t: 'end' }); b.send({ t: 'host', code, key }); await wait(80); assert(!a.last('out') && !a.last('kicked') && !a.last('ended') && !h.last('moved'));
  b.send({ t: 'ping', n: 5, ms: 12.4 }); assert.equal((await b.next('pong')).n, 5); assert.equal((await h.next('ms')).ms, 12);

  // nonsense does no harm
  for (const junk of ['', '{', 'null', '[]', '5', '"x"', '{"t":"join"}', '{"t":"join","token":5}', '{"t":"in"}', '{"t":"look","code":{}}', '{"t":"host","key":[]}', '{"t":"__proto__"}']) { looker.send(junk); b.send(junk); }
  b.ws.send(Buffer.from([1, 2, 3])); await wait(50); b.send({ t: 'ping', n: 6 }); await b.next('pong');
  const big = await client(url); big.ws.on('error', () => {}); big.send('x'.repeat(300 * 1024)); await new Promise((r) => big.ws.on('close', r));

  // a phone drops and comes back as the same person, even while its old connection still seems open
  const a2 = await newPhone(code, 1, { name: 'Mia', color: 'green' }); const back = (await a2.next('joined')).me; assert.deepEqual([back.id, back.color], [me.id, 'green']); await a.next('replaced');
  a.ws.close(); await wait(80); assert.equal(s.phones.rooms.get(code).people.get(me.id).ws !== null, true, 'the old connection closing must not mark the new one offline');
  a2.ws.terminate(); assert.equal((await h.next('people', (m) => m.people.some((p) => !p.online))).people.find((p) => !p.online).id, me.id);
  const a3 = await newPhone(code, 1); await a3.next('joined');

  // the big screen reloads or goes to another game: the room stays
  h.ws.terminate(); assert.equal((await b.next('host', (m) => !m.on)).on, false);
  h = await newHost({ code, title: 'Next game' }); assert.equal(h.room.code, code); assert.equal(h.room.people.length, 2); assert.equal((await b.next('host', (m) => m.title === 'Next game')).on, true);
  // a second screen with the key takes over; one without the key gets its own room
  const h2 = await newHost({ code }); await h.next('moved'); h.send({ t: 'out', d: 'old' }); await wait(50); assert(!b.last('out')); h.ws.close(); await wait(50); assert(!b.got.some((m) => m.t === 'host' && !m.on)); h = h2;
  const thief = await newHost({ code, key: 'z'.repeat(20) }); assert.notEqual(thief.room.code, code); looker.send({ t: 'look', code: '' }); assert.equal((await looker.next('look', (m) => m.gone)).gone, true, 'two games open: a code is needed'); thief.send({ t: 'end' }); thief.ws.close();

  // eight at most; somebody long gone makes room
  const more = []; for (let i = 10; i < 16; i++) { const p = await newPhone(code, i); more.push([p, (await p.next('joined')).me]); }
  assert.equal(new Set([...s.phones.rooms.get(code).people.values()].map((p) => p.color)).size, 8, 'eight different colors');
  const ninth = await newPhone(code, 20); await ninth.next('full'); more[0][0].ws.terminate(); await wait(60);
  ninth.send({ t: 'join', code, token: tok(20) }); await ninth.next('full'); s.phones.rooms.get(code).people.get(more[0][1].id).seen -= 61e3;
  ninth.send({ t: 'join', code, token: tok(20) }); await ninth.next('joined');
  h.send({ t: 'kick', id: more[1][1].id }); await more[1][0].next('kicked');

  // other websites are refused, our own pages are not
  await assert.rejects(client(url, { Origin: 'http://evil.example' })); await assert.rejects(client(url, { Origin: 'null' })); (await client(url, { Origin: url })).ws.close();

  // the server restarts in the middle of a game: same code, same people
  s.close(); await wait(100); s = await serve({ port }); const early = await newPhone(code, 1); await early.next('gone');
  h = await newHost({ code }); assert.equal(h.room.code, code); early.send({ t: 'join', code, token: tok(1), name: 'Mia', color: 'green' }); assert.equal((await early.next('joined')).me.id, me.id);

  // a phone that goes silent without saying goodbye is noticed
  early.ws._socket.pause(); assert.equal((await (async () => { for (let i = 0; i < 12; i++) { const m = h.last('people'); if (m?.people[0]?.online === false) return m; await wait(1000); } })())?.people[0].online, false, 'silent phone never noticed');
  h.send({ t: 'end' }); await wait(50); assert.equal(s.phones.rooms.size, 0);
  assert.deepEqual(busy.slice(0, 1), [true]); assert.equal(busy.at(-1), false);
  s.close(); console.log('ok  room server'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
