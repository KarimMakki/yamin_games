/* Computer players. Each team shares a rough plan (who goes for the pumpkin, who stays back, who runs free); every player decides for itself how to do it.
   They only fill in the same controls a person has: stick, kick button, tackle button. */
(function (root) {
  'use strict';
  const R = typeof module !== 'undefined' ? require('./rules.js') : root.Farm.rules;
  const { hypot, sin, cos, atan2, abs, min, max, PI, exp } = Math, { clamp, turnTo, DRAG, WIND, DOG } = R;

  /* react: seconds between decisions. aim: how far off kicks may go. eyes: how well they read the pumpkin's path. pace: how eagerly they run.
     tackle: chance per decision when it makes sense. press: distance kept from a dribbler. fuzz: misjudging choices */
  const LEVELS = {
    easy: { react: 0.42, aim: 0.36, eyes: 0.4, pace: 0.86, tackle: 0.08, fuzz: 0.22, dodge: 0.6, wait: 0.6 },
    medium: { react: 0.27, aim: 0.2, eyes: 0.7, pace: 0.93, tackle: 0.12, fuzz: 0.12, dodge: 0.8, wait: 0.45 },
    hard: { react: 0.12, aim: 0.06, eyes: 1, pace: 1, tackle: 0.11, fuzz: 0.03, dodge: 1, wait: 0.25 },
  };

  /** Where can this animal meet the pumpkin, and how soon? */
  const meet = (s, a, eyes = 1) => {
    const b = s.ball, late = a.state === 'tumble' ? a.left : a.state === 'slide' ? a.left * 0.7 : 0, far = a.r + b.r + 4;
    if (b.falling) return { t: max(0.5, hypot(b.x - a.x, b.y - a.y) / a.speed) + late, x: b.x, y: b.y };
    if (b.holder !== -1) { const d = hypot(b.x - a.x, b.y - a.y), t = max(0, d - far) / a.speed, k = min(0.45, t) * eyes; return { t: t + late, x: b.x + b.vx * k, y: b.y + b.vy * k }; }
    for (let t = 0; t < 2.6; t += 0.08) { const k = ((1 - exp(-DRAG * t)) / DRAG) * eyes, x = clamp(b.x + b.vx * k, -s.hw + 20, s.hw - 20), y = clamp(b.y + b.vy * k, -s.hh + 20, s.hh - 20); if (hypot(x - a.x, y - a.y) - far <= a.speed * max(0, t - late)) return { t, x, y }; }
    return { t: 2.6 + hypot(b.x - a.x, b.y - a.y) / a.speed, x: b.x, y: b.y };
  };
  /** How clear is the way from one place to another? 0 blocked, 1 free. */
  const lane = (x0, y0, x1, y1, foes, wide = 0.24) => {
    const dx = x1 - x0, dy = y1 - y0, l = hypot(dx, dy) || 1; let clear = 1;
    for (const o of foes) { if (o.state === 'tumble') continue; const k = ((o.x - x0) * dx + (o.y - y0) * dy) / l; if (k < 8 || k > l + 10) continue; const side = abs((o.x - x0) * dy - (o.y - y0) * dx) / l - o.r - 12; clear = min(clear, clamp(side / (14 + k * wide), 0, 1)); }
    return clear;
  };
  const openness = (x, y, foes) => { let d = 260; for (const o of foes) d = min(d, hypot(o.x - x, o.y - y)); return clamp((d - 40) / 220, 0, 1); };

  /** One brain for all computers of a match. think(s, levels) returns the inputs; levels[i] is 'easy' 'medium' 'hard', or null for a person. */
  const brain = (random = Math.random) => {
    const memory = [], plans = [null, null]; let planAt = -1;

    const plan = (s, team, levels) => {
      const b = s.ball, mine = s.animals.filter((a) => a.team === team), foes = s.animals.filter((a) => a.team !== team), old = plans[team] || {}, holder = b.holder >= 0 ? s.animals[b.holder] : null, ours = !!holder && holder.team === team;
      const soon = new Map(s.animals.map((a) => [a.i, meet(s, a)])), first = (list) => list.reduce((m, a) => (!m || soon.get(a.i).t < soon.get(m.i).t ? a : m), null);
      let lead = holder && ours ? holder : null;
      // the one the pass was meant for, else whoever is there first; people get the benefit of the doubt, and nobody changes their mind all the time
      if (!lead) { let best = 99; for (const a of mine) { const t = (soon.get(a.i).t + 0.05) * (levels[a.i] ? 1 : 0.85) * (old.lead === a.i ? 0.78 : 1) * (b.passTo === a.i ? 0.5 : 1); if (t < best) { best = t; lead = a; } } }
      const attack = holder ? ours : soon.get(first(mine).i).t < soon.get(first(foes).i).t - 0.05 || (b.passTo >= 0 && s.animals[b.passTo].team === team), rest = mine.filter((a) => a !== lead), sg = team ? -1 : 1; let back = null;
      if (rest.length && (mine.length > 2 || !attack)) { let best = 1e9; for (const a of rest) { const u = a.x * sg - (old.back === a.i ? 260 * s.size : 0) + (levels[a.i] ? 0 : 200 * s.size); if (u < best) { best = u; back = a; } } }
      const wings = rest.filter((a) => a !== back).sort((p, q) => p.y - q.y), jobs = new Map();
      if (lead) jobs.set(lead.i, { job: 'ball' }); if (back) jobs.set(back.i, { job: 'back' });
      if (attack) wings.forEach((a, k) => jobs.set(a.i, { job: 'open', lane: wings.length > 1 ? (k / (wings.length - 1)) * 2 - 1 : lead.y > 0 ? -1 : 1 }));
      else { // everybody takes the nearest dangerous opponent that nobody has yet
        const danger = foes.filter((o) => o !== holder && o.state !== 'tumble').sort((p, q) => p.x * sg - q.x * sg), left = new Set(wings);
        for (const o of danger) { let who = null, best = 1e9; for (const a of left) { const d = hypot(a.x - o.x, a.y - o.y) - (old.jobs?.get(a.i)?.mark === o.i ? 90 : 0); if (d < best) { best = d; who = a; } } if (who) { left.delete(who); jobs.set(who.i, { job: 'mark', mark: o.i }); } }
        for (const a of left) jobs.set(a.i, { job: 'open', lane: a.y > 0 ? 1 : -1 });
      }
      plans[team] = { lead: lead?.i, back: back?.i, attack, jobs };
    };

    /** The one with the pumpkin: shoot, pass or run? */
    const decide = (s, a, m, L, mates, foes, levels) => {
      const b = s.ball, sg = a.team ? -1 : 1, gx = sg * s.hw, near = min(...foes.map((o) => (o.state === 'tumble' ? 400 : hypot(o.x - b.x, o.y - b.y)))), off = () => (random() + random() - 1) * L.aim, blur = () => (random() - 0.5) * 2 * L.fuzz, guard = s.geese.find((g) => g.team !== a.team && g.out > 0.5);
      const chance = (x, y, list) => { let best = { v: 0, y: 0 }; const d0 = abs(gx - x); for (const k of [-0.72, -0.36, 0, 0.36, 0.72]) { const ty = k * s.gh, d = hypot(gx - x, ty - y), v = lane(x, y, gx, ty, list, 0.09) * (guard ? clamp(abs(ty - guard.y - (guard.tired > 0 ? 40 : 0)) / 70, 0.1, 1) : 1) * clamp(1.22 - d / (690 * s.size), 0, 1) * clamp((d0 + 40) / d, 0, 1); if (v > best.v) best = { v, y: ty }; } return best; };
      const shot = chance(b.x, b.y, foes), far = hypot(gx - b.x, shot.y - b.y);
      if (shot.v + blur() > (near < 110 ? 0.22 : 0.33) && shot.v > 0.08) { m.kick = { p: clamp(0.4 + far / (820 * s.size), 0.45, 1), x: gx, y: shot.y, off: off(), t: 0 }; return; }
      const u = b.x * sg; let pass = null, best = 0;
      for (const o of mates) {
        const d = hypot(o.x - b.x, o.y - b.y); if (o.state === 'tumble' || d < 105 || d > 760 * s.size) continue;
        const x = o.x + o.vx * 0.3, y = o.y + o.vy * 0.3, v = lane(b.x, b.y, x, y, foes) * (0.3 + 0.34 * openness(x, y, foes) + 0.42 * clamp((x * sg - u) / s.hw, -0.9, 0.7) + 0.45 * chance(x, y, foes).v) + (levels[o.i] ? 0 : 0.07) + blur() * 0.5; if (v > best) { best = v; pass = o; }
      }
      const run = 0.47 + 0.16 * clamp((near - 100) / 160, -1, 1) - 0.12 * clamp((m.held - 1.4) / 2, 0, 1);
      if (pass && best > run) { m.kick = { p: 0.05, to: pass.i, off: off() * 0.8, t: 0 }; return; }
      if (near < 85 && u < -s.hw * 0.5 && random() < 0.35) m.kick = { p: 0.75, x: b.x + sg * 400, y: b.y + (b.y > 0 ? 300 : -300), off: off(), t: 0 }; // clear it, far from the own goal
    };
    const dribble = (s, a, m, L, foes) => {
      const sg = a.team ? -1 : 1, goal = atan2(clamp(a.y, -s.gh * 0.6, s.gh * 0.6) - a.y, sg * (s.hw + 30) - a.x); let best = -9, way = goal;
      for (let k = -5; k <= 5; k++) {
        const w = goal + k * 0.36, x = a.x + cos(w) * 115, y = a.y + sin(w) * 115; let v = cos(k * 0.36) - abs(turnTo(m.way ?? goal, w)) * 0.16;
        for (const o of foes) if (o.state !== 'tumble') { const d = min(hypot(o.x + o.vx * 0.22 - x, o.y + o.vy * 0.22 - y), hypot(o.x - (a.x + x) / 2, o.y - (a.y + y) / 2) + 25); v -= max(0, 1 - d / 135) * 1.5 * L.dodge; }
        if (abs(y) > s.hh - 45) v -= 0.6; if (abs(x) > s.hw - 45 && abs(y) > s.gh - 10) v -= 0.8; if (v > best) { best = v; way = w; }
      }
      return (m.way = way);
    };
    const settle = (s, a, m, x, y, mates, foes, holderAt) => { // the best of a few places around the ideal one
      let best = -9; const b = holderAt, sg = a.team ? -1 : 1, spin = random() * 6;
      for (let k = 0; k < 9; k++) {
        const w = spin + k * 0.7, r = k ? 45 + 32 * (k % 4) : 0, px = clamp(x + cos(w) * r * s.size * 1.4, -s.hw + 70, s.hw - 95), py = clamp(y + sin(w) * r * s.size * 1.4, -s.hh + 60, s.hh - 60); let v = openness(px, py, foes) * 0.8 + lane(b.x, b.y, px, py, foes) * 0.9 + (px * sg) / s.hw * 0.25 - hypot(px - x, py - y) / 420 - hypot(px - a.x, py - a.y) / 900;
        for (const o of mates) v -= max(0, 1 - hypot(o.x - px, o.y - py) / 190) * 0.8; if (v > best) { best = v; m.x = px; m.y = py; }
      }
    };

    const one = (s, a, levels, dt) => {
      const L = LEVELS[levels[a.i]], m = memory[a.i] || (memory[a.i] = { think: random() * 0.3, x: a.x, y: a.y, held: 0 }), out = { x: 0, y: 0, hold: false, tap: false, tackle: false }, b = s.ball, sg = a.team ? -1 : 1, p = plans[a.team], job = p.jobs.get(a.i) || { job: 'open', lane: 0 }, mine = b.holder === a.i;
      const mates = s.animals.filter((o) => o.team === a.team && o !== a), foes = s.animals.filter((o) => o.team !== a.team); m.think -= dt; const now = m.think <= 0; if (now) m.think = L.react * (0.7 + random() * 0.6);
      const go = (x, y, pace = L.pace, stop = 55) => { const d = hypot(x - a.x, y - a.y), k = pace * clamp(d / stop, 0, 1); if (d > 6) { out.x = ((x - a.x) / d) * k; out.y = ((y - a.y) / d) * k; } };
      if (s.phase === 'goal') { if (s.last && s.last.team === a.team) { const w = s.t * 5 + a.i; out.x = cos(w) * 0.7; out.y = sin(w) * 0.7; } return out; }
      if (s.phase !== 'play') { m.kick = null; m.held = 0; m.x = a.x; m.y = a.y; m.way = undefined; return out; }
      if (mine) {
        m.held += dt; if (m.held < 0.06 + L.wait * (0.6 + m.think)) m.kick = null; else if (now && !m.kick) decide(s, a, m, L, mates, foes, levels);
        if (m.kick) {
          const k = m.kick, to = k.to >= 0 ? s.animals[k.to] : null, x = to ? to.x + to.vx * 0.3 : k.x, y = to ? to.y + to.vy * 0.3 : k.y, w = atan2(y - b.y, x - b.x) + k.off; out.x = cos(w); out.y = sin(w); out.tap = k.t === 0; k.t += dt; out.hold = k.t < max(0.1, k.p * WIND); if (!out.hold) { m.kick = null; m.held = 0; } return out;
        }
        const w = now || m.way === undefined ? dribble(s, a, m, L, foes) : m.way; out.x = cos(w) * min(1, L.pace + 0.05); out.y = sin(w) * min(1, L.pace + 0.05); return out;
      }
      m.held = 0; m.kick = null; m.way = undefined; const holder = b.holder >= 0 ? s.animals[b.holder] : null, theirs = holder && holder.team !== a.team;
      // tackle when it is likely to hit
      if (now && a.rest <= 0 && a.state === 'run') {
        const o = theirs ? holder : null; if (o && o.safe <= 0 && o.state === 'run') { const lead = 0.16, dx = o.x + o.vx * lead - a.x, dy = o.y + o.vy * lead - a.y, d = hypot(dx, dy); if (d > 45 && d < 200 && random() < L.tackle * (job.job === 'back' ? 0.6 : 1) && lane(a.x, a.y, o.x, o.y, mates) > 0.2) { const w = atan2(dy, dx) + (random() + random() - 1) * (0.42 + L.aim); out.x = cos(w); out.y = sin(w); out.tackle = true; return out; } }
      }
      const shooting = b.shot > 0 && b.vx * sg < -100, danger = theirs || shooting;
      if (job.job === 'ball') {
        const q = meet(s, a, L.eyes); let { x, y } = q; if (b.holder === -1 && !b.falling && q.t > 0.25) { x += sg * -8; }
        if (theirs) { const gx = -sg * s.hw, d = hypot(gx - q.x, q.y) || 1, gap = min(60, q.t * 170); x += ((gx - q.x) / d) * gap; y += (-q.y / d) * gap; } // get between the pumpkin and the own goal first
        go(x, y, min(1, L.pace + 0.05), 18);
      } else if (job.job === 'back') {
        const gx = -sg * s.hw, dx = b.x - gx, d = hypot(dx, b.y) || 1, out0 = clamp(d * 0.36, 62, s.hw * 0.72), q = meet(s, a, L.eyes); let x = gx + (dx / d) * out0, y = clamp((b.y / d) * out0, -s.gh * 1.25, s.gh * 1.25);
        if (shooting) { const k = clamp((a.x - b.x) / (b.vx || 1), 0, 1.5) * L.eyes; x = a.x; y = clamp(b.y + b.vy * k, -s.gh - 10, s.gh + 10); }
        else if (danger && d < 300 * s.size && q.t < 0.55 || (b.holder === -1 && q.t < 0.5 && d < 420 * s.size)) { x = q.x; y = q.y; }
        go(x, y, shooting ? 1 : L.pace, 30);
      } else if (job.job === 'mark') {
        const o = s.animals[job.mark]; if (now || m.job !== 'mark') { const gx = -sg * s.hw, d = hypot(gx - o.x, o.y) || 1; m.x = o.x + ((gx - o.x) / d) * 70 + (b.x - o.x) * 0.16; m.y = o.y + (-o.y / d) * 70 + (b.y - o.y) * 0.16; } go(m.x, m.y);
      } else {
        if (now || m.job !== 'open') { const u = b.x * sg, ahead = mates.length === 1 && !p.attack ? -120 : 150; settle(s, a, m, sg * clamp(u + ahead * s.size + abs(job.lane) * 40, -s.hw * 0.5, s.hw * 0.72), job.lane * s.hh * 0.55, mates, foes, b); } go(m.x, m.y);
      }
      m.job = job.job;
      const tr = s.tractor; if (tr && s.now && s.now.t > 1.2 && abs(a.x - tr.x) < 110 && (tr.y - a.y) * tr.dir < 60 && L.dodge > 0.5 && job.job !== 'ball') out.x = a.x < tr.x ? -1 : 1; // out of its way
      for (const o of mates) { const d = hypot(a.x - o.x, a.y - o.y); if (d < 110 && job.job !== 'ball') { out.x += ((a.x - o.x) / (d || 1)) * (1 - d / 110) * 0.9; out.y += ((a.y - o.y) / (d || 1)) * (1 - d / 110) * 0.9; } }
      const l = hypot(out.x, out.y); if (l > 1) { out.x /= l; out.y /= l; } return out;
    };

    return (s, levels, dt = 1 / 60) => {
      if (s.t - planAt > 0.13 || s.t < planAt || !plans[0]) { planAt = s.t; plan(s, 0, levels); plan(s, 1, levels); }
      return s.animals.map((a) => (levels[a.i] ? one(s, a, levels, dt) : null));
    };
  };

  const api = { LEVELS, brain, meet, lane };
  if (typeof module !== 'undefined') module.exports = api; else root.Farm = Object.assign(root.Farm || {}, { ai: api });
})(typeof window === 'undefined' ? globalThis : window);
