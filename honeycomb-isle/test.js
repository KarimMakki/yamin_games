// node honeycomb-isle/test.js          rules, edge cases, whole computer games, and proof that the three skills differ
// node honeycomb-isle/test.js duel hard medium 60     just a duel, for tuning
const assert = require('assert');
const R = require('./rules.js'), AI = require('./ai.js'), { rng } = require('../shared/core.js'), { playout, players } = require('../tools/playout.js');
const { map, sum, one, NONE, COST } = R, copy = (o) => JSON.parse(JSON.stringify(o));
const setup = (n = 4, options = {}, round = 0) => ({ players: players(n), level: 'medium', options: { target: 10, board: 'random', fox: 'classic', ...options }, round });
const bad = (s, a, why) => assert.throws(() => R.apply(s, a), Error, why || 'should be illegal: ' + JSON.stringify(a));
const wealth = (s) => { const t = s.bank.slice(); s.players.forEach((p) => p.res.forEach((n, r) => { t[r] += n; })); return t; };
let done = 0; const test = (name, fn) => { try { fn(); done++; } catch (e) { console.error('FAILED: ' + name); throw e; } };

/** A settled island with nothing built, for hand-made positions. Seat 0 is on turn. */
const blank = (n = 3, options) => { const s = R.create(setup(n, options), rng(5)); Object.assign(s, { phase: 'main', turn: 1, step: 2 * n }); return s; };
const give = (s, seat, hand) => { s.players[seat].res = hand; s.bank = R.add(s.bank, hand, -1); return s; };
/** Lays roads for a seat along corners: a path of n edges starting at v that avoids used corners. */
const lay = (s, seat, n, from) => {
  const go = (v, seen, path) => { if (path.length === n) return path; for (const e of map.verts[v].edges) { const w = map.edges[e].a === v ? map.edges[e].b : map.edges[e].a; if (seen.has(w) || s.roads[e] >= 0) continue; const p = go(w, new Set([...seen, w]), [...path, e]); if (p) return p; } return null; };
  const path = go(from, new Set([from]), []); path.forEach((e) => { s.roads[e] = seat; }); s.players[seat].roads -= n; s.players[seat].length = n; return path;
};
const corners = (path, from) => path.reduce((l, e) => { const v = l.at(-1); l.push(map.edges[e].a === v ? map.edges[e].b : map.edges[e].a); return l; }, [from]);

