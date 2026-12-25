/* Pillow Fort on the TV and the phones. The rules are in rules.js, the pictures in art.js and scene.js. This file runs a match: teams, rounds, messages, scores. */
(() => {
  'use strict';
  const { el } = Cozy, { rules: R, ai: AI, art: A, rooms, scene, sound } = Fort, plural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`, LIMIT = { 2: 5, 3: 7, 5: 11 }, MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 2a10 10 0 1 0 7 14A9 9 0 0 1 15 2z"/></svg>', STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 7 7.500.6-5.700 4.900 1.800 7.300L12 17.800 5.400 21.800l1.800-7.300L1.500 9.600 9 9z"/></svg>';
  const memory = new Map(); let settled = false; // teams and extra hearts, kept for a rematch
  const people = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);
  /** Extra hearts for everybody in the smaller team, so that both sides have a fair chance. Measured: twice as many children are about four times as strong. */
  const makeUp = (teams, hearts) => { const n = [0, 1].map((t) => teams.filter((x) => x === t).length), small = n[0] < n[1] ? 0 : 1, a = n[small], b = n[1 - small]; return { small, plus: a === b || !a ? 0 : Math.max(1, Math.min(6, Math.round(hearts * ((b / a) ** 2 - 1) * 0.55))) }; };

  /* ---------- before the match: who is in which team, and who gets extra hearts ---------- */
  const bedtime = async ({ players, options, party, stage, signal }) => {
    const teams = options.mode === 'teams', pick = options.extra === 'pick', info = players.map((p, i) => ({ team: i % 2, extra: 0, ...memory.get(p.id), ready: false })); if (!pick) info.forEach((x) => (x.extra = 0));
    const count = (t) => info.filter((x) => x.team === t).length, even = () => { for (const t of [0, 1]) if (!count(t)) info.findLast((x) => x.team !== t).team = t; }; if (teams) even(); const keep = () => players.forEach((p, i) => memory.set(p.id, { team: info[i].team, extra: info[i].extra }));
    if (settled || (!teams && !pick)) { keep(); return info; }
    const faces = players.map((p) => { const L = A.look(p.color, 3), P = A.pillowSprites(3); return A.picture(92, (g) => { g.translate(0, 39); g.scale(0.8, 0.8); A.kid(g, L, { face: 1.35, hold: 'plain', charge: -1, time: 0.4, mood: 'happy' }, P); }); }); let go; const done = new Promise((r) => (go = r));
    const start = el('button', { type: 'button', class: 'btn primary start', onclick: () => { Cozy.sound('tap'); go(); } }, 'Start the pillow fight'), note = el('p'), root = el('div', { class: 'bedtime' + (teams ? '' : ' solo') }); stage.replaceChildren(root);
    const change = (i, what) => { const x = info[i]; if (what === 'team') { if (count(x.team) < 2) return; x.team = 1 - x.team; x.ready = false; } if (what === 'hearts') { x.extra = (x.extra + 1) % 3; x.ready = false; } if (what === 'ready') x.ready = !x.ready; Cozy.sound(what === 'ready' ? 'good' : 'step'); draw(); };
    const hearts = (n) => (n ? `♥ +${n}` : '♥ +0');
    const draw = () => {
      const card = (p, i) => el('div', { class: 'kid' + (info[i].ready ? ' ready' : '') }, faces[i], el('b', {}, p.name + (info[i].ready ? ' ✓' : '')), el('div', { class: 'do' }, teams ? el('button', { type: 'button', 'aria-label': `Move ${p.name} to the other team`, onclick: () => change(i, 'team') }, '⇄') : null, pick ? el('button', { type: 'button', class: info[i].extra ? 'on' : '', 'aria-label': `Extra hearts for ${p.name}: ${info[i].extra}`, onclick: () => change(i, 'hearts') }, hearts(info[i].extra)) : null));
      const sides = teams ? [0, 1].map((t) => el('section', { class: 'side t' + t }, el('h3', { html: (t ? STAR : MOON) + `<span>The ${A.TEAMS[t].name}</span>` }), el('div', { class: 'kids' }, players.map((p, i) => (info[i].team === t ? card(p, i) : null))))) : [el('section', { class: 'side' }, el('div', { class: 'kids' }, players.map(card)))], { small, plus } = makeUp(info.map((x) => x.team), options.hearts);
      note.textContent = teams && plus ? `There are fewer ${A.TEAMS[small].name}, so each of them gets ${plural(plus, 'extra heart')}.` : pick ? 'Extra hearts help small children stay awake longer.' : 'Change teams on your phone, or click here.';
      root.replaceChildren(el('h2', {}, teams ? 'Two teams' : 'Who gets extra hearts?'), el('div', { class: 'sides' }, sides), note, start);
      players.forEach((p, i) => { const x = info[i]; party.show(p, x.ready ? { title: 'Ready!', text: 'Waiting for the others.', buttons: [{ id: 'ready', label: 'Wait, change something' }] } : { title: teams ? `You’re with the ${A.TEAMS[x.team].name}` : 'Extra hearts?', text: pick ? 'Extra hearts are for small children, or for anybody who wants an easier game.' : 'Everybody in the other team is fair game.', buttons: [...(teams ? [{ id: 'team', label: `Join the ${A.TEAMS[1 - x.team].name}`, off: count(x.team) < 2 }] : []), ...(pick ? [{ id: 'hearts', label: 'Extra hearts', note: x.extra ? `+${x.extra}` : 'None' }] : []), { id: 'ready', label: 'I’m ready', primary: true }] }); });
      if (players.every((p, i) => p.auto || info[i].ready)) go();
    };
    const off = party.phones.on('action', (person, a) => { const i = players.findIndex((p) => p.id === person.id); if (i >= 0 && a.button) change(i, a.button); }); draw();
    try { let left = false; done.then(() => (left = true)); while (!left) { await party.wait(200); if (!signal.aborted && players.some((p) => !p.auto) && players.every((p, i) => p.auto || info[i].ready)) go(); } await party.wait(500); } finally { off(); }
    keep(); settled = true; return info;
  };

  const play = async (ctx) => {
    const { players, options, round: game, party, stage, signal } = ctx, info = await bedtime(ctx), N = players.length, teams = options.mode === 'teams' && N > 1 ? info.map((x) => x.team) : null, bonus = teams ? makeUp(teams, options.hearts) : null, extra = info.map((x) => x.extra + (bonus && x.team === bonus.small ? bonus.plus : 0));
    const canvas = el('canvas', { class: 'room', role: 'img', 'aria-label': 'A giant bedroom, seen from above' }), over = el('div', { class: 'over' }), calm = Cozy.reducedMotion(); stage.replaceChildren(canvas, over); const view = scene({ canvas, over, players, party, calm });
    const goal = options.match, limit = LIMIT[goal], wins = teams ? [0, 0] : players.map(() => 0), hits = players.map(() => 0), voice = players.map((p) => 0.82 + ((['red', 'blue', 'yellow', 'green', 'purple', 'pink', 'charcoal', 'teal'].indexOf(p.color) * 3) % 8) * 0.065);
    let no = -1, w = null, minds = [], phase = 'intro', t = 0, stop = 0, slow = 0, stopAt = 0, note = null, noteLeft = 0, noteTotal = 1, card = null, board = null, lastStep = 0, bag = [], guests = [], result = null, seen = '', clock = 0; const inputs = players.map(() => ({ x: 0, y: 0, down: false, tap: false }));

    /* ---------- at the top ---------- */
    const stars = (n, fresh = false) => Array.from({ length: goal }, (_, i) => el('i', { class: (i < n ? 'on' : '') + (fresh && i === n - 1 ? ' new' : '') }, '★')), roundLabel = el('div', { class: 'round' });
    const chips = players.map((p) => { const won = el('span', { class: 'wins', 'aria-hidden': true }), name = el('span', { class: 'name' }, p.name); return { won, name, chip: el('div', { class: 'chip' }, Cozy.token(p.color), name, won) }; }), tally = [0, 1].map((k) => el('div', { class: 'score' }, '0', el('small', {}, A.TEAMS[k].name)));
    over.append(el('div', { class: 'hud', 'data-n': N }, ...(teams ? [el('div', { class: 'side t0' }, tally[0], chips.filter((_, i) => teams[i] === 0).map((c) => c.chip)), roundLabel, el('div', { class: 'side t1' }, chips.filter((_, i) => teams[i] === 1).map((c) => c.chip), tally[1])] : [roundLabel, ...chips.map((c) => c.chip)])));
    const showWins = () => { if (teams) tally.forEach((n, k) => { n.firstChild.textContent = wins[k]; }); else chips.forEach((c, i) => c.won.replaceChildren(...stars(wins[i]))); }; showWins();
    const setNote = (text, seconds, kind = '') => { note?.remove(); note = null; if (!text) return; note = el('div', { class: 'say-now ' + kind, role: 'status', style: `--at:${w.room.door < 0 ? 62 : 38}%` }, text, el('i')); noteLeft = noteTotal = seconds; over.append(note); Cozy.announce(text); };
    const setCard = (kind, ...kids) => { card?.remove(); card = kids.length ? el('div', { class: 'title-card ' + kind }, ...kids) : null; if (card) over.append(card); };

    /* ---------- phones ---------- */
    const shown = players.map(() => ''), SPECIAL = { huge: ['You have the big one!', 'It rolls through everything'], feather: ['You have a feather bomb!', 'It bursts into a sneezy cloud'], boomerang: ['You have a boomerang!', 'It comes back to you'] };
    const tell = (i, title, text, label) => { const c = w.kids[i], kid = { color: players[i].color, hearts: c.hearts, full: c.full, asleep: c.state !== 'up', team: teams ? teams[i] : null }, key = [title, text, label, kid.hearts, kid.asleep].join('|'); if (shown[i] === key) return; shown[i] = key; party.show(players[i], { view: 'pad', title, text, stick: true, kid, buttons: [{ id: 'act', label }] }); };
    const tellAll = () => players.forEach((p, i) => {
      if (!p.person) return; const c = w.kids[i], up = c.state === 'up', g = w.guest, team = teams ? `, with the ${A.TEAMS[teams[i]].name}` : '';
      if (phase === 'intro') return tell(i, 'This is you!', `The one with ${A.WEAR[p.color].name}${team}. Press to hop.`, 'Hop'); if (phase === 'over') return tell(i, c.place === 1 ? (teams ? `The ${A.TEAMS[teams[i]].name} win the round!` : 'Last one awake!') : 'Good night!', plural(c.hits, 'hit') + ' this round', up ? 'Hop' : '…'); if (phase === 'score') return tell(i, teams ? `${A.TEAMS[0].name} ${wins[0]}, ${A.TEAMS[1].name} ${wins[1]}` : plural(wins[i], 'round') + ' won', `First to ${goal} wins`, '…');
      if (!up) return tell(i, 'You’re dreaming', 'Float round the room and roll in a dream pillow', c.dream.rest > 0 ? 'Wait…' : 'Dream pillow'); if (g?.kind === 'parent') return tell(i, g.phase === 'warn' ? 'Someone’s coming!' : 'Shhh… don’t move!', g.phase === 'warn' ? 'Let go of everything' : 'Pretend to sleep', 'Shhh!');
      if (!R.warm(w, c.x, c.y)) return tell(i, 'Cold feet!', 'Get back on the blanket', c.hold ? 'Throw' : 'Catch'); if (c.hold && c.hold !== 'plain') return tell(i, ...SPECIAL[c.hold], 'Throw'); tell(i, c.hold ? 'Throw!' : 'Find a pillow', c.hold ? 'Tap for a quick throw, hold for a strong one' : 'Walk over one, or press to catch', c.hold ? 'Throw' : 'Catch');
    });

    /* ---------- the course of a match ---------- */
    const begin = () => {
      no++; if (!bag.length) { bag = Cozy.shuffle(rooms.IDS, Math.random); if (game === 1 && no === 0) bag = ['bedroom', ...bag.filter((x) => x !== 'bedroom')]; else if (w && bag[0] === w.id) bag.push(bag.shift()); } const id = bag.shift(); if (!guests.length) guests = Cozy.shuffle(R.GUESTS, Math.random); else guests.push(guests.shift());
      w = R.create({ count: N, room: id, hearts: options.hearts, extra, teams, guests: options.surprises === 'off' ? null : guests, seats: Cozy.shuffle(players.map((_, i) => i), Math.random) }); minds = players.map(() => AI.mind(Math.random)); view.begin(w); window.fort.w = w; phase = 'intro'; t = 0; stop = slow = 0; setNote(''); board?.remove(); board = null; seen = '';
      roundLabel.replaceChildren(`Round ${no + 1}`, el('small', {}, `First to ${goal}`)); chips.forEach((c) => c.chip.classList.remove('out')); setCard('', el('small', {}, `Round ${no + 1}`), el('h2', {}, w.room.name), el('p', {}, w.room.line)); Cozy.announce(`Round ${no + 1}. ${w.room.name}. ${w.room.line}`); sound.play('round'); players.forEach((p) => p.pad.reset()); tellAll();
    };
    const finish = () => {
      phase = 'over'; t = 0; slow = calm ? 0 : 40; setNote(''); w.kids.forEach((c, i) => { hits[i] += c.hits; }); const best = w.kids.filter((c) => c.place === 1).map((c) => players[c.i]); if (teams) { if (w.winner !== null) wins[w.winner]++; } else best.forEach((p) => wins[p.seat]++); showWins();
      const text = teams ? (w.winner === null ? 'Everybody fell asleep!' : `The ${A.TEAMS[w.winner].name} win the round!`) : best.length === 1 ? `${best[0].name} stayed awake!` : 'Asleep at the same time!'; setCard('end', el('h2', { class: 'who' }, !teams && best.length === 1 ? Cozy.token(best[0].color) : null, text), !teams && best.length > 1 ? el('p', {}, `${people(best.map((p) => p.name))} share the round`) : null); Cozy.announce(text); sound.play('win'); tellAll();
    };
    const ended = () => Math.max(...wins) >= goal || no + 1 >= limit;
    const showScore = () => {
      phase = 'score'; t = 0; setCard(); const list = teams ? [0, 1] : players.map((_, i) => i), value = (i, back) => wins[i] - (back && won(i) ? 1 : 0), won = (i) => (teams ? w.winner === i : w.kids[i].place === 1), points = (i) => (teams ? hits.reduce((s, h, j) => s + (teams[j] === i ? h : 0), 0) : hits[i]), rank = (back) => list.slice().sort((a, b) => value(b, back) - value(a, back) || points(b) - points(a) || a - b), first = rank(true), then = rank(false), high = Math.max(...wins);
      const rows = list.map((i) => { const won2 = el('span', { class: 'wins' }, stars(value(i, true))); return { i, won: won2, li: el('li', { style: `--i:${first.indexOf(i)}` }, teams ? el('span', { class: 'badge t' + i, html: i ? STAR : MOON }) : Cozy.token(players[i].color), el('span', { class: 'name' }, teams ? `The ${A.TEAMS[i].name}` : players[i].name), el('span', { class: 'hits' }, plural(points(i), 'hit')), won2) }; });
      board = el('div', { class: 'scores' }, el('h2', {}, `First to ${goal} rounds`), el('ol', { style: `--n:${list.length}` }, rows.map((r) => r.li)), el('p', {}, no + 2 >= limit ? 'The next round is the last one' : '')); board.turn = () => { board.turn = null; rows.forEach((r) => { r.li.style.setProperty('--i', then.indexOf(r.i)); r.won.replaceChildren(...stars(wins[r.i], won(r.i))); r.li.classList.toggle('lead', wins[r.i] === high && high > 0); }); Cozy.sound('good'); }; over.append(board); tellAll();
    };
    // most rounds wins; hits only decide between equals
    const ending = () => { const total = teams ? [0, 1].map((k) => wins[k] + hits.reduce((s, h, j) => s + (teams[j] === k ? h : 0), 0) / 10000) : wins.map((x, i) => x + Math.min(hits[i], 999) / 10000), out = { scores: players.map((_, i) => (teams ? total[teams[i]] : total[i])), text: (s, p) => `${plural(teams ? wins[teams[p.seat]] : wins[p.seat], 'round')}, ${plural(hits[p.seat], 'hit')}` }; if (teams && total[0] !== total[1]) out.title = `The ${A.TEAMS[total[0] > total[1] ? 0 : 1].name} win!`; return out; };

    /* ---------- what just happened ---------- */
    const hold = (frames) => { if (clock - stopAt > 0.35 || frames > 6) { stop = Math.max(stop, frames); stopAt = clock; } }, p = sound.play, heard = {
      wind: () => p('wind'), full: (e) => p('full'), throw: (e) => { p(e.kind === 'huge' ? 'huge' : 'throw', e.power); }, hit(e) { p('hit', [e.power, voice[e.i]]); hold(Math.round(3 + e.power * 3)); party.buzz(players[e.i], 90); party.buzz(players[e.by], 25); }, block: () => p('block'), boing: () => p('boing'), parry(e) { p('parry'); hold(3); party.buzz(players[e.i], 40); }, clash: () => p('clash'), catch(e) { p('catch'); party.buzz(players[e.i], 40); }, reach: () => p('reach'),
      thud: (e) => p('thud', e.power || 0), plop: () => p('plop'), flop: () => p('burst'), wobble: () => p('wobble'), topple: () => p('topple'), propped: () => p('propped'), pick: (e) => p(e.kind === 'plain' ? 'pick' : 'special'), return: () => p('catch'), special: () => p('special'), burst: () => p('burst'), sneeze: (e) => p('sneeze', voice[e.i]), spring: () => p('spring'), landed: () => p('landed'), trip: (e) => p('trip', voice[e.i]), dream: () => p('dream'), pop: () => p('pop'), freeze: (e) => p('freeze', voice[e.i]), caught: () => p('ahem'), meow: () => p('meow'), slurp: () => p('slurp'), spit: () => p('spit'), bonk: () => p('bonk', 0, 0.5),
      sleep(e) { p('sleep', voice[e.i], 0.2); chips[e.i].chip.classList.add('out'); hold(calm ? 5 : 9); if (!calm) slow = Math.max(slow, 18); party.buzz(players[e.i], 250); },
      warn(e) { p('tug'); setNote(e.last ? 'The last blanket goes!' : 'The blanket is being pulled away!', R.T.warn + 0.2, 'cold'); }, pull: () => p('pull'), guest(e) { if (e.kind === 'parent') p('steps'); if (e.kind === 'cat') p('meow'); setNote({ parent: 'Someone’s coming! Stand still!', cat: 'Here comes the cat!', lamp: 'The lamp is going out…' }[e.kind], e.seconds, e.kind === 'parent' ? 'still' : ''); }, enter(e) { if (e.kind === 'parent') { p('door'); setNote('Shhh… don’t move!', R.T.parent.on, 'still'); } if (e.kind === 'cat') p('door'); if (e.kind === 'lamp') { p('lamp'); setNote('Only the night lights glow', 2.6); } }, gone(e) { if (e.kind === 'parent') { p('shut'); p('giggle', 1.1); setNote(''); } if (e.kind === 'lamp') p('lampOn'); },
    };

    /* ---------- sixty times a second ---------- */
    const step = (dt) => {
      const now = performance.now(), jumped = now - lastStep > 400; lastStep = now; t += dt; clock += dt; if (w) view.remember();
      if (phase === 'intro') { if (t >= Cozy.ms(2900) / 1000) { phase = 'play'; t = 0; setCard(); tellAll(); party.countdown(); } return; }
      if (phase === 'score') { if (board.turn && t > 0.8) board.turn(); if (t > Cozy.ms(2700) / 1000 + 0.6) begin(); return; }
      if (stop > 0) { stop--; return; } if (slow > 0) { slow--; if (slow % 2) return; }
      players.forEach((q, i) => {
        const o = inputs[i], c = w.kids[i]; o.cancel = jumped || o.auto !== q.auto; if (o.auto !== q.auto) { o.auto = q.auto; minds[i] = AI.mind(Math.random); o.down = false; } if (q.auto) { AI.think(w, c, minds[i], options.level, minds, Math.random, dt, o); q.pad.taps.length = 0; if (phase === 'over') o.down = o.tap = false; return; }
        o.plain = false; o.x = q.pad.x; o.y = q.pad.y; o.down = q.pad.down('act'); o.tap = false; while (q.pad.pressed('act')) o.tap = true; if (phase === 'over' && o.tap && c.state === 'up') { view.hop(i); o.tap = false; }
      });
      w.hurry = players.every((q, i) => q.auto || w.kids[i].state !== 'up') && players.some((q) => !q.auto); const events = R.step(w, inputs, dt); for (const e of events) { view.on(e); heard[e.type]?.(e); }
      if (note) { noteLeft -= dt; note.lastChild.style.setProperty('--left', R.clamp(noteLeft / noteTotal, 0, 1)); if (noteLeft <= 0) setNote(''); }
      if (phase === 'play') { tellAll(); if (w.over) finish(); } else if (phase === 'over' && t > Cozy.ms(2300) / 1000 + 0.7) { if (ended()) return (result = ending()); showScore(); }
    };
    const draw = (part) => { if (phase === 'intro' || party.counting) players.forEach((q, i) => { if (!q.auto) while (q.pad.pressed('act')) if (view.hop(i)) sound.play('hop'); }); chips.forEach((c, i) => { if (c.name.textContent !== players[i].name) c.name.textContent = players[i].name; }); view.draw(part, phase); };
    window.fort = { step, draw, players, teams, extra, options, wins, hits, inputs, view, get phase() { return phase; }, get no() { return no; }, get result() { return result; }, set phaseTime(v) { t = v; } }; begin(); return party.loop({ step, draw, countdown: false });
  };

  window.party = Cozy.party({
    id: 'pillow-fort', title: 'Pillow Fort', tagline: 'A giant pillow fight. Stay awake the longest!', hint: 'Joystick to run, one button to throw.', min: 2, max: 8, computers: true, custom: true, mode: 'live',
    howTo: `<p>A pillow fight in a giant bedroom. Every hit costs a heart. No hearts left? Then you fall asleep. The last one awake wins the round.</p>
      <h3>Your phone</h3><ul><li>Joystick: run. You throw the way you look.</li><li>Tap the button for a quick throw, or hold it for a stronger one that flies further.</li><li>Walk over a pillow to pick it up. You carry one at a time.</li><li>Empty hands? Press at the right moment to catch a pillow.</li></ul>
      <h3>Good to know</h3><ul><li>Throw just before a pillow reaches you and you knock it away.</li><li>The pillow in your arms stops a quick throw from the front, but not a strong one.</li><li>Stand right behind a fort and you throw over it. Forts fall over after a few hits. Stand still next to a fallen cushion to prop it up again.</li><li>After a hit nothing can hurt you for a moment.</li><li>The blanket is pulled away from the edges. Cold feet cost a heart too, so stay on it.</li></ul>
      <h3>Special pillows</h3><ul><li><b>The big one</b> rolls through everything.</li><li><b>Feather bomb</b>: bursts into a cloud that makes everybody sneeze.</li><li><b>Boomerang</b>: flies over forts and comes back. You can throw it twice.</li></ul>
      <h3>Surprises</h3><ul><li><b>Someone’s coming!</b> Let go of everything and stand still until the door closes, or lose a heart.</li><li><b>The cat</b> walks through and pushes everything aside.</li><li><b>The lamp goes out</b> and only the night lights glow.</li></ul>
      <h3>Asleep?</h3><p>Then you dream. Float round the room and roll in a dream pillow now and then. It makes people stumble, but costs no heart.</p>`,
    options: [
      { id: 'mode', label: 'Play', value: 'solo', choices: [{ value: 'solo', label: 'Each alone' }, { value: 'teams', label: 'Two teams' }] },
      { id: 'hearts', label: 'Hearts', value: 3, choices: [2, 3, 4, 5].map((n) => ({ value: n, label: String(n) })) },
      { id: 'match', label: 'First to', value: 3, choices: [{ value: 2, label: '2 rounds' }, { value: 3, label: '3' }, { value: 5, label: '5' }] },
      { id: 'level', label: 'Computers play', value: 'medium', choices: [{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }] },
      { id: 'surprises', label: 'Surprises', value: 'on', choices: [{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }] },
      { id: 'extra', label: 'Extra hearts', value: 'off', choices: [{ value: 'off', label: 'Nobody' }, { value: 'pick', label: 'Choose who' }] },
    ],
    play,
  });
  // back in the lobby somebody may want other teams, so ask again; a rematch keeps them
  const { lobby } = party; party.lobby = function () { settled = false; return lobby.call(this); };
})();
