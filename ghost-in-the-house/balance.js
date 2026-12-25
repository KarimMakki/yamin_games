// node ghost-in-the-house/balance.js [games per line, 60] [part of a label]   how fair is it? Computers play whole rounds against each other. Four processes at a time.
const { execFile } = require('child_process');
if (process.argv[2] === 'one') { const { many } = require('./sim.js'), [n, o, from] = JSON.parse(process.argv[3]); console.log(JSON.stringify(many(n, o, from))); return; }
/** Runs a list of { label, ...options } and resolves the same list with results. */
const run = async (n, list, from = 1) => { let i = 0; const out = []; const work = async () => { while (i < list.length) { const k = i++; out[k] = { ...list[k], ...(await new Promise((ok, no) => execFile(process.execPath, [__filename, 'one', JSON.stringify([n, list[k], from])], (e, text) => (e ? no(e) : ok(JSON.parse(text)))))) }; } }; await Promise.all([1, 2, 3, 4].map(work)); return out; };
module.exports = { run };
if (require.main === module) (async () => {
  const n = +process.argv[2] || 60, only = process.argv[3] || '', list = [];
  for (const level of ['medium', 'easy', 'hard']) for (const hunters of [3, 4, 5, 6, 7]) list.push({ label: `${level} against ${level}, ${hunters} hunters`, ghost: level, hunt: level, hunters });
  for (const hunters of [3, 7]) list.push({ label: `ghost that only hides, ${hunters} hunters`, hunters, shy: true });
  for (const l of ['easy', 'hard']) { list.push({ label: `${l} hunters, medium ghost, 4 hunters`, hunt: l, hunters: 4 }); list.push({ label: `medium hunters, ${l} ghost, 4 hunters`, ghost: l, hunters: 4 }); }
  for (const r of await run(n, list.filter((x) => x.label.includes(only)))) console.log(`${r.label.padEnd(40)} ghost wins ${String(Math.round(r.ghost * 100)).padStart(3)}%   ${Math.round(r.secs)} s   ${r.things.toFixed(1)} haunted   ${r.boo.toFixed(1)} scares   ${Math.round(r.lit)} s in light   ${r.phew.toFixed(1)} near misses`);
})();
