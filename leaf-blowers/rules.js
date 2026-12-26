/* Leaf Blowers without a screen: leaves, blowers, people, surprises, counting. Used by the TV, the computers and the tests.
   Distances are in units of a scene of 1680 by 940, times in seconds. step() runs 60 times a second and returns what happened. */
(function (root) {
  'use strict';
  const W = 1680, H = 940, CX = 840, CY = 474, HX = 690, HY = 362, WALK = 44, ROUND = 120, CELL = 36, GW = 47, GH = 27, MAX = 1200, TAU = Math.PI * 2;
  const NORMAL = 0, WET = 1, GOLD = 2, MASS = [1, 2.5, 1.3], WORTH = [1, 1, 10];
  const T = {
    walk: 228, blowing: 172, wade: 0.64, body: 20,
    wind: 580, reach: 262, gust: 760, gustReach: 350, recharge: 2.6, tap: 0.24, // a press shorter than this is a gust
    tumble: 0.95, safe: 5, hat: 2.6, gravity: 420, full: 0.4, spare: 40, fine: 0.85, last: 20, huge: 780, cup: 0.34, mighty: 2.2, brew: 8, // cocoa: how far the enormous puff reaches, how often there is a fresh cup
  };
  const api = {}; // filled at the end; extras.js adds api.extras
  /** Leaves in each garden at the start, and how many more fall in two minutes. */
  const START = [0, 0, 92, 76, 64, 55, 48, 42, 38], FALL = [0, 0, 104, 88, 76, 66, 58, 52, 46];
  /** Modifications, as they are in a normal game. Everything that isn't normal lives in extras.js, so a normal round never runs any of it. */
  const NORMALLY = { cocoa: 'normal', power: 'huge', who: 'visitors', leaves: 'normal', gold: 'rare', net: true, coffee: false, cookie: false, punch: false, mystery: false, fan: false, boom: false, tornado: false, truck: false, squirrel: false, reverse: false, backfire: false };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), turnTo = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

  /* ---------- places: what lies where ---------- */
  const PLACES = {
    village: { name: 'Village Gardens', line: 'Low fences, open gates and very big pumpkins', fence: 24, middle: 50, thing: 'pumpkin', size: 27, grip: 250, from: 62, gate: 88 },
    park: { name: 'Duck Pond Park', line: 'Leaves float, and the water slowly turns', fence: 17, middle: 0, pond: [216, 113], thing: 'bush', size: 28, grip: 215, from: 44, gate: 104 },
    roofs: { name: 'Above the Chimneys', line: 'High walls. Warm chimneys throw leaves into the air', fence: 44, middle: 50, thing: 'chimney', size: 30, grip: 235, from: 56, gate: 66 },
  };
  const IDS = Object.keys(PLACES);

  /* ---------- gardens: equal slices round the middle ---------- */
  /** Once round the middle is 0 to 4, clockwise from the top. Equal steps are equal areas. */
  const round = (x, y) => { const a = (x - CX) / HX, b = (y - CY) / HY; if (Math.abs(a) >= Math.abs(b)) return a > 0 ? 1 + (0.5 * b) / a : a < 0 ? 3 + (0.5 * b) / a : 0; const u = b > 0 ? 2 - (0.5 * a) / b : (-0.5 * a) / b; return u < 0 ? u + 4 : u; };
  /** The spot on the edge that belongs to such a number; f = 0 is the middle, 1 the edge. */
  const edge = (u, f = 1) => { u = ((u % 4) + 4) % 4; const s = Math.floor(u + 0.5) % 4, k = (u + 0.5) % 1 * 2 - 1, [a, b] = s === 0 ? [k, -1] : s === 1 ? [1, k] : s === 2 ? [-k, 1] : [-1, -k]; return { x: CX + a * HX * f, y: CY + b * HY * f }; };
  /** How far outside a rounded rectangle, and which way is out. */
  const outside = (x, y, m, out) => {
    const px = Math.abs(x - CX) - HX - m + ROUND, py = Math.abs(y - CY) - HY - m + ROUND, sx = x < CX ? -1 : 1, sy = y < CY ? -1 : 1;
    if (px > 0 && py > 0) { const l = Math.hypot(px, py); out.x = (px / l) * sx; out.y = (py / l) * sy; return l - ROUND; }
    if (px > py) { out.x = sx; out.y = 0; return px - ROUND; } out.x = 0; out.y = sy; return py - ROUND;
  };
  const plan = (place, count) => {
    const p = PLACES[place], rays = [], things = [], n = { x: 0, y: 0 };
    for (let k = 0; k < count; k++) {
      const e = edge((4 * k) / count), l = Math.hypot(e.x - CX, e.y - CY), dx = (e.x - CX) / l, dy = (e.y - CY) / l; let end = l * 0.7; while (outside(CX + dx * end, CY + dy * end, WALK + 8, n) < 0) end += 2;
      const inner = p.pond ? 1 / Math.hypot(dx / p.pond[0], dy / p.pond[1]) : p.middle, a = inner + p.from, gate = a + (end - a) * 0.36;
      rays.push({ dx, dy, end, inner, fences: [[a, gate], [gate + p.gate, end]] });
    }
    for (let k = 0; k < count; k++) { const s = edge((4 * (k + 0.5)) / count, 0.62); things.push({ x: s.x, y: s.y, r: p.size, garden: k }); }
    if (p.middle) things.push({ x: CX, y: CY, r: p.middle, garden: -1 });
    return { rays, things };
  };
  const water = (w, x, y) => { const p = w.place.pond; if (!p) return false; const a = (x - CX) / p[0], b = (y - CY) / p[1]; return a * a + b * b < 1; };

  /**
   * One round. people: [{ garden, power }]. The same leaves lie and fall in every garden.
   */
  const create = ({ people, gardens, place = 'village', seconds = 120, surprises = true, random = Math.random, start, fall, net = true, mods }) => {
    const m = { ...NORMALLY, ...mods }, much = { few: 0.6, normal: 1, storm: 1.6 }[m.leaves], room = MAX - (m.boom ? 150 : 30);
    const N = gardens, crowd = people.length, share = crowd > 1 ? (START[crowd] * crowd) / N : START[2], more = crowd > 1 ? (FALL[crowd] * crowd) / N : FALL[2], total = Math.round((start ?? share) * much), later = Math.round(Math.min((fall ?? more) * much * (seconds / 120), room / N - total));
    const w = {
      N, place: PLACES[place], id: place, ...plan(place, N), seconds, left: seconds, t: 0, over: false, last: false, random, surprises, netOn: net && m.net && !m.reverse, mods: m, reverse: m.reverse,
      n: 0, x: new Float32Array(MAX), y: new Float32Array(MAX), z: new Float32Array(MAX), vx: new Float32Array(MAX), vy: new Float32Array(MAX), vz: new Float32Array(MAX), wx: new Float32Array(MAX), wy: new Float32Array(MAX), rot: new Float32Array(MAX), spin: new Float32Array(MAX), flip: new Float32Array(MAX), rank: new Float32Array(MAX), mass: new Float32Array(MAX), age: new Float32Array(MAX), high: new Float32Array(MAX),
      kind: new Uint8Array(MAX), look: new Uint8Array(MAX), own: new Uint8Array(MAX), awake: new Uint8Array(MAX), calm: new Float32Array(MAX), by: new Int8Array(MAX).fill(-1), hit: new Uint16Array(MAX), puffs: 0,
      count: new Int32Array(N), net: new Float32Array(N), cell: new Uint16Array(GW * GH), dens: new Float32Array(GW * GH), at: new Int32Array(GW * GH + 1), order: new Int32Array(MAX), slot: new Int32Array(MAX), mx: new Float32Array(GW * GH), my: new Float32Array(GW * GH), stir: 0,
      gusts: [], duels: [], guest: null, puff: 0, falls: [], events: [], people: [], agenda: [],
    };
    // the starting leaves: three small piles and the rest spread out, the same for everybody
    for (let i = 0, piles = Array.from({ length: 3 }, (_, k) => [0.22 + k * 0.28 + random() * 0.08, 0.42 + random() * 0.4]); i < total; i++) {
      let u, f; if (i % 5 < 2) { const [a, b] = piles[i % 3]; u = a + (random() - 0.5) * 0.12; f = b + (random() - 0.5) * 0.12; } else { u = 0.06 + random() * 0.88; f = 0.26 + 0.7 * Math.sqrt(random()); }
      const kind = i % 12 === 7 ? WET : NORMAL, rot = random() * TAU, look = Math.floor(random() * 24); for (let g = 0; g < N; g++) { const s = edge((4 * (g + u)) / N, f); add(w, s.x + (random() - 0.5) * 14, s.y + (random() - 0.5) * 14, 0, kind, look, rot + g); }
    }
    for (let i = 0; i < 90; i++) { grid(w); leaves(w, 1 / 60, true); } // let them find a natural place
    // from now on one leaf for everybody at a time; the last ones are down before the end
    for (let i = 0; i < later; i++) w.falls.push({ t: 1.5 + ((i + random() * 0.7) / later) * (seconds - 9), u: 0.08 + random() * 0.84, f: 0.24 + 0.72 * Math.sqrt(random()), kind: i % 11 === 6 ? WET : NORMAL }); w.falls.sort((a, b) => a.t - b.t);
    if (seconds > 80) w.gold = [seconds * (0.3 + random() * 0.12), seconds * (0.62 + random() * 0.12)]; else w.gold = [seconds * 0.45];
    if (m.gold === 'none') w.gold = []; if (m.gold === 'many') w.gold = Array.from({ length: Math.round(seconds / 20) }, (_, i) => 8 + i * 17 + random() * 6).filter((t) => t < seconds - 8);
    if (surprises) { const kinds = ['wind', 'dog', 'washing', 'hedgehog']; for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; } const many = Math.max(1, Math.round((seconds - 30) / 30)); for (let i = 0; i < many; i++) w.agenda.push({ t: 13 + ((seconds - 48) * (i + random() * 0.35)) / many, kind: kinds[i % 4] }); }
    const seat = new Array(N).fill(0), crew = Array.from({ length: N }, (_, g) => people.filter((p) => p.garden === g).length);
    people.forEach((p, i) => { const k = ++seat[p.garden], s = edge((4 * (p.garden + k / (crew[p.garden] + 1))) / N, 0.42 + (k % 2 ? 0 : 0.24)), a = Math.atan2(CY - s.y, CX - s.x); w.people.push({ i, in: p.garden, down: false, cloth: '', garden: p.garden, power: p.power || 1, cocoa: false, x: s.x, y: s.y, vx: 0, vy: 0, ex: 0, ey: 0, face: a, aim: a, on: false, held: 0, ready: 1, tumble: 0, safe: 0, hat: 0, sheet: 0, hop: 0, wind: 0, windA: 0, duel: -1, last: false, stats: { sent: 0, hats: 0, knocked: 0, gusts: 0, best: 0, away: 0, walked: 0, gold: 0, pricked: 0, blown: 0, wet: 0, duels: 0, cocoa: 0 } }); freeSpot(w, w.people[i]); });
    // cocoa on a stool in every garden, for visitors only
    const cups = Math.max(1, Math.round(crowd / N / 2)) + (m.cocoa === 'lots' ? 1 : 0); w.mugs = []; for (let c = 0; c < cups; c++) for (let g = 0; g < N; g++) { const s = edge((4 * (g + (c + 1) / (cups + 1))) / N, T.cup); w.mugs.push({ garden: g, x: s.x, y: s.y, on: false }); } w.brew = T.brew - 7;
    api.extras.create(w);
    grid(w); tally(w); w.events.length = 0; return w;
  };
  const freeSpot = (w, p) => { for (const q of w.things) { const d = Math.hypot(p.x - q.x, p.y - q.y), m = q.r + T.body + 6; if (d < m) { const a = d ? Math.atan2(p.y - q.y, p.x - q.x) : 0; p.x = q.x + Math.cos(a) * m; p.y = q.y + Math.sin(a) * m; } } };
  const ownerAt = (w, x, y) => { const g = Math.floor((round(x, y) * w.N) / 4); return g >= w.N ? w.N - 1 : g; };
  const add = (w, x, y, z, kind, look, rot) => { if (w.n >= MAX) return -1; const i = w.n++; w.x[i] = x; w.y[i] = y; w.z[i] = z; w.kind[i] = kind; w.look[i] = look; w.rot[i] = rot; w.rank[i] = w.random(); w.mass[i] = MASS[kind] * (0.88 + w.random() * 0.24); w.flip[i] = w.random() * TAU; w.spin[i] = 0; w.own[i] = ownerAt(w, x, y); w.awake[i] = 1; w.by[i] = -1; w.vx[i] = w.vy[i] = w.vz[i] = w.age[i] = w.high[i] = 0; return i; };

  /* ---------- leaves ---------- */
  /** Sort the leaves into cells: how crowded is it, and which way is everybody going? */
  const grid = (w) => {
    const { cell, at, slot, order, x, y, z, vx, vy, mx, my, dens, n } = w; cell.fill(0); mx.fill(0); my.fill(0);
    for (let i = 0; i < n; i++) { const c = ((y[i] / CELL) | 0) * GW + ((x[i] / CELL) | 0); slot[i] = c; cell[c]++; mx[c] += vx[i]; my[c] += vy[i]; }
    let s = 0; for (let c = 0; c < cell.length; c++) { at[c] = s; s += cell[c]; } at[cell.length] = s;
    for (let i = n - 1; i >= 0; i--) order[at[slot[i]]++] = i; for (let c = cell.length; c > 0; c--) at[c] = at[c - 1]; at[0] = 0;
    for (let r = 1; r < GH - 1; r++) for (let c = r * GW + 1, e = c + GW - 2; c < e; c++) { const m = cell[c]; dens[c] = m || cell[c - 1] || cell[c + 1] || cell[c - GW] || cell[c + GW] ? m * 0.6 + (cell[c - 1] + cell[c + 1] + cell[c - GW] + cell[c + GW]) * 0.1 : 0; if (m) { mx[c] /= m; my[c] /= m; } }
  };
  /** Everything within a box, by cell. */
  const near = (w, x0, y0, x1, y1, fn) => { const a = clamp((x0 / CELL) | 0, 0, GW - 1), b = clamp((x1 / CELL) | 0, 0, GW - 1), c = clamp((y0 / CELL) | 0, 0, GH - 1), d = clamp((y1 / CELL) | 0, 0, GH - 1); for (let r = c; r <= d; r++) for (let k = w.at[r * GW + a], e = w.at[r * GW + b + 1]; k < e; k++) fn(w.order[k]); };
  const out = { x: 0, y: 0 };

  /** Move every leaf that is awake. */
  const leaves = (w, dt, quiet = false) => {
    const { n, x, y, z, vx, vy, vz, wx, wy, rot, spin, flip, rank, mass, own, awake, calm, slot, dens, mx, my, age, high, by, random, N, rays, things, place, count, net } = w, pond = place.pond, G = T.gravity; let stir = 0;
    for (let i = 0; i < n; i++) {
      age[i] += dt; const c = slot[i], crowd = dens[c], u = wx[i], v = wy[i], blow = u * u + v * v, m = mass[i], tall = crowd > 3 ? Math.min(30, (crowd - 3) * 3.4) * rank[i] : 0; high[i] += (tall - high[i]) * 0.14;
      const wetGround = pond !== undefined && water(w, x[i], y[i]);
      if (!awake[i]) { if (blow > 3600 * m || crowd > 9.5 || wetGround) { awake[i] = 1; calm[i] = 0; } else { continue; } }
      let ax = vx[i], ay = vy[i], az = vz[i], h = z[i]; const speed = Math.sqrt(blow);
      if (h <= 0 && az <= 0) { // on the ground: friction, the crowd, and little hops when the wind gets under it
        const slip = wetGround ? 0.22 : 1, cover = 1 / (1 + Math.max(0, crowd - 2.5) * 0.34 * (1.05 - rank[i] * 0.85)), push = speed * cover;
        if (push > 52 * Math.sqrt(m) * slip) { const k = Math.min(1, (4.6 / m) * dt); ax += (u * cover - ax) * k; ay += (v * cover - ay) * k; if (random() < (push / 420) * dt * 9) { az = (40 + random() * 72) * Math.min(1.25, push / 420) / Math.sqrt(m); h = 0.01; spin[i] += (random() - 0.5) * 14; } }
        if (crowd > 2.2) { const k = Math.min(1, (crowd / (crowd + 4)) * 5 * dt); ax += (mx[c] - ax) * k; ay += (my[c] - ay) * k; } // a pile moves together
        if (crowd > 6) { const k = 26 * dt * Math.min(6, crowd - 6); ax += clamp(dens[c - 1] - dens[c + 1], -4, 4) * k + (random() - 0.5) * 30 * dt * 8; ay += clamp(dens[c - GW] - dens[c + GW], -4, 4) * k + (random() - 0.5) * 30 * dt * 8; }
        if (wetGround) { const a = (x[i] - CX) / HX, b = (y[i] - CY) / HY, l = Math.hypot(a * HY, b * HX) || 1; ax += (-b * HX / l * 26 - ax) * 0.9 * dt; ay += (a * HY / l * 26 - ay) * 0.9 * dt; }
        const s = Math.hypot(ax, ay), rub = place.grip * slip * dt / (1 + Math.max(0, crowd - 3) * 0.05); if (!wetGround || s > 40) { if (s <= rub) { ax = ay = 0; } else { ax -= (ax / s) * rub; ay -= (ay / s) * rub; } }
        if (s > 12) { rot[i] += spin[i] * dt; spin[i] += ((ax > 0 ? 1 : -1) * s * 0.02 - spin[i]) * dt * 4; stir += s * 0.004; } else spin[i] *= 0.8;
        if (s < 5 && blow < 100 && crowd < 9.5 && !wetGround) { if ((calm[i] += dt) > 0.3) { awake[i] = 0; ax = ay = 0; } } else calm[i] = 0;
      } else { // in the air: it goes with the wind, sways, and sinks slowly
        const lift = Math.max(0, 1 - h / 200), k = Math.min(1, (3.6 / m) * dt), drag = Math.min(1, 1.3 * dt); if (speed > 20) { ax += (u * lift - ax) * k; ay += (v * lift - ay) * k; az += speed * lift * 0.5 * dt / m; } else { ax -= ax * drag; ay -= ay * drag; }
        flip[i] += dt * (5 + Math.abs(az) * 0.012); ax += Math.cos(flip[i] * 0.8 + rank[i] * 6) * 70 * dt; ay += Math.sin(flip[i] * 0.6) * 34 * dt; az = Math.max(-92 * Math.sqrt(m), az - G * dt); h += az * dt; rot[i] += spin[i] * dt; stir += 0.35;
        if (h <= 0) { h = 0; az = 0; ax *= 0.62; ay *= 0.62; spin[i] *= 0.5; }
      }
      let nx = x[i] + ax * dt, ny = y[i] + ay * dt;
      // round things: leaves slide past, never into a corner
      for (let k = 0; k < things.length; k++) { const q = things[k], dx = nx - q.x, dy = ny - q.y, r = q.r + 9; if (dx * dx + dy * dy < r * r && h < 40) { const d = Math.sqrt(dx * dx + dy * dy) || 1, ox = dx / d, oy = dy / d, into = ax * ox + ay * oy; nx = q.x + ox * r; ny = q.y + oy * r; if (into < 0) { ax -= ox * into * 1.1; ay -= oy * into * 1.1; const side = ax * -oy + ay * ox >= 0 ? 1 : -1; ax += -oy * side * -into * 0.45; ay += ox * side * -into * 0.45; } } }
      const far = outside(nx, ny, 0, out); if (far > 0) { nx -= out.x * far; ny -= out.y * far; const into = ax * out.x + ay * out.y; if (into > 0) { ax -= out.x * into * 1.4; ay -= out.y * into * 1.4; } }
      // borders: a low leaf stops at a fence, a high one flies over, a full garden keeps everything out
      const o = own[i]; let g = Math.floor((round(nx, ny) * N) / 4); if (g >= N) g = N - 1;
      if (g !== o) {
        const ray = N === 2 ? (ny < CY ? 0 : 1) : g === (o + 1) % N ? g : g === (o + N - 1) % N ? o : -1; let stop = net[g] > 0;
        if (ray >= 0) {
          const q = rays[ray], along = (nx - CX) * q.dx + (ny - CY) * q.dy; if (!stop && h < place.fence) for (const f of q.fences) if (along > f[0] && along < f[1]) { stop = true; break; }
          if (stop) { // which side is home?
            const side = -q.dy * (x[i] - CX) + q.dx * (y[i] - CY) >= 0 ? 1 : -1, ox = -q.dy * side, oy = q.dx * side, into = ax * ox + ay * oy, press = -(u * ox + v * oy);
            if (net[g] <= 0 && h <= place.fence && press > (150 + place.fence * 3.4) * Math.sqrt(m) && random() < dt * 11) { az = Math.sqrt(2 * G * place.fence) * (1.12 + random() * 0.3); h = Math.max(h, 1); }
            if (into < 0) { ax -= ox * into * 1.25; ay -= oy * into * 1.25; } nx = x[i] + ox * 0.6; ny = y[i] + oy * 0.6; if (ownerFast(nx, ny, N) !== o) { nx = x[i]; ny = y[i]; } if (net[g] > 0 && !quiet && (h > 8 || into < -120)) w.events.push({ type: 'bounce', x: nx, y: ny, z: h, garden: g });
          } else own[i] = g;
        } else if (stop) { nx = x[i]; ny = y[i]; ax *= -0.4; ay *= -0.4; } else own[i] = g;
        if (own[i] !== o && !quiet) crossed(w, i, o, g);
      }
      // whatever comes to rest lies clearly on one side
      if (h <= 0 && ax * ax + ay * ay < 9000) for (let k = 0; k < 2; k++) { const q = rays[(own[i] + k) % N], px = nx - CX, py = ny - CY; if (px * q.dx + py * q.dy <= 0) continue; const side = -q.dy * px + q.dx * py, want = k ? -1 : 1; if (side * want < 19) { const s = Math.min(19 - side * want, 46 * dt); nx += -q.dy * want * s; ny += q.dx * want * s; calm[i] = 0; } }
      x[i] = nx; y[i] = ny; z[i] = h; vx[i] = ax; vy[i] = ay; vz[i] = az;
    }
    w.stir = stir;
  };
  const ownerFast = (x, y, N) => { const g = Math.floor((round(x, y) * N) / 4); return g >= N ? N - 1 : g; };
  const crossed = (w, i, from, to) => { const p = w.people[w.by[i]]; if (p) { if (to !== p.garden) { p.stats.sent += WORTH[w.kind[i]]; if (w.kind[i] === WET) p.stats.wet++; } if (from === p.garden && w.kind[i] === GOLD) p.stats.gold++; if (to === p.garden) p.stats.home = (p.stats.home || 0) + WORTH[w.kind[i]]; } if (w.kind[i] === GOLD) w.events.push({ type: 'goldOver', from, to, by: w.by[i], x: w.x[i], y: w.y[i] }); };
  /** The only number that counts. Every leaf there is belongs to exactly one garden. */
  const tally = (w) => { const { count, own, kind, n, N } = w; count.fill(0); for (let i = 0; i < n; i++) count[own[i]] += WORTH[kind[i]]; let sum = 0; for (let g = 0; g < N; g++) sum += count[g]; w.total = sum; w.fair = sum / N; };
  const wake = (w, i) => { w.awake[i] = 1; w.calm[i] = 0; };

  /* ---------- wind from a blower ---------- */
  const strength = (p) => Math.sqrt(p.power), reachOf = (p) => T.reach * p.power ** 0.35;
  /** How hard p blows at a spot: speed there, 0 when it doesn't reach. */
  const breeze = (p, x, y) => { const c = Math.cos(p.aim), s = Math.sin(p.aim), dx = x - p.x - c * 24, dy = y - p.y - s * 24, along = dx * c + dy * s, R = reachOf(p); if (along < -14 || along > R) return 0; const lat = -dx * s + dy * c, wide = 25 + Math.max(0, along) * 0.25; return T.wind * strength(p) * Math.pow(1 - Math.max(0, along) / R, 0.55) * Math.exp(-(lat * lat) / (wide * wide)); };
  const blow = (w, p, dt) => {
    const { x, y, z, wx, wy, by, awake } = w, c = Math.cos(p.aim), s = Math.sin(p.aim), ox = p.x + c * 24, oy = p.y + s * 24, R = reachOf(p), U = T.wind * strength(p) * Math.min(1, 0.45 + p.held * 5), side = 100, ex = ox + c * R, ey = oy + s * R; let moved = 0;
    near(w, Math.min(ox - Math.abs(s) * 30, ex - Math.abs(s) * side) - 14, Math.min(oy - Math.abs(c) * 30, ey - Math.abs(c) * side) - 14, Math.max(ox + Math.abs(s) * 30, ex + Math.abs(s) * side) + 14, Math.max(oy + Math.abs(c) * 30, ey + Math.abs(c) * side) + 14, (i) => {
      const dx = x[i] - ox, dy = y[i] - oy, along = dx * c + dy * s; if (along < -14 || along > R) return; const lat = -dx * s + dy * c, a = along > 0 ? along : 0, wide = 25 + a * 0.25, k = lat / wide; if (k > 2 || k < -2) return;
      const u = U * Math.pow(1 - a / R, 0.55) * Math.exp(-k * k) * (z[i] > 90 ? Math.max(0, 1.75 - z[i] / 120) : 1); if (u < 24) return; const pull = -k * 0.2 * u, way = p.dizzy > 0 ? -0.8 : 1; // the stream draws leaves in, so they gather
      wx[i] += c * u * way - s * pull; wy[i] += s * u * way + c * pull; by[i] = p.i; if (u > 90) moved++; if (!awake[i] && u > 60 * Math.sqrt(w.mass[i])) wake(w, i);
    });
    p.stats.blown += moved * dt;
  };
  /** What a cup of cocoa does: reach, strength and width of the puff. */
  const CUP = { small: { reach: 540, mighty: 1.55, wide: 1.6 }, huge: { reach: T.huge, mighty: T.mighty, wide: 2.3 }, mad: { reach: 1080, mighty: 3, wide: 3 } };
  /** One big push that travels outward and lifts whatever it meets. */
  const gust = (w, p) => { const huge = p.cocoa, cup = CUP[w.mods.power], back = p.dizzy > 0; p.cocoa = false; if (w.mods.backfire) { p.ex -= Math.cos(p.aim) * (huge ? 1150 : 620); p.ey -= Math.sin(p.aim) * (huge ? 1150 : 620); } p.ready = 0; p.stats.gusts++; const g = { huge, back, wide: huge ? cup.wide : 1, i: p.i, x: p.x + Math.cos(p.aim) * 18, y: p.y + Math.sin(p.aim) * 18, aim: p.aim, r: -20, R: (huge ? cup.reach : T.gustReach) * p.power ** 0.35, G: T.gust * strength(p) * (huge ? cup.mighty : 1), t: 0, n: 0, hit: 0, id: ++w.puffs }; w.gusts.push(g); w.events.push({ type: 'gust', i: p.i, x: g.x, y: g.y, aim: g.aim, power: p.power, huge, back }); };
  const gusts = (w, dt) => {
    const { x, y, z, vx, vy, vz, by, spin, mass, dens, slot, random } = w;
    for (let q = w.gusts.length - 1; q >= 0; q--) {
      const g = w.gusts[q], c = Math.cos(g.aim), s = Math.sin(g.aim), from = g.r, to = (g.r += 1300 * dt), sw = (50 + to * 0.45) * g.wide, bx = g.x + c * from, by0 = g.y + s * from, ex = g.x + c * to, ey = g.y + s * to; g.t += dt;
      near(w, Math.min(bx, ex) - sw * 1.6, Math.min(by0, ey) - sw * 1.6, Math.max(bx, ex) + sw * 1.6, Math.max(by0, ey) + sw * 1.6, (i) => {
        const dx = x[i] - g.x, dy = y[i] - g.y, along = dx * c + dy * s; if (along < from || along >= to) return; const lat = -dx * s + dy * c, a = Math.max(0, along), k = lat / ((38 + a * 0.36) * g.wide); if (k > 1.7 || k < -1.7 || z[i] > 190 || w.hit[i] === g.id) return; w.hit[i] = g.id;
        const m = mass[i], v = g.G * Math.pow(1 - Math.min(0.96, a / g.R), g.huge ? 0.4 : 0.5) * Math.exp(-k * k * 0.8) / (1 + Math.max(0, dens[slot[i]] - 5) * 0.03) / Math.pow(m, 0.62) * (0.8 + random() * 0.32), t = g.aim + k * 0.13 * g.wide + (g.back ? Math.PI : 0);
        vx[i] = vx[i] * 0.4 + Math.cos(t) * v; vy[i] = vy[i] * 0.4 + Math.sin(t) * v; vz[i] = Math.max(vz[i], (150 + random() * 190) * Math.min(1.6, v / T.gust) * 1.15); if (z[i] <= 0) z[i] = 0.5; spin[i] = (random() - 0.5) * 22; by[i] = g.i; wake(w, i); g.n++;
      });
      if (w.extra) api.extras.struck(w, g, from, to, c, s);
      const e = g; w.people.forEach((p) => { if (p.i === e.i) return; const dx = p.x - e.x, dy = p.y - e.y, along = dx * c + dy * s; if (along < from || along >= to) return; const lat = Math.abs(-dx * s + dy * c); if (lat < (34 + along * 0.3) * g.wide) shove(w, p, e, 1 - along / e.R); });
      if (g.r > g.R) { const p = w.people[g.i]; p.stats.best = Math.max(p.stats.best, g.n); w.gusts.splice(q, 1); }
    }
  };
  /** Somebody stands in a gust. */
  const shove = (w, p, g, near1) => {
    const by = w.people[g.i], mate = by.garden === p.garden, k = (mate ? 0.35 : 1) * (p.safe > 0 ? 0.4 : 1), f = 620 * near1 * strength(by) * k * (g.back ? -0.7 : 1); p.ex += Math.cos(g.aim) * f; p.ey += Math.sin(g.aim) * f; p.wind = 1; p.windA = g.aim; g.hit++;
    if (!mate && p.safe <= 0 && near1 > 0.42) { fall(w, p, g.aim, g.i); by.stats.knocked++; }
  };
  /** Head over heels: a second on the ground, and the hat is off for a moment. Then nobody can do it again for a while. */
  const fall = (w, p, angle, by = -1, why = 'gust') => { p.tumble = T.tumble; p.safe = T.tumble + T.safe; p.on = false; p.hat = T.hat; p.duel = -1; p.stats.hats++; w.events.push({ type: 'tumble', i: p.i, by, angle, why, x: p.x, y: p.y }); };

  /* ---------- people ---------- */
  const people = (w, input, dt) => {
    if ((w.brew += dt) >= w.every) { w.brew = 0; if (w.left > 6 && w.mugs.length) { if (w.menu) api.extras.pour(w); for (const m of w.mugs) m.on = true; w.events.push({ type: 'brew' }); } }
    for (const p of w.people) {
      if (w.menu) api.extras.thirst(w, p); else if (!p.cocoa) for (const m of w.mugs) if (m.on && m.garden !== p.garden && p.tumble <= 0 && Math.hypot(p.x - m.x, p.y - m.y) < 40) { m.on = false; p.cocoa = true; p.stats.cocoa++; w.events.push({ type: 'cocoa', i: p.i, garden: m.garden, x: m.x, y: m.y }); break; }
      const o = input[p.i] || { x: 0, y: 0, down: false }, mag = Math.min(1, Math.hypot(o.x, o.y)), way = mag > 0.12 ? Math.atan2(o.y, o.x) : null, busy = p.tumble > 0 || p.sheet > 0;
      p.tumble = Math.max(0, p.tumble - dt); p.safe = Math.max(0, p.safe - dt); p.hat = Math.max(0, p.hat - dt); p.sheet = Math.max(0, p.sheet - dt); p.hop = Math.max(0, p.hop - dt); p.ready = Math.min(1, p.ready + (dt / T.recharge) * p.power ** 0.6 * (p.on ? 0.75 : 1) * (w.net[p.garden] ? 2 : 1)); p.wind = Math.max(0, p.wind - dt * 5);
      if (!p.on && way !== null && !busy) p.face += clamp(turnTo(p.face, way), -16 * dt, 16 * dt);
      if (w.mods.fan && api.extras.carry(w, p, o, way)) p.held = T.tap; // carrying a fan: the button puts it down
      // press: the air comes at once, straight ahead. A press that was short turns into a gust when you let go
      if (o.down && !p.down) { p.held = 0; if (way !== null && Math.abs(turnTo(p.face, way)) < 2.6) p.face = way; p.aim = p.face; }
      if (!o.down && p.down && !busy && p.held < T.tap && !p.lock) { if (p.ready >= 1 || p.cocoa) gust(w, p); else w.events.push({ type: 'empty', i: p.i }); }
      if (o.down) p.held += dt; if (busy && o.down) p.held = Math.max(p.held, T.tap); // a gust never goes off by itself after a fall
      p.down = !!o.down; const was = p.on; p.on = p.down && !busy && !p.fan && !p.lock; if (p.on && !was) w.events.push({ type: 'on', i: p.i });
      if (p.on) { // the aim follows gently when you walk roughly that way, and stays when you walk sideways or back
        if (way !== null) { const d = turnTo(p.aim, way), k = clamp((1.4 - Math.abs(d)) / 0.35, 0, 1); p.aim += clamp(d * 5, -2, 2) * k * dt; } p.face = p.aim;
      } else p.aim = p.face;
      const wade = water(w, p.x, p.y) ? T.wade : 1, speed = (p.on ? T.blowing : T.walk) * wade * (p.hop > 0 ? 0.8 : 1) * (p.sheet > 0 ? 0.6 : 1) * (p.fast > 0 ? 1.55 : 1) * (p.fan ? 0.82 : 1), tx = busy && p.tumble > 0 ? 0 : o.x * speed, ty = busy && p.tumble > 0 ? 0 : o.y * speed, ease = 1 - Math.exp(-dt * (p.tumble > 0 ? 5 : 13));
      p.vx += (tx - p.vx) * ease; p.vy += (ty - p.vy) * ease; const calm = Math.exp(-dt * (p.tumble > 0 ? 3.2 : 5.5)); p.ex *= calm; p.ey *= calm;
      let nx = p.x + (p.vx + p.ex) * dt, ny = p.y + (p.vy + p.ey) * dt; for (const q of w.things) { const dx = nx - q.x, dy = ny - q.y, r = q.r + T.body; if (dx * dx + dy * dy < r * r) { const d = Math.hypot(dx, dy) || 1; nx = q.x + (dx / d) * r; ny = q.y + (dy / d) * r; const side = p.vx * -dy + p.vy * dx >= 0 ? 1 : -1; nx += (-dy / d) * side * mag * 1.6; ny += (dx / d) * side * mag * 1.6; } }
      const far = outside(nx, ny, WALK, out); if (far > 0) { nx -= out.x * far; ny -= out.y * far; }
      const a = ownerAt(w, p.x, p.y), b = ownerAt(w, nx, ny); if (a !== b && p.hop <= 0) for (const q of w.rays) { const s1 = -q.dy * (p.x - CX) + q.dx * (p.y - CY), s2 = -q.dy * (nx - CX) + q.dx * (ny - CY), along = (nx - CX) * q.dx + (ny - CY) * q.dy; if (along > 0 && s1 * s2 <= 0 && q.fences.some((f) => along > f[0] && along < f[1])) { p.hop = 0.36; w.events.push({ type: 'hop', i: p.i }); } }
      const moved = Math.hypot(nx - p.x, ny - p.y); p.stats.walked += moved; p.x = nx; p.y = ny; p.in = b; if (b !== p.garden) p.stats.away += dt;
      // feet rustle through the leaves
      if (moved > 0.8 && p.hop <= 0) near(w, nx - 22, ny - 22, nx + 22, ny + 22, (i) => { const dx = w.x[i] - nx, dy = w.y[i] - ny, d = dx * dx + dy * dy; if (d < 420 && w.z[i] < 6 && w.random() < 0.2) { const l = Math.sqrt(d) || 1; w.vx[i] += (dx / l) * 46 + p.vx * 0.22; w.vy[i] += (dy / l) * 46 + p.vy * 0.22; w.vz[i] = 30 + w.random() * 46; w.z[i] = Math.max(w.z[i], 0.5); wake(w, i); } });
    }
    // nobody stands inside somebody else
    for (let a = 0; a < w.people.length; a++) for (let b = a + 1; b < w.people.length; b++) { const p = w.people[a], q = w.people[b], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (d < 34) { const k = (34 - d) / 2 / (d || 1); p.x -= dx * k; p.y -= dy * k; q.x += dx * k; q.y += dy * k; } }
  };
  /** Steady air pushes people back. Two who blow at each other hold each other up, until one gives in. */
  const pushing = (w, dt) => {
    if (w.mods.backfire) for (const p of w.people) if (p.on) { const f = 640 * strength(p) * dt * (p.dizzy > 0 ? -1 : 1); p.ex -= Math.cos(p.aim) * f; p.ey -= Math.sin(p.aim) * f; }
    const list = w.people; for (const d of w.duels) d.seen = false;
    for (const p of list) if (p.on) for (const q of list) {
      if (p === q || q.tumble > 0) continue; const u = breeze(p, q.x, q.y); if (u < 60) continue; q.wind = Math.max(q.wind, Math.min(1, u / 380)); q.windA = p.aim; const mate = p.garden === q.garden;
      const back = q.on && !(p.dizzy > 0) && !(q.dizzy > 0) ? breeze(q, p.x, p.y) : 0; if (back > 60 && !mate) { if (p.i < q.i) duel(w, p, q, dt); continue; }
      const f = u * (mate ? 0.5 : 1) * (q.safe > 0 ? 0.6 : 1) * 2.7 * dt * (p.dizzy > 0 ? -0.7 : 1); q.ex += Math.cos(p.aim) * f; q.ey += Math.sin(p.aim) * f;
    }
    for (let i = w.duels.length - 1; i >= 0; i--) if (!w.duels[i].seen && (w.duels[i].gone += dt) > 0.25) { list[w.duels[i].a].duel = list[w.duels[i].b].duel = -1; w.duels.splice(i, 1); }
  };
  const duel = (w, p, q, dt) => {
    let d = w.duels.find((e) => e.a === p.i && e.b === q.i); if (!d) { d = { a: p.i, b: q.i, t: 0, lean: (w.random() - 0.5) * 0.24, wave: w.random() * 6, gone: 0 }; w.duels.push(d); w.events.push({ type: 'duel', a: p.i, b: q.i }); }
    d.seen = true; d.gone = 0; d.t += dt; p.duel = q.i; q.duel = p.i; const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, into = (p.vx * ux + p.vy * uy) / T.blowing, from = -(q.vx * ux + q.vy * uy) / T.blowing;
    d.lean += (into * strength(p) - from * strength(q) + (strength(p) - strength(q)) * 1.6) * 0.42 * dt + Math.sin(d.t * 5 + d.wave) * 0.1 * dt; d.lean = clamp(d.lean, -1, 1); d.x = p.x + dx * (0.5 + d.lean * 0.34); d.y = p.y + dy * (0.5 + d.lean * 0.34);
    if (l < 120) { const f = (120 - l) * 9 * dt; p.ex -= ux * f; p.ey -= uy * f; q.ex += ux * f; q.ey += uy * f; } // the air between them pushes back
    near(w, d.x - 70, d.y - 70, d.x + 70, d.y + 70, (i) => { const ax = w.x[i] - d.x, ay = w.y[i] - d.y, r = Math.hypot(ax, ay) || 1; if (r > 70) return; w.wx[i] = w.wx[i] * 0.2 - (ay / r) * 230 - (ax / r) * 110; w.wy[i] = w.wy[i] * 0.2 + (ax / r) * 230 - (ay / r) * 110; if (w.z[i] < 80) w.vz[i] += 700 * dt; if (w.z[i] <= 0) w.z[i] = 0.5; wake(w, i); });
    if (d.t > 0.5 && (Math.abs(d.lean) > 0.62 || d.t > 2.6)) {
      const a = Math.atan2(uy, ux), tie = Math.abs(d.lean) < 0.13, losers = tie ? [p, q] : d.lean > 0 ? [q] : [p]; for (const x of losers) { const y = x === p ? q : p, to = x === p ? a + Math.PI : a; x.ex += Math.cos(to) * 560; x.ey += Math.sin(to) * 560; fall(w, x, to, y.i, 'duel'); if (!tie) y.stats.duels++; } w.events.push({ type: 'duelEnd', tie, x: d.x, y: d.y, a: p.i, b: q.i });
      near(w, d.x - 130, d.y - 130, d.x + 130, d.y + 130, (i) => burst(w, i, d.x, d.y, 130, 330)); d.seen = false; d.gone = 9;
    }
  };
  /** Leaves fly away from a spot. */
  const burst = (w, i, x, y, r, force, up = 1) => { const dx = w.x[i] - x, dy = w.y[i] - y, d = Math.hypot(dx, dy) || 1; if (d > r) return false; const k = (1 - (d / r) * 0.6) / Math.sqrt(w.mass[i]), a = Math.atan2(dy, dx) + (w.random() - 0.5) * 0.7; w.vx[i] += Math.cos(a) * force * k; w.vy[i] += Math.sin(a) * force * k; w.vz[i] = Math.max(w.vz[i], (140 + w.random() * 190) * k * up); if (w.z[i] <= 0) w.z[i] = 0.5; w.spin[i] = (w.random() - 0.5) * 20; w.by[i] = -1; wake(w, i); return true; };

  /* ---------- surprises: always announced, never aimed at a person ---------- */
  /** The biggest pile, somewhere not too close to the middle. */
  const pile = (w) => { let best = 0, x = CX, y = CY + 200; for (let r = 2; r < GH - 2; r++) for (let c = 2; c < GW - 2; c++) { const k = r * GW + c, m = w.cell[k] + w.cell[k - 1] + w.cell[k + 1] + w.cell[k - GW] + w.cell[k + GW] + (w.cell[k - GW - 1] + w.cell[k - GW + 1] + w.cell[k + GW - 1] + w.cell[k + GW + 1]) * 0.7; if (m > best) { const px = (c + 0.5) * CELL, py = (r + 0.5) * CELL; if (Math.hypot(px - CX, py - CY) < 130 || w.things.some((q) => Math.hypot(px - q.x, py - q.y) < q.r + 40)) continue; best = m; x = px; y = py; } } return { x, y, n: best }; };
  const WARN = { wind: 3, dog: 2.8, washing: 2.8, hedgehog: 0 };
  const begin = (w, kind) => {
    const g = { kind, phase: 'warn', t: 0, warn: WARN[kind] ?? api.extras.WARN[kind] }, { random } = w; api.extras.begins[kind]?.(w, g);
    if (kind === 'wind') g.way = random() < 0.5 ? 1 : -1;
    if (kind === 'dog') { const p = pile(w), left = p.x < CX; Object.assign(g, { tx: p.x, ty: p.y, x: left ? -90 : W + 90, y: clamp(p.y + (random() - 0.5) * 160, 150, 830), face: 0, z: 0, jumped: false }); g.face = Math.atan2(p.y - g.y, p.x - g.x); }
    if (kind === 'washing') { const a = [0.42, -0.42, Math.PI - 0.42, Math.PI + 0.42][Math.floor(random() * 4)] + (random() - 0.5) * 0.2, c = Math.cos(a), s = Math.sin(a), l = 1010; Object.assign(g, { a, x0: CX - c * l, y0: CY - s * l, x1: CX + c * l, y1: CY + s * l, cloths: ['sheet', 'shirt', 'sock', 'sheet', 'pants'].map((what, i) => ({ what, at: -i * 150 - random() * 40, off: (random() - 0.5) * 90, x: -200, y: -200, wave: random() * 6, on: -1 })) }); }
    if (kind === 'hedgehog') { const p = pile(w), left = p.x < CX; Object.assign(g, { tx: p.x, ty: p.y, x: left ? 60 : W - 60, y: clamp(p.y, 130, 840), face: left ? 0 : Math.PI, phase: 'walk', grumpy: 0, who: -1 }); }
    w.guest = g; w.events.push({ type: 'warn', kind, g });
  };
  const guest = (w, dt) => {
    const g = w.guest; if (!g) return; g.t += dt; if (g.phase === 'warn') { if (g.t < g.warn) return; g.phase = 'on'; g.t = 0; w.events.push({ type: 'guest', kind: g.kind, g }); }
    const done = () => { w.guest = null; };
    api.extras.guests[g.kind]?.(w, g, dt, done);
    if (g.kind === 'wind') { // round and round: what you lose to one neighbour, you get from the other
      const L = 4.6, k = Math.sin(Math.min(1, g.t / 0.9, (L - g.t) / 0.9) * Math.PI / 2); if (g.t > L) return done(); g.k = k;
      for (let i = 0; i < w.n; i++) { const a = (w.x[i] - CX) / HX, b = (w.y[i] - CY) / HY, l = Math.hypot(b * HX, a * HY) || 1, u = 168 * k; w.wx[i] += (-b * HX / l) * u * g.way; w.wy[i] += (a * HY / l) * u * g.way; if (!w.awake[i] && u > 60 * Math.sqrt(w.mass[i])) wake(w, i); }
      for (const p of w.people) { const a = (p.x - CX) / HX, b = (p.y - CY) / HY, l = Math.hypot(b * HX, a * HY) || 1; p.ex += (-b * HX / l) * g.way * 230 * k * dt; p.ey += (a * HY / l) * g.way * 230 * k * dt; }
    }
    if (g.kind === 'dog') {
      const far = Math.hypot(g.tx - g.x, g.ty - g.y);
      if (!g.jumped) { const s = 560 * dt; g.x += Math.cos(g.face) * s; g.y += Math.sin(g.face) * s; g.z = far < 170 ? Math.sin((1 - far / 170) * Math.PI) * 74 : 0; if (far < 170 && !g.leap) { g.leap = true; w.events.push({ type: 'leap' }); } if (far < 14) { g.jumped = true; g.z = 0; g.t = 0; g.n = 0; near(w, g.x - 160, g.y - 160, g.x + 160, g.y + 160, (i) => { if (burst(w, i, g.x, g.y, 155, 540, 1.1)) g.n++; }); for (const p of w.people) { const d = Math.hypot(p.x - g.x, p.y - g.y); if (d < 90) { const a = Math.atan2(p.y - g.y, p.x - g.x); p.ex += Math.cos(a) * 360; p.ey += Math.sin(a) * 360; if (p.safe <= 0) fall(w, p, a, -1, 'dog'); } } w.events.push({ type: 'splash', x: g.x, y: g.y, n: g.n }); } }
      else if (g.t < 1.5) { g.roll = g.t; } else { if (!g.go) { g.go = true; g.face = g.x < CX ? Math.PI : 0; w.events.push({ type: 'woof' }); } g.x += Math.cos(g.face) * 430 * dt; near(w, g.x - 26, g.y - 26, g.x + 26, g.y + 26, (i) => { if (w.z[i] < 5 && w.random() < 0.25) burst(w, i, g.x, g.y, 40, 90, 0.35); }); if (g.x < -100 || g.x > W + 100) done(); }
    }
    if (g.kind === 'washing') {
      const c = Math.cos(g.a), s = Math.sin(g.a); let busy = false;
      for (const q of g.cloths) { if (q.on >= 0) continue; q.at += 430 * dt; if (q.at > 2060) continue; busy = true; const o = q.off + Math.sin(q.at * 0.006 + q.wave) * 34; q.x = g.x0 + c * q.at - s * o; q.y = g.y0 + s * q.at + c * o; if (q.at < 0) continue;
        near(w, q.x - 75, q.y - 75, q.x + 75, q.y + 75, (i) => { const d = Math.hypot(w.x[i] - q.x, w.y[i] - q.y); if (d < 75) { w.wx[i] += c * 330 * (1 - d / 100); w.wy[i] += s * 330 * (1 - d / 100); w.by[i] = -1; wake(w, i); } });
        for (const p of w.people) if (p.sheet <= 0 && p.safe <= 0 && p.tumble <= 0 && Math.hypot(p.x - q.x, p.y - q.y) < 46) { p.sheet = 2.4; p.safe = 2.4 + T.safe; p.cloth = q.what; p.on = false; q.on = p.i; w.events.push({ type: 'covered', i: p.i, what: q.what, x: p.x, y: p.y }); break; } }
      if (!busy) done();
    }
    if (g.kind === 'hedgehog') {
      const go = (x, y, v) => { const d = Math.hypot(x - g.x, y - g.y); if (d < v * dt + 1) return true; g.face = Math.atan2(y - g.y, x - g.x); g.x += ((x - g.x) / d) * v * dt; g.y += ((y - g.y) / d) * v * dt; return false; };
      if (g.phase === 'walk' && go(g.tx, g.ty, 150)) { g.phase = 'sleep'; g.t = 0; w.events.push({ type: 'sleep', x: g.x, y: g.y }); }
      else if (g.phase === 'sleep') {
        let who = -1, loud = 0; for (const p of w.people) { const u = p.on ? breeze(p, g.x, g.y) : 0; if (u > loud) { loud = u; who = p.i; } if (p.tumble <= 0 && Math.hypot(p.x - g.x, p.y - g.y) < 30) { loud = 900; who = p.i; } } for (const q of w.gusts) { const c = Math.cos(q.aim), s = Math.sin(q.aim), dx = g.x - q.x, dy = g.y - q.y, along = dx * c + dy * s; if (along > 0 && along < q.r && along < q.R * 0.85 && Math.abs(-dx * s + dy * c) < 36 + along * 0.3) { loud = 1200; who = q.i; } }
        if (g.t < 1.5) loud = 0; // still turning round and round: time to see where it lies
        g.grumpy = loud > 130 ? g.grumpy + (loud / 420) * dt : Math.max(0, g.grumpy - dt * 0.4); if (g.grumpy > 0.42 || loud > 1000) { g.phase = 'cross'; g.t = 0; g.who = who; near(w, g.x - 60, g.y - 60, g.x + 60, g.y + 60, (i) => burst(w, i, g.x, g.y, 60, 150)); w.events.push({ type: 'woke', i: who, x: g.x, y: g.y }); } else if (g.t > 13) { g.phase = 'leave'; w.events.push({ type: 'slept' }); }
      } else if (g.phase === 'cross') { const p = w.people[g.who]; if (go(p.x, p.y, 330) || Math.hypot(p.x - g.x, p.y - g.y) < 34) { const a = g.face; p.ex += Math.cos(a) * 320; p.ey += Math.sin(a) * 320; p.stats.pricked++; if (p.tumble <= 0) fall(w, p, a, -1, 'hedgehog'); w.events.push({ type: 'prick', i: p.i, x: p.x, y: p.y }); g.phase = 'leave'; } else if (g.t > 3.4) g.phase = 'leave'; }
      else if (g.phase === 'leave' && go(g.x < CX ? -60 : W + 60, g.y, 190)) done();
    }
  };
  /** Warm air from the chimneys, everywhere at the same moment. */
  const chimneys = (w, dt) => {
    w.puff += dt; const P = 8.5; w.glow = clamp((w.puff - P + 1.8) / 1.8, 0, 1); if (w.puff < P) return; w.puff = 0; let n = 0;
    for (const q of w.things) if (q.garden >= 0) { near(w, q.x - 135, q.y - 135, q.x + 135, q.y + 135, (i) => { const dx = w.x[i] - q.x, dy = w.y[i] - q.y, d = Math.hypot(dx, dy) || 1; if (d > 132) return; n++; const a = Math.atan2(dy, dx) + (w.random() - 0.5) * 0.8, m = Math.sqrt(w.mass[i]); w.vx[i] += Math.cos(a) * (110 + w.random() * 170) / m; w.vy[i] += Math.sin(a) * (110 + w.random() * 170) / m; w.vz[i] = (300 + w.random() * 130) / m; if (w.z[i] <= 0) w.z[i] = 0.5; w.spin[i] = (w.random() - 0.5) * 16; wake(w, i); }); for (const p of w.people) if (Math.hypot(p.x - q.x, p.y - q.y) < 100 && p.hop <= 0) { p.hop = 0.5; } }
    w.events.push({ type: 'puff', n });
  };

  /* ---------- one step ---------- */
  const step = (w, input, dt = 1 / 60) => {
    w.events = []; if (w.over) return w.events; w.t += dt; w.left = Math.max(0, w.seconds - w.t);
    if (!w.last && w.left <= T.last) { w.last = true; w.events.push({ type: 'last' }); }
    grid(w); w.wx.fill(0, 0, w.n); w.wy.fill(0, 0, w.n);
    while (w.falls.length && w.falls[0].t <= w.t) { const f = w.falls.shift(), look = Math.floor(w.random() * 24); for (let g = 0; g < w.N; g++) { const s = edge((4 * (g + f.u)) / w.N, f.f), i = add(w, s.x, s.y, 250 + w.random() * 30, f.kind, look, w.random() * TAU); if (i >= 0) { w.vz[i] = -60; w.spin[i] = (w.random() - 0.5) * 6; } } }
    if (w.gold.length && w.gold[0] <= w.t) { w.gold.shift(); let g = 0; const from = Math.floor(w.random() * w.N); for (let k = 0; k < w.N; k++) { const c = (from + k) % w.N; if (k === 0 || w.count[c] < w.count[g]) g = c; } const s = edge((4 * (g + 0.5)) / w.N, 0.42), i = add(w, s.x, s.y, 280, GOLD, 0, 0); w.events.push({ type: 'gold', garden: g, x: s.x, y: s.y, i }); }
    if (w.agenda.length && w.agenda[0].t <= w.t && !w.guest) { const a = w.agenda.shift(); if (w.left > T.last - 4) begin(w, a.kind); }
    people(w, input, dt); for (const p of w.people) if (p.on) blow(w, p, dt); pushing(w, dt); gusts(w, dt); guest(w, dt); if (w.place.thing === 'chimney') chimneys(w, dt); if (w.extra) api.extras.step(w, dt);
    leaves(w, dt); if (w.extra) api.extras.sweep(w); tally(w);
    if (w.netOn) for (let g = 0; g < w.N; g++) { const c = w.count[g]; if (!w.net[g] && c >= w.fair + Math.max(w.fair * T.full, T.spare)) { w.net[g] = 1; w.events.push({ type: 'net', garden: g }); } else if (w.net[g] && c <= w.fair * T.fine) { w.net[g] = 0; w.events.push({ type: 'open', garden: g }); } }
    if (w.left <= 0) { w.over = true; for (const p of w.people) p.on = false; w.events.push({ type: 'over' }); }
    return w.events;
  };
  /** After the end: whatever is still in the air drops straight down, so nothing changes sides any more. */
