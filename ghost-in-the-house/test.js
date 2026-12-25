// node ghost-in-the-house/test.js   the rules, secrecy, fairness and the three skills, without a browser. The real screens are tested by play-test.js.
const assert = require('assert'), R = require('./rules.js'), AI = require('./ai.js'), { rng } = require('../shared/core.js'), { run } = require('./balance.js');
const DT = 1 / 60, REST = { x: 0, y: 0 }, fresh = (hunters = 3, seed = 1) => { const s = R.create({ hunters, random: rng(seed), energy: 100 }); s.time = R.HEAD + 0.01; return s; };
const put = (o, x, y, more = {}) => Object.assign(o, { x, y, vx: 0, vy: 0 }, more), away = (s) => s.hunters.forEach((h, i) => put(h, 60 + i * 60, 200, { dir: -Math.PI / 2 }));
const go = (s, secs, ghost = REST, hunters = []) => { const all = []; for (let i = 0; i < Math.round(secs * 60) && !s.over; i++) { R.step(s, typeof ghost === 'function' ? ghost(s) : ghost, s.hunters.map((_, k) => hunters[k] || REST), DT); all.push(...s.events); } return all; };
const near = (a, b, d, why) => assert(Math.abs(a - b) <= d, `${why}: ${a} is not ${b}`);

/* the house: hunters can walk to every object, and nobody starts inside something */
{ const nav = AI.nav(); for (const t of R.THINGS) for (const [x, y] of R.START) { const far = nav.walk.distance(x, y, t.x, t.y); assert(far < 2500, `${t.id} can be reached on foot`); } for (const [x, y] of R.START) assert(!R.inWall(x, y, R.HUNTER.r));
  for (const d of R.DOORS) { assert(!R.inWall(d.x, d.y, R.HUNTER.r), 'a door is wide enough'); for (const t of R.THINGS) assert(Math.hypot(t.x - d.x, t.y - d.y) > t.r + 40, `${t.id} blocks a door`); } }

/* walls stop the ghost, unless it holds the button and has the energy */
{ const s = fresh(); away(s); put(s.ghost, 450, 400); go(s, 1.5, { x: 0, y: -1 }); assert(s.ghost.y < 300, 'the door above is open');
  put(s.ghost, 350, 400); go(s, 2, { x: 0, y: -1 }); near(s.ghost.y, 260 + R.T + R.GHOST.r, 1, 'a wall stops it'); assert.equal(s.ghost.energy, 100);
  go(s, 1, { x: 0, y: -1, walls: true }); assert(s.ghost.y < 230, 'through it goes'); assert(s.ghost.energy < 98 && s.ghost.energy > 88, 'for some energy'); assert(!s.ghost.inside);
  s.ghost.energy = 8; put(s.ghost, 350, 400); go(s, 2, { x: 0, y: -1, walls: true }); assert(s.ghost.y > 270, 'too tired'); assert.equal(s.ghost.energy, 8);
  s.ghost.energy = 100; put(s.ghost, 350, 262); go(s, 0.2, { x: 0, y: 0, walls: true }); assert(s.ghost.inside); go(s, 0.1); assert(!R.inWall(s.ghost.x, s.ghost.y, R.GHOST.r - 1), 'letting go inside a wall puts it back in a room');
  put(s.ghost, 350, 262); go(s, 60, { x: 0, y: 0, walls: true }); assert(s.ghost.energy >= 8 && !s.over, 'walls never take the last bit'); put(s.ghost, 30, 30); go(s, 3, { x: -1, y: -1, walls: true }); assert(s.ghost.x > 0 && s.ghost.y > 0, 'it cannot leave the house'); }

