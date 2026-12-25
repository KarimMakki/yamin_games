/* Barnyard Football: teams, animals, matches, replays and tournaments. The match itself is in rules.js, its pictures in scene.js. */
(() => {
  const { el } = Cozy, { rules: R, ai: AI, art: A, scene: Scene, sound: Sound } = Farm, { KINDS, ANIMALS } = R, TEAMS = A.TEAMS;
  const HELPERS = ['Clover', 'Turnip', 'Barley', 'Thistle', 'Nettle', 'Bramble', 'Sorrel'], ORDER = ['red', 'blue', 'yellow', 'green', 'purple', 'pink', 'charcoal', 'teal'];
  const kinds = new Map(), sides = new Map(); // what everybody played last time, for the next game
  const humans = (list) => list.filter((p) => !p.computer && !p.auto), other = (t) => 1 - t, plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  /* ---------- who plays with whom ---------- */
  /** Spread players over two teams at random. People first, and nobody keeps the same partners. together: Map 'id|id' -> times. */
  const mix = (players, together) => {
    const n = players.length, big = Math.ceil(n / 2), key = (a, b) => [a.id, b.id].sort().join('|'); let best = null;
    for (let mask = 0; mask < 1 << n; mask++) {
      const side = players.map((_, i) => (mask >> i) & 1), one = side.reduce((a, b) => a + b, 0); if (one !== big && one !== n - big) continue;
      const people = [0, 1].map((t) => players.filter((p, i) => side[i] === t && !p.computer).length); let cost = Math.abs(people[0] - people[1]) * 4 + Math.random();
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (side[i] === side[j]) cost += (together.get(key(players[i], players[j])) || 0) ** 2 * (players[i].computer || players[j].computer ? 0.5 : 2);
      if (!best || cost < best.cost) best = { cost, side };
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (best.side[i] === best.side[j]) { const k = key(players[i], players[j]); together.set(k, (together.get(k) || 0) + 1); }
    return new Map(players.map((p, i) => [p, best.side[i]]));
  };
  /** Everybody on the pitch: the people where they want to be, computers on the smaller side, helpers until both are even. */
  const lineUp = (players, team, helpers) => {
    const count = [0, 0], cast = []; const add = (player, t) => { count[t]++; cast.push({ player, team: t, name: player.name, color: player.color, computer: player.computer, kind: kinds.get(player.id) }); };
    for (const p of players) if (team.has(p)) add(p, team.get(p)); for (const p of players) if (!team.has(p)) add(p, count[0] <= count[1] ? 0 : 1);
    for (let i = 0; count[0] !== count[1]; i++) add(helpers[i], count[0] < count[1] ? 0 : 1);
    return cast;
  };

  /* ---------- the yard: pick an animal, and maybe a team ---------- */
  const pick = async ({ party, players, stage, together, choose, helpers, title, seconds, sub }) => {
    const people = players.filter((p) => !p.computer), ready = new Set(), team = choose ? new Map() : mix(players, together), animals = KINDS.map((id) => ({ id, name: ANIMALS[id].name, line: ANIMALS[id].line, bars: ANIMALS[id].bars }));
    const taken = {}; for (const p of [...players, ...helpers]) { if (!kinds.has(p.id) || p.computer) { const low = Math.min(...KINDS.map((k) => taken[k] || 0)); kinds.set(p.id, Cozy.pick(KINDS.filter((k) => (taken[k] || 0) === low))); } const k = kinds.get(p.id); taken[k] = (taken[k] || 0) + 1; }
    if (choose) for (const p of people) { const n = (t) => [...team.values()].filter((x) => x === t).length, want = sides.get(p.id) ?? (n(0) <= n(1) ? 0 : 1); team.set(p, n(want) < 4 ? want : other(want)); }
    const bar = el('i'), left = [0, 1].map(() => el('ul', { class: 'mates' })), was = new Map(); stage.replaceChildren(el('div', { class: 'yard' }, el('h2', {}, title), el('p', { class: 'sub' }, sub), el('div', { class: 'sides' }, ...[0, 1].flatMap((t) => [t ? el('div', { class: 'vs' }, 'vs') : null, el('section', { class: 'side-card t' + t, style: '--s:7' }, el('header', {}, A.picture(80, (g) => { g.scale(1.1, 1.1); A.emblem(g, t); }), el('b', {}, TEAMS[t].name), el('small', {}, TEAMS[t].scarf)), left[t])]).filter(Boolean)), el('div', { class: 'bar' }, bar)));
    const until = party.now + seconds * 1000; let go = until;
    const draw = () => {
      const cast = lineUp(players, team, helpers); for (const t of [0, 1]) { const mine = cast.filter((c) => c.team === t); left[t].classList.toggle('empty', !mine.length); left[t].replaceChildren(...mine.map((c) => { const sig = c.kind + t + ready.has(c.player), li = el('li', { class: was.get(c.player.id) !== undefined && was.get(c.player.id) !== sig ? 'pop' : '' }, A.picture(76, (g) => { g.scale(1.02, 1.02); A.face(g, c.kind, t); }), Cozy.token(c.color), el('b', {}, c.name), el('span', { class: 'state' + (ready.has(c.player) ? ' ok' : '') }, c.computer ? 'Computer' : ready.has(c.player) ? '✓ Ready' : 'Choosing')); was.set(c.player.id, sig); return li; })); }
      const n = [0, 1].map((t) => [...team.values()].filter((x) => x === t).length); party.show(people, (p) => ({ view: 'farm', title: 'Pick your animal', text: ready.has(p) ? 'Waiting for the others' : '', animals, kind: kinds.get(p.id), team: team.get(p), sides: choose ? n : null, full: n.map((x) => x >= 4), ready: ready.has(p) }));
    };
    const stop = party.phones.on('data', (person, d) => {
      const p = people.find((x) => x.id === person.id); if (!p || !d || typeof d !== 'object' || party.paused) return;
      if (KINDS.includes(d.kind) && d.kind !== kinds.get(p.id)) { kinds.set(p.id, d.kind); Sound.voice(d.kind); } if (choose && (d.team === 0 || d.team === 1) && (team.get(p) === d.team || [...team.values()].filter((x) => x === d.team).length < 4)) { team.set(p, d.team); sides.set(p.id, d.team); }
      if (typeof d.ready === 'boolean') { d.ready ? ready.add(p) : ready.delete(p); Sound.play(d.ready ? 'pop' : 'touch'); } draw();
    });
    draw();
    try { while (party.now < until) { const all = people.every((p) => p.auto || ready.has(p)); if (!all) go = until; else if (go === until) go = party.now + 900; if (party.now >= go) break; bar.style.transform = `scaleX(${Math.max(0, (until - party.now) / (seconds * 1000))})`; await party.wait(80); } } finally { stop(); }
    return lineUp(players, team, helpers);
  };

  /* ---------- one match ---------- */
  const HEAR = { kick: (e) => { Sound.play('kick', e.p); if (e.p > 0.6) Sound.play('crack'); }, bounce: (e) => Sound.play('bounce', Math.min(1, e.v / 700)), post: () => Sound.play('post'), charge: () => Sound.play('whoosh'), slide: () => Sound.play('slide'), block: () => Sound.play('thump'), poke: () => Sound.play('kick', 0.3), steal: () => Sound.play('kick', 0.1), control: () => Sound.play('touch', 0, 0.12), burst: () => Sound.play('burst'), fresh: () => Sound.play('fall'), land: () => Sound.play('bounce', 0.9), squirt: () => Sound.play('squirt'), guard: () => Sound.play('honk'), goose: () => { Sound.play('honk'); Sound.play('thump'); }, whistle: () => Sound.play('whistle', 1), tick: () => Sound.play('tick'), dogtake: () => Sound.play('bark', 2), dogdrop: () => Sound.play('bark', 1), honk: () => Sound.play('thump') };
  const NEWS = { rain: ['Here comes the rain. Slippery!', 'thunder', 'Rain! It gets slippery.'], tractor: ['Mind the tractor!', 'horn', 'Tractor! Stay out of its way.'], dog: ['The dog wants the pumpkin!', 'bark', 'The dog wants the pumpkin!'] };
  const match = async ({ party, stage, cast, options, label }) => {
    const canvas = el('canvas', { class: 'pitch', role: 'img', 'aria-label': 'The football pitch' }), s = R.create({ roster: cast.map(({ team, kind }) => ({ team, kind })), surprises: options.surprises === 'on', seconds: 180 }), think = AI.brain(), view = Scene.create({ canvas, s, cast });
    stage.replaceChildren(canvas); const all = cast.map((c) => c.player), film = []; let mode = 'live', reel = null, end = 0, big = 1, frames = 0, heard = [], news = '', newsFor = 0, shown = '', engine = 0, before = performance.now(), skipNow = false;
    const phones = () => { // what the controllers say; the thumbs are never interrupted
      const head = `${s.score[0]} : ${s.score[1]}`, key = [mode, head, news].join(); if (key === shown) return; shown = key;
      party.show(all, (p) => { const c = cast.find((x) => x.player === p), t = TEAMS[c.team].name; return { view: 'pad', title: mode === 'end' ? `${s.score[c.team] > s.score[other(c.team)] ? 'Your team wins' : 'Well played!'} ${s.score[c.team]} : ${s.score[other(c.team)]}` : `${t}  ${s.score[c.team]} : ${s.score[other(c.team)]}`, text: mode === 'end' ? 'Final score' : mode === 'reel' ? 'Press Skip to go on' : news || label || 'Tap to pass, hold to shoot', stick: true, buttons: [{ id: 'kick', label: mode === 'reel' ? 'Skip' : 'Kick', hex: '#f4b53f', off: mode === 'end' }, { id: 'tackle', label: 'Tackle', hex: '#f0906a', off: mode !== 'live' }] }; });
    };
    const tell = (text, seconds = 3) => { news = text; newsFor = seconds; };
    const read = (p) => { const { pad } = p; let tap = false, tackle = false; while (pad.pressed('kick')) tap = true; while (pad.pressed('tackle')) tackle = true; return { x: pad.x, y: pad.y, hold: pad.down('kick'), tap, tackle }; };
    const happen = (e) => {
      view.event(e, view.look()); HEAR[e.type]?.(e); const c = cast[e.a];
      if (e.type === 'control') party.buzz(c.player, 25); if (e.type === 'tumble') { Sound.play('thump'); Sound.voice(cast[e.a].kind); party.buzz(c.player, [70, 40, 70]); if (e.by >= 0) party.buzz(cast[e.by].player, 40); } if (e.type === 'save' && !c.computer) view.say(`Saved by ${c.name}!`, null, 1.3);
      if (e.type === 'announce') { const [text, sound, short] = NEWS[e.kind]; view.say(text, e.kind, 3); Sound.play(sound); tell(short, 4); } if (e.type === 'ripe') view.say('It’s about to burst!', 'ripe', 1.7); if (e.type === 'burst') view.say('Splat! Here comes a fresh one', 'pumpkin', 1.8);
      if (e.type === 'dogtake') view.say('Catch that dog!', 'dog', 2); if (e.type === 'golden') { view.say('It’s a draw! The next goal wins', null, 3.6); Sound.play('golden'); Sound.play('creak'); tell('Next goal wins!', 999); }
      if (e.type === 'goal') {
        const by = cast[e.by], who = e.own ? null : by; Sound.play('door'); setTimeout(() => Sound.play('cheer'), 160); view.title({ big: e.own ? 'Oops!' : 'GOAL!', who: who ? { ...who } : { team: e.team }, small: who ? who.name : by ? `Own goal by ${by.name}` : `Goal for the ${TEAMS[e.team].name}`, note: e.assist >= 0 ? `with help from ${cast[e.assist].name}` : null }); news = ''; for (const x of cast) if (x.team === e.team) party.buzz(x.player, [120, 60, 120]);
      }
      if (e.type === 'over') finish();
    };
    const finish = () => { mode = 'end'; end = Cozy.reducedMotion() ? 2.4 : 3.4; const w = s.score[0] > s.score[1] ? 0 : 1; view.title({ big: `${TEAMS[w].name} win!`, px: 140, who: { team: w }, small: `${s.score[w]} : ${s.score[other(w)]}` }); Sound.play('whistle', 3); setTimeout(() => Sound.play('win'), 700); view.cheer(); Sound.drizzle(0); };
    const roll = () => { // the last moments again, slowly
      const at = film.findIndex((f) => f.events.some((e) => e.type === 'goal')); if (at < 4) return after(); const from = Math.max(0, at - 45), to = Math.min(film.length - 1, at + 17);
      mode = 'reel'; reel = { frames: film.slice(from, to + 1), t: 0, i: 0, voted: new Set(), age: 0, first: true }; view.cut(); view.title(null); for (const c of cast) c.player.pad.taps.length = 0;
    };
    const after = () => { reel = null; film.length = 0; view.cut(); view.reset(); R.resume(s); if (s.phase === 'over') finish(); else { mode = 'live'; big = 0.8; } for (const c of cast) c.player.pad.taps.length = 0; };
    const step = (dt) => {
      if ((newsFor -= dt) <= 0 && news) news = ''; phones();
      if (mode === 'end') { end -= dt; if (Math.floor(end * 8) !== Math.floor((end + dt) * 8)) view.confetti(s.score[0] > s.score[1] ? 0 : 1); return end <= 0 ? { s } : undefined; }
      if (mode === 'reel') {
        reel.age += dt; const people = humans(all); for (const p of people) if (read(p).tap && reel.age > 0.3) { if (!reel.voted.has(p)) Sound.play('pop'); reel.voted.add(p); }
        reel.t += dt * 30 * 0.45; while (reel.i < Math.floor(reel.t) && reel.i < reel.frames.length - 1) { reel.i++; const f = reel.frames[reel.i]; for (const e of f.events) { view.event(e, f.v, true); if (['kick', 'bounce', 'tumble', 'goal'].includes(e.type)) Sound.play(e.type === 'goal' ? 'door' : e.type === 'tumble' ? 'thump' : e.type, 0.5); } }
        if (reel.t >= reel.frames.length - 1 || skipNow || (people.length && [...reel.voted].filter((p) => people.includes(p)).length >= Math.ceil(people.length / 2))) { skipNow = false; after(); } return undefined;
      }
      skipNow = false; const levels = cast.map((c) => (c.player.auto ? options.level : null)), bots = think(s, levels, dt); R.step(s, cast.map((c, i) => bots[i] || read(c.player)), dt); s.events.forEach(happen); heard.push(...s.events.filter((e) => ['kick', 'bounce', 'tumble', 'goal', 'block', 'goose'].includes(e.type)));
      if (s.phase === 'play' && big > 0) big = Math.max(0, big - dt / 1.6); frames++; if (frames % 2 === 0) { film.push({ v: Scene.look(s), events: heard }); heard = []; if (film.length > 150) film.shift(); }
      if (frames % 3 === 0) s.animals.forEach((a) => { if (a.state === 'slide') view.streak(a); else if (a.state === 'run' && Math.hypot(a.vx, a.vy) > a.speed * 0.8 && Math.random() < 0.16) view.puff(a.x - a.vx * 0.06, a.y + 14); });
      if (s.tractor && s.now?.t > 2.2 && (engine -= dt) <= 0) { engine = 0.2; Sound.play('engine', 0, 0.1); } Sound.drizzle(s.rain); if (s.phase === 'after') Cozy.reducedMotion() ? after() : roll();
      return undefined;
    };
    const draw = (part) => {
      const now = performance.now(), real = Math.min(0.1, (now - before) / 1000); before = now; const dt = party.paused || document.querySelector('dialog[open]') ? 0 : real; if (party.frozen) Sound.drizzle(0);
      if (mode === 'reel' && reel) {
        const i = Math.min(reel.frames.length - 2, Math.floor(reel.t)), v = Scene.between(reel.frames[i].v, reel.frames[i + 1].v, Math.min(1, reel.t - i)), n = Math.ceil(humans(all).length / 2);
        view.frame(v, dt * 0.45, { realDt: dt, shot: { x: v.ball.x, y: v.ball.y, cut: reel.first }, replay: { text: n > 1 ? `Press Kick to skip (${n} needed)` : 'Press Kick to skip', voted: [...reel.voted].map((p) => p.color) } }); reel.first = false; return;
      }
      const still = party.counting > 0, k = party.frozen || mode !== 'live' ? 1 : part, aims = []; if (mode === 'live' && !still) cast.forEach((c, i) => { const a = s.animals[i]; if (c.player.auto || a.wind < 0 || s.phase !== 'play' || s.ball.falling) return; const near = Math.hypot(s.ball.x - a.x, s.ball.y - a.y) - a.r - s.ball.r; if (s.ball.holder !== i && near > 30) return; const { x, y } = c.player.pad, dir = Math.hypot(x, y) > 0.12 ? Math.atan2(y, x) : a.face; aims.push({ x: s.ball.x, y: s.ball.y, p: a.wind, ...R.aim(s, a, dir, a.wind) }); });
      view.frame(view.look(k), dt, { realDt: dt, aims, big, arrows: s.score[0] + s.score[1] === 0 && s.t < 3 ? Math.min(1, 3 - s.t) : 0, joy: mode === 'end' ? { team: s.score[0] > s.score[1] ? 0 : 1, spin: true } : s.phase === 'goal' && s.last ? { team: s.last.team } : null, pads: still ? cast.map((c) => (c.player.auto ? null : c.player.pad)) : null });
    };
    const skip = (e) => { if (mode === 'reel' && !party.paused && !e.target.closest?.('.topbar,dialog') && (e.type === 'pointerdown' || e.key === ' ' || e.key === 'Enter')) skipNow = true; }; addEventListener('keydown', skip); addEventListener('pointerdown', skip);
    window.farm = { s, cast, view, get mode() { return mode; }, get reel() { return reel; } }; phones();
    try { return await party.loop({ step, draw }); } finally { removeEventListener('keydown', skip); removeEventListener('pointerdown', skip); Sound.drizzle(0); }
  };

  /* ---------- one evening ---------- */
  const scorers = (s, cast) => { const list = cast.map((c, i) => [c.name, s.animals[i].goals]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]).map(([n, g]) => (g > 1 ? `${n} (${g})` : n)); return list.length ? `Goals: ${list.join(', ')}` : ''; };
  const table = async ({ party, stage, players, points, gained, game, games }) => {
    const rows = players.map((p) => ({ p, n: points.get(p.id), got: gained.get(p.id) })).sort((a, b) => b.n - a.n), place = (r) => 1 + rows.filter((x) => x.n > r.n).length; stage.replaceChildren(el('div', { class: 'yard' }, el('h2', {}, `After match ${game} of ${games}`), el('p', { class: 'sub' }, 'Win 3 · goal 1 · assist 1'), el('ol', { class: 'table-card', style: rows.length > 6 ? '--s:4.2' : '' }, rows.map((r, i) => el('li', { style: `--i:${i}` }, el('i', {}, `${place(r)}.`), A.picture(66, (g) => { g.scale(1.05, 1.05); A.face(g, kinds.get(r.p.id)); }), Cozy.token(r.p.color), el('b', {}, r.p.name), el('span', { class: 'why' }, r.got.why), el('span', { class: 'plus' }, `+${r.got.n}`), el('strong', {}, String(r.n)))))));
    party.show(players, (p) => { const r = rows.find((x) => x.p === p); return { title: plural(r.n, 'point'), text: `Place ${place(r)} of ${rows.length}\nNew teams in a moment` }; }); Cozy.sound('good'); await party.wait(Cozy.ms(4600));
  };
  const play = async ({ players, options, round, party, stage }) => {
    const games = options.game === 'cup5' ? 5 : options.game === 'cup3' ? 3 : 1, free = ORDER.filter((c) => !players.some((p) => p.color === c)), together = new Map(), points = new Map(players.map((p) => [p.id, 0]));
    const helpers = HELPERS.slice(0, free.length).map((name, i) => ({ id: 'helper' + i, name, color: free[i], hex: Cozy.COLORS[free[i]].hex, computer: true, person: null, away: false, pad: new Cozy.Pad(), auto: true }));
    for (let game = 1; ; game++) {
      const cup = games > 1, choose = !cup && options.teams === 'choose';
      const cast = await pick({ party, players, stage, together, choose, helpers, title: cup ? `Match ${game} of ${games}` : 'Who will you be?', sub: choose ? 'Pick your animal and your team on your phone' : cup && game > 1 ? 'New teams! Want another animal? Look at your phone' : 'Pick your animal on your phone', seconds: round > 1 || game > 1 ? 25 : 50 });
      const { s } = await match({ party, stage, cast, options, label: cup ? `Match ${game} of ${games}` : '' }), w = s.score[0] > s.score[1] ? 0 : 1, line = `${TEAMS[w].name} win ${s.score[w]} : ${s.score[other(w)]}`;
      if (!cup) { const best = cast.filter((c) => c.team === w && players.includes(c.player)).map((c) => c.player), body = scorers(s, cast); return best.length ? { order: [best], title: line, body, cheer: best.some((p) => !p.computer) } : { title: line, body, cheer: false }; }
      const gained = new Map(); cast.forEach((c, i) => { if (!points.has(c.player.id)) return; const a = s.animals[i], won = c.team === w, n = (won ? 3 : 0) + a.goals + a.assists; points.set(c.player.id, points.get(c.player.id) + n); gained.set(c.player.id, { n, why: [won ? 'Win' : '', a.goals ? plural(a.goals, 'goal') : '', a.assists ? plural(a.assists, 'assist') : ''].filter(Boolean).join(', ') }); });
      if (game === games) return { scores: players.map((p) => points.get(p.id)), body: 'Win 3 points, goal 1, assist 1' };
      await table({ party, stage, players, points, gained, game, games });
    }
  };

  window.party = Cozy.party({
    id: 'barnyard-football', title: 'Barnyard Football', tagline: 'One pumpkin, two teams, two barn doors', hint: 'Your phone is your controller.', mode: 'live', min: 2, max: 8, computers: true, custom: true, play,
    howTo: '<p>Kick the pumpkin through the other team’s barn door. Most goals after 3 minutes wins. Is it a draw? Then the fences close in until somebody scores.</p><h3>Your phone</h3><ul><li><b>Joystick:</b> run. Walk into the pumpkin to take it along.</li><li><b>Kick:</b> tap to pass, hold for a harder shot. It goes where your stick points, with a little help.</li><li><b>Tackle:</b> a short charge. Hit an opponent and they tumble. Miss, and you slide through the mud.</li></ul><h3>Who is who</h3><p>Foxes wear plain orange scarves and play to the right. Badgers wear black and white stripes. The blanket on your animal’s back has your own color and symbol.</p><h3>The animals</h3><ul><li><b>Sheep:</b> good at everything.</li><li><b>Pig:</b> heavy and hard to push away, but slower.</li><li><b>Chicken:</b> the fastest, but light and with a soft kick.</li><li><b>Goat:</b> kicks the hardest.</li></ul><h3>Good to know</h3><p>There are no fouls, and the pumpkin bounces off the fences. It cracks as you kick it and bursts in the end. A goose guards each barn in small matches, and in big ones when a whole team runs off and leaves its door alone. In a tournament the teams change every match: 3 points for a win, 1 for each goal and 1 for each assist.</p>',
    options: [
      { id: 'game', label: 'Game', value: 'one', choices: [{ value: 'one', label: 'One match' }, { value: 'cup3', label: 'Tournament of 3' }, { value: 'cup5', label: 'Tournament of 5' }] },
      { id: 'teams', label: 'Teams', value: 'mix', choices: [{ value: 'mix', label: 'Mixed' }, { value: 'choose', label: 'Choose' }] },
      { id: 'level', label: 'Computers play', value: 'medium', choices: [{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }] },
      { id: 'surprises', label: 'Surprises', value: 'on', choices: [{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }] },
    ],
  });
})();
