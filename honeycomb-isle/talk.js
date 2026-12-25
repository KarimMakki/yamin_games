/* Honeycomb Isle, the words: what each choice does, what things are, what just happened. Nothing here may use a hidden card
   of anyone but `viewer`. */
(function () {
  'use strict';
  const R = IsleRules, A = IsleArt, { map, sum, one, add, has, COST, RES, pips } = R, { hexes: H, verts: V, edges: E } = map;
  let match;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const mini = (r, n) => `<span class="mini" role="img" aria-label="${n ? n + ' ' : ''}${RES[r]}">${A.icon(r)}${n || ''}</span>`;
  const bundle = (cards) => cards.map((n, r) => (n ? mini(r, n) : '')).join(' ');
  const words = (cards) => cards.flatMap((n, r) => (n ? [`${n} ${RES[r]}`] : [])).join(', ') || 'nothing';
  const list = (l, and = 'and') => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${and} ${l.at(-1)}`);
  const name = (seat) => match.players[seat].name, isYou = (seat) => { const l = match.locals(); return l.length === 1 && l[0] === seat; };
  const who = (seat) => (isYou(seat) ? 'You' : `<b>${esc(name(seat))}</b>`), whom = (seat) => (isYou(seat) ? 'you' : `<b>${esc(name(seat))}</b>`), verb = (seat, you, they) => (isYou(seat) ? you : they);
  const LAND = { forest: 'Forest', pit: 'Clay pit', field: 'Wheat field', meadow: 'Meadow', mountain: 'Mountain', waste: 'Wasteland' };
  const LABEL = { road: 'Road', town: 'Settlement', city: 'City', card: 'Growth card' }, A_ = { road: 'a road', town: 'a settlement', city: 'a city', card: 'a growth card' };
  const landRes = (s, h) => R.LAND[s.hexes[h].land], often = (n) => `${n} in 36 spins`;
  const dots = (n) => `<span class="dots${pips(n) === 5 ? ' hot' : ''}" aria-hidden="true">${'<i></i>'.repeat(pips(n))}</span>`;

  /* ---------- places ---------- */
  const grows = (s, v) => V[v].hexes.filter((h) => s.hexes[h].n).map((h) => ({ h, r: landRes(s, h), n: s.hexes[h].n }));
  const chance = (g) => sum([...new Set(g.map((x) => x.n))].map(pips));
  const harborOf = (s, v) => { const b = map.harborAt[v]; return b < 0 ? null : s.harbors[b]; };
  const harborText = (t) => (t === 'any' ? '3 equal cards for any 1' : `2 ${RES[t]} for any 1`);
  /** The lands a corner touches, as chips with their number and its dots. */
  const chips = (s, v) => { const t = harborOf(s, v), g = grows(s, v); return `<span class="touches">${g.map((x) => `<span class="touch">${A.icon(x.r)}<b class="${pips(x.n) === 5 ? 'hot' : ''}">${x.n}</b>${dots(x.n)}</span>`).join('')}${t == null ? '' : `<span class="touch sea">${t === 'any' ? '<b>3:1</b>' : `${A.icon(t)}<b>2:1</b>`}</span>`}${g.length || t != null ? '' : '<span class="touch">Nothing grows here</span>'}</span>`; };
  const cornerLabel = (s, v) => { const t = harborOf(s, v); return `${grows(s, v).map((x) => `${RES[x.r]} on ${x.n}`).join(', ') || 'nothing grows here'}${t != null ? `, harbor: ${harborText(t)}` : ''}`; };
  const earns = (s, seat) => { const e = new Set(); s.towns.forEach((t, v) => { if (t?.p === seat) grows(s, v).forEach((x) => e.add(x.r)); }); return e; };
  const corner = (s, v, seat, what) => {
    const g = grows(s, v), numbers = [...new Set(g.map((x) => x.n))].sort((a, b) => a - b), t = harborOf(s, v), have = earns(s, seat), fresh = [...new Set(g.map((x) => x.r))].filter((r) => !have.has(r));
    if (!g.length) return t == null ? 'Nothing grows here.' : `Nothing grows here, but the harbor swaps ${harborText(t)}.`;
    const pay = `on ${list(numbers, 'or')}: ${chance(g)} of 36 spins`;
    if (what === 'city') return `2 cards instead of 1 ${pay}. Also +1 point.`;
    if (s.phase === 'setup-town' && s.step >= s.players.length) return `Pays ${pay}. You start with ${list(g.map((x) => RES[x.r]))}.`;
    return `Pays ${pay}.${t != null ? ` The harbor swaps ${harborText(t)}.` : fresh.length && have.size ? ` Your first ${list(fresh.map((r) => RES[r]))}.` : ''}`;
  };
  const free = (s, v) => !s.towns[v] && V[v].near.every((n) => !s.towns[n]);
  const spot = (s, v) => { const g = grows(s, v); return g.length ? list(g.map((x) => `${RES[x.r]} ${x.n}`)) : harborOf(s, v) != null ? 'a harbor' : 'bare land'; };
  const path = (s, e, seat) => {
    const next = { ...s, roads: s.roads.slice() }; next.roads[e] = seat; const len = R.longestPath(next, seat).length, best = s.longest < 0 ? 4 : s.players[s.longest].length;
    if (len > best && s.longest !== seat) return `Makes your road ${len} long and takes the Longest road: 2 points!`;
    const mine = (v) => s.towns[v]?.p === seat || V[v].edges.some((x) => s.roads[x] === seat), ends = [E[e].a, E[e].b].filter((v) => !mine(v)), here = ends.find((v) => free(s, v));
    if (here != null) return `Reaches a free corner: ${spot(s, here)}.`;
    const on = ends.filter((v) => !s.towns[v]).flatMap((v) => V[v].near.filter((w) => !mine(w) && free(s, w))); if (on.length) return `One more road from here reaches ${spot(s, on.sort((a, b) => chance(grows(s, b)) - chance(grows(s, a)))[0])}.`;
    return `Makes your longest road ${len}. You need ${best + 1} for the Longest road.`;
  };

  /* ---------- decisions ---------- */
  /** What a hand could pay for right now, on places that exist. */
  const affords = (s, seat, hand) => ['city', 'town', 'road', 'card'].filter((w) => has(hand, COST[w]) && !R.blocked(s, seat, w).why);
  const after = (s, seat, give, want) => { // what a swap would leave: "Then you can build a city."
    const old = s.players[seat].res, hand = add(add(old, give, -1), want), before = affords(s, seat, old), now = affords(s, seat, hand), won = now.filter((w) => !before.includes(w)), lost = before.filter((w) => !now.includes(w));
    if (won.length) return `Then you can pay for ${A_[won[0]]}.`; if (lost.length) return `Then you can no longer pay for ${A_[lost[0]]}.`;
    const near = ['city', 'town', 'card', 'road'].filter((w) => !R.blocked(s, seat, w).why).map((w) => ({ w, miss: COST[w].map((c, r) => Math.max(0, c - hand[r])) })).filter((x) => sum(x.miss)).sort((a, b) => sum(a.miss) - sum(b.miss))[0]; return near ? `Then ${A_[near.w]} still needs ${words(near.miss)}.` : '';
  };
  const what = (s, seat, w) => {
    const p = s.players[seat];
    return { road: `A road costs 1 wood and 1 clay. It leads to new corners; ${p.roads} left, your longest is ${p.length}.`, town: `A settlement costs 4 different cards: +1 point, and 1 card whenever its lands pay. ${p.towns} left.`, city: `A city costs 3 stone and 2 wheat: +1 point, and it earns 2 cards instead of 1. ${p.cities} left.`,
      card: `Costs 1 wheat, 1 wool and 1 stone. One surprise from ${s.deck.length} left: mostly Rangers, some secret points. Playable from your next turn.` }[w];
  };
  const endTurn = (s, seat) => { const n = sum(s.players[seat].res); return n > 7 ? `Careful: you hold ${n} cards. If a 7 comes up, you give back ${Math.floor(n / 2)}.` : 'Your cards stay with you for next time.'; };
  const spinning = (s, seat) => { const n = {}; s.towns.forEach((t, v) => { if (t?.p === seat) grows(s, v).forEach((x) => { if (x.h !== s.fox) n[x.n] = 1; }); }); const l = Object.keys(n).map(Number); return l.length ? `Your lands pay on ${list(l, 'or')}: ${sum(l.map(pips))} of 36 spins. A 7 wakes the Fox: 6 of 36.` : ''; };
  const foxAt = (s, hex, seat) => {
    const h = s.hexes[hex], homes = {}; H[hex].verts.forEach((v) => { const t = s.towns[v]; if (t) homes[t.p] = (homes[t.p] || 0) + (t.city ? 2 : 1); });
    const lose = Object.entries(homes).map(([p, n]) => `${+p === seat ? 'you' : name(+p)} ${n}`), from = R.victims(s, seat, hex);
    return `${h.n ? `Stops ${RES[landRes(s, hex)]} on ${h.n}, ${often(pips(h.n))}${lose.length ? ` (costs ${list(lose)})` : ''}.` : 'Nothing grows here anyway.'} ${from.length ? `Takes 1 random card from ${list(from.map(name), 'or')}.` : 'Nobody to take a card from.'}`;
  };
  const growth = (s, seat, card) => {
    const p = s.players[seat], held = sum(R.others(s, seat).map((o) => sum(s.players[o].res)));
    return { ranger: s.guard === seat ? `You have played ${p.rangers}, the most of all.` : `You have played ${p.rangers}. You need ${Math.max(3, (s.guard < 0 ? 0 : s.players[s.guard].rangers) + 1)} for Most Rangers, worth 2 points.`, roads: `Saves you 2 wood and 2 clay. You have ${plural(p.roads, 'road')} left.`, harvest: 'Any two, the same or different.', monopoly: `The others hold ${plural(held, 'card')} in all.`, point: 'Only you can see it.' }[card];
  };
  const keep = (s, seat, back) => { const hand = add(s.players[seat].res, back, -1), can = affords(s, seat, hand); return can.length ? `What you keep still pays for ${A_[can[0]]}.` : after(s, seat, back, R.NONE).replace(/^Then/, 'What you keep:').replace('What you keep: ' + 'you can no longer', 'You can no longer'); };

  /* ---------- looking at things ---------- */
  const about = {
    hex(s, i) {
      const h = s.hexes[i], r = landRes(s, i); if (r < 0) return { title: LAND.waste, html: '<p>Nothing grows here. It is where the Fox starts out.</p>', topic: 'fox' };
      const homes = s.players.map(() => 0); H[i].verts.forEach((v) => { const t = s.towns[v]; if (t) homes[t.p] += t.city ? 2 : 1; }); const get = homes.flatMap((n, p) => (n ? [`${Cozy.token(match.players[p].color).outerHTML} ${mini(r, n)}`] : []));
      return { title: `${LAND[h.land]} ${h.n}`, html: `<p>Gives ${mini(r)} when the wheels show <b>${h.n}</b>: ${often(pips(h.n))}, about ${Math.round((pips(h.n) / 36) * 100)}%.</p><p class="gets">${s.fox === i ? 'The Fox sits here, so it gives nothing now.' : get.length ? get.join(' &nbsp;') : 'Nobody has a home here yet.'}</p>`, topic: 'spin' };
    },
    town(s, v) { const t = s.towns[v], y = t.city ? 2 : 1; return { title: `${isYou(t.p) ? 'Your' : `${esc(name(t.p))}'s`} ${t.city ? 'city' : 'settlement'}`, html: `${chips(s, v)}<p>Worth ${plural(y, 'point')}. Earns ${plural(y, 'card')} from each land it touches.</p>`, topic: 'build' }; },
    harbor(s, i) { const t = s.harbors[i], e = E[map.harbors[i]], o = s.towns[e.a] || s.towns[e.b]; return { title: t === 'any' ? 'Open harbor 3:1' : `${RES[t][0].toUpperCase() + RES[t].slice(1)} harbor 2:1`, html: `<p>Swaps ${harborText(t)}, for whoever has a home on one of its two piers.</p><p class="gets">${o ? (isYou(o.p) ? 'It is yours.' : `It belongs to ${esc(name(o.p))}.`) : 'Still free.'}</p>`, topic: 'bank' }; },
    bank(s) { const seat = match.viewer; return { title: 'The market', html: `<p>The bank still has ${s.bank.map((n, r) => mini(r, String(n))).join(' ')} and ${plural(s.deck.length, 'growth card')}.</p>${seat == null ? '' : `<p>You pay ${R.prices(s, seat).map((p, r) => mini(r, p)).join(' ')} for any 1 card.</p>`}`, topic: 'bank' }; },
    player(s, p) {
      const homes = s.towns.filter((t) => t?.p === p), c = homes.filter((t) => t.city).length, t = homes.length - c, pr = R.prices(s, p), good = pr.flatMap((n, r) => (n === 2 ? [`2 ${RES[r]}`] : [])), e = [...earns(s, p)], secret = match.viewer === p ? R.total(s, p) - R.points(s, p) : 0;
      return { title: esc(name(p)), html: `<p><b>${plural(R.points(s, p) + secret, 'point')}:</b> ${list([t && plural(t, 'settlement'), c && (c > 1 ? `${c} cities (${2 * c})` : '1 city (2)'), s.longest === p && 'Longest road (2)', s.guard === p && 'Most Rangers (2)', secret && `${plural(secret, 'secret Honey Pot')}`].filter(Boolean)) || 'none yet'}.</p><p>Holds ${plural(sum(s.players[p].res), 'card')} and ${plural(s.players[p].cards.length, 'growth card')}. Earns ${e.length ? e.map((r) => mini(r)).join(' ') : 'nothing yet'}.</p>${good.length || pr.some((n) => n === 3) ? `<p>Harbors: ${list([...good, ...(pr.some((n) => n === 3) ? ['3 of a kind'] : [])], 'or')} for any 1.</p>` : ''}`, topic: 'win' };
    },
    card(s, r) { const seat = match.viewer, from = seat == null ? [] : s.towns.flatMap((t, v) => (t?.p === seat ? grows(s, v).filter((x) => x.r === r).map((x) => x.n) : [])); return { title: RES[r][0].toUpperCase() + RES[r].slice(1), html: `<p>Used for ${list(Object.keys(COST).filter((w) => COST[w][r]).map((w) => `${A_[w]} (${COST[w][r]})`))}.</p><p>${from.length ? `Your lands give it on ${list([...new Set(from)].sort((a, b) => a - b), 'or')}.` : 'None of your lands give it yet.'} The bank takes ${seat == null ? 4 : R.prices(s, seat)[r]} for any 1.</p>`, topic: 'bank' }; },
    longest(s) { const o = s.longest, seat = match.viewer, mine = seat == null ? null : s.players[seat].length, goal = o < 0 ? 5 : s.players[o].length + 1; return { title: 'Longest road', html: `<p>Worth 2 points. ${o < 0 ? 'Nobody has it yet: it takes 5 roads in a row.' : `${who(o)} ${verb(o, 'hold', 'holds')} it with ${s.players[o].length}.`}</p>${seat == null || o === seat ? '' : `<p>Yours is ${mine}. You need ${goal}.</p>`}`, topic: 'awards' }; },
    guard(s) { const o = s.guard, seat = match.viewer, goal = o < 0 ? 3 : s.players[o].rangers + 1; return { title: 'Most Rangers', html: `<p>Worth 2 points. ${o < 0 ? 'Nobody has it yet: it takes 3 played Rangers.' : `${who(o)} ${verb(o, 'have', 'has')} played ${s.players[o].rangers}.`}</p>${seat == null || o === seat ? '' : `<p>You have played ${s.players[seat].rangers}. You need ${goal}.</p>`}`, topic: 'awards' }; },
    fox(s) { return { title: 'The Fox', html: `<p>Nothing grows where he sits. A 7, or a Ranger card, sends him somewhere else, and he takes 1 card from someone there.</p>`, topic: 'fox' }; },
  };

  /** Full rules by topic, for the "?" beside each explanation. The rules popup is made of the same parts. */
  const RULE = {
    start: ['Starting out', () => '<p>In turn order, everyone places a settlement and a road beside it. Then once more in reverse order, so the last player goes twice in a row. The second settlement brings one card from each land around it.</p><p>Homes are always at least two paths apart, for everybody.</p>'],
    spin: ['Spinning and collecting', () => '<p>Both wheels are added up. Every hexagon with that total gives 1 card to each settlement at its corners and 2 to each city, whoever spun.</p><p>The dots under a number show how often it comes up in 36 spins. 6 and 8 come up most, 2 and 12 least. If the bank runs short of something, nobody gets it, unless only one player would: they take what is left.</p>'],
    build: ['Building', () => `<ul><li><b>Road:</b> ${bundle(COST.road)}<br>Joins your own roads or homes. 15 per player.</li><li><b>Settlement,</b> 1 point: ${bundle(COST.town)}<br>On your road, at least two paths from any other home. 5 per player.</li><li><b>City,</b> 2 points: ${bundle(COST.city)}<br>Replaces a settlement and earns double. 4 per player.</li><li><b>Growth card:</b> ${bundle(COST.card)}</li></ul>`],
    trade: ['Trading with players', () => '<p>On your turn, after the spin, offer any cards for any others. The others agree, refuse or suggest something else, and you pick one. Gifts are not allowed, and neither is swapping a kind for itself.</p><p>The little faces show a mood, not an answer. Asking again and again makes people tired of haggling.</p>'],
    bank: ['The bank and harbors', () => '<p>The bank always swaps 4 equal cards for any 1. With a home at an open harbor it takes 3. At a harbor with a picture on its sail, it takes 2 of that kind.</p>'],
    growth: ['Growth cards', () => `<ul>${Object.entries(R.CARDS).map(([c, n]) => `<li><b>${A.CARD[c].name}</b> (${n} of 25): ${A.CARD[c].text}</li>`).join('')}</ul><p>Play one per turn, before or after the spin, but never one you bought this turn. Honey Pots do not need playing.</p>`],
    fox: ['The Fox', () => '<p>On a 7 nobody collects. First, everyone with more than 7 cards gives back half, rounded down. Then the spinner sends the Fox to another hexagon. Nothing grows there while he stays, and he takes one random card from a player beside it. A Ranger card moves him in the same way.</p>'],
    awards: ['Awards', () => '<p><b>Longest road:</b> 2 points for at least 5 roads in a row. <b>Most Rangers:</b> 2 points for at least 3 played.</p><p>A tie leaves the award where it is. Someone else\'s settlement in the middle cuts a road in two.</p>'],
    win: ['Winning', () => `<p>The first to reach <b>${match?.start ? match.state.target : 10} points</b> on their own turn wins. A settlement is 1 point, a city 2, each award 2, and a Honey Pot 1.</p>`],
  };
  const rulebook = () => `<p>Settle an island, trade with your neighbors, and be the first to reach <b>10 points</b>, or the 8 or 12 you picked at the start.</p>${['spin', 'build', 'trade', 'bank', 'growth', 'fox', 'awards', 'start'].map((k) => `<h3>${RULE[k][0]}</h3>${RULE[k][1]()}`).join('')}<p>Tap anything on the table to find out more about it.</p>`;

  /* ---------- what happened ---------- */
  /** One line for the story of the game, as `viewer` may see it, or '' for things not worth telling. */
  const tale = (a, before, now, viewer) => {
    const seat = before.seat, me = who(seat), spun = now.spun && now.spun[0] + now.spun[1];
    const reap = (s) => { const g = R.harvestOf(s, spun).gain; return g.flatMap((c, i) => (sum(c) ? [`<span class="nb">${who(i)} ${bundle(c)}</span>`] : [])).join(' &nbsp;') || 'nothing grew'; };
    switch (a.type) {
      case 'spin': return `${me} spun <b>${spun}</b>${now.phase === 'collect' ? '' : spun === 7 ? ': the Fox!' : `: ${reap(before)}`}`;
      case 'collect': return spun === 7 ? '' : `Collected: ${reap(before)}`;
      case 'town': return `${me} built a settlement`; case 'road': return `${me} built a road`; case 'city': return `${me} built a city`; case 'buy': return `${me} bought a growth card`;
      case 'bank': return `${me} swapped ${bundle(a.give)} for ${bundle(a.want)} at the bank`;
      case 'discard': return `${who(before.queue[0])} gave back ${plural(sum(a.cards), 'card')}`;
      case 'fox': return a.from == null ? `${me} moved the Fox` : `${me} moved the Fox and took ${viewer != null && (viewer === seat || viewer === a.from) ? mini(a.card, 1) : 'a card'} from ${whom(a.from)}`;
      case 'play': return `${me} played ${A.CARD[a.card].name}${a.card === 'harvest' ? `: ${bundle(a.cards)}` : a.card === 'monopoly' ? `: all ${RES[a.res]}` : ''}`;
      case 'answer': { if (now.offer) return ''; const y = [...before.offer.said, { seat: before.offer.ask[0], yes: a.yes }].find((x) => x.yes); return y ? `${me} and ${whom(y.seat)} traded ${bundle(before.offer.give)} for ${bundle(before.offer.want)}` : `Nobody took ${isYou(seat) ? 'your' : `${me}'s`} offer`; }
      case 'deal': { const x = before.offer.said.find((y) => y.seat === a.seat); return `${me} and ${whom(a.seat)} traded ${bundle(x?.give || before.offer.give)} for ${bundle(x?.want || before.offer.want)}`; }
      default: return '';
    }
  };
  /* ---------- how computers talk ---------- */
  const SAY = { leader: ['You are too close to winning', 'Not to the leader', 'I like you, but no'], tired: ['Enough haggling', 'Ask me next turn', 'My ears hurt'], no: ['Not today', 'No thanks', 'I will pass'], yes: ['Deal!', 'Shake on it!', 'With pleasure'] };
  const WISH = [(r) => `I am after ${r}`, (r) => `Have any ${r}?`, (r) => `Hmm, ${r} would help me`, (r) => `Now if it were ${r}`];
  const reply = (a, k) => { const pick = (l) => l[Math.abs(k) % l.length]; return a.yes ? pick(SAY.yes) : a.give ? null : typeof a.hint === 'number' ? pick(WISH)(RES[a.hint]) : pick(SAY[a.hint] || SAY.no); };

  window.IsleTalk = { use: (m) => { match = m; }, esc, plural, mini, bundle, words, list, name, isYou, who, whom, verb, LABEL, A_, LAND, chips, cornerLabel, corner, path, affords, after, what, endTurn, spinning, foxAt, growth, keep, about, RULE, rulebook, tale, reply, earns, harborText };
})();
