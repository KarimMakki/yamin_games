/* Firefly Jar's computer gnomes. They go where the fireflies are thickest and hold the lantern up, like anybody.
   Skill is how soon they hide it when the owl hoots, and what else they think of: mushrooms, sneaking up on a lit jar, the golden firefly. */
(function (root) {
  'use strict';
  const R = root.FireflyRules || require('./rules.js'), { T } = R, len = Math.hypot;
  const SKILL = {
    easy: { react: [0.9, 1.9], miss: 0.3, relight: 1.8, sight: 280, sneak: 0, items: 0, gold: false, guard: 0, plan: 0.9, stray: 0.4 },
    medium: { react: [0.35, 0.85], miss: 0.07, relight: 0.8, sight: 440, sneak: 0.12, items: 260, gold: false, guard: 0.4, plan: 0.5, stray: 0.12 },
    hard: { react: [0.12, 0.32], miss: 0, relight: 0.25, sight: 760, sneak: 0.4, items: 420, gold: true, guard: 1, plan: 0.3, stray: 0 },
  };
  /** What a gnome keeps in mind from one moment to the next. */
  const mind = (random = Math.random) => ({ plan: random() * 0.4, goal: null, mode: 'gather', heard: false, wait: 0, miss: false, dark: 0, prey: -1 });

  /** Decides for gnome s and writes it to out: { x, y, light }. */
  const think = (w, s, m, level, random, dt, out) => {
    const L = SKILL[level] || SKILL.medium, owl = w.owl, coming = owl.state === 'warn' || owl.state === 'dive';
    // the owl: hear it, and a moment later the lantern comes down
    if (coming && !m.heard) { m.heard = true; m.wait = L.react[0] + random() * (L.react[1] - L.react[0]); m.miss = random() < L.miss; } else if (!coming && m.heard) { m.heard = false; m.dark = Math.max(m.dark, L.relight * random()); }
    if (coming) m.wait -= dt; m.dark = Math.max(0, m.dark - dt);
    if ((m.plan -= dt) <= 0) {
      m.plan = L.plan * (0.7 + random() * 0.6); m.mode = 'gather'; m.goal = null; m.prey = -1; let best = 0;
      const prey = L.sneak && s.rest <= 0 && random() < L.sneak ? w.gnomes.filter((q) => q !== s && q.lit && q.safe <= 0.5 && q.jar >= 4 && len(q.x - s.x, q.y - s.y) < L.sight * 0.45).sort((a, b) => b.jar - a.jar)[0] : null;
      const gold = L.gold ? w.flies.find((f) => f.kind === 'gold' && len(f.x - s.x, f.y - s.y) < 380) : null, item = L.items ? w.items.find((q) => len(q.x - s.x, q.y - s.y) < L.items) : null;
      if (prey) { m.mode = 'sneak'; m.prey = prey.i; }
      else if (gold) { m.mode = 'gold'; m.goal = gold; }
      else if (item) { m.mode = 'item'; m.goal = item; }
      else if (random() < L.stray) m.goal = { x: (random() * 2 - 1) * T.HX * 0.8, y: (random() * 2 - 1) * T.HY * 0.8 };
      else for (const f of w.flies) { // where they are thickest, and not too far
        if (f.kind !== 'plain') continue; const d = len(f.x - s.x, f.y - s.y); if (d > L.sight) continue; let near = 0; for (const o of w.flies) if (len(o.x - f.x, o.y - f.y) < 150) near++;
        const v = (near + 1) / (d + 140); if (v > best) { best = v; m.goal = f; }
      }
      if (!m.goal && m.mode === 'gather') m.goal = { x: (random() * 2 - 1) * T.HX * 0.7, y: (random() * 2 - 1) * T.HY * 0.7 };
    }
    const prey = m.mode === 'sneak' ? w.gnomes[m.prey] : null, goal = prey && prey.lit && prey.safe <= 0.5 ? prey : prey ? (m.plan = 0, null) : m.goal;
    // somebody creeping up in the dark, and a full jar: the lantern goes down for a moment
    if (L.guard && s.lit && s.jar >= 2 && s.safe <= 0 && random() < L.guard * dt * 8 && w.gnomes.some((q) => q !== s && !q.lit && q.stun <= 0 && q.rest <= 0.3 && len(q.x - s.x, q.y - s.y) < 125 && (q.vx * (s.x - q.x) + q.vy * (s.y - q.y)) > 0)) m.dark = Math.max(m.dark, 0.7);
    let x = 0, y = 0; if (goal) { const dx = goal.x - s.x, dy = goal.y - s.y, d = len(dx, dy); if (d > 14) { x = dx / d; y = dy / d; } }
    // around a bush or the pond: if the next step is into it, go along it
    if ((x || y) && R.blocked(w, s.x + x * 40, s.y + y * 40)) { const side = (m.prey + s.i) % 2 ? 1 : -1; [x, y] = [x * 0.3 - y * side, y * 0.3 + x * side]; }
    out.x = x; out.y = y; out.light = !(coming && m.wait <= 0 && !m.miss) && m.dark <= 0 && m.mode !== 'sneak' && !(m.mode === 'gold' && goal && len(goal.x - s.x, goal.y - s.y) < T.goldFlee + 60) && !w.over;
    return out;
  };

  const api = { SKILL, mind, think };
  if (typeof module !== 'undefined') module.exports = api; else root.FireflyAI = api;
})(typeof window === 'undefined' ? globalThis : window);
