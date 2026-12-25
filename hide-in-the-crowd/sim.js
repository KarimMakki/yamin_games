// node hide-in-the-crowd/sim.js groups|plans|skill [rounds] [which,ones]   Computer players play many rounds, to balance the points for 3 to 8 players. No screen needed.
const R = require('./rules.js'), { Player } = require('./ai.js'), { rng } = require('../shared/core.js');
/** One whole round. styles and levels are lists, one per player. */
exports.round = ({ players = 3, levels = [], styles = [], seed = 1, watch, ...rest }) => {
  const s = R.create({ players, seed, ...rest }), bots = Array.from({ length: players }, (_, i) => Object.assign(new Player({ level: levels[i] || 'medium', style: styles[i] || 'normal', random: rng(seed * 31 + i * 977 + 5) }), { seat: i }));
  while (!s.over) { const pub = R.publicView(s), inputs = bots.map((b, i) => ({ ...b.think(pub, R.phoneView(s, i), 1 / 60) })); R.step(s, inputs, 1 / 60); watch?.(s, bots, inputs); }
  return { s, bots, scores: bots.map((_, i) => R.score(s, i)) };
};
const mean = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1), f = (v, n = 2) => v.toFixed(n).padStart(6);
if (require.main === module) {
  const part = process.argv[2] || 'groups', N = +process.argv[3] || 16, names = ['easy', 'medium', 'hard'];
  if (part === 'groups') for (const players of (process.argv[4] || '3,4,5,6,8').split(',').map(Number)) {
    const all = [], stars = [0, 0], why = {}; let min = 0;
    for (let k = 0; k < N; k++) { const r = exports.round({ players, seed: k + 1, watch: (s) => s.news.forEach((n) => { if (n.type === 'star') stars[n.place < 0 ? 1 : 0]++; }) }); all.push(...r.scores.map((c, i) => ({ ...c, w: r.s.seats[i].wrong, alive: r.s.seats[i].alive, n: r.s.seats[i].catches.length }))); why[r.s.over.why] = (why[r.s.over.why] || 0) + 1; min += r.s.t / N; }
    console.log(`${players}: tasks ${f(mean(all.map((a) => a.tasks)))} hidden ${f(mean(all.map((a) => a.hidden)))} catches ${f(mean(all.map((a) => a.catches)))} wrong ${f(mean(all.map((a) => a.wrong)))} crumbs ${f(mean(all.map((a) => a.crumbs)))} = ${f(mean(all.map((a) => a.total)))}  survived ${f(mean(all.map((a) => +a.alive)))}  right catches ${f(all.reduce((a, b) => a + b.n, 0) / Math.max(1, all.reduce((a, b) => a + b.n + b.w, 0)))}  stars ${stars.join('+')}  length ${min.toFixed(0)} ${JSON.stringify(why)}`);
  }
  // one player with a plan against normal players: points a round, the others in brackets
  if (part === 'plans') for (const style of (process.argv[4] || 'normal,still,tasks,hunter,rash').split(',')) console.log(style.padEnd(8), [3, 5, 8].map((players) => { const mine = [], rest = []; for (let k = 0; k < N; k++) { const { scores } = exports.round({ players, seed: 500 + k, styles: [style] }); mine.push(scores[0].total); rest.push(...scores.slice(1).map((x) => x.total)); } return `${players}: ${f(mean(mine))} (${f(mean(rest)).trim()})`; }).join('   '));
  if (part === 'skill') for (const players of (process.argv[4] || '3,6').split(',').map(Number)) { const by = { easy: [], medium: [], hard: [] }; for (let k = 0; k < N * 3; k++) { const levels = Array.from({ length: players }, (_, i) => names[(i + k) % 3]), r = exports.round({ players, levels, seed: 900 + k }); r.scores.forEach((x, i) => by[levels[i]].push({ ...x, alive: +r.s.seats[i].alive, right: r.s.seats[i].catches.length, missed: r.s.seats[i].wrong })); } for (const n of names) console.log(players, n.padEnd(7), ['total', 'tasks', 'alive', 'right', 'missed'].map((w) => `${w} ${f(mean(by[n].map((x) => x[w])))}`).join('  ')); }
}
