/* Computer players. They hold the same stick and the same button as people, and look at the same gardens.
   A job is: walk behind some leaves, turn towards a neighbour, blow, follow, and finish with a gust. */
(function (root) {
  'use strict';
  const R = typeof module !== 'undefined' ? require('./rules.js') : root.Blow.rules, { CX, CY, CELL, GW, GH, WALK, T, clamp, turnTo } = R, TAU = Math.PI * 2;
  const SKILL = {
    easy: { think: 0.6, rest: [0.2, 0.9], miss: 0.2, blur: 0.7, gust: 0.5, pile: 6, react: 0.4, fight: 0.16, pace: 0.9, trip: 0.1, sly: 0, stay: 3, follow: 0, sip: 7 },
    medium: { think: 0.4, rest: [0.08, 0.5], miss: 0.13, blur: 0.45, gust: 0.75, pile: 7, react: 0.26, fight: 0.32, pace: 0.96, trip: 0.18, sly: 0.35, stay: 3.6, follow: 0, sip: 13 },
    hard: { think: 0.2, rest: [0, 0.1], miss: 0.04, blur: 0.15, gust: 1, pile: 7, react: 0.14, fight: 0.5, pace: 1, trip: 0.2, sly: 0.8, stay: 4.4, follow: 0, sip: 13.5 },
  };
  /** Everybody has a taste for somebody else, so they never all run to the same garden. */
  const mind = (random) => ({ taste: Array.from({ length: 8 }, () => random()), wait: random() * 0.6, job: null, phase: 'look', t: 0, foe: 0, wrong: 0, only: '', victim: -1, had: 0 });
  const map = (w) => (w.cellOwner ||= Uint8Array.from({ length: GW * GH }, (_, c) => R.ownerAt(w, ((c % GW) + 0.5) * CELL, (Math.floor(c / GW) + 0.5) * CELL))), mass = (w, c) => { const m = w.cell; return m[c] + (m[c - 1] + m[c + 1] + m[c - GW] + m[c + GW]) * 0.8 + (m[c - GW - 1] + m[c - GW + 1] + m[c + GW - 1] + m[c + GW + 1]) * 0.5; };
  const spot = {}, inside = (x, y, m = WALK - 6) => { const far = R.outside(x, y, m, spot); return far > 0 ? [x - spot.x * far, y - spot.y * far] : [x, y]; };

  /** The best thing to do now. */
  const choose = (w, p, me, skill, random) => {
    const own = map(w), g = p.garden, { N, rays, cell } = w, gold = w.gold.i, others = w.people.filter((q) => q.garden !== g), busyWith = new Array(N).fill(0); for (const q of w.people) if (q !== p && q.goal >= 0) busyWith[q.goal]++; const mates = w.people.filter((q) => q !== p && q.garden === g && q.busy > w.t);
    let best = null, top = 0; const late = w.left < 9, count = w.count, lead = count.reduce((a, c, i) => (i !== g && (a < 0 || c < count[a]) ? i : a), -1);
    const home = w.reverse, like = (to) => { if (home) return 1; if (me.victim >= 0) return to === me.victim ? 3 : to === g ? 0 : 0.1; if (w.net[to]) return 0.06; return Math.max(0.25, 1 + skill.sly * 0.9 * clamp((w.fair - count[to]) / Math.max(10, w.fair), -1, 1) + (me.taste[to] - 0.5) * 0.7 - busyWith[to] * (N > 2 ? 0.3 : 0)); };
    const offer = (px, py, qx, qy, to, value) => { // stand behind it, blow it that way
      let dx = qx - px, dy = qy - py, d = Math.hypot(dx, dy); if (d < 1) return; dx /= d; dy /= d; let [sx, sy] = inside(px - dx * 66, py - dy * 66); if (me.only === 'home' && R.ownerAt(w, sx, sy) !== g) return; const e = Math.hypot(px - sx, py - sy); if (e > 30) { const a = (px - sx) / e, b = (py - sy) / e; dx = dx * 0.6 + a * 0.4; dy = dy * 0.6 + b * 0.4; const l = Math.hypot(dx, dy); dx /= l; dy /= l; }
      const way = Math.hypot(sx - p.x, sy - p.y), time = way / T.walk + Math.max(0, d - 60) / 210 + 0.7, dodge = w.guest && w.guest.phase === 'sleep' && Math.hypot(w.guest.x - px, w.guest.y - py) < 150 ? 0.1 + (1 - skill.sly) * 0.7 : 1, crowd = mates.some((q) => Math.hypot(q.bx - px, q.by - py) < 190) ? 0.3 : 1, s = (value * like(to) * dodge * crowd * (1 + (random() - 0.5) * 2 * skill.blur)) / (time + (late ? 1 : 0.4));
      if (s > top) { top = s; best = { px, py, dx, dy, sx, sy, to, d, end: w.t + way / 160 + 5 }; }
    };
    const toRay = (k, x, y) => { const q = rays[k], a = clamp((x - CX) * q.dx + (y - CY) * q.dy, q.inner + 26, q.end - 30); return [CX + q.dx * a, CY + q.dy * a]; }, next = (g2, k) => (k === g2 ? (g2 + N - 1) % N : (g2 + 1) % N);
    for (let r = 2; r < GH - 2; r++) for (let c = 2; c < GW - 2; c++) {
      const i = r * GW + c; if (!cell[i]) continue; const o = own[i], m = Math.min(26, mass(w, i)), x = (c + 0.5) * CELL, y = (r + 0.5) * CELL;
      if (home) { // the most leaves win: fetch them from next door
        if (o === g) continue; for (let j = 0; j < 2; j++) { const k = (o + j) % N; if (next(o, k) !== g) continue; const [qx, qy] = toRay(k, x, y), l = Math.hypot(qx - x, qy - y) || 1, nx = -rays[k].dy * (j ? 1 : -1), ny = rays[k].dx * (j ? 1 : -1); offer(x, y, l < 30 ? x + nx * 60 : qx + ((qx - x) / l) * 24, l < 30 ? y + ny * 60 : qy + ((qy - y) / l) * 24, g, Math.pow(m, 1.12) * (0.75 + me.taste[o] * 0.5)); }
      } else if (o === g) { if (me.only === 'attack' || me.only === 'sip') continue; for (let j = 0; j < (N === 2 ? 2 : 2); j++) { const k = (g + j) % N, [qx, qy] = toRay(k, x, y); const l = Math.hypot(qx - x, qy - y) || 1, nx = (-rays[k].dy) * (j ? 1 : -1), ny = rays[k].dx * (j ? 1 : -1); offer(x, y, l < 30 ? x + nx * 60 : qx + ((qx - x) / l) * 24, l < 30 ? y + ny * 60 : qy + ((qy - y) / l) * 24, next(g, k), Math.pow(m, 1.12)); } }
      else if (me.only !== 'home' && m > 3) {
        for (let j = 0; j < 2; j++) { const k = (o + j) % N, to = next(o, k), [qx, qy] = toRay(k, x, y), l = Math.hypot(qx - x, qy - y) || 1;
          if (to === g && l < 130) offer(x, y, x + ((x - qx) / l) * 160, y + ((y - qy) / l) * 160, o, m * (me.only ? 0.6 : skill.trip * (me.k ?? 1))); // away from my own fence, so it can't come straight back
          else if (N > 2 && to !== g && (to === lead || to === me.victim || me.only)) offer(x, y, qx + ((qx - x) / l) * 24, qy + ((qy - y) / l) * 24, to, m * (me.only || me.victim >= 0 ? 0.9 : skill.trip * (count[to] < count[g] ? 1 : 0.5))); }
      }
    }
    if (w.extra) more(w, p, me, skill, offer, toRay, next);
    if (home) { for (let i = 0; i < w.n; i++) if (w.kind[i] === R.GOLD && w.own[i] !== g) for (let j = 0; j < 2; j++) { const o = w.own[i], k = (o + j) % N; if (next(o, k) !== g) continue; const [qx, qy] = toRay(k, w.x[i], w.y[i]), l = Math.hypot(qx - w.x[i], qy - w.y[i]) || 1; offer(w.x[i], w.y[i], qx + ((qx - w.x[i]) / l) * 24, qy + ((qy - w.y[i]) / l) * 24, g, 22); } }
    else for (let i = 0; i < w.n; i++) if (w.kind[i] === R.GOLD && w.own[i] === g && me.only !== 'attack' && me.only !== 'sip') for (let j = 0; j < 2; j++) { const k = (g + j) % N, [qx, qy] = toRay(k, w.x[i], w.y[i]), l = Math.hypot(qx - w.x[i], qy - w.y[i]) || 1; offer(w.x[i], w.y[i], qx + ((qx - w.x[i]) / l) * 24, qy + ((qy - w.y[i]) / l) * 24, next(g, k), 22); }
    if (p.cocoa) { // the enormous puff: from where does it take the most along?
      const from = home ? (random() < 0.5 ? (g + 1) % N : (g + N - 1) % N) : g, mine = []; for (let i = 0; i < cell.length; i++) if (cell[i] && own[i] === from) mine.push(i); const tries = skill.sly > 0.5 ? 10 : skill.sly ? 5 : 2;
      for (let a = 0; a < tries; a++) { const s = R.edge((4 * (from + 0.1 + random() * 0.8)) / N, 0.35 + random() * 0.65), [sx, sy] = inside(s.x, s.y); if (R.ownerAt(w, sx, sy) !== from) continue; for (let b = 0; b < 12; b++) { const t = (b / 12) * TAU + random() * 0.4, dx = Math.cos(t), dy = Math.sin(t), far = borderAhead(w, sx, sy, dx, dy, 560); if (far > 560) continue; let n = 0; for (const i of mine) { const x = ((i % GW) + 0.5) * CELL - sx, y = (Math.floor(i / GW) + 0.5) * CELL - sy, l = x * dx + y * dy; if (l > 10 && l < 520 && far - l < 480 && Math.abs(-x * dy + y * dx) < 70 + l * 0.75) n += cell[i]; } const to = R.ownerAt(w, sx + dx * (far + 30), sy + dy * (far + 30)); if (home && to !== g) continue; const v = (n * Math.sqrt(n) * 0.3 * like(to) * (late ? 1.4 : 1)) / (Math.hypot(sx - p.x, sy - p.y) / T.walk + 1); if (n > count[from] * clamp(0.55 - (w.t - me.had) * 0.05, 0.2, 0.55) && v > top) { top = v; best = { huge: true, px: sx + dx * 90, py: sy + dy * 90, dx, dy, sx, sy, to, d: far, end: w.t + 5 }; } } }
    }
    for (const f of w.fans) if (f.s === 'lie' && !p.fan) { const way = Math.hypot(f.x - p.x, f.y - p.y), v = (skill.sip * 1.1) / (way / T.walk + 0.4); if (v > top) { top = v; best = { fan: f, px: f.x, py: f.y, dx: 1, dy: 0, sx: f.x, sy: f.y, to: -1, d: 0, end: w.t + way / 180 + 2 }; } }
    if (w.menu) { // which cup is worth the walk? Only beginners fall for the green one
      for (const m of w.mugs) { const what = m.drink || 'cocoa', good = { cocoa: p.cocoa ? 0 : 1, coffee: p.fast > 1 ? 0 : 0.6, cookie: p.sneeze > 0 ? 0 : 0.85, mystery: p.mystery ? 0 : 0.7, punch: skill.sly ? 0 : 0.4 }[what]; if (!m.on || !good || (w.mods.who === 'visitors' && m.garden === g) || w.left < 8) continue; const way = Math.hypot(m.x - p.x, m.y - p.y), v = (skill.sip * good * (me.k ?? 1) * clamp(count[g] / 60, 0.3, 1.6) * (0.7 + me.taste[m.garden] * 0.6)) / (way / T.walk + 0.4); if (v > top) { top = v; best = { mug: m, px: m.x, py: m.y, dx: 1, dy: 0, sx: m.x, sy: m.y, to: -1, d: 0, end: w.t + way / 180 + 2 }; } }
    } else if (me.only !== 'home' && me.only !== 'attack' && !p.cocoa) for (const m of w.mugs) if (m.on && m.garden !== g) { const way = Math.hypot(m.x - p.x, m.y - p.y), rival = w.people.some((q) => q !== p && q.garden !== m.garden && Math.hypot(m.x - q.x, m.y - q.y) < way * 0.6), v = (skill.sip * (me.k ?? 1) * clamp(count[g] / 60, 0.3, 1.6) * (rival ? 0.4 : 1) * (0.7 + me.taste[m.garden] * 0.6)) / (way / T.walk + 0.4); if (v > top && w.left > 8) { top = v; best = { mug: m, px: m.x, py: m.y, dx: 1, dy: 0, sx: m.x, sy: m.y, to: -1, d: 0, end: w.t + way / 180 + 2 }; } }
    return best;
  };
  /** Glowing piles and the garbage truck. */
  const more = (w, p, me, skill, offer, toRay, next) => {
    const g = p.garden, { N } = w;
    for (const b of w.booms) { const o = R.ownerAt(w, b.x, b.y); if (!b.down || b.t > R.extras.E.fuse - 0.8 || (o === g) === w.reverse) continue; for (let j = 0; j < 2; j++) { const k = (o + j) % N, to = next(o, k); if (w.reverse && to !== g) continue; const [qx, qy] = toRay(k, b.x, b.y), l = Math.hypot(qx - b.x, qy - b.y) || 1; offer(b.x, b.y, qx + ((qx - b.x) / l) * 40, qy + ((qy - b.y) / l) * 40, to, 46); } }
    const t = w.guest; if (!t || t.kind !== 'truck' || t.phase === 'warn' || w.reverse) return; const near = R.ownerAt(w, t.x - t.ox * 60, t.y - t.oy * 60) === g; if (!near) return;
    R.near(w, t.x - 190, t.y - 190, t.x + 190, t.y + 190, (i) => { if (w.own[i] === g && w.awake[i] === 0 && i % 3 === 0) offer(w.x[i], w.y[i], t.x, t.y, g, 16); });
  };
  /** How deep in a garden this spot is. */
  const fromBorder = (w, x, y, g) => { let d = 999; for (let j = 0; j < 2; j++) { const q = w.rays[(g + j) % w.N], px = x - CX, py = y - CY; if (px * q.dx + py * q.dy > 0) d = Math.min(d, Math.abs(-q.dy * px + q.dx * py)); } return d; };
  /** What lies in front of the blower: how many leaves, and where on average. */
  const ahead = (w, p, dx, dy, to, follow) => { let n = 0, x = 0, y = 0; const cx = p.x + dx * 110, cy = p.y + dy * 110; R.near(w, cx - 125, cy - 125, cx + 125, cy + 125, (i) => { const ax = w.x[i] - p.x, ay = w.y[i] - p.y, a = ax * dx + ay * dy, l = -ax * dy + ay * dx; if (a < 0 || a > 225 || Math.abs(l) > 34 + a * 0.24 || w.z[i] > 60 || (w.own[i] === to && (follow <= 0 || fromBorder(w, w.x[i], w.y[i], to) > follow))) return; const v = w.kind[i] === R.GOLD ? 8 : 1; n += v; x += w.x[i] * v; y += w.y[i] * v; }); return n ? { n, x: x / n, y: y / n } : { n: 0, x: 0, y: 0 }; };

  /** Once per step for every computer: fills in o.x, o.y, o.down. */
  const think = (w, i, me, level, random, dt, o) => {
    const p = w.people[i], skill = SKILL[level] || SKILL.medium; me.t += dt; me.foe -= dt; o.down = false; const go = (x, y, k = 1) => { const l = Math.hypot(x, y); if (l < 0.001) { o.x = o.y = 0; return; } o.x = (x / l) * k * skill.pace; o.y = (y / l) * k * skill.pace; }, look = () => { me.phase = 'look'; me.job = null; p.goal = -1; me.wait = skill.rest[0] + random() * (skill.rest[1] - skill.rest[0]); me.t = 0; };
    if (p.tumble > 0 || p.sheet > 0) { if (p.sheet > 0) go(Math.cos(w.t * 5 + i), Math.sin(w.t * 4 + i), 0.7); else { o.x = o.y = 0; } if (me.phase !== 'look') look(); return; }
    if (w.extra) { // strange drinks
      if (p.dizzy > 0 && skill.sly) { if (me.phase !== 'look') look(); me.wait = 0; go(Math.cos(w.t * 1.7 + i * 2), Math.sin(w.t * 1.3 + i), 0.6); return; }
      if (p.sneeze > 0 && skill.sly && !w.reverse) { let top = 0, c = -1; const own = map(w); for (let k = 0; k < w.cell.length; k++) if (w.cell[k] && own[k] === p.garden) { const v = mass(w, k); if (v > top) { top = v; c = k; } } if (c >= 0) { if (me.phase !== 'look') look(); me.wait = 0; const x = ((c % GW) + 0.5) * CELL - p.x, y = (Math.floor(c / GW) + 0.5) * CELL - p.y; if (Math.hypot(x, y) > 20) go(x, y); else { o.x = o.y = 0; } return; } }
    }
    // somebody is bothering me, or stands there so invitingly
    if (me.foe <= 0) {
      me.foe = skill.react + random() * skill.react; let q = null, near = 215; for (const e of w.people) if (e.garden !== p.garden && e.tumble <= 0) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < near) { near = d; q = e; } }
      if (q && me.phase !== 'aim' && me.phase !== 'puff') { const rude = q.on && R.breeze(q, p.x, p.y) > 90, guest = q.in === p.garden; if (p.ready >= 1 && !p.cocoa && q.safe <= 0 && random() < skill.fight * (rude ? 1.3 : guest ? 0.7 : 0.25)) { const l = near || 1; me.job = { dx: (q.x - p.x) / l, dy: (q.y - p.y) / l, foe: q.i, to: -1, end: w.t + 1 }; me.phase = 'puff'; me.t = 0; me.wrong = (random() - 0.5) * 2 * skill.miss; } else if (rude && !p.on && random() < skill.fight * 0.7) { const l = near || 1; me.job = { dx: (q.x - p.x) / l, dy: (q.y - p.y) / l, foe: q.i, to: -1, end: w.t + 2.6 }; me.phase = 'aim'; me.t = 0; me.wrong = 0; } }
    }
    const j = me.job; if (me.phase !== 'look' && (!j || w.t > j.end)) { look(); }
    if (me.phase === 'look') {
      if (me.t < me.wait) { o.x = o.y = 0; return; } me.job = choose(w, p, me, skill, random); me.t = 0; if (!me.job) { me.wait = 0.3; go(p.x < CX ? 1 : -1, 0, 0.2); return; }
      p.goal = me.job.to; p.bx = me.job.px; p.by = me.job.py; p.busy = w.t + 3; me.phase = 'walk'; me.wrong = (random() - 0.5) * 2 * skill.miss; me.look = w.t + 0.7 + skill.think;
    }
    const q = me.job, cw = Math.cos(me.wrong), sw = Math.sin(me.wrong), dx = q.dx * cw - q.dy * sw, dy = q.dx * sw + q.dy * cw;
    if (me.phase === 'walk') {
      const ax = q.sx - p.x, ay = q.sy - p.y, d = Math.hypot(ax, ay); if ((q.mug && !q.mug.on) || (q.fan && q.fan.s !== 'lie')) { look(); return; } if (d < 24) { if (q.fan) { look(); me.wait *= 0.3; return; } if (q.mug) { me.had = w.t; look(); me.wait *= 0.3; return; } me.phase = q.huge ? 'puff' : 'aim'; me.t = 0; }
      else { if (w.t > me.look) { me.look = w.t + 0.5 + skill.think * 2; const b = choose(w, p, me, skill, random); if (b && Math.hypot(b.px - q.px, b.py - q.py) > 40 && skill.think < 0.6) { me.job = b; p.goal = b.to; } } go(ax, ay, d < 60 ? 0.75 : 1); return; }
    }
    if (me.phase === 'aim') { go(dx, dy, 0.55); const off = Math.abs(turnTo(p.face, Math.atan2(dy, dx))); if (off < 0.12 || me.t > 0.5) { if (p.fan) { o.down = true; look(); return; } me.phase = q.foe >= 0 ? 'duel' : 'push'; me.t = 0; me.seen = 0; me.n = 9; o.down = true; me.fx = q.px; me.fy = q.py; } return; }
    if (me.phase === 'duel') { o.down = true; const e = w.people[q.foe]; go(e.x - p.x, e.y - p.y, 0.4 + skill.sly * 0.6); if (e.tumble > 0 || me.t > 2.6 || Math.hypot(e.x - p.x, e.y - p.y) > 280) look(); return; }
    if (me.phase === 'push') {
      o.down = true; me.seen -= dt; if (me.seen <= 0) { me.seen = skill.think * 0.4; const c = Math.cos(p.aim), s = Math.sin(p.aim), a = ahead(w, p, c, s, q.to, me.only === 'home' ? 0 : skill.follow * (me.f ?? 1)); me.n = a.n; if (w.booms.length) for (const b of w.booms) { const x = b.x - p.x, y = b.y - p.y, l = x * c + y * s; if (b.down && l > 0 && l < 240 && Math.abs(-x * s + y * c) < 90) Object.assign(a, { n: 9, x: b.x, y: b.y }); } me.n = a.n; if (a.n) { me.fx = a.x; me.fy = a.y; } const left = a.n ? borderAhead(w, a.x, a.y, c, s) : 999; if (!p.cocoa && a.n >= skill.pile && left < 210 && R.ownerAt(w, a.x, a.y) !== q.to && p.ready >= 1 && random() < skill.gust * 0.5 && me.t > 0.35) { me.phase = 'puff'; me.t = 0; q.dx = c; q.dy = s; me.wrong = 0; q.end = w.t + 1; o.down = false; go(c, s, 0.4); return; } if ((a.n < 2 && me.t > 0.5) || me.t > skill.stay) { look(); o.down = false; return; } }
      // follow at a distance, a little to the side when the leaves drift off
      const c = Math.cos(p.aim), s = Math.sin(p.aim), ax = me.fx - p.x, ay = me.fy - p.y, along = ax * c + ay * s, lat = -ax * s + ay * c, f = clamp((along - 62) / 60, -0.4, 1), k = clamp(lat / 60, -0.8, 0.8); go(c * f - s * k, s * f + c * k, clamp(Math.hypot(f, k), 0.1, 1)); return;
    }
    if (me.phase === 'puff') { // let go, face it, tap
      if (q.foe >= 0) { const e = w.people[q.foe], l = Math.hypot(e.x - p.x, e.y - p.y) || 1; q.dx = (e.x - p.x) / l; q.dy = (e.y - p.y) / l; } go(dx, dy, 0.5); const off = Math.abs(turnTo(p.face, Math.atan2(dy, dx))); if (me.t > 0.07 && !me.tap && (off < 0.14 || me.t > 0.4)) me.tap = 0.001; if (me.tap) { me.tap += dt; if (me.tap < 0.11) o.down = true; else { me.tap = 0; look(); } } return;
    }
  };
  /** How far until the next garden, straight ahead. */
  const borderAhead = (w, x, y, c, s, max = 260) => { const o = R.ownerAt(w, x, y); for (let d = 20; d <= max; d += 20) if (R.ownerAt(w, x + c * d, y + s * d) !== o) return d; return 999; };

  const api = { mind, think, SKILL }; if (typeof module !== 'undefined') module.exports = api; else root.Blow.ai = api;
})(typeof window === 'undefined' ? globalThis : window);
