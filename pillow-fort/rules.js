/* The whole pillow fight without a screen, 60 steps a second. game.js shows it, ai.js plays it, test.js checks it.
   The floor is flat: x to the right, y towards the viewer, z up. Everything that happens is reported in the list that step() returns. */
(function (root) {
  'use strict';
  const rooms = typeof module !== 'undefined' ? require('./rooms.js') : root.Fort.rooms;
  const { PI, min, max, abs, cos, sin, atan2, hypot: len } = Math, clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, turn = (a) => atan2(sin(a), cos(a));

  const T = {
    kid: 24, body: 22, pillow: 17, speed: 270, light: 320, scared: 365, grip: 12,  // light: with empty hands. scared: just after being hit
    slow: 0.3, tap: 0.2, full: 0.75,                       // holding: walking pace, how long still counts as a tap, seconds from a tap to full strength
    quick: [400, 328], strong: [770, 820],                  // speed and reach of a tap and of a full throw
    rest: 0.7, help: [0.24, 0.15], tumble: 0.7, safe: 3.5, // help: how far (radians) a throw may bend towards somebody, for a tap and a full throw
    through: 0.6,                                           // a throw stronger than this goes through a pillow that somebody holds in front
    parry: 140, hands: 0.32, handsRest: 0.85,
    reach: 52,                                              // this close to a fort you throw over it
    prop: 1.5, cold: 2.3, chill: 2,
    warm: [1, 0.8, 0.62, 0.46, 0.32, 0.19, 0], pull: [42, 59, 74, 88, 100, 111], warn: 4,
    huge: { speed: 430, r: 50 }, cloud: { r: 125, t: 4 }, dream: { speed: 235, r: 22, rest: 6.5 },
    more: [0, 0, 0, 0, 0, 1, 1, 1, 1],                     // pillows on top of one for each child who is awake
    first: 10, every: [13, 19], surprise: [15, 22], again: [15, 23], lastSurprise: 86,
    parent: { warn: 3.2, on: 2.5, grace: 0.5 }, cat: { warn: 2.6, speed: 185 }, lamp: { warn: 2.4, on: 11 },
  };
  const KINDS = ['huge', 'feather', 'boomerang'], GUESTS = ['parent', 'cat', 'lamp'];

  /* ---------- places ---------- */
  /** Distance from a point to a piece (below zero inside it), and the way out. */
  const gap = (o, x, y) => {
    const dx = x - o.x, dy = y - o.y;
    if (o.r) { const d = len(dx, dy) || 1e-6; return { d: d - o.r, nx: dx / d, ny: dy / d }; }
    if (o.round) { const d = len(dx / o.w, dy / o.h) || 1e-6, nx = dx / o.w / o.w, ny = dy / o.h / o.h, n = len(nx, ny) || 1; return { d: (d - 1) * min(o.w, o.h), nx: nx / n, ny: ny / n }; }
    const ax = abs(dx) - o.w, ay = abs(dy) - o.h, sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1;
    if (ax > 0 && ay > 0) { const d = len(ax, ay); return { d, nx: (ax / d) * sx, ny: (ay / d) * sy }; }
    return ax > ay ? { d: ax, nx: sx, ny: 0 } : { d: ay, nx: 0, ny: sy };
  };
  const standing = (w) => { if (w.wallsAt !== w.nav) { w.wallsAt = w.nav; w.walls = [...w.solids, ...w.forts.filter((f) => f.up)]; } return w.walls; };
  const room = (w, x, y) => { let d = min(w.hw - abs(x), w.hh - abs(y)); for (const o of standing(w)) d = min(d, gap(o, x, y).d); return d; };
  /** Can a pillow fly straight from one point to another? */
  const clear = (w, x1, y1, x2, y2, pad = 14, list = standing(w)) => {
    const dx = x2 - x1, dy = y2 - y1;
    for (const o of list) {
      let a = 0, b = 1; const W = (o.w || o.r) + pad, H = (o.h || o.r) + pad; let miss = false;
      for (const [p, d, half, c] of [[x1, dx, W, o.x], [y1, dy, H, o.y]]) {
        if (abs(d) < 1e-6) { if (abs(p - c) > half) { miss = true; break; } } else { let t1 = (c - half - p) / d, t2 = (c + half - p) / d; if (t1 > t2) [t1, t2] = [t2, t1]; a = max(a, t1); b = min(b, t2); if (a > b) { miss = true; break; } }
      }
      if (!miss) return false;
    }
    return true;
  };
  /** Is this place still covered by the blanket? soon: also after the pull that was announced. */
  const warm = (w, x, y, inset = 0, soon = false) => { const f = soon && w.warn ? T.warm[w.stage + 1] : T.warm[w.stage]; return abs(x) <= w.hw * f - inset && abs(y) <= w.hh * f - inset; };
  /** A free place on the blanket. score decides between several. */
  const spot = (w, score = () => 0, tries = 26) => {
    const f = T.warm[min(w.stage + (w.warn ? 1 : 0), T.warm.length - 2)]; let best = null, top = -1e9;
    for (let n = 0; n < tries || (!best && n < 200); n++) { const x = (w.random() * 2 - 1) * max(30, w.hw * f - 45), y = (w.random() * 2 - 1) * max(24, w.hh * f - 45); if (room(w, x, y) < 26) continue; const v = score(x, y); if (v > top) { top = v; best = { x, y }; } }
    return best || { x: 0, y: 60 };
  };

  /* ---------- a new round ---------- */
  /** Where everybody starts: round the room at the same distance, never against furniture. Teams start on their own half. */
  const starts = (w, teams) => {
    const n = w.count, on = (a) => { for (let r = 1; r > 0.5; r -= 0.03) { const x = cos(a) * w.hw * 0.8 * r, y = sin(a) * w.hh * 0.76 * r; if (room(w, x, y) > 36 && w.springs.every((s) => gap(s, x, y).d > 20)) return { x, y, r }; } return null; };
    let best = null, top = -1e9;
    if (teams) {
      const out = []; for (const t of [0, 1]) { const mine = teams.map((x, i) => (x === t ? i : -1)).filter((i) => i >= 0), m = mine.length; mine.forEach((i, j) => { for (let k = 0; k < 40 && !out[i]; k++) { const a = (t ? 0 : PI) + (m > 1 ? ((j + 0.5) / m - 0.5) * 2.3 : 0) + ((k % 2 ? 1 : -1) * k) / 60; out[i] = on(a); if (out[i] && out.some((o, q) => o && q !== i && len(o.x - out[i].x, o.y - out[i].y) < 80)) out[i] = null; } if (!out[i]) out[i] = spot(w, (x) => (t ? x : -x)); }); }
      return out;
    }
    for (let k = 0; k < 48; k++) { if (w.room.turns && w.room.turns[n] !== undefined && w.room.turns[n] !== k) continue; // measured to be the fairest
      const list = Array.from({ length: n }, (_, i) => { const a = (k / 48 / n + i / n) * 2 * PI; let p = null; for (let j = 0; j < 9 && !(p && p.r > 0.93); j++) { const q = on(a + (j % 2 ? 0.045 : -0.045) * Math.ceil(j / 2)); if (q && (!p || q.r > p.r + 0.02)) p = q; } return p; }); if (list.some((p) => !p)) continue;
      let near = 1e9, far = 0; list.forEach((p, i) => { const d = min(...list.filter((_, j) => j !== i).map((q) => len(p.x - q.x, p.y - q.y))); near = min(near, d); far = max(far, d); });
      const v = near - (far - near) * 0.8 - (max(...list.map((p) => p.r)) - min(...list.map((p) => p.r))) * 200; if (v > top) { top = v; best = list; }
    }
    return best;
  };
  /**
   * create({ count, room, hearts, extra: [one per kid], teams: [0, 1, ...] or null, guests: order of surprises or null, seats: who starts where, random })
   */
  const create = ({ count, room: id = 'bedroom', hearts = 3, extra = [], teams = null, guests = GUESTS, seats = null, random = Math.random }) => {
    const w = { ...rooms.build(id, count), count, random, teams, guests, time: 0, clock: 0, stage: 0, warn: 0, nav: 1, kids: [], pillows: [], clouds: [], dreams: [], events: [], guest: null, over: false, hurry: false, ids: 1, bag: [], visits: 0, vacuum: null };
    const places = starts(w, teams); w.places = places;
    for (let i = 0; i < count; i++) {
      const p = places[teams || !seats ? i : seats[i]], n = clamp(hearts + (extra[i] || 0), 1, 12);
      w.kids.push({ i, team: teams ? teams[i] : null, x: p.x, y: p.y, z: 0, vx: 0, vy: 0, face: atan2(-p.y, -p.x), hearts: n, full: n, hold: 'plain', uses: 0, charge: -1, rest: 0, safe: 0, tumble: 0, hands: 0, handsRest: 0, state: 'up', cold: 0, air: 0, sneeze: 0, dreamSafe: 0, was: false, want: false, place: 0, hits: 0, bare: 0, due: 0, still: 0, caught: false, dream: null, coldFeet: 0 });
    }
    const more = T.more[count]; w.more = more;
    for (let j = 0; j < more; j++) { const a = ((j + 0.5) / more) * 2 * PI; let p = { x: cos(a) * w.hw * 0.33, y: sin(a) * w.hh * 0.38 }; if (room(w, p.x, p.y) < 24) p = spot(w, (x, y) => -len(x - p.x, y - p.y)); add(w, 'plain', p.x, p.y); }
    w.special = T.first; w.surprise = mix(...T.surprise, random()); if (w.room.vacuum) { const p = spot(w, (x, y) => room(w, x, y)); w.vacuum = { x: p.x, y: p.y, a: random() * 6.28, load: [], t: 0 }; }
    return w;
  };
  const add = (w, kind, x, y, o = {}) => { const p = { id: w.ids++, kind, state: 'lie', x, y, z: 0, vx: 0, vy: 0, vz: 0, spin: w.random() * 6, turn: 0, by: -1, team: null, t: 9, gone: 0, reach: 0, power: 0, hit: null, uses: kind === 'boomerang' ? 2 : 0, lost: 0, ...o }; w.pillows.push(p); return p; };
  /** A fresh pillow falls from above. */
  const fresh = (w, kind, p) => { const q = add(w, kind, p.x, p.y, { state: 'drop', z: 520, vz: -60 }); w.events.push({ type: 'drop', p: q }); return q; };

  /* ---------- what can happen to a child ---------- */
  const up = (k) => k.state === 'up', foes = (w, a, b) => a !== b && (!w.teams || w.kids[a].team !== w.kids[b].team), say = (w, type, o) => w.events.push({ type, ...o });
  const lose = (w, k, why, by = -1) => {
    k.hearts--; k.safe = T.safe; k.charge = -1; k.want = false; k.cold = 0; say(w, 'heart', { i: k.i, why, by, left: k.hearts });
    if (k.hearts > 0) return;
    k.state = 'sleep'; k.safe = 0; k.tumble = 0; w.fell.push(k); if (k.hold) { add(w, k.hold, k.x, k.y, { vz: 160, z: 20, uses: k.uses || (k.hold === 'boomerang' ? 2 : 0), t: 0 }); k.hold = null; } k.hands = 0;
    const X = w.hw + 34, Y = w.hh + 30, sx = X - abs(k.x), sy = Y - abs(k.y); k.dream = { x: sx < sy ? (k.x < 0 ? -X : X) : k.x, y: sx < sy ? k.y : k.y < 0 ? -Y : Y, rest: 3, turn: 0 }; say(w, 'sleep', { i: k.i, by, why });
  };
  const shove = (k, nx, ny, v, t) => { k.vx = nx * v; k.vy = ny * v; k.tumble = max(k.tumble, t); k.charge = -1; };
  const struck = (w, k, p, nx, ny) => { // a pillow reaches a child
    if (k.safe > 0) { say(w, 'boing', { i: k.i, x: p.x, y: p.y }); return false; }
    const power = p.kind === 'huge' ? 1 : p.power;
    // a pillow in your arms stops a quick throw from the front; it is knocked out of your hands
    if (p.kind === 'plain' && power <= T.through && k.hold && k.charge < 0 && k.tumble <= 0 && -nx * cos(k.face) - ny * sin(k.face) > 0.3) { add(w, k.hold, k.x - nx * 10, k.y - ny * 10, { uses: k.uses, z: 34, vz: 300, vx: nx * 130 - ny * 90, vy: ny * 130 + nx * 90, t: 0, turn: 9 }); k.hold = null; k.uses = 0; k.rest = 0.35; shove(k, nx, ny, 190, 0.24); say(w, 'block', { i: k.i, by: p.by, x: p.x, y: p.y, nx, ny }); return false; }
    shove(k, nx, ny, 420 + power * 260, T.tumble); if (p.by >= 0) w.kids[p.by].hits++;
    say(w, 'hit', { i: k.i, by: p.by, x: p.x, y: p.y, nx, ny, power, kind: p.kind, left: k.hearts - 1 }); lose(w, k, 'pillow', p.by); return true;
  };
  const burst = (w, x, y) => { w.clouds.push({ x, y, r: T.cloud.r, t: T.cloud.t, age: 0 }); say(w, 'burst', { x, y }); };
  const batter = (w, f, force, nx, ny, by = -1) => {
    f.hp -= force; if (f.hp > 0) { say(w, 'wobble', { f, nx, ny, force }); return; }
    f.up = false; f.hp = 0; f.prop = 0; w.nav++; say(w, 'topple', { f, nx, ny, by });
  };

  /* ---------- throwing ---------- */
  /** You throw over whatever you stand right behind. That is what makes a fort a fort. */
  const mine = (w, k) => standing(w).filter((o) => gap(o, k.x, k.y).d < T.reach);
  /** Can this child throw straight at a place? */
  const lane = (w, k, x, y, pad = 14) => { const own = mine(w, k); return clear(w, k.x, k.y, x, y, pad, own.length ? standing(w).filter((o) => !own.includes(o)) : standing(w)); };
  /** Where a throw will really go: straight ahead, bent a little towards somebody who is almost in front. */
  const aim = (w, k, power, help = true) => {
    const speed = mix(T.quick[0], T.strong[0], power), reach = mix(T.quick[1], T.strong[1], power); let best = null, top = 1e9; const most = mix(T.help[0], T.help[1], power);
    if (help) for (const o of w.kids) {
      if (!up(o) || !foes(w, k.i, o.i)) continue; const d0 = len(o.x - k.x, o.y - k.y); if (d0 > reach + 60 || d0 < 1) continue;
      const t = d0 / speed, x = o.x + o.vx * t * 0.6, y = o.y + o.vy * t * 0.6, off = turn(atan2(y - k.y, x - k.x) - k.face), wide = most + min(0.5, 30 / d0); if (abs(off) > wide || !lane(w, k, o.x, o.y, 6)) continue;
      const v = abs(off) + d0 * 0.0003 + (o.safe > 0.6 ? 0.3 : 0); if (v < top) { top = v; best = { off, o }; }
    }
    return { face: k.face + (best ? clamp(best.off, -most, most) : 0), speed, reach, at: best && best.o };
  };
  const strength = (k) => clamp((k.charge - T.tap) / T.full, 0, 1);
  const toss = (w, k, help) => {
    const power = strength(k), a = aim(w, k, power, help), kind = k.hold, c = cos(a.face), s = sin(a.face); let blocked = 0;
    k.hold = null; k.charge = -1; k.want = false; k.rest = T.rest; k.face = a.face;
    // a throw at the right moment knocks away what is coming in
    for (const p of w.pillows) { if (p.state !== 'fly' || p.kind === 'huge' || p.by < 0 || !foes(w, k.i, p.by)) continue; const dx = p.x - k.x, dy = p.y - k.y, d = len(dx, dy) || 1; if (d < T.parry && dx * c + dy * s > d * 0.15 && p.vx * dx + p.vy * dy < 0) { rest(w, p, (dx / d) * 260 + s * 120, (dy / d) * 260 - c * 120, 330); blocked++; say(w, 'parry', { i: k.i, by: p.by, x: p.x, y: p.y }); } }
    const o = { state: 'fly', x: k.x + c * 26, y: k.y + s * 26, z: 44, by: k.i, team: k.team, power, t: 0, reach: a.reach, over: mine(w, k), uses: k.uses || 0, hit: new Set(), turn: 9 + power * 9, face: a.face }; let v = a.speed;
    if (kind === 'huge') { v = T.huge.speed; o.reach = 9999; o.x = k.x + c * 50; o.y = k.y + s * 50; }
    if (kind === 'boomerang') { o.uses = (o.uses || 2) - 1; o.from = { x: k.x, y: k.y }; o.far = 430 + power * 220; o.time = 1.35 + power * 0.25; o.side = w.random() < 0.5 ? -1 : 1; }
    k.uses = 0; add(w, kind, o.x, o.y, { ...o, vx: c * v, vy: s * v }); say(w, 'throw', { i: k.i, power, kind, face: a.face, blocked });
  };
  /** The pillow is no longer dangerous: it bounces and comes to rest. */
  const rest = (w, p, vx = 0, vy = 0, vz = 0) => { Object.assign(p, { state: 'lie', vx, vy, vz, z: max(p.z, 4), t: 0, by: -1, team: null, hit: null }); if (p.kind === 'huge') { p.gone = 1e9; } };
  const inside = (w, k) => { for (const o of standing(w)) { const g = gap(o, k.x, k.y); if (g.d < T.kid) { const m = T.kid - g.d; k.x += g.nx * m; k.y += g.ny * m; const v = k.vx * g.nx + k.vy * g.ny; if (v < 0) { k.vx -= g.nx * v; k.vy -= g.ny * v; } } } k.x = clamp(k.x, -w.hw + T.kid, w.hw - T.kid); k.y = clamp(k.y, -w.hh + T.kid, w.hh - T.kid); };

  const moveKid = (w, k, inp, dt, frozen) => {
    const d = k; for (const n of ['safe', 'rest', 'hands', 'handsRest', 'dreamSafe', 'sneeze', 'coldFeet']) if (d[n] > 0) d[n] -= dt;
    let x = clamp(inp.x || 0, -1, 1), y = clamp(inp.y || 0, -1, 1); const m = len(x, y); if (m > 1) { x /= m; y /= m; } const press = (inp.down && !k.was) || inp.tap, go = (k.was && !inp.down) || (inp.tap && !inp.down); k.was = !!inp.down;
    if (inp.cancel) { k.charge = -1; k.want = false; }
    if (frozen) { // the parent is looking
      k.vx *= 0.8; k.vy *= 0.8; k.charge = -1; k.want = false; k.late = 0; k.fidget = m > 0.3 ? (k.fidget || 0) + dt : 0; const g = w.guest; if (g.t > T.parent.grace && !k.caught && k.air <= 0 && (k.fidget > 0.1 || press)) { k.caught = true; if (k.safe <= 0) { say(w, 'caught', { i: k.i }); lose(w, k, 'parent'); } }
    } else if (k.air > 0) { k.air -= dt; if (k.air <= 0) { k.air = 0; k.z = 0; say(w, 'landed', { i: k.i }); } else { const q = 1 - k.air / 0.8; k.z = 118 * 4 * q * (1 - q); if (m > 0.2) k.face = atan2(y, x); } } else if (k.tumble > 0) { k.tumble -= dt; const e = Math.exp(-dt * 3.6); k.vx *= e; k.vy *= e; } else {
      const cloudy = w.clouds.some((c) => c.age > 0.1 && len(c.x - k.x, c.y - k.y) < c.r); if (cloudy && k.sneeze <= 0) { k.sneeze = 1.25; k.charge = -1; say(w, 'sneeze', { i: k.i }); }
      const v = (k.charge >= 0 ? T.speed * T.slow : k.safe > 0.4 ? T.scared : k.hold ? T.speed : T.light) * (cloudy ? 0.5 : 1), e = 1 - Math.exp(-dt * T.grip); k.vx += (x * v - k.vx) * e; k.vy += (y * v - k.vy) * e;
      if (m > 0.2) { const to = atan2(y, x), off = turn(to - k.face); k.face += clamp(off, -dt * 16, dt * 16); if (abs(off) < 0.02) k.face = to; }
    }
    k.x += k.vx * dt; k.y += k.vy * dt; if (k.air <= 0) inside(w, k); else { k.x = clamp(k.x, -w.hw + T.kid, w.hw - T.kid); k.y = clamp(k.y, -w.hh + T.kid, w.hh - T.kid); }
    if (frozen) return;
    // one button: with a pillow it throws, with empty hands it tries to catch
    if (press) { k.want = true; k.late = 0; } if (k.late > 0 && (k.late -= dt) <= 0) k.want = false; const able = k.tumble <= 0 && k.sneeze < 0.95;
    if (able && k.want && k.hold && k.charge < 0 && k.rest <= 0) { k.charge = 0; k.want = false; k.loose = go || k.late > 0; k.late = 0; say(w, 'wind', { i: k.i }); } else if (k.charge >= 0) { if (go || !inp.down) k.loose = true; if (k.loose && k.charge >= T.tap) toss(w, k, !inp.plain); else { const was = k.charge; k.charge += dt; if (was < T.tap + T.full && k.charge >= T.tap + T.full) say(w, 'full', { i: k.i }); } } else if (k.want && !k.hold && able) { k.want = false; k.late = 0; if (k.handsRest <= 0 && k.rest <= 0) { k.hands = T.hands; k.handsRest = T.handsRest; say(w, 'reach', { i: k.i }); } } else if (go && k.want) k.late = 0.5; // pressed and released while busy: remembered for a moment
    // trampolines
    if (k.air <= 0 && k.tumble <= 0) for (const s of w.springs) { const v = len(k.vx, k.vy); if (v > 110 && len(s.x - k.x, s.y - k.y) < s.r * 0.75) { const cx = k.vx / v, cy = k.vy / v; for (const far of [300, 260, 340, 220, 380, 180, 420]) { const tx = clamp(k.x + cx * far, -w.hw + 40, w.hw - 40), ty = clamp(k.y + cy * far, -w.hh + 40, w.hh - 40); if (room(w, tx, ty) > 26 && w.springs.every((q) => len(q.x - tx, q.y - ty) > q.r) && len(tx - k.x, ty - k.y) > 110) { k.air = 0.8; k.vx = (tx - k.x) / 0.8; k.vy = (ty - k.y) / 0.8; say(w, 'spring', { i: k.i, s }); break; } } } }
    // cold feet
    if (!warm(w, k.x, k.y) && k.air <= 0) { if (k.safe <= 0 || k.cold < 0.5) k.cold += dt / T.cold; if (k.cold >= 1) { if (k.safe > 0) k.cold = 0.99; else { say(w, 'freeze', { i: k.i }); lose(w, k, 'cold'); } } } else k.cold = max(0, k.cold - dt / T.cold * 1.8);
    // picking up: a special pillow is swapped for the one in your hands
    k.bare = k.hold ? 0 : k.bare + dt; k.due = k.hold ? 0 : k.due + dt; k.still = m < 0.15 && len(k.vx, k.vy) < 40 ? k.still + dt : 0;
    if (up(k) && k.air <= 0 && k.tumble <= 0 && k.rest <= 0 && k.charge < 0) for (const p of w.pillows) { if (p.state !== 'lie' || p.t < 0.25 || p.z > 14 || p.gone >= 1e9 || len(p.x - k.x, p.y - k.y) > 48 || (k.hold && (k.hold !== 'plain' || p.kind === 'plain'))) continue; if (k.hold) add(w, 'plain', k.x, k.y, { t: 0, vz: 120, vx: -cos(k.face) * 120, vy: -sin(k.face) * 120 }); k.hold = p.kind; k.uses = p.uses; k.rest = 0.25; p.dead = true; say(w, 'pick', { i: k.i, kind: p.kind }); break; }
  };

  const movePillow = (w, p, dt) => {
    p.t += dt; p.spin += p.turn * dt;
    if (p.state === 'drop') { p.vz -= 900 * dt; p.z += p.vz * dt; if (p.z <= 0) { p.z = 0; p.state = 'lie'; p.t = 0.2; p.vz = 130; say(w, 'plop', { x: p.x, y: p.y, kind: p.kind, soft: true }); } return; }
    if (p.state === 'lie') {
      if (p.gone >= 1e9) { p.dead = true; return; }
      p.turn *= Math.exp(-dt * 5); if (p.vz || p.z > 0) { p.vz -= 1100 * dt; p.z += p.vz * dt; if (p.z <= 0) { p.z = 0; if (p.vz < -140) { p.vz *= -0.35; say(w, 'plop', { x: p.x, y: p.y, kind: p.kind }); } else p.vz = 0; } }
      const e = Math.exp(-dt * (p.z > 0 ? 1.2 : 6)); p.vx *= e; p.vy *= e; p.x += p.vx * dt; p.y += p.vy * dt; for (const o of standing(w)) { const g = gap(o, p.x, p.y); if (g.d < 18) { p.x += g.nx * (18 - g.d); p.y += g.ny * (18 - g.d); p.vx *= 0.6; p.vy *= 0.6; } } p.x = clamp(p.x, -w.hw + 22, w.hw - 22); p.y = clamp(p.y, -w.hh + 22, w.hh - 22);
      p.lost = warm(w, p.x, p.y) ? 0 : p.lost + dt; if (p.lost > 1.6) { p.dead = true; say(w, 'fade', { x: p.x, y: p.y }); } return;
    }
    // flying
    if (p.kind === 'boomerang') {
      const q = p.t / p.time, k = w.kids[p.by], b = q * q * (3 - 2 * q), hx = mix(p.from.x, up(k) ? k.x : p.from.x, b), hy = mix(p.from.y, up(k) ? k.y : p.from.y, b), L = p.far * sin(PI * min(1, q)), S = 42 * p.side * sin(2 * PI * min(1, q)), c = cos(p.face), s = sin(p.face), x = clamp(hx + c * L - s * S, -w.hw + 16, w.hw - 16), y = clamp(hy + s * L + c * S, -w.hh + 16, w.hh - 16);
      p.vx = (x - p.x) / dt; p.vy = (y - p.y) / dt; p.x = x; p.y = y; p.z = 56; if (q > 0.5 && !p.back) { p.back = true; p.hit.clear(); }
      if (q >= 1) { if (up(k) && !k.hold && k.tumble <= 0) { if (p.uses > 0) { k.hold = 'boomerang'; k.uses = p.uses; } else k.hold = 'plain'; p.dead = true; say(w, 'return', { i: k.i }); } else { if (p.uses <= 0) p.kind = 'plain'; rest(w, p, 0, 0, 120); } return; }
    } else { p.x += p.vx * dt; p.y += p.vy * dt; p.gone += len(p.vx, p.vy) * dt; const q = p.gone / p.reach; p.z = p.kind === 'huge' ? 0 : max(2, 44 * (1 - q) + (26 + p.power * 22) * 4 * q * (1 - q)); }
    const v = len(p.vx, p.vy) || 1, nx = p.vx / v, ny = p.vy / v, R = p.kind === 'huge' ? T.huge.r : T.pillow;
    for (const k of w.kids) {
      if (!up(k) || k.i === p.by || !foes(w, p.by, k.i) || k.z > 34 || p.hit.has(k.i)) continue; const dx = p.x - k.x, dy = p.y - k.y, d = len(dx, dy); if (d > T.body + R) continue;
      if (k.hands > 0 && p.kind !== 'huge' && !k.hold && (-nx * cos(k.face) - ny * sin(k.face) > -0.15 || d < 20)) { k.hold = p.kind === 'boomerang' && p.uses <= 0 ? 'plain' : p.kind; k.uses = p.uses; k.hands = 0; k.rest = 0.1; k.want = false; p.dead = true; say(w, 'catch', { i: k.i, by: p.by, x: p.x, y: p.y }); return; }
      p.hit.add(k.i); const hurt = struck(w, k, p, nx, ny); if (p.kind === 'huge' || p.kind === 'boomerang') continue;
      if (p.kind === 'feather') { p.dead = true; burst(w, p.x, p.y); return; } rest(w, p, -nx * (hurt ? 90 : 220), -ny * (hurt ? 90 : 220), hurt ? 260 : 300); return;
    }
    if (p.kind === 'huge') for (const f of w.forts) if (f.up && gap(f, p.x, p.y).d < R) batter(w, f, 99, nx, ny, p.by);
    if (p.kind === 'plain' || p.kind === 'feather') for (const o of standing(w)) { if (p.over && p.over.includes(o)) continue; const g = gap(o, p.x, p.y); if (g.d > 10) continue; say(w, 'thud', { x: p.x, y: p.y, o, power: p.power }); if (o.max) batter(w, o, p.power > 0.55 ? 2 : 1, nx, ny, p.by); if (p.kind === 'feather') { p.dead = true; burst(w, p.x, p.y); return; } rest(w, p, g.nx * 130 + nx * 20, g.ny * 130 + ny * 20, 200); return; }
    if (p.kind !== 'boomerang') for (const o of w.pillows) if (o !== p && o.state === 'fly' && o.kind !== 'boomerang' && foes(w, p.by, o.by) && len(o.x - p.x, o.y - p.y) < 40 + (p.kind === 'huge' ? 26 : 0)) { if (o.kind === 'huge') continue; say(w, 'clash', { x: (p.x + o.x) / 2, y: (p.y + o.y) / 2 }); rest(w, o, -o.vx * 0.12, -o.vy * 0.12, 240); if (p.kind !== 'huge') { rest(w, p, -p.vx * 0.12, -p.vy * 0.12, 240); return; } }
    if (abs(p.x) > w.hw - 14 || abs(p.y) > w.hh - 14) { p.x = clamp(p.x, -w.hw + 16, w.hw - 16); p.y = clamp(p.y, -w.hh + 16, w.hh - 16); if (p.kind === 'boomerang') return; say(w, 'thud', { x: p.x, y: p.y, wall: true, power: p.power, huge: p.kind === 'huge' }); if (p.kind === 'feather') { p.dead = true; burst(w, p.x, p.y); } else if (p.kind === 'huge') { p.dead = true; say(w, 'flop', { x: p.x, y: p.y }); } else rest(w, p, -p.vx * 0.2, -p.vy * 0.2, 170); return; }
    if (p.gone >= p.reach) { if (p.kind === 'feather') { p.dead = true; burst(w, p.x, p.y); } else { say(w, 'plop', { x: p.x, y: p.y, kind: p.kind, landed: true }); rest(w, p, p.vx * 0.22, p.vy * 0.22, 150); } }
  };

  /* ---------- what the room does ---------- */
  const tend = (w, dt) => {
    const awake = w.kids.filter(up), plain = w.pillows.filter((p) => p.kind === 'plain' && !p.dead).length + awake.filter((k) => k.hold).length + (w.vacuum ? w.vacuum.load.length : 0); w.supply = (w.supply || 0) - dt;
    const bare = awake.filter((k) => !k.hold).sort((a, b) => b.due - a.due)[0], lying = w.pillows.filter((p) => p.state !== 'fly');
    if (w.supply <= 0 && plain < awake.length + w.more) { w.supply = 0.7; fresh(w, 'plain', spot(w, (x, y) => (bare ? -abs(len(x - bare.x, y - bare.y) - 190) : 0) - (awake.some((k) => len(k.x - x, k.y - y) < 80) ? 300 : 0) + min(200, ...lying.map((p) => len(p.x - x, p.y - y))) * 0.6)); }
    // nobody waits long for a pillow: one falls near whoever has had none for a while
    if (w.supply <= 0 && bare && bare.due > 4.5 && !lying.some((p) => len(p.x - bare.x, p.y - bare.y) < 230)) { w.supply = 1.5; bare.due = 2; fresh(w, 'plain', spot(w, (x, y) => -abs(len(x - bare.x, y - bare.y) - 130))); }
    const specials = w.pillows.filter((p) => p.kind !== 'plain' && !p.dead).length + awake.filter((k) => k.hold && k.hold !== 'plain').length; w.special -= dt;
    if (w.special <= 0 && w.stage < 5) { if (specials < (w.count <= 3 ? 1 : 2)) { if (!w.bag.length) w.bag = KINDS.slice().sort(() => w.random() - 0.5); const kind = w.bag.pop(), p = fresh(w, kind, spot(w, (x, y) => min(260, ...awake.map((k) => len(k.x - x, k.y - y))) - len(x / w.hw, y / w.hh) * 160)); say(w, 'special', { kind, p }); } w.special = mix(...T.every, w.random()) * (w.room.special || 1); }
  };
  const pull = (w, dt) => {
    const at = T.pull[w.stage]; if (at === undefined) return;
    if (!w.warn && w.clock > at - T.warn) { w.warn = T.warn; say(w, 'warn', { last: w.stage === T.pull.length - 1 }); }
    if (w.warn) { w.warn = max(0.001, at - w.clock); if (w.clock >= at) { w.warn = 0; w.stage++; say(w, 'pull', { stage: w.stage }); for (const f of w.forts) if (f.up && !warm(w, f.x, f.y)) batter(w, f, 99, f.x / w.hw, f.y / w.hh); } }
  };
  const visit = (w, dt) => {
    const g = w.guest;
    if (!g) {
      if (!w.guests || w.over || w.clock > T.lastSurprise) return; w.surprise -= dt; if (w.surprise > 0 || w.warn || (T.pull[w.stage] - w.clock > T.warn && T.pull[w.stage] - w.clock < T.warn + 3.4)) return;
      const kind = w.guests[w.visits++ % w.guests.length]; w.guest = { kind, phase: 'warn', t: 0, len: T[kind].warn }; say(w, 'guest', { kind, seconds: T[kind].warn }); return;
    }
    g.t += dt; const done = () => { w.guest = null; w.surprise = mix(...T.again, w.random()); say(w, 'gone', { kind: g.kind }); };
    if (g.phase === 'warn') {
      if (g.t < g.len) return; g.phase = 'on'; g.t = 0; g.len = T[g.kind].on || 99; say(w, 'enter', { kind: g.kind });
      if (g.kind === 'parent') { w.kids.forEach((k) => { k.caught = false; k.fidget = 0; }); for (const p of w.pillows) if (p.state === 'fly') { if (p.kind === 'huge') { p.dead = true; say(w, 'flop', { x: p.x, y: p.y }); } else { if (p.kind === 'boomerang' && p.uses <= 0) p.kind = 'plain'; rest(w, p, 0, 0, 0); } } w.dreams = []; }
      if (g.kind === 'cat') { const a = spot(w), b = spot(w, (x, y) => y + abs(x - a.x) * 0.5); g.cat = { x: w.door, y: -w.hh - 10, z: 0, a: PI / 2, way: [a, b, { x: b.x * 1.2, y: w.hh + 90 }], met: new Set(), run: 0 }; }
      return;
    }
    if (g.kind === 'cat') {
      const c = g.cat, to = c.way[0]; if (!to) return done(); const dx = to.x - c.x, dy = to.y - c.y, d = len(dx, dy), v = T.cat.speed * (c.run > 0 ? 2 : 1); c.run -= dt; if (d < 26) { c.way.shift(); return; } c.a += clamp(turn(atan2(dy, dx) - c.a), -dt * 5, dt * 5); c.x += cos(c.a) * v * dt; c.y += sin(c.a) * v * dt; if (g.t > 14) return done();
      const over = w.solids.find((o) => gap(o, c.x, c.y).d < 16); c.z += ((over ? over.tall : 0) - c.z) * min(1, dt * 10);
      for (const f of w.forts) if (f.up && !c.met.has(f) && gap(f, c.x, c.y).d < 14) { c.met.add(f); batter(w, f, 2, cos(c.a), sin(c.a)); }
      for (const k of w.kids) if (up(k) && k.air <= 0) { const ex = k.x - c.x, ey = k.y - c.y, e = len(ex, ey) || 1; if (e < 56) { k.x += (ex / e) * (56 - e); k.y += (ey / e) * (56 - e); inside(w, k); if (!c.met.has(k.i)) { c.met.add(k.i); shove(k, ex / e, ey / e, 190, 0.22); say(w, 'rub', { i: k.i }); } } }
      for (const p of w.pillows) if (p.state === 'fly' && p.kind !== 'boomerang' && p.kind !== 'huge' && len(p.x - c.x, p.y - c.y) < 46) { c.run = 1.6; say(w, 'meow', { x: c.x, y: c.y }); if (p.kind === 'feather') { p.dead = true; burst(w, p.x, p.y); } else rest(w, p, -p.vx * 0.2, -p.vy * 0.2, 260); }
      return;
    }
    if (g.t >= g.len) done();
  };
  const suck = (w, dt) => {
    const v = w.vacuum; if (!v) return; v.t += dt; const ahead = (a) => min(room(w, v.x + cos(a) * 40, v.y + sin(a) * 40), warm(w, v.x + cos(a) * 60, v.y + sin(a) * 60, 0, true) || !warm(w, v.x, v.y, 20, true) ? 99 : 0);
    if (ahead(v.a) < 30) { let best = v.a + PI, top = -1; for (let n = 0; n < 10; n++) { const a = v.a + PI / 2 + w.random() * PI, d = ahead(a) + (warm(w, v.x + cos(a) * 80, v.y + sin(a) * 80, 0, true) ? 40 : 0); if (d > top) { top = d; best = a; } } v.a = best; say(w, 'bonk', {}); }
    if (!warm(w, v.x, v.y, 30, true)) v.a = atan2(-v.y, -v.x); v.x = clamp(v.x + cos(v.a) * 125 * dt, -w.hw + 36, w.hw - 36); v.y = clamp(v.y + sin(v.a) * 125 * dt, -w.hh + 36, w.hh - 36); for (const o of standing(w)) { const g = gap(o, v.x, v.y); if (g.d < 32) { v.x += g.nx * (32 - g.d); v.y += g.ny * (32 - g.d); } }
    for (const k of w.kids) if (up(k) && k.air <= 0) { const dx = k.x - v.x, dy = k.y - v.y, d = len(dx, dy) || 1; if (d < 56) { k.x += (dx / d) * (56 - d); k.y += (dy / d) * (56 - d); inside(w, k); } }
    if (v.load.length < 2 && v.t > 1) for (const p of w.pillows) if (p.state === 'lie' && p.kind === 'plain' && !p.dead && p.z < 10 && len(p.x - v.x, p.y - v.y) < 40) { p.dead = true; v.load.push(p.kind); v.t = 0; say(w, 'slurp', { x: v.x, y: v.y }); break; }
    if (v.load.length && v.t > (v.load.length > 1 ? 1.1 : 3)) { v.t = 0; v.load.pop(); const to = spot(w, (x, y) => min(300, ...w.pillows.filter((p) => p.state === 'lie').map((p) => len(p.x - x, p.y - y)))), t = 0.85; add(w, 'plain', v.x, v.y, { z: 24, vz: 1100 * t * 0.5, vx: ((to.x - v.x) / t) * 1.5, vy: ((to.y - v.y) / t) * 1.5, turn: 9, t: 0 }); say(w, 'spit', { x: v.x, y: v.y }); }
  };
  const forts = (w, dt) => {
    for (const f of w.forts) {
      if (f.up || !f.again) continue; let helper = null; if (warm(w, f.x, f.y)) for (const k of w.kids) if (up(k) && k.air <= 0 && k.tumble <= 0 && k.still > 0.25 && gap(f, k.x, k.y).d < 34) { helper = k; break; }
      if (!helper) { f.prop = max(0, f.prop - dt * 0.8); f.helper = -1; continue; } if (f.prop === 0) say(w, 'propping', { f, i: helper.i }); f.helper = helper.i; f.prop += dt / T.prop; if (f.prop >= 1) { f.up = true; f.hp = 2; f.prop = 0; f.again--; w.nav++; say(w, 'propped', { f, i: helper.i }); }
    }
  };
  const dreaming = (w, k, inp, dt) => {
    const d = k.dream, X = w.hw + 34, Y = w.hh + 30; d.rest -= dt; let x = clamp(inp.x || 0, -1, 1), y = clamp(inp.y || 0, -1, 1); d.x = clamp(d.x + x * 330 * dt, -X, X); d.y = clamp(d.y + y * 330 * dt, -Y, Y); const sx = X - abs(d.x), sy = Y - abs(d.y); if (sx < sy) d.x = d.x < 0 ? -X : X; else d.y = d.y < 0 ? -Y : Y;
    const press = (inp.down && !k.was) || inp.tap; k.was = !!inp.down; if (!press || d.rest > 0 || w.over) return; const nx = sx < sy ? -Math.sign(d.x) : 0, ny = sx < sy ? 0 : -Math.sign(d.y); let fx = nx, fy = ny; if (x * nx + y * ny > 0.25) { const m = len(x, y); fx = x / m; fy = y / m; }
    d.rest = T.dream.rest + w.kids.filter((q) => !up(q)).length * 0.7; w.dreams.push({ x: clamp(d.x, -w.hw + 6, w.hw - 6), y: clamp(d.y, -w.hh + 6, w.hh - 6), vx: fx * T.dream.speed, vy: fy * T.dream.speed, by: k.i, team: k.team, t: 0 }); say(w, 'dream', { i: k.i });
  };
  const roll = (w, dt) => {
    for (const p of w.dreams) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; const v = len(p.vx, p.vy); if (abs(p.x) > w.hw || abs(p.y) > w.hh || standing(w).some((o) => gap(o, p.x, p.y).d < 12)) { p.dead = true; say(w, 'pop', { x: p.x, y: p.y }); continue; }
      for (const k of w.kids) if (up(k) && k.z < 20 && foes(w, p.by, k.i) && len(p.x - k.x, p.y - k.y) < T.body + T.dream.r - 4) { p.dead = true; say(w, 'pop', { x: p.x, y: p.y }); if (k.safe <= 0 && k.dreamSafe <= 0) { k.dreamSafe = 4; shove(k, p.vx / v, p.vy / v, 170, 0.42); say(w, 'trip', { i: k.i, by: p.by }); } break; }
    }
    w.dreams = w.dreams.filter((p) => !p.dead);
  };

  /** One step. inputs[i]: { x, y, down, tap, cancel, plain }. Returns what happened. */
  const step = (w, inputs, dt) => {
    w.events = []; w.fell = []; w.time += dt; const looking = () => w.guest && w.guest.kind === 'parent' && w.guest.phase === 'on'; visit(w, dt); const frozen = looking();
    if (!frozen && !w.over) { w.clock += dt * (w.hurry ? 2.5 : 1); pull(w, dt); tend(w, dt); }
    w.kids.forEach((k, i) => (up(k) ? moveKid(w, k, inputs[i], dt, frozen) : frozen || dreaming(w, k, inputs[i], dt)));
    // children gently make room for each other, so nobody hides inside a crowd
    for (let a = 0; a < w.count; a++) for (let b = a + 1; b < w.count; b++) { const p = w.kids[a], q = w.kids[b]; if (!up(p) || !up(q) || p.air > 0 || q.air > 0) continue; const dx = q.x - p.x, dy = q.y - p.y, d = len(dx, dy) || 0.01, m = (52 - d) / 2; if (m > 0) { p.x -= (dx / d) * m; p.y -= (dy / d) * m; q.x += (dx / d) * m; q.y += (dy / d) * m; inside(w, p); inside(w, q); } }
    if (!w.over) { for (const p of w.pillows.slice()) if (!p.dead) movePillow(w, p, dt); } else for (const p of w.pillows) if (p.state !== 'fly') movePillow(w, p, dt); else rest(w, p, p.vx * 0.2, p.vy * 0.2, 100);
    w.pillows = w.pillows.filter((p) => !p.dead); for (const c of w.clouds) { c.age += dt; c.t -= dt; } w.clouds = w.clouds.filter((c) => c.t > 0); if (!frozen) { suck(w, dt); forts(w, dt); roll(w, dt); }
    if (w.over) return w.events;
    const awake = w.kids.filter(up); if (w.fell.length) for (const k of w.fell) { k.place = awake.length + 1; k.at = w.time; }
    if (w.teams ? new Set(awake.map((k) => k.team)).size < 2 : awake.length < 2) { w.over = true; w.warn = 0; awake.forEach((k) => { k.place = 1; k.safe = 99; }); if (w.teams) { const best = awake.length ? awake[0].team : null; w.kids.forEach((k) => { k.place = best === null || k.team === best ? 1 : 2; }); w.winner = best; } say(w, 'over', {}); }
    return w.events;
  };

  const api = { T, KINDS, GUESTS, create, step, aim, strength, gap, room, clear, lane, warm, spot, up, foes, standing, turn, clamp, mix };
  if (typeof module !== 'undefined') module.exports = api; else (root.Fort = root.Fort || {}).rules = api;
})(typeof window === 'undefined' ? globalThis : window);
