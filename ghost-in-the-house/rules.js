/* Ghost in the House: the house, the rules and what each side may know. No drawing, no browser.
   The state is changed in place by step(), 60 times a second. All lengths are in house units: the house is 1200 by 800. */
(function (root) {
  'use strict';
  const W = 1200, H = 800, TIME = 180, NEED = 5, HEAD = 5; // HEAD: seconds the hunters keep their eyes shut
  const HUNTER = { r: 20, speed: 145, shine: 0.72, turn: 7 }, GHOST = { r: 16, speed: 175, phase: 140 };
  const LIGHT = { range: 240, half: 0.42, on: 6.5, fill: 9, wake: 0.3, drain: 8, power: [0, 1, 2.5, 4, 5.2, 6.1, 6.7, 7.1] }; // power: what 1 to 7 lights at once are worth
  const HAUNT = { reach: 78, time: 3.6, fade: 0.35, gift: 0.05 }, WALL = { enter: 0.02, rate: 0.04, keep: 0.1 }; // parts of all its energy
  const BOO = { reach: 100, rest: 9, drop: 3.6, jump: 0.7, safe: 7 }, GLOW = { far: 340 }, SHOW = 0.45;
  /** The ghost’s energy for 1 to 7 hunters. Found by balance.js. There are always at least 3. */
  const ENERGY = [0, 80, 160, 285, 670, 1250, 2200, 3450];

  /** Skilled computer hunters are worth more, and clumsy ones less. computers: how many of the hunters are computers now. */
  const SKILL = { easy: 0.8, medium: 1, hard: 1.14 }, energyFor = (hunters, computers = 0, level = 'medium') => Math.round(ENERGY[Math.max(1, Math.min(7, hunters))] * (1 + (SKILL[level] - 1) * (computers / hunters)));

  /* ---------- the house ---------- */
  const T = 8; // half the thickness of a wall
  const ROOMS = [
    { id: 'library', x: 0, y: 0, w: 300, h: 260 }, { id: 'music', x: 300, y: 0, w: 310, h: 260 }, { id: 'kitchen', x: 610, y: 0, w: 290, h: 260 }, { id: 'garden', x: 900, y: 0, w: 300, h: 260 },
    { id: 'bath', x: 0, y: 260, w: 260, h: 280 }, { id: 'hall', x: 260, y: 260, w: 620, h: 280 }, { id: 'dining', x: 880, y: 260, w: 320, h: 280 },
    { id: 'bedroom', x: 0, y: 540, w: 340, h: 260 }, { id: 'nursery', x: 340, y: 540, w: 300, h: 260 }, { id: 'living', x: 640, y: 540, w: 560, h: 260 },
  ];
  // [line, from, to, ...doors as pairs]
  const ACROSS = [[260, 0, 1200, 105, 195, 420, 510, 720, 810, 1005, 1095], [540, 0, 1200, 120, 210, 440, 530, 690, 780, 1000, 1090]];
  const UPDOWN = [[300, 0, 260, 95, 185], [610, 0, 260, 95, 185], [900, 0, 260, 95, 185], [260, 260, 540, 355, 445], [880, 260, 540, 355, 445], [340, 540, 800, 620, 710], [640, 540, 800, 620, 710]];
  const WALLS = [], DOORS = [];
  const cut = ([at, from, to, ...doors], add) => { let a = from; for (let i = 0; i < doors.length; i += 2) { add(at, a, doors[i]); a = doors[i + 1]; } add(at, a, to); };
  for (const l of ACROSS) { cut(l, (y, a, b) => WALLS.push({ x: a - (a ? 0 : T), y: y - T, w: b - a + (a ? 0 : T) + (b === W ? T : 0), h: 2 * T })); for (let i = 3; i < l.length; i += 2) DOORS.push({ x: (l[i] + l[i + 1]) / 2, y: l[0], w: l[i + 1] - l[i], flat: true }); }
  for (const l of UPDOWN) { cut(l, (x, a, b) => WALLS.push({ x: x - T, y: a, w: 2 * T, h: b - a })); for (let i = 3; i < l.length; i += 2) DOORS.push({ x: l[0], y: (l[i] + l[i + 1]) / 2, w: l[i + 1] - l[i], flat: false }); }
  // `r` is how much room it takes from a hunter's feet; the ghost floats over it
  const THINGS = [
    { id: 'painting', name: 'painting', x: 62, y: 50, r: 22 }, { id: 'piano', name: 'piano', x: 455, y: 62, r: 42 }, { id: 'kettle', name: 'kettle', x: 690, y: 58, r: 38 }, { id: 'plant', name: 'plant', x: 1130, y: 72, r: 34 },
    { id: 'duck', name: 'bath duck', x: 70, y: 400, r: 44 }, { id: 'clock', name: 'clock', x: 612, y: 318, r: 28 }, { id: 'armor', name: 'armor', x: 1138, y: 400, r: 30 },
    { id: 'bed', name: 'bed', x: 74, y: 714, r: 46 }, { id: 'toys', name: 'toy box', x: 490, y: 742, r: 34 }, { id: 'music', name: 'gramophone', x: 900, y: 738, r: 32 },
  ];
  const START = [[570, 440], [510, 440], [630, 440], [450, 440], [690, 440], [540, 490], [600, 490]];
  const roomAt = (x, y) => ROOMS.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) || ROOMS[5];

  /* ---------- geometry ---------- */
  const { hypot, max, min, abs, atan2, cos, sin, PI } = Math;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), turnTo = (a, b) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return d; };
  /** How far along the line from (x, y) by (dx, dy) the first wall is, 0 to 1. 1 when nothing is in the way. */
  const reach = (x, y, dx, dy) => {
    let best = 1; const ix = dx ? 1 / dx : 1e9, iy = dy ? 1 / dy : 1e9;
    for (let i = 0; i < WALLS.length; i++) {
      const w = WALLS[i]; let a = (w.x - x) * ix, b = (w.x + w.w - x) * ix, c = (w.y - y) * iy, d = (w.y + w.h - y) * iy, t;
      if (a > b) { t = a; a = b; b = t; } if (c > d) { t = c; c = d; d = t; }
      const near = a > c ? a : c, far = b < d ? b : d; if (near <= far && far > 0 && near < best) best = near < 0 ? 0 : near;
    }
    return best;
  };
  const clear = (x, y, x2, y2) => reach(x, y, x2 - x, y2 - y) >= 1;
  const inWall = (x, y, r = 0) => WALLS.some((w) => { const dx = x - clamp(x, w.x, w.x + w.w), dy = y - clamp(y, w.y, w.y + w.h); return dx * dx + dy * dy < r * r || (!dx && !dy); });
  /** Pushes a round body out of the walls. Changes and returns o. */
  const pushOut = (o, r) => {
    for (let n = 0; n < 2; n++) for (let i = 0; i < WALLS.length; i++) {
      const w = WALLS[i], qx = clamp(o.x, w.x, w.x + w.w), qy = clamp(o.y, w.y, w.y + w.h), dx = o.x - qx, dy = o.y - qy, d2 = dx * dx + dy * dy; if (d2 >= r * r) continue;
      if (d2 > 1e-6) { const d = Math.sqrt(d2), k = (r - d) / d; o.x += dx * k; o.y += dy * k; } else { // the middle is inside: out through the nearest long side
        if (w.w > w.h) o.y = o.y < w.y + w.h / 2 ? w.y - r : w.y + w.h + r; else o.x = o.x < w.x + w.w / 2 ? w.x - r : w.x + w.w + r;
      }
    }
    o.x = clamp(o.x, r + 4, W - r - 4); o.y = clamp(o.y, r + 4, H - r - 4); return o;
  };
  /** Is a point in the light of a hunter whose flashlight is on? */
  const lit = (h, x, y, pad = GHOST.r * 0.7) => {
    const dx = x - h.x, dy = y - h.y, d = hypot(dx, dy); if (d > LIGHT.range + pad) return false;
    if (d > 26 && abs(turnTo(h.dir, atan2(dy, dx))) > LIGHT.half + Math.asin(min(1, pad / d))) return false;
    return clear(h.x, h.y, x, y);
  };

  /* ---------- moving. The ghost's phone runs moveGhost too, so it must need nothing but its arguments. ---------- */
  const moveGhost = (g, input, dt, still = false) => {
    const m = min(1, hypot(input.x, input.y)), can = !!input.walls && (g.energy > g.full * (WALL.keep + (g.inside ? 0 : WALL.enter))), v = still ? 0 : can && g.inside ? GHOST.phase : GHOST.speed, ease = 1 - Math.exp(-dt * 13);
    g.vx += (input.x * v - g.vx) * ease; g.vy += (input.y * v - g.vy) * ease; g.x += g.vx * dt; g.y += g.vy * dt; if (m > 0.3 && !still) g.face = input.x < 0 ? -1 : input.x > 0 ? 1 : g.face;
    g.x = clamp(g.x, GHOST.r + 4, W - GHOST.r - 4); g.y = clamp(g.y, GHOST.r + 4, H - GHOST.r - 4);
    if (!can) pushOut(g, GHOST.r);
    return (g.inside = can && inWall(g.x, g.y, GHOST.r - 1));
  };
  const moveHunter = (h, input, dt) => {
    const m = min(1, hypot(input.x, input.y)); let v = h.jump > 0 ? 0 : m < 0.3 ? 0 : HUNTER.speed * min(1, (m - 0.3) / 0.55) * (h.light ? HUNTER.shine : 1); // a small tilt only turns, and shining is slower than running
    if (m > 0.05 && h.jump <= 0) h.dir += clamp(turnTo(h.dir, atan2(input.y, input.x)), -HUNTER.turn * dt, HUNTER.turn * dt), h.dir = turnTo(0, h.dir);
    const ease = 1 - Math.exp(-dt * 14), k = m ? v / m : 0; h.vx += (input.x * k - h.vx) * ease; h.vy += (input.y * k - h.vy) * ease; h.x += h.vx * dt; h.y += h.vy * dt; h.walked += hypot(h.vx, h.vy) * dt;
    for (const t of THINGS) { const dx = h.x - t.x, dy = h.y - t.y, d = hypot(dx, dy), r = t.r + HUNTER.r * 0.7; if (d < r && d > 0.01) { h.x += (dx / d) * (r - d); h.y += (dy / d) * (r - d); } }
    pushOut(h, HUNTER.r);
  };

  /* ---------- a round ---------- */
  const create = ({ hunters, random, energy }) => {
    const far = ROOMS.filter((r) => r.id !== 'hall'), room = far[Math.floor(random() * far.length)], full = energy || ENERGY[clamp(hunters, 1, 7)];
    return {
      time: 0, over: null, haunted: 0, events: [],
      ghost: { x: room.x + room.w / 2, y: room.y + room.h / 2, vx: 0, vy: 0, face: 1, energy: full, full, inside: false, lights: 0, boo: 0, thing: -1, wait: 0 },
      seen: { x: 0, y: 0, at: -99, why: '', energy: full, face: 1 }, // the last thing everybody saw of the ghost
      hunters: Array.from({ length: hunters }, (_, i) => ({ x: START[i][0], y: START[i][1], vx: 0, vy: 0, dir: PI / 2, walked: 0, battery: 1, flat: false, light: false, drop: 0, jump: 0, safe: 0, hit: false, drained: 0 })),
      things: THINGS.map(() => ({ done: false, part: 0, busy: false, at: -99 })),
      track: [], phews: [], quiet: Array(hunters).fill(-9), lastSeen: 0,
    };
  };
  /** The object the ghost could haunt from here, or -1. */
  const nearThing = (s, x = s.ghost.x, y = s.ghost.y) => { let best = -1, bd = HAUNT.reach; THINGS.forEach((t, i) => { const d = hypot(t.x - x, t.y - y); if (!s.things[i].done && d < bd && clear(x, y, t.x, t.y)) { bd = d; best = i; } }); return best; };
  const inBoo = (s, h) => h.safe <= 0 && hypot(h.x - s.ghost.x, h.y - s.ghost.y) < BOO.reach && clear(s.ghost.x, s.ghost.y, h.x, h.y);

  /**
   * One step. ghost = { x, y, haunt, walls, boo } and hunters[i] = { x, y, light }.
   * What happened is in state.events until the next step. When the round ends, state.over is { winner: 'ghost' | 'hunters', why }.
   */
  const REST = { x: 0, y: 0, light: false };
  const step = (s, ghostIn, huntersIn, dt) => {
    const g = s.ghost, ev = (s.events = []); if (s.over) return s; s.time += dt;
    /* the hunters */
    s.hunters.forEach((h, i) => {
      const input = s.time < HEAD ? REST : huntersIn[i]; h.jump = max(0, h.jump - dt); h.safe = max(0, h.safe - dt); if (h.drop > 0) { h.drop -= dt; if (h.drop <= 0) { h.drop = 0; ev.push({ type: 'pick', who: i }); } }
      moveHunter(h, input, dt);
      const want = !!input.light && !h.drop && !h.flat, was = h.light; h.light = want;
      if (want) { h.battery -= dt / LIGHT.on; if (h.battery <= 0) { h.battery = 0; h.flat = true; h.light = false; ev.push({ type: 'flat', who: i }); } } else { h.battery = min(1, h.battery + dt / LIGHT.fill); if (h.flat && h.battery >= LIGHT.wake) h.flat = false; }
      if (h.light !== was) ev.push({ type: h.light ? 'on' : 'off', who: i });
    });
    // people don't stand inside each other: a soft push, so a doorway never gets blocked
    for (let i = 0; i < s.hunters.length; i++) for (let k = i + 1; k < s.hunters.length; k++) { const a = s.hunters[i], b = s.hunters[k], dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy) || 1, near = 46 - d; if (near > 0) { const m = min(near, 40 * dt * 2) / 2 / d; a.x -= dx * m; a.y -= dy * m; b.x += dx * m; b.y += dy * m; pushOut(a, HUNTER.r); pushOut(b, HUNTER.r); } }
    /* the ghost */
    const near = nearThing(s), can = !!ghostIn.haunt && near >= 0 && !g.inside; g.boo = max(0, g.boo - dt);
    const before = g.inside; moveGhost(g, ghostIn, dt, can); if (g.inside) g.energy = max(g.full * WALL.keep * 0.9, g.energy - g.full * (WALL.rate * dt + (before ? 0 : WALL.enter)));
    if (ghostIn.boo && g.boo <= 0 && !g.inside) {
      const who = s.hunters.map((h, i) => i).filter((i) => inBoo(s, s.hunters[i]));
      if (who.length) { g.boo = BOO.rest; for (const i of who) { const h = s.hunters[i]; h.drop = BOO.drop; h.jump = BOO.jump; h.safe = BOO.safe; h.light = false; } ev.push({ type: 'boo', who, x: g.x, y: g.y }); see(s, 'boo'); }
    }
    s.things.forEach((t, i) => {
      const busy = can && i === near; if (busy !== t.busy) { t.busy = busy; if (busy) ev.push({ type: 'stir', thing: i }); }
      if (busy) { t.part += dt / HAUNT.time; t.at = s.time; if (t.part >= 1) { t.part = 1; t.done = true; t.busy = false; s.haunted++; g.energy = min(g.full, g.energy + g.full * HAUNT.gift); ev.push({ type: 'haunt', thing: i, count: s.haunted }); } } else if (!t.done && t.part) t.part = max(0, t.part - (dt * HAUNT.fade) / HAUNT.time);
    }); g.thing = can ? near : -1;
    /* light on the ghost */
    let n = 0; for (const h of s.hunters) { h.hit = h.light && !g.inside && lit(h, g.x, g.y); if (h.hit) n++; } if (n && !g.lights) ev.push({ type: 'lit', x: g.x, y: g.y }); g.lights = n;
    if (n) { const loss = min(g.energy, LIGHT.drain * LIGHT.power[min(n, 7)] * dt); g.energy -= loss; for (const h of s.hunters) if (h.hit) h.drained += loss / n; see(s, 'light'); s.lastSeen = s.time; }
    record(s, ev);
    /* the end */
    if (g.energy <= 0) s.over = { winner: 'hunters', why: 'light' }; else if (s.haunted >= NEED) s.over = { winner: 'ghost', why: 'haunted' }; else if (s.time >= TIME) s.over = { winner: 'ghost', why: 'time' };
    return s;
  };
  const see = (s, why) => { const g = s.ghost; s.seen = { x: g.x, y: g.y, at: s.time, why, energy: g.energy, face: g.face }; };

  /* ---------- for the replay: ten pictures a second, and every close shave ---------- */
  const PHEW = { near: 78, apart: 7, hidden: 1 };
  const record = (s, ev) => {
    const g = s.ghost; if (s.time >= s.track.length * 0.1) s.track.push({ t: s.time, x: Math.round(g.x), y: Math.round(g.y), f: g.face, l: g.lights, w: g.inside ? 1 : 0, e: g.energy / g.full, h: s.hunters.map((h) => [Math.round(h.x), Math.round(h.y), Math.round(h.dir * 100) / 100, h.light ? 1 : 0]) });
    for (const e of ev) if (e.type === 'haunt' || e.type === 'boo') s.phews.push({ ...e, t: s.time, x: e.x ?? THINGS[e.thing].x, y: e.y ?? THINGS[e.thing].y });
    if (g.lights || s.time < HEAD + 2 || s.time - s.lastSeen < PHEW.hidden || s.time - s.seen.at < PHEW.hidden || g.thing >= 0) return;
    s.hunters.forEach((h, i) => {
      if (s.time - s.quiet[i] < PHEW.apart) return; const dx = g.x - h.x, dy = g.y - h.y, d = hypot(dx, dy), wall = d < LIGHT.range && !clear(h.x, h.y, g.x, g.y);
      const close = d < (wall ? 50 : PHEW.near), beam = h.light && !wall && d < LIGHT.range && abs(turnTo(h.dir, atan2(dy, dx))) < LIGHT.half + 0.22;
      if (close || beam) { s.quiet[i] = s.time; s.phews.push({ type: 'phew', who: i, wall, beam: !close, t: s.time, x: g.x, y: g.y, d: Math.round(d) }); }
    });
  };

  /* ---------- who may know what ---------- */
  /** Everything the TV and all players may know. It never holds where a hidden ghost is, nor anything that changes because of it. */
  const publicView = (s) => {
    const { seen, time } = s, age = time - seen.at, shown = age < (seen.why === 'boo' ? 0.75 : SHOW);
    return {
      time, left: max(0, TIME - time), head: max(0, HEAD - time), over: s.over, haunted: s.haunted, need: NEED, energy: seen.energy / s.ghost.full,
      ghost: shown ? { x: seen.x, y: seen.y, age, why: seen.why, face: seen.face, lights: age < 0.02 && seen.why === 'light' ? s.ghost.lights : 0 } : null,
      hunters: s.hunters.map(({ x, y, vx, vy, dir, walked, battery, flat, light, drop, jump, safe, hit }) => ({ x, y, vx, vy, dir, walked, battery, flat, light, drop, jump, safe, hit })),
      things: s.things.map(({ done, part, busy, at }) => ({ done, part, busy, at })),
      events: s.events.filter((e) => e.type !== 'phew'),
    };
  };
  /** How warm it is around a hunter, 0 to 1. This is what their phone glows with. */
  const glow = (d) => { const v = 1 - d / GLOW.far; return v <= 0 ? 0 : Math.pow(v, 1.25); };
  /** What only this hunter knows. */
  const hunterPhone = (s, i) => { const h = s.hunters[i]; return { me: i, glow: s.time < HEAD ? 0 : Math.round(glow(hypot(h.x - s.ghost.x, h.y - s.ghost.y)) * 25) / 25 }; };
  /** What only the ghost knows. */
  const ghostPhone = (s) => { const g = s.ghost; return { x: g.x, y: g.y, vx: g.vx, vy: g.vy, face: g.face, energy: g.energy, full: g.full, inside: g.inside, lights: g.lights, boo: g.boo, near: nearThing(s), scare: g.boo <= 0 && !g.inside && s.hunters.some((h) => inBoo(s, h)), walls: g.energy > g.full * (WALL.keep + WALL.enter) }; };

  const Rules = { W, H, T, TIME, NEED, HEAD, HUNTER, GHOST, LIGHT, HAUNT, WALL, BOO, GLOW, SHOW, ENERGY, energyFor, ROOMS, WALLS, DOORS, THINGS, START, roomAt, clamp, turnTo, reach, clear, inWall, pushOut, lit, moveGhost, moveHunter, create, step, nearThing, publicView, glow, hunterPhone, ghostPhone };
  if (typeof module !== 'undefined') module.exports = Rules; else root.GhostRules = Rules;
})(typeof window === 'undefined' ? globalThis : window);
