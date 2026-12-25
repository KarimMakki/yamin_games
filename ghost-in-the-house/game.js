/* Ghost in the House on the TV. Everything drawn or heard during a round comes from Rules.publicView: this file reads the real state only to
   send the phones their own secrets, and for the replay once a round is over. */
(() => {
  'use strict';
  const { el } = Cozy, R = GhostRules, A = GhostArt, S = GhostSound, { sin, cos, min, max, PI, hypot } = Math, FONT = 'Nunito,system-ui,sans-serif', TITLE = 'Caprasimo,Georgia,serif';
  const VW = 1600, VH = 900, K = 1.04, OX = 176, OY = 40; // the picture is 1600 by 900 and holds the house a little to the right of the ghost's sign
  const HELPERS = [{ name: 'Granny', hex: '#a78fb8', look: 0 }, { name: 'Grandpa', hex: '#8f9f84', look: 1 }], LEAST = 3;
  const and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`), clock = (s) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;

  /* ---------- the picture ---------- */
  const makeView = (stage) => {
    const canvas = el('canvas', { class: 'night', role: 'img', 'aria-label': 'The dark house from above' }), g = canvas.getContext('2d'), dark = document.createElement('canvas'), d = dark.getContext('2d'); let still = null, sizeOf = '';
    const v = { canvas, g, time: 0, notes: [], k: 1 };
    const fit = () => {
      const ratio = min(devicePixelRatio, 2, 1920 / (canvas.clientWidth || 1920)), w = Math.round(canvas.clientWidth * max(ratio, 1)), h = Math.round(canvas.clientHeight * max(ratio, 1)); if (!w || !h) return false;
      if (sizeOf !== w + 'x' + h) {
        sizeOf = w + 'x' + h; canvas.width = w; canvas.height = h; v.k = min(w / VW, h / VH); v.ox = (w - VW * v.k) / 2; v.oy = (h - VH * v.k) / 2; dark.width = Math.ceil(w / 3); dark.height = Math.ceil(h / 3);
        still = document.createElement('canvas'); still.width = w; still.height = h; const s = still.getContext('2d'); outside(s, w, h); s.setTransform(v.k, 0, 0, v.k, v.ox, v.oy); s.translate(OX, OY); s.scale(K, K); A.house(s);
      }
      return true;
    };
    const outside = (s, w, h) => {
      const sky = s.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#27345f'); sky.addColorStop(1, '#1c2a42'); s.fillStyle = sky; s.fillRect(0, 0, w, h); const random = Cozy.rng(7); s.setTransform(v.k, 0, 0, v.k, v.ox, v.oy);
      const x0 = -v.ox / v.k, x1 = (w - v.ox) / v.k, y0 = -v.oy / v.k, y1 = (h - v.oy) / v.k; s.strokeStyle = 'rgba(110,150,140,.28)'; s.lineWidth = 3; s.lineCap = 'round'; s.beginPath(); for (let i = 0; i < 260; i++) { const x = x0 + random() * (x1 - x0), y = y0 + random() * (y1 - y0); s.moveTo(x, y); s.lineTo(x - 4, y - 9); s.moveTo(x, y); s.lineTo(x + 4, y - 8); } s.stroke();
      for (let i = 0; i < 26; i++) { const x = x0 + random() * (x1 - x0), y = y0 + random() * (y1 - y0); for (let k = 0; k < 5; k++) A.dot(s, x + cos(k * 1.257) * 4, y + sin(k * 1.257) * 4, 3, 'rgba(236,220,240,.3)'); }
      s.fillStyle = 'rgba(8,12,30,.35)'; s.beginPath(); s.roundRect(OX - 14, OY - 8, R.W * K + 40, R.H * K + 36, 22); s.fill();
    };
    /** From house units to the picture. */
    const inHouse = (c, k = v.k, ox = v.ox, oy = v.oy) => { c.setTransform(k * K, 0, 0, k * K, ox + OX * k, oy + OY * k); };
    const inPicture = () => g.setTransform(v.k, 0, 0, v.k, v.ox, v.oy);
    v.inHouse = () => inHouse(g); v.inPicture = inPicture;
    const text = (t, x, y, size, color = '#fff1d6', align = 'left', font = FONT, weight = 800) => { g.font = `${font === TITLE ? 400 : weight} ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(t, x, y); }; v.text = text;
    /** Text that is never wider than w. */
    const fitText = (t, x, y, size, w, ...rest) => { g.font = `800 ${size}px ${FONT}`; const wide = g.measureText(t).width; text(t, x, y, wide > w ? (size * w) / wide : size, ...rest); }; v.fitText = fitText;
    const cone = (c, h, half, far) => { c.beginPath(); c.moveTo(h.x, h.y); const n = 22; for (let i = 0; i <= n; i++) { const a = h.dir + half * ((2 * i) / n - 1), dx = cos(a) * far, dy = sin(a) * far, t = min(1, R.reach(h.x, h.y, dx, dy) + 9 / far, dx > 0 ? (R.W - h.x) / dx : dx < 0 ? -h.x / dx : 1, dy > 0 ? (R.H - h.y) / dy : dy < 0 ? -h.y / dy : 1); c.lineTo(h.x + dx * t, h.y + dy * t); } c.closePath(); };
    const hole = (x, y, r, a) => { const f = d.createRadialGradient(x, y, r * 0.15, x, y, r); f.addColorStop(0, `rgba(0,0,0,${a})`); f.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = f; d.fillRect(x - r, y - r, 2 * r, 2 * r); };
    const glowAt = (x, y, r, c, a) => { const f = g.createRadialGradient(x, y, r * 0.1, x, y, r); f.addColorStop(0, c); f.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; };
    /**
     * The house at one moment. pub is what everybody may know, team says who the hunters are, ghost is the ghost's player.
     * lamp: 0 is a dark house, 1 has all its lights on.
     */
    v.scene = (pub, team, who, lamp = 0) => {
      if (!fit()) return false; const t = v.time; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(still, 0, 0);
      inHouse(g); A.lamps(g, t); pub.things.forEach((o, i) => A.thing(g, i, { ...o, t }));
      /* the dark, with holes where light falls */
      d.setTransform(1, 0, 0, 1, 0, 0); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, dark.width, dark.height); inHouse(d, v.k / 3, v.ox / 3, v.oy / 3); d.fillStyle = `rgba(17,20,52,${0.8 * (1 - lamp * 0.92)})`; d.fillRect(-4, -4, R.W + 8, R.H + 8); d.globalCompositeOperation = 'destination-out';
      A.LAMPS.forEach(([x, y, k], i) => hole(x, y, 62 * k * (1 + 0.04 * sin(t * 4 + i * 2)), 0.62));
      for (const h of pub.hunters) { hole(h.x, h.y, 58, 0.5); if (h.light) for (const [half, a] of [[1.12, 0.45], [0.9, 0.95]]) { const far = R.LIGHT.range * 1.02, f = d.createRadialGradient(h.x, h.y, 10, h.x, h.y, far); f.addColorStop(0, `rgba(0,0,0,${a})`); f.addColorStop(0.7, `rgba(0,0,0,${a * 0.8})`); f.addColorStop(1, `rgba(0,0,0,${a * 0.25})`); d.fillStyle = f; cone(d, h, R.LIGHT.half * half, far); d.fill(); } }
      pub.things.forEach((o, i) => { if (o.busy || o.done) hole(R.THINGS[i].x, R.THINGS[i].y - 10, o.busy ? 105 : 72, o.busy ? 0.9 : 0.5); });
      g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(dark, 0, 0, dark.width * 3, dark.height * 3); inHouse(g);
      /* warm light on top */
      const calm = (1 - lamp * 0.6) / Math.sqrt(max(1, pub.hunters.filter((h) => h.light).length)); g.globalCompositeOperation = 'lighter'; A.LAMPS.forEach(([x, y, k], i) => glowAt(x, y, 70 * k * (1 + 0.04 * sin(t * 4 + i * 2)), 'rgba(255,170,70,.55)', 0.55));
      for (const h of pub.hunters) if (h.light) { const far = R.LIGHT.range, f = g.createRadialGradient(h.x, h.y, 8, h.x, h.y, far); f.addColorStop(0, `rgba(255,214,120,${0.44 * calm})`); f.addColorStop(1, `rgba(255,190,90,${0.05 * calm})`); g.fillStyle = f; cone(g, h, R.LIGHT.half * 0.94, far); g.fill(); } g.globalCompositeOperation = 'source-over';
      pub.things.forEach((o, i) => { const p = R.THINGS[i]; if (o.busy) { glowAt(p.x, p.y - 12, 120, 'rgba(130,240,210,.75)', 0.5 + 0.2 * sin(t * 9)); A.thing(g, i, { ...o, t, scale: 1.12 }); } if (o.done) A.mark(g, p.x + (p.x > 1000 ? -38 : 38), p.y - 34, t + i); else if (o.part > 0) { g.lineCap = 'round'; g.lineWidth = 9; g.strokeStyle = 'rgba(20,24,56,.65)'; g.beginPath(); g.arc(p.x, p.y, 62, 0, 7); g.stroke(); g.lineWidth = 6; g.strokeStyle = A.SPOOK; g.beginPath(); g.arc(p.x, p.y, 62, -PI / 2, -PI / 2 + o.part * 2 * PI); g.stroke(); } });
      if (pub.ghost) { const { x, y, age, why, face, lights } = pub.ghost, late = why === 'boo' ? 0.75 : R.SHOW; g.globalAlpha = max(0, 1 - max(0, age - 0.05) / (late - 0.05)); if (lights || why === 'boo') glowAt(x, y - 6, 70, 'rgba(255,250,225,.8)', 0.6 * g.globalAlpha); g.globalAlpha = max(0, 1 - max(0, age - 0.05) / (late - 0.05)); A.at(g, x, y, 0, () => A.ghost(g, { t, face, mood: why === 'boo' ? 'boo' : 'lit', hex: who?.hex, symbol: who?.path }), 1.25); g.globalAlpha = 1; }
      pub.hunters.map((h, i) => [h, team[i], i]).sort((a, b) => a[0].y - b[0].y).forEach(([h, m]) => { A.at(g, h.x, h.y, 0, () => A.person(g, { ...h, hex: m.hex, symbol: m.path, look: m.look, helper: m.helper, moving: hypot(h.vx, h.vy) > 20, shut: pub.head > 0, t }), 1.18); });
      pub.hunters.forEach((h, i) => { const m = team[i]; g.font = `800 17px ${FONT}`; const w = g.measureText(m.name).width + 16, y = h.y + 34 > R.H - 8 ? h.y - 82 : h.y + 34; A.box(g, h.x - w / 2, y - 11, w, 22, 11, 'rgba(24,26,56,.72)'); text(m.name, h.x, y + 1, 17, '#fff1d6', 'center'); if (h.jump > 0) text('Eek!', h.x + 30, h.y - 66, 30, '#ffe08a', 'center', TITLE); });
      /* notes and dust */
      v.notes = v.notes.filter((n) => t - n.at < n.len); for (const n of v.notes) { const k = (t - n.at) / n.len; g.globalAlpha = 1 - k * k; if (n.text) text(n.text, n.x, n.y - 44 * k, n.size || 30, n.color || '#ffe9b0', 'center', TITLE); else if (n.note) { A.at(g, n.x + n.vx * k, n.y - 70 * k, 0.3 * sin(k * 9 + n.vx), () => { A.egg(g, 0, 0, 6, 4.5, n.color, -0.3); g.fillStyle = n.color; g.fillRect(4, -20, 2.6, 20); A.fill(g, 'M4-20C12-18 14-12 11-8C12-12 9-14 4-14Z', n.color); }, 1.15); } else A.dot(g, n.x + n.vx * k, n.y + n.vy * k, 6 * (1 - k * 0.6), n.color); } g.globalAlpha = 1;
      return true;
    };
    v.puff = (x, y, color, n = 9) => { for (let i = 0; i < n; i++) v.notes.push({ x, y: y - 12, vx: cos((i / n) * 6.28) * 62, vy: sin((i / n) * 6.28) * 46, at: v.time, len: 0.55, color }); };
    v.say = (x, y, t, color, size) => v.notes.push({ x: R.clamp(x, 30 + t.length * 8, R.W - 30 - t.length * 8), y: max(60, y), text: t, at: v.time, len: 1.5, color, size });
    v.sing = (x, y) => v.notes.push({ x: x + (Math.random() - 0.5) * 46, y: y - 46, vx: (Math.random() - 0.5) * 60, note: true, at: v.time, len: 1.2, color: ['#a8f0dc', '#ffe08a', '#f7b0c4', '#b9c8ff'][Math.floor(Math.random() * 4)] });
    const token = (x, y, r, hex, path) => { A.dot(g, x, y, r + 2.5, '#fff1d6'); A.dot(g, x, y, r, hex); if (path) { g.save(); g.translate(x - r * 0.58, y - r * 0.58); g.scale((r * 1.16) / 24, (r * 1.16) / 24); g.fillStyle = '#fff'; g.fill(path); g.restore(); } }; v.token = token;
    const bar = (x, y, w, h, part, color) => { A.box(g, x, y, w, h, h / 2, 'rgba(10,14,34,.6)'); if (part > 0.01) A.box(g, x + 2, y + 2, max(h - 4, (w - 4) * part), h - 4, (h - 4) / 2, color); }; v.bar = bar;
    /** The two signs in the garden: the ghost on the left, the hunters on the right. */
    v.signs = (pub, team, who) => {
      inPicture(); const t = v.time, hurry = pub.left < 20;
      A.box(g, 8, 40, 146, 96, 18, 'rgba(12,16,38,.55)'); text(clock(pub.left), 81, 91, 50 + (hurry ? 3 * sin(t * 6) : 0), hurry ? '#ffb27d' : '#fff1d6', 'center', TITLE);
      A.box(g, 8, 152, 146, 410, 18, 'rgba(12,16,38,.55)'); A.at(g, 81, 208, 0, () => A.ghost(g, { t, hex: who.hex, symbol: who.path, mood: pub.ghost ? 'lit' : 'calm' }), 1.3); fitText(who.name, 81, 262, 24, 130, '#fff1d6', 'center');
      text('Energy', 81, 296, 18, '#bcc6ea', 'center'); bar(20, 310, 122, 20, pub.energy, pub.energy < 0.3 ? '#ff9a7d' : '#a8f0dc'); text('when last seen', 81, 344, 15, '#bcc6ea', 'center');
      text(`Haunted`, 81, 388, 18, '#bcc6ea', 'center'); for (let i = 0; i < pub.need; i++) { const x = 81 + ((i % 3) - (i < 3 ? 1 : 0.5)) * 42, y = 424 + Math.floor(i / 3) * 44; if (i < pub.haunted) A.mark(g, x, y, t + i, 1.25); else { g.strokeStyle = 'rgba(255,241,214,.35)'; g.lineWidth = 2.5; g.setLineDash([5, 5]); g.beginPath(); g.arc(x, y, 15, 0, 7); g.stroke(); g.setLineDash([]); } } text(`${pub.haunted} of ${pub.need}`, 81, 520, 28, '#fff1d6', 'center', TITLE);
      const n = team.length, each = min(108, 780 / n); A.box(g, 1448, 40, 146, 14 + n * each, 18, 'rgba(12,16,38,.55)');
      pub.hunters.forEach((h, i) => { const m = team[i], y = 47 + i * each + each / 2, tired = h.flat || h.drop > 0; token(1474, y - 14, 15, m.hex, m.path); fitText(m.name, 1496, y - 13, 21, 92); bar(1458, y + 11, 126, 16, h.battery, h.flat ? '#ff9a7d' : h.light ? '#ffe08a' : '#f4b53f'); if (tired) { A.box(g, 1458, y + 9, 126, 20, 10, 'rgba(12,16,38,.75)'); text(h.drop > 0 ? 'Dropped it!' : 'Empty', 1521, y + 20, 15, '#ffcfae', 'center'); } });
    };
    /** A big line across the house. */
    v.banner = (title, sub, k = 1) => { inPicture(); g.globalAlpha = k; A.box(g, 300, 350, 1000, sub ? 190 : 140, 34, 'rgba(16,20,48,.86)'); fitBig(title, 800, sub ? 415 : 420, 64); if (sub) fitText(sub, 800, 488, 32, 920, '#ffe9b0', 'center'); g.globalAlpha = 1; };
    const fitBig = (t, x, y, size) => { g.font = `400 ${size}px ${TITLE}`; const w = g.measureText(t).width; text(t, x, y, w > 930 ? (size * 930) / w : size, '#fff1d6', 'center', TITLE); };
    stage.replaceChildren(canvas); return v;
  };

  /* ---------- phones ---------- */
  const num = (v) => (Number.isFinite(v) ? max(-1, min(1, v)) : 0), BUTTONS = ['haunt', 'walls', 'boo', 'light'];
  /** The two screens in phone.js send the same messages as an ordinary controller, with a number so the phone can tell how far we are. */
  const listen = (party, players, acks) => party.phones.on('data', (person, m) => {
    const p = players.find((x) => x.id === person.id); if (!p || !m || typeof m !== 'object') return; const list = (v) => (Array.isArray(v) ? v.slice(0, 12).filter((b) => BUTTONS.includes(b)) : []);
    const x = num(m.x), y = num(m.y), far = max(1, hypot(x, y)); p.pad.x = x / far; p.pad.y = y / far; p.pad.held = new Set(list(m.held)); list(m.taps).forEach((b) => p.pad.press(b)); if (Number.isFinite(m.n)) acks.set(p.id, { n: m.n, at: performance.now() });
  });
  const round2 = (v) => Math.round(v * 100) / 100, round1 = (v) => Math.round(v * 10) / 10;
  const ghostScreen = (s, pub, team, ack, go) => {
    const m = R.ghostPhone(s); return { view: 'ghost', go: go ? 1 : 0, ack: ack ? [ack.n, Math.round(performance.now() - ack.at)] : null, t: Math.ceil(pub.left), hd: Math.ceil(pub.head), x: round1(m.x), y: round1(m.y), vx: Math.round(m.vx), vy: Math.round(m.vy), i: m.inside ? 1 : 0, f: m.face, e: Math.round((m.energy / m.full) * 1000) / 1000, l: m.lights, b: round1(m.boo), s: m.scare ? 1 : 0, w: m.walls ? 1 : 0,
      o: s.things.map((o) => (o.done ? 1 : round2(o.part * 0.99))), h: pub.hunters.map((h, i) => [Math.round(h.x), Math.round(h.y), round2(h.dir), h.light ? 1 : 0, h.drop > 0 ? 1 : 0, team[i].hex]) };
  };
  const hunterScreen = (s, pub, i, go) => { const h = pub.hunters[i]; return { view: 'hunt', go: go ? 1 : 0, hd: Math.ceil(pub.head), g: R.hunterPhone(s, i).glow, b: Math.round(h.battery * 50) / 50, f: h.flat ? 1 : 0, l: h.light ? 1 : 0, d: h.drop > 0 ? 1 : 0, z: h.hit ? 1 : 0 }; };

  /* ---------- one round ---------- */
  const playRound = async ({ party, view, players, who, team, options, acks }) => {
    const level = options.level, s = R.create({ hunters: team.length, random: Math.random, energy: R.energyFor(team.length, team.filter((m) => m.auto).length, level) }), spook = AI_ghost(level), minds = team.map(() => GhostAI.hunter({ level })); let pub = R.publicView(s), sent = 0, sang = 0, puffs = 0, ticks = 11; const busyAt = R.THINGS.map(() => 0);
    window.haunt = { state: s, who, team, view }; S.quiet(); // for tests
    const phones = (now) => {
      if (now - sent < 48) return; sent = now; const go = !party.frozen; if (who.person && !who.away) party.show(who, ghostScreen(s, pub, team, acks.get(who.id), go));
      team.forEach((m, i) => { if (!m.person || m.away) return; const spec = hunterScreen(s, pub, i, go), sig = JSON.stringify(spec); if (m.sig === sig && now - m.sigAt < 1000) return; m.sig = sig; m.sigAt = now; party.show(m, spec); });
    };
    team.forEach((m) => { m.sig = ''; });
    const step = (dt) => {
      const g = who.auto ? spook(pub, R.ghostPhone(s), dt) : { x: who.pad.x, y: who.pad.y, haunt: who.pad.down('haunt'), walls: who.pad.down('walls'), boo: who.pad.pressed('boo') };
      const inputs = team.map((m, i) => (m.auto ? minds[i](pub, R.hunterPhone(s, i), dt) : { x: m.pad.x, y: m.pad.y, light: m.pad.down('light') }));
      const wasHead = pub.head; R.step(s, g, inputs, dt); pub = R.publicView(s); if (wasHead > 0 && !pub.head) { S.play('wake'); party.buzz(team.filter((m) => m.person), 60); } else if (Math.ceil(wasHead) !== Math.ceil(pub.head)) S.play('count');
      for (const e of pub.events) {
        if (e.type === 'on' || e.type === 'off' || e.type === 'flat' || e.type === 'pick') S.play(e.type);
        if (e.type === 'lit') { S.play('lit'); view.puff(e.x, e.y, '#fff6d8', 7); party.buzz(who, 40); }
        if (e.type === 'boo') { S.play('boo'); view.say(e.x, e.y - 70, 'BOO!', '#ffffff', 54); view.puff(e.x, e.y, '#a8f0dc', 12); party.buzz([who, ...e.who.map((i) => team[i])], [60, 40, 90]); }
        if (e.type === 'haunt') { const o = R.THINGS[e.thing]; S.play('haunt'); view.puff(o.x, o.y, '#a8f0dc', 14); view.say(o.x, o.y - 66, `Haunted! ${e.count} of ${R.NEED}`, '#a8f0dc', 32); party.buzz(who, 90); }
      }
      pub.things.forEach((o, i) => { if (!o.busy) { busyAt[i] = 0; return; } if (pub.time >= busyAt[i]) { busyAt[i] = pub.time + 0.8; S.thing(R.THINGS[i].id); } if (pub.time > sang) { sang = pub.time + 0.16; view.sing(R.THINGS[i].x, R.THINGS[i].y); } });
      for (const h of pub.hunters) if (h.hit && pub.ghost && pub.time > puffs) { puffs = pub.time + 0.09; { const a = Math.random() * 6.28; view.notes.push({ x: pub.ghost.x + cos(a) * 40, y: pub.ghost.y - 10 + sin(a) * 40, vx: cos(a) * 30, vy: sin(a) * 30 - 20, at: view.time, len: 0.7, color: '#ffe9a8' }); } }
      S.music(pub.time, pub.left); if (pub.left < ticks - 1 && pub.left > 0) { ticks = Math.ceil(pub.left); S.play('count'); }
      if (s.over) return { over: s.over };
    };
    const draw = () => { const now = performance.now(); if (!party.frozen) view.time += min(0.05, (now - (view.last || now)) / 1000); view.last = now; if (view.scene(pub, team, who)) { view.signs(pub, team, who); if (pub.head > 0) view.banner('Eyes shut! The ghost is hiding.', `${Math.ceil(pub.head)}`); } phones(now); };
    await party.loop({ step, draw });
    return { s, pub };
  };
  const AI_ghost = (level) => GhostAI.ghost({ level });

  /* ---------- the end of a round, and what the ghost really did ---------- */
  const ending = (s, who) => (s.over.why === 'light' ? ['The ghost is caught!', `${who.name} ran out of energy after ${clock(s.time)}`] : s.over.why === 'haunted' ? [`${who.name} wins the round!`, 'Five haunted objects. What a concert!'] : [`${who.name} got away!`, 'Time is up, and the ghost still has energy']);
  const finale = ({ party, view, s, pub, who, team }) => {
    let t = 0; S.play(s.over.winner === 'ghost' ? 'escaped' : 'caught'); const [title, sub] = ending(s, who), g = s.ghost; party.show(null, { title, text: 'Look at the big screen.' });
    // the round is over, so now everybody may see the ghost
    const show = { ...pub, head: 0, hunters: pub.hunters.map((h) => ({ ...h, light: false, vx: 0, vy: 0, jump: 0, drop: 0 })), things: pub.things.map((o) => ({ ...o, busy: false, part: o.done ? 1 : 0 })), ghost: null };
    return party.loop({ countdown: false, step: (dt) => { t += dt; view.time += dt; if (t > 3.4) return { done: true }; }, draw: () => {
      if (!view.scene(show, team, who, min(1, t * 1.4))) return; view.inHouse(); const flop = s.over.winner === 'hunters' ? min(1, t * 1.2) : 0; A.at(view.g, g.x, g.y - (flop ? 0 : Math.abs(sin(t * 6)) * 22), flop ? 0 : 0.14 * sin(t * 9), () => A.ghost(view.g, { t: view.time, face: g.face, mood: flop ? 'sleepy' : 'haunt', hex: who.hex, symbol: who.path }), 1.35 + flop * 0.1, (1.35 + flop * 0.1) * (1 - flop * 0.22)); view.signs(show, team, who); view.banner(title, sub, min(1, max(0, t - 0.5) * 3));
    } });
  };
  /** Which moments are worth slowing down for: every haunting and scare, and the closest shaves. */
  const highlights = (s) => { const phew = s.phews.filter((p) => p.type === 'phew').sort((a, b) => a.d - b.d).slice(0, 6); return [...s.phews.filter((p) => p.type !== 'phew'), ...phew].sort((a, b) => a.t - b.t); };
  const replay = ({ party, view, s, who, team }) => {
    const marks = highlights(s), len = s.time, misses = marks.filter((m) => m.type === 'phew').length, base = R.clamp(len / 11, 2, 13), track = s.track, chief = party.players.find((p) => !p.auto); let t = 0, wait = 0, skip = false, next = 0; const shown = [], g = view.g;
    const skipSpec = { title: 'The ghost’s secret path', text: 'Watch the big screen.', buttons: [{ id: 'skip', label: 'Skip the replay' }] }; party.show(null, (p) => (p === chief ? skipSpec : { title: 'The ghost’s secret path', text: 'Watch the big screen.' })); S.play('swish');
    const off = party.phones.on('action', (person, a) => { if (person.id === chief?.id && a.button === 'skip') skip = true; });
    const pose = (at) => { const i = min(track.length - 1, Math.floor(at * 10)), a = track[i], b = track[min(track.length - 1, i + 1)], k = R.clamp(at * 10 - i, 0, 1), mix = (x, y) => x + (y - x) * k; return { a, x: mix(a.x, b.x), y: mix(a.y, b.y), h: a.h.map((h, n) => [mix(h[0], b.h[n][0]), mix(h[1], b.h[n][1]), h[2], h[3], hypot(b.h[n][0] - h[0], b.h[n][1] - h[1]) > 1]) }; };
    const label = (m) => (m.type === 'haunt' ? [`${m.count}. The ${R.THINGS[m.thing].name}`, '#a8f0dc'] : m.type === 'boo' ? [`Boo, ${and(m.who.map((i) => team[i].name))}!`, '#ffffff'] : [m.wall ? `Just behind the wall, ${team[m.who].name}!` : m.beam ? `Missed by a hair, ${team[m.who].name}!` : `So close, ${team[m.who].name}!`, '#ffd27d']);
    return party.loop({ countdown: false, step: (dt) => {
      view.time += dt; const near = marks.some((m) => m.type === 'phew' && m.t > t - 0.25 && m.t < t + 0.7); if (t < len) t = min(len, t + dt * (near ? min(base, 2) : base)); else wait += dt;
      while (next < marks.length && marks[next].t <= t) { const m = marks[next++]; shown.push({ ...m, born: view.time }); S.play(m.type === 'phew' ? 'phew' : m.type === 'haunt' ? 'pick' : 'lit'); }
      if (skip || wait > 2.6) return { done: true };
    }, draw: () => {
      const p = pose(t), pub = { head: 0, hunters: p.h.map(([x, y, dir, light, moving], i) => ({ x, y, dir, light: !!light, vx: moving ? 99 : 0, vy: 0, walked: t * 150, battery: 1, drop: 0, jump: 0 })), things: s.things.map((o, i) => ({ done: s.phews.some((m) => m.type === 'haunt' && m.thing === i && m.t <= t), busy: false, part: 0 })), ghost: null };
      if (!view.scene(pub, team, who, 0.72)) return; view.inHouse(); const end = min(track.length - 1, Math.floor(t * 10));
      // the path: solid in the dark, golden in the light, dotted through walls
      g.lineCap = g.lineJoin = 'round'; const run = (kind, color, wide, dash) => { g.strokeStyle = color; g.lineWidth = wide; g.setLineDash(dash || []); g.beginPath(); let on = false; for (let i = 1; i <= end; i++) { const q = track[i], k = q.w ? 'wall' : q.l ? 'lit' : 'dark'; if (kind === 'all' || k === kind) { if (!on) g.moveTo(track[i - 1].x, track[i - 1].y); g.lineTo(q.x, q.y); on = true; } else on = false; } g.stroke(); g.setLineDash([]); };
      run('all', 'rgba(20,26,60,.5)', 13); run('dark', '#8fe6d0', 6.5); run('lit', '#ffd25f', 8); run('wall', '#ffffff', 7, [2, 12]);
      for (const m of shown) { const age = view.time - m.born, pop = min(1, age * 5), old = age > 2.4; if (m.type === 'haunt') continue; A.dot(g, m.x, m.y, 9 * pop, m.type === 'phew' ? '#f4a53f' : '#fff'); if (m.type === 'phew') { g.strokeStyle = '#ffd27d'; g.lineWidth = 4; g.globalAlpha = old ? 0.55 : 1; g.beginPath(); g.arc(m.x, m.y, 20 * pop + (old ? 0 : 8 * Math.abs(sin(age * 5))), 0, 7); g.stroke(); g.globalAlpha = 1; } }
      A.at(g, p.x, p.y, 0, () => A.ghost(g, { t: view.time, face: p.a.f, hex: who.hex, symbol: who.path, mood: p.a.l ? 'lit' : 'calm' }), 1.25);
      for (const m of shown) { const age = view.time - m.born; if (age > 2.2) continue; const [words, color] = label(m); g.font = `400 30px ${TITLE}`; const w = g.measureText(words).width + 32, x = R.clamp(m.x, w / 2 + 6, R.W - w / 2 - 6), y = max(34, m.y - 78 - 12 * min(1, age * 4)); g.globalAlpha = min(1, (2.2 - age) * 3); A.box(g, x - w / 2, y - 24, w, 48, 24, 'rgba(20,24,56,.88)'); view.text(words, x, y + 1, 30, color, 'center', TITLE); g.globalAlpha = 1; }
      view.inPicture(); A.box(g, 8, 40, 146, 178, 18, 'rgba(12,16,38,.55)'); view.text('Where was', 81, 76, 22, '#bcc6ea', 'center'); view.fitText(`${who.name}?`, 81, 106, 28, 130, '#fff1d6', 'center'); view.bar(20, 134, 122, 14, t / len, '#a8f0dc'); view.text(clock(len - t + (R.TIME - len)), 81, 184, 34, '#fff1d6', 'center', TITLE);
      A.box(g, 8, 234, 146, 206, 18, 'rgba(12,16,38,.55)'); [['#8fe6d0', 'hidden'], ['#ffd25f', 'in light'], ['#ffffff', 'in a wall'], ['#f4a53f', 'near miss']].forEach(([c, w], i) => { const y = 262 + i * 48; if (i === 3) A.dot(g, 32, y, 9, c); else { g.strokeStyle = c; g.lineWidth = 7; g.lineCap = 'round'; g.setLineDash(i === 2 ? [2, 11] : []); g.beginPath(); g.moveTo(20, y); g.lineTo(46, y); g.stroke(); g.setLineDash([]); } view.text(w, 60, y + 1, 19); });
      if (wait > 0) { A.box(g, 8, 456, 146, 120, 18, 'rgba(12,16,38,.55)'); view.text(misses ? String(misses) : 'No', 81, 496, 46, '#ffd27d', 'center', TITLE); view.text(misses === 1 ? 'near miss' : 'near misses', 81, 546, 21, '#fff1d6', 'center'); }
    } }).finally(off);
  };

  /* ---------- a whole game ---------- */
  const intro = async ({ party, stage, players, who, n, total, helpers }) => {
    const art = el('canvas', { width: 420, height: 420, 'aria-hidden': true }), g = art.getContext('2d'), dots = new Map(players.filter((p) => !p.auto).map((p) => [p, el('span', {}, Cozy.token(p.color), p.name)])); let frame = 0;
    const paint = (t) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 420, 420); g.translate(210, 236); g.scale(5, 5); A.ghost(g, { t: t / 1000, hex: who.hex, symbol: who.path, mood: t % 4200 > 3500 ? 'haunt' : 'calm' }); frame = requestAnimationFrame(paint); }; paint(0);
    const jobs = n === 1 ? el('div', { class: 'jobs' }, el('div', { class: 'job' }, el('h3', {}, 'The ghost'), el('ul', {}, el('li', {}, 'You are only on your own phone'), el('li', {}, 'Haunt five objects, or last three minutes'), el('li', {}, 'Float through walls, but it costs energy'), el('li', {}, 'Say boo, and flashlights drop'))), el('div', { class: 'job' }, el('h3', {}, 'The hunters'), el('ul', {}, el('li', {}, 'Your phone glows when the ghost is near'), el('li', {}, 'Shine on the ghost to drain its energy'), el('li', {}, 'Two lights are much stronger than one'), el('li', {}, 'Release the button to charge')))) : null;
    stage.replaceChildren(el('div', { class: 'tell' }, art, el('h2', {}, Cozy.token(who.color), `${who.name} is the ghost!`), el('p', {}, total > 1 ? `Round ${n} of ${total}` : 'One round', helpers.length ? `. ${and(helpers.map((h) => h.name))} ${helpers.length > 1 ? 'help' : 'helps'} the hunters.` : '.'), jobs, el('div', { class: 'ready' }, [...dots.values()]))); Cozy.announce(`${who.name} is the ghost`);
    try {
      await party.askAll(players, (p) => (p === who ? { title: 'You are the ghost!', text: 'Only your phone shows where you are. Don’t let anybody peek.\nHold Haunt next to an object. Hold Walls to float through a wall. Say Boo to a hunter who comes too close.', buttons: [{ id: 'ok', label: 'I’m ready to haunt', primary: true }] } : { title: 'Find the ghost!', text: `${who.name} is hiding in the dark. The brighter your phone, the closer the ghost.\nHold the button to shine. Tilt the stick a little to turn on the spot.`, buttons: [{ id: 'ok', label: 'I’m ready', primary: true }] }),
        { seconds: n === 1 ? 40 : 20, auto: () => ({ button: 'ok' }), think: 900, answered: (p) => { dots.get(p)?.classList.add('yes'); Cozy.sound('step'); party.show(p, { title: 'Get ready', text: p === who ? 'Hold your phone so only you can see it.' : 'Look at the big screen.' }); } });
    } finally { cancelAnimationFrame(frame); }
  };
  const scoreboard = async ({ party, stage, players, points, gained, next }) => {
    const rows = players.map((p) => [p, points[p.seat], gained[p.seat]]).sort((a, b) => b[1] - a[1]);
    stage.replaceChildren(el('div', { class: 'tell' }, el('h2', {}, 'Points so far'), el('ol', { class: 'board-list' }, rows.map(([p, all, more]) => el('li', {}, Cozy.token(p.color), el('b', {}, p.name), more ? el('i', {}, `+${more}`) : null, el('em', {}, String(all))))), el('p', {}, `Next ghost: ${next.name}`)));
    party.show(null, (p) => ({ title: `${points[p.seat]} ${points[p.seat] === 1 ? 'point' : 'points'}`, text: [gained[p.seat] ? `${gained[p.seat]} from this round.` : '', p === next ? 'You are the next ghost!' : `${next.name} is the next ghost.`].filter(Boolean).join('\n') })); Cozy.sound('good'); await party.wait(Cozy.ms(3200));
  };
  /** Points of one round: a list by seat. */
  const score = (s, who, team, players) => {
    const got = players.map(() => 0); got[who.seat] = s.haunted + (s.over.winner === 'ghost' ? 3 : 0);
    if (s.over.winner === 'hunters') { let best = -1; team.forEach((m, i) => { if (m.helper) return; got[m.seat] += 2; if (s.hunters[i].drained > 0 && (best < 0 || s.hunters[i].drained > s.hunters[best].drained)) best = i; }); if (best >= 0) got[team[best].seat]++; }
    return got;
  };

  const play = async ({ players, options, round, party, stage }) => {
    players.forEach((p, i) => { p.path = A.symbol(p.color); p.look = 2 + i; }); const points = players.map(() => 0), acks = new Map(), stop = listen(party, players, acks);
    let turns = players.filter((p) => options.ghosts === 'all' || !p.computer); turns = turns.map((_, i) => turns[(i + round - 1) % turns.length]); await document.fonts?.load(`20px Caprasimo`).catch(() => {});
    try {
      for (let n = 0; n < turns.length; n++) {
        const who = turns[n], rest = players.filter((p) => p !== who), helpers = HELPERS.slice(0, max(0, LEAST - rest.length)).map((h) => ({ ...h, helper: true, auto: true, person: null })), team = [...rest, ...helpers];
        await intro({ party, stage, players, who, n: n + 1, total: turns.length, helpers }); const view = makeView(stage), ctx = { party, view, players, who, team, options, acks }; acks.clear();
        const { s, pub } = await playRound(ctx); const gained = score(s, who, team, players); gained.forEach((g, i) => { points[i] += g; });
        await finale({ ...ctx, s, pub }); await replay({ ...ctx, s }); if (n < turns.length - 1) await scoreboard({ party, stage, players, points, gained, next: turns[n + 1] });
      }
    } finally { stop(); }
    return { scores: points };
  };

  window.party = Cozy.party({
    id: 'ghost-in-the-house', title: 'Ghost in the House', tagline: 'One of you is the ghost. The rest have flashlights.', hint: 'One player is the ghost. The others look for it with flashlights.', mode: 'live', min: 2, max: 8, computers: true, custom: true,
    howTo: '<p>Everybody is the ghost once. The ghost is invisible on the big screen and sees the whole house on its phone.</p><h3>The ghost</h3><p>Win by haunting <b>five objects</b>, or by still having energy after three minutes. Hold <b>Haunt</b> next to an object. Hold <b>Walls</b> to float through a wall, which costs energy. Press <b>Boo!</b> next to a hunter to make them drop their flashlight.</p><h3>The hunters</h3><p>Your phone glows brighter as the ghost gets closer. Hold the button to shine. Only flashlights show the ghost, and they drain its energy. Two lights at once drain it much faster. Release the button to charge the battery. Tilt the stick only a little to turn without walking.</p><h3>Points</h3><p>The ghost gets 1 for every haunted object and 3 for winning. If the ghost is caught, every hunter gets 2, and the one who drained the most gets 1 extra.</p><p>In a small group, Granny and Grandpa help the hunters. They don’t get points.</p>',
    options: [{ id: 'level', label: 'Computer skill', value: 'medium', choices: [{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }] }, { id: 'ghosts', label: 'Who gets to be the ghost', value: 'all', choices: [{ value: 'all', label: 'Everybody' }, { value: 'people', label: 'Only people' }] }],
    play,
  });
})();
