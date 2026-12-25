/* Bumper Sheep on the TV and the phones. The rules are in rules.js; this file shows what they say, as softly and as loudly as possible. */
(() => {
  'use strict';
  const { el } = Cozy, A = SheepArt, R = SheepRules, { TILT, put, ball, oval } = A, TAU = Math.PI * 2, SW = 1600, SH = 900, MID = 446, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a), nth = (n) => n + ['th', 'st', 'nd', 'rd'][n < 4 ? n : 0], plural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;

  const play = async ({ players, options, round: game, party, stage, signal }) => {
    const canvas = el('canvas', { role: 'img', 'aria-label': 'Sheep on a floating island' }), g = canvas.getContext('2d', { alpha: false }), over = el('div', { class: 'over' }), calm = Cozy.reducedMotion(), N = players.length;
    stage.replaceChildren(canvas, over);
    const chips = players.map((p) => { const n = el('span', { class: 'name' }, p.name), b = el('b', {}, '0'), stars = el('span', { class: 'stars' }), chip = el('div', { class: 'chip' }, Cozy.token(p.color), n, b, stars); return { chip, n, b, stars }; }), roundLabel = el('div', { class: 'round' }); over.append(el('div', { class: 'hud', 'data-n': N }, roundLabel, chips.map((c) => c.chip)));
    const total = players.map(() => 0), starry = players.map(() => 0), route = R.route(options.rounds, Math.random, game === 1), rounds = route.length;
    let no = -1, w = null, view = [], minds = [], knocked = [], phase = 'intro', t = 0, stop = 0, shake = 0, note = null, noteLeft = 0, noteTotal = 1, card = null, board = null, clock = 0, last = 0, bits = [], falling = [], squash = [], label = [], result = null, zoomIn = 1;
    const inputs = players.map(() => ({ x: 0, y: 0, down: false, tap: false }));

    /* ---------- phones ---------- */
    const shown = players.map(() => ''), tell = (i, title, text = '') => { const key = title + '|' + text; if (shown[i] === key) return; shown[i] = key; party.show(players[i], { view: 'pad', title, text, stick: true, buttons: [{ id: 'bump', label: 'Charge' }] }); };
    const tellAll = () => players.forEach((p, i) => {
      const s = w.sheep[i], c = Cozy.COLORS[p.color].name.toLowerCase();
      if (phase === 'intro') tell(i, `You are the ${c} sheep`, 'Press the button to hop and find yourself');
      else if (phase === 'play') { if (R.up(s)) tell(i, s.state === 'teeter' ? 'Steer back to land!' : 'Bump the others off!', s.state === 'teeter' ? '' : 'Hold to charge, let go to shoot'); else tell(i, s.state === 'fall' ? 'Baaaaa!' : 'You’re on a cloud: catch stars!', s.state === 'fall' ? '' : 'Stars break a tie at the end'); }
      else if (phase === 'over') tell(i, s.place === 1 ? 'Last sheep standing!' : `${nth(s.place)} this round`, `${plural(points[i].points, 'point')} this round`);
      else if (phase === 'score') tell(i, plural(total[i], 'point') + ' so far', no + 1 < rounds ? `Next: round ${no + 2} of ${rounds}` : '');
    });

    /* ---------- sizes and pictures ---------- */
    let k = 1, px = 0, py = 0, size = '', skyPic, cloudPic, seaPics, seaColors, art, looks, clouds, wool, coast, rides;
    const measure = () => {
      const ratio = Math.min(2, devicePixelRatio), W = Math.max(2, Math.round(canvas.clientWidth * ratio)), H = Math.max(2, Math.round(canvas.clientHeight * ratio)), key = [W, H, w.island, w.zoom].join(); if (key === size) return; size = key;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } k = Math.min(W / SW, H / SH); px = W / 2; py = (H - SH * k) / 2 + MID * k; over.style.setProperty('--k', k / ratio); const fine = k * w.zoom;
      skyPic = A.sky(w.island, W, H, px, py, k); cloudPic = A.cloudSprite(A.THEMES[w.island], k * 1.6); { const { cloud, shade } = A.THEMES[w.island]; seaColors = [A.mix(cloud, shade, 0.55), cloud]; seaPics = seaColors.map((c) => A.bankSprite(c, k * 1.6)); } art = A.land(w.island, fine); looks = players.map((p) => A.look(p.color, Math.min(3, fine * 1.2))); rides = players.map((p) => A.ridden(p.color, fine));
      wool = looks.map((l) => A.sprite(30, 28, 15, 14, fine, (c) => { for (const [f, d] of [[A.CREAM, 2], [l.hex, 0]]) { c.fillStyle = f; ball(c, -5, 2, 6 + d); ball(c, 5, 2, 5.5 + d); ball(c, 0, -4, 6 + d); } c.fillStyle = l.light; ball(c, -1, -6, 2.6); })); label = [];
    };
    const tag = (i) => { // the name above a sheep
      const p = players[i], l = looks[i]; if (label[i]?.name === p.name) return label[i].pic; const c = document.createElement('canvas').getContext('2d'); c.font = '800 23px Nunito'; let name = p.name; while (name.length > 3 && c.measureText(name).width > 132) name = name.slice(0, -1).trimEnd(); if (name !== p.name) name += '…';
      const wide = c.measureText(name).width + 48, pic = A.sprite(wide + 8, 46, wide / 2 + 4, 23, k * w.zoom * 1.35, (d) => { d.fillStyle = A.CREAM; d.beginPath(); d.roundRect(-wide / 2 - 3, -19, wide + 6, 38, 19); d.fill(); d.fillStyle = p.hex; d.beginPath(); d.roundRect(-wide / 2, -16, wide, 32, 16); d.fill(); d.fillStyle = l.ink; d.save(); d.translate(-wide / 2 + 8, -10.5); d.scale(0.88, 0.88); d.fill(l.path); d.restore(); d.font = '800 23px Nunito'; d.textBaseline = 'middle'; d.fillText(name, -wide / 2 + 35, 1); });
      label[i] = { name: p.name, pic }; return pic;
    };

    /* ---------- sparks, wool, steam ---------- */
    const spark = (kind, x, y, o) => { if (bits.length > 320) bits.shift(); bits.push({ kind, x, y, vx: 0, vy: 0, g: 0, drag: 1, rot: 0, vr: 0, t: 0, life: 0.6, r: 6, ...o }); }, at = (s, h = 42) => [s.x, s.y * TILT - s.z - h];
    const puffs = (i, x, y, n, force, nx = 0, ny = 0) => { for (let j = 0; j < n; j++) { const a = rand(0, TAU), v = force * rand(0.3, 1); spark('wool', x, y, { i, vx: Math.cos(a) * v + nx * force * 0.7, vy: Math.sin(a) * v * 0.7 - rand(40, 160) + ny * force * 0.4, g: 210, drag: 2.6, rot: rand(0, 6), vr: rand(-5, 5), life: rand(1, 2), r: rand(0.6, 1.25) }); } };
    const smoke = (x, y, n, r, o = {}) => { for (let j = 0; j < n; j++) spark('smoke', x + rand(-r, r), y + rand(-r, r) * 0.5, { vx: rand(-40, 40), vy: rand(-50, -10), life: rand(0.35, 0.8), r: rand(7, 14), drag: 2, color: '#fffaf0', ...o }); };
    const say = (text, x, y, color, big = 34) => spark('text', x, y, { text, color, vy: -70, drag: 1.4, life: 1.5, r: big });

    /* ---------- the course of a game ---------- */
    const setNote = (text, seconds) => { note?.remove(); note = null; if (!text) return; note = el('div', { class: 'say-now', role: 'status' }, text, el('i')); noteLeft = noteTotal = seconds; over.append(note); };
    const setCard = (...kids) => { card?.remove(); card = kids.length ? el('div', { class: 'title-card' }, ...kids) : null; if (card) over.append(card); };
    const begin = () => {
      no++; w = R.create({ count: N, island: route[no], random: Math.random }); minds = players.map(() => SheepAI.mind(Math.random)); knocked = players.map(() => 0); bits = []; falling = []; squash = w.shrooms.map(() => 0); coast = A.coast(w); phase = 'intro'; t = 0; stop = 0; shake = 0; setNote(''); board?.remove(); board = null;
      view = w.sheep.map((s, i) => ({ x: s.x, y: s.y, z: 700, px: s.x, py: s.y, pz: 700, walk: rand(0, 6), sq: 0, sv: 0, rot: 0, baa: 0, blink: rand(1, 4), hop: 0, hv: 0, lift: 0, puff: 0, drop: (i / N) * 0.45, down: false, idle: rand(2, 6), turn: 0, tag: 0 }));
      clouds = Array.from({ length: 7 }, (_, i) => ({ x: rand(-900, 900), y: rand(-400, 330), s: rand(0.7, 1.7), v: rand(5, 14) * (i % 2 ? 1 : -1) })); roundLabel.textContent = `Round ${no + 1} of ${rounds}`; chips.forEach((c) => { c.chip.classList.remove('out'); c.stars.textContent = ''; });
      setCard(el('small', {}, `Round ${no + 1} of ${rounds}`), el('h2', {}, w.kind.name), el('p', {}, w.kind.line)); Cozy.announce(`Round ${no + 1}. ${w.kind.name}. ${w.kind.line}`); SheepSound.play('round'); players.forEach((p) => p.pad.reset()); measure(); tellAll();
    };
    let points = [];
    const finish = () => {
      phase = 'over'; t = 0; setNote(''); points = R.score(w, knocked); const best = w.sheep.filter((s) => s.place === 1).map((s) => players[s.i]); points.forEach((p, i) => (total[i] += p.points));
      setCard(el('h2', { class: 'who' }, best.length === 1 ? [Cozy.token(best[0].color), `${best[0].name} wins the round!`] : 'All gone at once!'), el('p', {}, best.length === 1 ? 'Last sheep standing' : `${best.map((p) => p.name).join(' and ')} share the win`)); Cozy.announce(card.textContent); SheepSound.play('round'); tellAll(); w.sheep.forEach((s, i) => { if (s.place === 1 && R.up(s)) { const [x, y] = at(s); for (let j = 0; j < 26; j++) spark('leaf', x, y, { vx: rand(-260, 260), vy: rand(-420, -120), g: 420, drag: 1.2, rot: rand(0, 6), vr: rand(-8, 8), life: rand(1.2, 2.4), r: rand(5, 9), color: Cozy.pick([players[i].hex, '#f4b53f', '#fff1d6', '#e97fa9']) }); } });
    };
    const showBoard = () => {
      phase = 'score'; t = 0; setCard(); const before = total.map((x, i) => x - points[i].points), rank = (v) => players.map((_, i) => i).sort((a, b) => v[b] - v[a] || a - b), first = rank(before), then = rank(total), high = Math.max(...total);
      const rows = players.map((p, i) => { const q = points[i], b = el('b', {}, before[i]); return { b, li: el('li', { style: `--i:${first.indexOf(i)}` }, Cozy.token(p.color), el('span', { class: 'name' }, p.name), el('span', { class: 'got' }, q.base ? el('span', {}, `${nth(q.place)} +${q.base}`) : null, q.knocked ? el('span', {}, `${q.knocked} bumped off +${q.knocked}`) : null), b) }; });
      board = el('div', { class: 'scores' }, el('h2', {}, `After round ${no + 1} of ${rounds}`), el('ol', { style: `--n:${N}` }, rows.map((r) => r.li))); board.turn = () => { board.turn = null; rows.forEach((r, i) => { r.li.style.setProperty('--i', then.indexOf(i)); r.b.textContent = total[i]; r.li.classList.toggle('lead', total[i] === high && high > 0); }); chips.forEach((c, i) => { c.b.textContent = total[i]; }); Cozy.sound('good'); }; over.append(board); tellAll();
    };

    /* ---------- what just happened ---------- */
    const happened = {
      charge() {}, hot: (e) => { SheepSound.play('hot'); const [x, y] = at(w.sheep[e.i], 60); smoke(x, y, 6, 14); },
      launch(e) { const s = w.sheep[e.i], v = view[e.i], [x, y] = at(s, 16); SheepSound.play('whoosh', e.power); v.sv -= 5 + e.power * 4; smoke(x - Math.cos(s.face) * 34, y - Math.sin(s.face) * 24, 4 + Math.round(e.power * 9), 12, { vx: -Math.cos(s.face) * 150, vy: -Math.sin(s.face) * 90 }); if (e.power > 0.6 && Math.random() < 0.5) bleat(e.i, 0.3); },
      hit(e) {
        const x = e.x, y = e.y * TILT - 42, p = e.power, a = view[e.a], b = view[e.b]; SheepSound.play(e.clash ? 'clash' : 'hit', p); b.sv += 6 + p * 9; a.sv += 4 + p * 4; shake = Math.max(shake, calm ? 0 : p * 13); if (p > 0.45) stop = Math.max(stop, Math.round(2 + p * 4));
        puffs(e.b, x, y, Math.round(4 + p * 13), 130 + p * 260, e.nx, e.ny); if (e.clash) puffs(e.a, x, y, Math.round(3 + p * 7), 200, -e.nx, -e.ny); spark('bang', x, y, { r: 22 + p * 36, life: 0.2 + p * 0.1, rot: rand(0, 1) }); if (p > 0.4) spark('ring', x, y, { r: 50 + p * 90, life: 0.35 });
        if (p > 0.35) { b.baa = 0.4; if (Math.random() < 0.75) bleat(e.b, 0.25 + p * 0.2, 1.15); } 
        party.buzz(players[e.b], Math.round(40 + p * 120)); party.buzz(players[e.a], Math.round(20 + p * 40));
      },
      nudge: () => SheepSound.play('nudge'), thud(e) { view[e.i].sv += e.hard / 60; SheepSound.play('thud', e.hard); const s = w.sheep[e.i]; smoke(s.x, s.y * TILT, 3, 24, { r: 6, color: A.THEMES[w.island].glow }); },
      boing(e) { SheepSound.play('boing'); squash[e.m] = 1; view[e.i].sv += 7; const m = w.shrooms[e.m]; for (let j = 0; j < 7; j++) spark('dot', m.x, m.y * TILT - 40, { vx: rand(-150, 150), vy: rand(-220, -60), g: 400, life: 0.7, r: rand(3, 5), color: '#fff3de' }); party.buzz(players[e.i], 40); },
      teeter(e) { SheepSound.play('teeter'); view[e.i].baa = 0.5; party.buzz(players[e.i], [60, 40, 60, 40, 60]); tellAll(); }, saved(e) { SheepSound.play('saved'); view[e.i].sv += 5; say('Phew!', ...at(w.sheep[e.i], 84), '#fffaf0', 27); tellAll(); },
      fall(e) { bleat(e.i, 1.1, 1.2, 0.42); view[e.i].baa = 3; party.buzz(players[e.i], 300); if (e.by != null) { knocked[e.by]++; const by = w.sheep[e.by], [x, y] = at(by, 124); say('+1', x, y, players[e.by].hex, 46); pop(e.by); SheepSound.play('pop'); } chips[e.i].chip.classList.add('out'); tellAll(); },
      splash(e) { SheepSound.play('splash'); const s = w.sheep[e.i]; smoke(s.x, w.bounds.bottom * TILT + 46, 16, 46, { r: 20, life: 1 }); puffs(e.i, s.x, w.bounds.bottom * TILT + 34, 6, 170, 0, -1); },
      ride(e) { SheepSound.play('pop'); tellAll(); }, whoosh(e) { SheepSound.play('whoosh', e.power * 0.4); const s = w.sheep[e.i]; smoke(s.x, s.y * TILT, 5, 18); }, puff: () => SheepSound.play('pop'),
      star(e) { SheepSound.play('star', e.worth); starry[e.i] += e.worth; chips[e.i].stars.textContent = '★ ' + starry[e.i]; for (let j = 0; j < 8; j++) spark('dot', e.x, e.y * TILT, { vx: Math.cos(j * 0.785) * 170, vy: Math.sin(j * 0.785) * 170, drag: 3, life: 0.5, r: 5, color: '#ffe07a' }); if (e.worth > 1) say('+3', e.x, e.y * TILT - 20, '#c98612', 32); party.buzz(players[e.i], 25); },
      warn(e) { SheepSound.play('rumble'); setNote(e.last ? 'Everything is crumbling!' : 'The orange ground will fall!', e.seconds + 0.3); if (!calm) shake = Math.max(shake, 4); },
      crumble(e) { SheepSound.play('crumble'); falling.push({ t: e.tile, y: 0, v: rand(-40, 20), rot: 0, vr: rand(-1.4, 1.4), age: 0 }); smoke(e.tile.x, e.tile.y * TILT + 8, 4, 38, { color: A.THEMES[w.island].soil[0], r: 9 }); coast = A.coast(w); squash = w.shrooms.map(() => 0); },
      clover(e) { SheepSound.play('clover'); say('A golden clover!', e.x, e.y * TILT - 100, '#fff2b8', 28); }, lost() {}, eat(e) { SheepSound.play('grow'); view[e.i].sv -= 10; const [x, y] = at(w.sheep[e.i]); say('BIG!', x, y - 80, '#ffe07a', 48); for (let j = 0; j < 14; j++) spark('dot', x, y, { vx: Math.cos(j * 0.45) * 240, vy: Math.sin(j * 0.45) * 200, drag: 3, life: 0.7, r: 6, color: '#ffe07a' }); party.buzz(players[e.i], 120); }, small: (e) => { SheepSound.play('shrink'); view[e.i].sv += 6; }, end() {},
    };
    const bleat = (i, len = 0.5, pitch = 1, fall) => { view[i].baa = Math.max(view[i].baa, len); SheepSound.play('baa', (0.82 + ((i * 5) % 8) * 0.07) * pitch, len, 0.13, fall); }, pop = (i) => { const c = chips[i].chip; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); };
    const hop = (i) => { const v = view[i]; if (v.hop > 0 || !v.down) return; v.hv = 360; v.hop = 0.01; v.sv -= 6; bleat(i, 0.35); };

    /* ---------- sixty times a second ---------- */
    const step = (dt) => {
      t += dt; view.forEach((v, i) => { const s = w.sheep[i]; v.px = s.x; v.py = s.y; v.pz = s.z; });
      if (phase === 'intro') {
        const len = Cozy.ms(2700) / 1000; players.forEach((p, i) => { const v = view[i]; if (p.auto && v.down && Math.random() < dt * 0.35) hop(i); });
        if (t >= len) { phase = 'play'; t = 0; setCard(); view.forEach((v) => { v.down = true; }); tellAll(); party.countdown(); } return;
      }
      if (phase === 'score') { if (board.turn && t > 0.9) board.turn(); if (t > Cozy.ms(3000) / 1000 + 0.6) begin(); return; }
      if (stop > 0) { stop--; return; }
      players.forEach((p, i) => {
        const o = inputs[i]; if (p.auto) { SheepAI.think(w, w.sheep[i], minds[i], options.level, Math.random, dt, o); p.pad.x = o.x; p.pad.y = o.y; o.down ? p.pad.held.add('bump') : p.pad.held.delete('bump'); p.pad.taps.length = 0; }
        o.x = p.pad.x; o.y = p.pad.y; o.down = p.pad.down('bump'); o.tap = false; while (p.pad.pressed('bump')) o.tap = true; if (phase === 'over') { if (o.tap && R.up(w.sheep[i])) hop(i); o.x *= 0.5; o.y *= 0.5; }
      });
      w.hurry = players.every((p, i) => p.auto || !R.up(w.sheep[i])); for (const e of R.step(w, inputs, dt)) { happened[e.type](e); }
      if (note) { noteLeft -= dt; note.lastChild.style.setProperty('--left', clamp(noteLeft / noteTotal, 0, 1)); if (noteLeft <= 0) setNote(''); }
      if (phase === 'play') { for (const q of w.order) if (q.on && q.warn > 0 && Math.random() < dt * 0.9) SheepSound.play('crack', q.warn / 3.6); if (w.over) finish(); }
      else if (phase === 'over') { w.sheep.forEach((s, i) => { if (s.place === 1 && R.up(s) && t > 0.4 && view[i].hop <= 0 && Math.random() < dt * 5) { view[i].hv = 380; view[i].hop = 0.01; if (Math.random() < 0.5) bleat(i, 0.4); } }); if (t > Cozy.ms(no + 1 < rounds ? 2100 : 2700) / 1000 + 0.5) { if (no + 1 < rounds) showBoard(); else return (result = ending()); } }
    };
    // stars only decide between equal points: they count far less than one point
    const ending = () => ({ scores: total.map((x, i) => x + Math.min(starry[i], 9999) / 10000), text: (s, p) => plural(total[p.seat], 'point') + (starry[p.seat] ? `, ${plural(starry[p.seat], 'star')}` : '') });

    /* ---------- movement that is only for the eye ---------- */
    const animate = (dt) => {
      clock += dt; shake *= Math.exp(-dt * 9); for (let i = 0; i < squash.length; i++) squash[i] *= Math.exp(-dt * 7);
      if (phase === 'intro' || party.counting) players.forEach((p, i) => { if (!p.auto) while (p.pad.pressed('bump')) hop(i); });
      view.forEach((v, i) => {
        const s = w.sheep[i], speed = Math.hypot(s.vx, s.vy), len = Cozy.ms(2700) / 1000;
        if (phase === 'intro' && !v.down) { const q = (t / len - v.drop * 0.8) / 0.22; v.z = q < 0 ? 760 : Math.max(0, 760 * (1 - q * q)); if (q >= 1) { v.down = true; v.z = 0; v.sv += 11; SheepSound.play('thud', 400); smoke(s.x, s.y * TILT, 6, 34, { color: A.THEMES[w.island].glow }); if (Math.random() < 0.6) bleat(i, 0.3); } } else v.z = 0;
        if (v.hop > 0) { v.hv -= 1500 * dt; v.hop += v.hv * dt; if (v.hop <= 0) { v.hop = 0; v.hv = 0; v.sv += 6; } }
        const want = s.charge > 0 && R.up(s) ? 0.15 * s.charge : 0; for (let j = 0; j < 2; j++) { v.sv += ((want - v.sq) * 420 - v.sv * 15) * dt * 0.5; v.sq += v.sv * dt * 0.5; } v.sq = clamp(v.sq, -0.38, 0.45);
        v.walk += (s.state === 'stand' && phase !== 'intro' ? speed * 0.058 : s.state === 'teeter' || s.state === 'fall' ? 26 : 0) * dt;
        if (s.state === 'tumble' && s.spin) v.rot += s.spin * speed * dt * 0.0135; else if (s.state === 'fall' && s.t > 0.34) v.rot += (i % 2 ? 1 : -1) * 6.5 * dt; else { v.rot = Math.atan2(Math.sin(v.rot), Math.cos(v.rot)); v.rot *= Math.exp(-dt * 12); }
        v.blink -= dt; if (v.blink < -0.13) v.blink = rand(1.5, 5); v.baa = Math.max(0, v.baa - dt);
        if (R.up(s) && s.charge >= 0 && !party.frozen) { v.puff -= dt; if (v.puff <= 0) { v.puff = 0.15 - s.charge * 0.09; const [x, y] = at(s, 62); SheepSound.play('steam', s.charge); for (const q of [-1, 1]) smoke(x + Math.cos(s.face) * 28 + q * 17, y + Math.sin(s.face) * 10, 1, 3, { vx: q * rand(30, 70 + s.charge * 80), vy: rand(-110, -50) - s.charge * 60, r: 5 + s.charge * 6 }); } }
        if (s.state === 'ram' && !party.frozen) { const [x, y] = at(s, 10); if (Math.random() < 0.7) smoke(x, y, 1, 14, { r: 9 }); if (Math.random() < s.power * 0.35) puffs(i, x, y - 24, 1, 60); }
        if (s.state === 'teeter' && Math.random() < dt * 14) { const [x, y] = at(s, 74); spark('dot', x + rand(-22, 22), y, { vx: rand(-90, 90), vy: rand(-130, -60), g: 500, life: 0.5, r: 3.6, color: '#d6f2ff' }); }
        if (phase === 'play' && s.state === 'stand' && speed < 20 && s.charge < 0) { v.idle -= dt; if (v.idle < 0) { v.idle = rand(4, 10); if (Math.random() < 0.4) bleat(i, 0.35); } }
      });
      for (const b of bits) { b.t += dt; const e = Math.exp(-dt * b.drag); b.vx *= e; b.vy = b.vy * e + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; } bits = bits.filter((b) => b.t < b.life);
      for (const f of falling) { f.age += dt; f.v += 1300 * dt; f.y += f.v * dt; f.rot += f.vr * dt; } falling = falling.filter((f) => f.age < 1.1);
      for (const c of clouds) { c.x += c.v * dt; if (Math.abs(c.x) > 1250) c.x = -Math.sign(c.x) * 1200; }
    };

    /* ---------- the picture ---------- */
    const drawTile = (q, x, y, shaky) => {
      const depth = clamp(1 - Math.hypot(q.x / w.a, (q.y - w.b * 0.1) / (w.b * 1.25)), 0, 1), front = R.around(w, q); if (!q.on || !front[1] || !front[2]) put(g, art.cliffs[depth > 0.4 ? 2 : depth > 0.14 ? 1 : 0][q.n % 3], x, y);
      put(g, q.ice ? art.ices[q.n % 6] : art.tops[(((q.q - q.r) % 3) + 3) % 3 + 3 * (q.n % 4)], x, y); if (shaky) { g.save(); g.translate(x, y); g.globalAlpha = shaky; g.fillStyle = '#f27b2c'; A.hex(g, -2); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#8f3413'; g.lineWidth = 3; g.stroke(); put(g, art.cracks[q.n % 4]); g.restore(); }
    };
    const drawSheep = (i, part) => {
      const s = w.sheep[i], v = view[i], x = v.px + (s.x - v.px) * part, y = v.py + (s.y - v.py) * part, z = v.pz + (s.z - v.pz) * part + v.z + v.hop, speed = Math.hypot(s.vx, s.vy), big = s.r / R.T.sheep, riding = s.state === 'ride', wild = s.state === 'tumble' || s.dizzy > 0.12;
      if (phase === 'over' && s.place === 1 && R.up(s)) v.turn += (Math.atan2(Math.sin(Math.PI / 2 - s.face), Math.cos(Math.PI / 2 - s.face)) - v.turn) * 0.12; // the winner looks into the room
      const jit = s.charge > 0 && R.up(s) ? Math.sin(clock * 70 + i) * s.charge * 2.6 : 0, p = { face: s.face + v.turn, walk: v.walk, stride: s.state === 'stand' ? Math.min(1, speed / 170) : 0, rot: v.rot, sx: 1 + v.sq * 0.8, sy: 1 - v.sq, wool: s.wool, charge: R.up(s) ? s.charge : -1, blink: v.blink < 0, kick: s.state === 'teeter' || s.state === 'fall', legs: !riding, bob: s.state === 'stand' ? Math.abs(Math.sin(v.walk)) * 6 * Math.min(1, speed / 170) : riding ? Math.sin(clock * 2 + i) * 2 : 0, nod: 0 };
      p.mood = s.state === 'fall' || s.state === 'teeter' ? 'scared' : wild ? 'dizzy' : phase === 'over' && s.place === 1 ? 'happy' : s.charge > 0.05 || s.state === 'ram' ? 'angry' : v.baa > 0 ? 'baa' : ''; if (s.state === 'ram') { p.rot += Math.cos(s.face) * 0.16; p.sx += 0.1; p.sy -= 0.06; } if (s.state === 'teeter') p.rot += Math.sin(s.t * 17) * 0.2 + s.nx * 0.16;
      p.flap = wild || p.kick ? Math.sin(clock * 30) * 0.5 : clamp(s.vz / 400, -0.5, 0.5); g.save(); g.translate(x + jit + (s.state === 'teeter' ? s.nx * 9 : 0), y * TILT - z + (s.state === 'teeter' ? s.ny * 6 : 0)); let scale = big; if (riding) { scale = 0.76 * Math.min(1, s.t * 3); put(g, rides[i], 0, 4 + Math.sin(clock * 2 + i) * 2); g.translate(0, 2); } if (s.state === 'fall') scale *= Math.max(0.72, 1 - s.t * 0.2); g.scale(scale, scale); A.sheep(g, looks[i], p); g.restore();
      const finder = phase === 'intro' || party.counting ? 1.3 : riding ? 0.82 : 1; const under = riding && (y * TILT - 74) * w.zoom < 88 - MID; if (riding) v.tag += ((under ? 48 : -72) - v.tag) * 0.15; else v.tag = -72; // near the score bar the name hangs below the cloud
      return { i, x, y: y * TILT - z + (riding ? v.tag : -102 * big) - (finder > 1 ? 8 : 0), s: finder };
    };
    const draw = (part) => {
      const now = performance.now(), dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; measure(); if (!party.paused && !document.querySelector('dialog[open]')) animate(dt);
      const W = canvas.width, H = canvas.height, sx = Math.sin(clock * 61) * shake, sy = Math.cos(clock * 53) * shake * 0.7; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(skyPic, 0, 0);
      const wide = W / k / 2, base = () => g.setTransform(k, 0, 0, k, px + sx * k * 0.4, py + sy * k * 0.4); base(); g.globalAlpha = 0.8; for (const c of clouds) { g.save(); g.translate(c.x, c.y); g.scale(c.s, c.s); put(g, cloudPic); g.restore(); } g.globalAlpha = 1;
      const bank = (row, y, s, gap, drift, seed) => { g.fillStyle = seaColors[row]; g.fillRect(-wide - 20, y, wide * 2 + 40, SH); for (let x = -wide - 120 + (((clock * drift + seed) % gap) + gap) % gap - gap; x < wide + 140; x += gap) { const n = Math.round((x - clock * drift - seed) / gap); g.save(); g.translate(x, y + Math.sin(clock * 0.8 + n * 1.7) * 6 + Math.abs(n % 3) * 9); g.scale(s, s); put(g, seaPics[row]); g.restore(); } };
      bank(0, SH - MID - 34, 1.7, 165, 7, 40);
      const z = k * w.zoom, scene = () => g.setTransform(z, 0, 0, z, px + sx * k, py + sy * k); scene();
            // from back to front: tiles, and whoever floats or falls between them
      const tags = [], between = []; w.sheep.forEach((s) => { if (s.state === 'ride' || (s.state === 'fall' && !s.wet)) between.push({ y: s.y - (s.state === 'fall' ? 12 : 0), draw: () => { const l = drawSheep(s.i, part); if (s.state === 'ride') tags.push(l); } }); });
      for (const q of w.stars) between.push({ y: q.y, draw: () => A.star(g, q.x, q.y * TILT + Math.sin(q.t * 2) * 5, q.t, q.worth > 1) }); for (const f of falling) between.push({ y: f.t.y, draw: () => { g.save(); g.globalAlpha = clamp(1.9 - f.age * 1.8, 0, 1); g.translate(f.t.x, f.t.y * TILT + f.y); g.rotate(f.rot * Math.min(1, f.age)); drawTile(f.t, 0, 0, 0.5); g.restore(); } });
      if (!tilesInRows || rowsFor !== w) { tilesInRows = w.order.slice().sort((a, b) => a.y - b.y || a.x - b.x); rowsFor = w; } between.sort((a, b) => a.y - b.y); let n = 0;
      for (const q of tilesInRows) { while (n < between.length && between[n].y < q.y - 20) between[n++].draw(); if (!q.on) continue; if (q.warn > 0) { const near = 1 - q.warn / 3.7, a = calm ? 0 : 1 + near * 2.4; drawTile(q, q.x + Math.sin(clock * 47 + q.n) * a, q.y * TILT + Math.cos(clock * 41 + q.n) * a * 0.6 + near * 5, clamp(0.62 + Math.sin(clock * (6 + near * 16)) * 0.22 + near * 0.15, 0, 0.95)); } else drawTile(q, q.x, q.y * TILT, 0); }
      const front = () => { while (n < between.length) between[n++].draw(); };
      const th = art.th; g.lineCap = 'round'; g.strokeStyle = th.lip; g.lineWidth = 7; g.stroke(coast.back); g.stroke(coast.front); g.strokeStyle = th.glow; g.lineWidth = 2.6; g.stroke(coast.back); g.stroke(coast.front); if (th.ice) { g.strokeStyle = '#fff'; g.lineWidth = 9; g.stroke(coast.shore); g.strokeStyle = '#a4cfe0'; g.lineWidth = 2; g.stroke(coast.shore); } front();
      // on the ground: shadows, a ring in everybody's color, and where a charge will go
      const standing = w.sheep.filter(R.up); for (const s of standing) {
        const v = view[s.i], x = v.px + (s.x - v.px) * part, y = (v.py + (s.y - v.py) * part) * TILT, h = s.z + v.z + v.hop, b = (s.r / 36) * clamp(1 - h / 900, 0.3, 1); g.fillStyle = `rgba(50,40,30,${0.26 * clamp(1 - h / 500, 0.2, 1)})`; oval(g, x, y + 1, 38 * b, 20 * b); g.strokeStyle = A.CREAM; g.lineWidth = 8; g.beginPath(); g.ellipse(x, y, 45 * b, 28 * b, 0, 0, TAU); g.stroke(); g.strokeStyle = players[s.i].hex; g.lineWidth = 4.6; g.stroke();
        if (s.charge >= 0 && !w.over) { const c = s.charge, L = 34 + c * 135, wide2 = 13 + c * 10; g.save(); g.translate(x, y); g.scale(1, TILT); g.rotate(s.face); g.translate(48 * b, 0); g.beginPath(); g.moveTo(0, -wide2 * 0.5); g.lineTo(L - 26, -wide2 * 0.62); g.lineTo(L - 26, -wide2 * 1.35); g.lineTo(L + 8, 0); g.lineTo(L - 26, wide2 * 1.35); g.lineTo(L - 26, wide2 * 0.62); g.lineTo(0, wide2 * 0.5); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = A.CREAM; g.lineWidth = 8; g.stroke(); g.fillStyle = c === 1 && Math.sin(clock * 24) > 0 ? '#fff4c9' : players[s.i].hex; g.fill(); g.restore(); }
      }
      if (w.clover) { const c = w.clover, h = c.wait > 0 ? (c.wait / 1.6) ** 1.6 * 420 : 0; g.fillStyle = 'rgba(80,50,0,.25)'; oval(g, c.x, c.y * TILT + 4, 24 * (1 - h / 700), 11 * (1 - h / 700)); }
      const things = [...standing.map((s) => ({ y: s.y, draw: () => tags.push(drawSheep(s.i, part)) })), ...w.shrooms.map((m, i) => ({ y: m.y, draw: () => { const bad = m.tile.warn > 0; g.save(); if (bad && !calm) g.translate(Math.sin(clock * 47) * 2, 0); A.mushroom(g, m, squash[i] || 0); g.restore(); } }))]; if (w.clover) { const c = w.clover, h = c.wait > 0 ? (c.wait / 1.6) ** 1.6 * 420 : Math.abs(Math.sin(clock * 3)) * 9; things.push({ y: c.y, draw: () => A.clover(g, c.x, c.y * TILT - 28 - h, clock) }); }
      things.sort((a, b) => a.y - b.y).forEach((o) => o.draw());
      base(); bank(1, SH - MID + 12, 1.5, 150, -11, 0); scene();
      if (w.island === 'pond') { g.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 46; i++) { const a = i * 97.3, y = ((a * 7 + clock * (26 + (i % 5) * 8)) % 900) - 440; ball(g, ((a * 13 + Math.sin(clock * 0.7 + i) * 26) % 1500) - 750, y, 1.6 + (i % 3)); } } else if (w.island === 'twins') for (let i = 0; i < 18; i++) { const b = Math.sin(clock * 1.6 + i * 2.4); if (b < 0) continue; g.fillStyle = `rgba(255,240,150,${b * 0.85})`; ball(g, Math.sin(clock * 0.21 + i * 3.1) * 620, Math.cos(clock * 0.17 + i * 1.9) * 300, 3.4); }
      for (const b of bits) {
        const q = b.t / b.life, fade = Math.min(1, (1 - q) * 2.4); g.globalAlpha = fade; if (b.kind === 'wool') { g.save(); g.translate(b.x, b.y); g.rotate(b.rot); g.scale(b.r, b.r); put(g, wool[b.i]); g.restore(); }
        else if (b.kind === 'smoke') { g.globalAlpha = (1 - q) * 0.85; g.fillStyle = b.color; ball(g, b.x, b.y, b.r * (0.7 + q * 0.8)); } else if (b.kind === 'dot') { g.fillStyle = b.color; ball(g, b.x, b.y, b.r * (1 - q * 0.6)); } else if (b.kind === 'leaf') { g.save(); g.translate(b.x, b.y); g.rotate(b.rot); g.fillStyle = b.color; g.fillRect(-b.r, -b.r * 0.5, b.r * 2, b.r); g.restore(); }
        else if (b.kind === 'ring') { g.strokeStyle = '#fffaf0'; g.lineWidth = 8 * (1 - q); g.beginPath(); g.ellipse(b.x, b.y, b.r * (0.3 + q * 0.8), b.r * (0.3 + q * 0.8) * 0.75, 0, 0, TAU); g.stroke(); }
        else if (b.kind === 'bang') { const r = b.r * (0.6 + Math.sin(Math.min(1, q * 1.4) * Math.PI) * 0.6); for (const [c, m] of [['#e8642f', 1.16], ['#ffd766', 0.96], ['#fffaf0', 0.55]]) { g.fillStyle = c; g.beginPath(); for (let j = 0; j < 18; j++) { const a = b.rot + (j / 18) * TAU, d = r * m * (j % 2 ? 0.58 : 1); g.lineTo(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d); } g.closePath(); g.fill(); } }
      } g.globalAlpha = 1;
      // names, moved apart where they would hide each other
      tags.sort((a, b) => b.y - a.y); const placed = []; for (const l of tags) { const pic = tag(l.i), v = view[l.i], hw = (pic.w * l.s) / 2, hh = 17 * l.s; let y = l.y; for (let r = 0; r < 4; r++) for (const o of placed) if (Math.abs(o.x - l.x) < o.hw + hw - 8 && Math.abs(o.y - y) < o.hh + hh) y = o.y - o.hh - hh; const want = l.y - y; v.lift += (want - v.lift) * Math.min(1, dt * 10); placed.push({ x: l.x, y, hw, hh }); l.at = l.y - v.lift; }
      for (const l of tags.reverse()) { const s = w.sheep[l.i]; g.save(); g.translate(l.x, l.at + (l.s > 1.2 ? Math.sin(clock * 5 + l.i) * 4 : 0)); g.scale(l.s, l.s); g.globalAlpha = s.state === 'ride' ? 0.92 : 1; put(g, tag(l.i)); if (s.state === 'teeter') { g.font = '34px Caprasimo'; g.textAlign = 'center'; g.lineWidth = 8; g.lineJoin = 'round'; g.strokeStyle = '#a23c17'; g.fillStyle = '#fff4c9'; g.strokeText('!', 0, -24 + Math.sin(clock * 24) * 3); g.fillText('!', 0, -24 + Math.sin(clock * 24) * 3); } g.restore(); }
      for (const b of bits) if (b.kind === 'text') { const q = b.t / b.life; g.save(); g.translate(b.x, b.y); const s = Math.min(1, q * 9) * (1 + Math.max(0, 0.18 - q) * 1.5); g.scale(s, s); g.globalAlpha = Math.min(1, (1 - q) * 3); g.font = `${b.r}px Caprasimo`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = b.r * 0.28; g.strokeStyle = b.color === '#fffaf0' || b.color[1] === 'f' ? '#5a3324' : '#fffaf0'; g.strokeText(b.text, 0, 0); g.fillStyle = b.color; g.fillText(b.text, 0, 0); g.restore(); }
      players.forEach((p, i) => { if (chips[i].n.textContent !== p.name) chips[i].n.textContent = p.name; });
    };
    let tilesInRows = null, rowsFor = null;

    await document.fonts.load('800 23px Nunito'); await document.fonts.load('34px Caprasimo'); if (signal.aborted) throw signal.reason;
    begin(); window.SheepGame = { get w() { return w; }, get phase() { return phase; }, get no() { return no; }, get total() { return total; }, get stars() { return starry; }, get bits() { return bits.length; }, route, step, draw, animate, tell: () => shown };
    return party.loop({ step, draw, countdown: false }); // every round has its own 3, 2, 1
  };

  window.party = Cozy.party({
    id: 'bumper-sheep', title: 'Bumper Sheep', tagline: 'Fluffy sheep, a floating island, and not enough room for everybody.', hint: 'Your phone steers your sheep.', min: 2, max: 8, computers: true, mode: 'live',
    howTo: '<p>Be the <b>last sheep standing</b> on the island.</p><h3>Bump</h3><p>Steer with the joystick. <b>Hold the button</b> to build up steam, <b>let go</b> to shoot forward. Holding longer makes a bigger bump, but you walk slowly while you hold, and if you miss you slide on.</p><p>Every bump knocks off some wool. With less wool you are lighter and fly further.</p><h3>The edge</h3><p>Orange, shaking ground falls after three seconds. If your sheep wobbles on the edge, steer back to land!</p><h3>After a fall</h3><p>You get a little cloud. Fly around and catch stars: they break a tie at the end.</p><h3>Points</h3><p>Last sheep standing 3, second 2, third 1. One more for every sheep you bump off. (Second counts from 3 players, third from 4.)</p>',
    options: [{ id: 'rounds', label: 'Rounds', value: 5, choices: [3, 5, 7].map((n) => ({ value: n, label: String(n) })) }, { id: 'level', label: 'Computer skill', value: 'medium', choices: [{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }] }],
    play,
  });
})();