/* light */
{ const lit = (n) => { const s = fresh(3); away(s); put(s.ghost, 500, 400); for (let i = 0; i < n; i++) put(s.hunters[i], 400, 350 + i * 50, { dir: Math.atan2(50 - i * 50, 100) }); go(s, 1, REST, Array.from({ length: n }, () => ({ x: 0, y: 0, light: true }))); return 100 - s.ghost.energy; };
  const [one, two, three] = [lit(1), lit(2), lit(3)]; near(one, R.LIGHT.drain, 0.3, 'one light'); assert(two > 2.3 * one && three > 1.4 * two, `several lights are much faster: ${one} ${two} ${three}`);
  const s = fresh(); away(s); put(s.ghost, 200, 330); put(s.hunters[0], 330, 330, { dir: Math.PI }); go(s, 1, REST, [{ x: 0, y: 0, light: true }]); assert.equal(s.ghost.energy, 100, 'light stops at a wall'); assert.equal(R.publicView(s).ghost, null);
  put(s.ghost, 430, 330); s.hunters[0].dir = 0; let p = null; go(s, 0.3, REST, [{ x: 0, y: 0, light: true }]); p = R.publicView(s); assert(p.ghost && p.ghost.x === s.ghost.x && p.hunters[0].hit); s.hunters[0].dir = Math.PI; go(s, 1, REST, [{ x: 0, y: 0, light: true }]); assert.equal(R.publicView(s).ghost, null, 'out of the light, out of sight');
  const b = fresh(); away(b); put(b.ghost, 1100, 700); const ev = go(b, R.LIGHT.on + 0.2, REST, [{ x: 0, y: 0, light: true }]); assert(ev.some((e) => e.type === 'flat')); assert(!b.hunters[0].light); go(b, 1, REST, [{ x: 0, y: 0, light: true }]); assert(!b.hunters[0].light, 'an empty battery needs a moment'); go(b, R.LIGHT.fill); near(b.hunters[0].battery, 1, 0.01, 'full again'); }

/* a small tilt turns on the spot */
{ const s = fresh(); away(s); put(s.hunters[0], 500, 400, { dir: 0 }); go(s, 0.6, REST, [{ x: 0, y: 0.2 }]); near(s.hunters[0].dir, Math.PI / 2, 0.05, 'turned'); near(s.hunters[0].y, 400, 0.5, 'did not walk'); go(s, 1, REST, [{ x: 0, y: 1 }]); assert(s.hunters[0].y > 490); }

/* boo */
{ const s = fresh(); away(s); put(s.ghost, 500, 400); put(s.hunters[0], 560, 400, { dir: Math.PI }); put(s.hunters[1], 500, 230); let ev = go(s, 0.02, { ...REST, boo: true }, [{ x: 0, y: 0, light: true }]); assert.deepEqual(ev.filter((e) => e.type === 'boo').map((e) => e.who), [[0]], 'only who can be seen'); assert(s.hunters[0].drop > 3 && R.publicView(s).ghost);
  go(s, 2, REST, [{ x: 0, y: 0, light: true }]); assert(!s.hunters[0].light, 'the flashlight is on the floor'); go(s, 2, REST, [{ x: 0, y: 0, light: true }]); assert(s.hunters[0].light, 'and picked up'); ev = go(s, 0.1, { ...REST, boo: true }); assert(!ev.some((e) => e.type === 'boo'), 'it has to rest'); }

/* haunting, and the three ways a round ends */
{ const s = fresh(); away(s); put(s.ghost, 455, 120); let ev = go(s, 1.5, { ...REST, haunt: true }); assert.equal(ev[0].type, 'stir', 'it shows from the first moment'); const part = s.things[1].part; assert(part > 0.3); go(s, 1); assert(s.things[1].part < part && s.things[1].part > 0, 'fades slowly'); s.ghost.energy = 50; ev = go(s, 5, { ...REST, haunt: true }); assert(ev.some((e) => e.type === 'haunt') && s.haunted === 1); near(s.ghost.energy, 55, 0.01, 'a little energy back'); const x = s.ghost.x; go(s, 0.2, { x: 1, y: 0, haunt: true }); assert(s.ghost.x > x, 'nothing left to haunt here, so it moves');
  s.haunted = 4; put(s.ghost, 612, 370); go(s, 5, { ...REST, haunt: true }); assert.deepEqual(s.over, { winner: 'ghost', why: 'haunted' });
  const t = fresh(); away(t); put(t.ghost, 1100, 700); t.time = R.TIME - 0.5; go(t, 1); assert.deepEqual(t.over, { winner: 'ghost', why: 'time' }); const u = fresh(); away(u); put(u.ghost, 500, 400); put(u.hunters[0], 420, 400, { dir: 0 }); u.ghost.energy = 3; go(u, 2, REST, [{ x: 0, y: 0, light: true }]); assert.deepEqual(u.over, { winner: 'hunters', why: 'light' }); }

/* eyes shut: hunters stand still, and their phones stay dark */
{ const s = R.create({ hunters: 3, random: rng(3) }); put(s.ghost, 560, 400); go(s, 2, REST, [{ x: 1, y: 0, light: true }]); near(s.hunters[0].x, R.START[0][0], 6, 'waits'); assert(!s.hunters[0].light); assert.equal(R.hunterPhone(s, 0).glow, 0); }

