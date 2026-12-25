/* Leaf Blowers on the TV and the phones. The rules are in rules.js, the pictures in art.js and scene.js. This file runs a match: teams, rounds, messages, counting, prizes. */
(() => {
  'use strict';
  const { el } = Cozy, { rules: R, ai: AI, art: A, scene, sound } = Blow, clamp = R.clamp, rand = (a, b) => a + Math.random() * (b - a), plural = (n, s, p = s + 's') => `${n} ${n === 1 ? s : p}`, leavesOf = (n) => plural(n, 'leaf', 'leaves'), nth = (n) => n + (['th', 'st', 'nd', 'rd'][n] || 'th'), and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
  const INTRO = 3.6, STRONG = 1.7, memory = new Map(); let settled = ''; // teams and stronger blowers, kept for a rematch

  /* ---------- before a match: who is in which team, and who gets a stronger blower ---------- */
  const prepare = async ({ players, options, party, stage, signal }) => {
    const teams = options.teams === 'two', pick = options.strong === 'pick', info = players.map((p, i) => ({ team: i % 2, strong: false, ...memory.get(p.id), ready: false })); if (!pick) info.forEach((x) => (x.strong = false));
    const count = (t) => info.filter((x) => x.team === t).length, keep = () => players.forEach((p, i) => memory.set(p.id, { team: info[i].team, strong: info[i].strong })), kind = [teams, pick, players.map((p) => p.id)].join(); if (teams) for (const t of [0, 1]) if (!count(t)) info.findLast((x) => x.team !== t).team = t;
    if (settled === kind || (!teams && !pick)) { keep(); return info; }
    let left = false; const go = () => { left = true; }, start = el('button', { type: 'button', class: 'btn primary start', onclick: () => { Cozy.sound('tap'); go(); } }, 'Start blowing'), note = el('p'), root = el('div', { class: 'prepare' + (teams ? '' : ' solo') }); stage.replaceChildren(root);
    const change = (i, what) => { const x = info[i]; if (what === 'team') { if (count(x.team) < 2) return; x.team = 1 - x.team; x.ready = false; } if (what === 'strong') { x.strong = !x.strong; x.ready = false; } if (what === 'ready') x.ready = !x.ready; Cozy.sound(what === 'ready' ? 'good' : 'step'); draw(); };
    const draw = () => {
      const card = (p, i) => el('div', { class: 'person' + (info[i].ready ? ' ready' : '') }, A.portrait(p.color, 104, { strong: info[i].strong }), el('b', {}, p.name + (info[i].ready ? ' ✓' : '')), el('div', { class: 'do' }, teams ? el('button', { type: 'button', 'aria-label': `Move ${p.name} to the other team`, disabled: count(info[i].team) < 2, onclick: () => change(i, 'team') }, '⇄') : null, pick ? el('button', { type: 'button', class: info[i].strong ? 'on' : '', 'aria-pressed': String(info[i].strong), 'aria-label': `Stronger blower for ${p.name}`, onclick: () => change(i, 'strong') }, info[i].strong ? 'Strong ✓' : 'Strong') : null));
      const sides = teams ? [0, 1].map((t) => el('section', { class: 'side', style: `--c:${A.TEAMS[t].hex};--i:${A.TEAMS[t].ink}` }, el('h3', { html: emblem(t) + `<span>The ${A.TEAMS[t].name}</span>` }), el('div', { class: 'folk' }, players.map((p, i) => (info[i].team === t ? card(p, i) : null))))) : [el('section', { class: 'side' }, el('div', { class: 'folk' }, players.map(card)))], a = count(0), b = count(1);
      note.textContent = teams && a !== b ? `There are fewer ${A.TEAMS[a < b ? 0 : 1].name}, so their blowers are stronger.` : pick ? 'A stronger blower is nice for children. It reaches further and pushes harder.' : 'Change teams on your phone, or click here.';
      root.replaceChildren(el('h2', {}, teams ? 'Two teams, two big gardens' : 'Who gets a stronger blower?'), el('div', { class: 'sides' }, sides), note, start);
      players.forEach((p, i) => { const x = info[i]; party.show(p, x.ready ? { title: 'Ready!', text: 'Waiting for the others.', buttons: [{ id: 'ready', label: 'Wait, change something' }] } : { title: teams ? `You’re with the ${A.TEAMS[x.team].name}` : 'A stronger blower?', text: pick ? 'A stronger blower helps children, or anybody who wants an easier game.' : 'You share one big garden.', buttons: [...(teams ? [{ id: 'team', label: `Join the ${A.TEAMS[1 - x.team].name}`, off: count(x.team) < 2 }] : []), ...(pick ? [{ id: 'strong', label: 'Stronger blower', note: x.strong ? 'Yes' : 'No' }] : []), { id: 'ready', label: 'I’m ready', primary: true }] }); });
    };
    const off = party.phones.on('action', (person, a) => { const i = players.findIndex((p) => p.id === person.id); if (i >= 0 && a.button) change(i, a.button); }); draw();
    try { while (!left) { await party.wait(200); if (players.some((p) => !p.auto) && players.every((p, i) => p.auto || info[i].ready)) go(); } await party.wait(400); } finally { off(); }
    keep(); settled = kind; return info;
  };
  const emblem = (t) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${A.TEAMS[t].icon}"/></svg>`;

  const play = async (ctx) => {
    const { players, options, round: game, party, stage } = ctx, info = await prepare(ctx), M = players.length, teams = options.teams === 'two', side = teams ? info.map((x) => x.team) : players.map((_, i) => i), G = teams ? 2 : M, calm = Cozy.reducedMotion(), size = [0, 1].map((t) => side.filter((x) => x === t).length);
    const power = players.map((_, i) => (info[i].strong ? STRONG : 1) * (teams ? R.even(size[side[i]], size[1 - side[i]]) : 1));
    const canvas = el('canvas', { role: 'img', 'aria-label': 'Gardens seen from above, with people blowing leaves' }), over = el('div', { class: 'over' }); stage.replaceChildren(canvas, over);
    const folk = players.map((p, i) => ({ get name() { return p.name; }, color: p.color, badge: teams ? { ...A.TEAMS[side[i]], icon: new Path2D(A.TEAMS[side[i]].icon) } : null, away: () => p.away }));
    // a side is a person or a team; every round the gardens are dealt out again
    const sides = Array.from({ length: G }, (_, s) => (teams ? { name: A.TEAMS[s].name, hex: A.TEAMS[s].hex, ink: A.TEAMS[s].ink, icon: new Path2D(A.TEAMS[s].icon) } : { get name() { return players[s].name; }, hex: players[s].hex, ink: A.look(players[s].color).ink, icon: new Path2D(Cozy.COLORS[players[s].color].symbol) })), crew = sides.map((_, s) => players.filter((_, i) => side[i] === s)), owners = [], called = (s) => (teams ? `The ${sides[s].name}` : sides[s].name);
    const view = scene.create({ canvas, owners, folk, calm }), points = sides.map(() => 0), leaves = sides.map(() => 0), sums = players.map(() => ({})), inputs = players.map(() => ({ x: 0, y: 0, down: false })), route = Cozy.shuffle(R.IDS, Math.random); if (game === 1) route.sort((a, b) => (b === 'village') - (a === 'village')); while (route.length < options.rounds) route.push(route[route.length - 3]);
    const label = el('div', { class: 'round' }), clockEl = el('b', { class: 'time' }), hud = el('div', { class: 'hud' }, label, clockEl); over.append(hud);
    let no = -1, w = null, garden = [], minds = [], phase = 'intro', t = 0, last = 0, note = null, noteLeft = 0, card = null, board = null, seconds = -1, beat = 0, beats = 0, tellIn = 0, lead = [], count = null, result = null, prizes = 0, heard = 0;

    /* ---------- phones ---------- */
    const shown = players.map(() => ''), tell = (i, title, text = '', button = 'Blow') => { const p = players[i]; if (!p.person) return; const id = [title, text, button].join('|'); if (shown[i] === id) return; shown[i] = id; party.show(p, { view: 'pad', title, text, stick: true, me: { color: p.color, strong: info[i].strong, team: teams ? side[i] : null }, buttons: [{ id: 'act', label: button, hex: p.hex }] }); };
    const status = () => players.forEach((p, i) => {
      const q = w.people[i], g = garden[side[i]], mine = w.count[g], place = 1 + [...w.count].filter((v) => v < mine).length, low = Math.min(...[...w.count].filter((_, j) => j !== g)), gap = mine - low, where = teams || G === 2 ? (gap < 0 ? `You’re ahead by ${-gap}` : gap ? `Behind by ${gap}` : 'Exactly even') : `${nth(place)} of ${G}`;
      if (q.tumble > 0) return tell(i, 'Whoops!', 'Up again in a moment'); if (q.sheet > 0) return tell(i, 'Who turned off the light?', 'You walked into the washing'); if (q.cocoa) return tell(i, 'Mmm, cocoa!', 'Tap for one ENORMOUS puff', 'Huge puff'); if (w.net[g]) return tell(i, 'Garden full!', 'A net keeps new leaves out. Clean up!');
      tell(i, w.left <= 20 ? 'Last seconds!' : leavesOf(mine), w.left <= 20 ? `${leavesOf(mine)}. ${where}` : where);
    });
    const tellAll = () => players.forEach((p, i) => { const c = Cozy.COLORS[p.color].name.toLowerCase(), s = side[i];
      if (phase === 'intro') tell(i, 'This is you!', `${teams ? `${A.TEAMS[s].name}. ` : ''}Look for the ${c} ${A.HATS[p.color].name}`, 'Wave'); else if (phase === 'over' || phase === 'count') tell(i, 'Stop!', 'Look up, we’re counting', 'Wave'); else if (phase === 'done') tell(i, `${leavesOf(count.sum[garden[s]])} left`, options.rounds > 1 ? `${plural(points[s], 'point')} so far` : '', 'Wave'); });

    /* ---------- messages ---------- */
    const setNote = (text, sec, kind = '') => { note = text; noteLeft = sec; label.textContent = text || (options.rounds > 1 ? `Round ${no + 1} of ${options.rounds}` : 'Time'); hud.classList.remove('note', 'gold'); if (!text) return; void hud.offsetWidth; hud.classList.add('note'); if (kind) hud.classList.add(kind); hud.classList.toggle('long', text.length > 25); Cozy.announce(text); }; // in the clock itself, so a message never covers a garden
    const setCard = (...kids) => { card?.remove(); card = kids.length ? el('div', { class: 'title-card' }, ...kids) : null; if (card) over.append(card); };
    const face = () => { const s = Math.ceil(w.left - 1e-6); if (s === seconds) return; seconds = s; clockEl.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (s <= 5 && s > 0 && phase === 'play') { sound.play('tick'); hud.classList.remove('tick'); void hud.offsetWidth; hud.classList.add('tick'); } };

    /* ---------- the course of a match ---------- */
    const begin = () => {
      no++; garden = Cozy.shuffle(sides.map((_, s) => s), Math.random); garden.forEach((g, s) => { owners[g] = sides[s]; }); const evening = no > 2, place = R.PLACES[route[no]];
      w = R.create({ people: players.map((_, i) => ({ garden: garden[side[i]], power: power[i] })), gardens: G, place: route[no], seconds: options.time, surprises: options.surprises === 'on', random: Math.random }); minds = players.map(() => AI.mind(Math.random));
      phase = 'intro'; t = 0; beat = beats = 0; seconds = -1; lead = []; count = null; board?.remove(); board = null; setNote(''); hud.hidden = false; hud.classList.remove('last', 'tick'); view.begin(w, evening); size2();
      setCard(options.rounds > 1 ? el('small', {}, `Round ${no + 1} of ${options.rounds}`) : null, el('h2', {}, place.name), el('p', {}, evening ? 'In the evening, with the lamps on' : place.line)); Cozy.announce(`${place.name}. ${place.line}`); sound.play('round'); players.forEach((p) => p.pad.reset()); tellAll(); face();
    };
    const size2 = () => { const r = canvas.clientWidth && canvas.clientHeight ? Math.min(canvas.clientWidth / R.W, canvas.clientHeight / R.H) : 1; over.style.setProperty('--k', r); over.style.setProperty('--ox', (canvas.clientWidth - R.W * r) / 2 + 'px'); over.style.setProperty('--oy', (canvas.clientHeight - R.H * r) / 2 + 'px'); };
    const finish = () => { phase = 'over'; t = 0; setNote(''); setCard(el('h2', {}, 'Stop!'), el('p', {}, 'Blowers off. Now we count.')); Cozy.announce('Stop! Now we count.'); sound.hush(); sound.play('over'); w.people.forEach((p, i) => { for (const [k, v] of Object.entries(p.stats)) sums[i][k] = k === 'best' ? Math.max(sums[i][k] || 0, v) : (sums[i][k] || 0) + v; }); tellAll(); };
    /** Garden by garden, the fullest first. Every leaf flies to the sign, and the number is what really lay there. */
    const startCount = () => {
      phase = 'count'; t = 0; setCard(); hud.hidden = true; const lie = Array.from({ length: G }, () => []); for (let i = 0; i < w.n; i++) lie[w.own[i]].push(i); lie.forEach((l) => l.sort((a, b) => w.x[a] + w.y[a] * 0.6 - w.x[b] - w.y[b] * 0.6)); const sum = [...w.count], order = sum.map((_, g) => g).sort((a, b) => sum[b] - sum[a]);
      count = { sum, order, lie, at: 0, wait: 0.35, out: 0, got: 0, flying: [], numbers: [], time: clamp(11 / G, 1.15, 2.4), low: Math.min(...sum), dark: 0 }; nextGarden();
    };
    const nextGarden = () => { const g = count.order[count.at]; count.out = 0; count.got = 0; count.t = 0; count.rest = 0; count.now = { garden: g, n: 0, pop: 0, best: false, place: '' }; count.numbers.push(count.now); };
    const counting = (dt) => {
      const c = count, g = c.order[c.at], list = c.lie[g], at = view.post(g); c.dark = Math.min(1, c.dark + dt * 3); c.now.pop = Math.max(0, c.now.pop - dt * 7); if ((c.wait -= dt) > 0) return; c.t += dt; const due = Math.min(list.length, Math.ceil((c.t / c.time) * list.length));
      while (c.out < due) { const i = list[c.out++]; c.flying.push({ x: w.x[i], y: w.y[i], tx: at.x, ty: at.y, t: 0, r: w.rot[i], look: w.look[i], kind: w.kind[i], worth: R.WORTH[w.kind[i]] }); w.kind[i] = 3; }
      for (const f of c.flying) if ((f.t += dt) >= 0.42 && !f.done) { f.done = true; c.now.n += f.worth; c.now.pop = 1; f.worth > 1 ? sound.play('countGold') : sound.play('count', Math.floor((c.now.n / Math.max(1, c.sum[g])) * 9)); } c.flying = c.flying.filter((f) => !f.done);
      if (c.out >= list.length && !c.flying.length) { if (!c.rest) { c.now.best = c.sum[g] === c.low; c.now.place = `${nth(1 + c.sum.filter((v) => v < c.sum[g]).length)}  ${owners[g].name}`; c.now.pop = 1.4; c.now.best ? sound.play('best') : sound.play('total', c.at); if (c.now.best) { const m = scene.heart(w, g, 0.6); confetti(m.x, m.y, g); } } c.rest += dt; if (c.rest > (c.at === G - 1 ? 1.3 : 0.42)) { if (++c.at < G) { c.wait = 0.05; nextGarden(); } else done(); } }
    };
    const confetti = (x, y, g) => { for (let i = 0; i < 46; i++) view.spark('paper', x + rand(-30, 30), y - 20, { vx: rand(-330, 330), vy: rand(-460, -80), g: 430, drag: 1.1, rot: rand(0, 6), vr: rand(-8, 8), life: rand(1.4, 2.8), r: rand(5, 9), color: Cozy.pick([owners[g].hex, '#f4b53f', '#fff1d6', '#e97fa9']) }); };
    const done = () => {
      phase = 'done'; t = 0; const { sum, low } = count, best = sides.map((_, s) => s).filter((s) => sum[garden[s]] === low); sides.forEach((_, s) => { points[s] += teams ? (best.length === 1 && best[0] === s ? 1 : 0) : sum.filter((v) => v > sum[garden[s]]).length; leaves[s] += sum[garden[s]]; }); lead = best;
      const names = best.map(called), title = best.length === G ? 'All gardens are the same!' : teams ? `${names[0]} have the cleanest garden!` : `${and(names)} ${names.length > 1 ? 'have' : 'has'} the cleanest garden!`, list = R.awards(w.people.map((p) => p.stats), players.map((_, i) => sum[garden[side[i]]]), 3), rank = sides.map((_, s) => s).sort((a, b) => points[b] - points[a] || leaves[a] - leaves[b]);
      board = el('div', { class: 'awards' }, el('h2', {}, title), options.rounds > 1 ? el('ol', { class: 'standing', 'aria-label': 'Points so far' }, rank.map((s) => el('li', {}, teams ? el('span', { class: 'emblem', style: `--c:${sides[s].hex};--i:${sides[s].ink}`, html: emblem(s) }) : Cozy.token(players[s].color), el('span', {}, sides[s].name), el('b', {}, String(points[s]))))) : null, el('ul', {}, list.map((a, i) => el('li', { style: `--i:${i}` }, Cozy.token(players[a.i].color), el('div', {}, el('b', {}, a.name), el('span', {}, `${players[a.i].name} ${a.text}`)))))); over.append(board); Cozy.announce(title); prizes = list.length; heard = 0; tellAll();
    };
    const ending = () => {
      const kept = R.awards(sums, players.map((_, i) => leaves[side[i]]), 3).filter((a) => a.name !== 'Cleanest path').slice(0, 2).map((a) => `${a.name}: ${players[a.i].name}`).join('. '), body = options.rounds > 1 && kept ? `${kept}.` : undefined, value = (s) => points[s] * 100000 - leaves[s], text = (_, p) => { const s = side[players.indexOf(p)]; return options.rounds > 1 ? `${teams ? plural(points[s], 'round') + ' won' : plural(points[s], 'point')}, ${leavesOf(leaves[s])}` : leavesOf(leaves[s]); };
      const out = { scores: players.map((_, i) => value(side[i])), text, body }; if (teams) { const a = value(0), b = value(1); if (a !== b) { const s = a > b ? 0 : 1; out.title = `The ${sides[s].name} win!`; out.cheer = crew[s].some((p) => !p.computer); } } return out;
    };

    /* ---------- what just happened ---------- */
    const at = (i) => { const v = view.view()[i]; return [v.x, v.y]; }, WARN = { wind: ['The wind is turning!', 'windWarn'], dog: ['Watch out, a dog!', 'bark'], washing: ['Washing on the loose!', 'washing'], hedgehog: ['Here comes a hedgehog', 'sleepy'] };
    const happened = {
      gust(e) { view.puff(e); sound.play('gust', e.power, e.huge); if (e.huge) { view.say('WHOOOSH!', e.x, e.y - 96, { r: 54, color: '#fff2b8' }); } party.buzz(players[e.i], e.huge ? 60 : 20); }, empty() { sound.play('empty'); }, hop() { sound.play('hop'); },
      tumble(e) { sound.play('tumble'); sound.play('hat'); view.dust(e.x, e.y, 9, 110); view.stars(e.x, e.y - 60, 5); const words = { dog: 'Woof!', hedgehog: 'Ouch!', duel: 'Pfff!', gust: Cozy.pick(['My hat!', 'Whoa!', 'Oops!']) }; view.say(words[e.why], e.x, e.y - 112, { r: 27, color: '#fff6e2', life: 1 }); party.buzz(players[e.i], 80); },
      duel() { sound.play('duel'); }, duelEnd(e) { sound.play('duelEnd'); view.quake(5); view.dust(e.x, e.y - 14, 16, 190); if (e.tie) view.say('Both!', e.x, e.y - 60, { r: 40, color: '#ffe27a' }); },
      brew() { sound.play('brew'); if (w.t < 20) setNote('Fresh cocoa next door!', 4.5); }, cocoa(e) { sound.play('cocoa'); view.stars(e.x, e.y - 30, 8); view.say('Slurp!', e.x, e.y - 74, { r: 30, color: '#fff6e2' }); party.buzz(players[e.i], 30); },
      net(e) { sound.play('net'); const s = view.post(e.garden); view.say('Net up!', clamp(s.x, 110, R.W - 110), s.y > 470 ? s.y - 60 : s.y + 74, { r: 26, color: '#ffd7c4' }); }, open() { sound.play('open'); }, bounce(e) { sound.play('bounce'); if (Math.random() < 0.3) view.spark('star', e.x, e.y - e.z, { life: 0.3, r: 7, color: '#fffdf4' }); },
      gold(e) { sound.play('gold'); setNote(`Gold for ${owners[e.garden].name}: counts as 10`, 4.5, 'gold'); view.stars(e.x, e.y - 120, 14); }, goldOver() { sound.play('goldOver'); },
      warn(e) { const [text, s] = WARN[e.kind]; sound.play(s); setNote(text, e.kind === 'hedgehog' ? 3.4 : 3.2); }, guest(e) { if (e.kind === 'dog') sound.play('bark'); if (e.kind === 'washing') sound.play('washing'); }, leap() { sound.play('leap'); }, splash(e) { sound.play('splash'); view.dust(e.x, e.y, 22, 240); view.quake(6); view.say('Woooof!', e.x, e.y - 90, { r: 40, color: '#ffe9b8' }); }, woof() { sound.play('bark'); },
      covered(e) { sound.play('covered'); view.say(e.what === 'sock' ? 'Bah, a sock!' : 'Hey!', e.x, e.y - 112, { r: 28 }); }, sleep() { sound.play('sleepy'); setNote('Shhh, it’s sleeping!', 4); }, woke(e) { sound.play('woke'); view.say('Grrr!', e.x, e.y - 50, { r: 36, color: '#ffd23e' }); if (e.i >= 0) setNote(`${players[e.i].name} woke the hedgehog!`, 3); }, prick(e) { sound.play('prick'); }, slept() {},
      puff(e) { sound.play('puff'); for (const q of w.things) if (q.garden >= 0) view.dust(q.x, q.y - 40, 9, 90, '#fff3e2', 13); },
      last() { hud.classList.add('last'); setNote('The last 20 seconds!', 3, 'gold'); sound.play('last'); beat = 0.4; beats = 0; }, over() {},
    };

    /* ---------- sixty times a second ---------- */
    const wave = (i) => { if (view.view()[i].hop > 0) return; view.hop(i); sound.play('hello', i); };
    const step = (dt) => {
      t += dt; view.before(); if (phase !== 'play') players.forEach((p, i) => { if (p.auto) { if (phase === 'intro' && Math.random() < dt * 0.4) wave(i); p.pad.taps.length = 0; } else while (p.pad.pressed('act')) wave(i); });
      if (phase === 'intro') { if (t >= INTRO) { phase = 'play'; t = 0; setCard(); shown.fill(''); status(); party.countdown(); } return; }
      if (phase === 'over') { R.settle(w, dt); if (t > 1.8) { startCount(); } return; }
      if (phase === 'count') { counting(dt); return; }
      if (phase === 'done') { count.dark = Math.max(0, count.dark - dt * 2); if (heard < prizes && t > 0.8 + heard * 0.5) { heard++; sound.play('award'); } lead.forEach((s) => players.forEach((_, i) => { if (side[i] === s && Math.random() < dt * 3.5) view.hop(i); })); if (t > 4.4 + prizes * 0.75) { if (no + 1 < options.rounds) begin(); else return (result = ending()); } return; }
      players.forEach((p, i) => { const o = inputs[i], { pad } = p; if (p.auto) { AI.think(w, i, minds[i], options.level, Math.random, dt, o); pad.taps.length = 0; } else { o.x = pad.x; o.y = pad.y; const quick = pad.pressed('act'); o.down = pad.down('act') || (quick && !w.people[i].down); } }); // a tap shorter than one step still counts
      for (const e of R.step(w, inputs, dt)) happened[e.type]?.(e); face(); if ((tellIn -= dt) <= 0) { tellIn = 0.25; status(); const low = Math.min(...w.count); lead = [...w.count].map((v, g) => (v === low ? g : -1)).filter((g) => g >= 0); if (lead.length === G) lead = []; }
      if (note && (noteLeft -= dt) <= 0) setNote(''); if (w.last && !w.over && (beat -= dt) <= 0) { const m = 1 - w.left / R.T.last; sound.play('beat', beats++, m); beat += 0.25 - m * 0.075; } if (w.over) finish();
    };
    const draw = (part) => {
      const now = performance.now(), dt = Math.min(0.05, last ? (now - last) / 1000 : 0), run = phase === 'play' && !party.frozen; last = now; if (party.counting) players.forEach((p, i) => { if (!p.auto) while (p.pad.pressed('act')) wave(i); });
      if (!party.paused) view.animate(dt, run); const c = count, g2 = (s) => garden[s], resized = view.draw(run ? part : 1, phase === 'count' || phase === 'done' ? { fold: true, still: true, signs: phase === 'count', focus: phase === 'count' ? c.now.garden : -1, dark: c.dark, flying: c.flying, numbers: c.numbers, value: (g) => (c.order.indexOf(g) < c.at || (g === c.now.garden && c.rest) ? c.sum[g] : '?'), lead: phase === 'done' ? lead.map(g2) : [], cheer: phase === 'done' ? players.map((_, i) => i).filter((i) => lead.includes(side[i])) : [] } : { lead, still: phase === 'over', cheer: phase === 'intro' ? players.map((_, i) => i) : [] }); if (resized) size2();
      if (run && Cozy.settings.sound) sound.air(w.people.map((p) => (p.on ? Math.min(1.3, 0.8 + p.power * 0.2) : 0)), w.stir, w.guest?.kind === 'wind' && w.guest.phase === 'on' ? w.guest.k : 0); else sound.hush();
    };
    window.leafblowers = { get w() { return w; }, get phase() { return phase; }, get no() { return no; }, points, leaves, players, side, get garden() { return garden; }, get count() { return count; }, route, view, step, draw };
    try { begin(); return await party.loop({ step, draw, countdown: false }); } finally { sound.hush(); }
  };

  window.party = Cozy.party({
    id: 'leaf-blowers', title: 'Leaf Blowers', tagline: 'Blow your leaves into somebody else’s garden.', hint: 'Hold to blow, tap for a big gust.', min: 2, max: 8, computers: true, custom: true, mode: 'live',
    howTo: `<p>It’s autumn. When the time is up, the garden with the <b>fewest leaves</b> wins the round.</p>
      <h3>Your phone</h3><ul><li><b>Joystick:</b> walk. You blow the way you look.</li><li><b>Hold the button:</b> blow. Walk sideways or backwards and you keep blowing the same way.</li><li><b>Tap the button:</b> one big gust. It lifts leaves over fences and knocks people over. The ring at your feet shows when it’s ready again.</li></ul>
      <h3>Good to know</h3><ul><li><b>Cocoa</b> stands in every garden, but you can only drink it at somebody else’s. It gives you one enormous puff.</li><li>The sign at each garden shows how many leaves lie there. The crown marks the cleanest.</li><li><b>Garden full?</b> With far more than a fair share, a net goes up. Nothing more can be blown in until that garden is tidy, and its owner gets gusts twice as fast.</li><li>Wet leaves are heavy. The golden leaf counts as ten.</li><li>Don’t wake the hedgehog.</li></ul>
      <p>Alone, every garden with more leaves than yours is a point. With teams, each round won counts. If it’s even, the fewest leaves in all rounds decide.</p>`,
    options: [{ id: 'teams', label: 'Play', value: 'solo', choices: [{ value: 'solo', label: 'Alone' }, { value: 'two', label: 'Two teams' }] }, { id: 'rounds', label: 'Rounds', value: 3, choices: [{ value: 1, label: '1' }, { value: 3, label: '3' }, { value: 5, label: '5' }] }, { id: 'time', label: 'Round length', value: 120, choices: [{ value: 90, label: '1½ min' }, { value: 120, label: '2 min' }, { value: 180, label: '3 min' }] },
      { id: 'level', label: 'Computer skill', value: 'medium', choices: [{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }] }, { id: 'surprises', label: 'Surprises', value: 'on', choices: [{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }] }, { id: 'strong', label: 'Stronger blower', value: 'none', choices: [{ value: 'none', label: 'Nobody' }, { value: 'pick', label: 'Choose' }] }],
    play,
  });
})();
