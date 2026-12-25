/* Computer players. They get Rules.publicView (what the TV shows) plus what their own phone shows, never the state itself.
   A hunter keeps a map of how likely the ghost is in every part of the house. The ghost weighs every object against how fast the hunters could be there. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', R = node ? require('./rules.js') : root.GhostRules;
  const { W, H, THINGS, HUNTER, GHOST, LIGHT, HAUNT, BOO, SHOW, clamp, turnTo } = R, { hypot, max, min, abs, atan2, PI, exp } = Math;

  /* ---------- finding the way: distances from every cell to a goal, kept once worked out because the house never changes ---------- */
  const C = 25, NX = W / C, NY = H / C, N = NX * NY, cx = (c) => (c % NX) * C + C / 2, cy = (c) => Math.floor(c / NX) * C + C / 2;
  const cell = (x, y) => clamp(Math.floor(x / C), 0, NX - 1) + NX * clamp(Math.floor(y / C), 0, NY - 1);
  const makeNav = (free, wallCost) => {
    const links = Array.from({ length: N }, () => []), open = Array.from({ length: N }, (_, c) => free(cx(c), cy(c)));
    for (let c = 0; c < N; c++) if (open[c]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = (c % NX) + dx, y = Math.floor(c / NX) + dy, n = x + y * NX; if ((!dx && !dy) || x < 0 || y < 0 || x >= NX || y >= NY || !open[n]) continue;
      if (R.clear(cx(c), cy(c), cx(n), cy(n)) && !(dx && dy && (!open[c + dx] || !open[c + dy * NX]))) links[c].push([n, hypot(dx, dy) * C]);
    }
    if (wallCost) for (let c = 0; c < N; c++) if (open[c]) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 1; k <= 4; k++) { // straight through a wall
      const x = (c % NX) + dx * k, y = Math.floor(c / NX) + dy * k, n = x + y * NX; if (x < 0 || y < 0 || x >= NX || y >= NY) break;
      if (open[n]) { if (!R.clear(cx(c), cy(c), cx(n), cy(n))) links[c].push([n, k * C + wallCost]); break; }
    }
    const near = Array.from({ length: N }, (_, c) => { if (open[c]) return c; let best = 0, bd = 1e9; for (let n = 0; n < N; n++) if (open[n]) { const d = hypot(cx(n) - cx(c), cy(n) - cy(c)) + (R.clear(cx(c), cy(c), cx(n), cy(n)) ? 0 : 300); if (d < bd) { bd = d; best = n; } } return best; });
    const known = new Map(), field = (goal) => {
      let f = known.get(goal); if (f) return f; f = new Float32Array(N).fill(1e6); f[goal] = 0; let edge = [goal];
      while (edge.length) { const next = []; for (const c of edge) for (const [n, d] of links[c]) if (f[c] + d < f[n] - 0.01) { f[n] = f[c] + d; next.push(n); } edge = next; }
      known.set(goal, f); return f;
    };
    return {
      near, open, distance: (x, y, x2, y2) => field(near[cell(x2, y2)])[near[cell(x, y)]],
      /** The furthest point on the way that can be reached in a straight line. */
      way(x, y, x2, y2, r, look = 5) {
        const goal = near[cell(x2, y2)], f = field(goal); let c = near[cell(x, y)], to = null;
        for (let i = 0; i < look; i++) {
          let best = c, bv = f[c] + 1, wall = false; for (const [n, d] of links[c]) if (f[n] + d < bv && f[n] < f[c]) { best = n; bv = f[n] + d; wall = d > C * 4; }
          if (best === c) break; const p = { x: cx(best), y: cy(best), wall };
          if (to && !open2(x, y, p.x, p.y, r)) break; to = p; c = best; if (wall) break;
        }
        return to || { x: x2, y: y2, wall: false };
      },
    };
  };
  const open2 = (x, y, x2, y2, r) => { const d = hypot(x2 - x, y2 - y) || 1, nx = (-(y2 - y) / d) * r, ny = ((x2 - x) / d) * r; return R.clear(x + nx, y + ny, x2 + nx, y2 + ny) && R.clear(x - nx, y - ny, x2 - nx, y2 - ny); };
  let navs = null;
  const nav = () => navs || (navs = {
    walk: makeNav((x, y) => !R.inWall(x, y, HUNTER.r - 1) && !THINGS.some((t) => hypot(t.x - x, t.y - y) < t.r + HUNTER.r * 0.6)),
    float: makeNav((x, y) => !R.inWall(x, y, GHOST.r + 1)), through: makeNav((x, y) => !R.inWall(x, y, GHOST.r + 1), 170), dash: makeNav((x, y) => !R.inWall(x, y, GHOST.r + 1), 35),
  });

  /* ---------- where could the ghost be? A coarser map of 24 by 16 squares ---------- */
  const S = 50, SX = W / S, SY = H / S, SN = SX * SY, sx = (c) => (c % SX) * S + S / 2, sy = (c) => Math.floor(c / SX) * S + S / 2;
  let near4 = null;
  const around = () => near4 || (near4 = Array.from({ length: SN }, (_, c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([dx, dy]) => { const x = (c % SX) + dx, y = Math.floor(c / SX) + dy; return x < 0 || y < 0 || x >= SX || y >= SY ? [] : [[x + y * SX, R.clear(sx(c), sy(c), x * S + S / 2, y * S + S / 2) ? 0.16 : 0.012]]; })));

  const LEVELS = {
    easy: { tick: 0.36, react: 0.5, blur: 0.24, pace: 0.88, float: 0.9, team: 0.5, light: 0.3, booAt: 62, booWait: 0.5, brave: 0.55, look: 0.5, sloppy: 0.35, dirs: 0 },
    medium: { tick: 0.25, react: 0.28, blur: 0.17, pace: 0.94, float: 0.915, team: 0.3, light: 0.2, booAt: 80, booWait: 0.3, brave: 0.85, look: 0.85, sloppy: 0.16, dirs: 8 },
    hard: { tick: 0.15, react: 0.2, blur: 0.19, pace: 0.94, float: 1, team: 0.22, light: 0.15, booAt: 94, booWait: 0.08, brave: 0.8, look: 1, sloppy: 0, dirs: 24 },
  };

  /** think(pub, mine, dt) returns { x, y, light } for one hunter. */
  const hunter = ({ level = 'medium', random = Math.random } = {}) => {
    const L = LEVELS[level], out = { x: 0, y: 0, light: false }, noise = () => (random() - 0.5) * 2;
    let map = new Float32Array(SN).fill(1 / SN), wait = random() * L.tick, goal = null, keep = 0, at = -1, sawAt = -9, spot = null, wasSeen = -9, sweep = 0, stuck = 0, lastX = 0, lastY = 0;
    /* what everybody sees changes the map at once */
    const guess = (x, y, wide) => { let sum = 0; for (let c = 0; c < SN; c++) sum += map[c] = exp(-((sx(c) - x) ** 2 + (sy(c) - y) ** 2) / (2 * wide * wide)) * (R.clear(x, y, sx(c), sy(c)) ? 1 : 0.06) + 1e-6; for (let c = 0; c < SN; c++) map[c] /= sum; };
    const learn = (pub, mine, dt) => {
      const old = map, next = new Float32Array(SN), k = dt / 0.25; // it may have moved
      for (let c = 0; c < SN; c++) { let stay = 1; for (const [n, w] of around()[c]) { next[n] += old[c] * w * k; stay -= w * k; } next[c] += old[c] * stay; }
      map = next; const me = pub.hunters[mine.me], fresh = pub.ghost && pub.ghost.age < 0.05;
      if (fresh) guess(pub.ghost.x, pub.ghost.y, 30);
      else {
        const busy = pub.things.findIndex((t) => t.busy); if (busy >= 0) guess(THINGS[busy].x, THINGS[busy].y, 45);
        for (const h of pub.hunters) if (h.light) for (let c = 0; c < SN; c++) if (map[c] > 1e-5 && R.lit(h, sx(c), sy(c), 4)) map[c] *= 0.25; // nobody there
      }
      // my own phone: warm or cold
      let sum = 0; const felt = clamp(mine.glow + noise() * L.blur * 0.4, 0, 1);
      for (let c = 0; c < SN; c++) { const off = (R.glow(hypot(sx(c) - me.x, sy(c) - me.y)) - felt) / L.blur; sum += map[c] = map[c] * (0.03 + exp(-off * off)) + 1e-7; }
      for (let c = 0; c < SN; c++) map[c] /= sum;
    };
    const choose = (pub, me, mine) => {
      let best = 0, bv = -1; const walk = nav().walk;
      for (let c = 0; c < SN; c++) {
        let p = map[c]; if (p < 0.0004) continue; const x = sx(c), y = sy(c); for (const [n] of around()[c]) p += map[n] * 0.7;
        const d = walk.distance(me.x, me.y, x, y); let v = p / (d + 170);
        for (let i = 0; i < pub.hunters.length; i++) if (i !== mine.me) { const o = pub.hunters[i], od = hypot(o.x - x, o.y - y); if (od < d && od < 330) v *= L.team + (1 - L.team) * (od / 330); } // somebody else is closer
        if (goal && hypot(goal.x - x, goal.y - y) < 90) v *= 1.5; if (v > bv) { bv = v; best = c; }
      }
      goal = { x: sx(best), y: sy(best) };
    };
    return (pub, mine, dt) => {
      if (pub.head > 0) return out; const me = pub.hunters[mine.me], now = pub.time; wait -= dt; keep -= dt; if (me.drop > 0) out.light = false;
      if (pub.ghost && pub.ghost.age < 0.05) { if (now - wasSeen > 1) sawAt = now + L.react * (0.7 + random() * 0.6); wasSeen = now; if (now >= sawAt) spot = { x: pub.ghost.x, y: pub.ghost.y }; }
      if (wait > 0) return out; const passed = at < 0 ? L.tick : now - at; at = now; wait = L.tick * (0.85 + random() * 0.3); learn(pub, mine, min(1, passed));
      const chase = now - wasSeen < SHOW + 0.5 && now >= sawAt && spot; if (hypot(me.x - lastX, me.y - lastY) < 3 && hypot(out.x, out.y) > 0.5) stuck++; else stuck = 0; lastX = me.x; lastY = me.y;
      if (chase) { goal = spot; keep = 0; } else if (keep <= 0 || !goal || hypot(goal.x - me.x, goal.y - me.y) < 45) { choose(pub, me, mine); keep = 0.9 + random() * 0.6; sweep = noise(); }
      const gx = goal.x - me.x, gy = goal.y - me.y, d = hypot(gx, gy), sees = R.clear(me.x, me.y, goal.x, goal.y); let tx = gx, ty = gy, power = L.pace;
      if (!sees || d > LIGHT.range * 0.75) { const p = nav().walk.way(me.x, me.y, goal.x, goal.y, HUNTER.r * 0.85); tx = p.x - me.x; ty = p.y - me.y; }
      if (chase && sees && d < 135) power = d < 75 ? 0.2 : 0.55; // close enough: keep it in the light
      else if (!chase && sees && d < 120) { power = 0.28; const a = atan2(gy, gx) + sweep * 0.9; tx = Math.cos(a); ty = Math.sin(a); sweep = sweep > 0 ? sweep - 0.45 : sweep + 0.45; }
      const a = atan2(ty, tx) + noise() * L.sloppy + (stuck > 2 ? noise() * 1.6 : 0); out.x = Math.cos(a) * power; out.y = Math.sin(a) * power;
      /* the light: only when it is likely to hit something */
      let hope = 0; for (let c = 0; c < SN; c++) if (map[c] > 0.0008 && R.lit(me, sx(c), sy(c), 14)) hope += map[c];
      const enough = me.battery > 0.3 || out.light; out.light = !me.drop && !me.flat && (chase ? d < LIGHT.range * 1.15 : enough && hope > (out.light ? 0.5 : 1) * L.light * (me.battery > 0.75 ? 0.6 : 1));
      return out;
    };
  };

  /** think(pub, phone, dt) returns { x, y, haunt, walls, boo } for the ghost. */
  /** shy: only hides, for balance.js, which checks that hiding is not the better plan. */
  const ghost = ({ level = 'medium', random = Math.random, shy = false } = {}) => {
    const L = LEVELS[level], out = { x: 0, y: 0, haunt: false, walls: false, boo: false }, noise = () => (random() - 0.5) * 2;
    let wait = 0, goal = null, keep = 0, litFor = 0, booIn = -1, mood = 0, cross = 0; const taste = THINGS.map(() => 0.75 + random() * 0.5);
    /** Seconds until the first hunter could shine on this place. */
    const arrive = (pub, x, y) => { let t = 99; for (const h of pub.hunters) { const straight = hypot(h.x - x, h.y - y), sees = straight < 420 && R.clear(h.x, h.y, x, y), d = sees ? straight : nav().walk.distance(h.x, h.y, x, y); t = min(t, max(0, d - LIGHT.range * (sees ? 0.95 : 0.7)) / HUNTER.speed + (h.drop > 0 ? h.drop : 0) + (sees && h.light ? 0 : 0.35)); } return t; };
    const inLight = (pub, x, y, wide) => { let n = 0; for (const h of pub.hunters) if (h.light && !h.drop && R.lit(h, x, y, wide)) n++; return n; };
    const crowd = (pub, x, y) => { let v = 0; for (const h of pub.hunters) { const d = hypot(h.x - x, h.y - y); v += R.clear(h.x, h.y, x, y) ? max(0, 1 - d / 480) * 2 : max(0, 1 - d / 330) * 0.7; } return v; };
    const rich = (me) => me.walls && me.energy / me.full > 0.3;
    const net = (me, hurry) => (me.walls && hurry ? nav().dash : me.walls && rich(me) ? nav().through : nav().float);
    const flee = (pub, me) => {
      let best = null, bv = -1e9; const n = net(me, true);
      for (let i = 0; i < 26; i++) {
        const a = random() * 2 * PI, far = 110 + random() * 330, x = clamp(me.x + Math.cos(a) * far, 30, W - 30), y = clamp(me.y + Math.sin(a) * far, 30, H - 30), d = n.distance(me.x, me.y, x, y); if (d > 900) continue;
        const v = -crowd(pub, x, y) * 230 * L.look - inLight(pub, x, y, 40) * 200 - d * 0.55 + min(3, arrive(pub, x, y)) * 40 + (d > far * 1.8 ? -60 : 0) - pub.hunters.filter((h) => !h.drop && R.clear(h.x, h.y, x, y) && hypot(h.x - x, h.y - y) < 420).length * 110 + noise() * 60 * L.sloppy; if (v > bv) { bv = v; best = { x, y, run: true }; }
      }
      return best || goal;
    };
    /** Better players look about a second ahead: in which direction would the hunters lose me soonest? */
    const escape = (pub, me) => {
      let best = null, bv = -1e9; const n = L.dirs, turn = random() * 2 * PI, now = pub.hunters.filter((h) => h.drop < 1.2 && hypot(h.x - me.x, h.y - me.y) < 560);
      for (let i = 0; i < n; i++) {
        const a = turn + (i / n) * 2 * PI, ux = Math.cos(a), uy = Math.sin(a); let v = noise() * 25 * L.sloppy, walls = false, x = me.x, y = me.y, ok = true;
        for (let k = 1; k <= 7 && ok; k++) {
          const px = x, py = y, wx = me.x + ux * k * 34, wy = me.y + uy * k * 34; x = clamp(wx, 22, W - 22); y = clamp(wy, 22, H - 22); if (hypot(wx - x, wy - y) > 40) { v -= 14 * (8 - k); break; }
          if (!R.clear(px, py, x, y)) { if (!me.walls) { v -= 25 * (8 - k); ok = false; break; } if (!walls) { walls = true; v -= 26; } }
          const t = k * 0.2; for (const h of now) {
            const dx = me.x - h.x, dy = me.y - h.y, d0 = hypot(dx, dy) || 1, go = min(d0, 105 * t), hx = h.x + (dx / d0) * go, hy = h.y + (dy / d0) * go, d = hypot(x - hx, y - hy);
            if (d > LIGHT.range + 15 || !R.clear(hx, hy, x, y)) continue; const off = abs(turnTo(h.dir, atan2(y - hy, x - hx))); v -= off < LIGHT.half + t * 2.4 ? (h.light ? 26 : 12) * (h.battery < 0.12 ? 0.4 : 1) : 4;
          }
        }
        v -= crowd(pub, x, y) * 26 * L.look; if (goal?.run && hypot(goal.x - x, goal.y - y) < 90) v += 14; if (v > bv) { bv = v; best = { x, y, run: true, direct: true, walls }; }
      }
      return best;
    };
    const plan = (pub, me) => {
      if (shy || !pub.things.some((t) => !t.done)) return flee(pub, me);
      const left = pub.left, need = pub.need - pub.haunted, hide = me.energy / me.full < 0.4 && left < 35 && need > 1; let best = null, bv = -1e9;
      if (!hide) THINGS.forEach((t, i) => {
        const o = pub.things[i]; if (o.done) return; const spot = { x: clamp(t.x + (t.x < 200 ? 48 : t.x > 1000 ? -48 : 0), 30, W - 30), y: clamp(t.y + (t.y < 320 ? 50 : t.y > 600 ? -48 : 0), 30, H - 30) }, go = net(me, false).distance(me.x, me.y, spot.x, spot.y) / GHOST.speed, need = (1 - o.part) * HAUNT.time, spare = arrive(pub, spot.x, spot.y) - need * L.brave - go * 0.15;
        const v = min(spare, 2.5) * 1.3 - go * 0.55 + taste[i] + o.part * 1.5 - crowd(pub, spot.x, spot.y) * 0.8; if (v > bv) { bv = v; best = { ...spot, thing: i, spare }; }
      });
      // nothing is safe enough: wait in a quiet corner, but not for ever
      const patience = L.brave * 1.1 - 1.2 - mood; if (!best || (best.spare < patience && me.near !== best.thing)) { mood += 0.12; return flee(pub, me); } mood = max(0, mood - 0.4); return best;
    };
    return (pub, me, dt) => {
      wait -= dt; keep -= dt; cross -= dt; out.boo = false; litFor = me.lights ? litFor + dt : 0;
      if (me.scare) { const close = pub.hunters.some((h) => h.safe <= 0 && hypot(h.x - me.x, h.y - me.y) < L.booAt), many = pub.hunters.filter((h) => h.light && h.hit).length; if ((close && (me.lights || pub.hunters.some((h) => h.safe <= 0 && hypot(h.x - me.x, h.y - me.y) < 70))) || (many && me.lights)) { if (booIn < 0) booIn = L.booWait * (0.6 + random()); booIn -= dt; if (booIn <= 0) { out.boo = true; booIn = -1; keep = 0; } } } else booIn = -1;
      if (wait > 0) return out; wait = L.tick * (0.7 + random() * 0.6);
      const danger = litFor > L.react * 0.8 || inLight(pub, me.x + me.vx * 0.2, me.y + me.vy * 0.2, 30 * L.look) > 0, busy = out.haunt && me.near >= 0 ? pub.things[me.near] : null;
      const last = busy && (1 - busy.part) * HAUNT.time; // seconds still needed here
      if (danger && !(busy && last < 0.8 * L.brave)) { if (L.dirs) { goal = escape(pub, me); keep = 0.35; } else if (!goal?.run || keep <= 0 || hypot(goal.x - me.x, goal.y - me.y) < 40) { goal = flee(pub, me); keep = 0.7; } }
      else if (busy) { if (arrive(pub, me.x, me.y) < 0.12 && last > 1.3 && random() < 0.35 * L.look) { goal = flee(pub, me); keep = 0.8; } }
      else if (keep <= 0 || !goal || hypot(goal.x - me.x, goal.y - me.y) < 26) { goal = plan(pub, me); keep = 0.5 + random() * 0.5; }
      if (!goal) { out.x = out.y = 0; return out; }
      const there = goal.thing !== undefined && me.near === goal.thing && hypot(goal.x - me.x, goal.y - me.y) < 34; out.haunt = there; if (there) { out.x = out.y = 0; out.walls = false; return out; }
      const p = goal.direct ? { x: goal.x, y: goal.y, wall: goal.walls && !R.clear(me.x, me.y, goal.x, goal.y) } : net(me, danger).way(me.x, me.y, goal.x, goal.y, GHOST.r * 0.8), dx = p.x - me.x, dy = p.y - me.y, d = hypot(dx, dy), a = atan2(dy, dx) + noise() * L.sloppy, slow = goal.thing !== undefined && d < 30 && !p.wall ? 0.5 : 1;
      if (d < 6) { out.x = out.y = 0; } else { out.x = Math.cos(a) * L.float * slow; out.y = Math.sin(a) * L.float * slow; } if (p.wall) cross = 0.3; out.walls = p.wall || me.inside || cross > 0;
      return out;
    };
  };

  const AI = { hunter, ghost, LEVELS, nav };
  if (node) module.exports = AI; else root.GhostAI = AI;
})(typeof window === 'undefined' ? globalThis : window);
