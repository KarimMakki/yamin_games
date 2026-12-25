/* Magpies on the TV and the phones. The rules are in rules.js; this file shows what they say. */
(() => {
  'use strict';
  const { el } = Cozy, R = Magpie, A = MagpieArt, { put, ball, oval } = A, { T, KINDS, W, H } = R, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a), plural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`, nth = (n) => n + (['th', 'st', 'nd', 'rd'][n] || 'th'), and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`);
  const INTRO = 3.4, SPARE = ['Bramble', 'Clover', 'Thistle', 'Juniper'];

  /** Who flies for which nest. Teams that come up short get a computer bird. */
  const cast = (players, mode) => {
    const birds = players.map((p) => ({ player: p, get name() { return p.name; }, color: p.color, team: p.seat })); if (mode === 'solo') return birds;
    const N = players.length, size = mode === 'pairs' ? 2 : Math.max(2, Math.ceil(N / 2)), teams = mode === 'pairs' ? Math.max(2, Math.ceil(N / 2)) : 2, order = Cozy.shuffle(birds.map((_, i) => i), Math.random).sort((a, b) => players[a].computer - players[b].computer);
    // people are dealt out first: in pairs two at a time, in two teams in turn
    order.forEach((i, k) => { birds[i].team = mode === 'pairs' ? k >> 1 : k % 2; }); const free = Object.keys(Cozy.COLORS).filter((c) => !players.some((p) => p.color === c));
    for (let t = 0, n = 0; t < teams; t++) while (birds.filter((b) => b.team === t).length < size) { const pad = new Cozy.Pad(), color = free[n % free.length]; birds.push({ player: { pad, auto: true, computer: true, color, name: SPARE[n] }, name: SPARE[n], color, team: t, spare: true }); n++; }
    return birds;
  };

  const play = async ({ players, options, round: game, party, stage, signal }) => {
    const canvas = el('canvas', { role: 'img', 'aria-label': 'A village seen from above, with magpies and their nests' }), g = canvas.getContext('2d', { alpha: false }), over = el('div', { class: 'over' }), calm = Cozy.reducedMotion(); stage.replaceChildren(canvas, over);
    const birds = cast(players, options.teams), N = birds.length, teams = 1 + Math.max(...birds.map((b) => b.team)), crew = Array.from({ length: teams }, (_, t) => birds.filter((b) => b.team === t)), solo = options.teams === 'solo', gentle = options.rules === 'gentle';
    const who = (t) => crew[t].map((b) => b.name).join(' & '), total = crew.map(() => 0), sums = birds.map(() => ({})), route = R.route(options.rounds, Math.random, game === 1), styles = birds.map(() => Cozy.pick(MagpieAI.styles));
    const label = el('div', { class: 'round' }), time = el('b', { class: 'time' }), hud = el('div', { class: 'hud' }, label, time); over.append(hud);
    let no = -1, w = null, view = [], minds = [], phase = 'intro', t = 0, clock = 0, last = 0, shake = 0, bits = [], note = null, noteLeft = 0, noteTotal = 1, card = null, cards = null, beat = 0, beats = 0, homes = [], pops = [], jars = [], tally = null, result = null, seconds = -1;
    const inputs = birds.map(() => ({ x: 0, y: 0, down: false }));

    /* ---------- phones ---------- */
    const shown = birds.map(() => ''), shownAt = birds.map(() => -9), tell = (i, title, text = '', button = 'Swoop', now = false) => { const { player: p } = birds[i]; if (!p.person) return; const key = [title, text, button].join('|'); if (shown[i] === key || (!now && clock - shownAt[i] < 0.16)) return; shown[i] = key; shownAt[i] = clock; party.show(p, { view: 'pad', title, text, stick: true, buttons: [{ id: 'act', label: button, hex: Cozy.COLORS[p.color].hex }] }); };
    const status = (i) => {
      const b = w.birds[i], own = w.nests[b.team], q = b.target, load = R.worth(b.load), held = b.down && b.held > T.tap, act = held ? 'Let go!' : b.pulling >= 0 ? 'Pulling…' : q ? (R.fits(b, q) ? 'Grab' : 'Too heavy') : b.load.length ? 'Swoop' : 'Swoop';
      if (b.dizzy > 0) return tell(i, b.wet > 0 ? 'Soaked!' : 'Ouch!', 'One moment…', 'Swoop'); if (own.raider >= 0) return tell(i, 'Thief at your nest!', `Chase ${birds[own.raider].name} away!`, act); if (b.pulling >= 0) return tell(i, 'Stealing…', 'Fly off before they come home', act);
      if (load) return tell(i, `Carrying ${load}`, R.weight(b) > 5 ? 'Heavy! Bring it home' : 'Bring it home', act); tell(i, own.pile.length ? `Your nest: ${R.worth(own.pile)}` : 'Find something shiny!', w.last ? 'The last seconds!' : own.pile.length ? 'Fetch some more' : 'Tap to grab, hold to swoop', act);
    };
    const tellAll = () => birds.forEach((b, i) => {
      const c = Cozy.COLORS[b.color].name.toLowerCase(), mates = crew[b.team].filter((x) => x !== b);
      if (phase === 'intro') tell(i, `You’re the ${c} magpie`, mates.length ? `With ${and(mates.map((x) => x.name))}. Look for the ${A.HATS[b.color]}` : `Look for the ${A.HATS[b.color]}. Press to call`, 'Call', true);
      else if (phase === 'over' || phase === 'count') tell(i, 'Counting the nests…', 'Look at the big screen', 'Call', true); else if (phase === 'done') { const at = 1 + total.filter((x) => x > total[b.team]).length; tell(i, `${plural(tally.sum[b.team], 'point')} this round`, options.rounds > 1 ? `${total[b.team]} in total, ${nth(at)} place` : '', 'Call', true); }
    });

    /* ---------- sizes and pictures ---------- */
    let k = 1, ox = 0, oy = 0, size = '', ground, things, looks, nests, signs = [];
    const measure = () => {
      const ratio = Math.min(2, devicePixelRatio), cw = Math.max(2, Math.round(canvas.clientWidth * ratio)), ch = Math.max(2, Math.round(canvas.clientHeight * ratio)), here = route[no], key = [cw, ch, here.place, here.evening].join(); if (key === size) return; size = key;
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; } k = Math.min(cw / W, ch / H); ox = (cw - W * k) / 2; oy = (ch - H * k) / 2; over.style.setProperty('--k', k / ratio); over.style.setProperty('--ox', ox / ratio + 'px'); over.style.setProperty('--oy', oy / ratio + 'px');
      ground = null; ground = MagpiePlaces.paint(here.place, here.evening, cw, ch, k, ox, oy); looks = birds.map((b) => A.look(b.color)); A.hats(Math.min(3, k * 1.3)); things = A.things(k * 1.25); nests = crew.map((c) => A.nest(c.map((b) => looks[birds.indexOf(b)]), here.place, k * 1.1)); signs = []; pills = [];
    };
    let pills = [];
    const fit = (c, name, wide) => { while (name.length > 3 && c.measureText(name).width > wide) name = name.slice(0, -1).trimEnd(); return name; };
    const pill = (i) => { // the name above a bird
      const { name, color } = birds[i], l = looks[i]; if (pills[i]?.name === name) return pills[i].pic; g.font = '800 21px Nunito'; let short = fit(g, name, 112); if (short !== name) short += '…'; const wide = g.measureText(short).width + 42;
      const pic = A.sprite(wide + 8, 38, wide / 2 + 4, 19, k * 1.3, (d) => { d.fillStyle = A.CREAM; A.box(d, -wide / 2 - 2.5, -16.5, wide + 5, 33, 16.5); d.fillStyle = Cozy.COLORS[color].hex; A.box(d, -wide / 2, -14, wide, 28, 14); d.fillStyle = l.ink; d.save(); d.translate(-wide / 2 + 7, -9.5); d.scale(0.8, 0.8); d.fill(l.path); d.restore(); d.font = '800 21px Nunito'; d.textBaseline = 'middle'; d.fillText(short, -wide / 2 + 31, 1); }); pills[i] = { name, pic }; return pic;
    };
    const sign = (n) => { // whose nest, and what it is worth
      const name = who(n.i), value = String(R.worth(n.pile)), sum = R.worth(n.pile), lead = sum > 0 && w.nests.every((o) => o === n || R.worth(o.pile) < sum), key = name + value + lead; if (signs[n.i]?.key === key) return signs[n.i].pic;
      g.font = '800 20px Nunito'; let short = fit(g, name, solo ? 104 : 200); if (short !== name) short += '…'; const a = g.measureText(short).width; g.font = '400 27px Caprasimo'; const b = g.measureText(value).width + (lead ? 29 : 0), wide = a + b + 34;
      const pic = A.sprite(wide + 10, 48, wide / 2 + 5, 22, k * 1.25, (d) => { d.fillStyle = 'rgba(50,30,20,.35)'; A.box(d, -wide / 2, -13, wide, 34, 11); d.fillStyle = lead ? '#ffe3a1' : '#fff1d6'; A.box(d, -wide / 2, -17, wide, 34, 11); d.fillStyle = '#352018'; d.textBaseline = 'middle'; d.font = '800 20px Nunito'; d.fillText(short, -wide / 2 + 12, 1); d.font = '400 27px Caprasimo'; d.fillText(value, wide / 2 - 12 - g.measureText(value).width, 1); if (lead) { d.save(); d.translate(wide / 2 - b + 2, 1); d.scale(0.44, 0.44); put(d, things.crown[0]); d.restore(); } }); signs[n.i] = { key, pic }; return pic;
    };
    const thing = (q, x, y, s = 1, sy = s, rot = 0) => { const pic = things[q.kind]; g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(s, sy); put(g, pic[(q.id || 0) % pic.length]); g.restore(); };

    /* ---------- feathers, sparkles, words ---------- */
    const spark = (kind, x, y, o) => { if (bits.length > 300) bits.shift(); bits.push({ kind, x, y, vx: 0, vy: 0, g: 0, drag: 1, rot: 0, vr: 0, t: 0, life: 0.6, r: 6, ...o }); }, zOf = (b) => 26 + 30 * clamp(Math.hypot(b.vx, b.vy) / 330, 0, 1), at = (b) => [b.x, b.y - zOf(b)];
    const feathers = (i, x, y, n, force) => { for (let j = 0; j < n; j++) { const a = rand(0, TAU), v = force * rand(0.3, 1); spark('feather', x, y, { color: j % 3 ? looks[i].hex : '#fffaf0', vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, g: 130, drag: 2.4, rot: rand(0, 6), vr: rand(-4, 4), life: rand(0.8, 1.7), r: rand(8, 13) }); } };
    const twinkle = (x, y, n, far = 26, color = '#fff6c9') => { for (let j = 0; j < n; j++) spark('star', x + rand(-far, far), y + rand(-far, far) * 0.7, { life: rand(0.35, 0.8), r: rand(6, 12), color, t: -rand(0, 0.15) }); }, drops = (x, y, n, v) => { for (let j = 0; j < n; j++) spark('dot', x, y, { vx: rand(-v, v), vy: rand(-v * 1.2, -v * 0.2), g: 620, life: rand(0.35, 0.7), r: rand(3, 6), color: j % 2 ? '#d9f2fa' : '#8fcbe0' }); }, dust = (x, y, n, color = '#fff6e2') => { for (let j = 0; j < n; j++) spark('smoke', x + rand(-14, 14), y + rand(-6, 6), { vx: rand(-60, 60), vy: rand(-34, 4), drag: 2.4, life: rand(0.3, 0.7), r: rand(6, 12), color }); };
    const say = (text, x, y, color, big = 30, life = 1.3) => spark('text', x, y, { text, color, vy: -52, drag: 1.4, life, r: big });

    /* ---------- the course of a game ---------- */
    const setNote = (text, sec, kind = '') => { note?.remove(); note = null; if (!text) return; note = el('div', { class: 'say-now ' + kind, role: 'status' }, text); noteLeft = noteTotal = sec; over.append(note); };
    const setCard = (...kids) => { card?.remove(); card = kids.length ? el('div', { class: 'title-card' }, ...kids) : null; if (card) over.append(card); };
    const begin = () => {
      no++; const here = route[no], place = R.PLACES[here.place]; w = R.create({ birds: birds.map((b) => ({ team: b.team })), place: here.place, seconds: options.time, gentle, surprises: options.surprises === 'on', random: Math.random }); minds = birds.map((b, i) => MagpieAI.mind(Math.random, styles[i]));
      phase = 'intro'; t = 0; shake = 0; bits = []; pops = []; jars = []; beat = beats = 0; tally = null; seconds = -1; homes = w.nests.map(() => ({ bump: 0, close: 0, run: 0, ran: 0 })); cards?.remove(); cards = null; setNote(''); hud.hidden = false; hud.classList.remove('last'); label.textContent = options.rounds > 1 ? `Round ${no + 1} of ${options.rounds}` : place.name;
      view = w.birds.map((b) => ({ px: b.x, py: b.y, flap: rand(0, 6), beat: 0, wing: 0, tilt: 0, face: b.face, swing: 0, sv: 0, vx: 0, blink: rand(1, 4), hop: 0, hv: 0, talk: 0, tag: 0, z: 0, sq: 0, sqv: 0, puff: 0, fold: 0 }));
      const line = here.evening ? 'By evening, with the lamps lit.' : place.line; setCard(options.rounds > 1 ? el('small', {}, `Round ${no + 1} of ${options.rounds}`) : null, el('h2', {}, place.name), el('p', {}, line)); Cozy.announce(`${place.name}. ${line}`); MagpieSound.play('round'); birds.forEach((b) => b.player.pad.reset()); measure(); tellAll(); clockFace();
    };
    const clockFace = () => { const s = Math.ceil(w.left - 1e-6); if (s === seconds) return; seconds = s; time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    const finish = () => { phase = 'over'; t = 0; setNote(''); setCard(el('h2', {}, 'Time’s up!'), el('p', {}, 'Only what is in a nest counts.')); Cozy.announce('Time is up'); MagpieSound.play('over'); birds.forEach((b, i) => { for (const [key, v] of Object.entries(w.birds[i].stats)) sums[i][key] = key === 'best' ? Math.max(sums[i][key] || 0, v) : (sums[i][key] || 0) + v; }); tellAll(); };
    const count = () => { // one treasure from every nest at a time
      phase = 'count'; t = 0; setCard(); hud.hidden = true; bits = []; pops = []; view.forEach((v) => { v.fold = v.tilt = 0; }); const sum = w.nests.map((n) => R.worth(n.pile)), most = Math.max(1, ...w.nests.map((n) => n.pile.length)); tally = { sum, most, high: Math.max(...sum), step: clamp(6.2 / most, 0.07, 0.26), n: 0, at: 0, up: sum.map(() => 0), left: sum.map(() => 0), unit: Math.min(9, 356 / Math.max(1, ...sum)), stack: sum.map(() => []), best: [], hop: 0 }; tellAll();
    };
    const done = () => {
      phase = 'done'; t = 0; tally.best = tally.sum.map((s, i) => i).filter((i) => tally.sum[i] === tally.high && tally.high > 0); tally.sum.forEach((s, i) => { total[i] += s; }); const names = tally.best.map(who), prizes = R.awards(w, 3);
      const title = !names.length ? 'Not a single shiny thing!' : `${and(names)} ${names.length > 1 || crew[tally.best[0]].length > 1 ? 'have' : 'has'} the richest nest!`; cards = el('div', { class: 'awards' }, el('h2', {}, title), el('ul', {}, prizes.map((a, i) => el('li', { style: `--i:${i}` }, Cozy.token(birds[a.i].color), el('div', {}, el('b', {}, a.name), el('span', {}, `${birds[a.i].name} ${a.text}`)))))); over.append(cards); Cozy.announce(title); MagpieSound.play('round'); tallyPrizes = prizes.length; heard = 0;
      for (const i of tally.best) { const x = column(i); for (let j = 0; j < 34; j++) spark('paper', x, 250, { vx: rand(-260, 260), vy: rand(-420, -80), g: 420, drag: 1.2, rot: rand(0, 6), vr: rand(-8, 8), life: rand(1.3, 2.6), r: rand(5, 9), color: Cozy.pick([Cozy.COLORS[crew[i][0].color].hex, '#f4b53f', '#fff1d6', '#e97fa9']) }); } tellAll();
    };
    let tallyPrizes = 0, heard = 0;
    const ending = () => {
      const best = R.awards({ birds: sums.map((stats) => ({ stats })) }, 2).map((a) => `${a.name}: ${birds[a.i].name}`).join('. '), high = Math.max(...total), top = total.map((_, i) => i).filter((i) => total[i] === high), body = options.rounds > 1 && best ? `${best}.` : undefined;
      if (solo) return { scores: players.map((p) => total[p.seat]), text: (s) => plural(s, 'point'), body };
      const people = top.flatMap((i) => crew[i]).filter((b) => !b.player.computer), names = top.map(who); if (top.every((i) => crew[i].every((b) => b.spare))) return { title: `${names[0]} win!`, body: `The computers had ${plural(high, 'point')}, you had ${Math.max(...total.filter((x) => x < high), 0)}. Try again!`, cheer: false };
      return { scores: players.map((p) => total[birds.find((b) => b.player === p).team]), text: (s) => plural(s, 'point'), title: `${and(names)} win!`, body, cheer: people.length > 0 };
    };

    /* ---------- what just happened ---------- */
    const chat = (i, n = 4, vol = 0.1) => { view[i].talk = n * 0.07; MagpieSound.play('chat', 0.84 + (i % 8) * 0.06, n, vol); };
    const happened = {
      appear(e) { spark('ring', e.x, e.y, { r: 30, life: 0.5, color: '#fffaf0' }); }, plink(e) { MagpieSound.play('plink', e.kind); if (KINDS[e.kind].big) dust(e.x, e.y, 5); },
      grab(e) { MagpieSound.play('grab', e.kind); view[e.i].sqv += 5; twinkle(e.x, e.y - 8, KINDS[e.kind].big ? 9 : 4); if (e.from === 'duck') MagpieSound.play('quack'); if (KINDS[e.kind].big) say(e.kind === 'egg' ? 'The golden egg!' : `A ${e.kind}!`, e.x, e.y - 118, '#fff2b8', 27); party.buzz(birds[e.i].player, 15); }, heavy(e) { MagpieSound.play('heavy'); say('Too heavy!', w.birds[e.i].x, w.birds[e.i].y - 112, '#fffaf0', 24, 0.9); }, drop() { MagpieSound.play('drop'); },
      home(e) { const n = w.nests[e.nest], h = homes[e.nest]; h.bump = 1; h.run = clock - h.ran > 1.6 ? 0 : h.run + 1; h.sum = h.run ? h.sum + e.worth : e.worth; h.ran = clock; MagpieSound.play('home', Math.min(10, h.run + (e.worth > 8 ? 2 : 0)), e.kind); pops.push({ q: e, x0: w.birds[e.i].x, y0: w.birds[e.i].y, n, t: 0 }); twinkle(n.x, n.y - 18, e.worth > 8 ? 14 : 3, 40); if (!e.left && h.sum > 1) say('+' + h.sum, n.x + (n.x > 1400 ? -88 : 88), n.y - 36, '#fff2b8', h.sum > 9 ? 42 : 32); },
      swoop(e) { MagpieSound.play('swoop', e.power); const b = w.birds[e.i]; dust(b.x, b.y - 30, 4); view[e.i].sqv -= 4; }, miss: () => MagpieSound.play('miss'), 
      hit(e) { MagpieSound.play('hit', e.power, e.lost.length); feathers(e.on, e.x, e.y - 34, 9 + e.lost.length * 3, 260); spark('bang', e.x, e.y - 34, { r: 26 + e.power * 14, life: 0.24, rot: rand(0, 1) }); shake = Math.max(shake, calm ? 0 : 5); view[e.on].sqv += 9; chat(e.on, 5, 0.13); party.buzz(birds[e.on].player, 90); },
      clash(e) { MagpieSound.play('clash'); spark('bang', e.x, e.y - 34, { r: 40, life: 0.26 }); feathers(e.a, e.x, e.y - 34, 7, 240); feathers(e.b, e.x, e.y - 34, 7, 240); shake = Math.max(shake, calm ? 0 : 6); },
      raid(e) { homes[e.nest].alarm = 0; }, pull(e) { MagpieSound.play('pull', e.kind); MagpieSound.play('alarm'); homes[e.nest].bump = -1; say('−' + e.worth, w.nests[e.nest].x + 84, w.nests[e.nest].y - 40, '#ffb39d', 36); view[e.i].sqv += 6; crew[e.nest].forEach((b) => party.buzz(b.player, [40, 40, 40])); }, raidEnd() {}, rest(e) { homes[e.nest].closed = clock; }, awake(e) { homes[e.nest].bump = 0.5; },
      shoo(e) { MagpieSound.play('shoo'); chat(e.i, 7, 0.14); const b = w.birds[e.i]; say('Shoo!', b.x, b.y - 118, '#fffaf0', 34); feathers(e.thief, w.birds[e.thief].x, w.birds[e.thief].y - 30, 8, 200); },
      caught(e) { const b = w.birds[e.i], [x, y] = at(b); feathers(e.i, x, y, e.by === 'wet' ? 4 : 10, 220); if (e.by === 'wet') { MagpieSound.play('splash'); drops(x, y, 16, 220); } chat(e.i, 6, 0.13); party.buzz(birds[e.i].player, 160); view[e.i].sqv += 8; say(e.by === 'cat' ? 'Gotcha!' : e.by === 'wet' ? 'Splash!' : 'Eek!', x, y - 74, '#fffaf0', 32); },
      lift(e) { MagpieSound.play('lift'); say('Up we go!', w.birds[e.i].x, w.birds[e.i].y - 116, '#ffe7b0', 24, 1); },
      catWake: () => MagpieSound.play('meow'), catAim: () => MagpieSound.play('prowl'), catLeap: () => MagpieSound.play('leap'), catLand(e) { MagpieSound.play('pounce', e.got); dust(e.x, e.y, 9); }, hoseAim: () => MagpieSound.play('squeak'), hose: () => MagpieSound.play('water'), twitch() {}, booWarn: () => MagpieSound.play('shake'), boo() { MagpieSound.play('boo'); say('BOO!', w.crow.x, w.crow.y - 128, '#ffe07a', 54, 1.1); spark('ring', w.crow.x, w.crow.y, { r: T.boo * 1.05, life: 0.45, color: '#fff2b8' }); shake = Math.max(shake, calm ? 0 : 5); }, sneak: () => MagpieSound.play('tiptoe'), cart: () => MagpieSound.play('clop'),
      windWarn() { setNote(['The wind is picking up ', el('i', { class: 'arrow', style: `rotate:${Math.atan2(w.wind.y, w.wind.x)}rad` }, '➜')], 9); }, wind: () => MagpieSound.play('gust'), parade() { setNote('A shiny parade is coming through!', 5); MagpieSound.play('parade'); }, jar(e) { setNote('Somebody dropped the button jar!', 4); MagpieSound.play('jar'); jars.push({ x: e.x, y: e.y, t: 0 }); }, egg() { setNote('A golden egg is floating down!', 5, 'gold'); MagpieSound.play('egg'); },
      last() { hud.classList.add('last'); if (options.surprises !== 'on') setNote('Last 30 seconds!', 4, 'gold'); MagpieSound.play('last'); beat = 0; beats = 0; }, over() {},
    };
    const hop = (i) => { const v = view[i]; if (v.hop > 0) return; v.hv = 330; v.hop = 0.01; v.sqv -= 5; chat(i, 3 + (i % 3)); };

    /* ---------- sixty times a second ---------- */
    const step = (dt) => {
      t += dt; view.forEach((v, i) => { v.px = w.birds[i].x; v.py = w.birds[i].y; });
      if (phase !== 'play') birds.forEach((b, i) => { const { pad } = b.player; if (b.player.auto) { if (Math.random() < dt * 0.25) hop(i); pad.taps.length = 0; } else while (pad.pressed('act')) hop(i); });
      if (phase === 'intro') { if (t >= INTRO) { phase = 'play'; t = 0; setCard(); birds.forEach((_, i) => { shown[i] = ''; status(i); }); party.countdown(); } return; }
      if (phase === 'over') { if (t > 1.9) count(); return; }
      if (phase === 'count') {
        const q = tally; if (t < 0.7) return; if (q.n < q.most) { q.at -= dt; if (q.at <= 0) { q.at += q.step; let big = false; w.nests.forEach((n, i) => { const item = n.pile[q.n]; if (!item) return; const { worth } = KINDS[item.kind]; big = big || worth > 8; q.stack[i].push({ q: item, from: q.up[i], worth, t: 0 }); q.up[i] += worth; }); MagpieSound.play('count', q.n, big); q.n++; if (q.n >= q.most) q.at = 0.9; } } else if ((q.at -= dt) <= 0) done(); return;
      }
      if (phase === 'done') { if (heard < tallyPrizes && t > 0.9 + heard * 0.55) { heard++; MagpieSound.play('award'); } tally.best.forEach((i) => crew[i].forEach((b) => { const j = birds.indexOf(b); if (Math.random() < dt * 4) hop(j); })); if (t > 4.6 + tallyPrizes * 0.8) { if (no + 1 < options.rounds) begin(); else return (result = ending()); } return; }
      birds.forEach((b, i) => {
        const o = inputs[i], { pad } = b.player; if (b.player.auto) { MagpieAI.think(w, i, minds[i], options.level, Math.random, dt, o); pad.x = o.x; pad.y = o.y; pad.taps.length = 0; }
        else { o.x = pad.x; o.y = pad.y; const quick = pad.pressed('act'); o.down = pad.down('act') || (quick && !w.birds[i].down); } // a tap shorter than one step still counts
      });
      for (const e of R.step(w, inputs, dt)) happened[e.type]?.(e); clockFace(); birds.forEach((_, i) => status(i));
      if (note && (noteLeft -= dt) <= 0) setNote('');
      if (w.last && !w.over && (beat -= dt) <= 0) { const m = 1 - w.left / 30; MagpieSound.play('beat', beats++, m); beat += 0.25 - m * 0.07; if (beats % 8 === 0) { hud.classList.remove('tick'); void hud.offsetWidth; hud.classList.add('tick'); } }
      if (w.over) finish();
    };

    /* ---------- movement that is only for the eye ---------- */
    const animate = (dt) => {
      clock += dt; shake *= Math.exp(-dt * 9);
      if (party.counting) birds.forEach((b, i) => { if (!b.player.auto) while (b.player.pad.pressed('act')) hop(i); });
      view.forEach((v, i) => {
        const b = w.birds[i], speed = Math.hypot(b.vx, b.vy), moving = phase === 'play' && !party.frozen, sit = phase !== 'play' || party.counting > 0 || (speed < 16 && R.atHome(w, b)) || (b.pulling >= 0 && speed < 60), kilos = R.weight(b), want = sit ? 0 : 0.35 + 0.65 * clamp(speed / 330, 0, 1);
        v.sit = sit; v.z += ((sit ? 4 : 22 + 34 * want - kilos * 0.9) - v.z) * (1 - Math.exp(-dt * 7)); if (v.hop > 0) { v.hv -= 1400 * dt; v.hop += v.hv * dt; if (v.hop <= 0) { v.hop = 0; v.sqv += 5; } }
        // wings: quick when it climbs or carries, still when it glides
        const push = moving ? Math.hypot(b.vx - v.vx, b.vy - v.vy) / Math.max(dt, 0.001) : 0, glide = moving && speed > 190 && push < 130 && kilos < 4; v.beat += ((glide ? 0.12 : 1) - v.beat) * (1 - Math.exp(-dt * 6)); v.flap += dt * (13 + kilos * 1.5 + (b.dizzy > 0 ? 14 : 0)) * (0.3 + v.beat * 0.7); v.wing = Math.sin(v.flap) * (0.25 + v.beat * 0.75) + (glide ? 0.25 : 0.1); v.fold += ((b.dash > 0 ? 1 : b.down && b.held > T.tap ? 0.35 : 0) - v.fold) * (1 - Math.exp(-dt * 20));
        const lean = b.dizzy > 0 ? Math.sin(clock * 17) * 0.4 : clamp(b.vy / 620, -0.5, 0.5) + (b.dash > 0 ? 0.12 : 0) - (b.down && b.held > T.tap ? 0.22 : 0); v.tilt += (lean - v.tilt) * (1 - Math.exp(-dt * 11)); v.face += (b.face - v.face) * (1 - Math.exp(-dt * 20));
        const ax = dt > 0 && moving ? clamp((b.vx - v.vx) / dt, -2400, 2400) : 0; v.vx = b.vx; v.vy = b.vy; for (let j = 0; j < 2; j++) { v.sv += (-v.swing * 46 - v.sv * 3.4 - ax * 0.011) * dt * 0.5; v.swing = clamp(v.swing + v.sv * dt * 0.5, -1, 1); v.sqv += (-v.sq * 380 - v.sqv * 14) * dt * 0.5; v.sq = clamp(v.sq + v.sqv * dt * 0.5, -0.32, 0.4); }
        v.blink -= dt; if (v.blink < -0.12) v.blink = rand(1.6, 5); v.talk = Math.max(0, v.talk - dt);
        if (moving && b.dash > 0) spark('streak', b.x - b.vx * 0.02, b.y - v.z - b.vy * 0.02, { color: looks[i].light, vx: b.vx * 0.12, vy: b.vy * 0.12, rot: Math.atan2(b.vy, b.vx), life: 0.26, r: 20 }); if (moving && b.wet > 0 && Math.random() < dt * 22) drops(b.x, b.y - v.z, 1, 60);
        if (moving && b.lift > 0 && Math.random() < dt * 9) spark('smoke', b.x + rand(-16, 16), b.y - v.z + 18, { vy: -36, life: 0.6, r: 7, color: '#ffe9c0' });
      });
      homes.forEach((h, i) => { h.bump *= Math.exp(-dt * 7); const n = w.nests[i]; h.close += ((n.rest > 0 && phase === 'play' ? 1 : 0) - h.close) * (1 - Math.exp(-dt * 9)); if (n.raider >= 0 && phase === 'play' && !party.frozen && (h.alarm = (h.alarm || 0) - dt) <= 0) { h.alarm = 1.1; MagpieSound.play('alarm'); } });
      for (const p of pops) p.t += dt / 0.3; pops = pops.filter((p) => p.t < 1); for (const j of jars) j.t += dt; jars = jars.filter((j) => j.t < 4);
      if (tally) { tally.stack.forEach((s) => s.forEach((x) => { x.t = Math.min(1, x.t + dt / 0.24); })); tally.up.forEach((v, i) => { tally.left[i] += (v - tally.left[i]) * (1 - Math.exp(-dt * 16)); }); }
      if (!party.frozen && phase === 'play') { for (const c of w.warm) if (Math.random() < dt * 5) spark('smoke', c.x + rand(-26, 26), c.y - 52, { vx: rand(-10, 16), vy: -44, drag: 0.4, life: 2, r: rand(9, 17), color: '#fff1dc', soft: 0.5 }); if (w.wind?.power && Math.random() < dt * 34 * w.wind.power) { const s = w.wind; spark('leaf', rand(-100, W + 100), rand(60, H), { vx: s.x * rand(380, 620), vy: s.y * rand(380, 620), life: 1.3, drag: 0.1, rot: rand(0, 6), vr: rand(-7, 7), r: rand(7, 12), color: Cozy.pick(['#c9803a', '#dfae48', '#8fae55', '#fff3dc']) }); } if (Math.random() < dt * 2.4 && w.items.length) { const q = Cozy.pick(w.items); if (q.z < 40) spark('star', q.x + rand(-9, 9), q.y - q.z - rand(0, 12), { life: 0.7, r: 9, color: '#fffbe6' }); } }
      for (const b of bits) { b.t += dt; if (b.t < 0) continue; const e = Math.exp(-dt * b.drag); b.vx *= e; b.vy = b.vy * e + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; } bits = bits.filter((b) => b.t < b.life);
    };

    /* ---------- the picture ---------- */
    const shadow = (x, y, a, b, dark = 0.24) => { g.fillStyle = `rgba(40,30,30,${dark})`; oval(g, x, y, a, b); };
    /** What hangs below a bird: the heaviest thing in the middle, the rest around it. */
    const HANG = [[0, 0], [-19, 7], [19, 7], [0, 22], [-22, 27], [22, 27], [0, 42], [-19, 46]];
    const drawLoad = (b, v, x, y) => { if (!b.load.length) return; const list = b.load.slice().sort((p, q) => KINDS[q.kind].weight - KINDS[p.kind].weight), big = KINDS[list[0].kind].big ? 1 : 0; g.save(); g.translate(x, y + 14); g.rotate(v.swing + Math.sin(clock * 2.4 + b.i) * 0.05); g.strokeStyle = '#6b4a2f'; g.lineWidth = 2.6; g.beginPath(); list.slice(0, 8).forEach((q, i) => { g.moveTo(0, 0); g.lineTo(HANG[i][0] * 0.9, 20 + HANG[i][1] + big * 6); }); g.stroke(); for (let i = Math.min(8, list.length) - 1; i >= 0; i--) thing(list[i], HANG[i][0], 26 + HANG[i][1] + big * (i ? 13 : 5), KINDS[list[i].kind].big ? 0.98 : 0.86); g.restore(); };
    const drawBird = (i, part) => {
      const b = w.birds[i], v = view[i], x = v.px + (b.x - v.px) * part, y = v.py + (b.y - v.py) * part, up = v.z + v.hop, held = b.down && b.held > T.tap && phase === 'play', power = clamp((b.held - T.tap) / T.charge, 0, 1), jit = held && power === 1 && !calm ? Math.sin(clock * 60) * 1.4 : 0; if (!v.sit || b.pulling >= 0) drawLoad(b, v, x, y - up + (v.sit ? 8 : 0));
      g.save(); g.translate(x + jit, y - up); if (b.safe > 0 && b.dizzy <= 0 && phase === 'play') { g.strokeStyle = '#fffaf0'; g.globalAlpha = Math.min(0.75, b.safe); g.lineWidth = 3; g.setLineDash([9, 8]); g.lineDashOffset = -clock * 22; g.beginPath(); g.ellipse(0, -6, 48, 42, 0, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
      A.magpie(g, looks[i], { face: Math.abs(v.face) < 0.2 ? 0.2 * (b.face || 1) : v.face, tilt: v.tilt, flap: v.wing, fold: v.fold, sit: v.sit && v.hop <= 4, fly: !v.sit || v.hop > 4, blink: v.blink < 0, talk: v.talk > 0 && Math.sin(clock * 46) > 0, sway: clamp(-b.vy / 300 + Math.sin(clock * 3 + i) * 0.12, -1, 1), t: clock + i, sx: 1 + v.sq * 0.7 + v.fold * 0.1, sy: 1 - v.sq - v.fold * 0.08, mood: b.dizzy > 0 ? 'dizzy' : phase === 'done' && tally.best.includes(b.team) ? 'happy' : '', peck: b.pulling >= 0 ? 0.5 + 0.5 * Math.sin(clock * 11) : 0 });
      if (b.dizzy > 0) for (let j = 0; j < 3; j++) { const a = clock * 6 + (j * TAU) / 3; g.fillStyle = '#ffe07a'; A.shine(g, 18 + Math.cos(a) * 24, -46 + Math.sin(a) * 8, 8); } g.restore(); return { i, x, y: y - up };
    };
    const drawNest = (n) => {
      const h = homes[n.i], raided = n.raider >= 0, wob = raided && !calm ? Math.sin(clock * 24) * 2.2 : 0, s = 1 + h.bump * 0.06; g.save(); g.translate(n.x + wob, n.y); g.scale(2 - s, s); put(g, nests[n.i].back); const pile = n.pile, from = Math.max(0, pile.length - A.HEAP.length); for (let i = from; i < pile.length; i++) { const [x, y] = A.HEAP[i - from], q = pile[i]; thing(q, x, y, KINDS[q.kind].big ? 0.74 : 0.7, undefined, ((i * 37) % 9) * 0.09 - 0.36); } put(g, nests[n.i].front); g.restore();
      if (h.close > 0.02) { g.save(); g.translate(n.x, n.y + (1 - h.close) * -46); g.globalAlpha = Math.min(1, h.close * 1.4); A.blanket(g, looks[birds.indexOf(crew[n.i][0])], 1, clock); A.zzz(g, 30, -44, clock); g.restore(); g.globalAlpha = 1; if (n.rest > 0) { g.lineCap = 'round'; g.lineWidth = 9; g.strokeStyle = 'rgba(60,35,25,.35)'; g.beginPath(); g.ellipse(n.x, n.y + 4, 79, 60, 0, -2.6, -0.54); g.stroke(); g.strokeStyle = '#fff1d6'; g.lineWidth = 6; g.beginPath(); g.ellipse(n.x, n.y + 4, 79, 60, 0, -2.6, -2.6 + 2.06 * clamp(n.rest / n.restFull, 0, 1)); g.stroke(); } }
    };
    const drawRaid = (n) => { // a clear alarm: who is pulling, and how far the thief is
      const b = w.birds[n.raider], l = looks[n.raider]; g.lineCap = 'round'; g.strokeStyle = A.CREAM; g.lineWidth = 15; g.beginPath(); g.ellipse(n.x, n.y + 6, 86, 66, 0, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(60,35,25,.3)'; g.lineWidth = 9; g.stroke(); g.strokeStyle = l.hex; g.lineWidth = 10; g.beginPath(); g.ellipse(n.x, n.y + 6, 86, 66, 0, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(b.pull, 0, 1)); g.stroke();
    };
    const thiefSign = (n) => { const under = n.y < 300, x = clamp(n.x, 90, W - 90), y = under ? n.y + 128 : n.y - 156, s = 1 + (calm ? 0 : Math.sin(clock * 8) * 0.05); g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#fff'; A.box(g, -64, -21, 128, 42, 14); g.fillStyle = '#c93f2e'; A.box(g, -60, -17, 120, 34, 11); A.poly(g, -11, under ? -15 : 15, 11, under ? -15 : 15, 0, under ? -29 : 29); g.font = '400 25px Caprasimo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff6e2'; g.fillText('Thief!', 0, 1); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.restore(); };
    const dashed = (color, width, draw) => { g.save(); g.lineCap = 'round'; g.setLineDash([]); g.strokeStyle = A.CREAM; g.lineWidth = width + 5; g.beginPath(); draw(); g.stroke(); g.setLineDash([15, 13]); g.lineDashOffset = -clock * 26; g.strokeStyle = color; g.lineWidth = width; g.stroke(); g.restore(); };
    const warnings = () => {
      const { cat, crow, keeper } = w; if (cat.aim) { const fixed = cat.t < 0.7 || cat.state === 'leap', near = cat.state === 'leap' ? 1 : clamp(1 - cat.t / 1.45, 0, 1); g.fillStyle = `rgba(200,70,30,${0.16 + near * 0.2})`; oval(g, cat.aim.x, cat.aim.y, T.cat, T.cat * 0.8); if (fixed) { g.strokeStyle = A.CREAM; g.lineWidth = 12; g.beginPath(); g.ellipse(cat.aim.x, cat.aim.y, T.cat, T.cat * 0.8, 0, 0, TAU); g.stroke(); g.strokeStyle = '#c8461e'; g.lineWidth = 7; g.stroke(); } else dashed('#c8461e', 6, () => g.ellipse(cat.aim.x, cat.aim.y, T.cat, T.cat * 0.8, 0, 0, TAU)); g.fillStyle = 'rgba(200,70,30,.62)'; A.paw(g, cat.aim.x, cat.aim.y, 36 + near * 12); }
      if (crow.state === 'warn') { const near = clamp(1 - crow.t / 1.35, 0, 1); g.fillStyle = `rgba(232,140,40,${0.14 + near * 0.16})`; oval(g, crow.x, crow.y, T.boo, T.boo * 0.86); dashed('#c9701a', 7, () => g.ellipse(crow.x, crow.y, T.boo, T.boo * 0.86, 0, 0, TAU)); }
      if (keeper.state === 'aim' || keeper.state === 'spray') { const a = Math.min(keeper.from, keeper.to) - 0.13, b = Math.max(keeper.from, keeper.to) + 0.13, wedge = () => { g.moveTo(keeper.x, keeper.y - 8); g.arc(keeper.x, keeper.y - 8, T.hose, a, b); g.closePath(); }; g.fillStyle = 'rgba(70,150,200,.2)'; g.beginPath(); wedge(); g.fill(); if (keeper.state === 'aim') dashed('#2f7fae', 6, wedge); }
    };
    const water = () => { const q = w.keeper; if (q.state !== 'spray') return; const long = q.long || 0; g.save(); g.translate(q.x, q.y - 44); g.rotate(q.angle); g.lineCap = 'round'; for (const [c, a, b] of [['rgba(255,255,255,.75)', 10, 42], ['#8fcfe6', 7, 34], ['#d3f0f8', 3, 14]]) { g.fillStyle = c; g.beginPath(); g.moveTo(34, -a / 2); g.quadraticCurveTo(long * 0.6, -a, long, -b); g.quadraticCurveTo(long + 26, 0, long, b); g.quadraticCurveTo(long * 0.6, a, 34, a / 2); g.fill(); } g.restore(); for (let i = 0; i < 2; i++) if (!party.frozen) { const d = long * rand(0.85, 1.05), a = q.angle + rand(-0.1, 0.1); drops(q.x + Math.cos(a) * d, q.y - 30 + Math.sin(a) * d, 1, 120); } };
    const item = (q) => { const { big } = KINDS[q.kind], y = q.y - q.z; if (!q.rider) shadow(q.x, q.y + 9, (big ? 24 : 14) * clamp(1 - q.z / 400, 0.3, 1), (big ? 9 : 6) * clamp(1 - q.z / 400, 0.3, 1)); if (q.fall) { dashed('#e0a02a', 5, () => g.ellipse(q.x, q.y + 4, 52, 34, 0, 0, TAU)); g.save(); g.translate(q.x, y); A.parachute(g, clock); g.restore(); } if (q.kind === 'egg') { const r = 58 + Math.sin(clock * 2.6) * 5, glow = g.createRadialGradient(q.x, y, 6, q.x, y, r); glow.addColorStop(0, 'rgba(255,238,160,.95)'); glow.addColorStop(1, 'rgba(255,238,160,0)'); g.fillStyle = glow; g.fillRect(q.x - r, y - r, r * 2, r * 2); } thing(q, q.x, y + (q.z ? 0 : Math.sin(clock * 2 + q.id) * 1.2), q.age < 0.25 ? 0.6 + q.age * 1.6 : 1, undefined, q.z > 2 && !q.rider && !q.fall ? Math.sin(q.age * 13) * 0.5 : 0); };
    const column = (i) => { const each = Math.min(250, 1480 / teams); return W / 2 + (i - (teams - 1) / 2) * each; };
    const drawCount = () => {
      const q = tally, base = 580, each = Math.min(250, 1480 / teams), wide = Math.min(130, each * 0.66); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(34,26,40,.66)'; g.fillRect(0, 0, canvas.width, canvas.height); g.setTransform(k, 0, 0, k, ox, oy);
      crew.forEach((c, i) => {
        const x = column(i), top = q.left[i] * q.unit, best = phase === 'done' && q.best.includes(i), l = looks[birds.indexOf(c[0])]; g.fillStyle = best ? 'rgba(255,214,110,.34)' : 'rgba(255,241,214,.14)'; A.box(g, x - wide / 2, base - top - 8, wide, top + 40, 18); g.fillStyle = l.hex; g.globalAlpha = 0.55; A.box(g, x - wide / 2 + 6, base - top - 2, wide - 12, top + 30, 13); g.globalAlpha = 1;
        g.save(); g.translate(x, base + 22); const s = Math.min(1, each / 190); g.scale(s, s); put(g, nests[i].back); g.restore();
        for (const s of q.stack[i]) { const slot = s.worth * q.unit, fall = (1 - s.t) ** 2 * 190, big = KINDS[s.q.kind].big, size = Math.min(1.5, big ? slot / 46 : 0.95); thing(s.q, x + (((s.q.id * 53) % 11) - 5) * 1.6, base - (s.from + s.worth / 2) * q.unit - fall, big ? Math.max(0.55, size) : 0.95, big ? Math.max(0.42, size) : clamp((slot + 7) / 30, 0.3, 0.95)); }
        g.save(); g.translate(x, base + 22); { const s2 = Math.min(1, each / 190); g.scale(s2, s2); } put(g, nests[i].front); g.restore();
        c.forEach((b, j) => { const n = birds.indexOf(b), v = view[n], bx = x + (j - (c.length - 1) / 2) * Math.min(62, each / c.length), by = base + 148 - v.hop; g.save(); g.translate(bx, by); const f = Math.min(c.length > 2 ? 0.7 : 0.9, each / 185); g.scale(f, f); A.magpie(g, looks[n], { face: 1, sit: v.hop <= 4, fly: v.hop > 4, flap: Math.sin(clock * 22), blink: v.blink < 0, talk: v.talk > 0 && Math.sin(clock * 46) > 0, mood: best ? 'happy' : '', t: clock + n, sy: 1 - v.sq, sx: 1 + v.sq * 0.7 }); g.restore(); });
        g.textAlign = 'center'; const num = Math.round(q.left[i]); g.font = `400 ${best ? 56 : 44}px Caprasimo`; g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#33241f'; g.strokeText(num, x, base - top - 26); g.fillStyle = best ? '#ffd766' : '#fff6e2'; g.fillText(num, x, base - top - 26); g.font = '800 23px Nunito'; g.fillStyle = '#fff6e2'; g.fillText(fit(g, who(i), each - 14), x, base + 198); if (options.rounds > 1 && phase === 'done') { g.font = '800 21px Nunito'; g.fillStyle = '#f4cf8a'; g.fillText(`Total ${total[i]}`, x, base + 226); } g.textAlign = 'left';
      });
    };
    const drawBits = (words) => { for (const b of bits) {
      if (b.t < 0 || (b.kind === 'text') !== words) continue; const q = b.t / b.life; g.globalAlpha = Math.min(1, (1 - q) * 2.4);
      if (b.kind === 'text') { g.save(); g.translate(clamp(b.x, 70, W - 70), Math.max(48, b.y)); const s = Math.min(1, q * 9) * (1 + Math.max(0, 0.18 - q) * 1.5); g.scale(s, s); g.globalAlpha = Math.min(1, (1 - q) * 3); g.font = `400 ${b.r}px Caprasimo`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = b.r * 0.28; g.strokeStyle = '#4a2c20'; g.strokeText(b.text, 0, 0); g.fillStyle = b.color; g.fillText(b.text, 0, 0); g.textAlign = 'left'; g.restore(); }
      else if (b.kind === 'feather') { g.save(); g.translate(b.x, b.y); g.rotate(b.rot); g.fillStyle = b.color; g.beginPath(); g.moveTo(-b.r, 0); g.quadraticCurveTo(0, -b.r * 0.55, b.r, 0); g.quadraticCurveTo(0, b.r * 0.55, -b.r, 0); g.fill(); g.strokeStyle = 'rgba(40,20,20,.35)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-b.r * 1.3, 0); g.lineTo(b.r * 0.6, 0); g.stroke(); g.restore(); }
      else if (b.kind === 'star') { g.fillStyle = b.color; A.shine(g, b.x, b.y, b.r * Math.sin(Math.min(1, q) * Math.PI)); } else if (b.kind === 'dot') { g.fillStyle = b.color; ball(g, b.x, b.y, b.r * (1 - q * 0.5)); } else if (b.kind === 'smoke') { g.globalAlpha = (1 - q) * (b.soft || 0.8); g.fillStyle = b.color; ball(g, b.x, b.y, b.r * (0.7 + q)); }
      else if (b.kind === 'streak') { g.globalAlpha = (1 - q) * 0.55; g.save(); g.translate(b.x, b.y); g.rotate(b.rot); g.fillStyle = b.color; oval(g, -8, 0, b.r * 1.3, b.r * 0.62 * (1 - q * 0.6)); g.restore(); } else if (b.kind === 'paper' || b.kind === 'leaf') { g.save(); g.translate(b.x, b.y); g.rotate(b.rot); g.fillStyle = b.color; if (b.kind === 'leaf') oval(g, 0, 0, b.r, b.r * 0.5); else g.fillRect(-b.r, -b.r / 2, b.r * 2, b.r); g.restore(); }
      else if (b.kind === 'ring') { g.strokeStyle = b.color; g.lineWidth = 8 * (1 - q); g.beginPath(); g.ellipse(b.x, b.y, b.r * (0.3 + q * 0.8), b.r * (0.3 + q * 0.8) * 0.8, 0, 0, TAU); g.stroke(); } else if (b.kind === 'bang') { const r = b.r * (0.6 + Math.sin(Math.min(1, q * 1.4) * Math.PI) * 0.6); for (const [c, m] of [['#e8642f', 1.16], ['#ffd766', 0.94], ['#fffaf0', 0.52]]) { g.fillStyle = c; g.beginPath(); for (let j = 0; j < 18; j++) { const a = b.rot + (j / 18) * TAU, d = r * m * (j % 2 ? 0.58 : 1); g.lineTo(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d); } g.fill(); } }
    } g.globalAlpha = 1; };
    const draw = (part) => {
      const now = performance.now(), dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; measure(); if (!party.paused && !document.querySelector('dialog[open]')) animate(dt); const sx = Math.sin(clock * 61) * shake * k * 0.5, sy = Math.cos(clock * 53) * shake * k * 0.35, live = phase === 'play'; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(ground, 0, 0); g.setTransform(k, 0, 0, k, ox + sx, oy + sy); g.lineCap = g.lineJoin = 'round'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      if (phase === 'count' || phase === 'done') { drawCount(); drawBits(false); return names(); }
      for (const c of w.warm) { const q = (clock * 0.5) % 1; g.strokeStyle = 'rgba(255,238,200,.5)'; for (let i = 0; i < 3; i++) { const p = (q + i / 3) % 1; g.globalAlpha = Math.sin(p * Math.PI) * 0.8; g.lineWidth = 5; g.beginPath(); g.ellipse(c.x, c.y - p * 58 + 10, c.r * (0.72 + p * 0.25), c.r * 0.36, 0, 0, TAU); g.stroke(); } g.globalAlpha = 1; }
      if (live) warnings();
      for (const b of w.birds) { const v = view[b.i], x = v.px + (b.x - v.px) * part, y = v.py + (b.y - v.py) * part, s = clamp(1.12 - v.z / 110, 0.5, 1); if (v.sit && R.atHome(w, b)) continue; shadow(x, y + 4, 34 * s, 15 * s, 0.26); g.strokeStyle = A.CREAM; g.lineWidth = 6.5; g.beginPath(); g.ellipse(x, y + 4, 36 * s, 17 * s, 0, 0, TAU); g.stroke(); g.strokeStyle = looks[b.i].hex; g.lineWidth = 3.8; g.stroke(); }
      // whatever stands on the ground, from back to front
      const { cat, keeper, crow } = w, list = []; for (const n of w.nests) list.push([n.y + 30, () => drawNest(n)]); for (const q of w.items) if (!q.rider) list.push([q.y, () => item(q)]);
      list.push([cat.y, () => { shadow(cat.x, cat.y, 36 - cat.z * 0.12, 11); g.save(); g.translate(cat.x, cat.y - cat.z); A.cat(g, cat.state, clock, cat.face || 1, clamp(1 - cat.t / 0.34, 0, 1)); if (cat.state === 'sleep') A.zzz(g, 28, -36, clock); g.restore(); }]);
      list.push([keeper.y, () => { shadow(keeper.x, keeper.y, 27, 10); g.save(); g.translate(keeper.x, keeper.y); A.keeper(g, R.PLACES[w.place].keeper, { t: clock, face: keeper.face, aim: keeper.state === 'aim' ? 1 : keeper.state === 'spray' ? 2 : 0, angle: keeper.angle }); g.restore(); if (keeper.state === 'aim') bang(keeper.x, keeper.y - 122); }]);
      list.push([crow.y, () => { shadow(crow.x, crow.y, 25, 9); g.save(); g.translate(crow.x, crow.y); A.crow(g, crow.state, clock, 1); g.restore(); if (crow.state === 'warn') bang(crow.x, crow.y - 134); }]);
      for (const m of w.movers) list.push([m.y, () => { shadow(m.x, m.y, 25, 9); g.save(); g.translate(m.x, m.y - Math.abs(Math.sin(clock * 8 + m.i)) * 3); A.duck(g, clock, m.dir, m.i); g.restore(); if (m.item) { g.save(); g.translate(m.x - m.dir * 4, m.y - 34); thing(m.item, 0, 0, 0.92); g.restore(); } }]); if (w.cart) list.push([w.cart.y, () => { const c = w.cart; shadow(c.x + c.face * 20, c.y, 78, 13); g.save(); g.translate(c.x, c.y); A.cart(g, clock, c.face); g.restore(); if (c.load) thing(c.load, c.x - c.face * 4, c.y - 58, 1.05); }]); for (const j of jars) list.push([j.y, () => { g.save(); g.translate(j.x, j.y); g.globalAlpha = clamp((4 - j.t) * 2, 0, 1); A.jar(g, Math.min(1.45, j.t * 6)); g.restore(); }]);
      list.sort((a, b) => a[0] - b[0]).forEach((q) => q[1]()); if (live) water(); if (cat.state === 'aim') bang(cat.x + cat.face * 34, cat.y - 74);
      for (const n of w.nests) if (n.raider >= 0) drawRaid(n);
      // the one thing your button would grab
      if (live) for (const b of w.birds) { const q = b.target; if (!q || birds[b.i].player.auto) continue; g.strokeStyle = A.CREAM; g.lineWidth = 8; g.beginPath(); g.ellipse(q.x, q.y - q.z, KINDS[q.kind].r + 11, KINDS[q.kind].r + 9, 0, 0, TAU); g.stroke(); g.strokeStyle = looks[b.i].hex; g.lineWidth = 4.6; g.stroke(); }
      for (const p of pops) { const e = p.t, x = p.x0 + (p.n.x - p.x0) * e, y = p.y0 - 20 + (p.n.y - 4 - p.y0 + 20) * e - Math.sin(e * Math.PI) * 46; thing({ kind: p.q.kind, id: 0 }, x, y, 0.9 - e * 0.15); }
      for (const n of w.nests) { g.save(); g.translate(n.x, n.y + 76); const s = 1 + Math.max(0, homes[n.i].bump) * 0.14; g.scale(s, s); put(g, sign(n)); g.restore(); }
      const tags = [], order = w.birds.slice().sort((a, b) => a.y - b.y); for (const b of order) tags.push(drawBird(b.i, part));
      drawBits(false); if (w.last && live) { const m = clamp(1 - w.left / 30, 0, 1), glow = g.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 1060); glow.addColorStop(0, 'rgba(255,150,60,0)'); glow.addColorStop(1, `rgba(255,140,50,${0.1 + m * 0.26})`); g.fillStyle = glow; g.fillRect(-ox / k, -oy / k, canvas.width / k, canvas.height / k); }
      for (const n of w.nests) if (n.raider >= 0) thiefSign(n);
      // names, moved apart where they would hide each other
      const big = phase === 'intro' || party.counting ? 1.32 : 1; tags.sort((a, b) => b.y - a.y); const placed = []; for (const l of tags) { const pic = pill(l.i), v = view[l.i], hw = (pic.w * big) / 2, hh = 14 * big; l.y -= 66 + (birds[l.i].color === 'purple' || birds[l.i].color === 'green' || birds[l.i].color === 'red' ? 15 : birds[l.i].color === 'charcoal' ? 8 : 0); if (l.y < 74 && (l.x < 330 || (note && Math.abs(l.x - W / 2) < 340))) l.y += 150; let y = l.y; for (let r = 0; r < 5; r++) for (const o of placed) if (Math.abs(o.x - l.x) < o.hw + hw - 8 && Math.abs(o.y - y) < o.hh + hh) y = o.y - o.hh - hh; v.tag += (l.y - y - v.tag) * Math.min(1, dt * 12); placed.push({ x: l.x, y, hw, hh }); l.at = Math.max(20, l.y - v.tag); l.hw = hw; }
      for (const l of tags.reverse()) { g.save(); g.translate(clamp(l.x, l.hw, W - l.hw), l.at + (big > 1 ? Math.sin(clock * 5 + l.i) * 3 : 0)); g.scale(big, big); put(g, pill(l.i)); g.restore(); } names();
    };
    const names = () => drawBits(true), bang = (x, y) => { const s = 1 + (calm ? 0 : Math.sin(clock * 11) * 0.09); g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = A.CREAM; ball(g, 0, 0, 20); g.fillStyle = '#d2491f'; ball(g, 0, 0, 16.5); g.font = '400 27px Caprasimo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff6e2'; g.fillText('!', 0, 1.500); g.restore(); };

    await document.fonts.load('800 21px Nunito'); await document.fonts.load('400 27px Caprasimo'); if (signal.aborted) throw signal.reason;
    begin(); window.Magpies = { get w() { return w; }, get phase() { return phase; }, get no() { return no; }, get total() { return total; }, get tally() { return tally; }, get view() { return view; }, get result() { return result; }, birds, crew, route, step, draw, animate, inputs, begin, count, surprise: (kind) => R.surprise(w, kind) };
    return party.loop({ step, draw, countdown: false }); // every round has its own 3, 2, 1
  };

  const yes = (a, b) => [{ value: 'on', label: a }, { value: 'off', label: b }];
  window.party = Cozy.party({
    id: 'magpies', title: 'Magpies', tagline: 'If it shines, it belongs in your nest.', hint: 'Your phone flies your magpie.', min: 2, max: 8, computers: true, custom: true, mode: 'live',
    howTo: '<p>Bring shiny things to <b>your own nest</b>. When time is up, the most valuable nest wins. Only what is in the nest counts.</p><h3>Flying</h3><p>Steer with the joystick. <b>Tap the button</b> to grab what is near, or to drop something. <b>Hold and let go</b> to swoop. Fly over your nest and everything hops in by itself.</p><h3>Treasures</h3><p>Button 1, coin 2, key 3, spoon 4, teapot 10, crown 14, golden egg 15. The more you carry, the slower you are.</p><h3>Thieves</h3><p>Swoop into a loaded magpie and it drops some. <b>Stop above another nest</b> to pull things out, the newest first. Come home to chase a thief away! After a raid a nest is covered and safe for a while.</p><h3>The village</h3><p>The cat catches birds that are slow or standing still. The hose gets everybody it reaches. The scarecrow is not always a scarecrow. You always see a mark on the ground first: get out of there. Caught? You lose what you carry, never what is in your nest.</p>',
    options: [
      { id: 'rounds', label: 'Rounds', value: 3, choices: [1, 3, 5].map((n) => ({ value: n, label: String(n) })) }, { id: 'time', label: 'Round length', value: 180, choices: [{ value: 120, label: '2 min' }, { value: 180, label: '3 min' }, { value: 240, label: '4 min' }] },
      { id: 'teams', label: 'Nests', value: 'solo', choices: [{ value: 'solo', label: 'Everyone' }, { value: 'pairs', label: 'Pairs' }, { value: 'two', label: 'Two teams' }] }, { id: 'level', label: 'Computer skill', value: 'medium', choices: [{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }] },
      { id: 'surprises', label: 'Surprises', value: 'on', choices: yes('On', 'Off') }, { id: 'rules', label: 'Mischief', value: 'full', choices: [{ value: 'full', label: 'Full' }, { value: 'gentle', label: 'Gentle' }] },
    ],
    play,
  });
})();
