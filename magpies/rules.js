/* Magpies without a screen: flying, carrying, raiding, and a village that fights back. The TV, the computers and test.js all use this file.
   Units: the place is 1600 by 900, seconds, and (x, y) is always the spot on the ground below a bird. step() returns what happened, as a list of events. */
(function (root) {
  'use strict';
  const W = 1600, H = 900, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const FIELD = { left: 46, right: W - 46, top: 132, bottom: H - 34, cx: 800, cy: 500 };

  /** worth, and weight. A bird carries up to T.strong of weight. */
  const KINDS = {
    button: { name: 'button', worth: 1, weight: 1, r: 13 }, coin: { name: 'coin', worth: 2, weight: 1.2, r: 14 },
    key: { name: 'key', worth: 3, weight: 1.8, r: 18 }, spoon: { name: 'spoon', worth: 4, weight: 2.4, r: 22 },
    teapot: { name: 'teapot', worth: 10, weight: 5.6, r: 30, big: true }, crown: { name: 'crown', worth: 14, weight: 7, r: 30, big: true },
    egg: { name: 'golden egg', worth: 15, weight: 5.6, r: 30, big: true },
  };
  const T = {
    speed: 405, strong: 8.6, drag: 0.066, answer: 6.2, glide: 1.9, reach: 68, near: 112, tap: 0.17, late: 0.2, // flying and grabbing
    charge: 0.5, dash: 560, dashMore: 290, dashTime: 0.24, dashTimeMore: 0.14, again: 1.1, hit: 54, safe: 4.5, dizzy: 0.55, // swooping
    nest: 62, home: 72, unload: 0.13, pull: 0.56, pullMore: 0.09, visit: 3, away: 1.3, restBest: 9, restLast: 20, restChased: 6, // nests
    fair: 130, fresh: 9, // how treasures arrive
    cat: 88, low: 262, hose: 345, boo: 165, caught: 1.25, // the village
  };
  const PLACES = {
    garden: { name: 'The Old Garden', line: 'Cabbages, daisies, and one very sleepy cat.', keeper: 'gardener' },
    market: { name: 'Market Day', line: 'The baker’s cart goes round with something nice on it.', keeper: 'sweeper' },
    roofs: { name: 'The Rooftops', line: 'Warm air above the chimneys lifts even a heavy bird.', keeper: 'cleaner' },
  };
  // Every spot has a twin on the other side, so no nest lives next to all the trouble.
  const NAPS = [[620, 420], [980, 580], [980, 420], [620, 580]], POSTS = [[560, 500], [1040, 500], [800, 390], [800, 610]], ROUND = [[690, 500], [800, 440], [910, 500], [800, 560]];
  const WARM = [[520, 400], [1080, 600], [520, 600], [1080, 400]];

  const weight = (b) => { let n = 0; for (const q of b.load) n += KINDS[q.kind].weight; return n; }, worth = (list) => list.reduce((n, q) => n + KINDS[q.kind].worth, 0);
  const pace = (kilos) => 1 - Math.min(0.56, kilos * T.drag), speedWith = (kilos) => T.speed * pace(kilos);

  /** Nests stand at equal distances along an oval. With few nests the oval is smaller, so nobody flies for ages. */
  const ring = (n) => {
    const size = n <= 2 ? 0.74 : n === 3 ? 0.86 : n <= 5 ? 0.94 : 1, a = 668 * size, b = 296 * (n <= 3 ? 0.9 : 1), at = (t) => { const c = Math.cos(t), s = Math.sin(t), p = 0.82; return { x: FIELD.cx + a * Math.sign(c) * Math.abs(c) ** p, y: FIELD.cy + b * Math.sign(s) * Math.abs(s) ** p }; };
    const pts = []; let long = 0; for (let i = 0; i <= 720; i++) { const p = at((i / 720) * TAU); if (i) long += far(p, pts.at(-1)); p.at = long; pts.push(p); }
    const shift = n === 2 ? 0 : n % 2 ? 0.25 * n : 0.5; // odd: one at the bottom middle; even: mirrored both ways
    return Array.from({ length: n }, (_, i) => { const want = ((((i + shift) / n) % 1) * long), k = Math.max(1, pts.findIndex((q) => q.at >= want)), p = pts[k - 1], q = pts[k], f = (want - p.at) / (q.at - p.at || 1); return { x: Math.round(p.x + (q.x - p.x) * f), y: Math.round(p.y + (q.y - p.y) * f) }; });
  };

  /** birds: [{ team }], one nest per team. */
  const create = ({ birds, place = 'garden', seconds = 180, gentle = false, surprises = true, random = Math.random }) => {
    const teams = 1 + Math.max(...birds.map((b) => b.team)), spots = ring(teams), order = spots.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const nests = Array.from({ length: teams }, (_, i) => ({ i, spot: order[i], ...spots[order[i]], pile: [], raider: -1, taken: 0, rest: 0, restFull: 1, luck: 0 })), mates = nests.map(() => 0);
    const w = { place, seconds, left: seconds, t: 0, gentle, surprises, random, nests, items: [], events: [], nextId: 1, spawn: 0, crownWait: 14, last: false, over: false, wind: null, movers: [], plan: [], bait: 6, warm: place === 'roofs' ? WARM.map(([x, y]) => ({ x, y, r: 88 })) : [], cart: null };
    w.birds = birds.map((b, i) => {
      const n = nests[b.team], k = mates[b.team]++, size = birds.filter((x) => x.team === b.team).length, off = size > 1 ? (k - (size - 1) / 2) * 34 : 0;
      return { i, team: b.team, x: n.x + off, y: n.y, vx: 0, vy: 0, face: n.x > FIELD.cx ? -1 : 1, aim: Math.atan2(FIELD.cy - n.y, FIELD.cx - n.x), load: [], held: 0, down: false, used: false, want: 0, dash: 0, dashX: 0, dashY: 0, dashWith: 0, again: 0, dizzy: 0, wet: 0, safe: 0, strain: 0, unload: 0, pull: 0, pulling: -1, perch: 0, lift: 0, target: null, past: null, pastAt: -9,
        stats: { grabbed: 0, home: 0, stolen: 0, stolenWorth: 0, robbed: 0, hits: 0, dropped: 0, cat: 0, wet: 0, boo: 0, chased: 0, flown: 0, best: 0, carried: 0, egg: 0 } };
    });
    w.cat = { x: 0, y: 0, state: 'sleep', t: 7 + random() * 6, face: 1, aim: null, z: 0, spot: 0 }; w.keeper = { x: ROUND[0][0], y: ROUND[0][1], state: 'walk', t: 6 + random() * 5, go: 1, angle: 0, from: 0, to: 0, face: 1 };
    const post = Math.floor(random() * POSTS.length); w.crow = { x: POSTS[post][0], y: POSTS[post][1], post, state: 'still', t: 9 + random() * 8, go: null }; w.cat.spot = Math.floor(random() * 4); [w.cat.x, w.cat.y] = NAPS[w.cat.spot];
    if (place === 'market') w.cart = { a: random() * TAU, dir: random() < 0.5 ? 1 : -1, x: 800, y: 500, wait: 5, load: null, face: 1 };
    if (surprises) { const kinds = ['parade', 'wind', 'jar']; for (let i = 2; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; } const until = seconds - 42; for (let i = 0, n = Math.min(3, Math.round(until / 42)); i < n; i++) w.plan.push({ kind: kinds[i], at: 24 + (until - 30) * (i / Math.max(1, n)) + random() * 8 }); w.plan.push({ kind: 'egg', at: seconds - 33 }); }
    for (let i = 0; i < wanted(w); i++) bring(w, true);
    return w;
  };

  /* ---------- treasures: where they appear is what keeps the places fair ---------- */
  const wanted = (w) => Math.round((3 + 1.25 * w.birds.length) * (w.last ? 1.4 : 1));
  const put = (w, kind, x, y, o = {}) => { const q = { id: w.nextId++, kind, x, y, vx: 0, vy: 0, z: 0, vz: 0, wait: 0, age: 0, rider: null, ...o }; w.items.push(q); return q; };
  const handy = (n, p) => Math.exp(-far(n, p) / T.fair);
  /** Some places are harder to live in: more neighbors, longer ways. They count a treasure as a little less, so they get a few more. Found by letting computers play, see test.js. */
  const EVEN = { 3: [0.95, 1.03, 1.03], 5: [1.26, 0.81, 1.13, 1.13, 0.81], 6: [0.88, 1.32, 0.88, 0.88, 1.32, 0.88], 7: [1.4, 0.93, 0.74, 1.3, 1.3, 0.74, 0.93], 8: [0.79, 1.3, 1.3, 0.79, 0.79, 1.3, 1.3, 0.79] };
  const even = (w, n) => EVEN[w.nests.length]?.[n.spot] || 1;
  /** A free spot, chosen so that over time every nest gets equally much within easy reach. Nests that are behind get slightly more. */
  const spot = (w, value, space = 62) => {
    const mean = w.nests.reduce((s, n) => s + n.luck, 0) / w.nests.length, sums = w.nests.map((n) => worth(n.pile)), high = Math.max(1, ...sums), need = w.nests.map((n, i) => mean - n.luck + (1 - sums[i] / high) * 1.6);
    let best = null; for (let k = 0; k < 22; k++) {
      const p = { x: FIELD.left + 40 + w.random() * (FIELD.right - FIELD.left - 80), y: FIELD.top + 40 + w.random() * (FIELD.bottom - FIELD.top - 80) }; if (w.nests.some((n) => far(n, p) < 142) || w.items.some((q) => far(q, p) < space) || far(p, w.crow) < 60) continue;
      const h = w.nests.map((n) => handy(n, p)), sum = h.reduce((a, b) => a + b, 0), score = h.reduce((s, v, i) => s + (v / sum) * need[i], 0) + w.random() * 0.35; if (!best || score > best.score) best = { ...p, h, sum, score };
    }
    if (!best) return { x: FIELD.cx + (w.random() - 0.5) * 500, y: FIELD.cy + (w.random() - 0.5) * 220 }; w.nests.forEach((n, i) => { n.luck += ((best.h[i] / best.sum) * value) / even(w, n); }); return best;
  };
  const bring = (w, start) => {
    const bigs = w.items.filter((q) => KINDS[q.kind].big).length, room = Math.max(1, Math.round(w.birds.length / 3)), r = w.random(); let kind = r < 0.31 ? 'button' : r < 0.63 ? 'coin' : r < 0.76 ? 'key' : r < 0.9 ? 'spoon' : 'teapot';
    if (kind === 'teapot') { if (bigs >= room || start) kind = 'spoon'; else if (w.crownWait <= 0) { kind = 'crown'; w.crownWait = 34; } } const p = spot(w, KINDS[kind].worth); const q = put(w, kind, p.x, p.y, { z: start ? 0 : 150, wait: start ? 0 : 0.35 }); if (!start) w.events.push({ type: 'appear', kind, x: q.x, y: q.y }); return q;
  };
  const scatter = (w, q, x, y, force = 170, wait = 0.35) => { const a = w.random() * TAU, v = force * (0.55 + w.random() * 0.7); Object.assign(q, { x, y, z: 34, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, vz: 190 + w.random() * 90, wait, rider: null, age: 0 }); w.items.push(q); };
  const spill = (w, b, n, force) => { const out = []; while (n-- > 0 && b.load.length) { const q = b.load.pop(); scatter(w, q, b.x, b.y, force); out.push(q.kind); b.stats.dropped++; } return out; };

  /* ---------- birds ---------- */
  const atHome = (w, b) => far(b, w.nests[b.team]) < T.home + 14;
  const low = (b) => Math.hypot(b.vx, b.vy) < T.low || b.strain > 0;
  const inReach = (w, b, reach = T.reach) => { let best = null, score = 1e9; const kilos = weight(b); for (const q of w.items) { if (q.wait > 0 || q.z > 70) continue; const d = far(q, b); if (d > reach) continue; const s = d - KINDS[q.kind].worth * 2.4 + (kilos + KINDS[q.kind].weight > T.strong ? 500 : 0); if (s < score) { score = s; best = q; } } return best; };
  const fits = (b, q) => weight(b) + KINDS[q.kind].weight <= T.strong + 1e-6;
  const leaveNest = (w, b, why) => {
    const n = w.nests[b.pulling]; if (!n) return; b.pulling = -1; b.pull = 0; n.raider = -1; if (n.taken || why === 'chased') { // the nest needs a moment for itself, longer when it has little
      const sums = w.nests.map((m) => worth(m.pile)), rank = sums.filter((s) => s > sums[n.i]).length / Math.max(1, sums.length - 1); n.rest = n.restFull = n.taken ? T.restBest + (T.restLast - T.restBest) * rank : T.restChased; w.events.push({ type: 'rest', nest: n.i }); } if (n.taken && (!why || why === 'enough' || why === 'full' || why === 'empty')) b.safe = Math.max(b.safe, T.away); // a head start
    if (n.taken || why) w.events.push({ type: 'raidEnd', i: b.i, nest: n.i, taken: n.taken, why }); n.taken = 0;
  };
  const caught = (w, b, by) => {
    if (b.pulling >= 0) leaveNest(w, b, by); const lost = spill(w, b, w.gentle ? Math.ceil(b.load.length / 2) : 9, 150); b.dizzy = w.gentle ? 0.8 : T.caught; b.safe = T.safe; b.dash = 0; b.held = 0; b.down = false; b.used = true; b.stats[by]++; if (by === 'wet') { b.wet = 1.6; b.dizzy = 0.5; } w.events.push({ type: 'caught', by, i: b.i, lost });
  };
  const take = (w, b, q) => { w.items.splice(w.items.indexOf(q), 1); const { rider } = q; q.rider = null; q.z = 0; b.load.push(q); b.strain = KINDS[q.kind].weight * 0.075; b.stats.grabbed++; w.events.push({ type: 'grab', i: b.i, kind: q.kind, from: rider, x: q.x, y: q.y }); };

  const fly = (w, b, input, dt) => {
    for (const k of ['again', 'dizzy', 'wet', 'safe', 'strain', 'want', 'unload', 'lift', 'perch']) if (b[k] > 0) b[k] = Math.max(0, b[k] - dt);
    let { x, y } = input; const size = Math.hypot(x, y); if (size > 1) { x /= size; y /= size; } const awake = b.dizzy <= 0; if (!awake) x = y = 0;
    const nest = w.nests.find((n) => n.i !== b.team && far(n, b) < T.nest), open = nest && !w.gentle && nest.rest <= 0 && nest.pile.length > 0 && (nest.raider < 0 || nest.raider === b.i);

    /* the button: a press grabs at once; a short tap with nothing around drops; a longer hold makes a swoop */
    const press = awake && input.down && !b.down, loose = !input.down && b.down; b.down = input.down && (b.down || press);
    if (press) { b.held = 0; b.used = false; b.want = T.tap + 0.06; if (open) { b.perch = 0.45; b.used = true; b.want = 0; } }
    if (b.down) b.held += dt;
    b.target = inReach(w, b);
    if (b.target && awake) { b.past = b.target; b.pastAt = w.t; } // a tap that comes a moment too late still counts
    if (b.want > 0 && !b.used && awake) { const q = b.target || (b.past && w.t - b.pastAt < T.late && w.items.includes(b.past) && far(b.past, b) < 150 && fits(b, b.past) ? b.past : null); if (q) { b.used = true; b.want = 0; if (fits(b, q)) take(w, b, q); else w.events.push({ type: 'heavy', i: b.i }); } }
    if (loose && awake) {
      const c = clamp((b.held - T.tap) / T.charge, 0, 1);
      if (b.held < T.tap) { if (!b.used && b.load.length && !inReach(w, b, T.near) && !w.nests.some((n) => n.i !== b.team && far(n, b) < T.nest + 26)) { const q = b.load.pop(); b.used = true; b.want = 0; Object.assign(q, { x: b.x, y: b.y, z: 30, vx: b.vx * 0.35, vy: b.vy * 0.35, vz: 40, wait: 0.45, rider: null, age: 0 }); w.items.push(q); w.events.push({ type: 'drop', i: b.i, kind: q.kind }); } }
      else if (b.again <= 0) { const a = size > 0.2 ? Math.atan2(y, x) : b.aim, f = 1 - weight(b) * 0.045, v = (T.dash + T.dashMore * c) * f; if (b.pulling >= 0) leaveNest(w, b); b.dash = T.dashTime + T.dashTimeMore * c; b.dashX = Math.cos(a) * v; b.dashY = Math.sin(a) * v; b.dashWith = c; b.again = T.again; b.hitList = []; w.events.push({ type: 'swoop', i: b.i, power: c }); }
      b.held = 0;
    }
    if (!b.down) b.held = 0; const charging = b.down && b.held > T.tap && b.again <= 0;

    /* flying: quick to answer, slow to stop */
    const kilos = weight(b), warm = w.warm.some((c) => far(c, b) < c.r); if (warm) { if (b.lift <= 0 && kilos > 1) w.events.push({ type: 'lift', i: b.i }); b.lift = 2.4; }
    let top = T.speed * (b.lift > 0 ? Math.max(pace(kilos) + 0.26, Math.min(1.04, pace(kilos) + 0.26)) : pace(kilos)); top = Math.min(top, T.speed * 1.04); if (charging) top *= 0.76; if (b.strain > 0) top *= 0.42; if (b.wet > 0) top *= 0.6; if (open && b.dash <= 0 && size < 0.6) top *= 0.5;
    if (b.dash > 0) { b.dash -= dt; const s = Math.hypot(b.dashX, b.dashY); if (size > 0.3) { const now = Math.atan2(b.dashY, b.dashX), to = Math.atan2(y, x), turn = clamp(Math.atan2(Math.sin(to - now), Math.cos(to - now)), -2.6 * dt, 2.6 * dt); b.dashX = Math.cos(now + turn) * s; b.dashY = Math.sin(now + turn) * s; } b.vx = b.dashX; b.vy = b.dashY; }
    else {
      let tx = x * top, ty = y * top, k = awake ? (size > 0.05 ? T.answer * (1 - kilos * 0.035) : T.glide + kilos * 0.12) : 2.6; if (Math.hypot(b.vx, b.vy) > top * 1.15) k = Math.min(k, 4.6);
      if (b.perch > 0 && nest || (open && size < 0.45)) { tx = (nest.x - b.x) * 5; ty = (nest.y - b.y) * 5; k = 9; } // it lands by itself
      const e = 1 - Math.exp(-k * dt); b.vx += (tx - b.vx) * e; b.vy += (ty - b.vy) * e;
    }
    if (size > 0.15 && awake) b.aim = Math.atan2(y, x); const v = Math.hypot(b.vx, b.vy); if (Math.abs(b.vx) > 26 && b.dizzy <= 0) b.face = Math.sign(b.vx); b.stats.flown += v * dt;
    let wx = 0, wy = 0; if (w.wind?.power && b.pulling < 0 && !atHome(w, b)) { const f = 128 * w.wind.power * (1 - Math.min(0.5, kilos * 0.05)); wx = w.wind.x * f; wy = w.wind.y * f; }
    b.x += (b.vx + wx) * dt; b.y += (b.vy + wy) * dt; if (b.x < FIELD.left || b.x > FIELD.right) { b.x = clamp(b.x, FIELD.left, FIELD.right); b.vx = 0; b.dash = 0; } if (b.y < FIELD.top || b.y > FIELD.bottom) { b.y = clamp(b.y, FIELD.top, FIELD.bottom); b.vy = 0; b.dash = 0; }

    /* home: everything you carry hops into the nest, one after another */
    const own = w.nests[b.team]; if (b.load.length && awake && b.unload <= 0 && far(b, own) < T.home) { const q = b.load.shift(), { worth: gain } = KINDS[q.kind]; own.pile.push(q); q.x = q.y = 0; b.unload = T.unload; b.stats.home++; b.stats.carried += gain; b.stats.best = Math.max(b.stats.best, gain); if (q.kind === 'egg') b.stats.egg++; w.events.push({ type: 'home', i: b.i, nest: own.i, kind: q.kind, worth: gain, left: b.load.length }); }

    /* somebody else's nest */
    if (b.pulling >= 0) { const n = w.nests[b.pulling]; if (far(n, b) > T.nest + 12 || !n.pile.length || b.dash > 0) leaveNest(w, b, n.pile.length ? undefined : 'empty'); }
    if (b.pulling < 0 && open && awake && b.dash <= 0 && v < 165 && !w.birds.some((o) => o.team === nest.i && o.dizzy <= 0 && far(o, nest) < T.home)) { b.pulling = nest.i; b.pull = 0; nest.raider = b.i; nest.taken = 0; w.events.push({ type: 'raid', i: b.i, nest: nest.i }); }
    if (b.pulling >= 0 && awake) {
      const n = w.nests[b.pulling], q = n.pile.at(-1); if (!fits(b, q)) return leaveNest(w, b, 'full'); b.pull += dt / (T.pull + KINDS[q.kind].weight * T.pullMore);
      if (b.pull >= 1) { b.pull = 0; n.pile.pop(); q.x = b.x; q.y = b.y; b.load.push(q); n.taken++; b.stats.stolen++; b.stats.stolenWorth += KINDS[q.kind].worth; const owners = w.birds.filter((o) => o.team === n.i); owners.forEach((o) => { o.stats.robbed++; }); w.events.push({ type: 'pull', i: b.i, nest: n.i, kind: q.kind, worth: KINDS[q.kind].worth }); if (n.taken >= T.visit) leaveNest(w, b, 'enough'); }
    }
  };

  /** Birds that meet: swoops, owners who come home, and a little elbow room. */
  const meet = (w, dt) => {
    for (const n of w.nests) { if (n.raider < 0) continue; const thief = w.birds[n.raider], owner = w.birds.find((o) => o.team === n.i && o.dizzy <= 0 && far(o, n) < T.home + 12); if (!owner) continue; const { taken } = n, a = Math.atan2(thief.y - owner.y, thief.x - owner.x); leaveNest(w, thief, 'chased'); const lost = spill(w, thief, Math.ceil(taken / 2), 90); thief.vx = Math.cos(a) * 520; thief.vy = Math.sin(a) * 420; thief.dizzy = 0.28; thief.safe = 1.2; owner.stats.chased++; w.events.push({ type: 'shoo', i: owner.i, thief: thief.i, nest: n.i, lost }); }
    for (let i = 0; i < w.birds.length; i++) for (let j = i + 1; j < w.birds.length; j++) {
      const a = w.birds[i], b = w.birds[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
      if (d < 74) { const p = (74 - d) * 4.6 * dt; if (a.pulling < 0) { a.x -= nx * p; a.y -= ny * p; } if (b.pulling < 0) { b.x += nx * p; b.y += ny * p; } }
      if (d > T.hit || a.team === b.team) continue; const ha = a.dash > 0 && !a.hitList.includes(j), hb = b.dash > 0 && !b.hitList.includes(i);
      if (ha && hb) { a.hitList.push(j); b.hitList.push(i); for (const [q, s] of [[a, -1], [b, 1]]) { q.dash = 0; q.vx = nx * 340 * s; q.vy = ny * 340 * s; spill(w, q, 1, 130); q.dizzy = 0.3; q.safe = 1; } w.events.push({ type: 'clash', a: i, b: j, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); continue; }
      for (const [q, o, s, yes] of [[a, b, 1, ha], [b, a, -1, hb]]) {
        if (!yes) continue; q.hitList.push(o.i); if (o.safe > 0) { w.events.push({ type: 'miss', i: q.i, on: o.i }); continue; } const n = o.load.length; if (o.pulling >= 0) leaveNest(w, o, 'hit');
        const lost = spill(w, o, w.gentle ? 1 : Math.max(1, n >> 1), 160), f = 300 + q.dashWith * 160; o.vx = nx * s * f; o.vy = ny * s * f; o.dash = 0; o.dizzy = n ? T.dizzy : 0.3; o.safe = T.safe; o.held = 0; o.down = false; o.used = true; q.dash = Math.min(q.dash, 0.05); if (n) q.stats.hits++; w.events.push({ type: 'hit', i: q.i, on: o.i, lost, power: q.dashWith, x: o.x, y: o.y });
      }
    }
  };

  /* ---------- the village ---------- */
  const slow = (w) => (w.gentle ? 1.45 : 1), clearOf = (w, p, d) => w.nests.every((n) => far(n, p) > d);
  const walk = (m, to, speed, dt) => { const dx = to.x - m.x, dy = to.y - m.y, d = Math.hypot(dx, dy); if (d < speed * dt + 1) { m.x = to.x; m.y = to.y; return true; } m.x += (dx / d) * speed * dt; m.y += (dy / d) * speed * dt; if (Math.abs(dx) > 4) m.face = Math.sign(dx); return false; };
  const pickOne = (w, list, score) => { let sum = 0; const s = list.map((q) => { const v = Math.max(0, score(q)); sum += v; return v; }); if (!sum) return null; let r = w.random() * sum; for (let i = 0; i < list.length; i++) { r -= s[i]; if (r <= 0) return list[i]; } return list.at(-1); };
  const village = (w, dt) => {
    const { cat, keeper, crow, random } = w, say = (type, o = {}) => w.events.push({ type, ...o });
    cat.t -= dt;
    if (cat.state === 'sleep') { if (cat.t <= 0) { cat.state = 'wake'; cat.t = 1.1; say('catWake'); } }
    else if (cat.state === 'wake') { if (cat.t <= 0) { cat.state = 'stalk'; cat.t = 4.5; } }
    else if (cat.state === 'stalk') {
      const prey = w.birds.filter((b) => b.safe <= 0 && far(b, cat) < 560 && clearOf(w, b, T.home + 60)).sort((a, b) => far(a, cat) + (low(a) ? 0 : 260) - far(b, cat) - (low(b) ? 0 : 260))[0];
      if (prey && far(prey, cat) < 235 && low(prey)) { const p = { x: prey.x + prey.vx * 0.3, y: prey.y + prey.vy * 0.3 }; if (clearOf(w, p, T.cat + 50)) { cat.aim = p; cat.prey = prey.i; cat.state = 'aim'; cat.t = 1.45 * slow(w); cat.face = Math.sign(p.x - cat.x) || 1; say('catAim', p); } } else if (prey) walk(cat, prey, 150, dt); if (cat.state === 'stalk' && cat.t <= 0) cat.state = 'back';
    } else if (cat.state === 'aim') {
      // the paw follows its bird for a moment, then stays where it is: that is the time to turn away
      if (cat.t > 0.7 * slow(w)) { const b = w.birds[cat.prey], p = { x: b.x + b.vx * 0.38, y: b.y + b.vy * 0.38 }, d = far(p, cat.aim) || 1, go = Math.min(d, 330 * dt), n = { x: cat.aim.x + ((p.x - cat.aim.x) / d) * go, y: cat.aim.y + ((p.y - cat.aim.y) / d) * go }; if (clearOf(w, n, T.cat + 50) && far(n, cat) < 330) cat.aim = n; }
      if (cat.t <= 0) { cat.state = 'leap'; cat.t = 0.34; cat.from = { x: cat.x, y: cat.y }; say('catLeap'); }
    }
    else if (cat.state === 'leap') { const k = clamp(1 - cat.t / 0.34, 0, 1); cat.x = cat.from.x + (cat.aim.x - cat.from.x) * k; cat.y = cat.from.y + (cat.aim.y - cat.from.y) * k; cat.z = Math.sin(k * Math.PI) * 74; if (cat.t <= 0) { cat.z = 0; const got = w.birds.filter((b) => b.safe <= 0 && far(b, cat.aim) < T.cat && low(b) && b.dash <= 0 && !atHome(w, b)); got.forEach((b) => caught(w, b, 'cat')); say('catLand', { got: got.length, x: cat.x, y: cat.y }); cat.aim = null; cat.state = 'lick'; cat.t = got.length ? 2 : 1.3; } }
    else if (cat.state === 'lick') { if (cat.t <= 0) { cat.state = 'back'; cat.spot = Math.floor(random() * 4); } }
    else if (cat.state === 'back') { if (walk(cat, { x: NAPS[cat.spot][0], y: NAPS[cat.spot][1] }, 120, dt)) { cat.state = 'sleep'; cat.t = (w.last ? 5 : 9) + random() * 7; } }

    keeper.t -= dt;
    if (keeper.state === 'walk') {
      if (walk(keeper, { x: ROUND[keeper.go][0], y: ROUND[keeper.go][1] }, 62, dt)) keeper.go = (keeper.go + (random() < 0.5 ? 1 : ROUND.length - 1)) % ROUND.length;
      if (keeper.t <= 0) { const b = pickOne(w, w.birds, (o) => (far(o, keeper) > T.hose + 40 || far(o, keeper) < 60 || o.safe > 0 || atHome(w, o) ? 0 : 1 + worth(o.load) * 0.35)); if (b) { const a = Math.atan2(b.y + b.vy * 0.4 - keeper.y, b.x + b.vx * 0.4 - keeper.x), side = random() < 0.5 ? 1 : -1; Object.assign(keeper, { state: 'aim', t: 1.25 * slow(w), from: a - 0.42 * side, to: a + 0.42 * side, angle: a - 0.42 * side, face: Math.cos(a) < 0 ? -1 : 1 }); say('hoseAim'); } else keeper.t = 0.6; }
    } else if (keeper.state === 'aim') { if (keeper.t <= 0) { keeper.state = 'spray'; keeper.t = 1.9; say('hose'); } }
    else if (keeper.state === 'spray') { const k = clamp(1 - keeper.t / 1.9, 0, 1); keeper.angle = keeper.from + (keeper.to - keeper.from) * k; keeper.long = T.hose * Math.min(1, (1.9 - keeper.t) * 5); for (const b of w.birds) if (b.safe <= 0 && !atHome(w, b) && inJet(keeper, b)) caught(w, b, 'wet'); if (keeper.t <= 0) { keeper.state = 'walk'; keeper.t = (w.last ? 6 : 9) + random() * 7; } }

    crow.t -= dt;
    if (crow.state === 'still') { if (crow.t <= 0) { if (random() < 0.34) { crow.state = 'twitch'; crow.t = 1; say('twitch'); } else { crow.state = 'warn'; crow.t = 1.35 * slow(w); say('booWarn'); } } }
    else if (crow.state === 'twitch') { if (crow.t <= 0) { crow.state = 'still'; crow.t = 4 + random() * 6; } }
    else if (crow.state === 'warn') { if (crow.t <= 0) { crow.state = 'boo'; crow.t = 0.7; const got = w.birds.filter((b) => b.safe <= 0 && far(b, crow) < T.boo && !atHome(w, b) && b.pulling < 0); got.forEach((b) => { const a = Math.atan2(b.y - crow.y, b.x - crow.x); caught(w, b, 'boo'); b.dizzy *= 0.7; b.vx = Math.cos(a) * 560; b.vy = Math.sin(a) * 460; }); say('boo', { got: got.length }); } }
    else if (crow.state === 'boo') { if (crow.t <= 0) { if (random() < 0.65) { let p; do p = Math.floor(random() * POSTS.length); while (p === crow.post); crow.post = p; crow.state = 'sneak'; say('sneak'); } else { crow.state = 'still'; crow.t = 9 + random() * 8; } } }
    else if (crow.state === 'sneak') { if (walk(crow, { x: POSTS[crow.post][0], y: POSTS[crow.post][1] }, 135, dt)) { crow.state = 'still'; crow.t = 8 + random() * 8; } }
    // he likes to have something shiny at his feet
    if ((w.bait -= dt) <= 0) { w.bait = 11 + random() * 6; if (crow.state === 'still' && !w.items.some((q) => far(q, crow) < 90)) { const a = random() * TAU; put(w, random() < 0.6 ? 'spoon' : 'key', crow.x + Math.cos(a) * 58, crow.y + 14 + Math.abs(Math.sin(a)) * 40, { z: 40 }); } }

    if (w.cart) { const c = w.cart; c.a += (c.dir * dt * 0.3); c.px = c.x; c.x = FIELD.cx + Math.cos(c.a) * 330; c.y = FIELD.cy + Math.sin(c.a) * 132; c.face = Math.sign(c.x - c.px) || 1; if (c.load && !w.items.includes(c.load)) { c.load = null; c.wait = 9 + random() * 7; } if (!c.load && (c.wait -= dt) <= 0) { c.load = put(w, random() < 0.6 ? 'teapot' : 'spoon', c.x, c.y, { rider: 'cart' }); say('cart'); } if (c.load) { c.load.x = c.x; c.load.y = c.y; c.load.z = 26; } }
  };
  /** Is this bird in the water? */
  const inJet = (k, b) => { const d = far(b, k); if (d > k.long || d < 20) return false; const a = Math.atan2(b.y - k.y, b.x - k.x) - k.angle; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.1 + 18 / d; };

  /* ---------- surprises ---------- */
  const surprise = (w, kind) => {
    const { random } = w, say = (type, o = {}) => w.events.push({ type, ...o });
    if (kind === 'wind') { const a = Math.floor(random() * 8) * (TAU / 8); w.wind = { x: Math.cos(a), y: Math.sin(a) * 0.7, t: 0, power: 0 }; say('windWarn'); }
    if (kind === 'parade') { const dir = random() < 0.5 ? 1 : -1, y = FIELD.cy + (random() - 0.5) * 60, n = 5 + Math.min(4, Math.round(w.birds.length / 2)), loads = Array.from({ length: n }, (_, i) => (i === (n >> 1) ? 'teapot' : i % 2 ? 'spoon' : random() < 0.5 ? 'coin' : 'key')); w.movers = loads.map((k, i) => { const m = { i, dir, x: (dir > 0 ? -60 : W + 60) - dir * i * 74, y, y0: y, item: null, t: i * 0.4 }; m.item = put(w, k, m.x, y, { rider: 'duck', wait: 0.2 }); return m; }); say('parade'); }
    if (kind === 'jar') { const p = spot(w, 9, 20), n = 6 + w.birds.length; say('jar', { x: p.x, y: p.y }); for (let i = 0; i < n; i++) { const q = { id: w.nextId++, kind: i % 4 === 3 ? 'coin' : 'button' }; scatter(w, q, p.x, p.y, 330, 1); q.z = 90; } }
    if (kind === 'egg') { const all = Array.from({ length: 40 }, () => ({ x: FIELD.cx + (random() - 0.5) * 900, y: FIELD.cy + (random() - 0.5) * 340 })).filter((p) => clearOf(w, p, 200)), even = (p) => { const d = w.nests.map((n) => far(n, p)).sort((a, b) => a - b); return d[Math.min(d.length, 4) - 1] - d[0]; }, p = all.sort((a, b) => even(a) - even(b))[Math.floor(random() * 3)] || { x: FIELD.cx, y: FIELD.cy }; put(w, 'egg', p.x, p.y, { z: 520, fall: true, wait: 3.2 }); say('egg', p); }
  };
  const surprises = (w, dt) => {
    while (w.plan.length && w.t >= w.plan[0].at) surprise(w, w.plan.shift().kind);
    if (w.wind) { const q = w.wind, was = q.power; q.t += dt; q.power = q.t < 2 ? 0 : q.t < 3 ? q.t - 2 : q.t < 8.5 ? 1 : Math.max(0, 9.5 - q.t); if (q.power && !was) w.events.push({ type: 'wind' }); if (q.t > 9.5) w.wind = null; }
    for (const m of w.movers) { m.t += dt; m.x += m.dir * 96 * dt; m.y = m.y0 + Math.sin(m.x / 170) * 74; if (m.item) { if (w.items.includes(m.item) && m.item.rider) Object.assign(m.item, { x: m.x, y: m.y, z: 30 }); else m.item = null; } }
    if (w.movers.length && w.movers.every((m) => (m.dir > 0 ? m.x > W + 70 : m.x < -70))) { w.items = w.items.filter((q) => q.rider !== 'duck'); w.movers = []; }
  };

  const things = (w, dt) => {
    for (const q of w.items) {
      q.age += dt; if (q.wait > 0) q.wait -= dt; if (q.rider) continue;
      if (q.fall) { q.z = Math.max(0, q.z - 165 * dt); if (q.z === 0) q.fall = false; continue; }
      if (q.z > 0 || q.vz > 0) { q.vz -= 900 * dt; q.z += q.vz * dt; if (q.z <= 0) { q.z = 0; if (q.vz < -130) { q.vz *= -0.34; w.events.push({ type: 'plink', kind: q.kind, x: q.x, y: q.y }); } else q.vz = 0; } }
      const f = Math.exp(-dt * (q.z > 0 ? 0.6 : 5.5)); q.vx *= f; q.vy *= f; let wx = 0, wy = 0; if (w.wind?.power && KINDS[q.kind].weight < 1.5) { wx = w.wind.x * 34 * w.wind.power; wy = w.wind.y * 34 * w.wind.power; }
      q.x = clamp(q.x + (q.vx + wx) * dt, FIELD.left + 14, FIELD.right - 14); q.y = clamp(q.y + (q.vy + wy) * dt, FIELD.top + 24, FIELD.bottom - 12);
      for (const n of w.nests) { const d = far(n, q) || 1; if (d < 104) { q.x = n.x + ((q.x - n.x) / d) * 104; q.y = n.y + ((q.y - n.y) / d) * 104; if (q.y > FIELD.bottom - 12) { q.y = FIELD.bottom - 12; q.x += (q.x < n.x ? -1 : 1) * 60 * dt; } } } // nothing hides under a nest
    }
    for (const n of w.nests) if (n.rest > 0) { n.rest = Math.max(0, n.rest - dt); if (!n.rest) w.events.push({ type: 'awake', nest: n.i }); }
    w.crownWait -= dt; w.spawn -= dt; if (w.spawn <= 0) { w.spawn = (T.fresh / w.birds.length) * (w.last ? 0.6 : 1); if (w.items.filter((q) => !q.rider).length < wanted(w)) bring(w); }
  };

  /** inputs: one { x, y, down } per bird. */
  const step = (w, inputs, dt) => {
    w.events = []; if (w.over) return w.events; w.t += dt; w.left = Math.max(0, w.left - dt);
    w.birds.forEach((b, i) => fly(w, b, inputs[i], dt)); meet(w, dt); village(w, dt); surprises(w, dt); things(w, dt);
    if (!w.last && w.left <= 30) { w.last = true; w.events.push({ type: 'last' }); }
    if (w.left <= 0) { w.over = true; w.birds.forEach((b) => { if (b.pulling >= 0) leaveNest(w, b); }); w.events.push({ type: 'over' }); }
    return w.events;
  };

  /* ---------- after the round ---------- */
  const AWARDS = [
    { id: 'thief', name: 'Biggest thief', say: (n) => `took ${n} ${n === 1 ? 'thing' : 'things'} from other nests`, of: (s) => s.stolen, min: 2 },
    { id: 'robbed', name: 'Most robbed', say: (n) => `lost ${n} ${n === 1 ? 'treasure' : 'treasures'} to thieves`, of: (s) => s.robbed, min: 2 },
    { id: 'guard', name: 'Best guard', say: (n) => `chased ${n} ${n === 1 ? 'thief' : 'thieves'} off the nest`, of: (s) => s.chased, min: 1 },
    { id: 'pirate', name: 'Terror of the skies', say: (n) => `swooped ${n} times into a loaded bird`, of: (s) => s.hits, min: 2 },
    { id: 'cat', name: 'The cat’s favorite', say: (n) => (n === 1 ? 'was caught by the cat' : `was caught by the cat ${n} times`), of: (s) => s.cat, min: 1 },
    { id: 'wet', name: 'Freshly washed', say: (n) => (n === 1 ? 'found the water' : `had ${n} showers`), of: (s) => s.wet, min: 1 },
    { id: 'boo', name: 'Easily startled', say: (n) => (n === 1 ? 'believed in the scarecrow' : `jumped ${n} times at the scarecrow`), of: (s) => s.boo, min: 1 },
    { id: 'drop', name: 'Butterbeak', say: (n) => `let ${n} things slip`, of: (s) => s.dropped, min: 4 },
    { id: 'busy', name: 'Busiest wings', say: (n) => `made ${n} deliveries`, of: (s) => s.home, min: 6 },
    { id: 'tourist', name: 'The tourist', say: (n) => `flew ${n} times across the village`, of: (s) => Math.floor(s.flown / W), min: 8 },
  ];
  /** Up to `count` funny prizes, for different birds as far as possible. The rarer kinds come first. */
  const awards = (w, count = 3, random = Math.random) => {
    const found = AWARDS.map((a) => { const list = w.birds.map((b) => a.of(b.stats)), high = Math.max(...list), who = list.map((v, i) => i).filter((i) => list[i] === high); return high >= a.min && who.length === 1 ? { ...a, n: high, i: who[0], text: a.say(high), order: (a.id === 'busy' || a.id === 'tourist' ? 2 : a.id === 'thief' || a.id === 'robbed' ? 0 : 1) + random() } : null; }).filter(Boolean).sort((a, b) => a.order - b.order), out = [];
    for (const a of found) if (out.length < count && !out.some((o) => o.i === a.i)) out.push(a); for (const a of found) if (out.length < Math.min(count, 2) && !out.includes(a)) out.push(a); return out;
  };
  /** Which places, in order. More rounds than places: the later ones are by evening. */
  const route = (rounds, random, first) => { const all = Object.keys(PLACES); if (!first) for (let i = 2; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; } return Array.from({ length: rounds }, (_, i) => ({ place: all[i % 3], evening: i >= 3 })); };

  const api = { W, H, FIELD, T, KINDS, PLACES, NAPS, POSTS, create, step, ring, route, awards, weight, worth, pace, speedWith, far, low, atHome, inReach, fits, inJet, surprise, EVEN };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Magpie = api;
})(typeof window === 'object' ? window : globalThis);