const rules = () => {
  test('geometry', () => {
    assert.deepEqual([map.hexes.length, map.verts.length, map.edges.length, map.coast.length], [19, 54, 72, 30]);
    assert.equal(map.harborAt.filter((h) => h >= 0).length, 18, 'nine harbors, two corners each');
    map.verts.forEach((v) => assert(v.hexes.length >= 1 && v.near.length >= 2 && v.near.length <= 3));
  });
  test('every island has the right pieces, and 6 and 8 never touch', () => {
    for (let i = 0; i < 40; i++) for (const board of ['random', 'balanced']) {
      if (board === 'balanced' && i > 5) continue;
      const s = R.create(setup(4, { board }), rng(i)), n = (l) => s.hexes.filter((h) => h.land === l).length;
      assert.deepEqual(['forest', 'meadow', 'field', 'pit', 'mountain', 'waste'].map(n), [4, 4, 4, 3, 3, 1]);
      assert.deepEqual(s.hexes.map((h) => h.n).filter(Boolean).sort((a, b) => a - b), [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]);
      assert.equal(s.hexes[s.fox].land, 'waste'); assert.equal(s.hexes[s.fox].n, 0); assert.equal(s.deck.length, 25);
      s.hexes.forEach((h, k) => { if ([6, 8].includes(h.n)) map.hexes[k].near.forEach((j) => assert(![6, 8].includes(s.hexes[j].n))); });
      assert.deepEqual(s.harbors.slice().sort(), [0, 1, 2, 3, 4, 'any', 'any', 'any', 'any']);
    }
    const mean = (board) => [1, 2, 3, 4, 5, 6].reduce((t, i) => t + R.unfairness(R.create(setup(4, { board }), rng(i))), 0) / 6;
    assert(mean('balanced') < 0.7 * mean('random'), 'balanced must be fairer');
  });
  test('setup order, second settlement pays, rematch rotates the start', () => {
    let s = R.create(setup(3, {}, 1), rng(2)); const seats = []; const r = rng(3);
    while (s.phase.startsWith('setup')) { if (s.phase === 'setup-town') seats.push(s.seat); const v = AI.think(s, s.seat, 'medium', r); s = R.apply(s, v); if (s.phase === 'setup-road') { const seat = s.seat, lands = map.verts[s.placed].hexes.filter((h) => s.hexes[h].land !== 'waste').length; assert.equal(sum(s.players[seat].res), seats.length > 3 ? lands : 0); assert.equal(R.roadSpots(s, seat).length, map.verts[s.placed].edges.length); } }
    assert.deepEqual(seats, [1, 2, 0, 0, 2, 1]); assert.equal(R.turn(s), 1); assert.equal(s.phase, 'spin'); assert.deepEqual(wealth(s), [19, 19, 19, 19, 19]);
  });
  test('settlements stay two edges apart and touch your road', () => {
    const s = give(blank(), 0, [5, 5, 5, 5, 5]); s.towns[20] = { p: 1, city: false };
    const near = map.verts[20].near[0]; bad(s, { type: 'town', v: near }); bad(s, { type: 'town', v: 20 });
    const far = map.verts.findIndex((_, v) => v !== 20 && !map.verts[20].near.includes(v)); bad(s, { type: 'town', v: far }, 'needs a road');
    s.roads[map.verts[far].edges[0]] = 0; assert.equal(R.apply(s, { type: 'town', v: far }).towns[far].p, 0);
  });
  test('building costs, pieces run out, cities give the settlement back', () => {
    const s = give(blank(), 0, [1, 1, 3, 1, 3]); const path = lay(s, 0, 2, 25), c = corners(path, 25);
    let t = R.apply(s, { type: 'town', v: c[2] }); assert.deepEqual(t.players[0].res, [0, 0, 2, 0, 3]); assert.equal(t.players[0].towns, 4);
    t = R.apply(t, { type: 'city', v: c[2] }); assert.deepEqual(t.players[0].res, NONE); assert.deepEqual([t.players[0].towns, t.players[0].cities], [5, 3]); assert.equal(R.points(t, 0), 2); assert.deepEqual(wealth(t), [19, 19, 19, 19, 19]);
    bad(t, { type: 'city', v: c[2] }); bad(t, { type: 'road', e: 0 });
    const u = copy(s); u.players[0].towns = 0; bad(u, { type: 'town', v: c[2] }); assert(/All 5/.test(R.blocked(u, 0, 'town').why));
    const w = give(blank(), 0, [0, 1, 0, 0, 0]); lay(w, 0, 1, 25); assert.deepEqual(R.blocked(w, 0, 'road').missing, [1, 0, 0, 0, 0]);
  });
  test('roads cannot pass another settlement', () => {
    const s = give(blank(), 0, [3, 3, 0, 0, 0]), path = lay(s, 0, 1, 25), end = corners(path, 25)[1];
    const on = map.verts[end].edges.find((e) => e !== path[0]); R.apply(s, { type: 'road', e: on });
    s.towns[end] = { p: 1, city: false }; bad(s, { type: 'road', e: on });
  });
  test('production: 1 for a settlement, 2 for a city, none under the Fox', () => {
    const s = blank(); s.phase = 'spin'; const h = s.hexes.findIndex((x) => x.n === 9), r = R.LAND[s.hexes[h].land];
    s.towns[map.hexes[h].verts[0]] = { p: 0, city: true }; s.towns[map.hexes[h].verts[2]] = { p: 2, city: false };
    const alone = copy(s); alone.hexes.forEach((x, i) => { if (i !== h && x.n === 9) x.n = 11; });
    let t = R.apply(alone, { type: 'spin', value: [4, 5] }); assert.deepEqual([t.players[0].res[r], t.players[2].res[r], t.bank[r]], [2, 1, 16]); assert.equal(t.phase, 'main');
    alone.fox = h; t = R.apply(alone, { type: 'spin', value: [4, 5] }); assert.equal(sum(t.players[0].res), 0);
    bad(s, { type: 'spin', value: [0, 5] }); bad(s, { type: 'spin', value: 9 }); bad(s, { type: 'end' });
  });
  test('collect: the result waits for the spinner, and only when there is something', () => {
    const s = blank(); s.phase = 'spin'; const h = s.hexes.findIndex((x) => x.n === 9), r = R.LAND[s.hexes[h].land]; s.towns[map.hexes[h].verts[0]] = { p: 1, city: false };
    let t = R.apply(s, { type: 'spin', value: [4, 5], hold: true }); assert.equal(t.phase, 'collect'); assert.equal(R.turn(t), 0); assert.equal(sum(t.players[1].res), 0); for (const a of [{ type: 'end' }, { type: 'buy' }, { type: 'spin', value: [1, 1] }]) bad(t, a);
    assert.deepEqual(AI.think(t, 0, 'hard', rng(1)), { type: 'collect' }); const now = R.apply(s, { type: 'spin', value: [4, 5] }); t = R.apply(t, { type: 'collect' }); assert.equal(t.players[1].res[r], 1); assert.deepEqual(t, now, 'waiting changes nothing about the result'); bad(t, { type: 'collect' });
    assert.equal(R.apply(s, { type: 'spin', value: [1, 1], hold: true }).phase, 'main', 'nothing to collect');
    give(s, 0, [9, 0, 0, 0, 0]); t = R.apply(s, { type: 'spin', value: [3, 4], hold: true }); assert.deepEqual([t.phase, t.queue], ['collect', []]); assert.deepEqual(R.apply(t, { type: 'collect' }).queue, [0]);
  });
  test('a mood is vague, and never looks at hidden cards', () => {
    let s = R.create(setup(4), rng(8)); const roll = rng(4); while (s.turn < 30) s = R.apply(s, AI.think(s, R.turn(s), 'hard', roll));
    const seen = new Set(), other = copy(s); other.players.forEach((p, i) => { if (i !== s.seat) { p.res = [0, 0, 0, 0, sum(p.res)]; p.cards = p.cards.map(() => 'point'); } });
    for (let g = 0; g < 5; g++) for (let w = 0; w < 5; w++) if (g !== w) for (const n of [1, 2, 3]) for (const o of R.others(s, s.seat)) { const m = AI.mood(s, o, 'hard', one(g, n), one(w)); seen.add(m); assert.equal(m, AI.mood(other, o, 'hard', one(g, n), one(w)), 'the mood gave a hand away'); }
    assert(seen.size >= 3 && [...seen].every((m) => ['keen', 'unsure', 'cool', 'wary'].includes(m)), [...seen].join());
  });
  test('an empty bank pays nobody, unless only one player is owed', () => {
    const s = blank(); s.phase = 'spin'; const h = s.hexes.findIndex((x) => x.n === 9), r = R.LAND[s.hexes[h].land]; s.hexes.forEach((x, i) => { if (i !== h && x.n === 9) x.n = 11; });
    s.bank[r] = 1; s.players[1].res[r] = 18; s.towns[map.hexes[h].verts[0]] = { p: 0, city: true };
    assert.equal(R.apply(s, { type: 'spin', value: [3, 6] }).players[0].res[r], 1, 'one player takes what is left');
    s.towns[map.hexes[h].verts[2]] = { p: 2, city: false }; const t = R.apply(s, { type: 'spin', value: [3, 6] });
    assert.equal(t.players[0].res[r] + t.players[2].res[r], 0); assert.deepEqual(R.harvestOf(s, 9).short, [r]);
  });
  test('a 7: discards in order, then the Fox steals', () => {
    let s = blank(); s.phase = 'spin'; give(s, 0, [2, 2, 2, 2, 1]); give(s, 1, [7, 0, 0, 0, 0]); give(s, 2, [0, 0, 8, 0, 0]);
    s.towns[map.hexes[4].verts[0]] = { p: 1, city: false }; if (s.fox === 4) s.fox = 0;
    s = R.apply(s, { type: 'spin', value: [3, 4] }); assert.deepEqual(s.queue, [0, 2]); assert.equal(R.turn(s), 0);
    bad(s, { type: 'discard', cards: [2, 0, 0, 0, 0] }); bad(s, { type: 'discard', cards: [4, 0, 0, 0, 0] });
    s = R.apply(s, { type: 'discard', cards: [1, 1, 1, 1, 0] }); assert.equal(R.turn(s), 2);
    s = R.apply(s, { type: 'discard', cards: [0, 0, 4, 0, 0] }); assert.equal(s.phase, 'fox'); assert.equal(R.turn(s), 0);
    bad(s, { type: 'fox', hex: s.fox, from: null }); bad(s, { type: 'fox', hex: 4, from: null }, 'must steal'); bad(s, { type: 'fox', hex: 4, from: 1, card: 3 }, 'that card is not there');
    s = R.apply(s, { type: 'fox', hex: 4, from: 1, card: 0 }); assert.equal(s.players[1].res[0], 6); assert.equal(s.fox, 4); assert.equal(s.phase, 'main'); assert.deepEqual(wealth(s), [19, 19, 19, 19, 19]);
  });
  test('the Friendly Fox leaves beginners alone', () => {
    const s = blank(3, { fox: 'friendly' }); s.phase = 'fox'; s.fox = 0; s.towns[map.hexes[9].verts[0]] = { p: 1, city: false }; give(s, 1, [2, 0, 0, 0, 0]);
    assert(!R.foxSpots(s, 0).includes(9)); assert.deepEqual(R.victims(s, 0, 9), []); bad(s, { type: 'fox', hex: 9, from: 1, card: 0 });
    s.towns[map.hexes[9].verts[0]].city = true; s.towns[map.hexes[9].verts[2]] = { p: 1, city: false }; assert(R.foxSpots(s, 0).includes(9)); assert.deepEqual(R.victims(s, 0, 9), [1]);
  });
  test('bank and harbor prices', () => {
    const s = give(blank(), 0, [8, 3, 0, 0, 0]);
    bad(s, { type: 'bank', give: one(0, 3), want: one(2) }); assert.deepEqual(R.apply(s, { type: 'bank', give: one(0, 8), want: [0, 0, 1, 0, 1] }).players[0].res, [0, 3, 1, 0, 1]);
    const any = s.harbors.indexOf('any'), two = s.harbors.indexOf(0), at = (h) => map.edges[map.harbors[h]].a;
    s.towns[at(any)] = { p: 0, city: false }; assert.deepEqual(R.prices(s, 0), [3, 3, 3, 3, 3]); R.apply(s, { type: 'bank', give: one(1, 3), want: one(2) });
    s.towns[at(two)] = { p: 0, city: false }; assert.deepEqual(R.prices(s, 0), [2, 3, 3, 3, 3]); assert.deepEqual(R.bankFor(s, 0, COST.card), { give: [6, 0, 0, 0, 0], want: [0, 0, 1, 1, 1] });
    bad(s, { type: 'bank', give: one(0, 2), want: one(0) }); s.bank[2] = 0; bad(s, { type: 'bank', give: one(0, 2), want: one(2) });
  });
  test('trading with players', () => {
    const s = blank(4); give(s, 0, [2, 0, 0, 0, 0]); give(s, 1, [0, 1, 0, 0, 0]); give(s, 2, [0, 1, 0, 0, 0]); give(s, 3, [0, 0, 1, 0, 0]);
    const offer = { type: 'offer', give: one(0), want: one(1), ask: [1, 2, 3] };
    bad(s, { ...offer, give: NONE }, 'no gifts'); bad(s, { ...offer, want: one(0) }, 'nothing for itself'); bad(s, { ...offer, give: one(4) }); bad(s, { ...offer, ask: [0] });
    let t = R.apply(s, offer); assert.equal(R.turn(t), 1); t = R.apply(t, { type: 'answer', yes: true }); t = R.apply(t, { type: 'answer', yes: true }); bad(t, { type: 'answer', yes: true }, 'has no clay');
    t = R.apply(t, { type: 'answer', yes: false }); assert.equal(t.phase, 'choose'); assert.equal(R.turn(t), 0); bad(t, { type: 'deal', seat: 3 });
    assert.deepEqual(R.apply(t, { type: 'cancel' }).players[0].res, [2, 0, 0, 0, 0]); t = R.apply(t, { type: 'deal', seat: 2 }); assert.deepEqual([t.players[0].res, t.players[2].res], [[1, 1, 0, 0, 0], [1, 0, 0, 0, 0]]);
    // one yes settles it, no yes ends it
    t = R.apply(s, offer); for (const yes of [false, true, false]) t = R.apply(t, { type: 'answer', yes }); assert.equal(t.phase, 'main'); assert.deepEqual(t.players[0].res, [1, 1, 0, 0, 0]);
    t = R.apply(s, offer); for (let i = 0; i < 3; i++) t = R.apply(t, { type: 'answer', yes: false }); assert.equal(t.phase, 'main'); assert.equal(t.offer, null);
    // a counteroffer
    t = R.apply(s, offer); t = R.apply(t, { type: 'answer', yes: false, give: one(0, 2), want: one(1) }); for (let i = 0; i < 2; i++) t = R.apply(t, { type: 'answer', yes: false });
    assert.equal(t.phase, 'choose'); t = R.apply(t, { type: 'deal', seat: 1 }); assert.deepEqual(t.players[1].res, [2, 0, 0, 0, 0]);
    // answers that come along with the offer
    t = R.apply(s, { ...offer, ask: [], said: [{ seat: 1, yes: true }, { seat: 3, yes: false }] }); assert.deepEqual([t.phase, t.offer.aloud], ['choose', [2]]); assert.deepEqual(R.apply(t, { type: 'deal', seat: 1 }).players[1].res, [1, 0, 0, 0, 0]);
    bad(s, { ...offer, ask: [], said: [{ seat: 3, yes: true }] }, 'has no clay'); bad(s, { ...offer, ask: [1], said: [{ seat: 1, yes: false }] }, 'asked twice'); bad(s, { ...offer, ask: [], said: [{ seat: 0, yes: true }] });
    // friends on the same sofa agree out loud
    t = R.apply(s, { ...offer, ask: [] }); assert.equal(t.phase, 'choose'); bad(t, { type: 'deal', seat: 3 }, 'said yes without the card'); assert.deepEqual(R.apply(t, { type: 'deal', seat: 1 }).players[0].res, [1, 1, 0, 0, 0]);
  });
  test('growth cards: one per turn, never a fresh one', () => {
    const s = give(blank(), 0, [0, 0, 2, 2, 2]); s.deck = ['ranger', 'harvest']; let t = R.apply(s, { type: 'buy' }); assert.deepEqual(t.players[0].cards, ['harvest']); bad(t, { type: 'play', card: 'harvest', cards: [2, 0, 0, 0, 0] });
    t = R.apply(t, { type: 'buy' }); bad(t, { type: 'buy' }); assert(/No growth cards/.test(R.blocked(t, 0, 'card').why));
    for (let i = 0; i < 3; i++) { t = R.apply(t, { type: 'end' }); if (i < 2) { t = copy(t); t.phase = 'main'; } }
    assert.equal(t.phase, 'spin'); const u = R.apply(t, { type: 'play', card: 'ranger' }); assert.equal(u.phase, 'fox'); assert.equal(R.apply(u, { type: 'fox', hex: R.foxSpots(u, 0)[0], from: null }).phase, 'spin', 'before the spin, back to the spin');
    t = R.apply(t, { type: 'play', card: 'harvest', cards: [1, 1, 0, 0, 0] }); assert.deepEqual(t.players[0].res, [1, 1, 0, 0, 0]); bad(t, { type: 'play', card: 'ranger' }, 'one per turn');
    // a second copy bought this turn does not block the old one
    const v = blank(); v.players[0].cards = ['ranger', 'ranger']; v.players[0].fresh = ['ranger']; assert.equal(R.cardBlocked(v, 0, 'ranger'), '');
  });
  test('monopoly, free roads, most Rangers', () => {
    const s = blank(); give(s, 1, [3, 1, 0, 0, 0]); give(s, 2, [2, 0, 0, 0, 0]); s.players[0].cards = ['monopoly', 'roads', 'ranger'];
    let t = R.apply(s, { type: 'play', card: 'monopoly', res: 0 }); assert.deepEqual(t.players.map((p) => p.res[0]), [5, 0, 0]);
    lay(s, 0, 1, 25); t = R.apply(s, { type: 'play', card: 'roads' }); assert.equal(t.phase, 'free'); for (let i = 0; i < 2; i++) t = R.apply(t, { type: 'road', e: R.roadSpots(t, 0)[0] }); assert.equal(t.phase, 'main'); assert.equal(sum(t.players[0].res), 0);
    const last = copy(s); last.players[0].roads = 1; t = R.apply(last, { type: 'play', card: 'roads' }); assert.equal(R.apply(t, { type: 'road', e: R.roadSpots(t, 0)[0] }).phase, 'main', 'only one road left');
    s.players[0].rangers = 2; s.players[1].rangers = 3; s.guard = 1; assert.equal(R.apply(s, { type: 'play', card: 'ranger' }).guard, 1, 'a tie changes nothing'); s.players[0].rangers = 3; assert.equal(R.apply(s, { type: 'play', card: 'ranger' }).guard, 0);
  });
  test('longest road: five, ties, and a road cut in two', () => {
    const s = give(blank(), 0, [1, 1, 0, 0, 0]), path = lay(s, 0, 4, 25); let next = map.verts[corners(path, 25)[4]].edges.find((e) => s.roads[e] < 0 && !corners(path, 25).includes(map.edges[e].a === corners(path, 25)[4] ? map.edges[e].b : map.edges[e].a));
    let t = R.apply(s, { type: 'road', e: next }); assert.equal(t.players[0].length, 5); assert.equal(t.longest, 0); assert.equal(R.points(t, 0), 2);
    // seat 1 reaches five too: the holder keeps it. Then seat 1 settles in the middle of the first road.
    const c = corners(path, 25); t = copy(t); t.seat = 1; give(t, 1, [1, 1, 1, 1, 0]); const free = map.verts[c[2]].edges.find((e) => t.roads[e] < 0); t.roads[free] = 1;
    const cut = R.apply(t, { type: 'town', v: c[2] }); assert(cut.players[0].length < 5); assert.equal(cut.longest, -1, 'nobody has five now');
    const loop = blank(); map.hexes[9].edges.forEach((e) => { loop.roads[e] = 0; }); assert.equal(R.longestPath(loop, 0).length, 6, 'a ring counts whole');
    const tie = copy(cut); // two others tie at six after a cut: nobody
    tie.roads = tie.roads.map(() => -1); tie.towns = tie.towns.map(() => null); tie.phase = 'setup-town'; tie.turn = 0; tie.longest = 0; map.hexes[0].edges.forEach((e) => { tie.roads[e] = 1; }); map.hexes[18].edges.forEach((e) => { tie.roads[e] = 2; }); tie.step = 0;
    assert.equal(R.apply(tie, { type: 'town', v: 25 }).longest, -1);
  });
  test('winning happens on your own turn, secret points included', () => {
    const s = blank(3, { target: 8 }); s.players[1].cards = Array(5).fill('point'); s.guard = 1; s.towns[25] = { p: 1, city: false };
    assert.equal(R.turn(s), 0); let t = R.apply(s, { type: 'end' }); assert.equal(R.turn(t), null); assert.equal(t.winner, 1); bad(t, { type: 'end' });
    s.players[1].cards.pop(); t = R.apply(s, { type: 'end' }); assert.equal(R.turn(t), 1);
  });
  test('nothing slips past the rules', () => { const s = blank(); for (const a of [null, {}, { type: 'x' }, { type: 'constructor' }, { type: 'town', v: 99 }, { type: 'town', v: 1.5 }, { type: 'road' }, { type: 'play', card: 'x' }, { type: 'bank' }, { type: 'offer' }, { type: 'deal', seat: 1 }, { type: 'answer', yes: true }]) bad(s, a); });
};

