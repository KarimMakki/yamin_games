/* Computer sheep. think() looks at the island like a person would and moves the same stick and button.
   Skill changes how fast they react, how well they aim, and how far they think ahead. Nothing else. */
(function (root) {
  'use strict';
  const R = root.SheepRules || require('./rules.js'), len = Math.hypot, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const SKILL = { // react: seconds between decisions; aim: error in radians; notice: seconds until cracks are seen; careful: thinks about its own slide; save: chance to recover on the rim; dodge: chance to see a charge coming
    easy: { react: 0.6, aim: 0.36, notice: 1.5, careful: 0.35, save: 0.4, dodge: 0, lead: 0, pace: 0.72, margin: 26, rest: 0.4, breath: 2.8, plan: 0 },
    medium: { react: 0.34, aim: 0.16, notice: 0.8, careful: 0.8, save: 0.7, dodge: 0.3, lead: 0.5, pace: 0.88, margin: 42, rest: 0.18, breath: 2, plan: 0.5 },
    hard: { react: 0.15, aim: 0.05, notice: 0.35, careful: 1, save: 0.93, dodge: 0.85, lead: 0.95, pace: 1, margin: 58, rest: 0.05, breath: 0.9, plan: 1 },
  };
  /** A computer's memory for one round. Temper makes two computers of the same skill behave differently. */
  const mind = (random) => ({ wait: 0.2 + random() * 0.7, breath: random() * 1.5, target: null, goal: null, mode: 'look', want: 0.6, err: 0, since: 0, swirl: random() < 0.5 ? 1 : -1, temper: 0.75 + random() * 0.5, grudge: null, x: 0, y: 0, dodge: 0 });
  const knockFar = (w, c, o) => (w.soft * R.T.knock(c) * R.T.light(o.wool)) / o.mass / R.T.tumble * 0.85; // how far a bump throws

  /** Fills out = { x, y, down }. m is this sheep's mind(). */
  const think = (w, s, m, level, random, dt, out) => {
    const k = SKILL[level] || SKILL.medium; out.tap = false;
    if (s.state === 'ride') return drift(w, s, m, k, random, dt, out);
    if (s.state === 'teeter') { if (m.mode !== 'teeter') { m.mode = 'teeter'; m.saved = random() < k.save; m.late = k.react * (0.4 + random() * 0.7); } m.late -= dt; const go = m.saved && m.late <= 0; out.x = go ? -s.nx : Math.sin(w.time * 21) * 0.2; out.y = go ? -s.ny : 0; out.down = false; return; }
    if (s.state !== 'stand') { out.x *= 0.9; out.y *= 0.9; out.down = false; if (s.state === 'tumble') { const e = R.rim(w, s.x, s.y); if (e.d < 120 && k.plan) { out.x = -e.x; out.y = -e.y; } if (m.mode !== 'hurt') { m.mode = 'hurt'; m.wait = k.react * 0.6; if (s.last && random() < 0.55) m.grudge = s.last.by; } } else if (m.mode === 'charge') { m.mode = 'look'; m.wait = k.react; } else if (m.mode === 'shot') { m.mode = 'look'; m.breath = k.breath * (0.4 + random() * 1.2); } return; }
    m.wait -= dt; m.since += dt;
    // the ground comes first
    const here = R.at(w, s.x, s.y), cracked = here && here.warn > 0 && R.T.warn - here.warn > k.notice * m.temper, edge = R.rim(w, s.x, s.y, k.plan > 0);
    if (cracked) { m.fleeing = true; if (s.charge >= 0) return leave(w, s, m, k, out); walk(w, s, home(w, s), 1, out); out.down = false; m.mode = 'flee'; m.wait = 0; return; }
    if (m.mode === 'flee') m.mode = 'look';
    if (m.mode === 'charge') return aim(w, s, m, k, random, out);
    if (m.wait <= 0) { m.wait = k.react * (0.8 + random() * 0.5); decide(w, s, m, k, random); }
    // a charge is coming: step aside
    if (m.dodge > 0) { m.dodge -= dt; out.x = m.x; out.y = m.y; out.down = false; return; }
    if (k.dodge) for (const o of w.sheep) if (o !== s && (o.state === 'ram' || (o.charge > 0.35 && k.dodge > 0.5))) {
      const dx = s.x - o.x, dy = s.y - o.y, d = len(dx, dy), off = wrap(Math.atan2(dy, dx) - o.face); if (d > (o.state === 'ram' ? 420 : 330) || Math.abs(off) > 0.3 || m.seen === o.i + ':' + Math.floor(w.time * 1.5)) continue; m.seen = o.i + ':' + Math.floor(w.time * 1.5); if (random() > k.dodge) continue;
      let side = off >= 0 ? 1 : -1, x = -Math.sin(o.face) * side, y = Math.cos(o.face) * side; if (R.rim(w, s.x + x * 90, s.y + y * 90, true).d < 15) { x = -x; y = -y; } if (R.rim(w, s.x + x * 90, s.y + y * 90, true).d < 0) continue; m.x = x; m.y = y; m.dodge = 0.3; return;
    }
    if (m.breath > 0) m.breath -= dt;
    if (m.mode === 'rest') { out.x = 0; out.y = 0; out.down = false; return; }
    const t = m.target == null ? null : w.sheep[m.target];
    if (m.goal) { walk(w, s, m.goal, k.pace, out); if (len(m.goal.x - s.x, m.goal.y - s.y) < 30) m.wait = Math.min(m.wait, 0.05); }
    else if (t && R.up(t)) { // come closer in a curve, like somebody looking for an opening
      const dx = t.x - s.x, dy = t.y - s.y, d = len(dx, dy) || 1, bend = clamp((d - 150) / 300, 0, 0.7) * m.swirl * m.temper * 0.8, a = Math.atan2(dy, dx) + bend; out.x = Math.cos(a) * k.pace; out.y = Math.sin(a) * k.pace;
      if (d < 170 && m.breath > 0) { out.x = -Math.cos(a) * 0.6 - Math.sin(a) * m.swirl * 0.7; out.y = -Math.sin(a) * 0.6 + Math.cos(a) * m.swirl * 0.7; } // catch your breath, out of reach
      else if (!(m.breath > 0) && d < R.reach(m.want) * 0.72 + 40 && (random() > k.careful || R.rim(w, s.x + (dx / d) * R.reach(m.want) * 0.9, s.y + (dy / d) * R.reach(m.want) * 0.9).d > 0 || d < 120)) begin(w, s, m, k, random);
    } else { out.x = out.y = 0; }
    if (edge.d < k.margin && edge.d > -50) { const push = 1 - Math.max(0, edge.d) / k.margin, into = out.x * edge.x + out.y * edge.y; if (into > 0) { out.x -= edge.x * into; out.y -= edge.y * into; } out.x -= edge.x * push * 0.9; out.y -= edge.y * push * 0.9; }
    const n = len(out.x, out.y); if (n > 1) { out.x /= n; out.y /= n; } out.down = m.mode === 'charge';
  };

  /** What next: whom to go for, and how hard to hit. */
  const decide = (w, s, m, k, random) => {
    m.goal = null; if (m.mode === 'rest' && random() < 0.6) return; m.mode = 'look';
    const others = w.sheep.filter((o) => o !== s && R.up(o)); if (!others.length) return; if (random() < k.rest) { m.mode = 'rest'; m.wait = 0.5 + random() * 0.8; return; }
    if (w.clover && s.big <= 0 && random() < 0.35 + k.plan * 0.6 && len(w.clover.x - s.x, w.clover.y - s.y) < 480) { m.goal = w.clover; return; }
    const e = R.rim(w, s.x, s.y, true); if (k.plan && e.d < k.margin && random() < k.plan) { m.goal = home(w, s); m.wait = 0.4; return; } // don't stand with your back to the clouds
    let best = null, top = -1e9; for (const o of others) {
      const dx = o.x - s.x, dy = o.y - s.y, d = len(dx, dy) || 1; let v = -d * 0.5 + random() * 130; const crowd = w.sheep.filter((x) => x !== s && R.up(x) && len(x.x - o.x, x.y - o.y) < 130).length; v -= crowd * 12;
      if (m.grudge === o.i) v += 110; if (m.target === o.i) v += 60; if (k.plan) { if (R.rim(w, o.x + (dx / d) * 200, o.y + (dy / d) * 200, true).d < 0) v += 150 * k.plan; if (o.charge > 0 || o.state === 'skid' || o.state === 'tumble') v += 60 * k.plan; if (o.mass > s.mass) v -= 120 * k.plan; v += (1 - o.wool) * 90 * k.plan; }
      if (v > top) { top = v; best = o; }
    }
    m.target = best.i; const dx = best.x - s.x, dy = best.y - s.y, d = len(dx, dy) || 1; m.want = 0.35 + random() * 0.6;
    if (random() < k.plan) { m.want = d < 190 ? 0.45 : 0.8; for (const c of [0.3, 0.5, 0.7]) { const far = knockFar(w, c, best); if (R.rim(w, best.x + (dx / d) * far, best.y + (dy / d) * far).d < -20) { m.want = c; break; } } }
    if (random() < 0.12) m.swirl *= -1; if (random() < 0.2) m.grudge = null;
  };
  const begin = (w, s, m, k, random) => { m.mode = 'charge'; m.since = 0; m.err = (random() + random() - 1) * k.aim * 1.6; m.think = random() < k.careful; };
  /** Hold the button, keep looking at the target, let go at the right moment. */
  const aim = (w, s, m, k, random, out) => {
    const t = w.sheep[m.target]; out.down = true; if (!t || !R.up(t)) return leave(w, s, m, k, out);
    const c = Math.max(0, s.charge), v = R.T.ram(c), d0 = len(t.x - s.x, t.y - s.y), time = (d0 / v) * k.lead, x = t.x + t.vx * time - s.x, y = t.y + t.vy * time - s.y, d = len(x, y) || 1, a = Math.atan2(y, x) + m.err; out.x = Math.cos(a); out.y = Math.sin(a);
    if (s.charge < 0) return; const ready = Math.abs(wrap(a - s.face)) < 0.14 + k.aim * 0.3, near = d < R.reach(c) * 0.8 + 45, land = !m.think || R.rim(w, s.x + Math.cos(a) * R.reach(c) * 0.95, s.y + Math.sin(a) * R.reach(c) * 0.95).d > -12 || (d < 125 && m.since > 0.5);
    const dash = k.plan && w.sheep.some((o) => o !== s && o.state === 'ram' && len(o.x - s.x, o.y - s.y) < 260 && Math.abs(wrap(Math.atan2(s.y - o.y, s.x - o.x) - o.face)) < 0.35) && random() < k.plan * 0.2; // meet a charge head-on
    if (dash && c > 0.15) { out.down = false; if (t.state === 'stand') { m.mode = 'shot'; m.wait = k.react; return; } }
    if (c >= Math.min(0.98, m.want) && ready && near && land) out.down = false; else if (m.since > 1.5 + m.temper * 0.9) { m.want = Math.min(m.want, c); if (m.since > 3.4 || !near) leave(w, s, m, k, out); }
    if (!out.down) { m.mode = 'shot'; m.wait = k.react * (0.6 + random()); m.target = random() < 0.4 ? null : m.target; }
  };
  /** Steam but nobody to hit: let it go towards the middle of the island. */
  const leave = (w, s, m, k, out) => { const h = home(w, s), a = Math.atan2(h.y - s.y, h.x - s.x); out.x = Math.cos(a); out.y = Math.sin(a); out.down = s.charge >= 0 && Math.abs(wrap(a - s.face)) > 0.3; if (!out.down) { m.mode = 'look'; m.wait = 0.05; } };
  /** The nicest safe tile nearby: not cracked, and with safe neighbors. */
  const home = (w, s) => { let best = w.order[0], top = -1e9; for (const t of w.order) if (t.on && !t.warn) { let n = 0; for (const o of R.around(w, t)) if (o && !o.warn) n++; const v = n * 26 - len(t.x - s.x, t.y - s.y); if (v > top) { top = v; best = t; } } return best; };
  const walk = (w, s, g, pace, out) => { const dx = g.x - s.x, dy = g.y - s.y, d = len(dx, dy) || 1, p = pace * Math.min(1, d / 40); out.x = (dx / d) * p; out.y = (dy / d) * p; for (const o of w.shrooms) { const mx = o.x - s.x, my = o.y - s.y, md = len(mx, my); if (md < 115 && (mx * out.x + my * out.y) / md > 0.5 && md < d) { const side = mx * out.y - my * out.x > 0 ? 1 : -1; out.x = (-my / md) * side * pace; out.y = (mx / md) * side * pace; } } };
  /** On a cloud: fly after stars, not too eagerly. */
  const drift = (w, s, m, k, random, dt, out) => {
    m.wait -= dt; if (m.wait <= 0 || !w.stars.includes(m.star)) { m.wait = 0.8 + random(); m.star = w.stars.slice().sort((a, b) => len(a.x - s.x, a.y - s.y) - len(b.x - s.x, b.y - s.y))[0] || null; m.puff = random() < 0.3; }
    const g = m.star; if (!g) { out.x = Math.cos(w.time * 0.7 + s.i) * 0.4; out.y = Math.sin(w.time * 0.9 + s.i * 2) * 0.4; out.down = false; return; } let x = g.x - s.x, y = g.y - s.y; const d = len(x, y) || 1;
    // around the island, not through it
    const mid = R.at(w, s.x + x * 0.5, s.y + y * 0.5) || R.at(w, s.x + x * 0.3, s.y + y * 0.3) || R.at(w, s.x + (x / d) * 130, s.y + (y / d) * 130); if (mid) { const cx = s.x / w.a, cy = s.y / w.b, side = Math.sign(cx * (g.y / w.b) - cy * (g.x / w.a)) || 1; x = -cy * side * w.a + s.x * 0.12; y = cx * side * w.b + s.y * 0.12; }
    const n = len(x, y) || 1, p = k.pace * 0.85; out.x = (x / n) * p; out.y = (y / n) * p; out.down = m.puff && s.charge < 0.5 && d > 200;
  };
  const api = { think, mind, SKILL }; if (typeof module !== 'undefined') module.exports = api; else root.SheepAI = api;
})(typeof window === 'undefined' ? globalThis : window);
