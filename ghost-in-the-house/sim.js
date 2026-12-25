/* Whole rounds without a browser, for test.js and balance.js. */
const R = require('./rules.js'), AI = require('./ai.js'), { rng } = require('../shared/core.js');
/** One round between computers. levels: one level for the ghost, and one for all hunters or a list. */
exports.round = ({ hunters, seed, ghost = 'medium', hunt = 'medium', energy, shy }) => {
  const random = rng(seed), s = R.create({ hunters, random, energy: energy || R.energyFor(hunters, hunters, Array.isArray(hunt) ? 'medium' : hunt) }), g = AI.ghost({ level: ghost, random, shy }), team = s.hunters.map((_, i) => AI.hunter({ level: Array.isArray(hunt) ? hunt[i % hunt.length] : hunt, random })), stats = { boo: 0, lit: 0, walls: 0, phew: 0 }, dt = 1 / 60; let pub = R.publicView(s), was = false;
  while (!s.over) {
    const a = g(pub, R.ghostPhone(s), dt), b = team.map((t, i) => t(pub, R.hunterPhone(s, i), dt)); R.step(s, a, b, dt); pub = R.publicView(s);
    for (const e of s.events) if (e.type === 'boo') stats.boo++; if (s.ghost.lights) stats.lit += dt; if (s.ghost.inside && !was) stats.walls++; was = s.ghost.inside;
  }
  stats.phew = s.phews.filter((p) => p.type === 'phew').length; return { s, ...s.over, ...stats };
};
/** Many rounds: how often the ghost wins, how, and how long it takes. */
exports.many = (n, o, from = 1) => {
  const t = { ghost: 0, haunted: 0, time: 0, secs: 0, things: 0, boo: 0, lit: 0, walls: 0, phew: 0 };
  for (let i = 0; i < n; i++) { const r = exports.round({ ...o, seed: from * 7919 + i * 104729 }); if (r.winner === 'ghost') { t.ghost++; t[r.why]++; } t.secs += r.s.time; t.things += r.s.haunted; for (const k of ['boo', 'lit', 'walls', 'phew']) t[k] += r[k]; }
  for (const k in t) t[k] /= n; return t;
};
