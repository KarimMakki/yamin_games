/* The computer magpies. They hold the same stick and button as people and see only what the TV shows.
   easy: a dreamer, picks up what is nearest and forgets the time. medium: a busy collector that defends itself now and then.
   hard: a schemer that fills its beak, watches who carries what, raids at the right moment and hides good things under small ones. */
(function (root) {
  'use strict';
  const R = typeof module === 'object' && module.exports ? require('./rules.js') : root.Magpie, { T, KINDS, FIELD } = R, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), far = R.far;
  const SKILL = {
    easy: { every: [0.5, 1], noise: 0.45, pause: 0.42, stick: 0.85, sees: 0.35, late: 0.7, swoop: 0.2, raid: 0.9, guard: 0.25, contest: 1, dream: 0.05, aim: 0.28, fill: 0.8, sprint: 0 },
    medium: { every: [0.45, 0.85], noise: 0.42, pause: 0.34, stick: 0.9, sees: 0.65, late: 0.45, swoop: 0.55, raid: 0.75, guard: 0.55, contest: 0.85, dream: 0.025, aim: 0.22, fill: 0.88, sprint: 0.05 },
    hard: { every: [0.22, 0.42], noise: 0.24, pause: 0.18, stick: 0.98, sees: 0.93, late: 0.22, swoop: 1, raid: 0.55, guard: 1, contest: 0.65, dream: 0, aim: 0.12, fill: 1, sprint: 0.3 },
  };
  /** What a bird enjoys. All four are about equally good, test.js keeps an eye on that. */
  const STYLES = {
    collector: { small: 1.05, big: 0.78, raid: 0.6, swoop: 0.6, guard: 0.9 },
    treasure: { small: 1, big: 1.14, raid: 0.8, swoop: 0.65, guard: 0.8 },
    raider: { small: 1, big: 1, raid: 1.35, swoop: 0.8, guard: 0.8 },
    guard: { small: 1, big: 0.95, raid: 0.5, swoop: 0.9, guard: 1.7, near: 1.02 },
  };
  const names = Object.keys(STYLES);
  const mind = (random = Math.random, style) => ({ style: style || names[Math.floor(random() * names.length)], next: random() * 0.4, plan: null, hold: 0, let: 0, dream: 0, seen: new Map(), wob: random() * 6, tapped: 0 });

  /** Danger the bird has noticed and is standing in: the way out, or null. */
  const danger = (w, b, m, k, random) => {
    const list = []; if (w.cat.state === 'aim') list.push(['cat', w.cat.aim, T.cat + 26, w.cat]); if (w.crow.state === 'warn') list.push(['boo', w.crow, T.boo + 24, w.crow]); if (w.keeper.state === 'aim' || w.keeper.state === 'spray') list.push(['hose', w.keeper, T.hose + 24, w.keeper]);
    let out = null; for (const id of ['cat', 'boo', 'hose']) if (!list.some((q) => q[0] === id)) m.seen.delete(id);
    for (const [id, p, r] of list) {
      if (!m.seen.has(id)) m.seen.set(id, { yes: random() < k.sees, at: w.t + k.late * (0.6 + random() * 0.8) }); const s = m.seen.get(id); if (!s.yes || w.t < s.at) continue; const d = far(b, p); if (d > r || R.atHome(w, b)) continue;
      if (id === 'hose') { const a = Math.atan2(b.y - p.y, b.x - p.x), mid = (p.from + p.to) / 2, off = Math.atan2(Math.sin(a - mid), Math.cos(a - mid)); if (Math.abs(off) > 0.62) continue; const way = a + (off < 0 ? -1.5 : 1.5); out = { x: Math.cos(way), y: Math.sin(way) }; } else out = { x: (b.x - p.x) / (d || 1), y: (b.y - p.y) / (d || 1) || 0.1 };
    }
    return out;
  };

  /** Every plan is worth something per second. The best one wins, blurred by how careless the bird is. */
  const decide = (w, b, m, k, random) => {
    const s = STYLES[m.style], home = w.nests[b.team], kilos = R.weight(b), have = R.worth(b.load), speed = R.speedWith(kilos), blur = () => 1 + (random() - 0.5) * 2 * k.noise, plans = [], left = w.left, toHome = Math.max(0, far(b, home) - 50) / speed, others = w.birds.filter((o) => o.team !== b.team);
    if (have) plans.push({ do: 'home', v: (have / (toHome + 0.35)) * (left < toHome + 3.5 ? 50 : 1) * blur() });
    for (const q of w.items) {
      if (q.z > 200 && !(q.fall && k.contest < 1)) continue; const info = KINDS[q.kind]; if (kilos + info.weight > T.strong * (k.fill < 1 && !info.big ? k.fill : 1)) continue; const go = far(b, q) / speed + (q.wait > 0 ? q.wait * 0.7 : 0), back = far(q, home) / R.speedWith(kilos + info.weight); if (go + back > left - 1) continue;
      let v = (have + info.worth * (info.big ? s.big : s.small)) / (go + back + 0.55); if (s.near && far(q, home) < 420) v *= s.near; if (q.rider) v *= 0.85; const rival = others.some((o) => far(o, q) < far(b, q) * 0.75 && o.dizzy <= 0); if (rival) v *= k.contest; if (k.contest < 0.7 && far(q, w.crow) < 90 && w.crow.state !== 'still') v *= 0.3; plans.push({ do: 'item', q, v: v * blur() });
    }
    if (!w.gentle && kilos < T.strong - 2) for (const n of w.nests) {
      if (n.i === b.team || !n.pile.length || (n.raider >= 0 && n.raider !== b.i)) continue; const go = far(b, n) / speed; if (n.rest > go * (k.contest < 0.7 ? 1 : 0)) continue; let room = T.strong - kilos, loot = 0, time = 0, more = 0; for (const q of n.pile.slice(-T.visit).reverse()) { const { worth: x, weight: y } = KINDS[q.kind]; if (y > room) break; room -= y; more += y; loot += x; time += T.pull + y * T.pullMore; }
      if (!loot) continue; const back = far(n, home) / R.speedWith(kilos + more); if (go + time + back > left - 1) continue; const owner = Math.min(...w.birds.filter((o) => o.team === n.i).map((o) => far(o, n) / 330 + (o.dizzy > 0 ? 1.2 : 0))), safe = clamp((owner - (b.pulling >= 0 ? 0 : go * (w.birds.some((o) => o.team === n.i && o.load.length) ? 0.8 : 0.3))) / (time * 0.8 + 0.2), 0, 1);
      plans.push({ do: 'raid', n, v: ((have + loot) / (go + time + back + 0.4)) * (0.1 + 0.9 * safe * safe) * s.raid * k.raid * blur() });
    }
    if (kilos < T.strong - 1.2) for (const o of others) { const loot = R.worth(o.load); if (loot < 3 || o.safe > far(b, o) / 500 || R.atHome(w, o)) continue; const d = far(b, o), time = d / Math.max(160, speed + 60 - R.speedWith(R.weight(o)) * 0.55); if (d > 620 || time > 3) continue; plans.push({ do: 'hunt', o, v: ((have + loot * 0.36) / (time + 0.9 + toHome * 0.8)) * s.swoop * k.swoop * blur() }); }
    if (home.raider >= 0) { const risk = home.pile.slice(-T.visit).reduce((x, q) => x + KINDS[q.kind].worth, 0); if (toHome < 2.6 && risk) plans.push({ do: 'guard', o: w.birds[home.raider], v: (risk / (toHome + 0.6)) * s.guard * k.guard * blur() }); }
    else if (s.guard > 1.3 && home.pile.length > 2 && home.rest <= 0 && k.guard > 0.5) { const thief = others.find((o) => far(o, home) < 230 && o.pulling < 0 && R.weight(o) < 5); if (thief && toHome < 1.6) plans.push({ do: 'guard', o: thief, v: 1.6 * k.guard }); }
    plans.sort((a, c) => c.v - a.v); const best = plans[0] || null, now = m.plan && plans.find((p) => p.do === m.plan.do && p.q === m.plan.q && p.n === m.plan.n && p.o === m.plan.o);
    m.plan = now && best && now.v > best.v * 0.8 ? now : best; // nobody likes a bird that can't make up its mind
  };

  const think = (w, i, m, level, random, dt, out) => {
    const b = w.birds[i], k = SKILL[level] || SKILL.medium, home = w.nests[b.team]; out.x = out.y = 0; const press = m.let > 0; if (m.let > 0) m.let -= dt; out.down = press; if (b.dizzy > 0) { m.hold = 0; m.next = 0.15; return out; }
    if (m.dream > 0) { m.dream -= dt; out.x = Math.cos(w.t * 1.3 + m.wob) * 0.25; out.y = Math.sin(w.t * 1.7 + m.wob) * 0.2; return out; }
    if (m.plan?.do === 'item' && !w.items.includes(m.plan.q)) { m.plan = null; m.next = k.pause * (0.6 + random() * 0.8); } // the next idea takes a moment
    if ((m.next -= dt) <= 0) { m.next = k.every[0] + random() * (k.every[1] - k.every[0]); decide(w, b, m, k, random); if (random() < k.dream * m.next && b.pulling < 0 && w.left > 12) m.dream = 0.5 + random() * 1.1; }
    const p = m.plan, away = danger(w, b, m, k, random); let to = null, slow = 0;
    if (!p) to = m.next < 0.5 && b.load.length ? home : { x: FIELD.cx + Math.cos(w.t * 0.4 + m.wob) * 200, y: FIELD.cy + Math.sin(w.t * 0.5 + m.wob) * 90 };
    else if (p.do === 'home') to = home;
    else if (p.do === 'item') { const lead = p.q.rider ? 0.35 : 0; to = { x: p.q.x + (p.q.x - (p.lastX ?? p.q.x)) * 60 * lead, y: p.q.y + (p.q.y - (p.lastY ?? p.q.y)) * 60 * lead }; p.lastX = p.q.x; p.lastY = p.q.y; slow = 30; }
    else if (p.do === 'raid') { to = p.n; slow = 70; }
    else if (p.do === 'hunt' || p.do === 'guard') { const o = p.o, d = far(b, o), lead = clamp(d / 700, 0, 0.45); to = p.do === 'guard' && far(b, home) > T.home + 10 ? home : { x: o.x + o.vx * lead, y: o.y + o.vy * lead }; }
    if (to) { const dx = to.x - b.x, dy = to.y - b.y, d = Math.hypot(dx, dy) || 1, full = k.stick * (slow && d < slow ? 0.35 + 0.5 * (d / slow) : 1), wave = k.aim * Math.sin(w.t * 2.1 + m.wob), a = Math.atan2(dy, dx) + wave; if (!(p?.do === 'raid' && d < 46)) { out.x = Math.cos(a) * full; out.y = Math.sin(a) * full; } }
    if (away) { out.x = away.x; out.y = away.y; if (b.down) out.down = true; return out; }
    // the button
    if (m.hold > 0) { m.hold -= dt; out.down = m.hold > 0; return out; } if (press) return out;
    if (p?.do === 'item' && b.target === p.q && R.fits(b, p.q) && p.q.wait <= 0 && !b.down) { out.down = true; m.let = 0.06; return out; }
    if (b.down || b.again > 0) return out;
    if (p?.do === 'hunt' || (p?.do === 'guard' && far(b, home) > T.home)) { const o = p.o, d = far(b, o), go = 0.28 + 0.25 * k.swoop; if (o.safe <= 0 && d < 290 && d > 60 && !b.target && random() < dt * (2 + k.swoop * 9)) m.hold = go; else if (o.safe <= 0 && d <= 90 && random() < dt * 6 * k.swoop) m.hold = 0.22; }
    else if (k.sprint && to && !b.target && far(b, to) > 480 && b.pulling < 0 && R.weight(b) < 3 && random() < dt * k.sprint * 2) m.hold = 0.62;
    if (m.hold > 0) out.down = true; return out;
  };
  const api = { mind, think, SKILL, STYLES, styles: names };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.MagpieAI = api;
})(typeof window === 'object' ? window : globalThis);