/* SECRETS. Move a hidden ghost anywhere, change its energy, let it float through a wall: what the TV gets stays exactly the same. */
{ let checks = 0; for (let seed = 1; seed <= 6; seed++) {
  const random = rng(seed), s = R.create({ hunters: 5, random }), g = AI.ghost({ random }), team = s.hunters.map(() => AI.hunter({ random })); let pub = R.publicView(s), n = 0;
  while (!s.over && s.time < 70) {
    const a = g(pub, R.ghostPhone(s), DT), b = team.map((t, i) => ({ ...t(pub, R.hunterPhone(s, i), DT) })), test = n++ % 25 === 0 && !pub.ghost && !s.things.some((t) => t.busy), copy = test && JSON.parse(JSON.stringify(s)); R.step(s, { ...a, haunt: a.haunt && !test, boo: a.boo && !test }, b, DT); pub = R.publicView(s);
    if (copy && !pub.ghost) { for (let k = 0; k < 6; k++) { const other = JSON.parse(JSON.stringify(copy)); put(other.ghost, 30 + random() * 1140, 30 + random() * 740, { energy: other.ghost.full * (0.2 + random() * 0.8), boo: 0 }); R.step(other, { x: random() * 2 - 1, y: random() * 2 - 1, walls: random() < 0.5 }, b, DT); if (other.ghost.lights) continue; assert.deepEqual(R.publicView(other), pub, 'the TV learns something about a hidden ghost'); checks++; } }
    if (!pub.ghost) assert(!JSON.stringify(pub).includes(`"x":${s.ghost.x}`)); if (pub.ghost) assert(s.ghost.lights || s.time - s.seen.at < 0.76);
  } } assert(checks > 300, 'enough moments checked: ' + checks); console.log(`secrets: ${checks} hidden ghosts moved around, the TV never noticed`); }
/* and the computer hunters see no more than that: nothing in ai.js ever touches the state */
{ const code = require('fs').readFileSync(__dirname + '/ai.js', 'utf8'), game = require('fs').readFileSync(__dirname + '/game.js', 'utf8'); assert(!/\.seen\b|\.track\b|state\.|R\.create|R\.step|hunterPhone|ghostPhone/.test(code)); assert(/minds\[i\]\(pub, R\.hunterPhone\(s, i\), dt\)/.test(game)); assert.deepEqual(Object.keys(R.hunterPhone(fresh(), 0)).sort(), ['glow', 'me']); }

/* the phone moves its own ghost with the same rules: with the same thumbs it ends up in exactly the same place */
{ const random = rng(9), s = fresh(); away(s); put(s.ghost, 500, 400); const mine = { ...s.ghost, energy: 1, full: 1 }; let input = REST; for (let i = 0; i < 1500; i++) { if (i % 40 === 0) { const a = random() * 6.28; input = { x: Math.cos(a), y: Math.sin(a), walls: random() < 0.3 }; } R.step(s, input, [REST, REST, REST], DT); s.ghost.energy = 100; R.moveGhost(mine, input, DT); near(mine.x, s.ghost.x, 0.001, 'x'); near(mine.y, s.ghost.y, 0.001, 'y'); } }

/* fairness for every group, and three skills that differ */
(async () => {
  const quick = 36, list = [...[3, 4, 5, 6, 7].map((hunters) => ({ label: `${hunters} hunters`, hunters })), { label: 'only hiding', hunters: 4, shy: true }, { label: 'easy hunters', hunt: 'easy', hunters: 3, energy: 285 }, { label: 'hard hunters', hunt: 'hard', hunters: 3, energy: 285 }, { label: 'easy ghost', ghost: 'easy', hunters: 4 }, { label: 'hard ghost', ghost: 'hard', hunters: 4 }];
  const got = await run(quick, list, 5), of = Object.fromEntries(got.map((r) => [r.label, r])); for (const r of got) console.log(`${r.label.padEnd(14)} ghost wins ${Math.round(r.ghost * 100)}%, ${Math.round(r.secs)} s, ${r.phew.toFixed(1)} near misses`);
  for (const n of [3, 4, 5, 6, 7]) assert(of[`${n} hunters`].ghost > 0.25 && of[`${n} hunters`].ghost < 0.75, `${n} hunters is not fair`); assert(of['only hiding'].ghost < 0.3, 'hiding must not be the best plan');
  const m = of['3 hunters'].ghost; assert(of['easy hunters'].ghost > m && m > of['hard hunters'].ghost, 'hunters: hard beats medium beats easy'); const four = of['4 hunters'].ghost; assert(of['hard ghost'].ghost > four && four > of['easy ghost'].ghost, 'ghosts: hard beats medium beats easy'); assert(got.every((r) => r.phew >= 0) && of['5 hunters'].phew > 1); console.log('ok');
})().catch((e) => { console.error(e); process.exit(1); });
