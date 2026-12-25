/* One race without a screen: cars, bumps, pickups, laps and places. step() is all that moves time. Used by game.js and test.js. */
(function (root) {
  'use strict';
  const T = typeof module !== 'undefined' ? require('./tracks.js') : root.Tracks;
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), angle = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
  const CAR = { top: 212, push: 225, brake: 280, turn: 3.3, grip: 7, nose: 12, r: 15, half: 14 }; // speeds in units per second; the TV is 1600 units wide
  /** Buttons only know full left and full right, which wears off more speed. These numbers make up for exactly that; test.js measures it. */
  const WAYS = { point: { quick: 13, hold: 1, speed: 1 }, classic: { quick: 10, hold: 1.3, speed: 1.024 } };
  const LAPS = 3, WAIT = 12, WAIT_COMPUTERS = 3, POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
  const ITEMS = { fizz: 'Fizz', jam: 'Jam', pea: 'Pea', bubble: 'Bubble', windup: 'Wind-up' };
  /** Chances for the car in front and for the last one; everybody else is in between. */
  const ODDS = { fizz: [12, 40], jam: [38, 8], pea: [18, 28], bubble: [30, 8], windup: [0, 16] };
  const SURFACE = { sugar: { speed: 0.7, grip: 3.6 }, foam: { speed: 0.66, grip: 4 }, rug: { speed: 0.8, grip: 9 }, wet: { speed: 1, grip: 2.3 }, ink: { speed: 0.97, grip: 2 } };

  class Race {
    /** grid: car numbers from the front of the start to the back. */
    constructor({ track, count, grid, random = Math.random, laps = LAPS }) {
      this.track = typeof track === 'string' ? T.get(track) : track; this.random = random; this.laps = laps; this.t = 0; this.events = []; this.first = 0; this.lastHuman = 0; this.over = false; this.jams = []; this.peas = []; this.hop = 0; this.id = 1;
      const { main } = this.track; grid = grid || Array.from({ length: count }, (_, i) => i);
      this.boxes = this.track.boxes.map((b) => ({ ...b, rest: 0 }));
      this.cars = Array.from({ length: count }, (_, i) => {
        const at = grid.indexOf(i), P = -40 - Math.floor(at / 3) * 66 - (at % 3) * 16, d = [-36, 0, 36][at % 3], q = T.point(main, P, d), h = Math.atan2(q.ty, q.tx);
        return { i, x: q.x, y: q.y, h, start: (-P - 40) / 700, px: q.x, py: q.y, ph: h, vx: 0, vy: 0, w: 0, u: 0, slip: 0, speed: 0, s: T.wrap(P, main.length), P, d, t: 0, path: 'main', lvl: 0, ground: null, item: at >= 4 ? 'fizz' : null, boost: 0, wind: 0, slow: 0, spin: 0, bubble: 0, safe: 0, ghost: 0, fall: 0, fx: 0, fy: 0, wrong: 0, stuckAt: P, stuck: 0, help: 0, done: 0, lap: 1, human: false, drive: 1, bumped: 0, scrape: 0, backs: 0, lastHit: '' };
      });
      this.movers = []; this.move(0);
    }
    say(type, car, more) { this.events.push({ type, car, x: car ? car.x : 0, y: car ? car.y : 0, ...more }); }
    get length() { return this.track.length; }
    /** Cars from first to last: finished ones by time, the others by distance. */
    order() { return this.cars.slice().sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.P - a.P)); }

    step(dt, inputs) {
      const { cars } = this; this.t += dt; this.events.length = 0;
      for (const c of cars) { c.px = c.x; c.py = c.y; c.ph = c.h; }
      this.move(dt); this.catchUp();
      for (const c of cars) this.drive(c, inputs[c.i] || {}, dt);
      this.things(dt); this.crashes(dt);
      for (const c of cars) this.road(c, dt);
      this.finish();
    }

    /** Nobody is ever far behind, but nobody is carried to the front either. */
    catchUp() {
      let a = -1e9, b = -1e9; for (const c of this.cars) if (c.P > a) { b = a; a = c.P; } else if (c.P > b) b = c.P;
      for (const c of this.cars) c.help = (c.P === a ? 1 - 0.02 * clamp((a - b - 150) / 450, 0, 1) : 1 + 0.075 * clamp((a - c.P - 40) / 650, 0, 1)) + (this.t < 5 ? c.start : 0);
    }

    drive(c, input, dt) {
      for (const k of ['boost', 'wind', 'slow', 'bubble', 'safe', 'ghost', 'bumped', 'scrape']) if (c[k] > 0) c[k] = Math.max(0, c[k] - dt);
      if (c.fall > 0) { c.fall -= dt; c.x += c.fx * dt; c.y += c.fy * dt; c.h += 5 * dt; c.vx = c.vy = 0; if (c.fall <= 0) this.putBack(c); return; }
      const spinning = c.spin > 0; if (spinning) c.spin = Math.max(0, c.spin - dt);
      // steering: both ways end in the same number u, -1 (full left) to 1 (full right)
      const road = c.path === 'cut' ? this.track.cut.main : this.track.main, q = T.point(road, c.path === 'cut' ? c.t : c.s), along = angle(Math.atan2(q.ty, q.tx) - c.h);
      let u = 0, idle = false; const way = WAYS[input.mode] || WAYS.point;
      if (input.mode === 'classic') { const to = (input.right ? 1 : 0) - (input.left ? 1 : 0); idle = !to; u = to; }
      else {
        const m = Math.hypot(input.x || 0, input.y || 0); if (m < 0.12) idle = true;
        else { let a = angle(Math.atan2(input.y, input.x) - c.h); if (Math.abs(a) > 2.5 && Math.abs(c.u) > 0.3) a = Math.abs(a) * Math.sign(c.u); u = clamp(a * 3.6 - c.w * 0.1, -1, 1); }
      }
      if (idle && Math.abs(along) < 0.6) u = clamp(along * 1.1, -0.4, 0.4); // the car straightens itself a little
      if (spinning) u = 0; c.u = u;
      const { cos, sin } = Math, v0 = Math.hypot(c.vx, c.vy); c.w += (u * CAR.turn * clamp(v0 / 95, 0.5, 1) - c.w) * (1 - Math.exp(-dt * way.quick)); c.h = angle(c.h + c.w * dt);
      // the ground
      c.ground = null; if (!c.lvl) for (const p of this.track.patches) { const dx = c.x - p.x, dy = c.y - p.y, a = (dx * p.cos + dy * p.sin) / p.rx, b = (-dx * p.sin + dy * p.cos) / p.ry; if (a * a + b * b < 1) { c.ground = p.kind; break; } }
      const land = SURFACE[c.ground], fast = c.wind > 0 ? 1.36 : c.boost > 0 ? 1.45 : 1;
      const top = CAR.top * way.speed * c.drive * c.help * fast * (land && fast === 1 ? land.speed : 1) * (c.slow > 0 ? 0.46 : 1) * (spinning ? 0.34 : 1) * (c.done ? 0.72 : 1), grip = spinning ? 2.2 : land ? land.grip : CAR.grip;
      const fx = cos(c.h), fy = sin(c.h); let vf = c.vx * fx + c.vy * fy, vr = -c.vx * fy + c.vy * fx;
      vf = vf < top ? Math.min(top, vf + CAR.push * (fast > 1 ? 2.4 : 1) * dt) : Math.max(top, vf - CAR.brake * (spinning || c.slow > 0 ? 2.2 : 1) * dt); vr *= Math.exp(-grip * dt * way.hold);
      c.vx = vf * fx - vr * fy; c.vy = vf * fy + vr * fx; c.slip = vr; c.speed = Math.hypot(c.vx, c.vy); c.x += c.vx * dt; c.y += c.vy * dt;
      if (input.use) this.use(c);
    }

    /* ---------- pickups ---------- */
    draw(c) {
      const n = this.cars.length, order = this.order(), at = order.indexOf(c), k = n > 1 ? at / (n - 1) : 0, gap = order[0].P - c.P, weight = Object.entries(ODDS).map(([id, [a, b]]) => [id, id === 'windup' && (gap < 300 || k < 0.6) ? 0 : a + (b - a) * k]);
      let r = this.random() * weight.reduce((s, w) => s + w[1], 0); for (const [id, w] of weight) { r -= w; if (r < 0) return id; } return 'jam';
    }
    use(c) {
      const { item } = c; if (!item || c.fall > 0 || c.done || c.spin > 0) return false; c.item = null; const fx = Math.cos(c.h), fy = Math.sin(c.h);
      if (item === 'fizz') { c.boost = 1.05; c.slow = 0; } if (item === 'windup') { c.wind = 2.1; c.slow = 0; } if (item === 'bubble') c.bubble = 8;
      if (item === 'jam') { const near = this.hold(c.x - fx * 42, c.y - fy * 42, c, 30); this.jams.push({ id: this.id++, x: near.x, y: near.y, s: c.s, lvl: c.lvl, by: c.i, age: 0, left: 2 }); if (this.jams.length > 14) this.jams.shift(); }
      if (item === 'pea') this.peas.push({ id: this.id++, x: c.x + fx * 34, y: c.y + fy * 34, px: c.x, py: c.y, vx: fx * 470, vy: fy * 470, s: c.s, t: c.t, path: c.path, lvl: c.lvl, by: c.i, life: 3.6, hop: 0 });
      this.say('use', c, { item }); return true;
    }
    /** Keeps a point on the road that a car is on. */
    hold(x, y, c, margin) { const { track } = this, cut = c.path === 'cut', p = cut ? track.cut.main : track.main, half = (cut ? track.cut.half : track.half) - margin, q = T.project(p, x, y, cut ? c.t : c.s, 80); if (Math.abs(q.d) <= half) return { x, y }; return T.point(p, q.s, clamp(q.d, -Math.max(0, half), Math.max(0, half))); }
    /** Something goes wrong for a car: 'pea', 'jam', 'train' or 'paw'. Returns whether it did. */
    hit(c, why) {
      if (c.done || c.ghost > 0 || c.safe > 0 || c.fall > 0 || c.wind > 0) return false;
      if (c.bubble > 0 && why !== 'paw' && why !== 'train') { c.bubble = 0; c.safe = 0.7; this.say('pop', c, { why }); return false; }
      if (why === 'jam') { c.slow = 0.8; c.boost = 0; c.safe = 1.5; } else { c.spin = 0.72; c.boost = 0; c.safe = 1.9; }
      c.lastHit = why; this.say('hit', c, { why }); return true;
    }
    things(dt) {
      const { cars, track } = this;
      for (const b of this.boxes) {
        if (b.rest > 0) { b.rest -= dt; continue; }
        for (const c of cars) if (!c.item && !c.done && !c.fall && !c.lvl && Math.hypot(c.x - b.x, c.y - b.y) < 27) { c.item = this.draw(c); b.rest = 0.8; this.say('pick', c, { item: c.item, bx: b.x, by: b.y }); break; }
      }
      this.jams = this.jams.filter((j) => {
        j.age += dt; if (j.age > 22) return false;
        for (const c of cars) if (c.lvl === j.lvl && (c.i !== j.by || j.age > 1.2) && Math.hypot(c.x - j.x, c.y - j.y) < 29 && !c.safe && !c.done && !c.ghost && !c.fall && !c.wind) { this.hit(c, 'jam'); if (--j.left <= 0) return false; }
        return true;
      });
      this.peas = this.peas.filter((p) => {
        p.life -= dt; if (p.life <= 0) { this.events.push({ type: 'gone', x: p.x, y: p.y }); return false; } p.px = p.x; p.py = p.y; p.x += p.vx * dt; p.y += p.vy * dt; p.hop += dt;
        const cut = p.path === 'cut', road = cut ? track.cut.main : track.main, half = (cut ? track.cut.half : track.half) - 9, q = T.project(road, p.x, p.y, cut ? p.t : p.s, 60);
        if (cut) { p.t = q.s; if (q.s > road.length - 30) { p.path = 'main'; p.s = T.wrap(track.cut.b - 20, track.length); } } else { p.s = q.s; p.lvl = track.onBridge(q.s) ? 1 : 0; }
        const over = Math.abs(q.d) - half; if (over > 0) { const n = Math.sign(q.d), nx = -q.ty * n, ny = q.tx * n, vn = p.vx * nx + p.vy * ny; p.x -= nx * over; p.y -= ny * over; if (vn > 0) { p.vx -= 2 * vn * nx; p.vy -= 2 * vn * ny; p.vx += q.tx * 90; p.vy += q.ty * 90; const l = 470 / Math.hypot(p.vx, p.vy); p.vx *= l; p.vy *= l; this.events.push({ type: 'bounce', x: p.x, y: p.y }); } }
        for (const c of cars) if (c.i !== p.by && c.lvl === p.lvl && !c.done && !c.ghost && !c.fall && Math.hypot(c.x - p.x, c.y - p.y) < 27) { if (this.hit(c, 'pea')) { c.vx += p.vx * 0.2; c.vy += p.vy * 0.2; const by = cars[p.by]; this.say('got', by, { who: c.i }); } return false; }
        return true;
      });
    }

    /* ---------- bumps ---------- */
    crashes() {
      const { cars } = this, off = (c) => c.fall > 0 || c.ghost > 0 || c.done;
      for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i], b = cars[j]; if (a.lvl !== b.lvl || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 90 || off(a) || off(b)) continue;
        const ax = Math.cos(a.h) * CAR.nose, ay = Math.sin(a.h) * CAR.nose, bx = Math.cos(b.h) * CAR.nose, by = Math.sin(b.h) * CAR.nose; let deep = 0, nx = 0, ny = 0, sa = 0, sb = 0;
        for (const p of [1, -1]) for (const q of [1, -1]) { const dx = b.x + bx * q - a.x - ax * p, dy = b.y + by * q - a.y - ay * p, d = Math.hypot(dx, dy), o = CAR.r * 2 - d; if (o > deep) { deep = o; nx = d ? dx / d : 1; ny = d ? dy / d : 0; sa = p; sb = q; } }
        if (!deep) continue;
        const ma = a.wind > 0 ? 4 : 1, mb = b.wind > 0 ? 4 : 1, ka = mb / (ma + mb), kb = ma / (ma + mb), rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; a.x -= nx * deep * ka; a.y -= ny * deep * ka; b.x += nx * deep * kb; b.y += ny * deep * kb; if (rel <= 0) continue;
        const f = rel * 1.42; a.vx -= nx * f * ka; a.vy -= ny * f * ka; b.vx += nx * f * kb; b.vy += ny * f * kb;
        a.w += clamp((ax * ny - ay * nx) * -sa * f * ka * 0.0016, -1.6, 1.6); b.w += clamp((bx * ny - by * nx) * sb * f * kb * 0.0016, -1.6, 1.6);
        if (rel > 42 && !a.bumped && !b.bumped) { a.bumped = b.bumped = 0.22; this.events.push({ type: 'bump', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, force: rel, a: a.i, b: b.i }); }
      }
      for (const m of this.movers) for (const c of cars) {
        if (c.lvl || off(c)) continue; const dx = c.x - m.x, dy = c.y - m.y, d = Math.hypot(dx, dy);
        if (m.kind === 'paw') { if (m.live && d < m.r + 14 && this.hit(c, 'paw')) { c.vx += m.vx * 0.55; c.vy += m.vy * 0.55; } continue; }
        if (d >= m.r + 16 || m.hop > 0 || (m.kind === 'train' && (c.safe > 0 || c.wind > 0))) continue; const nx = d ? dx / d : 1, ny = d ? dy / d : 0, vn = (c.vx - m.vx) * nx + (c.vy - m.vy) * ny; c.x = m.x + nx * (m.r + 16); c.y = m.y + ny * (m.r + 16); if (vn < 0) { c.vx -= 1.4 * vn * nx; c.vy -= 1.4 * vn * ny; }
        if (m.kind === 'train') this.hit(c, 'train'); else { this.hop = 1; c.vx *= 0.75; c.vy *= 0.75; this.say('duck', c); } // it jumps, and everybody passes under it
      }
    }
    /** The duck, the train and the cat's paw follow the clock, so they are the same for everybody. */
    move(dt) {
      const { duck, paw, rail } = this.track, old = this.movers; this.movers = [];
      const add = (m, n) => { const o = old[n]; m.px = o ? o.x : m.x; m.py = o ? o.y : m.y; m.vx = o && dt ? (m.x - o.x) / dt : 0; m.vy = o && dt ? (m.y - o.y) / dt : 0; this.movers.push(m); };
      if (duck) { this.hop = Math.max(0, this.hop - dt); const k = 0.5 - 0.5 * Math.cos((this.t / duck.every) * TAU); add({ kind: 'duck', r: duck.r, hop: this.hop, x: duck.from[0] + (duck.to[0] - duck.from[0]) * k, y: duck.from[1] + (duck.to[1] - duck.from[1]) * k }, 0); }
      if (rail) for (let k = 0; k < 3; k++) { const q = T.point(rail, this.t * 135 - k * 45); add({ kind: 'train', wagon: k, r: 17, x: q.x, y: q.y, h: Math.atan2(q.ty, q.tx) }, k); }
      if (paw) {
        // rests, shows itself for a moment, bats, and goes back
        const at = this.t % paw.every, wait = paw.every - 2, warn = clamp((at - wait) / 0.95, 0, 1), swing = clamp((at - wait - 1) / 0.3, 0, 1), back = clamp((at - wait - 1.4) / 0.6, 0, 1), a = paw.from + (paw.to - paw.from) * swing, out = warn * (1 - back), reach = paw.reach * (0.35 + 0.65 * (swing > 0 ? 1 : warn * 0.72)) * (out > 0 ? 1 : 0.35);
        add({ kind: 'paw', r: 25, x: paw.x + Math.cos(a) * reach, y: paw.y + Math.sin(a) * reach, a, out, warn, live: swing > 0 && swing < 1 }, 0);
      }
    }

    /* ---------- the road: borders, table edges, progress ---------- */
    road(c, dt) {
      if (c.fall > 0) return; const { track } = this, { main, cut } = track, m = T.project(main, c.x, c.y, c.s, c.path === 'cut' ? 300 : 70), size = (q) => CAR.half + 9 * Math.abs(Math.cos(c.h) * q.ty - Math.sin(c.h) * q.tx);
      let over = Math.abs(m.d) - (track.half + 3 - size(m)), at = m, path = 'main';
      const near = cut && (c.path === 'cut' || (T.wrap(c.s - cut.a + 150, main.length) < cut.b - cut.a + 300));
      if (over > 0 && near) { const k = T.project(cut.main, c.x, c.y, c.path === 'cut' ? c.t : 0, c.path === 'cut' ? 90 : cut.main.length), o = k.dist - (cut.half + 2 - size(k)); if (o < over) { over = o; at = k; path = 'cut'; } }
      if (over > 0) {
        const p = path === 'cut' ? cut.main : main, side = Math.sign(at.d), cx = p.X[at.i], cy = p.Y[at.i];
        if (path === 'main' && track.isOpen(m.s, side)) { if (Math.abs(m.d) > track.half + 7 && !c.done) { c.fall = 0.55; c.fx = c.vx * 0.55 - m.ty * side * 60; c.fy = c.vy * 0.55 + m.tx * side * 60; c.item = c.item; this.say('fall', c); return; } }
        else {
          let nx = -at.ty * side, ny = at.tx * side; if (at.dist > Math.abs(at.d) + 4) { nx = (c.x - cx) / at.dist; ny = (c.y - cy) / at.dist; }
          c.x -= nx * over; c.y -= ny * over; const vn = c.vx * nx + c.vy * ny;
          if (vn > 0) {
            c.vx -= nx * vn * 1.3; c.vy -= ny * vn * 1.3; const rub = 1 - clamp(vn * 0.0011, 0, 0.3) - 0.35 * dt; c.vx *= rub; c.vy *= rub;
            // the border turns the nose along the road, so nobody stays stuck against it
            let a = angle(Math.atan2(at.ty, at.tx) - c.h); if (Math.abs(a) > 1.9) a = angle(a + Math.PI); c.h = angle(c.h + a * clamp(vn / 260 + dt * 3, 0, 0.5));
            if (vn > 45 && !c.scrape) { c.scrape = 0.25; this.say('wall', c, { force: vn, x: c.x + nx * 16, y: c.y + ny * 16 }); }
          }
        }
      }
      let s = m.s; if (path === 'cut') { if (c.path !== 'cut') this.say('cut', c); c.t = at.s; s = T.wrap(cut.a + (at.s / cut.main.length) * (cut.b - cut.a), main.length); }
      c.path = path; c.d = at.d; let ds = s - c.s; if (ds > main.length / 2) ds -= main.length; if (ds < -main.length / 2) ds += main.length; c.s = s; c.P += ds; c.lvl = path === 'main' && track.onBridge(s) ? 1 : 0;
      const lap = clamp(Math.floor(c.P / main.length) + 1, 1, this.laps); if (lap > c.lap && !c.done) { c.lap = lap; this.say('lap', c, { lap }); }
      // stuck or turned around
      const ahead = Math.cos(c.h) * at.tx + Math.sin(c.h) * at.ty; c.wrong = ahead < -0.15 && c.spin <= 0 ? c.wrong + dt : Math.max(0, c.wrong - dt * 3);
      if (c.P > c.stuckAt + 26) { c.stuckAt = c.P; c.stuck = 0; } else if (c.spin <= 0) c.stuck += dt;
      if (c.wrong > 1.1 || c.stuck > 1.6) this.putBack(c);
    }
    /** Back on the middle of the road, at the same distance, looking the right way. */
    putBack(c) {
      const cut = c.path === 'cut', q = cut ? T.point(this.track.cut.main, c.t) : T.point(this.track.main, c.s); c.x = c.px = q.x; c.y = c.py = q.y; c.h = c.ph = Math.atan2(q.ty, q.tx);
      Object.assign(c, { vx: q.tx * 120, vy: q.ty * 120, w: 0, spin: 0, slow: 0, fall: 0, wrong: 0, stuck: 0, stuckAt: c.P, ghost: 1.3, d: 0 }); c.lvl = !cut && this.track.onBridge(c.s) ? 1 : 0; c.backs++; this.say('back', c);
    }

    finish() {
      const goal = this.laps * this.length, { cars } = this;
      for (const c of cars) if (!c.done && c.P >= goal) { c.done = this.t - Math.min(0.05, (c.P - goal) / Math.max(60, c.speed)); this.first = this.first ? Math.min(this.first, c.done) : c.done; c.item = null; c.bubble = 0; if (c.human) this.lastHuman = this.t; this.say('done', c); }
      if (!this.first) { if (this.t > 200) this.over = true; return; }
      const racing = cars.filter((c) => !c.done); this.left = racing.length ? Math.max(0, racing.some((c) => c.human) ? this.first + WAIT - this.t : Math.min(this.first + WAIT, Math.max(this.first, this.lastHuman) + WAIT_COMPUTERS) - this.t) : 0;
      if (!racing.length || this.left <= 0) this.over = true;
    }
    /** After the race: [{ i, time or null }] from first to last. */
    result() { return this.order().map((c) => ({ i: c.i, time: c.done || null })); }
  }

  /** The cup: points, the order in the standings, and who starts where. */
  const Cup = {
    create: (count) => ({ points: Array(count).fill(0), places: Array.from({ length: count }, () => []) }),
    add(cup, result) { const gain = []; result.forEach((r, at) => { gain[r.i] = POINTS[at] || 0; }); return { gain, points: cup.points.map((p, i) => p + gain[i]), places: cup.places.map((p, i) => [...p, result.findIndex((r) => r.i === i) + 1]) }; },
    /** Best first. Equal points: more wins, more second places and so on, then the last race. */
    standings(cup) { const n = cup.points.length, count = (i, place) => cup.places[i].filter((p) => p === place).length; return Array.from({ length: n }, (_, i) => i).sort((a, b) => { if (cup.points[a] !== cup.points[b]) return cup.points[b] - cup.points[a]; for (let p = 1; p <= n; p++) if (count(a, p) !== count(b, p)) return count(b, p) - count(a, p); return (cup.places[a].at(-1) || 0) - (cup.places[b].at(-1) || 0); }); },
    /** The leader starts at the back. */
    grid: (cup) => Cup.standings(cup).reverse(),
  };
  const api = { Race, Cup, CAR, LAPS, POINTS, ITEMS, ODDS, SURFACE, WAIT, angle, clamp };
  if (typeof module !== 'undefined') module.exports = api; else root.Racing = api;
})(typeof window === 'undefined' ? globalThis : window);
