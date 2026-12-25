/* Two small complete games: a live one (joystick, button) and one with secrets (cards, typing, voting). */
(() => {
  const { el } = Cozy;

  /* ---------- Fireflies: live ---------- */
  const fireflies = async ({ players, options, party, stage }) => {
    const canvas = el('canvas'), g = canvas.getContext('2d'); stage.replaceChildren(canvas);
    const W = 1600, H = 900, SECONDS = options.time; // the meadow always has this size; draw() fits it to the screen
    const bugs = players.map((p, i) => ({ p, x: W / 2 + Math.cos((i / players.length) * 6.283) * 300, y: H / 2 + Math.sin((i / players.length) * 6.283) * 220, vx: 0, vy: 0, score: 0, dash: 0, rest: 0, trail: [] }));
    const spot = () => ({ x: 90 + Math.random() * (W - 180), y: 130 + Math.random() * (H - 220), age: 0 }), lights = Array.from({ length: 5 + players.length }, spot), sparks = [];
    const grass = Array.from({ length: 170 }, () => [Math.random() * W, 60 + Math.random() * (H - 60), 8 + Math.random() * 14]);
    party.show(players, { view: 'pad', title: 'Catch the lights!', stick: true, buttons: [{ id: 'dash', label: 'Dash' }] });
    let left = SECONDS, beep = 5;

    const step = (dt) => {
      left -= dt; if (left < beep && beep > 0) { beep--; Cozy.sound('tick'); }
      for (const b of bugs) {
        const { pad } = b.p;
        if (b.p.auto) { const near = lights.reduce((a, l) => (Math.hypot(l.x - b.x, l.y - b.y) < Math.hypot(a.x - b.x, a.y - b.y) ? l : a)), d = Math.hypot(near.x - b.x, near.y - b.y) || 1; pad.x = ((near.x - b.x) / d) * 0.75; pad.y = ((near.y - b.y) / d) * 0.75; }
        b.rest -= dt; b.dash -= dt;
        if (pad.pressed('dash') && b.rest <= 0) { b.dash = 0.22; b.rest = 0.9; Cozy.sound('hop'); }
        const speed = b.dash > 0 ? 1150 : 470, ease = 1 - Math.exp(-dt * 14); b.vx += (pad.x * speed - b.vx) * ease; b.vy += (pad.y * speed - b.vy) * ease;
        b.x = Math.max(34, Math.min(W - 34, b.x + b.vx * dt)); b.y = Math.max(90, Math.min(H - 34, b.y + b.vy * dt)); b.trail.unshift([b.x, b.y]); b.trail.length = Math.min(b.trail.length, 16);
        lights.forEach((l, i) => { if (Math.hypot(l.x - b.x, l.y - b.y) < 52) { b.score++; lights[i] = spot(); Cozy.sound('land'); party.buzz(b.p, 30); for (let k = 0; k < 9; k++) sparks.push({ x: l.x, y: l.y, vx: Math.cos(k * 0.7) * 240, vy: Math.sin(k * 0.7) * 240, t: 0.5, hex: b.p.hex }); } });
      }
      lights.forEach((l) => { l.age += dt; }); for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.t -= dt; } while (sparks[0]?.t <= 0) sparks.shift();
      if (left <= 0) return { scores: bugs.map((b) => b.score), text: (s) => `${s} ${s === 1 ? 'light' : 'lights'}` };
    };

    const paths = players.map((p) => new Path2D(Cozy.COLORS[p.color].symbol));
    const draw = () => {
      const ratio = Math.min(2, devicePixelRatio), w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
      const k = Math.min(canvas.width / W, canvas.height / H); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#16302a'; g.fillRect(0, 0, canvas.width, canvas.height); g.setTransform(k, 0, 0, k, (canvas.width - W * k) / 2, (canvas.height - H * k) / 2);
      g.fillStyle = '#1d3d33'; g.beginPath(); g.roundRect(8, 8, W - 16, H - 16, 40); g.fill(); g.strokeStyle = '#2f5a48'; g.lineWidth = 4; g.beginPath(); for (const [x, y, s] of grass) { g.moveTo(x, y); g.lineTo(x - 5, y - s); g.moveTo(x, y); g.lineTo(x + 5, y - s * 0.8); } g.stroke();
      for (const l of lights) { const pop = Math.min(1, l.age * 4), glow = g.createRadialGradient(l.x, l.y, 2, l.x, l.y, 46); glow.addColorStop(0, 'rgba(255,214,120,.9)'); glow.addColorStop(1, 'rgba(255,214,120,0)'); g.globalAlpha = pop; g.fillStyle = glow; g.fillRect(l.x - 46, l.y - 46, 92, 92); g.fillStyle = '#fff4cf'; g.beginPath(); g.arc(l.x, l.y, 9 * pop, 0, 7); g.fill(); g.globalAlpha = 1; }
      for (const s of sparks) { g.globalAlpha = Math.max(0, s.t * 2); g.fillStyle = s.hex; g.beginPath(); g.arc(s.x, s.y, 7, 0, 7); g.fill(); } g.globalAlpha = 1;
      bugs.forEach((b, i) => {
        g.lineCap = 'round'; g.strokeStyle = b.p.hex; b.trail.forEach(([x, y], n) => { if (!n) return; g.globalAlpha = 0.4 * (1 - n / 16); g.lineWidth = 46 * (1 - n / 18); g.beginPath(); g.moveTo(...b.trail[n - 1]); g.lineTo(x, y); g.stroke(); }); g.globalAlpha = b.p.away ? 0.5 : 1;
        g.fillStyle = '#fff1d6'; g.beginPath(); g.arc(b.x, b.y, 34, 0, 7); g.fill(); g.fillStyle = b.p.hex; g.beginPath(); g.arc(b.x, b.y, 28, 0, 7); g.fill(); g.save(); g.translate(b.x - 16, b.y - 16); g.scale(1.34, 1.34); g.fillStyle = '#fff'; g.fill(paths[i]); g.restore(); g.globalAlpha = 1;
        g.font = '800 26px Nunito'; g.textAlign = 'center'; g.fillStyle = '#fdeccb'; g.fillText(b.p.name, b.x, b.y - 46);
      });
      const each = Math.min(190, (W - 260) / bugs.length); g.textAlign = 'left'; bugs.forEach((b, i) => { const x = 40 + i * each; g.fillStyle = b.p.hex; g.strokeStyle = '#fff1d6'; g.lineWidth = 4; g.beginPath(); g.arc(x + 20, 50, 20, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fdeccb'; g.font = '40px Caprasimo'; g.fillText(b.score, x + 52, 64); });
      g.textAlign = 'right'; g.font = '54px Caprasimo'; g.fillStyle = left < 5 ? '#ff9a7d' : '#fdeccb'; g.fillText(Math.max(0, Math.ceil(left)), W - 40, 70);
    };
    return party.loop({ step, draw });
  };

  /* ---------- Secret Show: cards, typing, drawing, voting ---------- */
  const secrets = async ({ players, party, stage }) => {
    const head = el('h2'), line = el('p'), seats = el('div', { class: 'seats' }); stage.replaceChildren(el('div', { class: 'show' }, head, line, seats));
    const say = (h, t = '') => { head.textContent = h; line.textContent = t; };
    const points = players.map(() => 0), rest = () => players.map(() => Cozy.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], Math.random).slice(0, 5)), hands = rest(), face = (n, p) => ({ id: 'c' + n, text: n, hex: p.hex, symbol: undefined });
    const cards = players.map((p) => { const c = el('div', { class: 'play-card', style: `--c:${p.hex}` }), s = el('span'); seats.append(el('div', { class: 'seat-card' }, c, el('span', {}, p.name), s)); return { c, s }; });
    const score = () => cards.forEach(({ s }, i) => { s.textContent = `${points[i]} ${points[i] === 1 ? 'point' : 'points'}`; });
    score();
    for (let round = 1; round <= 2; round++) {
      say(`Round ${round} of 2`, 'Pick a card in secret. The highest card wins, but two the same cancel out.'); cards.forEach(({ c }) => { c.className = 'play-card'; c.textContent = ''; });
      party.show(players, (p) => ({ title: 'Wait for the others', cards: hands[p.seat].map((n) => face(n, p)) }));
      const got = await party.askAll(players, (p) => ({ title: 'Pick a card', text: 'Flick it up, or tap it and press Play.', cards: hands[p.seat].map((n) => face(n, p)), pick: { label: 'Play' } }),
        { seconds: 45, auto: (p) => ({ cards: ['c' + Cozy.pick(hands[p.seat])] }), answered: (p) => { cards[p.seat].c.classList.add('in'); Cozy.sound('step'); } });
      const values = players.map((p) => +got.get(p).cards[0].slice(1)); players.forEach((p, i) => hands[i].splice(hands[i].indexOf(values[i]), 1));
      await party.wait(Cozy.ms(700)); cards.forEach(({ c }, i) => { c.classList.add('up'); c.textContent = values[i]; }); Cozy.sound('good');
      const single = values.filter((v) => values.filter((x) => x === v).length === 1), top = single.length ? values.indexOf(Math.max(...single)) : -1;
      await party.wait(Cozy.ms(900)); if (top >= 0) { cards[top].c.classList.add('best'); points[top] += 2; } score(); say(top >= 0 ? `${players[top].name} wins the round` : 'Nobody wins this one', top >= 0 ? 'Two points' : 'All the cards cancel out'); await party.wait(Cozy.ms(2200));
    }
    say('Everybody writes one word', 'It ends up in a story.'); party.show(players, { title: 'Look at the big screen' });
    const words = await party.askAll(players, () => ({ title: 'Write one silly word', input: { placeholder: 'For example: pickle', max: 14 } }), { seconds: 60, auto: () => ({ text: Cozy.pick(['pickle', 'teapot', 'badger', 'noodle']) }), answered: (p) => { cards[p.seat].c.className = 'play-card in'; cards[p.seat].c.textContent = ''; } });
    const list = players.map((p) => words.get(p).text); say('The story', `Once upon a time there was a ${list[0]}${list[1] ? ` who loved a ${list[1]}` : ''}${list.length > 2 ? `, until ${list.slice(2).map((w) => 'a ' + w).join(' and ')} came along` : ''}.`); await party.wait(Cozy.ms(4200));
    // the drawing pad is this game's own phone screen, see phone.js
    say(`Draw a ${list[0]}`, 'Watch the drawings appear.'); const art = players.map((p, i) => { const c = el('canvas', { class: 'art', width: 360, height: 360 }); cards[i].c.replaceWith(c); return c.getContext('2d'); }), pen = players.map(() => null);
    const stop = party.phones.on('data', (person, d) => {
      const i = players.findIndex((p) => p.id === person.id), g = art[i]; if (!g) return; if (d.clear) return g.clearRect(0, 0, 360, 360); if (!Array.isArray(d.points)) return;
      g.lineWidth = 8; g.lineCap = 'round'; g.strokeStyle = players[i].hex;
      for (let k = 0; k + 2 < d.points.length; k += 3) { const [start, x, y] = d.points.slice(k, k + 3).map(Number), from = start || !pen[i] ? [x, y] : pen[i]; g.beginPath(); g.moveTo(from[0] * 0.36, from[1] * 0.36); g.lineTo(x * 0.36, y * 0.36); g.stroke(); pen[i] = [x, y]; }
    });
    const scribble = (p) => { const g = art[p.seat]; g.lineWidth = 8; g.strokeStyle = p.hex; g.beginPath(); for (let a = 0; a < 40; a++) g.lineTo(180 + Math.cos(a * 0.7) * a * 3.6, 180 + Math.sin(a * 0.9) * a * 3.6); g.stroke(); };
    try { await party.askAll(players, () => ({ view: 'draw', title: `Draw a ${list[0]}!` }), { seconds: 60, auto: (p) => { if (p.auto) scribble(p); return null; } }); } finally { stop(); }

    say('Whose drawing is best?', 'Vote on your phone. Not for yourself!');
    const votes = await party.askAll(players, (p) => ({ title: 'Whose drawing is best?', buttons: players.filter((x) => x !== p || players.length === 1).map((x) => ({ id: x.id, label: x.name, color: x.color })) }), { seconds: 45, auto: (p) => ({ button: Cozy.pick(players.filter((x) => x !== p)).id }) });
    votes.forEach((v) => { points[players.findIndex((x) => x.id === v.button)]++; }); score(); say('The votes are in!', 'One point for every vote'); await party.wait(Cozy.ms(2000));
    return { scores: points };
  };

  window.party = Cozy.party({
    id: 'example-phones', title: 'Phone Playground', tagline: 'Two tiny games to try your phones with.', hint: 'Your phone is your controller.', min: 2, max: 8, computers: true, custom: true,
    howTo: '<h3>Fireflies</h3><p>Move with the joystick and catch the most lights. Dash gives a short burst of speed.</p><h3>Secret Show</h3><p>Play a secret card, write a silly word, draw it, then vote. Everything happens on your phone.</p>',
    mode: (o) => (o.game === 'live' ? 'live' : 'turns'),
    options: [{ id: 'game', label: 'Game', value: 'live', choices: [{ value: 'live', label: 'Fireflies' }, { value: 'cards', label: 'Secret Show' }] }, { id: 'time', label: 'Fireflies time', value: 40, choices: [{ value: 20, label: '20 s' }, { value: 40, label: '40 s' }, { value: 90, label: '90 s' }] }],
    play: (ctx) => (ctx.options.game === 'live' ? fireflies(ctx) : secrets(ctx)),
  });
})();