/** After the last second: what is in the air drops straight down, and what lies on a line slides off it, always to the side where it already counts. */
  const settle = (w, dt) => {
    let up = 0; const { x, y, z, own, N, rays } = w;
    for (let i = 0; i < w.n; i++) {
      if (z[i] > 0) { z[i] = Math.max(0, z[i] - 170 * dt); w.flip[i] += dt * 5; up++; } w.vx[i] = w.vy[i] = 0; let nx = x[i], ny = y[i];
      for (let k = 0; k < 2; k++) { const q = rays[(own[i] + k) % N], px = nx - CX, py = ny - CY; if (px * q.dx + py * q.dy <= 0) continue; const want = k ? -1 : 1, side = (-q.dy * px + q.dx * py) * want; if (side < 16) { const s = Math.min(16 - side, 46 * dt); nx += -q.dy * want * s; ny += q.dx * want * s; if (s > 0.01) up++; } }
      if (ownerFast(nx, ny, N) === own[i]) { x[i] = nx; y[i] = ny; }
    }
    return up;
  };

  /** Up to `many` prizes, each for somebody else. sums: stats of every person, counts: leaves of their garden. */
  const awards = (list, counts, many = 3, reverse = false) => {
    const n = (v, s, p) => `${v} ${v === 1 ? s : p || s + 's'}`, best = (f, min) => { let at = -1, v = min; list.forEach((s, i) => { const x = f(s, i); if (x > v) { v = x; at = i; } }); return at < 0 ? null : { i: at, v }; }, low = (reverse ? Math.max : Math.min)(...counts);
    const all = [
      ...(reverse ? [['Leaf thief', best((s) => s.home || 0, 20), (v) => `brought ${n(Math.round(v), 'leaf', 'leaves')} home`], ['Biggest heap', best((s, i) => (counts[i] === low ? 1 : 0), 0), () => `${n(low, 'leaf', 'leaves')} of their own`]] : []),
      ['Worst neighbor', best((s) => (reverse ? 0 : s.sent), 20), (v) => `sent ${n(Math.round(v), 'leaf', 'leaves')} next door`], ['Garbage expert', best((s) => s.binned || 0, 9), (v) => `blew ${v} leaves into the truck`], ['Bless you!', best((s) => s.sneezes || 0, 0), (v) => `sneezed ${n(v, 'time')}`], ['Cleanest path', best((s, i) => (!reverse && counts[i] === low ? 1 : 0), 0), () => `only ${n(low, 'leaf', 'leaves')} left`], ['Big puff', best((s) => s.best, 14), (v) => `${v} leaves in one gust`], ['Hat hunter', best((s) => s.knocked, 1), (v) => `blew off ${n(v, 'hat')}`], ['Where is my hat?', best((s) => s.hats, 2), (v) => `lost it ${v} times`],
      ['Hot potato', best((s) => s.gold, 0), () => 'passed on the golden leaf'], ['Hedgehog’s enemy', best((s) => s.pricked, 0), () => 'could not let it sleep'], ['Always visiting', best((s) => s.away, 40), (v) => `${Math.round(v)} seconds in other gardens`], ['Cocoa lover', best((s) => s.cocoa, 2), (v) => `drank ${v} cups at the neighbors’`], ['Always thirsty', best((s) => s.drinks || 0, 2), (v) => `emptied ${v} strange cups`], ['Hot air', best((s) => s.duels, 1), (v) => `won ${v} blowing duels`], ['Wet socks', best((s) => s.wet, 7), (v) => `moved ${v} wet leaves`], ['Long walk', best((s) => s.walked, 9000), (v) => `walked ${Math.round(v / 40)} meters`],
    ].filter((a) => a[1]), given = new Set(), got = [];
    for (const [name, b, text] of all) { if (got.length >= many) break; if (given.has(b.i)) continue; given.add(b.i); got.push({ name, i: b.i, text: text(b.v) }); } return got;
  };
  /** How much stronger the blowers of the smaller team are. */
  const even = (mine, theirs) => (mine >= theirs ? 1 : (theirs / mine) ** 1.5);

  Object.assign(api, { W, H, CX, CY, HX, HY, WALK, ROUND, CELL, GW, GH, MAX, T, PLACES, IDS, WORTH, NORMAL, WET, GOLD, START, FALL, round, edge, outside, water, ownerAt, clamp, turnTo });
  Object.assign(api, { breezeOf: strength, create, grid, leaves, tally, near, wake, add, crossed, breeze, blow, gust, gusts, fall, reachOf, step, settle, awards, even, begin, pile, burst, fall, strength, NORMALLY, CUP });
  if (typeof module !== 'undefined') { module.exports = api; require('./extras.js'); } else (root.Blow = root.Blow || {}).rules = api;
})(typeof window === 'undefined' ? globalThis : window);
