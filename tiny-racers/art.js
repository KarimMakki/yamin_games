/* The moving picture of a race: cars, crumbs, tire marks, name tags and the scoreboard strip. The world is always 1600 by 900 and fits the screen. */
(function (root) {
  'use strict';
  const { tools, drawCar, PROPS, shade } = Props, { SCENES, paint, chevron } = Scenes, T = Tracks, TAU = Math.PI * 2, W = 1600, H = 900, TOP = 74;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const lerp = (a, b, k) => a + (b - a) * k, turn = (a, b, k) => a + Racing.angle(b - a) * k, clamp = Racing.clamp, rand = (a, b) => a + Math.random() * (b - a);

  /** Little pictures of the pickups, about 34 wide, also used on the scoreboard. */
  const ITEM = {
    fizz(g, t) { t.box(-9, -14, 18, 28, 4).fill('#cf4030'); g.fillStyle = '#d5dade'; g.fillRect(-8, -15, 16, 3.5); g.fillRect(-8, 11.5, 16, 3.5); t.shape('M2 -9L-5 2H0L-2 9L6 -2H1Z', '#ffe27a'); },
    jam(g, t) { t.box(-11, -7, 22, 21, 5).fill('#b8233a'); t.box(-9, -5, 18, 5, 2).fill('#e25a6c'); t.box(-12, -15, 24, 9, 3).fill('#fff1d6'); t.shape('M-12 -11H12', null, '#cf4030', 2.4); },
    pea(g, t) { t.circle(0, 0, 13).fill(t.rad(-4, -5, 1, 15, '#c9ee82', '#6fae35')); },
    bubble(g, t) { PROPS.bubble(g, t, { r: 14 }); t.circle(0, 0, 14).fill('#a5dcec55'); },
    windup(g, t) { t.oval(-6, -6, 7, 6).line('#f4b53f', 4.5); t.oval(-6, 6, 7, 6).line('#f4b53f', 4.5); g.fillStyle = '#f4b53f'; g.fillRect(0, -2.4, 16, 4.8); g.fillRect(11, -5.5, 4.5, 11); },
  };

  class Scene {
    constructor(stage, race, players, { calm = false } = {}) {
      this.stage = stage; this.race = race; this.players = players; this.track = race.track; this.look = SCENES[this.track.id]; this.calm = calm;
      this.view = document.createElement('canvas'); this.view.className = 'race'; this.view.setAttribute('role', 'img'); this.view.setAttribute('aria-label', `${this.track.name}, seen from above`); stage.prepend(this.view); this.g = this.view.getContext('2d', { alpha: false }); this.t = tools(this.g);
      this.bits = []; this.pops = []; this.time = 0; this.banner = null; this.photo = null; this.flash = 0; this.close = 0;
      this.mark = race.cars.map(() => null); this.hop = race.cars.map(() => 0); this.honk = race.cars.map(() => 0); this.jamOn = race.cars.map(() => 0); this.fallen = race.cars.map(() => 1);
      this.g.font = '800 19px Nunito'; this.tags = players.map((p) => ({ x: 0, y: -40, w: 44 + this.g.measureText(p.name).width, h: 27 })); this.chips = players.map((_, i) => i); this.boxPop = race.boxes.map(() => 1); this.key = '';
    }
    remove() { this.view.remove(); }
    sprite(g, fn, x, y, rot, size) { // drawn aside first, so the shadow belongs to the whole thing
      const k = this.k * size, c = canvas(400 * k, 400 * k), h = c.getContext('2d'); h.scale(k, k); h.translate(200, 200); h.rotate(rot); h.lineJoin = 'round'; fn(h, tools(h)); g.save(); g.shadowColor = 'rgba(38,18,8,.5)'; g.shadowBlur = 9 * this.k; g.shadowOffsetX = 5 * this.k; g.shadowOffsetY = 8 * this.k; g.drawImage(c, x - 200 * size, y - 200 * size, 400 * size, 400 * size); g.restore();
    }
    fit() {
      const ratio = Math.min(2, devicePixelRatio || 1), cw = this.stage.clientWidth, ch = this.stage.clientHeight, cap = Math.min(1, 2560 / (cw * ratio || 1)), w = Math.max(1, Math.round(cw * ratio * cap)), h = Math.max(1, Math.round(ch * ratio * cap)), key = w + 'x' + h; if (key === this.key) return; this.key = key;
      this.view.width = w; this.view.height = h; const k = (this.k = Math.min(w / W, h / H)); this.ox = (w - W * k) / 2; this.oy = (h - H * k) / 2;
      this.ground = canvas(w, h); const g = (this.gg = this.ground.getContext('2d', { alpha: false })); g.setTransform(k, 0, 0, k, this.ox, this.oy); const bridge = paint(g, this.track, (...a) => this.sprite(...a));
      this.over = null; if (bridge) { const b = this.track.bridge, a = T.point(this.track.main, b.a), e = T.point(this.track.main, b.b), x = Math.min(a.x, e.x) - 120, y = Math.min(a.y, e.y) - 40, bw = Math.abs(a.x - e.x) + 240, bh = Math.abs(a.y - e.y) + 80; const c = canvas(bw * k, bh * k), h2 = c.getContext('2d'); h2.scale(k, k); h2.translate(-x, -y); bridge(h2); this.over = { c, x, y, w: bw, h: bh }; }
      if (this.look.night) { // warm and dim, brightest around the candles; the cars stay bright
        const c = canvas(W / 4 + 200, H / 4 + 100), n = c.getContext('2d'); n.translate(100, 50); n.fillStyle = '#a08d9c'; n.fillRect(-100, -50, c.width, c.height); n.globalCompositeOperation = 'lighter'; const glow = (x, y, r, col) => { const q = n.createRadialGradient(x / 4, y / 4, 0, x / 4, y / 4, r / 4); q.addColorStop(0, col); q.addColorStop(1, '#00000000'); n.fillStyle = q; n.fillRect(-100, -50, c.width, c.height); }; for (const p of this.look.props) if (p[0] === 'candle') glow(p[1], p[2], 470, '#5f4a28'); glow(1720, 470, 800, '#4a3018'); 
        g.globalCompositeOperation = 'multiply'; g.drawImage(c, -400, -200, W + 800, H + 400); g.globalCompositeOperation = 'source-over'; const cat = this.look.props.find((p) => p[0] === 'cat'); if (cat) this.sprite(g, (h, ht) => PROPS.cat(h, ht), cat[1], cat[2], 0, 1.02);
      }
      this.beam = canvas(150 * k, 90 * k); { const b = this.beam.getContext('2d'); b.scale(k, k); const q = b.createRadialGradient(4, 45, 2, 4, 45, 140); q.addColorStop(0, 'rgba(255,232,170,.55)'); q.addColorStop(1, 'rgba(255,220,150,0)'); b.fillStyle = q; b.beginPath(); b.moveTo(2, 38); b.lineTo(148, 2); b.lineTo(148, 88); b.lineTo(2, 52); b.fill(); }
      this.carScale = Math.max(1, Math.ceil(k * 1.15 * 10) / 10); this.mark.fill(null);
    }

    /* ---------- crumbs, sparks and confetti ---------- */
    bit(x, y, vx, vy, life, r, color, more) { if (this.bits.length > 420) this.bits.shift(); this.bits.push({ x, y, vx, vy, life, full: life, r, color, drag: 3, ...more }); }
    burst(x, y, n, speed, colors, { life = 0.5, r = 4, ...more } = {}) { if (this.calm) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = speed * rand(0.3, 1); this.bit(x, y, Math.cos(a) * v, Math.sin(a) * v, life * rand(0.6, 1.2), r * rand(0.5, 1.2), colors[i % colors.length], more); } }
    pop(x, y, text, color = '#fff8ea', big = 26, life = 1.1) { if (!this.pops.some((p) => p.life > p.full - 0.35 && Math.abs(p.x - x) < 90 && Math.abs(p.y - y) < 36)) this.pops.push({ x, y, text, color, big, life, full: life }); }
    say(text, hex = '#f4b53f', life = 2.2, small = '') { this.banner = { text, hex, life, full: life, small }; }

    /** Something happened in the race. */
    event(e) {
      const c = e.car, hex = c && this.players[c.i].hex, { dust } = this.look;
      if (e.type === 'bump') this.burst(e.x, e.y, 5 + e.force / 25, 150, ['#fff8ea', '#ffd98c'], { r: 3.4, life: 0.35 });
      if (e.type === 'wall') this.burst(e.x, e.y, 3 + e.force / 30, 120, [dust, '#fff8ea'], { r: 3.4, life: 0.45 });
      if (e.type === 'pick') { this.burst(e.bx, e.by, 12, 190, ['#f4b53f', '#fff1d6', '#cf4030'], { r: 4.5, square: true, life: 0.6 }); this.pops.push({ x: e.bx, y: e.by - 16, item: e.item, life: 0.8, full: 0.8 }); }
      if (e.type === 'use' && (e.item === 'fizz' || e.item === 'windup')) this.burst(c.x, c.y, 16, 200, ['#ffe27a', '#fff8ea', hex], { life: 0.5 });
      if (e.type === 'use' && e.item === 'jam') this.burst(c.x - Math.cos(c.h) * 40, c.y - Math.sin(c.h) * 40, 10, 130, ['#b8233a', '#e25a6c'], { r: 5 });
      if (e.type === 'hit') { if (e.why === 'jam') { this.jamOn[c.i] = 5; this.burst(c.x, c.y, 16, 190, ['#b8233a', '#e25a6c'], { r: 5.5, life: 0.6 }); this.pop(c.x, c.y - 34, 'Splat!', '#ffb3bd'); } else { this.burst(c.x, c.y, 14, 210, ['#fff8ea', '#ffd98c', hex], { r: 4.5, life: 0.6 }); this.pop(c.x, c.y - 34, { pea: 'Boing!', train: 'Choo!', paw: 'Meow!' }[e.why], '#ffe9a8'); } }
      if (e.type === 'pop') { for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; this.bit(c.x + Math.cos(a) * 32, c.y + Math.sin(a) * 32, Math.cos(a) * 130, Math.sin(a) * 130, 0.4, 3.4, '#e8fbff'); } this.pop(c.x, c.y - 34, 'Pop!', '#d9f6ff'); }
      if (e.type === 'bounce') this.burst(e.x, e.y, 5, 100, ['#b9e07a', '#fff8ea'], { r: 3, life: 0.3 }); if (e.type === 'gone') this.burst(e.x, e.y, 9, 110, ['#8cc84b', '#c9ee82'], { r: 4 });
      if (e.type === 'duck') { this.burst(e.x, e.y, 6, 140, ['#a5dcec', '#ffffff'], { r: 4 }); this.pop(e.x, e.y - 30, 'Quack!', '#ffe27a', 24); }
      if (e.type === 'fall') this.pop(c.x, Math.min(H - 60, c.y - 40), 'Whoops!', '#fff8ea'); if (e.type === 'back') { this.fallen[c.i] = 0; this.burst(c.x, c.y, 12, 150, [dust, '#fff8ea'], { r: 5 }); }
      if (e.type === 'done') { this.burst(c.x, c.y, 30, 320, [hex, '#f4b53f', '#fff1d6'], { square: true, r: 6, life: 1.1 }); }
      if (e.type === 'honk') { this.honk[c.i] = 0.9; this.hop[c.i] = 0.35; }
    }

    /** Crumbs, marks and small movements. real is true time, dt is race time (slower in slow motion). */
    step(dt, real) {
      this.time += real; const { cars, boxes } = this.race;
      for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; const k = Math.exp(-b.drag * dt); b.vx *= k; b.vy *= k; b.life -= dt; } if (this.bits.some((b) => b.life <= 0)) this.bits = this.bits.filter((b) => b.life > 0);
      for (const p of this.pops) { p.life -= real; p.y -= 26 * real; } this.pops = this.pops.filter((p) => p.life > 0); if (this.banner && (this.banner.life -= real) <= 0) this.banner = null; if (this.photo && (this.photo.life -= real) <= 0) this.photo = null; this.flash = Math.max(0, this.flash - real * 2.4);
      boxes.forEach((b, i) => { this.boxPop[i] = b.rest > 0 ? 0 : Math.min(1, this.boxPop[i] + real * 4); });
      cars.forEach((c, i) => {
        this.hop[i] = Math.max(0, this.hop[i] - real); this.honk[i] = Math.max(0, this.honk[i] - real); this.jamOn[i] = Math.max(0, this.jamOn[i] - dt); this.fallen[i] = Math.min(1, this.fallen[i] + real * 3); if (c.fall > 0 || !dt) { this.mark[i] = null; return; }
        const bx = c.x - Math.cos(c.h) * 17, by = c.y - Math.sin(c.h) * 17, slide = Math.abs(c.slip), loud = slide > 52 || c.spin > 0, land = c.ground, chance = (n) => Math.random() < n * dt * 60 * (this.calm ? 0.3 : 1), side = Math.sign(c.slip) || 1;
        if ((loud || land === 'sugar' || land === 'foam') && !c.lvl) this.skid(c, i, bx, by, land === 'sugar' ? 'rgba(150,120,90,.3)' : land === 'foam' ? 'rgba(120,165,180,.35)' : null, slide); else this.mark[i] = null;
        const kick = (color, r, life, n = 1) => { for (let q = 0; q < n; q++) this.bit(bx + rand(-8, 8), by + rand(-8, 8), -c.vx * 0.12 - Math.sin(c.h) * side * rand(-20, 90) + rand(-40, 40), -c.vy * 0.12 + Math.cos(c.h) * side * rand(-20, 90) + rand(-40, 40), life, r, color); };
        if (land === 'sugar' && c.speed > 40) { if (chance(0.9)) kick(Math.random() < 0.6 ? '#ffffff' : '#e8dcc6', rand(2, 4.4), 0.5, 2); } else if ((land === 'wet' || land === 'foam') && c.speed > 40) { if (chance(0.55)) kick(land === 'foam' ? '#ffffff' : '#c9f0fa', rand(2.4, 5), 0.45); } else if (land === 'ink' && c.speed > 40) { if (chance(0.3)) kick('#35568c', rand(2, 4), 0.4); } else if (land === 'rug') { if (chance(0.16)) kick('#f0aebb', rand(2, 4), 0.5); }
        else if (loud && chance(0.35)) kick(this.look.dust, rand(3, 6), 0.4);
        if ((c.boost > 0 || c.wind > 0) && chance(0.9)) this.bit(bx, by, -c.vx * 0.3 + rand(-40, 40), -c.vy * 0.3 + rand(-40, 40), 0.45, rand(4, 8), ['#ffe27a', '#ff9a4d', '#fff8ea'][Math.floor(Math.random() * 3)]);
        if (c.slow > 0 && chance(0.4)) kick('#b8233a', rand(3, 5), 0.5); if (c.done && c.speed > 40 && chance(0.16)) this.bit(c.x, c.y, rand(-90, 90), rand(-90, 90), 0.9, 5, [this.players[i].hex, '#f4b53f', '#fff1d6'][Math.floor(Math.random() * 3)], { square: true });
      });
    }
    skid(c, i, x, y, color, slide) { const sx = -Math.sin(c.h) * 10, sy = Math.cos(c.h) * 10, now = [x + sx, y + sy, x - sx, y - sy], last = this.mark[i]; if (last && Math.hypot(last[0] - now[0], last[1] - now[1]) < 40) { const g = this.gg; g.lineCap = 'round'; g.strokeStyle = color || this.look.mark; g.globalAlpha = color ? 1 : clamp(slide / 520, 0.05, 0.2); g.lineWidth = 5; g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(now[0], now[1]); g.moveTo(last[2], last[3]); g.lineTo(now[2], now[3]); g.stroke(); g.globalAlpha = 1; } this.mark[i] = now; }

    /* ---------- one picture ---------- */
    draw(part = 1, { order = null, counting = false, left = 0, laps = 3, finds = 0, still = false } = {}) {
      this.fit(); const { g, t, race, k } = this, { cars } = race, at = (this.at = cars.map((c) => ({ x: lerp(c.px, c.x, part), y: lerp(c.py, c.y, part), h: turn(c.ph, c.h, part) })));
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(this.ground, 0, 0); g.setTransform(k, 0, 0, k, this.ox, this.oy); g.lineJoin = 'round';
      if (this.look.night) this.lamps(g);
      if (counting || finds) this.guide(g);
      for (const j of race.jams) this.jam(g, t, j);
      race.boxes.forEach((b, i) => this.matchbox(g, t, b, i));
      for (const m of race.movers) if (m.kind !== 'paw' && !(m.hop > 0)) this.mover(g, t, m, part);
      for (const p of race.peas) if (!p.lvl) this.pea(g, t, p, part);
      const high = cars.filter((c) => c.lvl), low = cars.filter((c) => !c.lvl); if (this.look.night) { g.globalCompositeOperation = 'lighter'; for (const c of low) if (!c.fall) { const a = at[c.i]; g.save(); g.translate(a.x, a.y); g.rotate(a.h); g.drawImage(this.beam, 18, -45, 150, 90); g.restore(); } g.globalCompositeOperation = 'source-over'; }
      const big = counting || finds > 0, over = this.over, tucked = (c) => over && (c.lvl || (at[c.i].x > over.x + 100 && at[c.i].x < over.x + over.w - 100 && at[c.i].y > over.y + 40 && at[c.i].y < over.y + over.h - 40)); this.place(cars, at, big); this.names(g, low.filter((c) => !tucked(c)), at, big);
      for (const c of low) this.car(g, t, c, at[c.i]);
      for (const m of race.movers) if (m.kind === 'paw' || m.hop > 0) this.mover(g, t, m, part);
      if (this.over) { const o = this.over; g.drawImage(o.c, o.x, o.y, o.w, o.h); for (const p of race.peas) if (p.lvl) this.pea(g, t, p, part); this.names(g, cars.filter(tucked), at, big); for (const c of high) this.car(g, t, c, at[c.i]); }
      for (const b of this.bits) { const a = b.life / b.full; g.globalAlpha = Math.min(1, a * 1.8); g.fillStyle = b.color; if (b.square) { g.save(); g.translate(b.x, b.y); g.rotate(b.life * 9 + b.r); g.fillRect(-b.r, -b.r * 0.6, b.r * 2, b.r * 1.2); g.restore(); } else { g.beginPath(); g.arc(b.x, b.y, b.r * (0.4 + 0.6 * a), 0, TAU); g.fill(); } } g.globalAlpha = 1;
      if (this.close > 0) { const q = g.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 1000); q.addColorStop(0, 'rgba(20,10,6,0)'); q.addColorStop(1, 'rgba(20,10,6,.62)'); g.globalAlpha = this.close; g.fillStyle = q; g.fillRect(-500, -300, W + 1000, H + 600); g.globalAlpha = 1; }
      for (const p of this.pops) { g.globalAlpha = Math.min(1, p.life * 3); if (p.item) { g.save(); g.translate(p.x, p.y); t.circle(0, 0, 18).fill('#fff8ea'); g.scale(0.85, 0.85); ITEM[p.item](g, t); g.restore(); } else this.text(g, p.text, p.x, p.y, p.big * (1 + Math.max(0, p.life - p.full + 0.15) * 2), p.color); } g.globalAlpha = 1;
      if (order) this.strip(g, t, order, left, laps); if (this.photo) this.polaroid(g); if (this.banner && !still) this.say_(g);
      if (this.flash > 0) { g.globalAlpha = this.flash * 0.45; g.fillStyle = '#fff6df'; g.fillRect(-500, -300, W + 1000, H + 600); g.globalAlpha = 1; }
    }
    text(g, text, x, y, size, color = '#fff8ea', align = 'center') { g.font = `${size}px Caprasimo`; g.textAlign = align; g.lineJoin = 'round'; g.strokeStyle = '#2b170ee6'; g.lineWidth = size * 0.24; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y); }
    /** Arrows run around the track before the start, so nobody has to ask which way. */
    guide(g) { const { main } = this.track, n = Math.round(main.length / 150), move = (this.time * 210) % 150; g.fillStyle = '#ffffff'; for (let i = 0; i < n; i++) { const s = i * 150 + move; if (this.track.onBridge(s)) continue; const q = T.point(main, s), a = Math.atan2(q.ty, q.tx); g.globalAlpha = 1; g.fillStyle = '#352018'; chevron(g, q.x, q.y, a, 1.08); g.fillStyle = '#ffcb52'; chevron(g, q.x, q.y, a, 0.8); } g.globalAlpha = 1; }
    lamps(g) { const colors = this.look.border.lights; g.globalCompositeOperation = 'lighter'; if (!this.bulbs) { this.bulbs = []; const { main, half } = this.track; for (const side of [1, -1]) for (let s = 40; s < main.length; s += 118) { const q = T.point(main, s, (half + 8) * side); if (this.track.cut && T.project(this.track.cut.main, q.x, q.y, this.track.cut.main.length / 2, 999).dist < this.track.cut.half + 14) continue; this.bulbs.push([q.x, q.y, colors[this.bulbs.length % colors.length]]); } } this.bulbs.forEach(([x, y, c], i) => { const on = 0.62 + 0.38 * Math.sin(this.time * 1.7 + i * 1.9); g.fillStyle = c; g.globalAlpha = 0.16 * on; g.beginPath(); g.arc(x, y, 15, 0, TAU); g.fill(); g.globalAlpha = 0.9 * on; g.beginPath(); g.arc(x, y, 4.2, 0, TAU); g.fill(); }); const f = this.time; for (const p of this.look.props) if (p[0] === 'candle') { const r = 60 + Math.sin(f * 9 + p[1]) * 4, q = g.createRadialGradient(p[1], p[2], 2, p[1], p[2], r); q.addColorStop(0, 'rgba(255,214,120,.95)'); q.addColorStop(0.2, 'rgba(255,170,70,.45)'); q.addColorStop(1, 'rgba(255,150,60,0)'); g.globalAlpha = 1; g.fillStyle = q; g.fillRect(p[1] - r, p[2] - r, r * 2, r * 2); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }

    jam(g, t, j) { const s = Math.min(1, j.age * 6) * (j.left > 1 ? 1 : 0.78) * (j.age > 20 ? (22 - j.age) / 2 : 1); g.save(); g.translate(j.x, j.y); g.rotate(j.id * 2.4); g.scale(s, s); t.shape('M-28 2C-32 -16 -14 -26 -2 -21C10 -31 30 -20 26 -5C36 6 24 24 10 19C2 29 -22 26 -28 2Z', '#8f1a2e'); t.shape('M-24 1C-27 -13 -12 -22 -2 -17C9 -26 26 -17 22 -4C30 5 20 20 9 15C1 24 -19 21 -24 1Z', '#cf2f49'); g.globalAlpha = 0.7; t.oval(-8, -9, 7, 3.4, -0.6).fill('#ff9dab'); t.oval(10, -10, 4, 2, 0.5).fill('#ff9dab'); g.globalAlpha = 1; for (const [x, y] of [[-10, 6], [6, 4], [14, -2], [0, -8]]) t.oval(x, y, 1.8, 1.2, x).fill('#ffe1a0'); g.restore(); }
    matchbox(g, t, b, i) { const p = this.boxPop[i]; if (p <= 0) return; const wob = Math.sin(this.time * 3 + i * 1.3), s = 1.12 * p * (1 + 0.05 * wob); g.save(); g.translate(b.x, b.y); g.fillStyle = '#2a160c44'; g.beginPath(); g.ellipse(3, 7, 13 * s, 10 * s, 0, 0, TAU); g.fill(); g.rotate(wob * 0.14); g.scale(s, s); t.box(-12, -11, 24, 22, 4).fill('#fff8ea'); t.box(-10, -9, 20, 18, 3).fill('#f4b53f'); t.box(-10, -9, 20, 4, 2).fill('#ffd98c'); g.fillStyle = '#7a2320'; g.font = '19px Caprasimo'; g.textAlign = 'center'; g.fillText('?', 0, 7); g.restore(); }
    pea(g, t, p, part) { const x = lerp(p.px, p.x, part), y = lerp(p.py, p.y, part), up = Math.abs(Math.sin(p.hop * 9)) * 13; g.fillStyle = '#2a160c55'; g.beginPath(); g.ellipse(x + 3, y + 5, 10, 7, 0, 0, TAU); g.fill(); t.circle(x, y - up, 12.5).fill('#fff8ea'); t.circle(x, y - up, 10.8).fill(t.rad(x - 4, y - up - 4, 1, 13, '#d4f58f', '#66a52d')); }
    mover(g, t, m, part) {
      const x = lerp(m.px, m.x, part), y = lerp(m.py, m.y, part); g.save(); g.translate(x, y);
      if (m.kind === 'duck') { const face = m.vx >= 0 ? 1 : -1, up = Math.sin(m.hop * Math.PI); g.fillStyle = '#2c526455'; g.beginPath(); g.ellipse(4 + up * 14, 8 + up * 22, 27, 23, 0, 0, TAU); g.fill(); g.translate(0, -up * 22); g.scale(face * (1 + up * 0.35), 1 + up * 0.35); g.rotate(Math.sin(this.time * 5) * 0.09); t.shape('M-30 -4L-16 -9V9Z', '#eeb21f'); t.oval(-3, 0, 24, 20).fill('#ffd23c'); t.oval(-6, 0, 15, 11).fill('#ffe27a'); t.circle(12, 0, 14).fill('#ffd23c'); t.oval(27, 0, 8, 6.5).fill('#f08a2c'); t.circle(16, -7, 2.8).fill('#352018'); t.circle(16, 7, 2.8).fill('#352018'); }
      if (m.kind === 'train') { g.fillStyle = '#2a160c55'; g.beginPath(); g.roundRect(-18, -10, 42, 28, 6); g.fill(); g.rotate(m.h); if (m.wagon === 0) { t.box(-22, -13, 44, 26, 7).fill('#cf4030'); t.box(-20, -10, 17, 20, 4).fill('#2f72b3'); t.box(-16, -7, 9, 14, 3).fill('#fff1d6'); t.circle(12, 0, 6.5).fill('#352018'); t.circle(12, 0, 3.4).fill('#6b6064'); g.fillStyle = '#f4b53f'; g.fillRect(20, -8, 5, 16); if (Math.random() < 0.12) this.bit(x + Math.cos(m.h) * 12, y + Math.sin(m.h) * 12, rand(-14, 14), rand(-40, -20), 1, 7, '#ffffffaa', { drag: 0.6 }); } else { t.box(-19, -12, 38, 24, 5).fill(m.wagon === 1 ? '#3f8f4f' : '#eeae25'); t.box(-14, -8, 28, 16, 3).fill('#352018aa'); for (const [a, b, c] of [[-7, -2, '#e97fa9'], [2, 3, '#2fb0ab'], [8, -3, '#fff1d6']]) t.circle(a, b, 5).fill(c); } }
      g.restore();
      if (m.kind === 'paw') { const { paw } = this.track, dx = x - paw.x, dy = y - paw.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l; if (m.warn > 0 && m.warn < 1 && !m.live && m.out > 0) { g.globalAlpha = 0.2 + 0.2 * Math.sin(this.time * 22); g.strokeStyle = '#ffe27a'; g.lineWidth = 7; g.setLineDash([12, 12]); g.beginPath(); g.arc(paw.x, paw.y, paw.reach, Math.min(paw.from, paw.to), Math.max(paw.from, paw.to)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
        g.lineCap = 'round'; g.strokeStyle = '#2a160c44'; g.lineWidth = 34; g.beginPath(); g.moveTo(paw.x + 26 + 4, paw.y + 8); g.lineTo(x + 4, y + 8); g.stroke(); g.strokeStyle = '#d9853b'; g.lineWidth = 32; g.beginPath(); g.moveTo(paw.x + 26, paw.y); g.lineTo(x, y); g.stroke(); g.lineCap = 'butt'; g.strokeStyle = '#b5652a'; g.lineWidth = 27; for (const f of [0.35, 0.55]) if (l > 60) { g.beginPath(); g.moveTo(paw.x + dx * f, paw.y + dy * f); g.lineTo(paw.x + dx * f + ux * 7, paw.y + dy * f + uy * 7); g.stroke(); } g.save(); g.translate(x, y); g.rotate(Math.atan2(dy, dx)); t.circle(0, 0, 23).fill('#fff1d6'); for (const b of [-13, 0, 13]) t.circle(15, b, 8.6).fill('#fff1d6'); g.strokeStyle = '#d9b98f'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(12, -6.5); g.lineTo(23, -6.5); g.moveTo(12, 6.5); g.lineTo(23, 6.5); g.stroke(); g.restore(); }
    }
    car(g, t, c, a) {
      const p = this.players[c.i], i = c.i, spin = c.spin > 0 ? (0.72 - c.spin) * 17.5 : 0, fall = c.fall > 0 ? c.fall / 0.55 : 1, up = (c.lvl ? 1.05 : 1) + Math.sin(clamp(this.hop[i] / 0.35, 0, 1) * Math.PI) * 0.22 + (1 - this.fallen[i]) * 0.5, s = 1.1 * up * (0.25 + 0.75 * fall), h = a.h + spin, lift = (up - 1) * 60 + (c.lvl ? 2 : 0);
      g.globalAlpha = (c.done ? 0.75 : 1) * (c.ghost > 0 && !this.calm ? 0.6 + 0.3 * Math.sin(this.time * 24) : 1) * Math.min(1, fall * 2);
      g.save(); g.translate(a.x + 3 + lift * 0.4, a.y + 6 + lift); g.rotate(h); g.fillStyle = 'rgba(38,18,8,.42)'; g.beginPath(); g.roundRect(-27 * s / up, -16 * s / up, 54 * s / up, 32 * s / up, 9); g.fill(); g.restore();
      if (this.honk[i] > 0) { const q = 1 - this.honk[i] / 0.9; g.globalAlpha = 1 - q; g.strokeStyle = p.hex; for (const w of [0, 0.25]) { const r = 34 + (q + w) * 70; g.lineWidth = 9; g.strokeStyle = '#fff8ea'; t.circle(a.x, a.y, r); g.stroke(); g.lineWidth = 5; g.strokeStyle = p.hex; t.circle(a.x, a.y, r); g.stroke(); } g.globalAlpha = 1; }
      g.save(); g.translate(a.x, a.y); drawCar(g, p.color, h, this.carScale, { size: s });
      if (this.jamOn[i] > 0) { g.save(); g.rotate(h); g.globalAlpha *= Math.min(1, this.jamOn[i]); t.shape('M-22 -8C-20 -16 -10 -13 -8 -10C-4 -16 6 -14 4 -7C10 -4 6 4 0 2C-4 8 -14 6 -14 0C-22 2 -25 -3 -22 -8Z', '#cf2f49'); t.oval(-13, -8, 4, 2, 0.3).fill('#ff9dab'); g.restore(); }
      if (c.wind > 0) { g.save(); g.rotate(h); g.translate(-30, 0); g.scale(1, Math.cos(this.time * 16)); t.oval(-4, -8, 6, 7).line('#f4b53f', 4); t.oval(-4, 8, 6, 7).line('#f4b53f', 4); g.fillStyle = '#f4b53f'; g.fillRect(-2, -2, 9, 4); g.restore(); }
      if (c.bubble > 0) { const r = 37 + Math.sin(this.time * 5) * 1.6; g.globalAlpha = c.bubble < 1.5 ? 0.4 + 0.5 * Math.abs(Math.sin(this.time * 9)) : 1; t.circle(0, 0, r).fill('rgba(200,240,255,.26)'); t.circle(0, 0, r).line('rgba(255,255,255,.9)', 3); t.oval(-13, -17, 9, 5, -0.7).fill('rgba(255,255,255,.85)'); }
      if (c.spin > 0) for (let n = 0; n < 3; n++) { const q = this.time * 7 + (n * TAU) / 3; this.star(g, Math.cos(q) * 30, Math.sin(q) * 13 - 20, 6.5); }
      g.restore(); g.globalAlpha = 1;
      if (c.wrong > 0.35 && !c.done && !c.fall) { const q = T.point(c.path === 'cut' ? this.track.cut.main : this.track.main, c.path === 'cut' ? c.t : c.s); g.fillStyle = '#cf4030'; g.save(); g.translate(a.x + q.tx * 52, a.y + q.ty * 52); chevron(g, 0, 0, Math.atan2(q.ty, q.tx), 0.95 + Math.sin(this.time * 12) * 0.1); g.restore(); }
    }
    star(g, x, y, r) { g.fillStyle = '#ffe27a'; g.strokeStyle = '#8a5a1a'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.stroke(); g.fill(); }

    /** Name tags float above their cars and make room for each other. */
    place(cars, at, big) {
      const show = cars.filter((c) => !c.fall), { tags } = this, scale = big ? 1.22 : 1;
      if (!this.race.t) { // on the grid: two neat rows beside the road, on the side of the room
        const line = show.slice().sort((a, b) => at[a.i].x - at[b.i].x), mid = line.reduce((s, c) => s + at[c.i].x, 0) / line.length, y = at[0].y < H / 2 ? 1 : -1, road = T.point(this.track.main, 0).y, rows = line.length > 3 ? 2 : 1;
        for (let r = 0; r < rows; r++) { const row = line.filter((_, k) => k % rows === r), wide = row.reduce((s, c) => s + tags[c.i].w * scale + 12, -12); let x = clamp(mid - wide / 2, 12, W - wide - 12); for (const c of row) { const n = tags[c.i], w = n.w * scale; n.x = x + w / 2 - at[c.i].x; n.y = road + y * (98 + r * 42) - at[c.i].y; x += w + 12; } }
        return;
      }
      for (const c of show) { const n = tags[c.i]; n.tx = n.x * 0.9; n.ty = n.y * 0.9 - 4.4 * (big ? 1.18 : 1); }
      for (let pass = 0; pass < 6; pass++) for (let i = 0; i < show.length; i++) for (let j = 0; j < show.length; j++) {
        const a = show[i], n = tags[a.i], ax = at[a.i].x + n.tx, ay = at[a.i].y + n.ty, b = show[j], m = tags[b.i], cx = at[b.i].x, cy = at[b.i].y;
        if (j > i) { const bx = cx + m.tx, by = cy + m.ty, ox = ((n.w + m.w) / 2) * scale + 4 - Math.abs(ax - bx), oy = 31 * scale - Math.abs(ay - by); if (ox > 0 && oy > 0) { if (oy < ox) { const s = ay < by || (ay === by && i < j) ? -1 : 1; n.ty += (s * oy) / 2; m.ty -= (s * oy) / 2; } else { const s = ax < bx ? -1 : 1; n.tx += (s * ox) / 2; m.tx -= (s * ox) / 2; } } }
        const ox = (n.w / 2) * scale + 24 - Math.abs(ax - cx), oy = 13.5 * scale + 24 - Math.abs(ay - cy); if (ox > 0 && oy > 0) { if (ox < oy * 0.8 && i !== j) n.tx += (ax < cx ? -1 : 1) * ox * 0.5; else n.ty += (ay <= cy ? -1 : 1) * oy * 0.5; } // beside the cars, not under them
      }
      for (const c of show) { const n = tags[c.i], k = 0.2; n.x += (clamp(n.tx, -130, 130) - n.x) * k; n.y += (clamp(n.ty, -120, 110) - n.y) * k; }
    }
    names(g, show, at, big) {
      const { tags } = this, scale = big ? 1.22 : 1; show = show.filter((c) => !c.fall);
      for (const c of show) { const n = tags[c.i], p = this.players[c.i], w = n.w * scale, h = 27 * scale, x = clamp(at[c.i].x + n.x, w / 2 + 4, W - w / 2 - 4), y = clamp(at[c.i].y + n.y, TOP + h / 2 + 6, H - h / 2 - 4), far = Math.hypot(x - at[c.i].x, y - at[c.i].y);
        g.globalAlpha = c.done ? 0.7 : 1; if (far > 50) { g.lineCap = 'round'; g.strokeStyle = '#fff8ea'; g.lineWidth = 5.5; g.beginPath(); g.moveTo(x, y); g.lineTo(at[c.i].x, at[c.i].y); g.stroke(); g.strokeStyle = p.hex; g.lineWidth = 2.8; g.stroke(); }
        g.fillStyle = '#fff8ea'; g.beginPath(); g.roundRect(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, h / 2 + 2); g.fill(); g.fillStyle = p.hex; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fill(); const dark = p.color === 'yellow' || p.color === 'pink' || p.color === 'teal' ? '#2b170e' : '#fff';
        g.save(); g.translate(x - w / 2 + 7 * scale, y - 8.5 * scale); g.scale(0.71 * scale, 0.71 * scale); g.fillStyle = dark; g.fill((this.syms = this.syms || {})[p.color] || (this.syms[p.color] = new Path2D(Cozy.COLORS[p.color].symbol))); g.restore();
        g.font = `800 ${19 * scale}px Nunito`; g.textAlign = 'left'; g.fillStyle = dark; g.fillText(p.name, x - w / 2 + 28 * scale, y + 6.6 * scale); }
      g.globalAlpha = 1;
    }
    /** The strip on top: lap, and everybody in the order of the race. */
    strip(g, t, order, left, laps) {
      const n = order.length, x0 = 236, each = Math.min(230, (W - x0 - 10) / n), lead = order[0]; g.fillStyle = 'rgba(28,16,11,.82)'; g.fillRect(-this.ox / this.k - 2, -this.oy / this.k - 2, W + (this.ox / this.k + 2) * 2, TOP + this.oy / this.k); g.fillStyle = '#f4b53f'; g.fillRect(-this.ox / this.k - 2, TOP - 3, W + (this.ox / this.k + 2) * 2, 3);
      const late = this.race.first > 0 && !this.race.over; this.text(g, late ? `${Math.max(0, Math.ceil(left))}` : `Lap ${lead.lap}/${laps}`, 20, 40, late ? 36 : 33, late ? '#ffb09a' : '#fff1d6', 'left'); g.font = '800 17px Nunito'; g.textAlign = 'left'; g.fillStyle = '#f0d3a4'; g.fillText(late ? 'seconds left' : this.track.name, 21, 62);
      order.forEach((c, place) => {
        const i = c.i, p = this.players[i]; this.chips[i] += (place - this.chips[i]) * 0.16; const x = x0 + this.chips[i] * each; g.fillStyle = c.human ? 'rgba(255,241,214,.2)' : 'rgba(255,241,214,.09)'; g.beginPath(); g.roundRect(x, 9, each - 7, 54, 13); g.fill(); if (place === 0) { g.strokeStyle = '#f4b53f'; g.lineWidth = 3; g.stroke(); }
        g.fillStyle = '#fff1d6'; g.font = '30px Caprasimo'; g.textAlign = 'center'; g.fillText(place + 1, x + 19, 47); g.fillStyle = '#fff8ea'; t.circle(x + 53, 36, 19).fill('#fff8ea'); t.circle(x + 53, 36, 16.5).fill(p.hex); g.save(); g.translate(x + 53 - 10.8, 36 - 10.8); g.scale(0.9, 0.9); g.fillStyle = '#fff'; g.fill((this.syms = this.syms || {})[p.color] || (this.syms[p.color] = new Path2D(Cozy.COLORS[p.color].symbol))); g.restore();
        g.textAlign = 'left'; g.fillStyle = '#fff1d6'; const wide = this.tags[i].w - 44; g.font = `800 ${Math.max(13, Math.min(20, (19 * (each - 90)) / wide))}px Nunito`; g.fillText(p.name, x + 77, 34);
        if (c.done) { g.fillStyle = '#ffd98c'; g.font = '800 16px Nunito'; g.fillText('Home!', x + 77, 54); } else if (c.item) { g.save(); g.translate(x + 87, 50); g.scale(0.62, 0.62); ITEM[c.item](g, t); g.restore(); } else { g.fillStyle = '#f0d3a499'; g.font = '700 15px Nunito'; g.fillText(p.away ? 'Autopilot' : `Lap ${c.lap}`, x + 77, 54); }
      });
    }
    say_(g) { const b = this.banner, a = b.full - b.life, k = Math.min(1, a * 5), s = k < 1 ? 0.6 + 0.5 * k : 1 + 0.1 * Math.max(0, 1 - (a - 0.2) * 6), out = Math.min(1, b.life * 4); g.save(); g.globalAlpha = Math.min(k, out); g.translate(W / 2, 176); g.scale(s, s); g.font = '66px Caprasimo'; g.textAlign = 'center'; const w = Math.max(g.measureText(b.text).width, 200) + 90, h = b.small ? 128 : 98; g.fillStyle = '#2a160c66'; g.beginPath(); g.roundRect(-w / 2 + 4, -58 + 9, w, h, 26); g.fill(); g.fillStyle = '#fff1d6'; g.beginPath(); g.roundRect(-w / 2, -58, w, h, 26); g.fill(); g.strokeStyle = b.hex; g.lineWidth = 7; g.beginPath(); g.roundRect(-w / 2 + 8, -50, w - 16, h - 16, 19); g.stroke(); g.fillStyle = '#352018'; g.fillText(b.text, 0, 14); if (b.small) { g.font = '800 25px Nunito'; g.fillStyle = '#6d4c39'; g.fillText(b.small, 0, 49); } g.restore(); }

    /** The moment the winner crosses the line becomes a small photo. */
    snap(title) { const q = T.point(this.track.main, -14), w = 250, h = 170, k = this.k, c = canvas(w * k * 1.5, h * k * 1.5), x = clamp(q.x - w / 2, 0, W - w), y = clamp(q.y - h / 2, TOP, H - h); c.getContext('2d').drawImage(this.view, this.ox + x * k, this.oy + y * k, w * k, h * k, 0, 0, c.width, c.height); this.photo = { c, title, life: 5.2, full: 5.2 }; this.flash = this.calm ? 0.25 : 1; }
    polaroid(g) { const p = this.photo, a = p.full - p.life, k = Math.min(1, a * 3.2), e = 1 - (1 - k) ** 3, [x, y] = this.look.photo; g.save(); g.globalAlpha = Math.min(1, p.life * 3); g.translate(x, y + (1 - e) * 60); g.rotate(-0.07 + (1 - e) * 0.3); g.scale(1.1, 1.1); g.fillStyle = '#2a160c66'; g.fillRect(-131, -96, 272, 226); g.fillStyle = '#fffaf0'; g.fillRect(-138, -106, 276, 226); g.drawImage(p.c, -125, -94, 250, 170); g.fillStyle = '#352018'; g.font = '25px Caprasimo'; g.textAlign = 'center'; g.fillText(p.title, 0, 106); g.restore(); }
  }
  root.Scene = Scene; root.ITEM_ART = ITEM;
})(window);
