/* Quick Hands on the TV: the program of a match, the curtain, the tiles and scenes, everybody's reactions, and what each phone should show.
   The mini-games themselves are in minis/. Each phone runs its own copy of the mini-game and judges its own player; the TV only gathers and shows. */
(() => {
  'use strict';
  const { el } = Cozy, QH = window.QH, A = window.QHArt, C = A.C, S = window.QHSound, { clamp, soft, mix } = QH;
  const W = 1600, H = 900, SCENE = 98, now = () => performance.now();
  const names = (list) => list.map((a) => a.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const extras = new Map(), readied = new Set(), known = new Set(); let lastPlan = [], token = 0; // kept between matches, as long as the page is open

  const play = async ({ players, options, party, stage }) => {
    await QH.ready; await document.fonts.load('40px Caprasimo'); await document.fonts.load('800 20px Nunito');
    const canvas = el('canvas', { role: 'img', 'aria-label': 'Quick Hands' }), g = canvas.getContext('2d'), row = el('div', { class: 'extras' }); stage.replaceChildren(canvas, row);
    const n = players.length, livesMode = options.goal === 'lives', { test } = QH, plan = test ? [...Array(test.from - 1).fill(''), ...test.list] : QH.plan(Math.random, options.length, lastPlan), { length } = plan; lastPlan = plan; // test: only for play-test.js
    const seed = () => Cozy.randomInt(1e9), rnd = Math.random, gap = Math.min(270, 1510 / n), size = n <= 4 ? 1 : n <= 6 ? 0.88 : 0.76;
    let k = 1, ox = 0, oy = 0, clock = 0, game = test ? test.from - 1 : 0, phase = 'ready', since = 0, round = null, m = null, d = null, start = 0, real = 0, demo = null, broken = false, ending = 0, cues = [], drawn = null, headline = '', mem = {}, ticks = 9, result = null, hang = 0.12, opened = false;

    /* ---------- the players on the TV ---------- */
    const actors = players.map((p, i) => ({
      p, seat: i, get name() { return p.name; }, get hex() { return p.hex; }, get color() { return p.color; }, get dark() { return A.dark(p.hex, 0.35); }, size, x: 800 + (i - (n - 1) / 2) * gap,
      score: 0, shown: 0, lives: QH.LIVES, last: 0, gone: 0, over: false, r: null, best: false, got: 0, since: 0, mem: {}, me: null, pos: null, ready: p.auto || false,
      /** Draws this player's mitten. During results the mitten reacts, whatever the mini-game asked for. */
      mitt(g, x, y, size, o = {}) {
        let { mood = 'calm', lean = 0, sy = 1, fx, thumb = 0.3, look } = o, up = 0; const { r } = this, q = this.since;
        if (this.over && r && !o.plain) {
          look = [0, 0]; if (r.ok) { mood = 'happy'; const j = Math.abs(Math.sin(q * 6.5 + i)) * clamp(2.6 - q); up = j * (this.best ? 46 : 22) * size; thumb = 0.5 + Math.sin(q * 14) * 0.5; sy = 1 + j * 0.05; lean = this.best ? Math.sin(q * 7) * 0.12 : 0; }
          else { fx = r.fx; mood = r.fx === 'asleep' ? 'asleep' : ['soot', 'mud', 'pie', 'wet'].includes(r.fx) ? 'shock' : r.fx ? 'dizzy' : 'sad'; if (r.flop) lean = Math.sin(q * 5) * 0.1; else { sy = 0.94; look = [0, 0.8]; } thumb = 0; }
        }
        A.mitt(g, x, y - up, size, { ...o, mood, lean, sy, fx, thumb, look, hex: this.hex, color: this.color, t: clock, seat: i, crown: this.over && this.best && r?.ok, halo: livesMode && this.lives <= 0 });
        const t = g.getTransform(); this.pos = [t.a * x + t.c * y + t.e, t.b * x + t.d * y + t.f, size * t.a]; if (o.tag) tag(g, x, y + 8, this, size);
      },
    }));
    const tag = (g, x, y, a, size) => { const s = 21 * Math.max(0.75, Math.min(1, size * 1.3)); g.font = `800 ${s}px Nunito, sans-serif`; const w = g.measureText(a.name).width + s * 2.1; A.box(g, x - w / 2, y, w, s * 1.45, s, C.paper); A.dot(g, x - w / 2 + s * 0.78, y + s * 0.72, s * 0.6, a.hex); A.symbol(g, a.color, x - w / 2 + s * 0.78, y + s * 0.72, s * 0.8); A.text(g, a.name, x - w / 2 + s * 1.6, y + s * 1.07, s, C.ink, { align: 'left', font: 'b' }); };
    const alive = () => actors.filter((a) => a.lives > 0);
    const rank = (a) => (livesMode ? (a.lives > 0 ? 1e6 + a.lives * 1e4 : a.gone * 1e3) : 0) + a.score, place = (a) => 1 + actors.filter((b) => rank(b) > rank(a)).length;

    /* ---------- the phones ---------- */
    const spec = (a) => {
      const base = { view: 'quick', phase, game, length, lives: livesMode ? a.lives : null, score: a.score, place: place(a), n };
      if (phase === 'ready') return { ...base, ready: a.ready, extra: !!extras.get(a.p.id), title: 'Ready?' };
      if (phase === 'go') return { ...base, g: token, mini: m.id, title: m.words(d), how: m.how, d, seat: a.seat, extra: !!a.me.extra, start, lead: start - now(), sit: !!round?.bots[a.seat], hub: round?.runs[a.seat].s.hub, boss: !!m.boss };
      if (phase === 'show') return { ...base, r: a.r, best: a.best, bestWord: m.best, got: a.got, title: a.r.flop || (a.best ? `${m.best}!` : a.r.ok ? 'You made it!' : 'Missed it') };
      return { ...base, title: phase === 'table' ? 'Faster now!' : place(a) === 1 ? 'You win!' : 'The end' };
    };
    const push = (list = actors) => { for (const a of list) if (a.p.person) party.show(a.p, spec(a)); };
    const actorOf = (person) => actors.find((a) => a.p.id === person.id);
    const stopListening = party.phones.on('data', (person, x) => {
      const a = actorOf(person); if (!a || !x || typeof x !== 'object') return;
      if (x.k === 'sync' && Number.isFinite(x.a)) { party.show(a.p, { ...spec(a), sync: [x.a, now()] }); return; }
      if (x.k === 'ready' && phase === 'ready') { extras.set(a.p.id, !!x.extra); if (!x.quiet) { a.ready = true; readied.add(a.p.id); S.play('done'); } else hold = 0; push([a]); buttons(); }
      if (x.k === 's' && phase === 'go' && x.g === token && !a.p.auto && x.s && typeof x.s === 'object') { const run = round.runs[a.seat], was = run.done; round.take(a.seat, x.s, x.t); if (!was && run.done && !m.settle) S.play(run.s.r.ok ? 'done' : 'fail'); else if (x.tap) S.play('click'); }
    });

    /* ---------- phases ---------- */
    const enter = (name) => { phase = name; since = 0; };
    /** The curtain is closed and the card explains the next mini-game. again: the same one once more, after a pause. */
    const intro = (again = false) => {
      token++; m = QH.minis[plan[game - 1]]; d = QH.data(m, game, seed(), players.map((p) => !p.auto)); const first = !known.has(m.id); known.add(m.id); const quick = Math.sqrt(QH.speed(game)), wait = test?.quick ? 950 : again ? 2300 : (m.boss ? 3700 : first ? 2950 : 2450) / quick;
      actors.forEach((a) => { a.me = QH.me(m, game, { seat: a.seat, n, extra: !!extras.get(a.p.id), color: a.color, hex: a.hex }); a.mem = {}; }); mem = {};
      round = new QH.Round(m, d, actors.map((a) => a.me)); actors.forEach((a) => a.p.auto && round.bot(a.seat, options.level, rnd)); cues = (m.cues?.(d) || []).map((c) => [...c]).sort((a, b) => a[0] - b[0]); demo = new QH.Demo(m, { hex: C.honey, color: 'yellow' }); hang = again ? 0.7 : 0.12; broken = false; opened = false; ending = 0; ticks = 3; enter('go'); start = now() + wait; real = -wait / 1000; push(); Cozy.announce(`${m.words(d)} ${m.how}`); S.play(m.boss ? 'boss' : 'close'); S.music(0);
    };
    const next = () => { game++; intro(); };
    const show = () => {
      const results = round.results(), points = QH.points(results, m), before = actors.map((a) => a.lives), lives = QH.lives(before, results, m); headline = '';
      actors.forEach((a, i) => { a.r = results[i]; a.best = points[i].best; a.got = points[i].points; a.shown = a.score; a.score += a.got; a.over = true; a.lost = livesMode && lives[i] < before[i]; a.won = livesMode && lives[i] > before[i]; if (livesMode) { a.lives = lives[i]; if (before[i] > 0 && lives[i] === 0) a.gone = game; } }); drawn = { m, d, round, t: real * QH.speed(game) };
      const made = actors.filter((a) => a.r.ok), best = actors.filter((a) => a.best), flops = actors.filter((a) => a.r.flop); headline = m.id === 'together' ? (made.length ? 'What a team!' : 'Not quite together') : m.id === 'potato' ? `${flops[0].name} was too slow` : !made.length ? 'Nobody made it!' : best.length === 1 ? `${best[0].name}: ${m.best.toLowerCase()}!` : best.length ? `${names(best)}: ${m.best.toLowerCase()}!` : made.length === n ? 'Everybody made it!' : made.length === 1 ? `Only ${made[0].name} made it!` : `${made.length} of ${n} made it`;
      enter('show'); push(); S.music(0); actors.forEach((a) => a.r.ok && party.buzz(a.p, 30)); Cozy.announce(headline);
      if (m.id === 'together') S.play(made.length ? 'gong' : 'clonk'); else if (m.id === 'potato') S.play('boom'); else { S.play(!made.length ? 'awful' : made.length * 2 >= n ? 'good' : 'meh'); const fx = flops.map((a) => a.r.fx); if (fx.includes('wet') || fx.includes('mud')) S.play('splash'); if (fx.includes('pie')) S.play('splat'); }
    };
    const finished = () => game >= length || (livesMode && alive().length < Math.min(2, n));
    const finish = () => { if (livesMode) { const scores = actors.map(rank); return { scores, text: (_, p) => { const a = actors[p.seat]; return a.lives > 0 ? `${a.lives} ${a.lives > 1 ? 'lives' : 'life'} left, ${a.score} points` : `Out in game ${a.gone}, ${a.score} points`; } }; } return { scores: actors.map((a) => a.score), text: (s) => `${s} ${s === 1 ? 'point' : 'points'}` }; };

    const step = () => {
      const t = now(), dt = 1 / 60; since += dt; actors.forEach((a) => { a.since += dt; }); if (since > 0.5) actors.forEach((a) => { if (a.shown < a.score && phase === 'show' && Math.random() < 0.25) a.shown++; });
      if (phase === 'opening') return since > 0.6 ? next() : undefined; // the shell's 'Go!' fades first
      if (phase === 'go') {
        if (broken) { intro(true); return; } // whatever a pause interrupts starts again, so nobody loses by it
        real = (t - start) / 1000; actors.forEach((a) => { if (a.p.auto && !round.bots[a.seat]) { round.bot(a.seat, options.level, rnd); push([a]); } });
        if (real > -0.32 && !opened) { opened = true; drawn = null; S.play('open'); S.music(m.id === 'clock' || m.id === 'tune' ? 0 : QH.speed(game)); actors.forEach((a) => { a.over = false; a.r = null; a.best = false; a.since = 0; a.shown = a.score; a.lost = a.won = false; }); }
        if (real <= 0) return; const news = round.news; round.step(real); if (round.news !== news) { push(); S.play('swish'); }
        const pace = m.real ? 1 : QH.speed(game); while (cues.length && cues[0][0] <= real * pace) { const [at, name, ...x] = cues.shift(); if (real * pace - at < 0.3) S.play(name, ...x); }
        const left = round.longest - real; if (!m.real && !round.hub && left < ticks && left > 0 && ticks > 0) { ticks--; S.play('soon'); }
        const mine = actors.some((a) => !round.bots[a.seat]); if (round.done || (round.hub ? real > 24 : left < (mine ? -1.3 : 0))) { ending += dt; if (ending > (m.settle ? 0.25 : 0.4)) show(); }
      }
      if (phase === 'show') { const long = test?.quick ? 1.1 : (m.boss ? 4.6 : 3.7) / QH.speed(game) ** 0.35; if (since > long) { if (finished()) { enter('final'); S.play('close'); push(); } else if (game % 5 === 0 && !test?.quick) { enter('table'); S.play('close'); push(); } else next(); } }
      if (phase === 'table') { if (since >= 0.45 && since - dt < 0.45) S.play('faster'); if (since > 3.5) next(); }
      if (phase === 'final') { if (since >= 0.5 && since - dt < 0.5) S.play('finale'); if (since > 4.6) return finish(); }
    };

    /* ---------- painting ---------- */
    const fit = () => { const r = Math.min(1.5, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } k = Math.min(w / W, h / H); ox = (w - W * k) / 2; oy = (h - H * k) / 2; };
    const home = () => g.setTransform(k, 0, 0, k, ox, oy), near = (a) => (a.pos ? [(a.pos[0] - ox) / k, (a.pos[1] - oy) / k, a.pos[2] / k] : null);
    const wide = (y, h, fill) => { g.fillStyle = fill; g.fillRect(-ox / k - 2, y, W + (2 * ox) / k + 4, h); };
    const HEART = 'M12 21C5 15.500 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 7.500-10 13z';
    /** Name, points or lives. x is the middle, y the top. */
    const chip = (a, x, y, w) => {
      const showing = a.over && a.r, h = 66, lead = place(a) === 1 && a.score > 0; A.box(g, x - w / 2, y + 5, w, h, 24, 'rgba(30,12,8,.4)'); A.box(g, x - w / 2, y, w, h, 24, showing ? (a.r.ok ? '#e2f1c9' : '#f7d8c8') : lead ? '#ffe7ad' : C.paper);
      const s = Math.min(24, w * 0.115); A.dot(g, x - w / 2 + s + 11, y + h / 2, s, a.hex); A.symbol(g, a.color, x - w / 2 + s + 11, y + h / 2, s * 1.3); const tx = x - w / 2 + s * 2 + 20, room = w - s * 2 - 34; const right = livesMode ? 58 : 50, slim = w < 225; // eight on a row: the name gets the whole width, points go below it
      if (showing) { A.text(g, a.name, tx, y + 28, 23, C.ink, { align: 'left', font: 'b', max: room - (slim ? 14 : 44) }); A.text(g, a.r.note, tx, y + 53, 20, C.soft, { align: 'left', font: 'b', max: slim ? room + 14 : room - 44 }); } else if (slim) A.text(g, a.name, tx, y + 28, 24, C.ink, { align: 'left', font: 'b', max: room + 12 }); else A.text(g, a.name, tx, y + 42, 26, C.ink, { align: 'left', font: 'b', max: room - right });
      if (livesMode && !showing) { for (let i = 0; i < QH.LIVES; i++) A.at(g, (slim ? tx - 2 : x + w / 2 - 66) + i * (slim ? 24 : 18), y + (slim ? 36 : 24), () => A.path(g, HEART, i < a.lives ? C.red : 'rgba(60,30,20,.16)'), slim ? 0.95 : 0.78); if (a.lives <= 0) { const fx = slim ? tx : x + w / 2 - 70, fy = slim ? 34 : 18; A.box(g, fx, y + fy, 62, 26, 12, '#cbb79a'); A.text(g, 'for fun', fx + 31, y + fy + 19, 16, C.ink, { font: 'b' }); } } else if (slim) { if (!showing) A.text(g, a.shown, tx, y + 57, 29, C.ink, { align: 'left' }); } else if (!showing || since > 0.9) A.text(g, a.shown, x + w / 2 - 16, y + 46, 34, C.ink, { align: 'right' });
      if (showing) { const q = clamp(since * 4 - 0.8); if (a.got && q > 0) A.at(g, x + w / 2 - (slim ? 12 : 22), y - (slim ? 16 : 6), () => { A.dot(g, 0, 4, 33, '#8a4f10'); A.dot(g, 0, 0, 33, C.honey); A.text(g, '+' + a.got, 0, 12, 34, C.ink); }, (0.5 + 0.5 * soft(q)) * (slim ? 0.72 : 1)); if (a.lost || a.won) A.at(g, x - w / 2 + 8, y - 24, () => { A.path(g, HEART, a.won ? '#ff6a54' : '#8a7468', '#fff', 1.4); if (a.lost) A.line(g, [[12, 6], [9, 11], [15, 14], [12, 20]], '#fff', 1.8); }, 1.7 + Math.sin(since * 5) * 0.1); }
    };
    const chips = (y = 822) => actors.forEach((a) => chip(a, a.x, y, Math.min(262, gap - 10)));
    /** The word above somebody's head after a mini-game, and a tick or a cross. */
    const wordOf = (a) => a.r.flop || (a.best && a.r.ok ? m.best + '!' : ''), widthOf = (word, max, big) => { if (!word) return [big * 1.2, 1]; g.font = `400 ${big}px Caprasimo, Georgia, serif`; const w = g.measureText(word).width, s = Math.min(1, (max - big * 1.3) / w); return [w * s + big * 1.3, s]; };
    const verdict = (a, x, y, max, big = 46) => { const q = soft(since * 5 - 0.4); if (q <= 0) return; const word = wordOf(a); if (!word) { A.tick(g, x, y - 12, big * 0.55 * q, a.r.ok); return; } const [all, s] = widthOf(word, max, big), w = all - big * 1.3; A.at(g, x, y, () => { A.text(g, word, big * 0.6, 0, big * s, a.r.ok ? '#ffe08a' : '#ffd9cc', { edge: '#40180f', w: big * 0.27 }); A.tick(g, -w / 2 - big * 0.1, -big * 0.28, big * 0.44, a.r.ok); }, q, a.r.ok ? 0 : -0.04); };
    const grid = () => { const cols = n <= 3 ? n : n === 4 ? 2 : n <= 6 ? 3 : 4, rows = Math.ceil(n / cols), w = Math.min(1560 / cols, 780 / rows * 1.32), h = 776 / rows; return { cols, rows, w: Math.min(w, 720), h }; };
    const tiles = (t) => {
      wide(-200, 1400, '#3b2a34'); wide(0, 900, '#4a3541'); g.fillStyle = 'rgba(255,225,190,.05)'; for (let i = -6; i < 40; i++) g.fillRect(i * 80, -200, 38, 1400); const { cols, rows, w, h } = grid();
      actors.forEach((a, i) => {
        const r = Math.floor(i / cols), c = i % cols, inRow = r === rows - 1 ? n - r * cols : cols, cx = 800 + (c - (inRow - 1) / 2) * w, top = 112 + r * h, s = Math.min((w - 34) / 360, (h - 50) / 300), more = clamp((w - 40) / s - 360, 0, 190) / 2, x = cx - 180 * s, y = top + (h - 44 - 300 * s) / 2, run = round.runs[i], fx = x - more * s, fw = (360 + more * 2) * s;
        A.box(g, fx - 13, y - 9, fw + 26, 300 * s + 30, 30, 'rgba(20,8,8,.4)'); A.box(g, fx - 13, y - 13, fw + 26, 300 * s + 26, 28, '#a86f43'); A.box(g, fx - 9, y - 9, fw + 18, 300 * s + 18, 24, '#c48a50'); g.save(); g.beginPath(); g.roundRect(fx, y, fw, 300 * s, 17); g.clip(); g.translate(x, y); g.scale(s, s);
        A.box(g, -200, 0, 760, 300, 0, A.mix(a.hex, '#fff1d6', 0.7)); for (let q = -4; q < 12; q++) A.box(g, q * 48, 0, 22, 250, 0, 'rgba(255,255,255,.16)'); A.box(g, -200, 246, 760, 60, 0, '#b9835a'); A.box(g, -200, 246, 760, 7, 0, '#8a5a38'); m.tv(g, run.s, d, run.t, a); g.restore(); if (a.over && a.r) verdict(a, x + 180 * s, y + 46 * s, 345 * s, 50 * Math.max(1, s * 0.85)); chip(a, cx, y + 300 * s - 26, Math.min(320, 350 * s));
      });
    };
    /** Above every mitten, or in front of it when the players stand below each other (aside). Words that would touch move up. */
    const verdicts = () => { const put = []; actors.forEach((a) => { const p = near(a); if (!p) return; const big = m.aside ? 36 : 46, max = m.aside ? 300 : Math.max(210, gap - 12), [w] = widthOf(wordOf(a), max, big); let x = p[0], y = p[1] - 228 * p[2] - 20; if (m.aside) { x -= 66 * p[2] + w / 2; y = p[1] - 70 * p[2]; } else x = clamp(x, w / 2 + 12, W - w / 2 - 12); for (let i = 0; i < 8 && put.some((q) => Math.abs(q[0] - x) < (q[2] + w) / 2 + 6 && Math.abs(q[1] - y) < big * 0.95); i++) if (!m.aside) y -= big * 1.05; put.push([x, y, w]); verdict(a, x, y, max, big); }); };
    const scene = (t) => { g.save(); g.translate(0, SCENE); m.stage(g, t, d, actors.map((a, i) => ({ s: round.runs[i].s, me: a.me, a, x: a.x })), { over: phase === 'show', t: phase === 'show' ? since : 0, hub: round.hub, mem }); g.restore(); wide(808, 400, '#4a2a1e'); wide(808, 9, '#7a4a30'); if (phase === 'show') verdicts(); chips(); };

    const cloth = (() => { let c = null; return (hex) => { if (!c || c.hex !== hex) { c = document.createElement('canvas'); c.width = 800; c.height = 40; c.hex = hex; const q = c.getContext('2d'); for (let x = 0; x < 800; x++) { const v = Math.sin(x * 0.0785) * 0.5 + 0.5; q.fillStyle = A.mix(A.dark(hex, 0.45), A.light(hex, 0.12), Math.round(v * 40) / 40); q.fillRect(x, 0, 1, 40); } } return c; }; })();
    const curtain = (closed, hex) => { if (closed <= 0.001) return; const side = ox / k, half = 800 + side, w = half * closed, c = cloth(hex), top = -oy / k - 2, h = H + (2 * oy) / k + 4; g.drawImage(c, -side, top, w, h); g.save(); g.translate(1600 + side, 0); g.scale(-1, 1); g.drawImage(c, 0, top, w, h); g.restore(); for (const [x, s] of [[w - side, -1], [1600 + side - w, 1]]) { A.box(g, x - (s < 0 ? 14 : 0), top, 14, h, 0, C.honey); } };
    const valance = (hex) => { const side = ox / k, top = -oy / k - 2; g.fillStyle = A.dark(hex, 0.25); g.beginPath(); for (let x = -side - 100; x < 1700 + side; x += 100) { g.moveTo(x, top); g.lineTo(x + 100, top); g.lineTo(x + 100, 20); g.quadraticCurveTo(x + 50, 62, x, 20); } g.fill(); g.strokeStyle = C.honey; g.lineWidth = 7; g.beginPath(); for (let x = -side - 100; x < 1700 + side; x += 100) { g.moveTo(x, 20); g.quadraticCurveTo(x + 50, 62, x + 100, 20); } g.stroke(); };
    const crowd = (y = 812) => actors.forEach((a) => { const over = a.over; a.over = false; a.mitt(g, a.x, y, size * 0.8, { mood: phase === 'ready' && !a.ready ? 'asleep' : 'calm', look: phase === 'go' ? [clamp((560 - a.x) / 600, -1, 1), -0.9] : [0, 0], thumb: phase === 'ready' && a.ready ? 0.7 + Math.sin(clock * 9 + a.seat) * 0.3 : 0.3 }); a.over = over; });
    const wrap = (text) => { const words = text.split(' '); if (text.length < 11) return [text]; let best = [text], least = 99; for (let i = 1; i < words.length; i++) { const p = [words.slice(0, i).join(' '), words.slice(i).join(' ')], far = Math.max(...p.map((s) => s.length)); if (far < least) { least = far; best = p; } } return best; };
    /** A phone with the mini-game on it and a finger that shows what to do. */
    const picture = (x, y, s) => { A.at(g, x, y, () => { A.box(g, -196, -250, 392, 520, 50, 'rgba(20,8,8,.35)'); A.box(g, -200, -262, 400, 520, 50, '#2b2024'); A.box(g, -186, -246, 372, 488, 38, A.dark(C.honey, 0.12)); A.box(g, -176, -186, 352, 352, 22, m.sheet || C.paper); g.save(); g.beginPath(); g.roundRect(-176, -186, 352, 352, 22); g.clip(); g.translate(-176, -186); g.scale(0.352, 0.352); const r = demo.run; m.phone(g, r.s, r.d, r.t, r.me); g.restore(); A.box(g, -60, -228, 120, 16, 8, 'rgba(60,30,10,.35)'); A.hand(g, -176 + demo.x * 0.352, -186 + demo.y * 0.352, demo.held, 0.62); if (m.demo.no) { g.globalAlpha = 0.9; A.ring(g, -176 + demo.x * 0.352 + 8, -186 + demo.y * 0.352 + 60, 92, C.red, 17); A.line(g, [[-176 + demo.x * 0.352 - 56, -186 + demo.y * 0.352 - 4], [-176 + demo.x * 0.352 + 72, -186 + demo.y * 0.352 + 124]], C.red, 17); g.globalAlpha = 1; } }, s); };
    const card = () => {
      const q = soft((since - hang) * 5); if (q <= 0) return; g.save(); g.translate(0, (1 - q) * -760); const boss = m.boss; A.line(g, [[330, -200], [330, 90]], '#d9b98a', 9); A.line(g, [[1270, -200], [1270, 90]], '#d9b98a', 9); A.box(g, 130, 84, 1340, 566, 46, 'rgba(20,6,4,.4)'); A.box(g, 130, 72, 1340, 566, 46, boss ? '#5b3a78' : C.paper, boss ? C.honey : '#d9b98a', 12);
      picture(396, 354, 1.02); const x = 1010, ink = boss ? C.cream : C.ink, lines = wrap(m.words(d)); A.text(g, boss ? 'Boss game! Triple points' : `Game ${game} of ${length}`, x, 158, 40, boss ? C.gold : C.soft, { font: 'b' }); const big = lines.length > 1 ? 128 : 160; lines.forEach((s, i) => A.text(g, s, x, 330 + (i - (lines.length - 1) / 2) * 122 + (lines.length > 1 ? 24 : 40), big, ink, { max: 800 })); A.text(g, m.how, x, 566, 46, boss ? '#f3dcff' : C.soft, { font: 'b', max: 820 }); if (boss) for (const s of [-1, 1]) A.star(g, x + s * 296, 145 + Math.sin(clock * 3 + s) * 5, 24, C.gold); g.restore();
    };
    /** Everybody on a column as high as their points. */
    const columns = (final) => {
      const q = soft((since - 0.4) * 1.1), top = Math.max(1, ...actors.map((a) => (livesMode ? a.lives * 40 + a.score : a.score))); wide(806, 300, '#5b3420'); wide(806, 10, '#8a5a38'); A.text(g, final ? (() => { const win = actors.filter((a) => place(a) === 1); return win.length === n && n > 1 ? 'It’s a tie!' : `${names(win)} ${win.length > 1 ? 'win' : 'wins'}!`; })() : 'Faster now!', 800, 158, final ? 108 : 118, C.cream, { edge: '#40180f', w: 24, max: 1450 }); if (!final) A.text(g, `${length - game} games to go`, 800, 222, 42, '#ffdf9a', { font: 'b', edge: '#40180f', w: 12 });
      const w = Math.min(190, gap - 14); actors.forEach((a) => { const v = livesMode ? a.lives * 40 + a.score : a.score, h = 60 + 300 * (v / top) * q, first = place(a) === 1; A.box(g, a.x - w / 2, 812 - h, w, h + 8, [18, 18, 0, 0], a.dark); A.box(g, a.x - w / 2 + 7, 819 - h, w - 14, h, [13, 13, 0, 0], a.hex); A.text(g, livesMode ? (a.lives > 0 ? '♥'.repeat(a.lives) : 'out') : Math.round(a.score * q), a.x, 872 - h + 6, livesMode ? 40 : 54, '#fff'); a.over = false; a.best = false; const jump = final && first && q >= 1 ? Math.abs(Math.sin(clock * 6)) * 34 : !final ? Math.abs(Math.sin(clock * 7 + a.seat)) * 10 : 0; A.mitt(g, a.x, 814 - h - jump, size * (final ? 0.98 : 0.9), { hex: a.hex, color: a.color, seat: a.seat, t: clock, mood: first && q >= 1 ? 'happy' : final && q >= 1 ? 'calm' : 'focus', crown: final && first && q >= 1, thumb: final && !first ? 0.5 + Math.sin(clock * 14 + a.seat) * 0.5 : 0.4, look: [0, -0.3], halo: livesMode && a.lives <= 0 }); g.font = '800 27px Nunito, sans-serif'; const wide = Math.min(w - 42, g.measureText(a.name).width), left = a.x - (wide + 40) / 2; A.dot(g, left + 16, 850, 16, a.hex); A.symbol(g, a.color, left + 16, 850, 21); A.text(g, a.name, left + 40, 859, 27, C.cream, { font: 'b', align: 'left', max: w - 42 }); });
    };
    let frameAt = 0;
    const draw = () => {
      const t = now(), dt = Math.min(0.1, (t - frameAt) / 1000); frameAt = t; if (!party.frozen) clock += dt; else if (phase === 'go') broken = true; fit(); g.setTransform(1, 0, 0, 1, 0, 0); home(); const red = m?.boss && phase === 'go' ? '#5a3d80' : '#a63d30';
      if (phase === 'ready' || phase === 'opening') { curtain(1, red); valance(red); A.text(g, 'Quick Hands', 800, 250, 190, C.cream, { edge: '#40180f', w: 34 }); A.text(g, phase === 'ready' ? 'Wake your mitten: press “I’m ready” on your phone' : 'Watch the TV, then your phone', 800, 336, 46, '#ffdf9a', { font: 'b', edge: '#40180f', w: 13 }); wide(800, 400, '#5b3420'); wide(800, 9, '#8a5a38'); crowd(); chips(); extrasAt(); return; }
      if (phase === 'go') { const closed = since < 0.4 && drawn && !opened ? soft(since / 0.36) : opened ? 1 - soft((real + 0.3) / 0.34) : 1; if (closed < 1) { if (drawn && !opened) { const keep = [m, d, round, phase]; ({ m, d, round } = drawn); phase = 'show'; m.stage ? scene(drawn.t) : tiles(drawn.t); [m, d, round, phase] = keep; } else m.stage ? scene(Math.max(0, real) * (m.real ? 1 : QH.speed(game))) : tiles(); }
        if (!opened && !broken) demo.go(dt); curtain(closed, red); if (closed > 0 || real < 0) { valance(red); } if (!opened) { if (closed >= 1) { wide(812, 400, '#5b3420'); wide(812, 9, '#8a5a38'); crowd(826); actors.forEach((a) => { const o = a.over; a.over = false; chip(a, a.x, 826, Math.min(262, gap - 10)); a.over = o; }); } card(); } else top(); return; }
      if (phase === 'show') { m.stage ? scene(drawn.t + since) : tiles(); top(); return; }
      const c = since < 0.4 ? soft(since / 0.36) : 1; if (c < 1) { const p = phase; phase = 'show'; m.stage ? scene(drawn.t) : tiles(); phase = p; } curtain(c, red); if (c >= 1) { valance(red); columns(phase === 'final'); }
    };
    /** Title, game number and time during play; the headline afterwards. */
    const top = () => {
      const showing = phase === 'show', word = showing ? headline : m.words(d), q = soft((showing ? since * 5 : (real + 0.2) * 4)); wide(-200, 298, 'rgba(38,16,14,.92)'); wide(94, 5, C.honey); A.at(g, 800, 66, () => A.text(g, word, 0, 0, 64, showing ? '#ffe08a' : C.cream, { max: 1060 }), 0.8 + 0.2 * q); A.text(g, m.boss ? 'Boss' : `${game} of ${length}`, 44, 62, 40, m.boss ? '#d9b3ff' : '#d8b79a', { align: 'left' });
      if (!showing && !m.real && !round.hub) { const k2 = clamp(1 - Math.max(0, real) / round.longest); A.box(g, 1326, 36, 232, 28, 14, 'rgba(255,235,205,.16)'); A.box(g, 1326, 36, Math.max(28, 232 * k2), 28, 14, k2 < 0.25 ? '#ff8a66' : C.honey); }
    };

    /* ---------- before the match: awake, and who gets extra time ---------- */
    let hold = 0; const buttons = () => { row.replaceChildren(...actors.filter((a) => a.p.person).map((a) => { const on = !!extras.get(a.p.id); return Object.assign(el('button', { type: 'button', 'aria-pressed': String(on), 'aria-label': `Extra time for ${a.name}`, onclick: () => { extras.set(a.p.id, !on); hold = 0; Cozy.sound('tap'); push([a]); buttons(); } }, on ? 'Extra time' : '+ Extra time'), { actor: a }); })); extrasAt(); };
    const extrasAt = () => { if (phase !== 'ready') { row.replaceChildren(); return; } const r = canvas.width / (canvas.clientWidth || 1); for (const b of row.children) { b.style.left = `${(b.actor.x * k + ox) / r}px`; b.style.top = `${(560 * k + oy) / r}px`; } };

    if (test) test.look = () => ({ phase, game, id: m?.id, real, since, broken, token, actors: actors.map((a) => ({ name: a.name, r: a.r, best: a.best, score: a.score, lives: a.lives })) });
    try {
      actors.forEach((a) => { if (readied.has(a.p.id)) a.ready = true; }); const again = actors.every((a) => a.ready); push(); buttons();
      await party.loop({ countdown: false, draw, step: () => { since += 1 / 60; hold += 1 / 60; actors.forEach((a) => { if (a.p.auto) a.ready = true; }); const all = actors.every((a) => a.ready), some = actors.some((a) => a.ready && !a.p.auto); return (all && hold > (again ? 3 : 0.9)) || (some && since > 25) || since > 60 || undefined; } });
      enter('opening'); push(); extrasAt(); result = await party.loop({ step, draw }); return result;
    } finally { stopListening(); S.music(0); row.replaceChildren(); }
  };

  window.party = Cozy.party({
    id: 'quick-hands', title: 'Quick Hands', tagline: 'A rush of tiny games. Everybody plays at once!', hint: 'Look at the TV for what to do, then do it on your phone.', min: 2, max: 8, computers: true, custom: true, mode: 'live',
    howTo: '<p>The TV shows two or three words, such as <b>Pour the tea!</b> Your phone turns into the controls at once. Everybody plays at the same time, for about five seconds.</p><h3>Points</h3><ul><li>Made it: 2 points. The best one gets 1 more.</li><li>Every tenth game is a <b>boss</b>: longer, harder and worth triple.</li><li>After every five games everything gets faster.</li></ul><h3>Lives</h3><p>With this option everybody has three lives. Every miss costs a life, and a beaten boss gives one back. The last one with lives wins. Without lives you still play along for fun. Games that depend on the others don’t cost a life, except for whoever spoils “All together!” or gets stuck with the hot potato.</p><h3>Extra time</h3><p>Before a match, anybody can switch on extra time on their phone, or you can do it here on the big screen. Good for children: their clock runs slower and small misses are forgiven.</p>',
    options: [{ id: 'length', label: 'Games', value: 20, choices: [{ value: 10, label: '10' }, { value: 20, label: '20' }, { value: 30, label: '30' }] }, { id: 'goal', label: 'Play for', value: 'points', choices: [{ value: 'points', label: 'Points' }, { value: 'lives', label: 'Lives' }] }, { id: 'level', label: 'Computers play', value: 'medium', choices: [{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }] }],
    play,
  });
})();
