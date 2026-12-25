/* One round on the market square. Pure: no screen, no clock, no luck of its own.
   s.crowd holds every villager, all of them the same kind of plain object: nothing in there says who is a player. Only s.seats knows that.
   Players and computer villagers steer through the very same drive(): same speed, same turns, same smallest step. */
(function (root) {
  'use strict';
  const hyp = (a, b) => Math.sqrt(a * a + b * b); // Math.hypot is slow
  const node = typeof module !== 'undefined', sq = node ? require('./square.js') : root.Crowd.square, { Brain } = node ? require('./npc.js') : root.Crowd, core = node ? require('../shared/core.js') : root.Cozy, { PLACES, clamp } = sq;
  const SPEED = 122, HURRY = 1.42, TURN = 9.5, NOTCH = Math.PI / 8, MIN_WALK = 0.28, MIN_STAND = 0.16, REACH = 66, ROOM = 31, SHOWN = 5, WINDOW = 28, ENOUGH = 4, LOOKS = 15;
  const FLAP = { reach: 125, rest: 5 }, CRUMBS = 4, MAX_CRUMBS = 2, DANCE = { steps: 8, lead: 2.4, first: 1.1 }, RAIN = { lead: 2, len: 15 };
  const EASY = { safe: 30, act: 0.7, shown: 3.5, beat: 1.75, wrong: 0 }, NORMAL = { safe: 20, act: 1, shown: SHOWN, beat: 1.3, wrong: -1 };
  /** A catch is worth more in a small group, where there is less to catch. */
  const catchWorth = (players) => (players <= 4 ? 4 : 3);
  const diff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

  const create = ({ players, crowd = 60, length = 180, easy = false, seed = 1, last = [] }) => {
    const random = core.rng(seed), n = Math.max(crowd, players + 10), kind = easy ? EASY : NORMAL, spots = [];
    while (spots.length < n) { let best = null, far = -1; for (let k = 0; k < 7; k++) { const p = sq.anywhere(random), d = Math.min(400, ...spots.map((o) => hyp(o[0] - p[0], o[1] - p[1]))); if (d > far) { far = d; best = p; } } spots.push(best); }
    const looks = core.shuffle(Array.from({ length: n }, (_, i) => i % LOOKS), random);
    const s = {
      t: 0, len: length, safe: kind.safe, easy, kind, players, over: null, jolts: 0, random, news: [], log: [], stars: [], pending: [], crumbs: [], crumbAt: 0, shown: [], event: null, plan: [], events: 0, slips: [],
      crowd: spots.map(([x, y], i) => ({ x, y, look: looks[i], dir: random() * Math.PI * 2, sp: 0, want: null, held: 1, turned: 0, gait: 0, still: 0.5, act: null, did: 0, again: 0, at: -1, carry: null, carryT: 0, flee: 0, fleeDir: 0, hop: 0, step: null, stepT: 0, push: null, next: null, ax: 0, ay: 0, lag: 0, with: -1, gone: false })),
      seats: [], brains: [],
    };
    const who = core.shuffle(Array.from({ length: n }, (_, i) => i), random).slice(0, players);
    s.seats = who.map((i) => ({ i, alive: true, tasks: core.shuffle(PLACES.map((_, k) => k), random).slice(0, 3).map((place) => ({ place, done: false })), cool: 0, wrong: 0, catches: [], caughtBy: null, caughtAt: 0, shown: 0, look: null, aim: null, aims: [], aimN: 0, bird: null }));
    s.brains = s.crowd.map((_, i) => new Brain(core.rng((seed * 7919 + i * 104729 + 13) >>> 0)));
    // two or three surprises, rain and music in turn
    const count = length < 150 ? 2 : length < 230 ? 2 : 3, room = length - kind.safe - 30, first = random() < 0.5; for (let k = 0; k < count; k++) s.plan.push({ type: (k % 2 === 0) === first ? 'rain' : 'dance', at: kind.safe + 14 + (room / count) * (k + random() * 0.55) });
    return s;
  };

  /** Only a joystick comes in. Everybody on the square goes through here. */
  const drive = (s, b, x, y, dt) => {
    let want = null; const m = hyp(x, y), free = !(s.event?.type === 'dance' && s.event.on && s.event.t > b.lag);
    if (b.flee > 0) { b.flee -= dt; want = b.fleeDir; } else if (free && m > (b.want === null ? 0.3 : 0.18)) { const a = Math.atan2(y, x) / NOTCH; want = b.want !== null && Math.abs(diff(a * NOTCH, b.want * NOTCH)) < NOTCH * 0.82 ? b.want : (Math.round(a) + 16) % 16; }
    b.held += dt; b.turned += dt;
    if (want === null) { if (b.want !== null && b.held >= MIN_WALK) { b.want = null; b.held = 0; } }
    else if (b.want === null) { if (b.held >= MIN_STAND || b.flee > 0) { b.want = want; b.held = 0; b.turned = 0; } }
    else if (want !== b.want && b.turned > (Math.abs(diff(want * NOTCH, b.want * NOTCH)) > NOTCH * 1.5 ? 0.13 : 0.26)) { b.want = want; b.turned = 0; }
    const top = SPEED * (s.event?.type === 'rain' && s.event.on ? HURRY : 1) * (b.flee > 0 ? 1.25 : 1); let go = 0;
    if (b.want !== null) { const d = diff(b.want * NOTCH, b.dir); b.dir += clamp(d, -TURN * dt, TURN * dt); go = Math.abs(d) > 1.5 ? 0.12 : Math.cos(d); }
    b.sp += (go * top - b.sp) * (1 - Math.exp(-dt * 13)); if (go === 0 && b.sp < 3) b.sp = 0;
    b.x += Math.cos(b.dir) * b.sp * dt; b.y += Math.sin(b.dir) * b.sp * dt; if (b.hop > 0) b.hop = Math.max(0, b.hop - dt);
  };
  /** Feet need room. Whoever walks goes around whoever stands, everybody to the same side. */
  const crowding = (s, dt) => {
    const c = s.crowd, n = c.length;
    for (let i = 0; i < n; i++) { const a = c[i]; if (a.gone) continue; for (let j = i + 1; j < n; j++) { const b = c[j]; if (b.gone) continue; const dx = b.x - a.x; if (dx > ROOM || dx < -ROOM) continue; const dy = b.y - a.y, d = hyp(dx, dy); if (d >= ROOM) continue; const k = d < 0.01 ? 1 : (ROOM - d) * Math.min(1, dt * 9), ma = a.want === null, mb = b.want === null, wa = ma === mb ? 0.5 : ma ? 0.06 : 0.94, wb = 1 - wa, nx = d < 0.01 ? 1 : dx / d, ny = d < 0.01 ? 0 : dy / d, turn = a.want !== null || b.want !== null ? 0.45 : 0; a.x -= (nx - ny * turn) * k * wa; a.y -= (ny + nx * turn) * k * wa; b.x += (nx - ny * turn) * k * wb; b.y += (ny + nx * turn) * k * wb; } }
    for (const b of c) if (!b.gone) { const x = b.x, y = b.y; sq.settle(b); if (b.sp > 0) b.gait += (b.sp * dt) / 14.5; if (hyp(b.x - x, b.y - y) > b.sp * dt * 0.8 && b.sp > 30) b.sp *= 0.9; }
  };
  const face = (b, x, y, dt) => { b.dir += clamp(diff(Math.atan2(y - b.y, x - b.x), b.dir), -6 * dt, 6 * dt); };
  /** Whoever stands still at a place does what people do there. */
  const doing = (s, dt) => {
    const c = s.crowd, use = PLACES.map(() => 0); for (const b of c) if (!b.gone && b.act) use[b.act.place]++;
    c.forEach((b, i) => {
      if (b.gone) return; if (b.carry && (b.carryT -= dt) <= 0) b.carry = null; b.again = Math.max(0, b.again - dt);
      b.still = b.want === null && b.flee <= 0 && b.sp < 20 ? b.still + dt : 0; const dancing = s.event?.type === 'dance' && s.event.on;
      if (b.act && (!b.still || dancing || !sq.inZone(PLACES[b.act.place], b.x, b.y))) { use[b.act.place]--; b.act = null; } if (dancing) { b.with = -1; face(b, b.x, b.y + 50, dt); return; }
      if (b.act) { const p = PLACES[b.act.place]; b.act.t += dt; face(b, ...p.face, dt); b.with = -1; if (b.act.t >= p.time * s.kind.act) { use[b.act.place]--; s.log.push({ place: b.act.place, i, t: s.t }); s.news.push({ type: 'did', place: b.act.place, i }); b.did++; b.again = 3.2; b.at = b.act.place; b.act = null; if (p.carry) { b.carry = p.carry; b.carryT = 16; } finished(s, i, b.at); } return; }
      if (b.still > 0.42) { const at = sq.placeAt(b.x, b.y); if (at >= 0 && use[at] < PLACES[at].cap && (b.again <= 0 || b.at !== at)) { b.act = { place: at, t: 0 }; use[at]++; b.with = -1; return; } }
      if (b.still > 0.7) { if ((Math.floor(s.t * 60) + i) % 12 === 0) { let best = 58, w = -1; c.forEach((o, j) => { if (j !== i && !o.gone && o.still > 0.7 && !o.act) { const d = hyp(o.x - b.x, o.y - b.y); if (d < best) { best = d; w = j; } } }); b.with = w; } if (b.with >= 0) face(b, c[b.with].x, c[b.with].y, dt); } else b.with = -1;
    });
  };
  /** A secret task may be done now. The square hears about it later, and only when enough others did the same. */
  const finished = (s, i, place) => {
    const seat = s.seats.find((p) => p.alive && p.i === i); if (!seat) return; const task = seat.tasks.find((k) => !k.done && k.place === place); if (!task) return;
    task.done = true; task.t = s.t; s.pending.push({ place, i, at: s.t + 3 + s.random() * 4, until: s.t + 20 });
  };
  const candidates = (s, place) => new Set(s.log.filter((l) => l.place === place && s.t - l.t < WINDOW && !s.crowd[l.i].gone).map((l) => l.i));
  const stars = (s) => { s.log = s.log.filter((l) => s.t - l.t < WINDOW + 4); s.pending = s.pending.filter((p) => { if (s.t < p.at) return true; const who = candidates(s, p.place); if (who.size >= ENOUGH) { star(s, p.place, who.size); return false; } if (s.t < p.until) return true; star(s, -1, 0); return false; }); s.stars = s.stars.filter((x) => s.t - x.t < 5); };
  const star = (s, place, among) => { s.stars.push({ place, t: s.t }); s.news.push({ type: 'star', place, among }); };

  /* ---------- catching ---------- */
  const aimFor = (s, p) => {
    const me = s.crowd[p.i]; let best = null, top = 1e9; if (s.t < s.safe) return null;
    s.crowd.forEach((b, j) => { if (j === p.i || b.gone) return; const dx = b.x - me.x, dy = b.y - me.y, d = hyp(dx, dy); if (d > REACH) return; const v = d * (1 + 0.75 * (p.look === null ? 0 : 1 - Math.cos(diff(Math.atan2(dy, dx), p.look)))) - (p.aim?.j === j ? 13 : 0); if (v < top) { top = v; best = j; } });
    return best;
  };
  const aiming = (s) => { for (const p of s.seats) { if (!p.alive) continue; const j = aimFor(s, p); if (j !== (p.aim ? p.aim.j : null)) { p.aim = j === null ? null : { j, n: ++p.aimN }; if (p.aim) { p.aims.unshift({ ...p.aim, t: s.t }); p.aims.length = Math.min(p.aims.length, 6); } } } };
  /** n is the number of the villager that was on the phone when the thumb came down, so a slow connection never catches somebody else. */
  const grab = (s, seat, n) => {
    const p = s.seats[seat]; if (!p.alive || s.t < s.safe || p.cool > 0 || s.over) return false; const a = p.aims.find((x) => x.n === n), me = s.crowd[p.i]; if (!a || s.crowd[a.j].gone || hyp(s.crowd[a.j].x - me.x, s.crowd[a.j].y - me.y) > REACH * 1.45) return false;
    const b = s.crowd[a.j], who = s.seats.findIndex((q) => q.alive && q.i === a.j);
    if (who >= 0) { const q = s.seats[who]; q.alive = false; q.caughtBy = seat; q.caughtAt = s.t; q.aim = null; q.aims = []; b.gone = true; p.catches.push(who); p.cool = 3; q.bird = { x: b.x, y: b.y - 6, vx: 0, vy: 0, h: 10, dir: 1, crumbs: 0, rest: 1.5, flap: 0 }; s.shown = s.shown.filter((x) => x.i !== a.j); s.news.push({ type: 'caught', by: seat, who, i: a.j, x: b.x, y: b.y, look: b.look }); }
    else { p.wrong++; p.cool = s.kind.shown + 5 * p.wrong; p.shown = s.kind.shown; s.shown = s.shown.filter((x) => x.i !== p.i); s.shown.push({ i: p.i, seat, t: s.t, until: s.t + s.kind.shown }); b.hop = 0.45; s.news.push({ type: 'wrong', by: seat, i: a.j, me: p.i, x: b.x, y: b.y, look: b.look }); }
    return true;
  };

  /* ---------- pigeons ---------- */
  const fly = (s, seat, input, dt) => {
    const p = s.seats[seat], f = p.bird, m = hyp(input.x, input.y), k = m > 1 ? 1 / m : 1; f.vx += (input.x * k * 290 - f.vx) * (1 - Math.exp(-dt * 6)); f.vy += (input.y * k * 290 - f.vy) * (1 - Math.exp(-dt * 6)); f.x = clamp(f.x + f.vx * dt, 40, sq.W - 40); f.y = clamp(f.y + f.vy * dt, 210, sq.H - 30);
    f.h += ((m > 0.15 ? 44 : 0) - f.h) * (1 - Math.exp(-dt * 5)); if (Math.abs(f.vx) > 15) f.dir = f.vx < 0 ? -1 : 1; f.rest = Math.max(0, f.rest - dt); f.flap = Math.max(0, f.flap - dt);
    if (input.flap && f.rest <= 0) { f.rest = FLAP.rest; f.flap = 0.7; s.news.push({ type: 'flap', by: seat, x: f.x, y: f.y }); for (const b of s.crowd) { const d = hyp(b.x - f.x, b.y - f.y); if (b.gone || d > FLAP.reach) continue; b.hop = 0.4; if (s.event?.type === 'dance' && s.event.on) continue; b.flee = 0.45 + s.random() * 0.45; b.fleeDir = (Math.round((Math.atan2(b.y - f.y, b.x - f.x) + (s.random() - 0.5)) / NOTCH) + 32) % 16; } }
    const at = s.crumbs.findIndex((c) => hyp(c.x - f.x, c.y - f.y) < 34); if (at >= 0) { s.crumbs.splice(at, 1); f.crumbs++; s.news.push({ type: 'crumb', by: seat, x: f.x, y: f.y }); }
  };
  const crumbs = (s, dt) => { const birds = s.seats.filter((p) => p.bird).length; if (!birds) return; s.crumbAt -= dt; if (s.crumbAt <= 0 && s.crumbs.length < 2 + birds) { const [x, y] = sq.anywhere(s.random); s.crumbs.push({ x, y, t: s.t }); s.crumbAt = 4.5 / Math.sqrt(birds); } };

  /* ---------- rain and music ---------- */
  const weather = (s, dt) => {
    let e = s.event;
    if (!e && s.plan.length && s.t >= s.plan[0].at) { const { type } = s.plan.shift(); e = s.event = { type, n: ++s.events, t: -(type === 'rain' ? RAIN.lead : DANCE.lead), on: false }; if (type === 'dance') { e.T = s.kind.beat; e.k = -1; e.cue = null; e.steps = []; while (e.steps.length < DANCE.steps) { const d = Math.floor(s.random() * 4); if (d !== e.steps.at(-1)) e.steps.push(d); } } s.news.push({ type: type === 'rain' ? 'thunder' : 'music' }); }
    if (!e) return; e.t += dt; const was = e.on;
    if (e.type === 'rain') { e.on = e.t >= 0 && e.t < RAIN.len; if (e.on && !was) s.news.push({ type: 'rain' }); if (e.t > RAIN.len) { s.event = null; s.news.push({ type: 'dry' }); } return; }
    if (e.t >= 0 && !was) { e.on = true; for (const b of s.crowd) { b.lag = s.random() * 0.5; b.push = null; b.step = null; } }
    if (!e.on) return; const k = Math.floor((e.t - DANCE.first + e.T) / e.T) - 1; // beat k is asked for from here on, and danced at the end of it
    if (k !== e.k) { const gone = e.k; e.k = k; e.cue = k >= 0 && k < DANCE.steps ? e.steps[k] : null; for (const b of s.crowd) { b.next = gone >= 0 && gone < DANCE.steps ? { d: b.push, at: e.t + s.random() * 0.17 } : null; b.push = null; } if (s.easy && gone >= 0) for (const p of s.seats) { const b = s.crowd[p.i]; if (b.next && b.next.d !== null) b.next.d = e.steps[gone]; } if (gone >= 0 && gone < DANCE.steps) { s.news.push({ type: 'beat', k: gone }); s.seats.forEach((p, q) => { if (p.alive && s.crowd[p.i].next?.d !== e.steps[gone]) { const o = (e.missed = e.missed || {}); o[q] = (o[q] || 0) + 1; } }); } }
    if (e.t > DANCE.first + e.T * DANCE.steps + 1) { for (const [q, miss] of Object.entries(e.missed || {})) s.slips.push({ seat: +q, miss, t0: s.t - e.t, t1: s.t }); s.event = null; for (const b of s.crowd) { b.step = null; b.next = null; } s.news.push({ type: 'danced' }); }
  };
  const dancing = (s, b, x, y, dt) => {
    if (b.step !== null) { b.stepT += dt; if (b.stepT > 0.62) b.step = null; } const e = s.event; if (e?.type !== 'dance' || !e.on) return;
    if (hyp(x, y) > 0.45) b.push = Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0; if (b.next && e.t >= b.next.at) { b.step = b.next.d; b.stepT = 0; b.next = null; }
  };

  /** What anybody on the sofa can see of the villagers, and nothing else: no joystick, no number that belongs to a player. */
  const sight = (s) => { s.sight = s.sight || s.crowd.map(() => ({ x: 0, y: 0, look: 0, dir: 0, sp: 0, gait: 0, still: 0, act: 0, did: 0, carry: 0, flee: 0, hop: 0, step: 0, stepT: 0, with: 0, gone: 0 })); s.crowd.forEach((b, i) => { const o = s.sight[i]; o.x = b.x; o.y = b.y; o.look = b.look; o.dir = b.dir; o.sp = b.sp; o.gait = b.gait; o.still = b.still; o.act = b.act; o.did = b.did; o.carry = b.carry; o.flee = b.flee; o.hop = b.hop; o.step = b.step; o.stepT = b.stepT; o.with = b.with; o.gone = b.gone; }); return s.sight; };
  /** What computer villagers go by: the same sight, and the dance they know by heart. */
  const eyes = (s) => ({ t: s.t, safe: s.safe, crowd: s.sight || sight(s), event: s.event, jolts: s.jolts });
  /** inputs[seat] = { x, y, grab: number shown on the phone or null, flap }. Afterwards s.news says what happened. */
  const NONE = { x: 0, y: 0 };
  const step = (s, inputs, dt) => {
    s.news = []; if (s.over) return s; const was = s.t; s.t += dt; if (was < s.safe && s.t >= s.safe) s.news.push({ type: 'go' });
    weather(s, dt); const look = eyes(s), mine = new Map(s.seats.map((p, k) => [p.alive ? p.i : -1 - k, k]));
    s.crowd.forEach((b, i) => {
      if (b.gone) return; let x, y; const seat = mine.get(i);
      if (seat === undefined) { const m = s.brains[i]; m.think(look, i, dt); ({ x, y } = m); } else ({ x, y } = inputs[seat] || NONE);
      b.ax = x; b.ay = y;
    });
    s.crowd.forEach((b) => { if (b.gone) return; dancing(s, b, b.ax, b.ay, dt); drive(s, b, b.ax, b.ay, dt); });
    crowding(s, dt); doing(s, dt);
    s.seats.forEach((p, k) => { const input = inputs[k] || NONE; p.cool = Math.max(0, p.cool - dt); p.shown = Math.max(0, p.shown - dt); if (p.alive) { if (!(s.event?.type === 'dance' && s.event.on) && hyp(input.x, input.y) > 0.3) p.look = Math.atan2(input.y, input.x); } else fly(s, k, input, dt); });
    aiming(s); s.seats.forEach((p, k) => { const n = inputs[k]?.grab; if (n) grab(s, k, n); });
    s.shown = s.shown.filter((x) => s.t < x.until); stars(s); crumbs(s, dt); sight(s);
    const left = s.seats.filter((p) => p.alive).length; if (s.t >= s.len) s.over = { why: 'time' }; else if (left <= 1) { s.last = (s.last || 0) + dt; if (s.last > 1.6) s.over = { why: left ? 'last' : 'nobody' }; } if (s.over) s.news.push({ type: 'over', why: s.over.why }); return s;
  };
  /** After a pause nobody may stand out by being the only one who stood still or walked on. */
  const jolt = (s) => { s.jolts++; };

  const score = (s, seat) => {
    const p = s.seats[seat], tasks = p.tasks.filter((t) => t.done).length, alive = p.alive, worth = catchWorth(s.players), birds = p.bird ? Math.min(MAX_CRUMBS, Math.floor(p.bird.crumbs / CRUMBS)) : 0;
    const out = { tasks, hidden: alive ? tasks : 0, catches: p.catches.length * worth, wrong: p.wrong * s.kind.wrong + 0, crumbs: birds }; out.total = out.tasks + out.hidden + out.catches + out.wrong + out.crumbs; return out;
  };
  /** All the TV may draw, sing or say, and all that computer players see of the square. */
  const publicView = (s) => ({
    t: s.t, len: s.len, left: Math.max(0, s.len - s.t), safe: Math.max(0, s.safe - s.t), over: s.over, crowd: s.sight || sight(s), shown: s.shown, stars: s.stars, crumbs: s.crumbs, jolts: s.jolts, players: s.players, news: s.news, easy: s.easy,
    event: s.event && { type: s.event.type, n: s.event.n, t: s.event.t, on: s.event.on, T: s.event.T, k: s.event.k },
    birds: s.seats.map((p, seat) => (p.bird ? { seat, ...p.bird } : null)).filter(Boolean), caught: s.seats.map((p) => !p.alive),
  });
  /** What one player's own phone shows. It never says which villager is theirs. */
  const phoneView = (s, seat) => {
    const p = s.seats[seat], me = s.crowd[p.i], e = s.event; if (!p.alive) return { bird: true, crumbs: p.bird.crumbs, rest: p.bird.rest, by: p.caughtBy, worth: Math.min(MAX_CRUMBS, Math.floor(p.bird.crumbs / CRUMBS)) };
    const act = me.act && p.tasks.find((t) => !t.done && t.place === me.act.place), a = p.aim && s.crowd[p.aim.j];
    return { safe: Math.max(0, s.safe - s.t), cool: p.cool, shown: p.shown, wrong: p.wrong, tasks: p.tasks.map((t) => ({ place: t.place, done: t.done, part: act === t ? me.act.t / (PLACES[t.place].time * s.kind.act) : 0, way: s.easy && !t.done ? Math.atan2((PLACES[t.place].zone === 'line' ? PLACES[t.place].at[1] : PLACES[t.place].face[1]) - me.y, PLACES[t.place].face[0] - me.x) : null })), aim: a ? { n: p.aim.n, look: a.look, dx: a.x - me.x, dy: a.y - me.y } : null,
      rain: e?.type === 'rain' ? (sq.roofAt(me.x, me.y) >= 0 ? 'dry' : e.on ? 'wet' : 'soon') : null, dance: e?.type === 'dance' ? { on: e.on, k: e.k, steps: e.steps, T: e.T } : null };
  };
  const api = { create, step, jolt, score, publicView, phoneView, candidates, catchWorth, drive, eyes, sight, LOOKS, REACH, SPEED, NOTCH, SHOWN, WINDOW, ENOUGH, CRUMBS, MAX_CRUMBS, DANCE, RAIN, EASY, NORMAL, diff };
  if (node) module.exports = api; else (root.Crowd = root.Crowd || {}).rules = api;
})(typeof window === 'undefined' ? globalThis : window);
