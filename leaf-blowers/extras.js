/* Everything the modifications add: other drinks, the fan, the glowing pile, the tornado, the garbage truck and the squirrel.
   rules.js calls these. In a normal game w.extra and w.menu are off, and nothing in here runs or draws a random number. */
(function (root) {
  'use strict';
  const R = typeof module !== 'undefined' ? require('./rules.js') : root.Blow.rules, { CX, CY, W, H, WALK, T, WET, NORMAL, clamp, turnTo } = R, TAU = Math.PI * 2, n0 = { x: 0, y: 0 };
  const E = {
    fast: 7, dizzy: 5, shake: 1, sneeze: 2.6, sneezeR: 250,
    fanEvery: 25, fanFirst: 11, fanTime: 10, fanReach: 430, fanWind: 390, fanCarry: 9,
    boomEvery: 24, boomFirst: 15, fuse: 5, boomR: 185, boomLeaves: 14,
    tornado: 9.5, twist: 185, truck: 21, bin: 84, armful: 14,
  };
  const WARN = { tornado: 2.8, truck: 3, squirrel: 2.4 };

  /** Called once per round, before the first step. */
  const create = (w) => {
    const m = w.mods, drinks = [...(m.cocoa === 'off' ? [] : ['cocoa']), ...['coffee', 'cookie', 'punch', 'mystery'].filter((k) => m[k])];
    w.every = m.cocoa === 'rare' ? 20 : m.cocoa === 'lots' ? 4.5 : T.brew; if (w.every !== T.brew) w.brew = Math.max(0, w.every - 7);
    w.menu = drinks.length === 1 && drinks[0] === 'cocoa' && m.who === 'visitors' ? null : drinks; if (!drinks.length) w.mugs = [];
    w.extra = m.fan || m.boom || m.truck || m.squirrel || !!(w.menu && drinks.some((d) => d !== 'cocoa')); w.fans = []; w.booms = []; w.gone = [];
    if (m.fan) { w.fanIn = E.fanFirst + w.random() * 3; w.fanAt = Math.floor(w.random() * w.N); } if (m.boom) { w.boomIn = E.boomFirst + w.random() * 3; w.boomAt = Math.floor(w.random() * w.N); }
    const events = ['tornado', 'truck', 'squirrel'].filter((k) => m[k]); if (!events.length) return;
    // whatever was chosen comes at least once, the usual surprises fill the rest
    const { random, seconds } = w, mix = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }, many = Math.max(1, Math.min(Math.floor((seconds - 26) / 14), w.agenda.length + events.length)), first = mix(events), rest = w.agenda.map((a) => a.kind); if (!rest.length && seconds > 100) rest.push(...first);
    w.agenda = mix([...first, ...rest].slice(0, many)).map((kind, i) => ({ t: 11 + ((seconds - 42) * (i + random() * 0.3)) / many, kind }));
  };

  /* ---------- drinks ---------- */
  /** Fresh cups: the same drink at the same place in every garden. */
  const pour = (w) => { const each = w.mugs.length / w.N, kinds = Array.from({ length: each }, () => w.menu[Math.floor(w.random() * w.menu.length)]); w.mugs.forEach((m, i) => { if (!m.on) m.drink = kinds[Math.floor(i / w.N)]; }); };
  const INSIDE = ['cocoa', 'coffee', 'cookie', 'punch'];
  const thirst = (w, p) => {
    if (p.tumble > 0) return; for (const m of w.mugs) {
      if (!m.on || (w.mods.who === 'visitors' && m.garden === p.garden) || Math.hypot(p.x - m.x, p.y - m.y) >= 40) continue; const what = m.drink || 'cocoa'; if (what === 'cocoa' ? p.cocoa : p.mystery || (what === 'cookie' && p.sneeze > 0)) continue;
      m.on = false; if (what === 'cocoa') { p.cocoa = true; p.stats.cocoa++; w.events.push({ type: 'cocoa', i: p.i, garden: m.garden, x: m.x, y: m.y }); return; }
      p.stats.drinks = (p.stats.drinks || 0) + 1; if (what === 'mystery') { p.mystery = { t: E.shake, what: INSIDE[Math.floor(w.random() * 4)] }; w.events.push({ type: 'mystery', i: p.i, x: p.x, y: p.y }); } else drink(w, p, what); return;
    }
  };
  const drink = (w, p, what, mystery = false) => { if (what === 'cocoa') p.cocoa = true; if (what === 'coffee') p.fast = E.fast; if (what === 'punch') p.dizzy = E.dizzy; if (what === 'cookie') p.sneeze = E.sneeze; w.events.push({ type: 'drink', i: p.i, what, mystery, x: p.x, y: p.y }); };
  /** Everything around flies away, and so do the neighbors. */
  const sneeze = (w, p) => {
    let n = 0; const r = E.sneezeR * p.power ** 0.3; p.stats.sneezes = (p.stats.sneezes || 0) + 1; R.near(w, p.x - r, p.y - r, p.x + r, p.y + r, (i) => { if (R.burst(w, i, p.x, p.y, r, 640, 1.15)) { w.by[i] = p.i; n++; } });
    for (const q of w.people) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (q === p || d > 150) continue; const a = Math.atan2(q.y - p.y, q.x - p.x); q.ex += Math.cos(a) * 480; q.ey += Math.sin(a) * 480; if (q.garden !== p.garden && q.safe <= 0) { R.fall(w, q, a, p.i, 'sneeze'); p.stats.knocked++; } }
    for (const b of w.booms) { const d = Math.hypot(b.x - p.x, b.y - p.y); if (d < r) kick(b, Math.atan2(b.y - p.y, b.x - p.x), 460); } w.events.push({ type: 'achoo', i: p.i, x: p.x, y: p.y, n, r });
  };

  /* ---------- the giant fan ---------- */
  /** A spot in a garden where something can land. */
  const spot = (w, g, f = 0.5) => { for (let k = 0; k < 12; k++) { const s = R.edge((4 * (g + 0.28 + w.random() * 0.44)) / w.N, f + w.random() * 0.26); if (!R.water(w, s.x, s.y) && !w.things.some((q) => Math.hypot(s.x - q.x, s.y - q.y) < q.r + 48) && !w.mugs.some((q) => Math.hypot(s.x - q.x, s.y - q.y) < 60)) return s; } return R.edge((4 * (g + 0.5)) / w.N, 0.84); };
  /** Carrying one: a press puts it down. Returns true while the hands are full. */
  const carry = (w, p, o, way) => {
    if (p.lock && !o.down) p.lock = false;
    if (!p.fan) { if (p.tumble > 0 || p.sheet > 0 || p.lock) return false; const f = w.fans.find((q) => q.s === 'lie' && Math.hypot(q.x - p.x, q.y - p.y) < 38); if (!f) return false; f.s = 'held'; f.by = p.i; f.t = 0; p.fan = f; p.on = false; if (p.down || o.down) p.lock = true; w.events.push({ type: 'fanUp', i: p.i, x: p.x, y: p.y }); return true; }
    const f = p.fan; f.x = p.x; f.y = p.y; f.aim = p.face; if (p.tumble > 0) { p.fan = null; f.s = 'lie'; f.t = 0; return false; }
    if ((o.down && !p.lock && !p.down) || f.t > E.fanCarry) { if (way !== null) p.face = way; const x = p.x + Math.cos(p.face) * 44, y = p.y + Math.sin(p.face) * 44, far = R.outside(x, y, WALK - 14, n0); p.fan = null; p.lock = o.down; Object.assign(f, { s: 'on', t: 0, aim: p.face, want: p.face, x: far > 0 ? x - n0.x * far : x, y: far > 0 ? y - n0.y * far : y }); for (const q of w.things) { const d = Math.hypot(f.x - q.x, f.y - q.y), m = q.r + 22; if (d < m) { f.x = q.x + ((f.x - q.x) / (d || 1)) * m; f.y = q.y + ((f.y - q.y) / (d || 1)) * m; } } w.events.push({ type: 'fanOn', i: p.i, x: f.x, y: f.y }); }
    return true;
  };
  /** How hard a fan blows at a spot. */
  const draft = (f, x, y) => { const c = Math.cos(f.aim), s = Math.sin(f.aim), dx = x - f.x, dy = y - f.y, along = dx * c + dy * s; if (along < 0 || along > E.fanReach) return 0; const lat = -dx * s + dy * c, wide = 46 + along * 0.2; return E.fanWind * Math.min(1, f.t * 1.6, (E.fanTime - f.t) * 1.2) * Math.pow(1 - along / E.fanReach, 0.35) * Math.exp(-(lat * lat) / (wide * wide)); };
  const fans = (w, dt) => {
    if ((w.fanIn -= dt) <= 0 && w.left > 14) { if (w.fans.length < (w.people.length > 4 ? 2 : 1)) { w.fanIn = E.fanEvery; const g = w.fanAt++ % w.N, s = spot(w, g); w.fans.push({ x: s.x, y: s.y, z: 300, s: 'fall', t: 0, aim: 0, want: 0, by: -1 }); w.events.push({ type: 'fan', garden: g, x: s.x, y: s.y }); } else w.fanIn = 1.5; }
    for (let k = w.fans.length - 1; k >= 0; k--) {
      const f = w.fans[k]; f.t += dt; if (f.s === 'fall') { f.z = Math.max(0, f.z - 190 * dt); if (f.z <= 0) { f.s = 'lie'; f.t = 0; } continue; } if (f.s === 'broken') { if (f.t > 1.4) w.fans.splice(k, 1); continue; } if (f.s !== 'on') continue;
      if (f.t >= E.fanTime) { f.s = 'broken'; f.t = 0; w.events.push({ type: 'fanOff', x: f.x, y: f.y }); continue; }
      f.aim += clamp(turnTo(f.aim, f.want), -7 * dt, 7 * dt); const c = Math.cos(f.aim), s = Math.sin(f.aim), ex = f.x + c * E.fanReach, ey = f.y + s * E.fanReach, m = 190;
      R.near(w, Math.min(f.x, ex) - m, Math.min(f.y, ey) - m, Math.max(f.x, ex) + m, Math.max(f.y, ey) + m, (i) => { const u = draft(f, w.x[i], w.y[i]) * (w.z[i] > 110 ? 0.4 : 1); if (u < 24) return; w.wx[i] += c * u; w.wy[i] += s * u; w.by[i] = f.by; if (!w.awake[i] && u > 60 * Math.sqrt(w.mass[i])) R.wake(w, i); });
      for (const p of w.people) { const u = draft(f, p.x, p.y); if (u > 40) { p.ex += c * u * 1.9 * dt; p.ey += s * u * 1.9 * dt; p.wind = Math.max(p.wind, Math.min(1, u / 420)); p.windA = f.aim; } } for (const b of w.booms) { const u = draft(f, b.x, b.y); b.vx += c * u * 1.5 * dt; b.vy += s * u * 1.5 * dt; }
    }
  };

  /* ---------- the glowing pile ---------- */
  const kick = (b, a, v) => { b.vx = b.vx * 0.3 + Math.cos(a) * v; b.vy = b.vy * 0.3 + Math.sin(a) * v; if (v > 260 && b.z <= 0) { b.vz = 190; b.z = 0.5; } };
  const booms = (w, dt) => {
    if ((w.boomIn -= dt) <= 0 && w.left > 11) { w.boomIn = E.boomEvery; const g = w.boomAt++ % w.N, s = spot(w, g, 0.42); w.booms.push({ x: s.x, y: s.y, z: 270, vx: 0, vy: 0, vz: 0, t: 0, down: false, roll: 0 }); w.events.push({ type: 'glow', garden: g, x: s.x, y: s.y }); }
    for (let k = w.booms.length - 1; k >= 0; k--) {
      const b = w.booms[k]; if (!b.down) { b.z -= 230 * dt; if (b.z <= 0) { b.z = 0; b.down = true; w.events.push({ type: 'glowDown', x: b.x, y: b.y }); } continue; } b.t += dt;
      for (const p of w.people) if (p.on) { const u = R.breeze(p, b.x, b.y) * (p.dizzy > 0 ? -0.8 : 1); if (u) { b.vx += Math.cos(p.aim) * u * 1.6 * dt; b.vy += Math.sin(p.aim) * u * 1.6 * dt; } }
      const v = Math.hypot(b.vx, b.vy), rub = b.z > 0 ? 0 : 175 * dt, q = v > rub ? (v - rub) / v : 0; b.vx *= q; b.vy *= q; b.roll += (b.vx * dt) / 24; if (b.z > 0) { b.vz -= 420 * dt; b.z = Math.max(0, b.z + b.vz * dt); }
      let nx = b.x + b.vx * dt, ny = b.y + b.vy * dt; const far = R.outside(nx, ny, -24, n0); if (far > 0) { nx -= n0.x * far; ny -= n0.y * far; const into = b.vx * n0.x + b.vy * n0.y; if (into > 0) { b.vx -= n0.x * into * 1.6; b.vy -= n0.y * into * 1.6; } }
      for (const t of w.things) { const dx = nx - t.x, dy = ny - t.y, d = Math.hypot(dx, dy) || 1, r = t.r + 24; if (d < r) { nx = t.x + (dx / d) * r; ny = t.y + (dy / d) * r; const into = (b.vx * dx + b.vy * dy) / d; if (into < 0) { b.vx -= (dx / d) * into * 1.6; b.vy -= (dy / d) * into * 1.6; } } }
      const o = R.ownerAt(w, b.x, b.y), g = R.ownerAt(w, nx, ny); if (o !== g) { // gates are open, fences only when it hops, nets never
        let stop = w.net[g] > 0, ray = null; for (const y of w.rays) { const s1 = -y.dy * (b.x - CX) + y.dx * (b.y - CY), s2 = -y.dy * (nx - CX) + y.dx * (ny - CY), along = (nx - CX) * y.dx + (ny - CY) * y.dy; if (along > 0 && s1 * s2 <= 0) { ray = y; if (b.z < w.place.fence * 0.6 && y.fences.some((f) => along > f[0] && along < f[1])) stop = true; } }
        if (stop) { if (ray) { const side = -ray.dy * (b.x - CX) + ray.dx * (b.y - CY) >= 0 ? 1 : -1, ox = -ray.dy * side, oy = ray.dx * side, into = b.vx * ox + b.vy * oy; if (into < 0) { b.vx -= ox * into * 1.6; b.vy -= oy * into * 1.6; } } else { b.vx *= -0.5; b.vy *= -0.5; } nx = b.x; ny = b.y; } }
      b.x = nx; b.y = ny; if (b.t < E.fuse) continue;
      w.booms.splice(k, 1); const g2 = R.ownerAt(w, b.x, b.y); let many = 0; R.near(w, b.x - E.boomR, b.y - E.boomR, b.x + E.boomR, b.y + E.boomR, (i) => { if (R.burst(w, i, b.x, b.y, E.boomR, 420, 1.1)) many++; });
      for (let j = 0; j < E.boomLeaves; j++) { const a = (j / E.boomLeaves) * TAU + w.random() * 0.4, i = R.add(w, b.x + Math.cos(a) * 12, b.y + Math.sin(a) * 12, 12, j % 7 === 3 ? WET : NORMAL, Math.floor(w.random() * 24), a); if (i < 0) break; const v2 = 90 + w.random() * 190; w.slot[i] = ((w.y[i] / R.CELL) | 0) * R.GW + ((w.x[i] / R.CELL) | 0); w.vx[i] = Math.cos(a) * v2; w.vy[i] = Math.sin(a) * v2; w.vz[i] = 170 + w.random() * 160; w.spin[i] = (w.random() - 0.5) * 20; }
      for (const p of w.people) { const d = Math.hypot(p.x - b.x, p.y - b.y); if (d < 115) { const a = Math.atan2(p.y - b.y, p.x - b.x); p.ex += Math.cos(a) * 420; p.ey += Math.sin(a) * 420; if (p.safe <= 0) R.fall(w, p, a, -1, 'boom'); } } w.events.push({ type: 'boom', garden: g2, x: b.x, y: b.y, n: many });
    }
  };
  /** A gust meets things that aren't leaves or people. */
  const struck = (w, g, from, to, c, s) => {
    const hit = (o) => { const dx = o.x - g.x, dy = o.y - g.y, along = dx * c + dy * s; return along >= from && along < to && Math.abs(-dx * s + dy * c) < (44 + along * 0.32) * g.wide ? 1 - along / g.R : 0; };
    for (const f of w.fans) if (f.s === 'on') { const k = hit(f); if (k > 0) { const turn = turnTo(f.want, g.aim + (g.back ? Math.PI : 0)); f.want += clamp(turn, -1.9, 1.9); if (Math.abs(turn) > 0.5) w.events.push({ type: 'fanTurn', i: g.i, x: f.x, y: f.y }); } }
    for (const b of w.booms) if (b.down) { const k = hit(b); if (k > 0) kick(b, g.aim + (g.back ? Math.PI : 0), (g.huge ? 760 : 480) * (0.45 + k * 0.55)); }
  };

  /* ---------- events ---------- */
  /** On the path round the gardens; every garden gets the same time. */
  const road = (u, m) => { const e = R.edge(u, 1), far = R.outside(e.x, e.y, m, n0); return { x: e.x - n0.x * far, y: e.y - n0.y * far, ox: n0.x, oy: n0.y }; };
  const begins = {
    tornado(w, g) { g.way = w.random() < 0.5 ? 1 : -1; g.u0 = w.random() * 4; g.wave = w.random() * TAU; g.k = 0; Object.assign(g, whirl(g, 0)); },
    truck(w, g) { g.way = w.random() < 0.5 ? 1 : -1; g.u0 = Math.floor(w.random() * w.N) * (4 / w.N); g.n = 0; Object.assign(g, at(g, 0, 1)); },
    squirrel(w, g) { const left = w.random() < 0.5; Object.assign(g, { x: left ? 30 : W - 30, y: 300 + w.random() * 340, face: left ? 0 : Math.PI, bag: [], z: 0 }); },
  };
  const whirl = (g, k) => { const u = g.u0 + g.way * 4 * k, f = 0.58 + Math.sin(k * TAU * 2 + g.wave) * 0.16, e = R.edge(u, f); return { x: e.x, y: e.y }; };
  const at = (g, k, away = 0) => { const p = road(g.u0 + g.way * 4 * k, 26), q = road(g.u0 + g.way * 4 * k + g.way * 0.02, 26); return { x: p.x + p.ox * away * 260, y: p.y + p.oy * away * 260, ox: p.ox, oy: p.oy, face: Math.atan2(q.y - p.y, q.x - p.x) }; };
  /** Did somebody blow at this spot? */
  const windy = (w, x, y) => { for (const p of w.people) if (p.on && R.breeze(p, x, y) > 190) return p.i; for (const q of w.gusts) { const c = Math.cos(q.aim), s = Math.sin(q.aim), dx = x - q.x, dy = y - q.y, along = dx * c + dy * s; if (along > 0 && along < q.r && along < q.R * 0.85 && Math.abs(-dx * s + dy * c) < 42 + along * 0.3) return q.i; } return -1; };
  const guests = {
    tornado(w, g, dt, done) {
      if (g.t > E.tornado) return done(); g.k = Math.sin(Math.min(1, g.t / 0.8, (E.tornado - g.t) / 0.8) * Math.PI / 2); Object.assign(g, whirl(g, g.t / E.tornado)); const r = E.twist;
      R.near(w, g.x - r, g.y - r, g.x + r, g.y + r, (i) => { const dx = w.x[i] - g.x, dy = w.y[i] - g.y, d = Math.hypot(dx, dy) || 1; if (d > r) return; const k = g.k * (1 - (d / r) * 0.65), m = Math.sqrt(w.mass[i]), x = dx / d, y = dy / d; w.wx[i] += (-y * 560 * g.way - x * 150) * k; w.wy[i] += (x * 560 * g.way - y * 150) * k; w.by[i] = -1; R.wake(w, i); if (w.z[i] < 135) w.vz[i] = Math.min(230, w.vz[i] + (1050 * k * dt) / m + 420 * dt); if (w.z[i] <= 0) w.z[i] = 0.5; });
      for (const p of w.people) { const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy) || 1; if (d > r) continue; const k = g.k * (1 - d / r); p.ex += (-dy / d) * g.way * 900 * k * dt; p.ey += (dx / d) * g.way * 900 * k * dt; if (d < 62 && p.safe <= 0 && g.k > 0.6) { p.ex += (dx / d) * 420; p.ey += (dy / d) * 420; R.fall(w, p, Math.atan2(dy, dx), -1, 'tornado'); } }
      for (const b of w.booms) { const dx = b.x - g.x, dy = b.y - g.y, d = Math.hypot(dx, dy) || 1; if (d < r && b.down) { b.vx += (-dy / d) * g.way * 700 * dt; b.vy += (dx / d) * g.way * 700 * dt; } }
    },
    truck(w, g, dt, done) {
      const IN = 1.4, L = E.truck, away = g.t < IN ? 1 - g.t / IN : g.t > IN + L ? (g.t - IN - L) / IN : 0; if (g.t > L + IN * 2) return done(); Object.assign(g, at(g, clamp((g.t - IN) / L, 0, 1), away)); g.open = !away; if (away) return; const r = E.bin;
      R.near(w, g.x - r, g.y - r, g.x + r, g.y + r, (i) => { if (Math.hypot(w.x[i] - g.x, w.y[i] - g.y) > r) return; const blown = w.wx[i] * w.wx[i] + w.wy[i] * w.wy[i] > 8100 || w.vx[i] * g.ox + w.vy[i] * g.oy > 45 || w.z[i] > 6; if (!blown || w.gone.includes(i)) return; w.gone.push(i); g.n += 1; const p = w.people[w.by[i]]; if (p) p.stats.binned = (p.stats.binned || 0) + 1; w.events.push({ type: 'binned', x: w.x[i], y: w.y[i], look: w.look[i], g }); });
      for (const p of w.people) { const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy) || 1; if (d < 62) { p.x -= g.ox * 300 * dt; p.y -= g.oy * 300 * dt; p.ex += ((dx / d) * 0.4 - g.ox) * 700 * dt; p.ey += ((dy / d) * 0.4 - g.oy) * 700 * dt; } }
    },
    squirrel(w, g, dt, done) {
      const go = (x, y, v) => { const d = Math.hypot(x - g.x, y - g.y); if (d < v * dt + 1) return true; g.face = Math.atan2(y - g.y, x - g.x); g.x += ((x - g.x) / d) * v * dt; g.y += ((y - g.y) / d) * v * dt; g.z = Math.abs(Math.sin(g.t * 13)) * 13; return false; }, flee = (who) => { drop(w, g); g.phase = 'leave'; w.events.push({ type: 'shoo', i: who, x: g.x, y: g.y }); };
      if (g.phase === 'on') { // from whoever has the most to whoever has the fewest
        const c = [...w.count], from = c.indexOf(Math.max(...c)); g.to = c.indexOf(Math.min(...c)); if (c[from] - c[g.to] < 4) { g.phase = 'leave'; return; } let best = -1, high = 0; for (let i = 0; i < w.n; i++) if (w.own[i] === from && w.z[i] <= 0 && w.dens[w.slot[i]] > high) { high = w.dens[w.slot[i]]; best = i; } if (best < 0) { g.phase = 'leave'; return; } g.from = from; g.tx = w.x[best]; g.ty = w.y[best]; g.phase = 'fetch'; g.most = Math.min(E.armful, Math.ceil((c[from] - c[g.to]) / 2)); }
      const who = g.phase === 'leave' ? -1 : windy(w, g.x, g.y); if (who >= 0) return flee(who);
      if (g.phase === 'fetch') { if (go(g.tx, g.ty, 330) || g.t > 9) { g.phase = 'grab'; g.t = 0; } }
      else if (g.phase === 'grab') { g.z = 0; if (g.t > 0.7) { const l = []; R.near(w, g.x - 110, g.y - 110, g.x + 110, g.y + 110, (i) => { if (w.own[i] === g.from && w.z[i] <= 4 && w.kind[i] !== R.GOLD && !w.gone.includes(i)) l.push([Math.hypot(w.x[i] - g.x, w.y[i] - g.y), i]); }); l.sort((a, b) => a[0] - b[0]); for (const [d, i] of l.slice(0, g.most)) { if (d > 110) break; g.bag.push([w.kind[i], w.look[i]]); w.gone.push(i); } g.phase = 'carry'; const s = spot(w, g.to, 0.4); g.tx = s.x; g.ty = s.y; w.events.push({ type: 'stole', from: g.from, to: g.to, n: g.bag.length, x: g.x, y: g.y }); } }
      else if (g.phase === 'carry') { if (go(g.tx, g.ty, 235)) { const n = g.bag.length; drop(w, g); w.events.push({ type: 'dropped', to: g.to, n, x: g.x, y: g.y }); g.phase = 'leave'; } }
      else if (go(g.x < CX ? -60 : W + 60, g.y, 380)) done();
    },
  };
  const drop = (w, g) => { for (const [kind, look] of g.bag) { const a = w.random() * TAU, d = w.random() * 34; let x = g.x + Math.cos(a) * d, y = g.y + Math.sin(a) * d; const far = R.outside(x, y, 0, n0); if (far > 0) { x -= n0.x * far; y -= n0.y * far; } const i = R.add(w, x, y, 14, kind, look, a); if (i < 0) break; w.slot[i] = ((y / R.CELL) | 0) * R.GW + ((x / R.CELL) | 0); w.vx[i] = Math.cos(a) * 60; w.vy[i] = Math.sin(a) * 60; w.vz[i] = 90; } g.bag = []; };

  /** Leaves that are gone for good, or in the squirrel's arms. The last one takes the empty place. */
  const LISTS = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'wx', 'wy', 'rot', 'spin', 'flip', 'rank', 'mass', 'age', 'high', 'kind', 'look', 'own', 'awake', 'calm', 'by', 'hit', 'slot'];
  const sweep = (w) => { if (!w.gone.length) return; w.gone.sort((a, b) => b - a); for (const i of w.gone) { const j = --w.n; if (i !== j) for (const k of LISTS) w[k][i] = w[k][j]; } w.gone.length = 0; };

  const step = (w, dt) => {
    for (const p of w.people) {
      if (p.fast > 0) p.fast -= dt; if (p.dizzy > 0) p.dizzy -= dt; if (p.mystery && (p.mystery.t -= dt) <= 0) { const { what } = p.mystery; p.mystery = null; drink(w, p, what, true); } if (p.sneeze > 0 && (p.sneeze -= dt) <= 0) sneeze(w, p);
    }
    if (w.mods.fan) fans(w, dt); if (w.mods.boom) booms(w, dt);
    if (w.left <= 0) { if (w.guest?.bag?.length) drop(w, w.guest); w.booms = []; } // nothing may be in somebody's arms when the counting starts
  };

  R.extras = { E, WARN, create, pour, thirst, drink, carry, draft, struck, begins, guests, step, sweep, road, INSIDE };
})(typeof window === 'undefined' ? globalThis : window);
