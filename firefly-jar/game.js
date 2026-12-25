/* Firefly Jar on the TV and the phones. The rules are in rules.js; this file shows what they say: a meadow, a layer of dark over it, and a hole in the dark for every light. */
(() => {
  'use strict';
  const { el } = Cozy, A = FireflyArt, R = FireflyRules, { T } = R, { TILT, put, ball, oval, shine } = A, TAU = Math.PI * 2, SW = 1600, SH = 900, MID = 506, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = (a, b) => a + Math.random() * (b - a), nth = (n) => n + ['th', 'st', 'nd', 'rd'][n < 4 ? n : 0], flies = (n) => `${n} ${n === 1 ? 'firefly' : 'fireflies'}`;
  const hole = A.glow(128, '255,255,255', 0.5), warm = A.glow(128, '255,214,130', 0.25), green = A.glow(32, '214,255,120', 0.25), golden = A.glow(48, '255,196,84', 0.25), pale = A.glow(64, '190,215,255', 0.4);
  /** How bright a firefly is right now, from 0 to 1: they blink, except when they are on their way to a light. */
  const blink = (f) => (f.kind === 'gold' ? 0.8 + 0.2 * Math.sin(f.ph * 3) : f.free > 0 || f.to >= 0 ? 1 : 0.22 + 0.78 * Math.max(0, Math.sin(f.ph)) ** 1.5);

  const play = async ({ players, options, round: game, party, stage, signal }) => {
    const canvas = el('canvas', { role: 'img', 'aria-label': 'Gnomes catching fireflies in a dark meadow' }), g = canvas.getContext('2d', { alpha: false }), shade = document.createElement('canvas'), sg = shade.getContext('2d'), over = el('div', { class: 'over' }), still = Cozy.reducedMotion(), N = players.length;
    stage.replaceChildren(canvas, over);
    const chips = players.map((p) => { const n = el('span', { class: 'name' }, p.name), b = el('b', {}, '0'), chip = el('div', { class: 'chip' }, Cozy.token(p.color), n, b); return { chip, n, b, shown: 0 }; }), moon = el('i'), nightLabel = el('span'); over.append(el('div', { class: 'hud', 'data-n': N }, el('div', { class: 'round' }, nightLabel, moon), chips.map((c) => c.chip)));
    const total = players.map(() => 0), boos = players.map(() => 0), route = R.route(options.nights, Math.random), nights = route.length, intro = () => Cozy.ms(2700) / 1000;
    let no = -1, w = null, view = [], minds = [], phase = 'intro', t = 0, shake = 0, note = null, noteLeft = 0, noteTotal = 1, card = null, board = null, clock = 0, last = 0, bits = [], chirp = 2, dark = 0.3, moonAt = -1;
    const inputs = players.map(() => ({ x: 0, y: 0, light: false }));

    /* ---------- phones ---------- */
    const shown = players.map(() => ''), tell = (i, title, text = '') => { const key = title + '|' + text; if (shown[i] === key) return; shown[i] = key; party.show(players[i], { view: 'pad', title, text, stick: true, buttons: [{ id: 'light', label: 'Lantern' }] }); };
    const tellAll = () => players.forEach((p, i) => {
      const s = w.gnomes[i], c = Cozy.COLORS[p.color].name.toLowerCase();
      if (phase === 'intro') tell(i, `You are the ${c} gnome`, 'Hold Lantern to find yourself');
      else if (phase === 'play') tell(i, s.honey > 0 ? 'Honey! They come to you in the dark' : s.swift > 0 ? 'Quick boots!' : s.lid ? 'Jar lid: nothing gets out, once' : 'Fill your jar before sunrise', 'Hold Lantern to call fireflies. Let go to hide');
      else if (phase === 'over') tell(i, s.place === 1 && s.jar ? 'The fullest jar!' : `${nth(s.place)} tonight`, `${flies(s.jar)} tonight`);
      else if (phase === 'score') tell(i, `${flies(total[i])} so far`, no + 1 < nights ? `Next: night ${no + 2} of ${nights}` : '');
    });

    /* ---------- sizes and pictures ---------- */
    let k = 1, px = 0, py = 0, size = '', land, tree, bushes, badges, looks, label = [], skies, edge = 0;
    const measure = () => {
      const ratio = Math.min(2, devicePixelRatio), W = Math.max(2, Math.round(canvas.clientWidth * ratio)), H = Math.max(2, Math.round(canvas.clientHeight * ratio)), key = [W, H, no].join(); if (key === size) return; size = key;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } shade.width = Math.ceil(W / 4); shade.height = Math.ceil(H / 4); k = Math.min(W / SW, H / SH); px = W / 2; py = (H - SH * k) / 2 + MID * k; over.style.setProperty('--k', k / ratio); edge = Math.max(8, py - (T.HY + 62) * TILT * k);
      const fine = Math.min(2, k); land = A.ground(w, Math.min(1.25, k), T); tree = A.treeSprite(fine); bushes = new Map(w.blocks.filter((b) => b.type === 'bush').map((b) => [b.id, A.bushSprite(fine, b, b.id + 1)])); badges = {}; for (const type in R.ITEMS) badges[type] = A.badge(fine * 1.2, type, 17); looks = players.map((p) => A.look(p.color)); label = []; skies = [A.sky(W, edge, k, false), A.sky(W, edge, k, true)];
    };
    /** The name above a gnome, and the small mark that is all the dark leaves of it. */
    const tag = (i) => {
      const p = players[i], l = looks[i]; if (label[i]?.name === p.name) return label[i]; const c = document.createElement('canvas').getContext('2d'), fine = Math.min(3, k * 1.35); c.font = '800 23px Nunito'; let name = p.name; while (name.length > 3 && c.measureText(name).width > 132) name = name.slice(0, -1).trimEnd(); if (name !== p.name) name += '…';
      const wide = c.measureText(name).width + 48, pic = A.sprite(wide + 8, 46, wide / 2 + 4, 23, fine, (d) => { d.fillStyle = A.CREAM; d.beginPath(); d.roundRect(-wide / 2 - 3, -19, wide + 6, 38, 19); d.fill(); d.fillStyle = p.hex; d.beginPath(); d.roundRect(-wide / 2, -16, wide, 32, 16); d.fill(); d.fillStyle = l.ink; d.save(); d.translate(-wide / 2 + 8, -10.5); d.scale(0.88, 0.88); d.fill(l.path); d.restore(); d.font = '800 23px Nunito'; d.textBaseline = 'middle'; d.fillText(name, -wide / 2 + 35, 1); });
      const dot = A.sprite(36, 36, 18, 18, fine, (d) => { d.fillStyle = A.CREAM; ball(d, 0, 0, 16); d.fillStyle = p.hex; ball(d, 0, 0, 13.5); d.fillStyle = l.ink; d.translate(-9, -9); d.scale(0.75, 0.75); d.fill(l.path); });
      return (label[i] = { name: p.name, pic, dot, wide });
    };

    /* ---------- sparks ---------- */
    const spark = (kind, x, y, o) => { if (bits.length > 340) bits.shift(); bits.push({ kind, x, y, vx: 0, vy: 0, g: 0, drag: 1, t: 0, life: 0.6, r: 6, color: '#f4ff9a', ...o }); }, at = (s, h = 40) => [s.x, s.y * TILT - h];
    const twinkle = (x, y, n, force, o = {}) => { for (let j = 0; j < n; j++) { const a = rand(0, TAU), v = force * rand(0.3, 1); spark('dot', x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, drag: 2.4, life: rand(0.4, 0.9), r: rand(2, 3.6), ...o }); } };
    const stars = (x, y, c) => { for (let j = 0; j < 12; j++) spark('star', x, y, { vx: Math.cos(j * 0.52) * 220, vy: Math.sin(j * 0.52) * 180, drag: 3, life: 0.6, r: 5, color: j % 2 ? c : '#fff' }); };
    const say = (text, x, y, color, big = 34, rim = '#1b2247') => spark('text', clamp(x, -700, 700), y, { text, color, edge: rim, vy: -70, drag: 1.4, life: 1.5, r: big });

    /* ---------- the course of a game ---------- */
    const setNote = (text, seconds, sun = false) => { note?.remove(); note = null; if (!text) return; note = el('div', { class: 'say-now' + (sun ? ' sun' : ''), role: 'status' }, text, el('i')); noteLeft = noteTotal = seconds; over.append(note); };
    const setCard = (...kids) => { card?.remove(); card = kids.length ? el('div', { class: 'title-card' }, ...kids) : null; if (card) over.append(card); };
    const pop = (i) => { const c = chips[i].chip; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); };
    const count = () => chips.forEach((c, i) => { const n = total[i] + (phase === 'play' ? w.gnomes[i].jar : 0); if (n !== c.shown) { c.shown = n; c.b.textContent = n; } });
    const begin = () => {
      no++; w = R.create({ count: N, arena: route[no], random: Math.random }); minds = players.map(() => FireflyAI.mind(Math.random)); bits = []; phase = 'intro'; t = 0; shake = 0; dark = 0.3; setNote(''); board?.remove(); board = null;
      view = w.gnomes.map((s) => ({ px: s.x, py: s.y, walk: rand(0, 6), dir: Math.cos(s.face) >= 0 ? 1 : -1, glow: 0, lift: 0, hop: 0, hv: 0, got: 0 }));
      nightLabel.textContent = `Night ${no + 1} of ${nights}`; setCard(el('small', {}, `Night ${no + 1} of ${nights}`), el('h2', {}, w.kind.name), el('p', {}, w.kind.line)); Cozy.announce(`Night ${no + 1}. ${w.kind.name}. ${w.kind.line}`); FireflySound.play('night'); measure(); tellAll(); count();
    };
    const finish = () => {
      phase = 'over'; t = 0; setNote(''); const most = Math.max(...w.gnomes.map((s) => s.jar)), best = w.gnomes.filter((s) => s.place === 1).map((s) => players[s.i]); w.gnomes.forEach((s, i) => { total[i] += s.jar; }); count();
      if (!most) setCard(el('h2', {}, 'Not one firefly!'), el('p', {}, 'The owl is pleased')); else setCard(el('h2', { class: 'who' }, best.length === 1 ? [Cozy.token(best[0].color), `${best[0].name} has the fullest jar!`] : 'Two jars just as full!'), el('p', {}, best.length === 1 ? flies(most) : `${best.map((p) => p.name).join(' and ')}: ${flies(most)} each`));
      Cozy.announce(card.textContent); FireflySound.play('win'); FireflySound.play('free'); tellAll();
      // the jars are opened, and everything flies home
      w.gnomes.forEach((s) => { const [x, y] = at(s, 30); for (let j = 0; j < Math.min(s.jar, 24); j++) spark('dot', x + rand(-8, 8), y, { vx: rand(-90, 90), vy: rand(-230, -60), drag: 0.5, life: rand(1.6, 3), r: rand(2.4, 3.6), sway: rand(0, 6) }); });
    };
    const showBoard = () => {
      phase = 'score'; t = 0; setCard(); const before = total.map((x, i) => x - w.gnomes[i].jar), rank = (v) => players.map((_, i) => i).sort((a, b) => v[b] - v[a] || a - b), first = rank(before), then = rank(total), high = Math.max(...total);
      const rows = players.map((p, i) => { const s = w.gnomes[i], b = el('b', {}, before[i]); return { b, li: el('li', { style: `--i:${first.indexOf(i)}` }, Cozy.token(p.color), el('span', { class: 'name' }, p.name), el('span', { class: 'got' }, el('span', {}, `+${s.jar} tonight`), s.sneaks ? el('span', {}, `Boo! ×${s.sneaks}`) : null), b) }; });
      board = el('div', { class: 'scores' }, el('h2', {}, `After night ${no + 1} of ${nights}`), el('ol', { style: `--n:${N}` }, rows.map((r) => r.li))); board.turn = () => { board.turn = null; rows.forEach((r, i) => { r.li.style.setProperty('--i', then.indexOf(i)); r.b.textContent = total[i]; r.li.classList.toggle('lead', total[i] === high && high > 0); }); Cozy.sound('good'); }; over.append(board); tellAll();
    };

    /* ---------- what just happened ---------- */
    const happened = {
      on() { FireflySound.play('on'); }, off() { FireflySound.play('off'); },
      caught(e) { const gold = e.kind === 'gold'; FireflySound.play(gold ? 'gold' : 'caught', e.jar); view[e.i].got = 1; twinkle(e.x, e.y * TILT - 24, gold ? 18 : 5, gold ? 240 : 110, gold ? { color: '#ffd24a' } : {}); if (gold) { const [x, y] = at(w.gnomes[e.i], 150); say('+3', x, y, '#ffe07a', 46, '#7a4a10'); party.buzz(players[e.i], 60); pop(e.i); } },
      scare(e) {
        const s = w.gnomes[e.i], [x, y] = at(s, 50); if (!still) shake = Math.max(shake, e.by == null ? 12 : 7); spark('ring', x, y, { r: 96, life: 0.35 }); if (e.lost) FireflySound.play('spill');
        if (e.by == null) { FireflySound.play('owl'); say(e.lost ? `Lost ${e.lost}!` : 'Whoosh!', x, y - 106, '#ffffff', 38, '#5b4a3f'); for (let j = 0; j < 10; j++) spark('feather', x + rand(-30, 30), y - rand(20, 70), { vx: rand(-130, 130), vy: rand(-170, -30), g: 170, drag: 1.6, rot: rand(0, 6), vr: rand(-5, 5), life: rand(1, 1.8), r: rand(7, 11), color: Cozy.pick(['#8a7361', '#6b5748', '#eadcc4']) }); party.buzz(players[e.i], [120, 60, 200]); if (!players[e.i].auto) Cozy.announce(`The owl frightened ${players[e.i].name}`); }
        else { boos[e.by]++; FireflySound.play('boo'); const by = w.gnomes[e.by], [bx, by2] = at(by, 50); say('Boo!', (x + bx) / 2, Math.min(y, by2) - 100, '#ffffff', 52, players[e.by].hex); if (e.got) say(`+${e.got}`, bx, by2 - 160, '#f4ff9a', 34); view[e.by].hv = 300; view[e.by].hop = 0.01; pop(e.by); party.buzz(players[e.i], 220); party.buzz(players[e.by], 40); if (!players[e.i].auto || !players[e.by].auto) Cozy.announce(`${players[e.by].name} frightened ${players[e.i].name}`); }
        tellAll();
      },
      saved(e) { FireflySound.play('saved'); if (e.by != null) { FireflySound.play('boo'); view[e.by].hv = 220; view[e.by].hop = 0.01; } const [x, y] = at(w.gnomes[e.i], 50); spark('ring', x, y, { r: 96, life: 0.4, color: '#ffe07a' }); stars(x, y, '#ffe07a'); say('Lid on!', x, y - 110, '#ffffff', 30, '#2a7b78'); party.buzz(players[e.i], 40); tellAll(); },
      hoot() { FireflySound.play('hoot'); setNote('The owl is coming. Lanterns down!', T.owlWarn + 1.4); players.forEach((p) => party.buzz(p, 40)); Cozy.announce('The owl is coming. Lanterns down!'); },
      dive() { FireflySound.play('swoop'); }, gone() {},
      gold(e) { FireflySound.play('glint'); say('A golden one!', clamp(e.x, -560, 560), e.y * TILT - 64, '#ffe07a', 28, '#7a4a10'); },
      sprout(e) { FireflySound.play('sprout'); twinkle(e.x, e.y * TILT - 20, 6, 120, { color: '#ffffff' }); },
      item(e) { const [x, y] = at(w.gnomes[e.i], 60), c = A.ITEM[e.item]; FireflySound.play(e.item === 'honey' ? 'honey' : 'item'); say(R.ITEMS[e.item].name + '!', x, y - 110, '#ffffff', 28, A.mix(c, '#1b2247', 0.35)); stars(x, y, c); party.buzz(players[e.i], 60); tellAll(); },
      spent() { tellAll(); }, wilt(e) { FireflySound.play('wilt'); twinkle(e.x, e.y * TILT - 20, 5, 80, { color: '#d8cdb6' }); },
      dawn() { FireflySound.play('dawn'); setNote('The sun is coming up!', T.dawn, true); Cozy.announce('The sun is coming up'); },
      end() {},
    };

    /* ---------- sixty times a second ---------- */
    const step = (dt) => {
      t += dt; view.forEach((v, i) => { const s = w.gnomes[i]; v.px = s.x; v.py = s.y; });
      if (phase === 'intro') { if (t >= intro()) { phase = 'play'; t = 0; setCard(); tellAll(); party.countdown(); } return; }
      if (phase === 'score') { if (board.turn && t > 0.9) board.turn(); if (t > Cozy.ms(3000) / 1000 + 0.6) begin(); return; }
      if (phase === 'over') { w.gnomes.forEach((s, i) => { if (s.place === 1 && s.jar && view[i].hop <= 0 && Math.random() < dt * 4) { view[i].hv = 340; view[i].hop = 0.01; } }); if (t > Cozy.ms(no + 1 < nights ? 2600 : 3200) / 1000 + 0.5) { if (no + 1 < nights) showBoard(); else return ending(); } return; }
      players.forEach((p, i) => { const o = inputs[i]; p.pad.taps.length = 0; if (p.auto) { FireflyAI.think(w, w.gnomes[i], minds[i], options.level, Math.random, dt, o); p.pad.x = o.x; p.pad.y = o.y; return; } o.x = p.pad.x; o.y = p.pad.y; o.light = p.pad.down('light'); });
      for (const e of R.step(w, inputs, dt)) happened[e.type](e);
      if (note) { noteLeft -= dt; note.lastChild.style.setProperty('--left', clamp(noteLeft / noteTotal, 0, 1)); if (noteLeft <= 0) setNote(''); }
      count(); if (w.over) finish();
    };
    // a fright given decides between equal jars: it counts far less than one firefly
    const ending = () => ({ scores: total.map((x, i) => x + Math.min(boos[i], 99) / 1000), text: (s, p) => flies(total[p.seat]) });

    /* ---------- movement that is only for the eye ---------- */
    const animate = (dt) => {
      clock += dt; shake *= Math.exp(-dt * 9); const waiting = phase === 'intro' || party.counting, want = phase === 'intro' ? 0.3 + 0.58 * clamp(t / intro(), 0, 1) : phase === 'play' ? 0.88 - 0.5 * R.sun(w) : 0.12; dark += (want - dark) * Math.min(1, dt * (phase === 'play' ? 5 : 1.6));
      view.forEach((v, i) => {
        const s = w.gnomes[i], p = players[i], speed = Math.hypot(s.vx, s.vy), lit = waiting ? (p.auto ? (clock * 0.9 + i / N) % 1 < 0.3 : p.pad.down('light')) : phase === 'play' && s.lit;
        v.glow += ((lit ? 1 : 0) - v.glow) * Math.min(1, dt * 14); v.dir += ((Math.cos(s.face) >= 0 ? 1 : -1) - v.dir) * Math.min(1, dt * 12); v.walk += Math.min(speed, 380) * 0.055 * dt; v.got = Math.max(0, v.got - dt * 3);
        if (v.hop > 0) { v.hv -= 1500 * dt; v.hop += v.hv * dt; if (v.hop <= 0) { v.hop = 0; v.hv = 0; } }
        if (party.frozen || phase !== 'play') return;
        if (s.honey > 0 && Math.random() < dt * 16) { const a = rand(0, TAU), d = rand(30, T.honeyR); spark('dot', s.x + Math.cos(a) * d, s.y * TILT + Math.sin(a) * d * TILT - 20, { vx: -Math.cos(a) * 60, vy: -Math.sin(a) * 48, life: 0.7, r: 2.6, color: '#ffc24a' }); }
        if (s.swift > 0 && speed > 80 && Math.random() < dt * 22) spark('dot', s.x + rand(-10, 10), s.y * TILT - rand(2, 16), { vx: -s.vx * 0.2, vy: -s.vy * 0.16, life: 0.4, r: 3, color: '#ffb0a0' });
      });
      if (phase === 'play' && !party.frozen) { for (const f of w.flies) if (f.kind === 'gold' && Math.random() < dt * 20) spark('dot', f.x + rand(-5, 5), f.y * TILT - 22 + rand(-5, 5), { vy: 16, life: 0.7, r: 2.2, color: '#ffd24a' }); if ((chirp -= dt) <= 0) { chirp = rand(2.5, 6); FireflySound.play('cricket'); } }
      for (const b of bits) { b.t += dt; const e = Math.exp(-dt * b.drag); b.vx *= e; b.vy = b.vy * e + b.g * dt; b.x += b.vx * dt + (b.sway != null ? Math.sin(clock * 3 + b.sway) * 24 * dt : 0); b.y += b.vy * dt; if (b.vr) b.rot += b.vr * dt; } bits = bits.filter((b) => b.t < b.life);
    };

    /* ---------- the picture ---------- */
    const draw = (part) => {
      const now = performance.now(), dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now; measure(); if (!party.paused && !document.querySelector('dialog[open]')) animate(dt);
      const W = canvas.width, H = canvas.height, sx = Math.sin(clock * 61) * shake * k, sy = Math.cos(clock * 53) * shake * 0.7 * k, sun = phase === 'play' ? R.sun(w) : phase === 'intro' ? 0 : 1, bright = phase !== 'play' || party.counting > 0, scene = () => g.setTransform(k, 0, 0, k, px + sx, py + sy);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#1d5236'; g.fillRect(0, 0, W, H); scene(); put(g, land);
      const spots = w.gnomes.map((s, i) => { const v = view[i]; return { i, s, v, x: v.px + (s.x - v.px) * part, y: (v.py + (s.y - v.py) * part) * TILT }; });
      // on the grass: shadows, and a ring in everybody's color
      for (const o of spots) { const b = clamp(1 - o.v.hop / 300, 0.5, 1); g.fillStyle = 'rgba(8,30,30,.32)'; oval(g, o.x, o.y + 1, 27 * b, 11 * b); g.strokeStyle = A.CREAM; g.lineWidth = 7; g.beginPath(); g.ellipse(o.x, o.y, 36, 20, 0, 0, TAU); g.stroke(); g.strokeStyle = players[o.i].hex; g.lineWidth = 4.2; g.stroke(); }
      for (const q of w.items) { g.fillStyle = 'rgba(8,30,30,.3)'; oval(g, q.x, q.y * TILT + 2, 20, 8); }
      // from back to front
      const things = [...spots.map((o) => ({ y: o.s.y, draw: () => { g.save(); g.translate(o.x, o.y - o.v.hop); A.gnome(g, looks[o.i], { dir: o.v.dir, walk: o.v.walk, stride: Math.min(1, Math.hypot(o.s.vx, o.s.vy) / 180), lit: o.v.glow > 0.5, jar: o.s.jar, lid: o.s.lid, mood: o.s.stun > 0 ? 'scared' : phase === 'over' && o.s.place === 1 && o.s.jar ? 'happy' : '', clock: clock + o.i }); g.restore(); } })),
        ...w.blocks.filter((b) => b.type !== 'pond').map((b) => ({ y: b.y, draw: () => { if (b.type === 'bush') return put(g, bushes.get(b.id), b.x, b.y * TILT + b.rx * 0.3); g.globalAlpha = w.gnomes.some((s) => Math.abs(s.x - b.x) < 76 && s.y < b.y && b.y - s.y < 250) ? 0.42 : 1; put(g, tree, b.x, b.y * TILT + 8); g.globalAlpha = 1; } })),
        ...w.items.map((q) => ({ y: q.y, draw: () => { const grow = Math.min(1, q.t / 0.4), end = T.itemLife - q.t; if (end < 3 && Math.sin(clock * 14) > 0.2) return; g.save(); g.translate(q.x, q.y * TILT); g.scale(0.5 + grow * 0.5, grow * (1 + Math.sin(grow * Math.PI) * 0.35)); A.mushroom(g, q.type); g.restore(); put(g, badges[q.type], q.x, q.y * TILT - 70 + Math.sin(clock * 3 + q.id) * 4); } }))];
      things.sort((a, b) => a.y - b.y).forEach((o) => o.draw());
      // the dark, with a hole for every light
      const fx = shade.width / W, fy = shade.height / H; sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalCompositeOperation = 'source-over'; sg.globalAlpha = 1; sg.clearRect(0, 0, shade.width, shade.height); sg.fillStyle = `rgba(7,10,40,${dark})`; sg.fillRect(0, 0, shade.width, shade.height); sg.globalCompositeOperation = 'destination-out'; sg.setTransform(k * fx, 0, 0, k * fy, (px + sx) * fx, (py + sy) * fy);
      for (const o of spots) { const { s, v } = o; if (v.glow > 0.02) { const r = T.lure * 1.14 * (1 + Math.sin(clock * 9 + o.i) * 0.012) * (0.4 + 0.6 * v.glow); sg.globalAlpha = v.glow; shine(sg, hole, o.x, o.y - 30, r, r * TILT); } if (s.jar > 0) { const r = 36 + Math.sqrt(s.jar) * 11; sg.globalAlpha = Math.min(0.85, 0.4 + s.jar * 0.03); shine(sg, hole, o.x - v.dir * 22, o.y - 28, r, r * 0.9); } }
      for (const f of w.flies) { sg.globalAlpha = 0.75 * blink(f); const r = f.kind === 'gold' ? 54 : 30; shine(sg, hole, f.x, f.y * TILT - 22, r, r * 0.8); }
      for (const q of w.items) { sg.globalAlpha = 0.8; shine(sg, hole, q.x, q.y * TILT - 30, 80, 66); }
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(shade, 0, 0, W, H);
      // the sky: night, and the same sky at sunrise laid over it
      g.drawImage(skies[0], 0, 0); const rosy = phase === 'intro' ? (1 - clamp(t / intro(), 0, 1)) * 0.85 : sun; if (rosy > 0.01) { g.globalAlpha = rosy; g.drawImage(skies[1], 0, 0); g.globalAlpha = 1; }
      // everything that shines by itself
      scene(); g.globalCompositeOperation = 'lighter';
      for (const b of w.blocks) if (b.type === 'pond') { g.globalAlpha = 0.13 * (1 - sun); shine(g, pale, b.x - 30, b.y * TILT - 12, b.rx * 0.9, b.ry * TILT * 0.8); }
      for (const f of w.flies) { const b = blink(f), y = f.y * TILT - 22 - Math.sin(f.ph * 0.7 + f.id) * 5; g.globalAlpha = b * 0.9; f.kind === 'gold' ? shine(g, golden, f.x, y, 30) : shine(g, green, f.x, y, 15); }
      for (const o of spots) { const { s, v } = o; if (v.glow > 0.02) { g.globalAlpha = v.glow * 0.15; shine(g, warm, o.x, o.y - 30, T.lure, T.lure * TILT); g.globalAlpha = v.glow * 0.8; shine(g, warm, o.x + v.dir * 25, o.y - 47 - v.hop, 46); } if (s.jar > 0) { g.globalAlpha = Math.min(0.7, 0.25 + s.jar * 0.02) * (1 + v.got * 0.5); shine(g, green, o.x - v.dir * 23, o.y - 25 - v.hop, 16 + Math.sqrt(s.jar) * 4 + v.got * 8); } }
      for (const q of w.items) { g.globalAlpha = 0.26 + Math.sin(clock * 3 + q.id) * 0.08; shine(g, warm, q.x, q.y * TILT - 26, 50); }
      for (const b of bits) if (b.kind === 'dot') { const q = b.t / b.life; g.globalAlpha = Math.min(1, (1 - q) * 2.2); g.fillStyle = b.color; ball(g, b.x, b.y, b.r * (1 - q * 0.4)); g.globalAlpha *= 0.5; shine(g, b.color === '#f4ff9a' ? green : warm, b.x, b.y, b.r * 3.4); }
      g.globalCompositeOperation = 'source-over';
      for (const f of w.flies) { g.globalAlpha = 0.3 + 0.7 * blink(f); g.fillStyle = f.kind === 'gold' ? '#fff3c4' : '#fbffd0'; ball(g, f.x, f.y * TILT - 22 - Math.sin(f.ph * 0.7 + f.id) * 5, f.kind === 'gold' ? 4.2 : 2.3); } g.globalAlpha = 1;
      // honey calls them from this far
      for (const o of spots) if (o.s.honey > 0 && phase === 'play') { g.globalAlpha = Math.min(1, o.s.honey) * 0.6; g.strokeStyle = '#ffc24a'; g.lineWidth = 4; g.setLineDash([14, 18]); g.lineDashOffset = still ? 0 : clock * 40; g.beginPath(); g.ellipse(o.x, o.y, T.honeyR, T.honeyR * TILT, 0, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
      // the owl: first only its eyes in the wood, then all of it
      const owl = w.owl;
      if (owl.state === 'warn') { const y = -(T.HY + 96) * TILT, open = Math.sin(clock * 7) > -0.75; g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.8; shine(g, warm, owl.x, y, 70, 40); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; for (const side of [-1, 1]) { g.fillStyle = '#ffd23f'; oval(g, owl.x + side * 17, y, 12, open ? 12 : 2); if (open) { g.fillStyle = '#1c1420'; ball(g, owl.x + side * 17, y + 2, 5.4); } } }
      else if (owl.state !== 'away' && phase === 'play') { g.fillStyle = 'rgba(0,0,14,.34)'; oval(g, owl.x, owl.y * TILT + 26, 76, 24); g.save(); g.translate(owl.x, owl.y * TILT - 64); g.rotate(Math.atan2(Math.sin(owl.a) * TILT, Math.cos(owl.a))); g.scale(1.15, 1.15); A.owl(g, still ? 0 : Math.sin(clock * 11)); g.restore(); }
      for (const b of bits) {
        const q = b.t / b.life; g.globalAlpha = Math.min(1, (1 - q) * 2.4);
        if (b.kind === 'ring') { g.strokeStyle = b.color; g.lineWidth = 8 * (1 - q); g.beginPath(); g.ellipse(b.x, b.y, b.r * (0.3 + q * 0.8), b.r * (0.3 + q * 0.8) * 0.75, 0, 0, TAU); g.stroke(); }
        else if (b.kind === 'star') { g.fillStyle = b.color; g.save(); g.translate(b.x, b.y); g.rotate(q * 3); g.beginPath(); for (let j = 0; j < 8; j++) { const a = (j / 8) * TAU, d = b.r * (j % 2 ? 0.4 : 1.3) * (1 - q * 0.5); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.closePath(); g.fill(); g.restore(); }
        else if (b.kind === 'feather') { g.save(); g.translate(b.x, b.y); g.rotate(b.rot); g.fillStyle = b.color; oval(g, 0, 0, b.r, b.r * 0.34); g.restore(); }
      } g.globalAlpha = 1;
      // names: all of them while nobody plays, otherwise only where a lantern is up. The dark leaves a small mark
      const tags = []; for (const o of spots) { const full = bright || o.v.glow > 0.5 || o.s.stun > 0; if (full) tags.push({ ...o, ty: o.y - o.v.hop - 132, sc: bright ? 1.2 : 1 }); else { g.globalAlpha = 0.6; put(g, tag(o.i).dot, o.x, o.y - o.v.hop - 124); g.globalAlpha = 1; } }
      tags.sort((a, b) => b.ty - a.ty); const placed = []; for (const l of tags) { const hw = (tag(l.i).pic.w * l.sc) / 2 + 12, hh = 34 * l.sc; let y = l.ty; for (let r = 0; r < 4; r++) for (const o of placed) if (Math.abs(o.x - l.x) < o.hw + hw - 8 && Math.abs(o.y - y) < o.hh + hh) y = o.y - o.hh - hh; l.v.lift += (l.ty - y - l.v.lift) * Math.min(1, dt * 10); placed.push({ x: l.x, y, hw, hh }); }
      for (const l of tags.reverse()) { g.save(); g.translate(l.x, l.ty - l.v.lift + (bright && phase !== 'over' ? Math.sin(clock * 5 + l.i) * 3 : 0)); g.scale(l.sc, l.sc); put(g, tag(l.i).pic); if (phase !== 'intro') { const n = String(l.s.jar); g.font = '24px Caprasimo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 6; g.strokeStyle = '#1b2247'; g.strokeText(n, 9, 33); g.fillStyle = '#f4ff9a'; g.fillText(n, 9, 33); const wide = g.measureText(n).width; g.globalCompositeOperation = 'lighter'; shine(g, green, -wide / 2 - 3, 32, 12); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fbffd0'; ball(g, -wide / 2 - 3, 32, 3.4); } g.restore(); }
      for (const b of bits) if (b.kind === 'text') { const q = b.t / b.life; g.save(); g.translate(b.x, b.y); const s = Math.min(1, q * 9) * (1 + Math.max(0, 0.18 - q) * 1.5); g.scale(s, s); g.globalAlpha = Math.min(1, (1 - q) * 3); g.font = `${b.r}px Caprasimo`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = b.r * 0.28; g.strokeStyle = b.edge; g.strokeText(b.text, 0, 0); g.fillStyle = b.color; g.fillText(b.text, 0, 0); g.restore(); }
      // morning light over all of it
      if (sun > 0.01) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(255,170,100,${0.1 * sun})`; g.fillRect(0, 0, W, H); }
      const at2 = phase === 'play' ? w.time / T.night : phase === 'intro' ? 0 : 1; if (Math.abs(at2 - moonAt) > 0.004) { moonAt = at2; moon.style.setProperty('--at', at2.toFixed(3)); }
      players.forEach((p, i) => { if (chips[i].n.textContent !== p.name) chips[i].n.textContent = p.name; });
    };

    await document.fonts.load('800 23px Nunito'); await document.fonts.load('34px Caprasimo'); if (signal.aborted) throw signal.reason;
    begin(); window.FireflyGame = { get w() { return w; }, get phase() { return phase; }, get no() { return no; }, get total() { return total; }, get boos() { return boos; }, get bits() { return bits.length; }, get dark() { return dark; }, route, step, draw, animate, tell: () => shown };
    return party.loop({ step, draw, countdown: false }); // every night has its own 3, 2, 1
  };

  window.party = Cozy.party({
    id: 'firefly-jar', title: 'Firefly Jar', tagline: 'A dark meadow, a lantern, and an owl that does not like lanterns.', hint: 'Your phone holds the lantern.', min: 2, max: 8, computers: true, mode: 'live',
    howTo: '<p>Have the <b>most fireflies</b> in your jar when the sun comes up.</p><h3>The lantern</h3><p>Steer your gnome with the joystick. <b>Hold Lantern</b> and every firefly nearby comes flying to you; walk into one to catch it. With the lantern up you walk a little slower, and everybody sees where you are.</p><h3>Boo!</h3><p>Let go and you are in the dark. Bump into a gnome whose lantern is up and you give them a fright: fireflies get out of their jar, and two of them end up in yours. The fuller the jar, the more get out. In the dark nobody can frighten you.</p><h3>The owl</h3><p>When the owl hoots: lanterns down! It swoops at a lantern that is still up, and half of that jar gets out.</p><h3>The golden firefly</h3><p>It counts for three, but it flees from light. Catch it in the dark.</p><h3>Mushrooms</h3><p>Walk into one. <b>Honey</b> calls fireflies even in the dark, a <b>jar lid</b> keeps everything in at the next fright, <b>quick boots</b> make you fast.</p><h3>Points</h3><p>Every firefly in your jar at sunrise counts, and the nights are added up.</p>',
    options: [{ id: 'nights', label: 'Nights', value: 3, choices: [2, 3, 5].map((n) => ({ value: n, label: String(n) })) }, { id: 'level', label: 'Computer skill', value: 'medium', choices: [{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }] }],
    play,
  });
})();
