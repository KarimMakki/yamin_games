/* Bumper Sheep without a screen: the island, the sheep, bumping, falling, crumbling. Works in the browser and in Node.
   Lengths are in units (a sheep is about 80 wide), time in seconds, y points to the viewer. step() returns what happened, for sounds and sparks. */
(function (root) {
  'use strict';
  const { rng } = root.Cozy || require('../shared/core.js');
  const T = {
    R: 56, sheep: 36, walk: 255, slow: 82, full: 1.1,             // tile size, sheep size, speeds, seconds until full steam
    ram: (c) => 440 + 540 * c, ramTime: (c) => 0.15 + 0.2 * c,    // how fast and how long a charge shoots
    knock: (c) => 320 + 660 * c,                                  // how hard it hits
    skid: 3.9, tumble: 3.1, ice: 0.32,                           // how quickly a slide stops; ice makes that much less
    safe: 150, wobble: 520, teeter: 0.85,                         // rim speeds: below safe you just stop, below wobble you teeter, above it you fly
    light: (wool) => 1.3 - 0.72 * wool, lose: (p) => 0.06 + 0.1 * p, // a sheep that lost its wool flies further; how much a bump of strength p knocks off
    credit: 3.5, warn: 3.3, first: 9, every: 7.2, big: 8,
  };
  const AP = (T.R * Math.sqrt(3)) / 2, W = AP * 2, H = T.R * 1.5;
  const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]].map(([q, r]) => { const x = W * (q + r / 2), y = H * r, d = Math.hypot(x, y); return { q, r, x: x / d, y: y / d }; });
  const KEEP = [0.8, 0.63, 0.47, 0.33, 0.21, 0.12, 0.05, 0.001, 0], key = (q, r) => q * 1000 + r, len = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- islands ---------- */
  const lobe = (u, v, a, far, size) => ((u - Math.cos(a) * far) / size) ** 2 + ((v - Math.sin(a) * far) / size) ** 2 <= 1;
  const ISLANDS = {
    meadow: { name: 'Clover Meadow', line: 'Fresh grass and nowhere to hide', land: (u, v) => u * u + v * v <= 1.02 },
    donut: { name: 'The Donut', line: 'Mind the hole in the middle!', land: (u, v) => { const d = u * u + v * v; return d <= 1.1 && d > 0.13; }, core: (rnd) => { const a = rnd() * 6.283; return [Math.cos(a) * 0.68, Math.sin(a) * 0.68]; } },
    twins: { name: 'Twin Hills', line: 'Two hills, one busy bridge', land: (u, v) => ((Math.abs(u) - 0.56) / 0.52) ** 2 + (v / 1.02) ** 2 <= 1 || Math.abs(v) < 0.34 && Math.abs(u) < 0.6 },
    mushrooms: { name: 'Mushroom Patch', line: 'Mushrooms go boing!', land: (u, v) => u * u + v * v <= 1.02, shrooms: true },
    pond: { name: 'Frozen Pond', line: 'Careful, the ice is slippery', land: (u, v) => u * u + v * v <= 1.02, ice: (u, v) => u * u + v * v < 0.42, core: (rnd) => { const a = rnd() * 6.283; return [Math.cos(a) * 0.4, Math.sin(a) * 0.4]; } },
    lucky: { name: 'Lucky Clover', line: 'Eat the golden clover to grow big!', land: (u, v) => u * u + v * v < 0.2 || [-1.571, 0.524, 2.618].some((a) => lobe(u, v, a, 0.56, 0.5)), clover: true, core: () => [0, 0] },
  };
  const sizeFor = (n) => (n <= 3 ? { a: 500, b: 340, zoom: 1.16 } : n <= 5 ? { a: 570, b: 365, zoom: 1.08 } : { a: 640, b: 400, zoom: 1 });

  /** A new round. random is a function such as rng(seed). */
  const create = ({ count, island = 'meadow', random }) => {
    const kind = ISLANDS[island], { a, b, zoom } = sizeFor(count), tiles = [], map = new Map();
    for (let r = -7; r <= 7; r++) for (let q = -12; q <= 12; q++) { const x = W * (q + r / 2), y = H * r, u = x / a, v = y / b; if (kind.land(u, v)) { const t = { q, r, x, y, on: true, warn: 0, ice: !!kind.ice?.(u, v), keep: 0, n: Math.floor(random() * 1000) }; tiles.push(t); map.set(key(q, r), t); } }
    const w = { island, kind, soft: count <= 2 ? 0.84 : count <= 4 ? 0.92 : 1, /* with fewer sheep the bumps are gentler, or a duel would be over in seconds */ tiles, map, zoom, a, b, sky: rng(random() * 4294967296), /* stars have their own luck, so those who fell can't change anything on the island */ bounds: { x: 800 / zoom - 70, top: -b - 95 / zoom, bottom: b + 152 / zoom }, random, time: 0, next: T.first, wave: 0, left: tiles.length, order: null, sheep: [], shrooms: [], clover: null, cloverIn: 5, stars: [], starIn: 1, starNo: 0, over: false, hurry: false, events: [] };
    // Grow the island from its last tile outwards. Crumbling is the same order backwards, so what is left is always in one piece.
    const [cu, cv] = kind.core ? kind.core(random) : [(random() - 0.5) * 0.4, (random() - 0.5) * 0.4], far = (t) => len(t.x - cu * a, (t.y - cv * b) * 1.35) + random() * 70, weight = new Map(tiles.map((t) => [t, far(t)]));
    const first = tiles.reduce((m, t) => (weight.get(t) < weight.get(m) ? t : m)), order = [first], seen = new Set(order), edge = new Set(); const grow = (t) => { for (const n of around(w, t)) if (n && !seen.has(n)) edge.add(n); }; grow(first);
    while (edge.size) { let m = null; for (const t of edge) if (!m || weight.get(t) < weight.get(m)) m = t; edge.delete(m); seen.add(m); order.push(m); grow(m); }
    for (const t of tiles) if (!seen.has(t)) { t.on = false; map.delete(key(t.q, t.r)); } w.tiles = order.slice(); w.left = order.length; order.forEach((t, i) => (t.keep = i)); w.order = order;
    // starting places: as far apart as possible, on ground that holds for a while, never on ice or right at the rim
    const inside = (n) => order.slice(0, Math.max(count * 2, Math.ceil(order.length * 0.85))).filter((t) => around(w, t).filter(Boolean).length >= n), good = [6, 5, 4, 0].map(inside).find((l) => l.length >= count * 2) || order, spots = [good[Math.floor(random() * good.length)]];
    const gap = (t) => Math.min(...spots.map((s) => len(s.x - t.x, s.y - t.y))) - (t.ice ? 60 : 0), next = () => good.reduce((m, t) => (gap(t) > gap(m) ? t : m));
    spots.push(next()); spots.shift(); while (spots.length < count) spots.push(next()); // the random first one only decides where the row begins
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    w.sheep = spots.slice(0, count).map((t, i) => ({ i, x: t.x, y: t.y, vx: 0, vy: 0, z: 0, vz: 0, face: Math.atan2(-t.y, -t.x), state: 'stand', t: 0, charge: -1, power: 0, r: T.sheep, mass: 1, big: 0, last: null, place: 0, off: 0, stars: 0, nx: 0, ny: 0, hold: 0, d: 99, spin: 0, dizzy: 0, wool: 1, grip: T.teeter }));
    if (kind.shrooms) { // away from the starting places and from each other
      const free = order.slice(0, Math.ceil(order.length * 0.72)), many = count <= 3 ? 4 : count <= 5 ? 5 : 6; for (let tries = 0; w.shrooms.length < many && tries < 400; tries++) { const t = free[Math.floor(random() * free.length)], m = { x: t.x, y: t.y, r: 30 + random() * 10, tile: t, hue: Math.floor(random() * 3) }; if (w.sheep.every((s) => len(s.x - m.x, s.y - m.y) > 100) && w.shrooms.every((o) => len(o.x - m.x, o.y - m.y) > 165)) w.shrooms.push(m); }
    }
    return w;
  };
  const around = (w, t) => DIRS.map((d) => { const n = w.map.get(key(t.q + d.q, t.r + d.r)); return n && n.on ? n : null; });
  /** The standing tile under a point, or null. */
  const at = (w, x, y) => {
    const r = y / H, q = x / W - r / 2, s = -q - r; let a = Math.round(q), b = Math.round(r); const c = Math.round(s), da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c - s);
    if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; const t = w.map.get(key(a, b)); at.q = a; at.r = b; return t && t.on ? t : null;
  };
  /** How far a point is from thin air: d > 0 on land, d < 0 beyond the rim. x and y point outwards. With careful, cracked ground counts as air. */
  const rim = (w, x, y, careful = false) => {
    const holds = (n) => n && n.on && !(careful && n.warn > 0), t = at(w, x, y), q = at.q, r = at.r;
    if (holds(t)) { let d = 200, nx = 0, ny = 0; for (const k of DIRS) if (!holds(w.map.get(key(q + k.q, r + k.r)))) { const e = AP - (x - t.x) * k.x - (y - t.y) * k.y; if (e < d) { d = e; nx = k.x; ny = k.y; } } return { d: Math.max(0, d), x: nx, y: ny, tile: t }; }
    let d = -200, nx = 0, ny = 0; for (const k of DIRS) { const n = w.map.get(key(q + k.q, r + k.r)); if (!holds(n)) continue; let e = -999, ex = 0, ey = 0; for (const j of DIRS) { const f = (x - n.x) * j.x + (y - n.y) * j.y - AP; if (f > e) { e = f; ex = j.x; ey = j.y; } } if (-e > d) { d = Math.min(-0.01, -e); nx = ex; ny = ey; } }
    return { d, x: nx, y: ny, tile: null };
  };
  /** How far a charge carries, roughly, on grass. */
  const reach = (c) => T.ram(c) * T.ramTime(c) + (T.ram(c) - 220) / T.skid;
  const up = (s) => s.state !== 'fall' && s.state !== 'ride', alive = (w) => w.sheep.filter(up);

  /* ---------- one moment ---------- */
  /** inputs[i] = { x, y, down, tap }. Returns the events of this step. */
  const step = (w, inputs, dt) => {
    const ev = (w.events = []), say = (type, o) => ev.push({ type, ...o }); w.time += dt;
    crumble(w, dt, say); if (w.kind.clover && !w.over) clover(w, dt, say); stars(w, dt);
    for (const s of w.sheep) { s.t += dt; s.dizzy = Math.max(0, s.dizzy - dt); if (s.big > 0) { s.big -= dt; if (s.big <= 0) say('small', { i: s.i }); } const size = s.big > 0 ? 1.38 : 1; s.r += (T.sheep * size - s.r) * Math.min(1, dt * 9); s.mass = s.big > 0 ? 1.8 : 1; if (up(s)) control(w, s, inputs[s.i], dt, say); else if (s.state === 'fall') falling(w, s, dt, say); else ride(w, s, inputs[s.i], dt, say); }
    for (let k = 0; k < 2; k++) meet(w, say, k === 0);
    for (const s of w.sheep) if (up(s)) { for (const m of w.shrooms) bounce(w, s, m, say); footing(w, s, inputs[s.i], dt, say); }
    // everybody who went over in this very step shares a place
    const gone = w.sheep.filter((s) => s.state === 'fall' && !s.place), still = alive(w).length; gone.forEach((s) => (s.place = still + 1));
    if (!w.over && still <= 1) { w.over = true; w.sheep.forEach((s) => { if (up(s)) s.place = 1; }); say('end', { winners: w.sheep.filter((s) => s.place === 1).map((s) => s.i) }); }
    return ev;
  };

  const control = (w, s, input, dt, say) => {
    const power = Math.min(1, len(input.x, input.y)), ice = !!at(w, s.x, s.y)?.ice, slip = ice ? T.ice : 1, stop = (k) => { const e = Math.exp(-dt * k * slip); s.vx *= e; s.vy *= e; };
    if (s.z > 0 || s.vz > 0) { s.vz -= 1500 * dt; s.z += s.vz * dt; if (s.z <= 0) { s.z = 0; const hard = -s.vz; s.vz = hard > 190 ? hard * 0.42 : 0; if (hard > 190) say('thud', { i: s.i, hard }); } }
    const turn = (rate) => { if (power > 0.15) { const a = Math.atan2(input.y, input.x), d = Math.atan2(Math.sin(a - s.face), Math.cos(a - s.face)); s.face += d * Math.min(1, dt * rate); } };
    if (s.state === 'ram') { if (s.t >= T.ramTime(s.power)) { s.state = 'skid'; s.t = 0; } return; }
    if (s.state === 'skid') { stop(T.skid); s.vx += input.x * 260 * dt; s.vy += input.y * 260 * dt; if (len(s.vx, s.vy) < 215 || s.t > 1.6) { s.state = 'stand'; s.t = 0; } return; }
    if (s.state === 'tumble') { stop(T.tumble); s.vx += input.x * 240 * dt; s.vy += input.y * 240 * dt; if (len(s.vx, s.vy) < 170 || s.t > 1.5) { s.state = 'stand'; s.t = 0; } return; }
    if (s.state === 'teeter') return;
    // standing, walking, charging
    const quick = input.tap && !input.down; if (s.charge < 0 && (input.down || quick) && !w.over) { s.charge = 0; say('charge', { i: s.i }); }
    if (s.charge >= 0) { s.charge = Math.min(1, s.charge + dt / T.full); if (s.charge === 1 && !s.hot) { s.hot = true; say('hot', { i: s.i }); } }
    turn(s.charge >= 0 ? 11 : 14);
    if (s.charge >= 0 && !input.down) { const c = s.charge; Object.assign(s, { charge: -1, hot: false, state: 'ram', t: 0, power: c, hits: 0, vx: Math.cos(s.face) * T.ram(c), vy: Math.sin(s.face) * T.ram(c) }); say('launch', { i: s.i, power: c }); return; }
    const speed = s.charge >= 0 ? T.slow : T.walk, e = 1 - Math.exp(-dt * (s.dizzy > 0 ? 5 : 12) * (ice ? 0.16 : 1)); s.vx += (input.x * speed - s.vx) * e; s.vy += (input.y * speed - s.vy) * e;
  };

  /** Sheep that touch. Somebody who comes flying hits; two who come flying clash; walking sheep just shoulder each other. */
  const meet = (w, say, hits) => {
    const on = alive(w), riders = w.sheep.filter((s) => s.state === 'ride' && s.t > 0.8);
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
      const a = on[i], b = on[j]; let nx = b.x - a.x, ny = b.y - a.y, d = len(nx, ny); const over = a.r + b.r - d; if (over <= 0) continue; if (d < 0.01) { nx = 1; ny = 0; d = 1; } nx /= d; ny /= d;
      if (hits) {
        const force = (s, x, y) => { const v = s.vx * x + s.vy * y; if (v < 150 || w.over) return 0; if (s.state === 'ram') return T.knock(s.power); if (s.state === 'skid') return T.knock(s.power) * clamp(v / T.ram(s.power), 0, 1); if (s.state === 'tumble') return v > 260 ? v * 0.8 : 0; return 0; };
        const fa = force(a, nx, ny) * a.mass, fb = force(b, -nx, -ny) * b.mass; if (fa || fb) { strike(w, a, b, fa, fb, nx, ny, say); }
      }
      const m = a.mass + b.mass, steady = (s) => (s.state === 'teeter' ? 0.25 : 1), ka = (b.mass / m) * steady(a), kb = (a.mass / m) * steady(b), half = over * 0.5 + 0.2; // half per pass, twice per step
      a.x -= nx * half * 2 * ka; a.y -= ny * half * 2 * ka; b.x += nx * half * 2 * kb; b.y += ny * half * 2 * kb;
      if (hits) { const push = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (push > 0 && a.state === 'stand' && b.state === 'stand') { a.vx -= nx * push * 0.5; a.vy -= ny * push * 0.5; b.vx += nx * push * 0.5; b.vy += ny * push * 0.5; credit(w, a, b); credit(w, b, a); if (push > 130) say('nudge', { a: a.i, b: b.i }); } }
    }
    if (hits) for (let i = 0; i < riders.length; i++) for (let j = i + 1; j < riders.length; j++) { const a = riders[i], b = riders[j], dx = b.x - a.x, dy = b.y - a.y, d = len(dx, dy) || 1, over = 74 - d; if (over <= 0) continue; const nx = dx / d, ny = dy / d, v = Math.max(90, (a.vx - b.vx) * nx + (a.vy - b.vy) * ny); a.x -= nx * over / 2; a.y -= ny * over / 2; b.x += nx * over / 2; b.y += ny * over / 2; a.vx -= nx * v; a.vy -= ny * v; b.vx += nx * v; b.vy += ny * v; if (v > 130) say('puff', { a: a.i, b: b.i }); }
  };
  /** Pushing somebody over the rim with your shoulder counts too, unless a real bump came first. */
  const credit = (w, by, to) => { if (!to.last || w.time - to.last.t > 1.2) to.last = { by: by.i, t: w.time }; };
  const strike = (w, a, b, fa, fb, nx, ny, say) => {
    const clash = fa > 0 && fb > 0, x = a.x + nx * a.r, y = a.y + ny * a.r;
    const fly = (s, from, f, x, y) => { // mostly straight away from the hitter, a little along the hitter's own path
      const v = len(from.vx, from.vy) || 1; let dx = x * 0.72 + (from.vx / v) * 0.28, dy = y * 0.72 + (from.vy / v) * 0.28; const d = len(dx, dy) || 1; f *= (T.light(s.wool) * w.soft) / s.mass; dx /= d; dy /= d;
      const by = from.state === 'tumble' && from.last && from.last.by !== s.i ? from.last.by : from.i; return () => { Object.assign(s, { vx: dx * f, vy: dy * f, state: 'tumble', t: 0, charge: -1, hot: false, vz: Math.min(330, 60 + f * 0.24), spin: f > 620 ? (dx < 0 ? -1 : 1) : 0, dizzy: 0.35 + f / 2200, last: { by, t: w.time }, wool: Math.max(0, s.wool - T.lose(clamp((f - 200) / 700, 0, 1.2))) }); };
    };
    const rest = (s, x, y) => () => { Object.assign(s, { vx: s.vx * 0.1 - x * 120, vy: s.vy * 0.1 - y * 120, state: 'stand', t: 0, dizzy: 0.12, vz: 90 }); };
    const doA = fb ? fly(a, b, fb * (clash ? 0.72 : 1), -nx, -ny) : a.state === 'tumble' ? () => { a.vx *= 0.35; a.vy *= 0.35; } : rest(a, nx, ny), doB = fa ? fly(b, a, fa * (clash ? 0.72 : 1), nx, ny) : b.state === 'tumble' ? () => { b.vx *= 0.35; b.vy *= 0.35; } : rest(b, -nx, -ny);
    const bowled = (fa && a.state === 'tumble') || (fb && b.state === 'tumble'); doA(); doB();
    say('hit', { a: fa >= fb ? a.i : b.i, b: fa >= fb ? b.i : a.i, power: clamp((Math.max(fa, fb) - 260) / 720, 0.05, 1.3), clash, bowled, x, y, nx: fa >= fb ? nx : -nx, ny: fa >= fb ? ny : -ny });
  };
  const bounce = (w, s, m, say) => {
    const dx = s.x - m.x, dy = s.y - m.y, d = len(dx, dy) || 1, over = s.r + m.r - 8 - d; if (over <= 0) return; const nx = dx / d, ny = dy / d; s.x += nx * over; s.y += ny * over;
    const v = -(s.vx * nx + s.vy * ny); if (v < 60) return;
    const out = Math.min(820, Math.max(330, v * 1.05)); s.vx += nx * (v + out); s.vy += ny * (v + out); if (s.state === 'teeter') return; Object.assign(s, { state: 'tumble', t: 0.35, vz: 150, dizzy: 0.15, spin: 0 }); if (s.charge >= 0) s.charge = 0; // a mushroom bounces, it doesn't steal all control
    say('boing', { i: s.i, m: w.shrooms.indexOf(m) });
  };

  /** Moves the sheep and finds out what is under its feet. */
  const footing = (w, s, input, dt, say) => {
    if (s.state !== 'teeter') { s.x += s.vx * dt; s.y += s.vy * dt; }
    const e = rim(w, s.x, s.y); s.d = e.d; const out = s.vx * e.x + s.vy * e.y;
    if (s.state === 'teeter') {
      if (e.d > 24) { s.state = 'stand'; s.t = 0; return; }
      if (e.d < -46) return drop(w, s, say);
      if (e.x || e.y) { s.nx = e.x; s.ny = e.y; }
      const back = -(input.x * s.nx + input.y * s.ny); s.hold = back > 0.3 ? s.hold + dt : Math.max(0, s.hold - dt);
      // leaning further out all the time; steering back pulls the sheep in
      if (s.hold > 0.13) { Object.assign(s, { state: 'stand', t: 0, vx: -s.nx * 260, vy: -s.ny * 260, vz: 170, hold: 0, grip: Math.max(0.42, s.grip * 0.9) }); /* every rescue is a little harder than the last */ const inside = 14 + Math.max(0, -e.d); s.x -= s.nx * inside; s.y -= s.ny * inside; say('saved', { i: s.i }); return; }
      if (s.t > s.grip) drop(w, s, say); return;
    }
    if (e.d > 3) return;
    if (w.over) { const back = 5 - e.d; if (e.d > -120) { s.x -= e.x * back; s.y -= e.y * back; if (out > 0) { s.vx -= e.x * out; s.vy -= e.y * out; } } return; } // the winner has won, whatever happens next
    const wild = s.state !== 'stand';
    if (e.d < -34 || (wild && out >= T.wobble)) { if (e.d < -8) drop(w, s, say); return; }
    if (wild ? out > T.safe : e.d < -9) { Object.assign(s, { state: 'teeter', t: 0, hold: 0, nx: e.x, ny: e.y, vx: 0, vy: 0, z: 0, vz: 0, charge: -1, hot: false }); const inside = Math.min(0, e.d + 2); s.x += e.x * inside; s.y += e.y * inside; say('teeter', { i: s.i }); return; }
    if (out > 0) { s.vx -= e.x * out; s.vy -= e.y * out; } if (e.d < 3) { const k = Math.min(3 - e.d, 4); s.x -= e.x * k; s.y -= e.y * k; } if (s.state !== 'stand' && len(s.vx, s.vy) < 200) { s.state = 'stand'; s.t = 0; }
  };
  const drop = (w, s, say) => {
    const by = s.last && w.time - s.last.t < T.credit ? s.last.by : null, v = len(s.vx, s.vy);
    if (v < 120) { s.vx = (s.nx || 0) * 120; s.vy = (s.ny || 0) * 120; } Object.assign(s, { state: 'fall', t: 0, charge: -1, hot: false, big: 0, off: w.time, z: Math.max(0, s.z), vz: 0 }); s.vx *= 0.55; s.vy *= 0.55; say('fall', { i: s.i, by });
  };
  /** A moment of running in thin air, then down into the clouds, then back up on a little cloud. */
  const falling = (w, s, dt, say) => {
    const e = Math.exp(-dt * 1.6); s.vx *= e; s.vy *= e; s.x += s.vx * dt; s.y += s.vy * dt; if (s.t > 0.34) { s.vz -= 1700 * dt; s.z += s.vz * dt; }
    if (!s.wet && s.y * 0.72 - s.z > w.bounds.bottom * 0.72 + 50) { s.wet = true; say('splash', { i: s.i }); }
    if (s.t > 2.3) { s.x = clamp(s.x, -w.bounds.x, w.bounds.x); s.y = w.bounds.bottom - 20; Object.assign(s, { state: 'ride', t: 0, z: 0, vz: 0, vx: 0, vy: -120, big: 0 }); say('ride', { i: s.i }); }
  };

  /* ---------- the ground ---------- */
  const crumble = (w, dt, say) => {
    if (!w.over) {
      w.next -= dt * (w.hurry ? 2.4 : 1);
      if (w.next <= 0 && w.wave < KEEP.length) {
        const n = w.order.length, k = KEEP[w.wave++], keep = k ? Math.max(1, Math.round(n * k)) : 0, list = []; while (w.left > keep) { const t = w.order[--w.left]; t.warn = T.warn + w.random() * 0.45; list.push(t); }
        w.next = w.wave >= 7 ? 5.6 : T.every; if (list.length) say('warn', { tiles: list, seconds: T.warn, last: !keep });
      }
    }
    for (const t of w.order) if (t.on && t.warn > 0) { if (w.over) continue; t.warn -= dt; if (t.warn <= 0) { t.on = false; t.warn = 0; say('crumble', { tile: t }); w.shrooms = w.shrooms.filter((m) => m.tile !== t); if (w.clover?.tile === t) { say('lost', {}); w.clover = null; } } }
  };
  const clover = (w, dt, say) => {
    const c = w.clover; if (!c) { w.cloverIn -= dt; if (w.cloverIn <= 0) { const free = w.order.filter((t) => t.on && !t.warn && alive(w).every((s) => len(s.x - t.x, s.y - t.y) > 110)).slice(0, 14); if (free.length) { const t = free[Math.floor(w.random() * free.length)]; w.clover = { x: t.x, y: t.y, tile: t, wait: 1.6 }; say('clover', { x: t.x, y: t.y }); } w.cloverIn = 11; } return; }
    if (c.wait > 0) { c.wait -= dt; return; } const s = alive(w).find((s) => len(s.x - c.x, s.y - c.y) < s.r + 24); if (s) { s.big = T.big; w.clover = null; say('eat', { i: s.i }); }
  };

  /* ---------- clouds and stars, for those who fell ---------- */
  const land = (w, x, y) => { let m = null, best = 1e9; for (const t of w.order) if (t.on) { const d = len(t.x - x, t.y - y); if (d < best) { best = d; m = t; } } return [m, best]; };
  const ride = (w, s, input, dt, say) => {
    if (s.t < 0.5) { s.vy = -160; s.y += s.vy * dt; return; }
    if (s.charge < 0 && input.down) s.charge = 0; else if (s.charge < 0 && input.tap) s.charge = 0.15; if (s.charge >= 0) { s.charge = Math.min(1, s.charge + dt / 0.8); if (!input.down) { const n = len(input.x, input.y), a = n > 0.15 ? Math.atan2(input.y, input.x) : s.face, v = 420 + 520 * s.charge; s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v; say('whoosh', { i: s.i, power: s.charge }); s.charge = -1; } }
    if (len(input.x, input.y) > 0.15) s.face = Math.atan2(input.y, input.x); const v = s.charge >= 0 ? 170 : 360, e = 1 - Math.exp(-dt * 3.4); s.vx += (input.x * v - s.vx) * e; s.vy += (input.y * v - s.vy) * e; s.x += s.vx * dt; s.y += s.vy * dt;
    const [t, d] = land(w, s.x, s.y), near = 108; if (t && d < near) { const nx = (s.x - t.x) / (d || 1), ny = (s.y - t.y) / (d || 1), k = Math.min(near - d, 7); s.x += nx * k; s.y += ny * k; const into = s.vx * nx + s.vy * ny; if (into < 0) { s.vx -= nx * into; s.vy -= ny * into; } }
    const b = w.bounds; if (Math.abs(s.x) > b.x) { s.x = clamp(s.x, -b.x, b.x); s.vx *= -0.4; } if (s.y < b.top || s.y > b.bottom) { s.y = clamp(s.y, b.top, b.bottom); s.vy *= -0.4; }
    for (const g of w.stars) if (g.t > 0.2 && len(g.x - s.x, g.y - s.y) < 62) { g.t = 99; s.stars += g.worth; say('star', { i: s.i, x: g.x, y: g.y, worth: g.worth }); }
  };
  const stars = (w, dt) => {
    for (const g of w.stars) { g.t += dt; g.y += Math.sin(g.t * 2 + g.id) * 9 * dt; } w.stars = w.stars.filter((g) => g.t < 11 && land(w, g.x, g.y)[1] > 95);
    const riders = w.sheep.filter((s) => s.state === 'ride').length; if (!riders || w.over) return; w.starIn -= dt; if (w.starIn > 0 || w.stars.length >= 2 + riders) return;
    for (let k = 0; k < 24; k++) { const b = w.bounds, x = (w.sky() * 2 - 1) * (b.x - 10), y = b.top + 25 + w.sky() * (b.bottom - b.top - 60); if (land(w, x, y)[1] < 135 || w.sheep.some((s) => s.state === 'ride' && len(s.x - x, s.y - y) < 150) || w.stars.some((g) => len(g.x - x, g.y - y) < 110)) continue; w.starNo++; w.stars.push({ x, y, t: 0, id: w.starNo, worth: w.starNo % 6 === 0 ? 3 : 1 }); break; }
    w.starIn = 1.5 / Math.sqrt(riders);
  };

  /** Points of a finished round, one entry per sheep: { place, points, knocked }. knocked is how many each one bumped off. */
  const score = (w, knocked) => w.sheep.map((s, i) => { const n = w.sheep.length, base = s.place === 1 ? 3 : s.place === 2 && n >= 3 ? 2 : s.place === 3 && n >= 4 ? 1 : 0; return { place: s.place, base, knocked: knocked[i], points: base + knocked[i] }; });
  /** Which islands a game visits. The very first one is the plain meadow. */
  const route = (rounds, random, first) => { const all = Object.keys(ISLANDS), list = []; let bag = []; for (let i = 0; i < rounds; i++) { if (!bag.length) { bag = all.slice(); for (let k = bag.length - 1; k > 0; k--) { const j = Math.floor(random() * (k + 1)); [bag[k], bag[j]] = [bag[j], bag[k]]; } if (bag.at(-1) === list.at(-1)) bag.reverse(); if (!i && first) { bag = bag.filter((x) => x !== 'meadow'); bag.push('meadow'); } } list.push(bag.pop()); } return list; };

  const api = { T, AP, W, H, DIRS, ISLANDS, KEEP, create, step, at, rim, around, reach, alive, up, score, route };
  if (typeof module !== 'undefined') module.exports = api; else root.SheepRules = api;
})(typeof window === 'undefined' ? globalThis : window);
