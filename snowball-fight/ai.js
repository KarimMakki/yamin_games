/* Computer penguins. think() looks at the yard like a person would and moves the same stick and the same two buttons.
   Skill changes how fast they react, how well they aim and dodge, and how much they notice. Nothing else. */
(function (root) {
  'use strict';
  const R = root.SnowRules || require('./rules.js'), len = Math.hypot, wrap = R.wrap, T = R.T;
  const SKILL = { // react: seconds between decisions; aim: error in radians; dodge: chance to see a snowball coming; sight: chance to notice that something is in the way;
    // range: how far away it still throws; storm: how early it walks out of the blizzard; greed: how far it goes for a parcel; slide: chance to slide out of danger; rest: pause between throws
    easy: { react: 0.55, aim: 0.46, dodge: 0.1, sight: 0.15, range: 400, storm: 0.3, greed: 0.35, slide: 0, rest: 1.5, pace: 0.8, pick: 0 },
    medium: { react: 0.28, aim: 0.26, dodge: 0.42, sight: 0.7, range: 500, storm: 0.8, greed: 0.75, slide: 0.3, rest: 0.9, pace: 0.92, pick: 0.5 },
    hard: { react: 0.12, aim: 0.08, dodge: 0.86, sight: 1, range: 570, storm: 1, greed: 1, slide: 0.85, rest: 0.42, pace: 1, pick: 1 },
  };
  /** A computer's memory for one round. Temper makes two computers of the same skill behave differently. */
  const mind = (random) => ({ wait: 0.2 + random() * 0.6, mode: 'fight', gx: 0, gy: 0, target: null, clear: true, err: 0, fire: 0.6 + random() * 0.8, swirl: random() < 0.5 ? 1 : -1, temper: 0.8 + random() * 0.4, seen: new Map(), duck: 0, dx: 0, dy: 0 });

  /** Fills out = { x, y, throw, slide }. m is this penguin's mind(). */
  const think = (w, p, m, level, random, dt, out) => {
    const k = SKILL[level] || SKILL.medium; out.x = out.y = 0; out.throw = out.slide = false;
    if (p.state === 'cloud') return drift(w, p, m, k, random, dt, out);
    if (!R.up(p) || w.over) return;
    m.wait -= dt; m.fire -= dt; m.duck -= dt; if (m.wait <= 0) plan(w, p, m, k, random);
    // a snowball on its way here: step aside, or slide under it
    if (p.state === 'walk') for (const b of w.balls) {
      if (b.by === p.i) continue; if (!m.seen.has(b.id)) m.seen.set(b.id, random() < k.dodge); if (!m.seen.get(b.id)) continue;
      const v = len(b.vx, b.vy) || 1, ux = b.vx / v, uy = b.vy / v, along = (p.x - b.x) * ux + (p.y - b.y) * uy; if (along < 0 || along > 330) continue; const side = (p.x - b.x) * -uy + (p.y - b.y) * ux; if (Math.abs(side) > p.r + b.r + 14) continue;
      const s = side >= 0 ? 1 : -1; m.dx = -uy * s; m.dy = ux * s; m.duck = 0.22; if (along < 170 && p.slideRest <= 0 && random() < k.slide) out.slide = true; break;
    }
    if (m.seen.size > 40) m.seen.clear();
    const q = m.target != null ? w.penguins[m.target] : null, fight = q && R.up(q), d = fight ? len(q.x - p.x, q.y - p.y) : 0;
    let sx = m.gx - p.x, sy = m.gy - p.y; const far = len(sx, sy) || 1; sx /= far; sy /= far; if (far < 24) { sx = sy = 0; m.wait = Math.min(m.wait, 0.08); }
    if (m.duck > 0) { sx = m.dx; sy = m.dy; }
    else if (fight && m.mode !== 'home' && m.clear && m.fire <= 0 && d < k.range && (p.ammo > 0 || p.power?.type === 'rapid') && p.gap <= 0) {
      // take aim: the stick turns the penguin, and the throw follows its nose
      const lead = (d / T.speed) * (0.3 + 0.7 * k.pick), at = Math.atan2(q.y + q.vy * lead - p.y, q.x + q.vx * lead - p.x) + m.err; sx = Math.cos(at) * 0.55; sy = Math.sin(at) * 0.55;
      if (Math.abs(wrap(at - p.face)) < 0.1) { out.throw = true; m.fire = p.power?.type === 'rapid' ? 0.05 : (k.rest + random() * k.rest) * m.temper; m.err = (random() * 2 - 1) * k.aim; }
    }
    // around heaps and trees, not into them
    for (const b of w.blocks) { const bx = b.x - p.x, by = b.y - p.y, bd = len(bx, by) || 1; if (bd > b.r + p.r + 26) continue; const ahead = (sx * bx + sy * by) / bd; if (ahead < 0.2) continue; const s = sx * -by + sy * bx >= 0 ? 1 : -1; sx += (-by / bd) * s * 0.9; sy += (bx / bd) * s * 0.9; }
    const n = len(sx, sy); if (n > 1) { sx /= n; sy /= n; } out.x = sx * k.pace; out.y = sy * k.pace;
  };

  /** Now and then: where to go, and whom to throw at. */
  const plan = (w, p, m, k, random) => {
    m.wait = k.react * (0.7 + random() * 0.6); const z = w.zone, deep = R.calm(w, p.x, p.y), live = R.alive(w).filter((q) => q !== p);
    // whom: the nearest; a clever penguin also likes one that is nearly snowed in
    let best = null, low = 1e9; for (const q of live) { const s = len(q.x - p.x, q.y - p.y) - (T.warm - q.warm) * 110 * k.pick - (q.i === m.target ? 60 : 0); if (s < low) { low = s; best = q; } }
    m.target = best ? best.i : null; m.clear = !best || random() > k.sight || !R.blocked(w, p.x, p.y, best.x, best.y, T.ball + 4);
    // out of the blizzard first
    const edge = 30 + 90 * k.storm; if (deep < (z.f < 1 ? edge : -1) && (deep < 0 ? p.cold > (1 - k.storm) * 1.6 : random() < k.storm)) { m.mode = 'home'; m.gx = z.x + (random() - 0.5) * z.rx * 0.5; m.gy = z.y + (random() - 0.5) * z.ry * 0.5; return; }
    // a parcel nearby, in the calm, and nearer to me than to anybody else
    let gift = null, near = 520 * k.greed; for (const g of w.gifts) { const d = len(g.x - p.x, g.y - p.y); if (d > near || R.calm(w, g.x, g.y) < 10) continue; if (g.type === 'cocoa' && p.warm >= T.warm && k.pick > 0.4) continue; if (k.pick > 0.4 && live.some((q) => len(g.x - q.x, g.y - q.y) < d * 0.6)) continue; near = d; gift = g; }
    if (gift) { m.mode = 'gift'; m.gx = gift.x; m.gy = gift.y; return; }
    if (!best) { m.mode = 'fight'; m.gx = z.x; m.gy = z.y; return; }
    // keep a throwing distance and walk around the other; with empty hands, or nearly snowed in, further away
    m.mode = 'fight'; if (random() < 0.12) m.swirl = -m.swirl; const want = (p.ammo ? 290 + 100 * m.temper : 480) + (p.warm === 1 ? 90 * k.pick : 0), from = Math.atan2(p.y - best.y, p.x - best.x) + m.swirl * (m.clear ? 0.5 : 0.95);
    let gx = best.x + Math.cos(from) * want, gy = best.y + Math.sin(from) * want; gx = Math.max(-w.a + 50, Math.min(w.a - 50, gx)); gy = Math.max(-w.b + 50, Math.min(w.b - 50, gy));
    if (z.f < 1 && R.calm(w, gx, gy) < edge * k.storm) { gx += (z.x - gx) * 0.5; gy += (z.y - gy) * 0.5; } m.gx = gx; m.gy = gy;
  };

  /** A computer on a cloud: floats over somebody and lets go. */
  const drift = (w, p, m, k, random, dt, out) => {
    m.wait -= dt; if (m.wait <= 0) { m.wait = 0.5 + random(); const live = R.alive(w); m.target = live.length ? live[(p.i + Math.floor(random() * 2)) % live.length].i : null; }
    const q = m.target != null ? w.penguins[m.target] : null; if (!q || !R.up(q)) return; const lead = T.dropFall * k.pick, dx = q.x + q.vx * lead - p.x, dy = q.y + q.vy * lead - p.y, d = len(dx, dy) || 1;
    out.x = (dx / d) * Math.min(1, d / 90); out.y = (dy / d) * Math.min(1, d / 90); if (d < 34 + 40 * (1 - k.pick) && p.dropRest <= 0 && random() < 0.2) out.throw = true;
  };

  const api = { SKILL, mind, think };
  if (typeof module !== 'undefined') module.exports = api; else root.SnowAI = api;
})(typeof window === 'undefined' ? globalThis : window);
