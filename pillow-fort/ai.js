/* Computer players. They get the same stick and button as people and no aiming help, see only what is in the room, and don't know who is a person. */
(function (root) {
  'use strict';
  const R = typeof module !== 'undefined' ? require('./rules.js') : root.Fort.rules, { T, up, foes, clear, warm, gap, turn, clamp, mix, strength } = R, { hypot: len, atan2, cos, sin, abs, min, max, PI } = Math;
  /* react: seconds before they notice a pillow. dodge, catch, parry: how often they manage. err: how far off they aim. lead: how well they throw ahead of somebody who runs.
     strong: how often they take time for a strong throw. idle: pauses between plans. forget: how often they move while the parent looks. calm: how often they think of cover. */
  const LEVELS = {
    easy: { react: 0.38, dodge: 0.6, catch: 0.06, parry: 0.03, err: 0.78, lead: 0.1, strong: 0.3, idle: 4.4, lag: 0.34, keep: 220, forget: 0.16, calm: 0.3, pace: 0.8, notice: 2.6 },
    medium: { react: 0.27, dodge: 0.79, catch: 0.2, parry: 0.12, err: 0.55, lead: 0.45, strong: 0.5, idle: 3.2, lag: 0.22, keep: 320, forget: 0.05, calm: 0.55, pace: 0.93, notice: 3.2 },
    hard: { react: 0.18, dodge: 0.92, catch: 0.4, parry: 0.3, err: 0.26, lead: 0.85, strong: 0.65, idle: 1.6, lag: 0.1, keep: 360, forget: 0.012, calm: 0.75, pace: 1, notice: 3.8 },
  };

  /* ---------- finding the way ---------- */
  const CELL = 36, HIDDEN = 400; // how much less they go for somebody who sits behind something
  /** Which cells of the floor are free. Made again only when something fell over, was propped up, or a piece of blanket goes. 0: furniture, 1: free, 2: trampoline, 3: cold floor. */
  const shore = (w) => (w.stage + (w.warn ? 1 : 0) > 3 ? 6 : 30); // how far from the edge of the blanket they want to stay
  const grid = (w) => {
    const at = w.nav * 100 + w.stage * 2 + (w.warn ? 1 : 0); if (w.mapAt === at) return w.map; w.mapAt = at; const edge = w.stage || w.warn ? shore(w) - 2 : -99; const nx = Math.ceil((w.hw * 2) / CELL), ny = Math.ceil((w.hh * 2) / CELL), free = new Uint8Array(nx * ny), sx = (w.hw * 2) / nx, sy = (w.hh * 2) / ny;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = (i + 0.5) * sx - w.hw, y = (j + 0.5) * sy - w.hh; free[j * nx + i] = R.room(w, x, y) < 25 ? 0 : !warm(w, x, y, edge, true) ? 3 : w.springs.some((s) => gap(s, x, y).d < 0) ? 2 : 1; }
    return (w.map = { nx, ny, sx, sy, free, from: new Int32Array(nx * ny), queue: new Int32Array(nx * ny) });
  };
  const cell = (w, m, x, y) => clamp(Math.floor((y + w.hh) / m.sy), 0, m.ny - 1) * m.nx + clamp(Math.floor((x + w.hw) / m.sx), 0, m.nx - 1);
  const middle = (w, m, c) => [((c % m.nx) + 0.5) * m.sx - w.hw, (Math.floor(c / m.nx) + 0.5) * m.sy - w.hh];
  const nearest = (m, c, cold) => { const ok = (n) => m.free[n] && (cold || m.free[n] < 3); if (ok(c)) return c; const cx = c % m.nx, cy = Math.floor(c / m.nx); for (let r = 1; r < 6; r++) for (let j = max(0, cy - r); j <= min(m.ny - 1, cy + r); j++) for (let i = max(0, cx - r); i <= min(m.nx - 1, cx + r); i++) if (ok(j * m.nx + i)) return j * m.nx + i; return c; };
  /** The next place to walk to on the way to (tx, ty). */
  const way = (w, x, y, tx, ty, cold = false) => { // first over the blanket only; when there is no such way, quickly over the cold floor
    if (clear(w, x, y, tx, ty, 26)) return [tx, ty]; const m = grid(w), goal = nearest(m, cell(w, m, tx, ty), cold), start = nearest(m, cell(w, m, x, y), cold), ok = (n) => m.free[n] && (cold || m.free[n] < 3); if (goal === start) return [tx, ty];
    // a flood from the goal, so every cell knows its next step
    const { from, queue, nx, ny, free } = m; from.fill(-1); from[goal] = goal; let head = 0, tail = 0; queue[tail++] = goal;
    while (head < tail && from[start] < 0) { const c = queue[head++], cx = c % nx, cy = (c / nx) | 0; for (let d = 0; d < 8; d++) { const ix = cx + [1, -1, 0, 0, 1, 1, -1, -1][d], iy = cy + [0, 0, 1, -1, 1, -1, 1, -1][d]; if (ix < 0 || iy < 0 || ix >= nx || iy >= ny) continue; const n = iy * nx + ix; if (from[n] >= 0 || !ok(n)) continue; if (d > 3 && (!ok(cy * nx + ix) || !ok(iy * nx + cx))) continue; from[n] = c; queue[tail++] = n; } }
    if (from[start] < 0) return cold ? [tx, ty] : way(w, x, y, tx, ty, true); let c = start, best = middle(w, m, start); for (let n = 0; n < 12 && c !== goal; n++) { c = from[c]; const p = middle(w, m, c); if (n && !clear(w, x, y, p[0], p[1], 25)) break; best = p; } return best;
  };

  /* ---------- one mind ---------- */
  /** style is only for tests: 'hide', 'hunt' or 'run'. */
  const mind = (random, style = '') => ({ style, shy: random(), wild: random(), plan: 0, goal: null, target: -1, hold: 0, need: 0, err: 0, seen: new Map(), evade: null, circle: random() < 0.5 ? -1 : 1, pause: 0, look: -1, slip: 0, stuck: 0, lx: 0, ly: 0, grudge: -1, hearts: 9, cover: null, step: null, stepAt: 0, wander: null });
  const bell = (random) => (random() + random() + random() - 1.5) * 1.15;
  /** The nearest pillow in the air that is going to hit. */
  const danger = (w, k, m, L, random) => {
    let worst = null, soon = 1.3;
    for (const p of w.pillows) {
      if (p.state !== 'fly' || p.by < 0 || !foes(w, k.i, p.by)) continue; const huge = p.kind === 'huge', v = len(p.vx, p.vy) || 1, dx = k.x - p.x, dy = k.y - p.y, along = (dx * p.vx + dy * p.vy) / v; if (along < -10) continue; const side = (dx * p.vy - dy * p.vx) / v, wide = (huge ? T.huge.r : T.pillow) + T.body + 8; if (abs(side) > wide || along / v > soon || (p.kind !== 'boomerang' && p.gone + along > p.reach + 30)) continue; if (!huge && p.kind !== 'boomerang' && !clear(w, p.x, p.y, k.x, k.y, 6)) continue;
      let s = m.seen.get(p.id); if (!s) { s = { at: L.react * (0.75 + random() * 0.6), how: random() < L.dodge ? 'dodge' : '', trick: random() }; m.seen.set(p.id, s); if (m.seen.size > 40) m.seen.delete(m.seen.keys().next().value); } if (p.t < s.at) continue;
      soon = along / v; worst = { p, s, side, along, v, huge, t: along / v };
    }
    return worst;
  };
  /** A place where something stands between this child and most of the others. */
  const shelter = (w, k, foe, random) => {
    let best = null, top = 1e9; for (const o of R.standing(w)) { const a = atan2(o.y - foe.y, o.x - foe.x), far = min((o.w || 40) / max(0.01, abs(cos(a))), (o.h || 40) / max(0.01, abs(sin(a)))) + 34, x = o.x + cos(a) * far, y = o.y + sin(a) * far; if (abs(x) > w.hw - 26 || abs(y) > w.hh - 26 || !warm(w, x, y, 6, true) || R.room(w, x, y) < 20) continue; const d = len(x - k.x, y - k.y) + random() * 60 - (len(o.x - foe.x, o.y - foe.y) > 160 ? 80 : 0); if (d < top) { top = d; best = { x, y, o }; } } return best;
  };

  /** think(world, kid, mind, 'medium', all minds, random, dt, out) fills out: { x, y, down, tap, plain }. */
  const think = (w, k, m, level, minds, random, dt, out) => {
    const L = LEVELS[level] || LEVELS.medium; out.x = 0; out.y = 0; out.tap = false; out.plain = true; const go = (x, y, v = 1) => { const d = len(x, y) || 1; out.x = (x / d) * v; out.y = (y / d) * v; };
    if (!up(k)) { out.down = false; const d = k.dream; if (!m.drift || random() < dt * 0.35) m.drift = [random() * 2 - 1, random() * 2 - 1]; out.x = m.drift[0] * 0.7; out.y = m.drift[1] * 0.7; if (d.rest <= 0 && random() < dt * 0.7) out.tap = true; return; }
    const g = w.guest;
    if (g && g.kind === 'parent') { // sit still in time, mostly
      if (m.look !== w.visits) { m.look = w.visits; m.stopAt = 0.25 + random() * 0.7; m.slip = random() < L.forget ? T.parent.grace + 0.15 + random() * 1.2 : 0; } if (g.phase === 'warn' && g.len - g.t < m.stopAt) { out.down = false; m.hold = 0; return; } if (g.phase === 'on') { out.down = false; m.hold = 0; if (m.slip && g.t > m.slip && g.t < m.slip + 0.3) go(cos(k.face), sin(k.face), 0.8); return; }
    }
    if (k.tumble > 0 || k.air > 0) { out.down = false; m.hold = 0; return; } if (k.hearts < m.hearts) { m.hearts = k.hearts; m.plan = 0; }
    if (!!k.hold !== m.had) { m.had = !!k.hold; if (k.hold) m.pause = L.idle * (0.5 + random() * 1.1) * (w.count < 4 ? 1.5 : 1); } // nobody throws the very moment they pick something up
    const others = w.kids.filter((o) => up(o) && foes(w, k.i, o.i)); if (!others.length) { out.down = false; return; }
    const walk = (x, y, v = 1) => { m.stepAt -= dt; if (!m.step || m.stepAt <= 0 || m.gx !== x || m.gy !== y) { if (!m.step || m.stepAt <= 0 || len((m.gx || 0) - x, (m.gy || 0) - y) > 50) { m.step = way(w, k.x, k.y, x, y); m.stepAt = 0.14 + random() * 0.08; } m.gx = x; m.gy = y; } const dx = m.step[0] - k.x, dy = m.step[1] - k.y; if (len(dx, dy) > 7) go(dx, dy, v * L.pace); };

    /* something is coming */
    const d = danger(w, k, m, L, random);
    if (d && d.s.how) {
      const toP = atan2(d.p.y - k.y, d.p.x - k.x), near = d.along - T.body;
      if (!d.huge && k.hold && k.charge < 0.02 && k.rest <= 0 && d.s.trick < L.parry && d.t < 0.42) { go(cos(toP), sin(toP), 0.4); if (near < 105 && abs(turn(k.face - toP)) < 0.7) { out.tap = true; out.down = false; } return; }
      if (!d.huge && k.charge >= 0 && d.s.trick < L.parry * 1.6 && near < 110 && abs(turn(k.face - toP)) < 0.9) { out.down = false; m.hold = 0; go(cos(k.face), sin(k.face), 0.3); return; }
      if (!d.huge && !k.hold && k.handsRest <= 0 && d.s.trick < L.catch) { go(cos(toP), sin(toP), 0.35); if (near < d.v * 0.17) out.tap = true; out.down = false; return; }
      let s = d.side >= 0 ? 1 : -1; const nx = d.p.vy / d.v, ny = -d.p.vx / d.v; if (d.s.way) s = d.s.way; else { const ok = (q) => R.room(w, k.x + nx * q * 60, k.y + ny * q * 60) > 14; if (!ok(s) && ok(-s)) s = -s; d.s.way = s; } go(nx * s, ny * s, 1); if (k.charge >= 0 && !(d.t > 0.5)) out.down = true; else if (k.charge < 0) out.down = false; return;
    }
    // somebody nearby is winding up and looks this way: don't stand still, and don't come closer
    const wary = k.charge < 0 && others.find((o) => o.charge >= 0 && len(o.x - k.x, o.y - k.y) < 420 && abs(turn(atan2(k.y - o.y, k.x - o.x) - o.face)) < 0.3 && clear(w, o.x, o.y, k.x, k.y, 6));
    if (wary) { if (m.wary !== wary) { m.wary = wary; m.dance = random() < L.dodge ? (random() < 0.5 ? -1 : 1) : 0; m.danceAt = w.time + L.react * (0.7 + random() * 0.6); } if (m.dance && w.time > m.danceAt && (!w.warn || warm(w, k.x, k.y, 30, true))) { const a = atan2(k.y - wary.y, k.x - wary.x), far = len(k.x - wary.x, k.y - wary.y), b = a + m.dance * (far < 200 ? 0.9 : 1.35); if (R.room(w, k.x + cos(b) * 50, k.y + sin(b) * 50) < 24) m.dance = -m.dance; go(cos(b), sin(b), L.pace); out.down = false; return; } } else m.wary = null;
    /* the floor */
    if (!warm(w, k.x, k.y, shore(w), w.warn > 0 && w.warn < L.notice)) { const f = w.warn ? T.warm[w.stage + 1] : T.warm[w.stage], tx = clamp(k.x, -w.hw * f * 0.7, w.hw * f * 0.7), ty = clamp(k.y, -w.hh * f * 0.7, w.hh * f * 0.7); if (f > 0) { if (R.room(w, tx, ty) < 24) walk(tx * 0.5, ty * 0.5); else walk(tx, ty); if (k.charge < 0) { out.down = false; if (!k.hold) return; if (!warm(w, k.x, k.y)) return; } } }

    /* a new plan now and then */
    const near = others.reduce((a, o) => (len(o.x - k.x, o.y - k.y) < len(a.x - k.x, a.y - k.y) ? o : a)); m.plan -= dt; m.pause -= dt * (len(near.x - k.x, near.y - k.y) < 220 ? 1.8 : 1); // no dawdling when somebody comes close
    if (m.plan <= 0 || (m.goal && m.goal.dead) || (m.kind === 'fetch') === !!k.hold) {
      m.plan = 0.35 + random() * 0.35 + (random() < 0.3 ? L.idle * random() : 0); m.cover = null; const last = m.target;
      let best = null, top = 1e9; for (const o of others) { const dist = len(o.x - k.x, o.y - k.y), crowd = minds.reduce((n, q, i) => n + (i !== k.i && q && q.target === o.i && up(w.kids[i]) ? 1 : 0), 0), v = dist + crowd * 210 + random() * 170 + (o.safe > 0.5 ? 240 : 0) + (o.hold && abs(turn(atan2(k.y - o.y, k.x - o.x) - o.face)) < 1.2 ? 130 * L.lead : 0) - (o.i === last ? 100 : 0) + (R.lane(w, k, o.x, o.y, 10) ? 0 : HIDDEN); if (v < top) { top = v; best = o; } } m.target = best.i;
      if (!k.hold) {
        m.kind = 'fetch'; let goal = null, low = 1e9; for (const p of w.pillows) { if (p.state === 'fly' || p.dead) continue; const dist = len(p.x - k.x, p.y - k.y), rival = min(...others.map((o) => (o.hold ? 1e9 : len(p.x - o.x, p.y - o.y)))), danger = others.reduce((n, o) => n + (o.hold ? max(0, 330 - len(p.x - o.x, p.y - o.y)) : 0), 0), v = dist + danger * (k.bare > 4 ? 0.3 : 1.6) * L.dodge - (p.kind !== 'plain' ? 170 : 0) + (rival < dist ? 130 : 0) + (warm(w, p.x, p.y, 10, true) ? 0 : 900) + (m.goal === p ? -70 : 0) + random() * 40; if (v < low) { low = v; goal = p; } } m.goal = goal;
      } else m.kind = 'fight';
      const shy = m.style === 'hide' ? 1 : m.style ? 0 : (m.shy * 0.55 + (k.hearts === 1 ? 0.35 : 0)) * L.calm; const armed = others.filter((o) => o.hold && len(o.x - k.x, o.y - k.y) < 520).sort((a, b) => len(a.x - k.x, a.y - k.y) - len(b.x - k.x, b.y - k.y))[0];
      if (armed && random() < shy) { m.cover = shelter(w, k, armed, random); if (m.cover) m.plan += 0.5 + random() * 0.9; }
      m.wander = null;
    }
    const foe = w.kids[m.target] && up(w.kids[m.target]) ? w.kids[m.target] : near; const fx = foe.x - k.x, fy = foe.y - k.y, dist = len(fx, fy) || 1, open = R.lane(w, k, foe.x, foe.y, 16);

    // eyes are slower than feet: they see somebody where that child was a moment ago
    if (m.watch !== foe.i) { m.watch = foe.i; m.vx = foe.x; m.vy = foe.y; } { const e = 1 - Math.exp(-dt / L.lag); m.vx += (foe.x - m.vx) * e; m.vy += (foe.y - m.vy) * e; }
    /* throwing: hold, turn towards them, let go. A computer that is hiding only throws when somebody comes close. */
    const range = m.style === 'hide' ? 480 : 620;
    if (k.hold && (k.charge >= 0 || m.hold > 0)) {
      out.down = true; const pw = strength(k), speed = k.hold === 'huge' ? T.huge.speed : mix(T.quick[0], T.strong[0], pw), t = dist / speed, tx = m.vx - k.x + foe.vx * t * L.lead, ty = m.vy - k.y + foe.vy * t * L.lead, a = atan2(ty, tx) + m.err; go(cos(a), sin(a), 0.75); m.hold -= dt; const reach = k.hold === 'huge' ? 9999 : k.hold === 'boomerang' ? 640 : mix(T.quick[1], T.strong[1], pw);
      if (k.charge >= 0 && pw >= m.need && reach > dist + 10 && abs(turn(a - k.face)) < 0.06) { if (open || k.hold !== 'plain' || random() < dt * 0.6) { out.down = false; m.hold = 0; m.plan = min(m.plan, 0.15); m.circle = random() < 0.5 ? -1 : 1; } } else if (m.hold < -1.6) { if (dist < 700) out.down = false; m.hold = 0; } return;
    }
    out.down = false;
    if (k.hold && m.pause <= 0 && (open || k.hold !== 'plain') && dist < range && k.rest <= 0 && !(foe.safe > 0.9) && (dist < 300 || random() < dt * (3 + L.strong * 5)) && !(m.style === 'run' && dist > 260)) {
      m.need = dist < 290 && random() > L.strong * 0.6 ? 0 : clamp((dist - 280) / 480, 0, 0.9) + random() * 0.25 * L.strong; m.need = min(m.need, 0.95); if (k.hold === 'plain' && foe.hold && m.need < 0.66 && dist > 150 && random() < L.strong) m.need = 0.66; m.err = bell(random) * L.err * (1 - m.need * 0.25); m.hold = 0.5; out.down = true; go(fx, fy, 0.7); return;
    }

    /* moving */
    if (m.style === 'run' && dist < 420) { const a = atan2(-fy, -fx) + m.circle * 0.7; let x = clamp(k.x + cos(a) * 160, -w.hw + 60, w.hw - 60), y = clamp(k.y + sin(a) * 160, -w.hh + 60, w.hh - 60); if (!warm(w, x, y, 30, true)) { x *= 0.4; y *= 0.4; } if (k.hold || !m.goal || dist < 240) { walk(x, y); return; } }
    if (m.cover && (k.hold || !m.goal || k.bare < 4) && (k.hold || !m.goal || m.style === 'hide' || len(m.goal.x - k.x, m.goal.y - k.y) > 150)) { const c = m.cover; if (len(c.x - k.x, c.y - k.y) > 14) { walk(c.x, c.y); return; } if (m.style !== 'hide' && random() < dt * 0.8) m.cover = null; go(fx, fy, 0.16); return; }
    // empty hands: stay out of reach of somebody who has a pillow, but not for ever
    if (!k.hold && !(m.goal && !m.goal.dead && k.bare > 4) && !(m.goal && !m.goal.dead && len(m.goal.x - k.x, m.goal.y - k.y) < 60)) {
      const armed = others.filter((o) => o.hold && o.safe <= 1 && len(o.x - k.x, o.y - k.y) < L.keep + 120 && clear(w, o.x, o.y, k.x, k.y, 4)); if (armed.some((o) => len(o.x - k.x, o.y - k.y) < L.keep)) {
        m.fleeAt = (m.fleeAt || 0) - dt; if (m.fleeAt <= 0 || !m.flee) { m.fleeAt = 0.22 + random() * 0.12; let top = -1e9; for (let n = 0; n < 12; n++) { const a = (n / 12) * PI * 2, x = k.x + cos(a) * 130, y = k.y + sin(a) * 130; if (abs(x) > w.hw - 26 || abs(y) > w.hh - 26 || !clear(w, k.x, k.y, x, y, 24)) continue; const v = min(...armed.map((o) => min(L.keep + 120, len(o.x - x, o.y - y) + (clear(w, o.x, o.y, x, y, 8) ? 0 : 160)))) - (m.goal && !m.goal.dead ? len(m.goal.x - x, m.goal.y - y) * 0.45 : 0) - (warm(w, x, y, 20, true) ? 0 : 400) + random() * 30; if (v > top) { top = v; m.flee = [x, y]; } } }
        if (m.flee) { go(m.flee[0] - k.x, m.flee[1] - k.y, L.pace); return; }
      }
    }
    if (!k.hold) { if (m.goal && !m.goal.dead) { walk(m.goal.x, m.goal.y); return; } const f = w.forts.find((q) => !q.up && q.again && m.shy > 0.45 && len(q.x - k.x, q.y - k.y) < 220 && warm(w, q.x, q.y, 0, true)); if (f) { if (gap(f, k.x, k.y).d > 28) walk(f.x, f.y); return; } const a = atan2(k.y - near.y, k.x - near.x) + m.circle * 0.9; walk(clamp(k.x + cos(a) * 120, -w.hw + 50, w.hw - 50) * 0.92, clamp(k.y + sin(a) * 120, -w.hh + 50, w.hh - 50) * 0.92); return; }
    if (m.style === 'hide' && dist > 330) { const f = w.forts.find((q) => !q.up && q.again && len(q.x - k.x, q.y - k.y) < 160 && warm(w, q.x, q.y)); if (f && gap(f, k.x, k.y).d > 28) { walk(f.x, f.y); return; } if (f) return; }
    // with a pillow: come closer until there is a clear throw, then circle round at a comfortable distance
    const want = m.wild < 0.3 ? 270 : 380; if (!open || dist > want + 130) { walk(foe.x, foe.y); return; } if (dist < want - 60) { const x = k.x - (fx / dist) * 90, y = k.y - (fy / dist) * 90; if (R.room(w, x, y) > 20 && warm(w, x, y, 20, true)) { walk(x, y); return; } }
    const a = atan2(fy, fx) + (PI / 2) * m.circle, x = k.x + cos(a) * 80, y = k.y + sin(a) * 80; if (R.room(w, x, y) < 24 || !warm(w, x, y, 24, true)) { m.circle = -m.circle; walk(foe.x, foe.y, 0.5); } else walk(x, y, 0.8);
  };

  const api = { LEVELS, mind, think, way };
  if (typeof module !== 'undefined') module.exports = api; else (root.Fort = root.Fort || {}).ai = api;
})(typeof window === 'undefined' ? globalThis : window);
