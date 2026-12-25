/* Snowball Fight without a screen: the yard, the penguins, snowballs, gifts, the blizzard. Works in the browser and in Node.
   Lengths are in units (a penguin is 60 wide), time in seconds, y points to the viewer. step() returns what happened, for sounds and snow. */
(function (root) {
  'use strict';
  const { rng } = root.Cozy || require('../shared/core.js');
  const T = {
    r: 30, walk: 300, grip: 12, ice: 0.13,                      // penguin size, speed, how quickly it follows the stick, how little of that is left on ice
    warm: 3, blink: 1, knock: 330,                           // hits a penguin can take, seconds nothing can hit it afterwards, how hard a hit pushes
    ball: 11, speed: 640, reach: 600, big: 30, bigSpeed: 470,   // snowballs: size, speed, how far they fly; the giant one
    ammo: 3, scoop: 1, gap: 0.22, assist: 0.24, lead: 0.4,     // snowballs in hand, seconds to scoop one, seconds between throws, radians a throw bends to a target
    slide: 780, slideTime: 0.3, slideRest: 2.2,                 // a belly slide: speed, length, seconds until the next
    freeze: 2.4, credit: 4,                                     // seconds in the blizzard that cost one warmth; seconds a hit still counts when the cold finishes it
    cloud: 340, dropFall: 0.75, dropRest: 2.2, dropR: 54, chill: 1.7, chillSafe: 4.2, slow: 0.5, // those who are out: a cloud that drops snow, which only slows
    giftLife: 13, giftFall: 1.1, mound: 3, boost: 1.35,
  };
  /** What is in the parcels. n: throws it lasts; t: seconds it lasts. */
  const GIFTS = {
    triple: { name: 'Triple throw', n: 4 }, giant: { name: 'Giant snowball', n: 1 }, rapid: { name: 'Quick mittens', t: 6 }, bouncy: { name: 'Bouncy snowballs', t: 9 },
    shield: { name: 'Snow globe', t: 12 }, cocoa: { name: 'Hot cocoa', t: 5 },
  };
  const ARENAS = {
    garden: { name: 'Back Garden', line: 'Fresh snow and a few good hiding places' },
    pond: { name: 'Frozen Pond', line: 'Careful, the ice is slippery', ice: true },
    pines: { name: 'Pine Wood', line: 'Snowballs stop at the trees', trees: true },
    forts: { name: 'Fort Day', line: 'Snow walls don’t last forever', forts: true },
  };
  const len = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const sizeFor = (n) => (n <= 3 ? { a: 520, b: 330, zoom: 1.3 } : n <= 5 ? { a: 610, b: 385, zoom: 1.13 } : { a: 700, b: 440, zoom: 1 });

  /** A new round. random is a function such as rng(seed). */
  const create = ({ count, arena = 'garden', random }) => {
    const kind = ARENAS[arena], { a, b, zoom } = sizeFor(count), turn = random() * 6.283, blocks = [];
    const w = { arena, kind, a, b, zoom, random, sky: rng(random() * 4294967296), /* clouds have their own luck */ time: 0, penguins: [], balls: [], blocks, gifts: [], drops: [], ice: kind.ice ? { x: 0, y: 0, rx: a * 0.46, ry: b * 0.44 } : null,
      zone: { t: 0, calm: count <= 3 ? 10 : count <= 5 ? 13 : 16, shrink: 34, small: 0.17, hold: 7, last: 9, tx: (random() - 0.5) * a * 0.7, ty: (random() - 0.5) * b * 0.6, f: 1, x: 0, y: 0, rx: a * 1.45, ry: b * 1.45, told: 0 },
      giftIn: 4.5, bag: [], no: 0, over: false, hurry: false, events: [] };
    // starting places: around the yard, as far apart as it allows
    const spots = Array.from({ length: count }, (_, i) => { const at = turn + (i / count) * 6.283; return [Math.cos(at) * a * 0.72, Math.sin(at) * b * 0.68]; });
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    w.penguins = spots.map(([x, y], i) => ({ i, x, y, vx: 0, vy: 0, face: Math.atan2(-y, -x), state: 'walk', t: 0, r: T.r, warm: T.warm, ammo: T.ammo, scoop: 0, gap: 0, want: 0, blink: 0, slideRest: 0, power: null, shield: 0, boost: 0, chill: 0, chillSafe: 0, cold: 0, still: 0, swing: 0, dropRest: 0, last: null, place: 0, off: 0, splats: 0, hits: 0 }));
    // hiding places, never on a starting place and never in a heap
    const free = (x, y, r, gap = 60) => Math.abs(x) < a - r - 40 && Math.abs(y) < b - r - 40 && spots.every(([sx, sy]) => len(sx - x, sy - y) > r + 105) && blocks.every((k) => len(k.x - x, k.y - y) > k.r + r + gap);
    const add = (type, x, y, r) => blocks.push({ id: w.no++, type, x, y, r, hp: type === 'mound' ? T.mound : 99, n: Math.floor(random() * 1000) });
    const scatter = (type, many, size, test = () => true, gap) => { for (let tries = 0, made = 0; made < many && tries < 500; tries++) { const x = (random() * 2 - 1) * a * 0.82, y = (random() * 2 - 1) * b * 0.8, r = size(); if (free(x, y, r, gap) && test(x, y)) { add(type, x, y, r); made++; } } };
    const many = count <= 3 ? 0 : count <= 5 ? 1 : 2, heap = () => 32 + random() * 10;
    if (kind.forts) { // little walls of three heaps, each one turned to the middle
      const walls = 3 + many; for (let i = 0; i < walls; i++) { const at = turn + 0.5 + (i / walls) * 6.283, cx = Math.cos(at) * a * 0.4, cy = Math.sin(at) * b * 0.4, side = at + 1.571; for (const k of [-1, 0, 1]) { const x = cx + Math.cos(side) * k * 56 - Math.cos(at) * Math.abs(k) * 16, y = cy + Math.sin(side) * k * 56 - Math.sin(at) * Math.abs(k) * 16; if (free(x, y, 30, -30)) add('mound', x, y, 30); } }
      scatter('mound', 2 + many, heap);
    } else if (kind.trees) { scatter('tree', 4 + many, () => 25, undefined, 110); scatter('mound', 3 + many, heap); }
    else if (kind.ice) scatter('mound', 5 + many, heap, (x, y) => (x / (w.ice.rx + 30)) ** 2 + (y / (w.ice.ry + 30)) ** 2 > 1);
    else scatter('mound', 6 + many * 2, heap);
    return w;
  };

  /* ---------- questions ---------- */
  const up = (p) => p.state === 'walk' || p.state === 'slide', alive = (w) => w.penguins.filter(up);
  const onIce = (w, x, y) => !!w.ice && ((x - w.ice.x) / w.ice.rx) ** 2 + ((y - w.ice.y) / w.ice.ry) ** 2 < 1;
  /** How deep a place lies in the calm middle, in units: above 0 is safe, below 0 is in the blizzard. */
  const calm = (w, x, y) => { const z = w.zone; if (z.rx < 1) return -len(x - z.x, y - z.y) - 1; return (1 - len((x - z.x) / z.rx, (y - z.y) / z.ry)) * Math.min(z.rx, z.ry); };
  /** Does anything stand between two places? Snow heaps, trees and snowmen do. */
  const blocked = (w, x1, y1, x2, y2, pad = T.ball) => { const dx = x2 - x1, dy = y2 - y1, d2 = dx * dx + dy * dy || 1; return w.blocks.some((k) => { const t = clamp(((k.x - x1) * dx + (k.y - y1) * dy) / d2, 0, 1); return len(x1 + dx * t - k.x, y1 + dy * t - k.y) < k.r + pad; }); };
  /** Where a throw goes: straight ahead, bent a little to whoever stands nearest to that line. */
  const aim = (w, p) => {
    let best = null, off = T.assist; for (const q of w.penguins) { if (q === p || !up(q)) continue; const d = len(q.x - p.x, q.y - p.y); if (d > T.reach * 1.15 || d < 1) continue; const lead = (d / T.speed) * T.lead, at = Math.atan2(q.y + q.vy * lead - p.y, q.x + q.vx * lead - p.x), miss = Math.abs(wrap(at - p.face)); if (miss < off) { off = miss; best = at; } }
    return best ?? p.face;
  };
  const nearest = (w, p) => { let best = null, far = 1e9; for (const q of w.penguins) if (q !== p && up(q)) { const d = len(q.x - p.x, q.y - p.y); if (d < far) { far = d; best = q; } } return best; };

  /* ---------- one moment ---------- */
  /** inputs[i] = { x, y, throw, slide }: the stick, and whether each button was pressed just now. Returns the events of this step. */
  const step = (w, inputs, dt) => {
    const ev = (w.events = []), say = (type, o) => ev.push({ type, ...o }); w.time += dt;
    blizzard(w, dt, say); if (!w.over) parcels(w, dt, say);
    for (const p of w.penguins) { p.t += dt; const input = inputs[p.i]; if (up(p)) control(w, p, input, dt, say); else if (p.state === 'out') { if (p.t > 1.3) { p.state = 'cloud'; p.t = 0; p.vx = p.vy = 0; say('cloud', { i: p.i }); } } else float(w, p, input, dt, say); }
    for (const p of w.penguins) if (up(p)) walk(w, p, dt, say);
    fly(w, dt, say); fall(w, dt, say);
    if (!w.over) for (const p of w.penguins) if (up(p)) { // the blizzard takes warmth, slowly
      if (calm(w, p.x, p.y) < 0) { p.cold += dt; if (p.cold >= T.freeze) { p.cold = 0; p.warm--; p.blink = 0.4; say('frost', { i: p.i, warm: p.warm }); if (p.warm <= 0) out(w, p, p.last && w.time - p.last.t < T.credit ? p.last.by : null, say); } } else p.cold = Math.max(0, p.cold - dt * 2);
    }
    // everybody who went out in this very step shares a place
    const gone = w.penguins.filter((p) => p.state === 'out' && !p.place), still = alive(w).length; gone.forEach((p) => (p.place = still + 1));
    if (!w.over && still <= 1) { w.over = true; w.penguins.forEach((p) => { if (up(p)) p.place = 1; }); w.balls = []; say('end', { winners: w.penguins.filter((p) => p.place === 1).map((p) => p.i) }); }
    return ev;
  };

  const control = (w, p, input, dt, say) => {
    for (const k of ['gap', 'want', 'blink', 'slideRest', 'boost', 'chill', 'chillSafe', 'swing']) p[k] = Math.max(0, p[k] - dt);
    if (p.shield > 0) { p.shield -= dt; if (p.shield <= 0) { p.shield = 0; say('spent', { i: p.i, gift: 'shield' }); } }
    if (p.power && p.power.t != null) { p.power.t -= dt; if (p.power.t <= 0) { say('spent', { i: p.i, gift: p.power.type }); p.power = null; } }
    if (p.ammo < T.ammo) { p.scoop += dt; if (p.scoop >= T.scoop) { p.scoop = 0; p.ammo++; } } else p.scoop = 0;
    let ix = input.x, iy = input.y; const push = len(ix, iy); if (push > 1) { ix /= push; iy /= push; } const ice = onIce(w, p.x, p.y);
    if (p.state === 'slide') { const e = Math.exp(-dt * (ice ? 0.4 : 1.3)); p.vx *= e; p.vy *= e; if (p.t >= T.slideTime * (ice ? 1.5 : 1)) { p.state = 'walk'; p.t = 0; } return; }
    // looking: where the stick points; standing still turns to whoever is nearest
    const to = (at, rate) => { p.face += wrap(at - p.face) * Math.min(1, dt * rate); };
    if (push > 0.2) { p.still = 0; to(Math.atan2(iy, ix), 14); } else { p.still += dt; const q = nearest(w, p); if (q && p.still > 0.12) to(Math.atan2(q.y - p.y, q.x - p.x), 8); }
    if (input.slide && p.slideRest <= 0 && !w.over) { const at = push > 0.2 ? Math.atan2(iy, ix) : p.face; Object.assign(p, { state: 'slide', t: 0, face: at, vx: Math.cos(at) * T.slide, vy: Math.sin(at) * T.slide, slideRest: T.slideRest, want: 0 }); say('slide', { i: p.i }); return; }
    if (input.throw) p.want = 0.18; // a press just before the hand is free still counts
    const type = p.power?.type; if (p.want > 0 && p.gap <= 0 && !w.over && (p.ammo > 0 || type === 'rapid')) {
      const at = aim(w, p), big = type === 'giant', shots = type === 'triple' ? [-0.24, 0, 0.24] : [0]; p.want = 0; p.gap = type === 'rapid' ? 0.13 : T.gap; p.swing = 0.22; p.face = at; if (type !== 'rapid') p.ammo--;
      for (const s of shots) { const d = at + s, v = big ? T.bigSpeed : T.speed; w.balls.push({ id: w.no++, by: p.i, x: p.x + Math.cos(d) * (p.r + 4), y: p.y + Math.sin(d) * (p.r + 4), vx: Math.cos(d) * v, vy: Math.sin(d) * v, r: big ? T.big : T.ball, big, bounce: type === 'bouncy' ? 2 : 0, left: T.reach * (type === 'bouncy' ? 1.5 : big ? 1.25 : 1), far: T.reach, age: 0 }); }
      say('throw', { i: p.i, big, many: shots.length }); if (p.power && p.power.n != null && --p.power.n <= 0) { say('spent', { i: p.i, gift: type }); p.power = null; }
    }
    const speed = T.walk * (p.boost > 0 ? T.boost : 1) * (p.chill > 0 ? T.slow : 1) * (w.over ? 0.5 : 1), e = 1 - Math.exp(-dt * T.grip * (ice ? T.ice : 1)); p.vx += (ix * speed - p.vx) * e; p.vy += (iy * speed - p.vy) * e;
  };

  /** Moves a penguin, and keeps it out of heaps, trees, the fence and each other. */
  const walk = (w, p, dt, say) => {
    p.x += p.vx * dt; p.y += p.vy * dt;
    for (const k of w.blocks) { const dx = p.x - k.x, dy = p.y - k.y, d = len(dx, dy) || 1, over = p.r * 0.82 + k.r - d; if (over <= 0) continue; const nx = dx / d, ny = dy / d; p.x += nx * over; p.y += ny * over; const into = p.vx * nx + p.vy * ny; if (into < 0) { p.vx -= nx * into; p.vy -= ny * into; if (p.state === 'slide' && into < -300) { p.state = 'walk'; p.t = 0; p.vx *= 0.3; p.vy *= 0.3; say('bonk', { i: p.i, x: k.x, y: k.y }); } } }
    for (const q of w.penguins) { if (q.i <= p.i || !up(q)) continue; const dx = q.x - p.x, dy = q.y - p.y, d = len(dx, dy) || 1, over = (p.r + q.r) * 0.9 - d; if (over <= 0) continue; const nx = dx / d, ny = dy / d; p.x -= nx * over / 2; p.y -= ny * over / 2; q.x += nx * over / 2; q.y += ny * over / 2; }
    const ex = w.a - p.r, ey = w.b - p.r; if (Math.abs(p.x) > ex) { p.x = clamp(p.x, -ex, ex); p.vx = 0; } if (Math.abs(p.y) > ey) { p.y = clamp(p.y, -ey, ey); p.vy = 0; }
  };

  /** Snowballs in the air. */
  const fly = (w, dt, say) => {
    for (const b of w.balls) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.left -= len(b.vx, b.vy) * dt; b.age += dt;
      if (Math.abs(b.x) > w.a + 4 || Math.abs(b.y) > w.b + 4) { // over the fence, unless it bounces
        if (b.bounce > 0) { b.bounce--; if (Math.abs(b.x) > w.a + 4) { b.vx = -b.vx; b.x = clamp(b.x, -w.a - 4, w.a + 4); } if (Math.abs(b.y) > w.b + 4) { b.vy = -b.vy; b.y = clamp(b.y, -w.b - 4, w.b + 4); } say('boing', { x: b.x, y: b.y }); }
        else { b.gone = true; say('poof', { x: b.x, y: b.y, big: b.big, fence: true }); continue; }
      }
      for (const k of w.blocks) {
        const dx = b.x - k.x, dy = b.y - k.y, d = len(dx, dy) || 1; if (d > k.r + b.r - 3) continue;
        if (k.type === 'mound') { k.hp -= b.big ? 9 : 1; if (k.hp <= 0) { k.gone = true; say('crumble', { x: k.x, y: k.y, r: k.r }); } else say('chip', { id: k.id, x: b.x, y: b.y }); } else say('chip', { id: k.id, x: b.x, y: b.y, hard: true });
        if (b.big && k.type === 'mound') continue; // the giant one rolls straight through
        if (b.bounce > 0) { b.bounce--; const nx = dx / d, ny = dy / d, into = b.vx * nx + b.vy * ny; b.vx -= 2 * into * nx; b.vy -= 2 * into * ny; b.x = k.x + nx * (k.r + b.r); b.y = k.y + ny * (k.r + b.r); say('boing', { x: b.x, y: b.y }); } else { b.gone = true; say('poof', { x: b.x, y: b.y, big: b.big }); }
        break;
      }
      if (w.blocks.some((k) => k.gone)) w.blocks = w.blocks.filter((k) => !k.gone);
      if (b.gone || w.over) continue;
      for (const q of w.penguins) { if (q.i === b.by || q.state !== 'walk' || q.blink > 0 || len(q.x - b.x, q.y - b.y) > q.r + b.r) continue; strike(w, b, q, say); break; } // a sliding penguin is too low to hit
      if (!b.gone && b.left <= 0) { b.gone = true; say('poof', { x: b.x, y: b.y, big: b.big }); }
    }
    w.balls = w.balls.filter((b) => !b.gone);
  };
  const strike = (w, b, q, say) => {
    b.gone = true; const v = len(b.vx, b.vy) || 1, nx = b.vx / v, ny = b.vy / v;
    if (q.shield > 0) { q.shield = 0; q.blink = 0.35; say('block', { i: q.i, by: b.by, x: b.x, y: b.y }); return; }
    q.warm = Math.max(0, q.warm - (b.big ? 2 : 1)); q.blink = T.blink; q.vx += nx * T.knock * (b.big ? 1.9 : 1); q.vy += ny * T.knock * (b.big ? 1.9 : 1); q.last = { by: b.by, t: w.time }; w.penguins[b.by].hits++;
    say('hit', { i: q.i, by: b.by, big: b.big, x: b.x, y: b.y, nx, ny, warm: q.warm }); if (q.warm <= 0) out(w, q, b.by, say);
  };
  /** All snow now: a snowman stays where the penguin stood, and its player comes back as a cloud. */
  const out = (w, p, by, say) => {
    Object.assign(p, { state: 'out', t: 0, off: w.time, vx: 0, vy: 0, power: null, shield: 0, warm: 0, cold: 0 }); w.blocks.push({ id: w.no++, type: 'snowman', owner: p.i, x: p.x, y: p.y, r: 28, hp: 99, n: 0 }); say('out', { i: p.i, by });
  };

  /* ---------- the blizzard ---------- */
  const blizzard = (w, dt, say) => {
    const z = w.zone; if (!w.over) z.t += dt * (w.hurry ? 2.4 : 1); const t = z.t - z.calm;
    z.f = t < 0 ? 1 : t < z.shrink ? 1 - (1 - z.small) * (t / z.shrink) : t < z.shrink + z.hold ? z.small : Math.max(0, z.small * (1 - (t - z.shrink - z.hold) / z.last));
    const k = Math.min(1, (1 - z.f) / (1 - z.small)); z.x = z.tx * k; z.y = z.ty * k; z.rx = w.a * 1.45 * z.f; z.ry = w.b * 1.45 * z.f;
    if (!z.told && t > -3) { z.told = 1; say('storm', { seconds: 3 }); } if (z.told === 1 && t > z.shrink + z.hold) { z.told = 2; say('storm', { last: true, seconds: 3 }); }
  };

  /* ---------- parcels ---------- */
  const parcels = (w, dt, say) => {
    const n = w.penguins.length, live = alive(w);
    w.giftIn -= dt; if (w.giftIn <= 0 && w.gifts.length < 2 + Math.floor(n / 3) && w.zone.f > 0.1) {
      w.giftIn = Math.max(3, 6.4 - n * 0.35);
      for (let tries = 0; tries < 30; tries++) {
        const z = w.zone, at = w.random() * 6.283, far = Math.sqrt(w.random()) * 0.8, x = z.x + Math.cos(at) * z.rx * far, y = z.y + Math.sin(at) * z.ry * far;
        if (Math.abs(x) > w.a - 70 || Math.abs(y) > w.b - 70 || w.blocks.some((k) => len(k.x - x, k.y - y) < k.r + 46) || live.some((p) => len(p.x - x, p.y - y) < 120) || w.gifts.some((g) => len(g.x - x, g.y - y) < 150)) continue;
        if (!w.bag.length) { w.bag = Object.keys(GIFTS); for (let i = w.bag.length - 1; i > 0; i--) { const j = Math.floor(w.random() * (i + 1)); [w.bag[i], w.bag[j]] = [w.bag[j], w.bag[i]]; } }
        let type = w.bag.pop(); if (type === 'cocoa' && live.every((p) => p.warm >= T.warm)) type = w.bag.length ? w.bag.pop() : 'triple'; // cocoa only when somebody is cold
        const g = { id: w.no++, type, x, y, t: 0, wait: T.giftFall }; w.gifts.push(g); say('parcel', { id: g.id, gift: type, x, y }); break;
      }
    }
    for (const g of w.gifts) {
      g.t += dt; if (g.wait > 0) { g.wait -= dt; if (g.wait <= 0) say('landed', { x: g.x, y: g.y }); continue; }
      const p = live.find((q) => len(q.x - g.x, q.y - g.y) < q.r + 24); if (p) { g.gone = true; open(w, p, g.type, say); } else if (g.t > T.giftLife) { g.gone = true; say('melt', { x: g.x, y: g.y }); }
    }
    w.gifts = w.gifts.filter((g) => !g.gone);
  };
  const open = (w, p, type, say) => {
    const g = GIFTS[type]; if (type === 'shield') p.shield = g.t; else if (type === 'cocoa') { p.warm = Math.min(T.warm, p.warm + 1); p.boost = g.t; p.cold = 0; p.chill = 0; } else p.power = { type, ...(g.n ? { n: g.n } : { t: g.t }) };
    if (type === 'rapid' || type === 'triple') p.ammo = T.ammo; say('gift', { i: p.i, gift: type, warm: p.warm });
  };

  /* ---------- clouds, for those who are out ---------- */
  const float = (w, p, input, dt, say) => {
    p.dropRest = Math.max(0, p.dropRest - dt); const e = 1 - Math.exp(-dt * 4.5); p.vx += (input.x * T.cloud - p.vx) * e; p.vy += (input.y * T.cloud - p.vy) * e; p.x = clamp(p.x + p.vx * dt, -w.a - 30, w.a + 30); p.y = clamp(p.y + p.vy * dt, -w.b - 30, w.b + 30);
    if (len(input.x, input.y) > 0.2) p.face = Math.atan2(input.y, input.x);
    if ((input.throw || input.slide) && p.dropRest <= 0 && !w.over && p.t > 0.4) { p.dropRest = T.dropRest; w.drops.push({ id: w.no++, by: p.i, x: p.x, y: p.y, t: T.dropFall }); say('drop', { i: p.i }); }
  };
  /** Snow that a cloud let go. It slows whoever it lands on, and never costs warmth. */
  const fall = (w, dt, say) => {
    for (const d of w.drops) { d.t -= dt; if (d.t > 0) continue; d.gone = true; const got = w.over ? [] : w.penguins.filter((q) => q.state === 'walk' && q.chillSafe <= 0 && len(q.x - d.x, q.y - d.y) < T.dropR); got.forEach((q) => { q.chill = T.chill; q.chillSafe = T.chillSafe; }); w.penguins[d.by].splats += got.length; say('splat', { by: d.by, x: d.x, y: d.y, got: got.map((q) => q.i) }); }
    w.drops = w.drops.filter((d) => !d.gone);
  };

  /** Points of a finished round, one entry per penguin: { place, base, knocked, points }. knocked is how many each one turned into a snowman. */
  const score = (w, knocked) => w.penguins.map((p, i) => { const n = w.penguins.length, base = p.place === 1 ? 3 : p.place === 2 && n >= 3 ? 2 : p.place === 3 && n >= 4 ? 1 : 0; return { place: p.place, base, knocked: knocked[i], points: base + knocked[i] }; });
  /** Which yards a game visits. The very first one is the plain garden; none comes twice in a row. */
  const route = (rounds, random, first) => { const all = Object.keys(ARENAS), list = []; let bag = []; for (let i = 0; i < rounds; i++) { if (!bag.length) { bag = all.slice(); for (let k = bag.length - 1; k > 0; k--) { const j = Math.floor(random() * (k + 1)); [bag[k], bag[j]] = [bag[j], bag[k]]; } if (bag.at(-1) === list.at(-1)) bag.reverse(); if (!i && first) { bag = bag.filter((x) => x !== 'garden'); bag.push('garden'); } } list.push(bag.pop()); } return list; };

  const api = { T, GIFTS, ARENAS, create, step, up, alive, onIce, calm, blocked, aim, nearest, score, route, wrap };
  if (typeof module !== 'undefined') module.exports = api; else root.SnowRules = api;
})(typeof window === 'undefined' ? globalThis : window);
