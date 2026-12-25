/* Snowball Fight on the TV and the phones. The rules are in rules.js; this file shows what they say, with as much snow as possible. */
(() => {
  'use strict';
  const { el } = Cozy, A = SnowArt, R = SnowRules, { TILT, put, ball, oval } = A, TAU = Math.PI * 2, SW = 1600, SH = 900, MID = 478, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a), nth = (n) => n + ['th', 'st', 'nd', 'rd'][n < 4 ? n : 0], plural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;
  const HEART = new Path2D('M0 4.6C-5.6 0.6 -6.2 -2.6 -4.4 -4.4C-2.9 -5.9 -0.9 -5.2 0 -3.6C0.9 -5.2 2.9 -5.9 4.4 -4.4C6.2 -2.6 5.6 0.6 0 4.6Z');

  const play = async ({ players, options, round: game, party, stage, signal }) => {
    const canvas = el('canvas', { role: 'img', 'aria-label': 'Penguins in a snowy yard' }), g = canvas.getContext('2d', { alpha: false }), over = el('div', { class: 'over' }), still = Cozy.reducedMotion(), N = players.length;
    stage.replaceChildren(canvas, over);
    const chips = players.map((p) => { const n = el('span', { class: 'name' }, p.name), b = el('b', {}, '0'), extra = el('span', { class: 'extra' }), chip = el('div', { class: 'chip' }, Cozy.token(p.color), n, b, extra); return { chip, n, b, extra }; }), roundLabel = el('div', { class: 'round' }); over.append(el('div', { class: 'hud', 'data-n': N }, roundLabel, chips.map((c) => c.chip)));
    const total = players.map(() => 0), splats = players.map(() => 0), route = R.route(options.rounds, Math.random, game === 1), rounds = route.length;
    let no = -1, w = null, view = [], minds = [], knocked = [], points = [], phase = 'intro', t = 0, stop = 0, shake = 0, note = null, noteLeft = 0, noteTotal = 1, card = null, board = null, clock = 0, last = 0, bits = [], shaken = new Map(), flakes = [];
    const inputs = players.map(() => ({ x: 0, y: 0, throw: false, slide: false }));

    /* ---------- phones ---------- */
    const shown = players.map(() => ''), tell = (i, title, text = '') => { const key = title + '|' + text; if (shown[i] === key) return; shown[i] = key; party.show(players[i], { view: 'pad', title, text, stick: true, buttons: [{ id: 'throw', label: 'Throw' }, { id: 'slide', label: 'Slide' }] }); };
    const tellAll = () => players.forEach((p, i) => {
      const s = w.penguins[i], c = Cozy.COLORS[p.color].name.toLowerCase();
      if (phase === 'intro') tell(i, `You are the ${c} penguin`, 'Press a button to hop and find yourself');
      else if (phase === 'play') { if (R.up(s)) tell(i, s.power ? `${R.GIFTS[s.power.type].name}!` : s.shield > 0 ? 'Snow globe: one hit bounces off' : 'Be the last one warm!', 'Throw snowballs. Slide to duck under them'); else tell(i, s.state === 'out' ? 'All snow!' : 'You’re a snow cloud now', s.state === 'out' ? '' : 'Throw drops snow that slows them down'); }
      else if (phase === 'over') tell(i, s.place === 1 ? 'Last one warm!' : `${nth(s.place)} this round`, `${plural(points[i].points, 'point')} this round`);
      else if (phase === 'score') tell(i, plural(total[i], 'point') + ' so far', no + 1 < rounds ? `Next: round ${no + 2} of ${rounds}` : '');
    });

    /* ---------- sizes and pictures ---------- */
    let k = 1, px = 0, py = 0, fine = 1, size = '', sky, land, tree, badges, small, looks, label = [], tracks, tg;
    const measure = () => {
      const ratio = Math.min(2, devicePixelRatio), W = Math.max(2, Math.round(canvas.clientWidth * ratio)), H = Math.max(2, Math.round(canvas.clientHeight * ratio)), key = [W, H, no].join(); if (key === size) return; size = key;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } k = Math.min(W / SW, H / SH); px = W / 2; py = (H - SH * k) / 2 + MID * k; over.style.setProperty('--k', k / ratio); fine = k * w.zoom;
      sky = A.backdrop(W, H, px, py, k); land = A.yard(w, fine); tree = A.treeSprite(fine); badges = {}; small = {}; for (const type in R.GIFTS) { badges[type] = A.badge(fine * 1.2, type); small[type] = A.badge(fine * 1.4, type, 14); } looks = players.map((p) => A.look(p.color)); label = [];
      const ts = Math.min(1.25, fine); tracks = A.sprite(...land.box, ts, () => {}); tg = tracks.c.getContext('2d'); tg.setTransform(ts, 0, 0, ts, land.box[2] * ts, land.box[3] * ts);
    };
    const tag = (i) => { // the name above a penguin
      const p = players[i], l = looks[i]; if (label[i]?.name === p.name) return label[i].pic; const c = document.createElement('canvas').getContext('2d'); c.font = '800 23px Nunito'; let name = p.name; while (name.length > 3 && c.measureText(name).width > 132) name = name.slice(0, -1).trimEnd(); if (name !== p.name) name += '…';
      const wide = c.measureText(name).width + 48, pic = A.sprite(wide + 8, 46, wide / 2 + 4, 23, fine * 1.35, (d) => { d.fillStyle = A.CREAM; d.beginPath(); d.roundRect(-wide / 2 - 3, -19, wide + 6, 38, 19); d.fill(); d.fillStyle = p.hex; d.beginPath(); d.roundRect(-wide / 2, -16, wide, 32, 16); d.fill(); d.fillStyle = l.ink; d.save(); d.translate(-wide / 2 + 8, -10.5); d.scale(0.88, 0.88); d.fill(l.path); d.restore(); d.font = '800 23px Nunito'; d.textBaseline = 'middle'; d.fillText(name, -wide / 2 + 35, 1); });
      label[i] = { name: p.name, pic, wide }; return pic;
    };

    /* ---------- snow in the air ---------- */
    const spark = (kind, x, y, o) => { if (bits.length > 360) bits.shift(); bits.push({ kind, x, y, vx: 0, vy: 0, g: 0, drag: 1, t: 0, life: 0.6, r: 6, color: '#fff', ...o }); }, at = (s, h = 40) => [s.x, s.y * TILT - h];
    const burst = (x, y, n, force, o = {}) => { for (let j = 0; j < n; j++) { const a = rand(0, TAU), v = force * rand(0.25, 1); spark('snow', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - rand(30, 150), g: 620, drag: 1.6, life: rand(0.4, 0.9), r: rand(2.5, 6), ...o }); } };
    const puff = (x, y, n, r, o = {}) => { for (let j = 0; j < n; j++) spark('puff', x + rand(-r, r), y + rand(-r, r) * 0.5, { vx: rand(-40, 40), vy: rand(-50, -10), life: rand(0.35, 0.8), r: rand(8, 16), drag: 2, ...o }); };
    const say = (text, x, y, color, big = 34, edge = '#27315c') => spark('text', x, y, { text, color, edge, vy: -70, drag: 1.4, life: 1.5, r: big });
    const dent = (x, y, r) => { if (!tg) return; tg.fillStyle = 'rgba(150,180,218,.3)'; oval(tg, x, y * TILT + 2, r, r * 0.6); tg.fillStyle = 'rgba(255,255,255,.9)'; oval(tg, x - 1, y * TILT + 4, r * 0.75, r * 0.36); };

    /* ---------- the course of a game ---------- */
    const setNote = (text, seconds) => { note?.remove(); note = null; if (!text) return; note = el('div', { class: 'say-now', role: 'status' }, text, el('i')); noteLeft = noteTotal = seconds; over.append(note); };
    const setCard = (...kids) => { card?.remove(); card = kids.length ? el('div', { class: 'title-card' }, ...kids) : null; if (card) over.append(card); };
    const begin = () => {
      no++; w = R.create({ count: N, arena: route[no], random: Math.random }); minds = players.map(() => SnowAI.mind(Math.random)); knocked = players.map(() => 0); bits = []; shaken = new Map(); phase = 'intro'; t = 0; stop = 0; shake = 0; setNote(''); board?.remove(); board = null;
      view = w.penguins.map((s, i) => ({ px: s.x, py: s.y, walk: rand(0, 6), pop: 0, up: (i / N) * 0.5, hop: 0, hv: 0, blink: rand(1, 4), lift: 0, trail: 0, foot: 1, out: 0, warm: s.warm, heart: 0 }));
      flakes = Array.from({ length: still ? 0 : 70 }, () => ({ x: rand(-900, 900), y: rand(-520, 460), v: rand(26, 70), s: rand(1.4, 3.6), a: rand(0, 6) }));
      roundLabel.textContent = `Round ${no + 1} of ${rounds}`; chips.forEach((c) => c.chip.classList.remove('out'));
      setCard(el('small', {}, `Round ${no + 1} of ${rounds}`), el('h2', {}, w.kind.name), el('p', {}, w.kind.line)); Cozy.announce(`Round ${no + 1}. ${w.kind.name}. ${w.kind.line}`); SnowSound.play('round'); players.forEach((p) => p.pad.reset()); measure(); tellAll();
    };
    const finish = () => {
      phase = 'over'; t = 0; setNote(''); points = R.score(w, knocked); const best = w.penguins.filter((s) => s.place === 1).map((s) => players[s.i]); points.forEach((p, i) => (total[i] += p.points));
      setCard(el('h2', { class: 'who' }, best.length === 1 ? [Cozy.token(best[0].color), `${best[0].name} wins the round!`] : 'All snowed in at once!'), el('p', {}, best.length === 1 ? 'The last one warm' : `${best.map((p) => p.name).join(' and ')} share the win`)); Cozy.announce(card.textContent); SnowSound.play('round'); tellAll();
      w.penguins.forEach((s, i) => { if (s.place === 1 && R.up(s)) { const [x, y] = at(s, 60); for (let j = 0; j < 26; j++) spark('leaf', x, y, { vx: rand(-260, 260), vy: rand(-420, -120), g: 420, drag: 1.2, rot: rand(0, 6), vr: rand(-8, 8), life: rand(1.2, 2.4), r: rand(5, 9), color: Cozy.pick([players[i].hex, '#f4b53f', '#ffffff', '#9fd0f2']) }); } });
    };
    const showBoard = () => {
      phase = 'score'; t = 0; setCard(); const before = total.map((x, i) => x - points[i].points), rank = (v) => players.map((_, i) => i).sort((a, b) => v[b] - v[a] || a - b), first = rank(before), then = rank(total), high = Math.max(...total);
      const rows = players.map((p, i) => { const q = points[i], b = el('b', {}, before[i]); return { b, li: el('li', { style: `--i:${first.indexOf(i)}` }, Cozy.token(p.color), el('span', { class: 'name' }, p.name), el('span', { class: 'got' }, q.base ? el('span', {}, `${nth(q.place)} +${q.base}`) : null, q.knocked ? el('span', {}, `${plural(q.knocked, 'snowman')} +${q.knocked}`.replace('snowmans', 'snowmen')) : null), b) }; });
      board = el('div', { class: 'scores' }, el('h2', {}, `After round ${no + 1} of ${rounds}`), el('ol', { style: `--n:${N}` }, rows.map((r) => r.li))); board.turn = () => { board.turn = null; rows.forEach((r, i) => { r.li.style.setProperty('--i', then.indexOf(i)); r.b.textContent = total[i]; r.li.classList.toggle('lead', total[i] === high && high > 0); }); chips.forEach((c, i) => { c.b.textContent = total[i]; }); Cozy.sound('good'); }; over.append(board); tellAll();
    };

    /* ---------- what just happened ---------- */
    const pop = (i) => { const c = chips[i].chip; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); };
    const happened = {
      throw(e) { const s = w.penguins[e.i]; SnowSound.play(e.big ? 'heave' : 'throw', e.many); const [x, y] = at(s, 44); puff(x + Math.cos(s.face) * 26, y + Math.sin(s.face) * 14, e.big ? 5 : 2, 6, { r: rand(4, 8) }); },
      poof(e) { SnowSound.play('poof', e.big ? 1.6 : 1); const y = e.y * TILT - (e.fence ? 26 : 8); burst(e.x, y, e.big ? 16 : 7, e.big ? 240 : 150); puff(e.x, y, e.big ? 4 : 2, 8); if (!e.fence) dent(e.x, e.y, e.big ? 26 : 11); },
      chip(e) { SnowSound.play(e.hard ? 'thunk' : 'chip'); shaken.set(e.id, 1); burst(e.x, e.y * TILT - 30, e.hard ? 9 : 6, 140); },
      crumble(e) { SnowSound.play('crumble'); burst(e.x, e.y * TILT - 26, 22, 260, { r: rand(4, 9) }); puff(e.x, e.y * TILT - 20, 7, e.r * 0.7, { r: 18 }); dent(e.x, e.y, e.r * 0.9); if (!still) shake = Math.max(shake, 4); },
      boing(e) { SnowSound.play('boing'); spark('ring', e.x, e.y * TILT - 14, { r: 30, life: 0.3, color: '#2fb0ab' }); },
      hit(e) {
        const s = w.penguins[e.i], v = view[e.i], y = e.y * TILT - 44; SnowSound.play('hit', e.big ? 1.5 : 1); v.heart = 1; if (!still) shake = Math.max(shake, e.big ? 12 : 6); stop = Math.max(stop, e.big ? 5 : 3);
        burst(e.x, y, e.big ? 26 : 14, e.big ? 330 : 230); spark('ring', e.x, y, { r: e.big ? 110 : 66, life: 0.32 }); puff(e.x, y, 3, 14);
        party.buzz(players[e.i], e.big ? 220 : 120); party.buzz(players[e.by], 30); tellAll();
      },
      block(e) { SnowSound.play('ting'); const s = w.penguins[e.i], [x, y] = at(s, 44); spark('ring', x, y, { r: 96, life: 0.4, color: '#bfe2ff' }); for (let j = 0; j < 14; j++) spark('star', x, y, { vx: Math.cos(j * 0.45) * rand(120, 260), vy: Math.sin(j * 0.45) * rand(100, 200), drag: 2.4, life: 0.7, r: rand(3, 6), color: '#dff1ff' }); say('Blocked!', x, y - 112, '#ffffff', 30, '#3f7fb8'); party.buzz(players[e.i], 40); tellAll(); },
      out(e) {
        const s = w.penguins[e.i], [x, y] = at(s, 40); SnowSound.play('out'); view[e.i].out = 0.001; burst(x, y, 30, 300, { r: rand(4, 9) }); puff(x, y, 8, 26, { r: 20 }); party.buzz(players[e.i], 300); chips[e.i].chip.classList.add('out'); Cozy.announce(`${players[e.i].name} is a snowman`);
        if (e.by != null) { knocked[e.by]++; const by = w.penguins[e.by]; say('+1', by.x, by.y * TILT - 160, '#ffffff', 46, players[e.by].hex); pop(e.by); SnowSound.play('point'); } tellAll();
      },
      cloud(e) { SnowSound.play('pop'); const s = w.penguins[e.i]; puff(s.x, s.y * TILT - 96, 6, 26); tellAll(); },
      slide(e) { SnowSound.play('slide'); }, bonk(e) { SnowSound.play('thunk'); const s = w.penguins[e.i], [x, y] = at(s, 50); for (let j = 0; j < 5; j++) spark('star', x, y, { vx: rand(-150, 150), vy: rand(-220, -80), g: 300, life: 0.7, r: 5, color: '#ffe07a' }); },
      parcel() { SnowSound.play('parcel'); }, landed(e) { SnowSound.play('land'); puff(e.x, e.y * TILT - 4, 4, 18); dent(e.x, e.y, 14); }, melt(e) { puff(e.x, e.y * TILT - 20, 5, 14); },
      gift(e) { const s = w.penguins[e.i], [x, y] = at(s, 60), c = A.GIFT[e.gift]; SnowSound.play(e.gift === 'cocoa' ? 'cocoa' : 'gift'); say(R.GIFTS[e.gift].name + '!', x, y - 112, '#ffffff', 28, c); for (let j = 0; j < 12; j++) spark('star', x, y, { vx: Math.cos(j * 0.52) * 220, vy: Math.sin(j * 0.52) * 180, drag: 3, life: 0.6, r: 5, color: j % 2 ? c : '#fff' }); if (e.gift === 'cocoa') view[e.i].heart = 1; party.buzz(players[e.i], 60); tellAll(); },
      spent() { tellAll(); },
      frost(e) { const s = w.penguins[e.i], [x, y] = at(s, 50); SnowSound.play('brr'); view[e.i].heart = 1; say('Brrr!', x, y - 112, '#ffffff', 32, '#3f7fb8'); burst(x, y, 12, 180, { color: '#cfe8fb' }); party.buzz(players[e.i], [80, 60, 80]); tellAll(); },
      storm(e) { SnowSound.play('wind'); setNote(e.last ? 'The blizzard takes the whole yard!' : 'A blizzard is closing in. Stay in the middle!', e.seconds + 2.5); },
      drop() { SnowSound.play('drop'); },
      splat(e) { SnowSound.play('poof', 1.3); burst(e.x, e.y * TILT - 10, 16, 220); puff(e.x, e.y * TILT - 8, 4, 20); dent(e.x, e.y, 22); if (e.got.length) { splats[e.by] += e.got.length; chips[e.by].extra.textContent = '❄ ' + splats[e.by]; pop(e.by); e.got.forEach((i) => { const s = w.penguins[i]; say('Slow!', s.x, s.y * TILT - 152, '#ffffff', 28, '#3f7fb8'); party.buzz(players[i], 60); }); party.buzz(players[e.by], 25); } },
      end() {},
    };
    const hop = (i) => { const v = view[i]; if (v.hop > 0 || v.pop < 1) return; v.hv = 330; v.hop = 0.01; SnowSound.play('hop', 0.9 + (i % 4) * 0.1); };

    /* ---------- sixty times a second ---------- */
    const step = (dt) => {
      t += dt; view.forEach((v, i) => { const s = w.penguins[i]; v.px = s.x; v.py = s.y; });
      if (phase === 'intro') { const long = Cozy.ms(2700) / 1000; players.forEach((p, i) => { if (p.auto && Math.random() < dt * 0.35) hop(i); }); if (t >= long) { phase = 'play'; t = 0; setCard(); view.forEach((v) => { v.pop = 1; }); tellAll(); party.countdown(); } return; }
      if (phase === 'score') { if (board.turn && t > 0.9) board.turn(); if (t > Cozy.ms(3000) / 1000 + 0.6) begin(); return; }
      if (stop > 0) { stop--; return; }
      players.forEach((p, i) => {
        const o = inputs[i]; if (p.auto) { SnowAI.think(w, w.penguins[i], minds[i], options.level, Math.random, dt, o); p.pad.x = o.x; p.pad.y = o.y; p.pad.taps.length = 0; return; }
        o.x = p.pad.x; o.y = p.pad.y; o.throw = o.slide = false; while (p.pad.pressed('throw')) o.throw = true; while (p.pad.pressed('slide')) o.slide = true; if (phase === 'over' && (o.throw || o.slide) && R.up(w.penguins[i])) hop(i);
      });
      w.hurry = players.every((p, i) => p.auto || !R.up(w.penguins[i])); for (const e of R.step(w, inputs, dt)) happened[e.type](e);
      if (note) { noteLeft -= dt; note.lastChild.style.setProperty('--left', clamp(noteLeft / noteTotal, 0, 1)); if (noteLeft <= 0) setNote(''); }
      if (phase === 'play') { if (w.over) finish(); }
      else if (phase === 'over') { w.penguins.forEach((s, i) => { if (s.place === 1 && R.up(s) && t > 0.4 && view[i].hop <= 0 && Math.random() < dt * 5) { view[i].hv = 360; view[i].hop = 0.01; } }); if (t > Cozy.ms(no + 1 < rounds ? 2100 : 2700) / 1000 + 0.5) { if (no + 1 < rounds) showBoard(); else return ending(); } }
    };
    // snow dropped from a cloud only decides between equal points: it counts far less than one point
    const ending = () => ({ scores: total.map((x, i) => x + Math.min(splats[i], 9999) / 10000), text: (s, p) => plural(total[p.seat], 'point') + (splats[p.seat] ? `, ${plural(splats[p.seat], 'cloud hit')}` : '') });

    /* ---------- movement that is only for the eye ---------- */
    const animate = (dt) => {
      clock += dt; shake *= Math.exp(-dt * 9); shaken.forEach((v, id) => { v *= Math.exp(-dt * 8); v < 0.02 ? shaken.delete(id) : shaken.set(id, v); });
      if (phase === 'intro' || party.counting) players.forEach((p, i) => { if (!p.auto) { let any = false; while (p.pad.pressed('throw')) any = true; while (p.pad.pressed('slide')) any = true; if (any) hop(i); } });
      view.forEach((v, i) => {
        const s = w.penguins[i], speed = Math.hypot(s.vx, s.vy), long = Cozy.ms(2700) / 1000;
        if (phase === 'intro' && v.pop < 1) { const q = (t / long - v.up * 0.8) / 0.16; if (q > 0 && v.pop === 0) { SnowSound.play('pop'); burst(s.x, s.y * TILT - 10, 12, 200); puff(s.x, s.y * TILT - 10, 4, 20); } v.pop = clamp(q, 0, 1); }
        if (v.hop > 0) { v.hv -= 1500 * dt; v.hop += v.hv * dt; if (v.hop <= 0) { v.hop = 0; v.hv = 0; } }
        v.walk += (s.state === 'walk' ? Math.min(speed, 420) * 0.06 : 0) * dt; v.blink -= dt; if (v.blink < -0.13) v.blink = rand(1.5, 5); v.heart = Math.max(0, v.heart - dt * 1.4); if (v.out > 0) v.out = Math.min(1, v.out + dt * 2.6);
        if (party.frozen || phase === 'intro') return;
        if (s.state === 'walk' && speed > 60) { v.trail += speed * dt; if (v.trail > 30) { v.trail = 0; v.foot = -v.foot; const n = Math.hypot(s.vx, s.vy), ox = (-s.vy / n) * 8 * v.foot, oy = (s.vx / n) * 8 * v.foot; if (tg) { tg.fillStyle = 'rgba(140,172,212,.32)'; oval(tg, s.x + ox, (s.y + oy) * TILT, 6, 3.4, Math.atan2(s.vy * TILT, s.vx)); } } }
        if (s.state === 'slide') { if (tg) { tg.fillStyle = 'rgba(140,172,212,.07)'; oval(tg, s.x, s.y * TILT, 17, 9); } if (Math.random() < 0.8) spark('snow', s.x + rand(-12, 12), s.y * TILT - 4, { vx: -s.vx * 0.2 + rand(-60, 60), vy: rand(-140, -40), g: 500, life: 0.4, r: rand(2, 5) }); }
        if (R.up(s) && s.cold > 0.2 && Math.random() < dt * 9) spark('snow', s.x + rand(-26, 26), s.y * TILT - rand(20, 90), { vx: rand(120, 260), vy: rand(-20, 40), life: 0.5, r: rand(2, 4), color: '#dbeefd' });
        if (R.up(s) && s.boost > 0 && Math.random() < dt * 14) spark('puff', s.x + rand(-10, 10), s.y * TILT - 96, { vy: -70, life: 0.6, r: 6, color: '#fff3de' });
        if (R.up(s) && s.power?.type === 'rapid' && Math.random() < dt * 16) spark('star', s.x + rand(-24, 24), s.y * TILT - rand(20, 70), { vy: -60, life: 0.4, r: 4, color: '#ffd24a' });
      });
      for (const b of bits) { b.t += dt; const e = Math.exp(-dt * b.drag); b.vx *= e; b.vy = b.vy * e + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.vr) b.rot += b.vr * dt; } bits = bits.filter((b) => b.t < b.life);
      const wind = w.zone.f < 1 ? 1 + (1 - w.zone.f) * 3 : 1; for (const f of flakes) { f.a += dt * 1.5; f.y += f.v * dt; f.x += (Math.sin(f.a) * 16 + 34 * (wind - 1)) * dt; if (f.y > 470) { f.y = -520; f.x = rand(-900, 900); } if (f.x > 900) f.x = -900; }
    };

    /* ---------- the picture ---------- */
    const drawPenguin = (i, part) => {
      const s = w.penguins[i], v = view[i], l = looks[i], x = v.px + (s.x - v.px) * part, y = (v.py + (s.y - v.py) * part) * TILT, speed = Math.hypot(s.vx, s.vy), grow = phase === 'intro' ? v.pop : 1; if (!grow) return null;
      g.save(); g.translate(x, y - v.hop); if (grow < 1) g.scale(0.4 + grow * 0.6, grow * (1 + Math.sin(grow * Math.PI) * 0.3));
      if (s.blink > 0 && !w.over) g.globalAlpha = still ? 0.7 : Math.sin(clock * 38) > 0 ? 1 : 0.42;
      if (s.state === 'slide') A.slider(g, l, Math.atan2(Math.sin(s.face) * TILT, Math.cos(s.face)), clock);
      else A.penguin(g, l, { face: s.face, walk: v.walk, stride: Math.min(1, speed / 200), warm: s.warm, swing: s.swing > 0 ? 1 - s.swing / 0.22 : 0, blinking: v.blink < 0, cold: s.cold / R.T.freeze, chill: s.chill > 0, mood: s.blink > R.T.blink - 0.4 ? 'ouch' : phase === 'over' && s.place === 1 ? 'happy' : '', clock });
      g.globalAlpha = 1;
      if (s.shield > 0) { const fade = s.shield < 2 && Math.sin(clock * 16) > 0 ? 0.4 : 1; g.globalAlpha = fade; g.fillStyle = 'rgba(190,226,255,.28)'; g.strokeStyle = '#dff1ff'; g.lineWidth = 3.5; g.beginPath(); g.ellipse(0, -42, 46, 56, 0, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.ellipse(0, -42, 37, 47, 0, 3.6, 4.5); g.stroke(); g.fillStyle = '#fff'; for (let j = 0; j < 5; j++) { const a = clock * 1.3 + j * 1.9; ball(g, Math.cos(a) * 30, -42 + Math.sin(a * 1.3 + j) * 38, 2.2); } g.globalAlpha = 1; }
      if (s.chill > 0) { g.fillStyle = 'rgba(159,208,242,.5)'; oval(g, 0, -4, 36, 13); g.fillStyle = '#e8f5ff'; for (let j = 0; j < 4; j++) ball(g, Math.cos(clock * 3 + j * 1.6) * 30, -8 + Math.sin(clock * 3 + j * 1.6) * 9, 4); }
      const type = s.power?.type; if (type === 'giant') { g.fillStyle = A.SHADE; ball(g, 0, -124, 22); g.fillStyle = A.SNOW; ball(g, -2, -126, 20); } else if (type === 'triple') for (let j = 0; j < 3; j++) { const a = clock * 4 + j * 2.094; g.fillStyle = '#fff'; g.strokeStyle = A.LINE; g.lineWidth = 1.5; g.beginPath(); g.arc(Math.cos(a) * 36, -40 + Math.sin(a) * 14, 6, 0, TAU); g.fill(); g.stroke(); }
      // snowballs in hand, as a little pile at the feet
      if (s.state === 'walk' && phase !== 'intro') for (let j = 0; j < R.T.ammo; j++) { const on = j < s.ammo || type === 'rapid'; g.fillStyle = on ? '#fff' : 'rgba(150,180,218,.35)'; g.strokeStyle = on ? '#7fa3cc' : 'rgba(150,180,218,.5)'; g.lineWidth = 1.6; g.beginPath(); g.arc(-14 + j * 14, 15, 5.4, 0, TAU); g.fill(); g.stroke(); }
      g.restore(); return { i, x, y: y - v.hop - (type === 'giant' ? 164 : 124), s: phase === 'intro' || party.counting ? 1.25 : 1 };
    };
    const drawBlock = (b) => { if (b.type === 'tree') { const hides = w.penguins.some((s) => R.up(s) && Math.abs(s.x - b.x) < 62 && s.y < b.y && b.y - s.y < 200); g.globalAlpha = hides ? 0.45 : 1; put(g, tree, b.x + Math.sin((shaken.get(b.id) || 0) * 30) * 3, b.y * TILT); g.globalAlpha = 1; return; } if (b.type === 'mound') return A.mound(g, b, shaken.get(b.id) || 0); g.save(); g.translate(b.x, b.y * TILT); A.snowman(g, looks[b.owner], view[b.owner].out || 1, clock); g.restore(); };
    const drawBall = (b, part) => {
      const back = (1 - part) / 60, x = b.x - b.vx * back, y = (b.y - b.vy * back) * TILT, h = b.big ? 26 : 16 + Math.sin(clamp(1 - b.left / b.far, 0, 1) * Math.PI) * 22;
      if (b.big) { g.fillStyle = A.SHADE; ball(g, x, y - h, b.r); g.fillStyle = A.SNOW; ball(g, x - 2, y - h - 2, b.r - 2.5); g.strokeStyle = '#b9cfe8'; g.lineWidth = 3; g.lineCap = 'round'; const a = b.age * 9 * Math.sign(b.vx || 1); g.beginPath(); g.arc(x, y - h, b.r * 0.6, a, a + 1.6); g.stroke(); g.beginPath(); g.arc(x, y - h, b.r * 0.35, a + 3, a + 4.4); g.stroke(); }
      else { const v = Math.hypot(b.vx, b.vy) || 1; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = b.r * 1.3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - (b.vx / v) * 26, y - h - (b.vy / v) * 26 * TILT); g.stroke(); g.fillStyle = b.bounce ? '#2fb0ab' : '#8fb0d6'; ball(g, x, y - h, b.r + 1.6); g.fillStyle = '#fff'; ball(g, x - 1, y - h - 1, b.r - 0.6); }
    };
    const draw = (part) => {
      const now = performance.now(), dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; measure(); if (!party.paused && !document.querySelector('dialog[open]')) animate(dt);
      const W = canvas.width, H = canvas.height, sx = Math.sin(clock * 61) * shake, sy = Math.cos(clock * 53) * shake * 0.7, z = k * w.zoom, far = 2400; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(sky, 0, 0);
      g.setTransform(z, 0, 0, z, px + sx * k, py + sy * k); put(g, land.ground); put(g, tracks);
      // on the snow: shadows, and a ring in everybody's color
      const standing = w.penguins.filter(R.up), zone = w.zone;
      for (const b of w.balls) { g.fillStyle = 'rgba(70,100,150,.25)'; oval(g, b.x, b.y * TILT + 2, b.r * 1.1, b.r * 0.55); }
      for (const d of w.drops) { const q = 1 - d.t / R.T.dropFall; g.fillStyle = `rgba(70,100,150,${0.12 + q * 0.2})`; oval(g, d.x, d.y * TILT, R.T.dropR * (0.5 + q * 0.5), R.T.dropR * (0.5 + q * 0.5) * TILT); g.strokeStyle = `rgba(255,255,255,${0.5 + q * 0.4})`; g.lineWidth = 3; g.beginPath(); g.ellipse(d.x, d.y * TILT, R.T.dropR, R.T.dropR * TILT, 0, 0, TAU); g.stroke(); }
      for (const s of w.penguins) if (s.state === 'cloud') { g.fillStyle = 'rgba(70,100,150,.16)'; oval(g, s.x, s.y * TILT, 34, 14); }
      for (const s of standing) { const v = view[s.i]; if (phase === 'intro' && v.pop < 1) continue; const x = v.px + (s.x - v.px) * part, y = (v.py + (s.y - v.py) * part) * TILT, b = clamp(1 - v.hop / 300, 0.5, 1); g.fillStyle = 'rgba(70,100,150,.3)'; oval(g, x, y + 1, 30 * b, 13 * b); g.strokeStyle = A.CREAM; g.lineWidth = 8; g.beginPath(); g.ellipse(x, y, 40, 23, 0, 0, TAU); g.stroke(); g.strokeStyle = players[s.i].hex; g.lineWidth = 4.6; g.stroke(); }
      for (const q of w.gifts) { const h = q.wait > 0 ? (q.wait / R.T.giftFall) ** 1.4 * 520 : 0; g.fillStyle = 'rgba(70,100,150,.26)'; oval(g, q.x, q.y * TILT + 3, 22 * (1 - h / 800), 9 * (1 - h / 800)); }
      // from back to front
      const tags = [], things = [...w.blocks.map((b) => ({ y: b.y, draw: () => drawBlock(b) })), ...standing.map((s) => ({ y: s.y, draw: () => { const l = drawPenguin(s.i, part); if (l) tags.push(l); } })), ...w.balls.map((b) => ({ y: b.y, draw: () => drawBall(b, part) })),
        ...w.gifts.map((q) => ({ y: q.y, draw: () => { if (q.wait > 0) { g.save(); g.translate(q.x, q.y * TILT); A.parcel(g, q.type, (q.wait / R.T.giftFall) ** 1.4 * 520, clock + q.id); g.restore(); return; } const end = R.T.giftLife - q.t; if (end < 3 && Math.sin(clock * 14) > 0.2) return; const bob = Math.sin(clock * 3 + q.id) * 5; g.save(); g.translate(q.x, q.y * TILT - 30 + bob); const sc = 1 + Math.max(0, 0.35 - (q.t - R.T.giftFall)) * 0.8; g.scale(sc, sc); put(g, badges[q.type]); g.restore(); } }))];
      things.sort((a, b) => a.y - b.y).forEach((o) => o.draw());
      put(g, land.front);
      // the blizzard: everything outside the calm middle
      if (zone.f < 1) { g.save(); g.beginPath(); g.rect(-far, -far, far * 2, far * 2); g.ellipse(zone.x, zone.y * TILT, zone.rx, zone.ry * TILT, 0, 0, TAU, true); g.fillStyle = 'rgba(206,224,246,.66)'; g.fill(); g.clip(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < 90; i++) { const x = ((A.hash(i) * 2000 + clock * (420 + A.hash(i + 9) * 380)) % 2000) - 1000, y = ((A.hash(i + 40) * 1100 + clock * 90) % 1100) - 560, n = 26 + A.hash(i + 3) * 46; g.moveTo(x, y); g.lineTo(x + n, y + n * 0.2); } g.stroke(); g.restore();
        g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 6; g.setLineDash([22, 16]); g.lineDashOffset = still ? 0 : -clock * 46; g.beginPath(); g.ellipse(zone.x, zone.y * TILT, zone.rx, zone.ry * TILT, 0, 0, TAU); g.stroke(); g.setLineDash([]); }
      // those who are out float above it all
      for (const d of w.drops) { const h = (d.t / R.T.dropFall) * 96; g.fillStyle = A.SHADE; ball(g, d.x, d.y * TILT - h, 11); g.fillStyle = '#fff'; ball(g, d.x - 1, d.y * TILT - h - 1, 9.5); }
      for (const s of w.penguins) if (s.state === 'cloud') { const grow = Math.min(1, s.t * 3); g.save(); g.translate(s.x, s.y * TILT - 96); g.scale(grow, grow); if (w.over) g.globalAlpha = 0.55; A.cloud(g, looks[s.i], clock + s.i, s.dropRest <= 0 && !w.over, s.face); g.restore(); if (!w.over) tags.push({ i: s.i, x: s.x, y: s.y * TILT - 96 - 62, s: 0.8, cloud: true }); }
      for (const b of bits) {
        const q = b.t / b.life; g.globalAlpha = Math.min(1, (1 - q) * 2.4);
        if (b.kind === 'snow') { g.fillStyle = b.color; ball(g, b.x, b.y, b.r * (1 - q * 0.5)); } else if (b.kind === 'puff') { g.globalAlpha = (1 - q) * 0.85; g.fillStyle = b.color; ball(g, b.x, b.y, b.r * (0.7 + q * 0.9)); }
        else if (b.kind === 'ring') { g.strokeStyle = b.color; g.lineWidth = 8 * (1 - q); g.beginPath(); g.ellipse(b.x, b.y, b.r * (0.3 + q * 0.8), b.r * (0.3 + q * 0.8) * 0.75, 0, 0, TAU); g.stroke(); }
        else if (b.kind === 'star') { g.fillStyle = b.color; g.save(); g.translate(b.x, b.y); g.rotate(q * 3); g.beginPath(); for (let j = 0; j < 8; j++) { const a = (j / 8) * TAU, d = b.r * (j % 2 ? 0.4 : 1.3) * (1 - q * 0.5); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.closePath(); g.fill(); g.restore(); }
        else if (b.kind === 'leaf') { g.save(); g.translate(b.x, b.y); g.rotate(b.rot); g.fillStyle = b.color; g.fillRect(-b.r, -b.r * 0.5, b.r * 2, b.r); g.restore(); }
      } g.globalAlpha = 1;
      // names with hearts, moved apart where they would hide each other
      tags.sort((a, b) => b.y - a.y); const placed = []; for (const l of tags) { const pic = tag(l.i), v = view[l.i], hw = (pic.w * l.s) / 2 + 16, hh = 24 * l.s; let y = l.y; for (let r = 0; r < 4; r++) for (const o of placed) if (Math.abs(o.x - l.x) < o.hw + hw - 8 && Math.abs(o.y - y) < o.hh + hh) y = o.y - o.hh - hh; v.lift += (l.y - y - v.lift) * Math.min(1, dt * 10); placed.push({ x: l.x, y, hw, hh }); l.at = l.y - v.lift; }
      for (const l of tags.reverse()) {
        const s = w.penguins[l.i], v = view[l.i], pic = tag(l.i); g.save(); g.translate(l.x, l.at + (l.s > 1.2 ? Math.sin(clock * 5 + l.i) * 4 : 0)); g.scale(l.s, l.s); if (l.cloud) g.globalAlpha = 0.9; put(g, pic);
        if (!l.cloud) { for (let j = 0; j < R.T.warm; j++) { const on = j < s.warm, beat = on && j === s.warm - 1 && s.warm === 1 ? 1 + Math.sin(clock * 12) * 0.12 : 1; g.save(); g.translate((j - 1) * 20, 30); g.scale(1.55 * beat * (1 + (j === s.warm - 1 || j === s.warm ? v.heart * 0.5 : 0)), 1.55 * beat); g.fillStyle = A.CREAM; g.strokeStyle = A.CREAM; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke(HEART); g.fillStyle = on ? '#e2453c' : '#a9bcd6'; g.fill(HEART); g.restore(); }
          const type = s.power?.type || (s.shield > 0 ? 'shield' : null); if (type) { const left = s.power ? (s.power.t != null ? s.power.t / R.GIFTS[type].t : s.power.n / R.GIFTS[type].n) : s.shield / R.GIFTS.shield.t, bx = label[l.i].wide / 2 + 22; put(g, small[type], bx, 0); g.strokeStyle = A.GIFT[type]; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(bx, 0, 18.5, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(left, 0, 1)); g.stroke(); } }
        g.restore();
      }
      for (const b of bits) if (b.kind === 'text') { const q = b.t / b.life; g.save(); g.translate(b.x, b.y); const s = Math.min(1, q * 9) * (1 + Math.max(0, 0.18 - q) * 1.5); g.scale(s, s); g.globalAlpha = Math.min(1, (1 - q) * 3); g.font = `${b.r}px Caprasimo`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = b.r * 0.28; g.strokeStyle = b.edge; g.strokeText(b.text, 0, 0); g.fillStyle = b.color; g.fillText(b.text, 0, 0); g.restore(); }
      g.fillStyle = 'rgba(255,255,255,.9)'; g.setTransform(k, 0, 0, k, px, py); for (const f of flakes) ball(g, f.x, f.y, f.s);
      players.forEach((p, i) => { if (chips[i].n.textContent !== p.name) chips[i].n.textContent = p.name; });
    };

    await document.fonts.load('800 23px Nunito'); await document.fonts.load('34px Caprasimo'); if (signal.aborted) throw signal.reason;
    begin(); window.SnowGame = { get w() { return w; }, get phase() { return phase; }, get no() { return no; }, get total() { return total; }, get splats() { return splats; }, get bits() { return bits.length; }, route, step, draw, animate, tell: () => shown };
    return party.loop({ step, draw, countdown: false }); // every round has its own 3, 2, 1
  };

  window.party = Cozy.party({
    id: 'snowball-fight', title: 'Snowball Fight', tagline: 'Penguins, parcels, and a blizzard that leaves room for just one.', hint: 'Your phone throws the snowballs.', min: 2, max: 8, computers: true, mode: 'live',
    howTo: '<p>Be the <b>last penguin still warm</b>.</p><h3>Throw</h3><p>Steer with the joystick. <b>Throw</b> sends a snowball the way you look, and it bends a little toward whoever is nearest to that line. Stand still and your penguin turns to the nearest one by itself. You carry three snowballs; new ones take a second to scoop.</p><h3>Slide</h3><p><b>Slide</b> shoots you forward on your belly. Snowballs fly right over a sliding penguin.</p><h3>Warmth</h3><p>Everybody has three hearts. A hit costs one, and the third turns you into a snowman. Snow heaps stop snowballs, but only a few.</p><h3>Parcels</h3><p>Walk into a parcel to open it: a triple throw, a giant snowball that costs two hearts, quick mittens, bouncy snowballs, a snow globe that stops one hit, or hot cocoa that gives a heart back.</p><h3>The blizzard</h3><p>After a while a blizzard closes in from all sides. Standing in it costs a heart every few seconds, so stay in the middle.</p><h3>After that</h3><p>A snowman’s player floats on as a cloud. Throw now drops snow that slows penguins down.</p><h3>Points</h3><p>Last one warm 3, second 2, third 1. One more for every penguin you turn into a snowman. (Second counts from 3 players, third from 4.)</p>',
    options: [{ id: 'rounds', label: 'Rounds', value: 5, choices: [3, 5, 7].map((n) => ({ value: n, label: String(n) })) }, { id: 'level', label: 'Computer skill', value: 'medium', choices: [{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }] }],
    play,
  });
})();