/** One game between computers; a list of skills, one per seat. */
const game = (levels, seed, options) => {
  let s = R.create(setup(levels.length, options, seed), rng(seed)), n = 0, offers = 0; const roll = rng(seed + 9999);
  for (let seat; (seat = R.turn(s)) != null; ) { const a = AI.think(s, seat, levels[seat], roll); if (a.type === 'offer') offers++; s = R.apply(s, a); assert(++n < 6000, 'a computer game did not end, seed ' + seed); }
  return { s, n, offers };
};
const duel = (a, b, games, seed = 0) => {
  const won = { [a]: 0, [b]: 0 }; let turns = 0, offers = 0; const t = Date.now();
  for (let g = 0; g < games; g++) { const lv = g % 2 ? [a, b, a, b] : [b, a, b, a], r = game(lv, seed + g); won[lv[r.s.winner]]++; turns += r.s.turn; offers += r.offers; }
  console.log(`    ${a} ${won[a]} : ${won[b]} ${b}   (${(turns / games).toFixed(0)} turns, ${(offers / games).toFixed(0)} offers, ${((Date.now() - t) / games).toFixed(0)} ms per game)`);
  return won[a] / games;
};
module.exports = { game, duel, setup, blank, give, lay };

if (require.main === module) (async () => {
  const [, , mode, a, b, n, extra] = process.argv;
  if (mode === 'duel') { if (extra) AI.MINDS.x = { ...AI.MINDS.hard, ...JSON.parse(extra) }; duel(a, b, Number(n) || 60, 1000); return; }
  rules(); console.log(`ok  ${done} rule tests`);
  if (mode === 'rules') return;
  let seed = 0;
  for (const n of [3, 4]) for (const level of ['easy', 'medium', 'hard']) for (const options of [{ target: 8, board: 'balanced', fox: 'friendly' }, { target: 12 }]) {
    const roll = rng(++seed); await playout({ rules: R, setup: setup(n, options, seed), seed, choose: (s, seat) => AI.think(s, seat, level, roll),
      check: (s) => { assert.deepEqual(wealth(s), [19, 19, 19, 19, 19], 'cards appeared or vanished'); s.players.forEach((p, i) => { assert(p.res.every((x) => x >= 0)); assert.equal(p.towns + s.towns.filter((t) => t?.p === i && !t.city).length, 5); assert.equal(p.cities + s.towns.filter((t) => t?.p === i && t.city).length, 4); assert.equal(p.roads + s.roads.filter((r) => r === i).length, 15); }); } });
  }
  console.log(`ok  ${seed} complete computer games: 3 and 4 players, every skill and option`);
  assert(duel('hard', 'medium', 100) > 0.58, 'hard should beat medium'); assert(duel('medium', 'easy', 60) > 0.7, 'medium should beat easy');
  console.log('ok  hard beats medium, medium beats easy');
})().catch((e) => { console.error(e); process.exit(1); });
