/* A whole match without a screen: running, dribbling, kicking, tackling, the pumpkin and the surprises.
   step() runs 60 times a second. Units: a full pitch for 4 against 4 is about 1330 by 760. Foxes (team 0) play towards +x. */
(function (root) {
  'use strict';
  const { hypot, sin, cos, atan2, abs, min, max, PI, exp, sign } = Math, TAU = PI * 2;
  const clamp = (v, a, b) => max(a, min(b, v)), turnTo = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };

  /* speed: units a second. grip: how quickly they change direction. mass: pushing and tumbling. kick: strength. cool: seconds between tackles */
  const ANIMALS = {
    sheep: { name: 'Sheep', line: 'Good at everything', speed: 338, grip: 11.4, mass: 1, kick: 1, r: 29, cool: 2.2, bars: [3, 3, 3] },
    pig: { name: 'Pig', line: 'Heavy, hard to stop', speed: 328, grip: 9.9, mass: 1.4, kick: 0.98, r: 31, cool: 2.2, bars: [2, 3, 5] },
    chicken: { name: 'Chicken', line: 'Fast but light', speed: 351, grip: 13, mass: 0.78, kick: 0.93, r: 26, cool: 2, bars: [5, 2, 1] },
    goat: { name: 'Goat', line: 'Kicks the hardest', speed: 336, grip: 10.6, mass: 1.02, kick: 1.15, r: 29, cool: 2.3, bars: [3, 5, 3] },
  };
  const KINDS = Object.keys(ANIMALS), DOG = -2, DRAG = 0.78, BALL = 19, WIND = 0.6, ALONE = 0.2, SIZE = { 1: 0.76, 2: 0.86, 3: 0.94, 4: 1 };
  const GOAL = { 1: 60, 2: 76, 3: 90, 4: 98 }, RIPE = 1, TACKLE = { time: 0.21, speed: 740 };

  /** roster: [{ team: 0 | 1, kind }]. random() gives 0 to 1. */
  const create = ({ roster, seconds = 180, surprises = true, random = Math.random }) => {
    const n = max(...[0, 1].map((t) => roster.filter((p) => p.team === t).length)), size = SIZE[clamp(n, 1, 4)];
    const s = {
      size, hw: 665 * size, hh: 379 * size, gh: GOAL[clamp(n, 1, 4)], brittle: [0, 2, 1.5, 1.15, 1][clamp(n, 1, 4)], corner: 135 * size, full: [665 * size, 379 * size], random, t: 0, clock: seconds, seconds, golden: 0, phase: 'ready', wait: 0, score: [0, 0], flip: false,
      surprises, next: 24 + random() * 14, deck: [], now: null, rain: 0, tractor: null, dog: null, geese: [0, 1].map((team) => ({ team, x: 0, y: 0, vy: 0, py: 0, peck: 0, tired: 0, r: 23, called: n < 3, alone: 0, out: n < 3 ? 1 : 0 })), events: [], goals: [],
      animals: roster.map(({ team, kind }, i) => ({ i, team, kind, ...ANIMALS[kind], x: 0, y: 0, vx: 0, vy: 0, face: team ? PI : 0, state: 'run', left: 0, dir: 0, rest: 0, safe: 0, deaf: 0, wind: -1, want: 0, wantFor: 0, run: 0, mud: 0, spin: 0, swing: 0, goals: 0, assists: 0, saves: 0, tackles: 0, own: 0 })),
    };
    s.first = random() < 0.5 ? 0 : 1; kickoff(s, null); return s;
  };

  const freshBall = (s, x, y) => ({ x, y, z: 0, vx: 0, vy: 0, vz: 0, r: BALL, holder: -1, secure: 0, contest: 0, damage: 0, ripeFor: 0, by: -1, prev: -1, prevAt: -99, shot: 0, shotBy: -1, passTo: -1, odd: s.random() * TAU, falling: false, inside: false, m: [1, 0, 0, 0, 0.34, -0.94, 0, 0.94, 0.34], ax: x, ay: y, still: 0, heat: 0 });

  /* where everybody starts: [forward, sideways], from the middle line back to the own goal */
  const LINES = { 1: [[0.2, 0]], 2: [[0.2, -0.06], [0.55, 0.12]], 3: [[0.2, 0], [0.42, -0.5], [0.7, 0.18]], 4: [[0.2, 0], [0.4, -0.56], [0.4, 0.56], [0.76, 0]] };
  /** team: who gets the pumpkin, or null for a fair start. */
  const kickoff = (s, team) => {
    for (const t of [0, 1]) {
      const list = s.animals.filter((a) => a.team === t), dir = t ? 1 : -1, turn = s.score[0] + s.score[1];
      list.forEach((_, k) => { // everybody starts in the front row now and then
        const a = list[(k + turn) % list.length], [f, w] = LINES[list.length][k];
        Object.assign(a, { x: dir * (k === 0 ? (team === t ? 62 : team === null ? 150 : 215) : f * s.hw), y: w * s.hh * (t ? -1 : 1), vx: 0, vy: 0, face: t ? PI : 0, state: 'run', left: 0, rest: 0, safe: 0, deaf: 0, wind: -1, wantFor: 0, spin: 0 });
      });
    }
    s.ball = freshBall(s, 0, 0); s.tractor = null; s.dog = null; if (s.now && s.now.kind !== 'rain') s.now = null; s.phase = 'ready'; s.wait = 0.9; s.concede = team;
    for (const a of s.animals) { a.px = a.x; a.py = a.y; a.pface = a.face; } s.ball.px = 0; s.ball.py = 0; s.ball.pz = 0;
  };

  const say = (s, type, more) => s.events.push({ type, ...more });
  const free = (a) => a.state === 'run' || a.state === 'charge';
  const reach = (a, b) => hypot(b.x - a.x, b.y - a.y) - a.r - b.r;

  /** Keep a circle inside the rounded fences. Returns the wall's direction and speed of the hit, or null. */
  const HIT = { nx: 0, ny: 0, v: 0 };
  const fence = (s, o, r, bounce) => {
    const c = min(s.corner, s.hh - s.gh - 4), qx = abs(o.x) - (s.hw - c), qy = abs(o.y) - (s.hh - c); let nx = 0, ny = 0, deep = 0;
    if (qx > 0 && qy > 0) { const d = hypot(qx, qy); if (d > c - r) { nx = (sign(o.x) * qx) / d; ny = (sign(o.y) * qy) / d; deep = d - (c - r); } }
    else if (abs(o.x) > s.hw - r) { nx = sign(o.x); deep = abs(o.x) - (s.hw - r); } else if (abs(o.y) > s.hh - r) { ny = sign(o.y); deep = abs(o.y) - (s.hh - r); }
    if (deep <= 0) return null;
    o.x -= nx * deep; o.y -= ny * deep; const v = o.vx * nx + o.vy * ny; if (v > 0) { o.vx -= nx * v * (1 + bounce); o.vy -= ny * v * (1 + bounce); }
    HIT.nx = nx; HIT.ny = ny; HIT.v = v; return HIT;
  };

  /* ----- the pumpkin changes owner ----- */
  const touch = (s, a) => { const b = s.ball; if (b.by !== a.i) { b.prev = b.by; b.prevAt = s.t; b.by = a.i; } };
  const give = (s, a) => {
    const b = s.ball, from = b.holder >= 0 ? s.animals[b.holder] : null; if (from) { from.deaf = 0.45; say(s, 'steal', { a: a.i, from: from.i }); }
    if (b.holder === DOG && s.dog) { s.dog.state = 'out'; say(s, 'dogdrop', {}); }
    if (b.shot > 0 && b.shotBy >= 0 && s.animals[b.shotBy].team !== a.team) saved(s, a);
    b.holder = a.i; b.secure = 0.5; b.contest = 0; b.shot = 0; b.passTo = -1; touch(s, a); say(s, 'control', { a: a.i });
  };
  const saved = (s, a) => { const b = s.ball, sg = a.team ? 1 : -1; if (b.x * sg > s.hw * 0.45) { a.saves++; say(s, 'save', { a: a.i }); } b.shot = 0; };
  const loose = (s) => { s.ball.holder = -1; s.ball.contest = 0; };

  /* ----- aiming ----- */
  /** What a kick in direction `dir` with strength p (0 to 1) becomes. Also used to draw the aiming line. */
  const aim = (s, a, dir, p) => {
    const b = s.ball, sg = a.team ? -1 : 1, gx = sg * s.hw, dx = gx - b.x, far = hypot(dx, b.y); let speed = (500 + 640 * p ** 0.85) * a.kick, kind = 'kick', to = -1;
    // a shot: roughly at the goal, and hard enough or close to it
    const hitY = b.y + Math.tan(dir) * dx, ahead = cos(dir) * sg > 0.12, near = abs(turnTo(dir, atan2(clamp(hitY, -s.gh + 26, s.gh - 26) - b.y, dx)));
    let mate = null, best = 0.24;
    for (const m of s.animals) {
      if (m === a || m.team !== a.team || m.state === 'tumble') continue;
      const d = hypot(m.x - b.x, m.y - b.y), off = abs(turnTo(dir, atan2(m.y - b.y, m.x - b.x))); if (d < 70 || d > 860 * s.size || off > 0.62) continue;
      const v = 1 - off / 0.62 - abs(d - 260) / 2600; if (v > best) { best = v; mate = m; }
    }
    const shot = ahead && near < 0.34 && (p > 0.3 ? far < s.hw * 1.45 : far < 250 * s.size + 60 || (!mate && far < s.hw * 0.7));
    if (shot) { dir += turnTo(dir, atan2(clamp(hitY, -s.gh + 26, s.gh - 26) - b.y, dx)) * 0.8; speed = max(speed, 760 * a.kick); kind = 'shot'; }
    else if (mate && (p < 0.45 || best > 0.6)) {
      const d = hypot(mate.x - b.x, mate.y - b.y), t = d / 560, x = mate.x + mate.vx * t * 0.7, y = mate.y + mate.vy * t * 0.7, need = clamp(DRAG * hypot(x - b.x, y - b.y) + 235, 380, 900);
      dir += turnTo(dir, atan2(y - b.y, x - b.x)) * (p < 0.45 ? 0.88 : 0.6); speed = p < 0.45 ? need : max(need, speed * 0.85); kind = 'pass'; to = mate.i;
    }
    return { dir, speed, kind, to };
  };
  const kick = (s, a, p, stick) => {
    const b = s.ball, dir = stick ?? a.face, k = aim(s, a, dir, p), other = b.holder >= 0 && b.holder !== a.i ? s.animals[b.holder] : null;
    if (other) other.deaf = 0.4; if (b.shot > 0 && b.shotBy >= 0 && s.animals[b.shotBy].team !== a.team) saved(s, a); if (b.holder === DOG && s.dog) s.dog.state = 'out';
    loose(s); touch(s, a); b.vx = cos(k.dir) * k.speed; b.vy = sin(k.dir) * k.speed; b.vz = 70 + 190 * p; b.shot = k.kind === 'shot' ? 1.6 : 0; b.shotBy = k.kind === 'shot' ? a.i : -1; b.passTo = k.to; b.kickAt = s.t; b.kicker = a.i;
    a.face = k.dir; a.deaf = 0.32; a.swing = 0.22; a.wantFor = 0; b.damage += (0.036 + 0.05 * p) * s.brittle; b.still = 0; b.ax = b.x; b.ay = b.y; b.odd = s.random() * TAU;
    say(s, 'kick', { a: a.i, p, kind: k.kind, x: b.x, y: b.y, dir: k.dir, speed: k.speed });
  };

  /* ----- one animal, one step ----- */
  const drive = (s, a, inp, dt) => {
    a.rest -= dt; a.safe -= dt; a.deaf -= dt; a.wantFor -= dt; a.swing -= dt; a.mud = max(0, a.mud - dt / 9); a.left -= dt;
    const b = s.ball, m = min(1, hypot(inp.x, inp.y)), way = m > 0.12 ? atan2(inp.y, inp.x) : null, playing = s.phase === 'play' || s.phase === 'goal';
    if (inp.tap) a.wind = 0;
    if (a.wind >= 0) { if (inp.hold) a.wind = min(1, a.wind + dt / WIND); else { a.want = a.wind; a.wantFor = 0.26; a.wind = -1; if (playing) a.swing = 0.22; } }
    if (a.state === 'tumble') { a.wind = -1; a.wantFor = 0; const k = exp(-3.4 * dt); a.vx *= k; a.vy *= k; a.spin += dt * a.whirl; if (a.left <= 0) { a.state = 'run'; a.safe = 1.1; a.spin = 0; say(s, 'up', { a: a.i }); } }
    else if (a.state === 'charge') {
      a.vx = cos(a.dir) * TACKLE.speed; a.vy = sin(a.dir) * TACKLE.speed; a.face = a.dir;
      for (const o of s.animals) if (o.team !== a.team && o.state !== 'tumble' && o.safe <= 0 && hypot(o.x - a.x, o.y - a.y) < a.r + o.r + 2 && abs(turnTo(a.dir, atan2(o.y - a.y, o.x - a.x))) < 0.85) { tumble(s, o, a); a.state = 'run'; a.vx *= 0.45; a.vy *= 0.45; break; }
      if (a.state === 'charge' && b.holder !== a.i && (b.holder === DOG || (b.holder >= 0 && s.animals[b.holder].team !== a.team)) && reach(a, b) < 5) { // the pumpkin comes loose, and the charge goes on
        if (b.holder >= 0) s.animals[b.holder].deaf = 0.5; else if (s.dog) s.dog.state = 'out'; loose(s); touch(s, a); const side = a.dir + (turnTo(a.dir, atan2(b.y - a.y, b.x - a.x)) < 0 ? -0.8 : 0.8); b.vx = cos(side) * 330; b.vy = sin(side) * 330; b.vz = 160; a.clean = true; say(s, 'poke', { a: a.i, x: b.x, y: b.y });
      }
      if (a.state === 'charge' && a.left <= 0 && a.clean) { a.state = 'run'; a.vx *= 0.5; a.vy *= 0.5; }
      if (a.state === 'charge' && a.left <= 0) { a.state = 'slide'; a.left = 0.52; a.mud = 1; if (b.holder === a.i) { loose(s); a.deaf = 0.3; } say(s, 'slide', { a: a.i }); }
    } else if (a.state === 'slide') { const k = exp(-3.3 * dt); a.vx = a.vx * k + inp.x * 160 * dt; a.vy = a.vy * k + inp.y * 160 * dt; if (a.left <= 0) a.state = 'run'; }
    if (a.state === 'run') {
      const top = a.speed * (b.holder === a.i ? 0.91 : 1) * (a.wind > 0.15 ? 0.84 : 1), ease = 1 - exp(-a.grip * (s.rain > 0.3 ? 0.4 : 1) * dt);
      a.vx += (inp.x * top - a.vx) * ease; a.vy += (inp.y * top - a.vy) * ease;
      if (way !== null) a.face += turnTo(a.face, way) * (1 - exp(-15 * dt));
      if (inp.tackle && a.rest <= 0 && playing) {
        a.dir = way ?? a.face; let best = 0.6, t = null; // gentle help towards an opponent who is almost in line, best the one with the pumpkin
        for (const o of s.animals) if (o.team !== a.team && o.state !== 'tumble') { const lead = 0.16, d = hypot(o.x - a.x, o.y - a.y), off = abs(turnTo(a.dir, atan2(o.y + o.vy * lead - a.y, o.x + o.vx * lead - a.x))) - (b.holder === o.i ? 0.2 : 0); if (d < 210 && off < best) { best = off; t = atan2(o.y + o.vy * lead - a.y, o.x + o.vx * lead - a.x); } }
        if (t !== null) a.dir += turnTo(a.dir, t) * 0.4;
        a.state = 'charge'; a.clean = false; a.left = TACKLE.time; a.rest = a.cool; a.wind = -1; a.wantFor = 0; say(s, 'charge', { a: a.i });
      }
      if (a.wantFor > 0 && a.deaf <= 0 && s.phase === 'play' && !b.falling && b.z < 40) {
        const gap = reach(a, b), theirs = b.holder >= 0 && s.animals[b.holder].team !== a.team, ours = b.holder >= 0 && b.holder !== a.i && !theirs;
        if (b.holder === a.i || (!ours && gap < (theirs || b.holder === DOG ? 7 : 22))) kick(s, a, a.want, way);
      }
    }
    a.x += a.vx * dt; a.y += a.vy * dt; a.run += hypot(a.vx, a.vy) * dt * 0.045;
    const hit = fence(s, a, a.r, a.state === 'run' ? 0 : 0.5); if (hit && a.state !== 'run' && hit.v > 200) say(s, 'thud', { a: a.i });
  };
  const tumble = (s, o, a) => {
    const push = (a.mass / o.mass) ** 0.45, b = s.ball; o.state = 'tumble'; o.left = 0.86 * clamp((a.mass / o.mass) ** 0.35, 0.78, 1.25); o.whirl = (s.random() < 0.5 ? -1 : 1) * 13; o.vx = cos(a.dir) * 430 * push; o.vy = sin(a.dir) * 430 * push; o.wind = -1; o.wantFor = 0; o.mud = max(o.mud, 0.5); a.tackles++;
    const had = b.holder === o.i; if (had) { loose(s); o.deaf = 0.9; const side = a.dir + (s.random() - 0.5) * 1.2; b.vx = cos(side) * 210; b.vy = sin(side) * 210; b.vz = 200; touch(s, a); }
    say(s, 'tumble', { a: o.i, by: a.i, x: o.x, y: o.y, had });
  };
  /** The tractor or a wall of the farm knocks somebody over. */
  const bump = (s, o, vx, vy) => { if (o.state === 'tumble' || o.safe > 0) return; o.state = 'tumble'; o.left = 0.7; o.whirl = 13; o.vx = vx; o.vy = vy; o.wind = -1; o.wantFor = 0; if (s.ball.holder === o.i) { loose(s); o.deaf = 0.8; } say(s, 'tumble', { a: o.i, by: -1, x: o.x, y: o.y }); };

  const bodies = (s) => {
    const { animals } = s;
    const n = animals.length, at = (i) => animals[s.flip ? i : n - 1 - i]; // in turns from the front and the back of the list
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = at(i), b = at(j), dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy) || 0.01, over = a.r + b.r - d; if (over <= 0) continue;
      const nx = dx / d, ny = dy / d, wa = b.mass / (a.mass + b.mass), wb = 1 - wa, soft = a.team === b.team ? 0.35 : 0.8; a.x -= nx * over * wa * soft; a.y -= ny * over * wa * soft; b.x += nx * over * wb * soft; b.y += ny * over * wb * soft;
      const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { const k = v * 0.55; a.vx += nx * k * wa; a.vy += ny * k * wa; b.vx -= nx * k * wb; b.vy -= ny * k * wb; }
    }
    for (const a of animals) { fence(s, a, a.r, 0); for (const g of s.geese) { if (g.out < 0.7) continue; const dx = a.x - g.x, dy = a.y - g.y, d = hypot(dx, dy) || 1, over = a.r + g.r - d; if (over > 0) { a.x += (dx / d) * over; a.y += (dy / d) * over; } } }
  };

  /* ----- the pumpkin, one step ----- */
  const roll = (b, dx, dy) => { // turn it like a real ball: around the axis across its path
    const d = hypot(dx, dy); if (d < 0.01) return; const w = d / b.r, x = -dy / d, y = dx / d, c = cos(w), n = sin(w), k = 1 - c, m = b.m;
    const r = [c + x * x * k, x * y * k, y * n, x * y * k, c + y * y * k, -x * n, -y * n, x * n, c], o = new Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = r[i * 3] * m[j] + r[i * 3 + 1] * m[3 + j] + r[i * 3 + 2] * m[6 + j]; b.m = o;
  };
  const pumpkin = (s, dt) => {
    const b = s.ball, { animals } = s; b.secure -= dt; b.shot -= dt; const x0 = b.x, y0 = b.y;
    // up and down
    b.vz -= 1500 * dt; b.z += b.vz * dt; if (b.z <= 0) { b.z = 0; if (b.vz < -130) { if (b.falling) { say(s, 'land', { x: b.x, y: b.y }); b.falling = false; } b.vz *= -0.42; } else b.vz = 0; }
    if (b.falling) return;
    let h = b.holder >= 0 ? animals[b.holder] : null;
    if (h && !free(h)) { loose(s); h = null; }
    if (h) {
      let near = null, gap = 6;
      for (const o of animals) if (o.team !== h.team && free(o) && o.deaf <= 0) { const d = reach(o, b); if (d < gap) { gap = d; near = o; } }
      if (near && b.secure <= 0) { b.contest += dt * (near.mass / h.mass) ** 0.4; if (b.contest > 0.36) { give(s, near); h = near; } } else b.contest = max(0, b.contest - dt * 2);
    }
    if (h) {
      const far = h.r + b.r - 2 + sin(h.run * 1.1) * 3.5 * min(1, hypot(h.vx, h.vy) / 200), tx = h.x + cos(h.face) * far, ty = h.y + sin(h.face) * far; let vx = (tx - b.x) * 17, vy = (ty - b.y) * 17; const v = hypot(vx, vy); if (v > 620) { vx *= 620 / v; vy *= 620 / v; }
      b.vx = h.vx + vx; b.vy = h.vy + vy; if (reach(h, b) > 46) { loose(s); h.deaf = 0.1; }
    } else if (b.holder === DOG) { const d = s.dog; b.vx = d.vx + (d.x + cos(d.face) * 40 - b.x) * 14; b.vy = d.vy + (d.y + sin(d.face) * 40 - b.y) * 14; }
    else {
      const v = hypot(b.vx, b.vy), k = exp(-DRAG * (s.rain > 0.3 ? 0.62 : 1) * dt) * max(0, 1 - (22 * dt) / max(v, 1)); b.vx *= k; b.vy *= k;
      b.odd += v * dt * 0.0085; const bend = sin(b.odd) * v * (b.passTo >= 0 ? 0.12 : 0.22 + 0.3 * min(1, b.damage)) * dt; if (v > 1) { const nx = -b.vy / v, ny = b.vx / v; b.vx += nx * bend; b.vy += ny * bend; }
      const edge = 40; if (v < 260) { if (s.hh - b.r - abs(b.y) < edge) b.vy -= sign(b.y) * 230 * dt; if (s.hw - b.r - abs(b.x) < edge && abs(b.y) > s.gh) b.vx -= sign(b.x) * 230 * dt; } // the ground is a little lower in the middle
    }
    b.damage += dt * 0.006 * s.brittle; b.x += b.vx * dt; b.y += b.vy * dt;
    // bodies: whoever can, takes it; others are bounced off
    if (b.holder === -1) {
      let taker = null, gap = 13;
      for (const a of animals) {
        const d = reach(a, b), calm = hypot(b.vx - a.vx, b.vy - a.vy) < (b.passTo >= 0 && animals[b.passTo].team === a.team ? 1100 : 700);
        if (free(a) && a.deaf <= 0 && calm && b.z < 40 && d < gap) { gap = d; taker = a; }
        else if (d < 0 && b.z < 44 && !(b.kicker === a.i && s.t - b.kickAt < 0.3)) { // a kick never hits the one who kicked
          const l = hypot(b.x - a.x, b.y - a.y) || 0.01, nx = (b.x - a.x) / l, ny = (b.y - a.y) / l, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; b.x -= nx * d; b.y -= ny * d;
          if (v < 0) { b.vx -= nx * v * 1.5; b.vy -= ny * v * 1.5; a.vx += (nx * v * 0.16) / a.mass; a.vy += (ny * v * 0.16) / a.mass; if (v < -260) { say(s, 'block', { a: a.i, x: b.x, y: b.y }); if (b.shot > 0 && a.team !== animals[b.shotBy].team) saved(s, a); if (a.deaf <= 0) b.passTo = -1; } }
        }
      }
      if (taker) give(s, taker);
    }
    // the door, then the fences
    if (abs(b.x) > s.hw - b.r * 0.7 && abs(b.y) < s.gh) { if (b.holder !== DOG) return goal(s, b.x > 0 ? 0 : 1); b.x = sign(b.x) * (s.hw - b.r); }
    else if (!(abs(b.x) > s.hw - b.r - 14 && abs(b.y) < s.gh - 4)) {
      const hit = fence(s, b, b.r, 0.78);
      if (hit && hit.v > 150) { say(s, 'bounce', { x: b.x + hit.nx * b.r, y: b.y + hit.ny * b.r, nx: hit.nx, ny: hit.ny, v: hit.v }); b.damage += (hit.v / 16000) * s.brittle; b.vz = min(170, hit.v * 0.25); if (abs(hit.nx) > 0.9 && abs(b.y) < s.gh + 34) say(s, 'post', { x: b.x, y: b.y }); if (b.damage >= RIPE) return burst(s); }
    }
    roll(b, b.x - x0, b.y - y0);
    if (b.damage >= RIPE) { if (!b.ripeFor) say(s, 'ripe', {}); b.ripeFor += dt; if (b.ripeFor > (abs(b.x) < s.hw * 0.6 ? 9 : 14)) return burst(s); }
    // hardly moved for a while, in a crowd or a corner: it squirts out by itself
    if (hypot(b.x - b.ax, b.y - b.ay) > 75) { b.ax = b.x; b.ay = b.y; b.still = 0; b.heat = 0; } else if (b.holder !== DOG) { b.still += dt; const crowd = animals.filter((a) => reach(a, b) < 45); if (crowd.some((a) => a.team !== crowd[0].team)) b.heat += dt; if (b.still > 4.5 || b.heat > 1.8) squirt(s); }
  };
  const squirt = (s) => {
    const b = s.ball; let best = null; // towards the most open place around it
    for (let k = 0; k < 16; k++) { const w = (k / 16) * TAU, x = b.x + cos(w) * 230, y = b.y + sin(w) * 230; if (abs(x) > s.hw - 60 || abs(y) > s.hh - 60) continue; const open = min(...s.animals.map((a) => hypot(a.x - x, a.y - y))) - abs(x) * 0.06 + s.random() * 30; if (!best || open > best.open) best = { open, w }; }
    const w = best ? best.w : atan2(-b.y, -b.x); loose(s); for (const a of s.animals) if (reach(a, b) < 70) a.deaf = max(a.deaf, 0.38);
    b.vx = cos(w) * 430; b.vy = sin(w) * 430; b.vz = 420; b.z = max(b.z, 20); b.still = b.heat = 0; b.ax = b.x; b.ay = b.y; b.shot = 0; b.passTo = -1; say(s, 'squirt', { x: b.x, y: b.y });
  };
  const burst = (s) => {
    const { x, y } = s.ball; say(s, 'burst', { x, y }); const w = s.random() * TAU, b = (s.ball = freshBall(s, clamp(x + cos(w) * 60, -s.hw * 0.52, s.hw * 0.52), clamp(y + sin(w) * 60, -s.hh * 0.68, s.hh * 0.68))); b.z = 760; b.falling = true; b.px = b.x; b.py = b.y; b.pz = b.z;
    say(s, 'fresh', { x: b.x, y: b.y });
  };

  /** In small matches there is nobody to stay at home, so a goose guards each door. In bigger ones it only comes out when the whole team has run off and left the door alone. It is slow, can be outwitted, and never keeps the pumpkin. */
  const geese = (s, dt) => {
    const b = s.ball;
    for (const g of s.geese) {
      const sg = g.team ? 1 : -1;
      if (s.animals.length > 4 && s.phase === 'ready') { g.called = false; g.alone = 0; }
      if (s.animals.length > 4 && s.phase === 'play') {
        const deep = sg * b.x / s.hw; if (deep <= 0) g.alone = 0; else if (!g.alone && deep > ALONE && !b.falling) { g.alone = 1; if (!s.animals.some((a) => a.team === g.team && sg * a.x > sg * b.x + 25)) g.alone = 2; } // judged once, when the pumpkin comes in: beating the last defender is no reason for a goose
        if (!g.called && g.alone === 2) { g.called = true; g.y = clamp(b.y * 0.3, -s.gh + 20, s.gh - 20); g.vy = 0; say(s, 'guard', { team: g.team, x: sg * (s.hw - 36), y: g.y }); } else if (g.called && sg * b.x < -s.hw * 0.1) g.called = false;
      }
      g.out = clamp(g.out + (g.called ? 3.6 : -2.5) * dt, 0, 1); g.x = sg * (s.hw - 36 * g.out); g.py = g.y; g.peck -= dt; g.tired -= dt; const near = clamp(1.25 - abs(b.x - g.x) / (s.hw * 1.3), 0.25, 1), want = clamp(b.y * 0.8, -s.gh + 16, s.gh - 16) * near, top = g.tired > 0 ? 60 : s.animals.length < 3 ? 290 : 175;
      g.vy += (clamp((want - g.y) * 7, -top, top) - g.vy) * min(1, 9 * dt); g.y += g.vy * dt;
      if (s.phase !== 'play' || b.falling || b.z > 50 || g.tired > 0.55 || g.out < 0.7) continue; const dx = b.x - g.x, dy = b.y - g.y, d = hypot(dx, dy); if (d > g.r + b.r + 3) continue;
      const side = clamp(dy / 30, -1, 1) + (s.random() - 0.5) * 0.8, w = atan2(side, -sg * 0.9); if (b.holder >= 0) s.animals[b.holder].deaf = 0.5; const hard = b.shot > 0; loose(s); b.shot = 0; b.passTo = -1; b.x = g.x + cos(w) * (g.r + b.r + 4); b.y = g.y + sin(w) * (g.r + b.r + 4); b.vx = cos(w) * 470; b.vy = sin(w) * 470; b.vz = 190; g.peck = 0.35; g.tired = s.animals.length < 3 ? 1 : 1.3; say(s, 'goose', { team: g.team, x: b.x, y: b.y, hard });
    }
  };

  const goal = (s, team) => {
    const b = s.ball, by = b.by >= 0 ? s.animals[b.by] : null, own = !!by && by.team !== team; let assist = null;
    if (by && !own) { by.goals++; const p = b.prev >= 0 ? s.animals[b.prev] : null; if (p && p !== by && p.team === team && s.t - b.prevAt < 7) { assist = p; p.assists++; } } else if (own) by.own++;
    s.score[team]++; b.holder = -1; b.inside = true; b.vz = 150; s.phase = 'goal'; s.wait = 2.5; s.last = { team, by: by ? by.i : -1, own, assist: assist ? assist.i : -1, y: b.y, speed: hypot(b.vx, b.vy), at: s.seconds - s.clock, golden: s.golden > 0 }; s.goals.push(s.last);
    const v = max(300, abs(b.vx)); b.vx = (team ? -1 : 1) * min(520, v); b.vy *= 0.4; say(s, 'goal', s.last);
  };

  /* ----- surprises ----- */
  const announce = (s, kind) => {
    s.now = { kind, t: 0 };
    if (kind === 'tractor') { const dir = s.random() < 0.5 ? 1 : -1; s.tractor = { x: (s.random() - 0.5) * s.hw * 0.5, y: -dir * (s.hh + 190), dir, v: 235, w: 50, l: 78, on: false }; }
    if (kind === 'dog') { const side = s.random() < 0.5 ? 1 : -1; s.dog = { x: (s.random() - 0.5) * s.hw * 0.6, y: side * (s.hh + 120), vx: 0, vy: 0, face: -side * PI / 2, state: 'wait', left: 0, run: 0, side, tx: 0, ty: 0 }; }
    say(s, 'announce', { kind });
  };
  const surprise = (s, dt) => {
    if (!s.now) {
      if (!s.surprises || s.golden || s.clock < 14) return; s.next -= dt;
      if (s.next <= 0 && !s.ball.falling) { if (!s.deck.length) s.deck = ['rain', 'tractor', 'dog'].map((k) => [s.random(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); announce(s, s.deck.pop()); }
      return;
    }
    const n = s.now, b = s.ball; n.t += dt; const over = () => { s.now = null; s.next = 32 + s.random() * 18; };
    if (n.kind === 'rain') { const on = n.t > 2 && n.t < 17; s.rain = clamp(s.rain + (on ? dt : -dt) / 1.6, 0, 1); if (n.t > 17 && s.rain === 0) { over(); say(s, 'dry', {}); } }
    if (n.kind === 'tractor' && n.t > 2.2) {
      const m = s.tractor; m.y += m.dir * m.v * dt;
      const push = (o, r, hit) => { const dx = o.x - m.x, dy = o.y - m.y, ox = m.w + r - abs(dx), oy = m.l + r - abs(dy); if (ox <= 0 || oy <= 0) return; const front = dy * m.dir > m.l * 0.5 && oy < ox + 30; hit(front, sign(dx) || 1, ox, oy); };
      for (const a of s.animals) push(a, a.r, (front, side, ox, oy) => { if (front) { a.y += m.dir * min(oy, 9); bump(s, a, side * 330, m.dir * 330); } else a.x += side * min(ox, 9); });
      if (!b.falling && b.z < 60) push(b, b.r, (front, side, ox) => { if (b.holder >= 0) s.animals[b.holder].deaf = 0.3; loose(s); b.x += side * min(ox, 12); b.vx = side * 460; b.vy = m.dir * (front ? 240 : 60); b.vz = 160; b.shot = 0; b.passTo = -1; say(s, 'honk', { x: b.x, y: b.y }); });
      if (abs(m.y) > s.hh + 230 && sign(m.y) === m.dir) { s.tractor = null; over(); }
    }
    if (n.kind === 'dog' && n.t > 1.8) {
      const d = s.dog; if (d.state === 'wait') d.state = 'in'; d.left -= dt; let tx = b.x, ty = b.y, v = 440;
      if (d.state === 'in' && n.t > 9) d.state = 'out';
      if (d.state === 'in' && !b.falling && s.phase === 'play' && hypot(b.x - d.x, b.y - d.y) < 46) { if (b.holder >= 0) s.animals[b.holder].deaf = 0.7; b.holder = DOG; b.contest = 0; b.shot = 0; b.passTo = -1; d.state = 'carry'; d.left = 4.2; d.turn = 0; say(s, 'dogtake', { x: b.x, y: b.y }); }
      if (d.state === 'carry') {
        v = 350; d.turn -= dt; if (d.turn <= 0 || hypot(d.tx - d.x, d.ty - d.y) < 60) { d.turn = 1.1; d.tx = (s.random() - 0.5) * s.hw * 0.9; d.ty = (s.random() - 0.5) * s.hh * 1.3; } tx = d.tx; ty = d.ty;
        if (b.holder !== DOG) d.state = 'out';
        else { let near = null, gap = 12; for (const a of s.animals) if (free(a) && a.deaf <= 0) { const g = reach(a, b); if (g < gap) { gap = g; near = a; } } if (near) { b.contest += dt; if (b.contest > 0.3) give(s, near); } if (d.left <= 0 && b.holder === DOG) { loose(s); const w = atan2(-b.y, -b.x) + s.random() - 0.5; b.vx = cos(w) * 260; b.vy = sin(w) * 260; d.state = 'out'; say(s, 'dogdrop', {}); } }
      }
      if (d.state === 'out') { tx = d.x * 0.9; ty = d.side * (s.hh + 160); v = 420; if (abs(d.y) > s.hh + 110) { s.dog = null; over(); return; } }
      const w = atan2(ty - d.y, tx - d.x), k = 1 - exp(-6 * dt); d.vx += (cos(w) * v - d.vx) * k; d.vy += (sin(w) * v - d.vy) * k; d.x += d.vx * dt; d.y += d.vy * dt; d.face += turnTo(d.face, atan2(d.vy, d.vx)) * (1 - exp(-12 * dt)); d.run += v * dt * 0.05;
      if (d.state !== 'out' && d.state !== 'in') d.x = clamp(d.x, -s.hw * 0.7, s.hw * 0.7);
    }
  };

  /* ----- the whole match, one step. inputs[i] = { x, y, hold, tap, tackle } ----- */
  const NONE = { x: 0, y: 0, hold: false, tap: false, tackle: false };
  const step = (s, inputs, dt = 1 / 60) => {
    s.events = []; s.t += dt; const { animals, ball: b } = s; b.px = b.x; b.py = b.y; b.pz = b.z; for (const a of animals) { a.px = a.x; a.py = a.y; a.pface = a.face; }
    if (s.phase === 'ready') {
      s.wait -= dt; animals.forEach((a, i) => { const n = inputs[i] || NONE; if (n.tap) a.wind = 0; if (a.wind >= 0) { if (n.hold) a.wind = min(1, a.wind + dt / WIND); else a.wind = -1; } if (hypot(n.x, n.y) > 0.3) a.face += turnTo(a.face, atan2(n.y, n.x)) * 0.2; });
      if (s.wait <= 0) { s.phase = 'play'; say(s, 'whistle', {}); } return;
    }
    if (s.phase === 'over' || s.phase === 'after') return;
    if (s.phase === 'play') {
      if (!s.golden) {
        const was = s.clock; s.clock = max(0, s.clock - dt); if (Math.ceil(was) !== Math.ceil(s.clock) && s.clock < 10) say(s, 'tick', { left: Math.ceil(s.clock) });
        const flying = b.shot > 0 && b.holder === -1 && b.vx * (b.shotBy >= 0 && animals[b.shotBy].team ? -1 : 1) > 200;
        if (s.clock <= 0 && !flying) { if (s.score[0] !== s.score[1]) { s.phase = 'over'; say(s, 'over', {}); return; } s.golden = 0.001; s.next = 1e9; say(s, 'golden', {}); }
      } else { s.golden += dt; const [w, h] = s.full; s.hw = max(w * 0.5, s.hw - 5.5 * s.size * dt); s.hh = max(s.gh + 46, s.hh - 6.5 * s.size * dt); s.closing = s.hw > w * 0.5 || s.hh > s.gh + 46; void h; }
    }
    surprise(s, dt);
    s.flip = !s.flip; const n = animals.length; for (let k = 0; k < n; k++) { const i = s.flip ? k : n - 1 - k; drive(s, animals[i], inputs[i] || NONE, dt); } // nobody profits from being first in the list
    bodies(s); geese(s, dt);
    if (s.phase === 'play') pumpkin(s, dt);
    else if (s.phase === 'goal') { const c = s.ball; c.vx *= exp(-3 * dt); c.vy *= exp(-3 * dt); const x0 = c.x, y0 = c.y; c.x += c.vx * dt; c.y += c.vy * dt; roll(c, c.x - x0, c.y - y0); s.wait -= dt; if (s.wait <= 0) { s.phase = 'after'; } }
  };
  /** After a goal and its replay: on with the match, or the end of it. */
  const resume = (s) => { if (s.golden || s.clock <= 0) { if (s.score[0] !== s.score[1]) { s.phase = 'over'; say(s, 'over', {}); return; } } kickoff(s, 1 - s.last.team); };

  const api = { ANIMALS, KINDS, DOG, DRAG, WIND, BALL, create, step, resume, kickoff, aim, announce, burst, squirt, clamp, turnTo };
  if (typeof module !== 'undefined') module.exports = api; else root.Farm = Object.assign(root.Farm || {}, { rules: api });
})(typeof window === 'undefined' ? globalThis : window);
