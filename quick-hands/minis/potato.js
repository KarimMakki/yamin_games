/* Pass the potato!  It gets hotter and hotter. Whoever holds it when it bursts loses. The TV decides who has it (the hub); each phone measures how long its own player held it. */
(({ QH, QHArt: A }) => {
  const FLY = 0.42, HOLD = 0.7;
  const spud = (g, x, y, k, heat, t, turn = 0) => A.at(g, x, y, () => { for (let i = 0; i < 3; i++) { const q = (t * (0.6 + heat * 0.6) + i / 3) % 1; g.globalAlpha = (1 - q) * 0.55; A.dot(g, -50 + i * 50 + Math.sin(t * 4 + i) * 12, -80 - q * 110, 16 + q * 20, '#fff'); } g.globalAlpha = 1; g.rotate(turn); const c = A.mix('#c99555', '#e0532f', Math.round(heat * 8) / 8); A.path(g, 'M-96 6C-100-58-40-86 20-76C84-70 112-22 100 26C90 74 30 84-24 78C-70 72-92 50-96 6Z', c, A.dark(c, 0.35), 8); for (const [p, q] of [[-54, -34], [56, 30], [10, 54], [62, -28]]) A.oval(g, p, q, 9, 6, A.dark(c, 0.25)); for (const s of [-28, 28]) { A.oval(g, s, -12, 15, 19, '#fff'); A.dot(g, s, -10, 9, A.C.ink); } A.oval(g, 0, 26, 12, 8 + heat * 10, '#6b1f1a'); }, k);
  QH.mini({
    id: 'potato', kind: 'together', stage: true, same: true, flat: 2, say: 'Pass the potato!', how: 'Tap as soon as you hold it', seconds: 16,
    make: (rnd, { n }) => ({ first: Math.floor(rnd() * n), jumps: Array.from({ length: 60 }, () => 1 + Math.floor(rnd() * Math.max(1, n - 1))), bang: Math.round((5 + rnd() * 2.6) * 100) / 100 }), start: () => ({ saw: 0, pass: 0, at: 0, sum: 0 }),
    down(s, d, p, t, me) { const h = s.hub; if (!h || h.h !== me.seat || s.pass === h.n || t < h.t + 0.05) return; s.pass = h.n; s.sum++; },
    step(s, d, t, me) { const h = s.hub; if (h && h.h === me.seat && s.saw !== h.n && t >= h.t) { s.saw = h.n; s.at = t; } },
    hub: {
      start: (d, n) => ({ h: d.first, n: 1, t: 0.6, from: -1, size: n, end: null }),
      /** t is when the potato lands. Once the time is up, the first to hold it for HOLD seconds on their own phone loses. That limit shrinks, so quick players can't go on forever. */
      step(h, d, t, runs) {
        if (h.end != null || t < h.t) return false; const { s, me } = runs[h.h];
        if (s.pass === h.n) { let to = (h.h + d.jumps[h.n % 60]) % h.size; if (to === h.h) to = (to + 1) % h.size; Object.assign(h, { from: h.h, h: to, n: h.n + 1, t: Math.round((t + FLY) * 1000) / 1000 }); return true; }
        const since = s.saw === h.n ? s.at : h.t + 0.6, left = Math.max(0.12, HOLD - Math.max(0, t - d.bang) * 0.11); if (t >= d.bang && t - since >= left * me.ease) { h.end = t; return true; } if (t > 15.6) { h.end = t; return true; } return false;
      },
      view: (h) => ({ h: h.h, n: h.n, t: h.t, from: h.from, end: h.end }), done: (h) => h.end != null,
    },
    settle: (list, d, h) => list.map(({ s }, i) => (i === h.h ? QH.miss('Held it too long', { flop: 'Boom!', fx: 'soot' }) : QH.win(1, s.sum ? `${s.sum} ${s.sum > 1 ? 'passes' : 'pass'}` : 'Lucky you'))),
    phone(g, s, d, t, me) { const h = s.hub, mine = h && h.h === me.seat && s.pass !== h.n, heat = QH.clamp(t / 8), fly = h ? QH.clamp((t - h.t + FLY) / FLY) : 0; if (h?.end != null) { if (h.h === me.seat) A.star(g, 500, 520, 380, '#ffb04a', 0, 11, 0.62); A.text(g, h.h === me.seat ? 'Boom!' : 'Phew!', 500, 560, 170); return; } A.dot(g, 500, 560, 360, mine ? A.light(me.hex, 0.35) : '#ecd9b2'); if (mine) { spud(g, 500, QH.mix(-200, 560, QH.soft(fly)), 2.7, heat, t, Math.sin(t * 20) * 0.08 * fly); if (fly >= 1) A.text(g, 'Tap!', 500, 970, 120, me.hex, { edge: '#fff' }); } else { const k = s.sum && s.pass ? QH.clamp((t - (s.gone ?? 0))) : 1; A.text(g, 'Get ready', 500, 590, 110, A.C.soft); if (k < 0) spud(g, 0, 0, 1, 0, t); } },
    stage(g, t, d, list, o) {
      A.box(g, -400, -300, 2400, 1300, 0, '#7d5a4a'); for (let i = -2; i < 13; i++) A.box(g, i * 150, -300, 74, 720, 0, 'rgba(255,230,190,.06)'); A.box(g, -400, 420, 2400, 600, 0, '#a86f43'); A.oval(g, 800, 470, 640, 190, '#4f7d6e'); A.oval(g, 800, 470, 590, 168, '#639683'); const n = list.length, h = o.hub, seat = (i) => { const q = Math.PI / 2 + ((i + (n % 2 ? 0 : 0.5)) / n) * A.TAU; return [800 + Math.cos(q) * 540, 470 + Math.sin(q) * 178]; }, heat = QH.clamp(t / 8), sizes = (y) => QH.mix(0.72, 1, (y - 290) / 360) * (n > 5 ? 0.86 : 1.02);
      const order = list.map((q, i) => [q, i, ...seat(i)]).sort((a, b) => a[3] - b[3]), pot = h ? seat(h.h) : null; for (const [{ s, a }, i, x, y] of order) { const mine = h && h.h === i && t >= h.t - 0.1, look = pot ? [QH.clamp((pot[0] - x) / 400, -1, 1), QH.clamp((pot[1] - y) / 200, -1, 1) - 0.2] : [0, 0]; a.mitt(g, x, y, sizes(y) * 0.92, { mood: mine && !o.over ? 'shock' : h?.from === i && t < h.t + 0.3 ? 'happy' : 'calm', look, thumb: mine ? 1 : 0.3, lean: mine ? Math.sin(t * 30) * 0.05 : 0, tag: true }); }
      if (h && !o.over) { const [x2, y2] = pot, [x1, y1] = h.from >= 0 ? seat(h.from) : [800, -100], k = QH.clamp((t - h.t + FLY) / FLY), e = k, up = (y) => y - 225 * sizes(y) * 0.92 - 24; spud(g, QH.mix(x1, x2, e), QH.mix(up(y1), up(y2), e) - Math.sin(k * Math.PI) * 150, 0.72 + heat * 0.18, heat, t, k < 1 ? k * 6.28 : Math.sin(t * 24) * 0.12); }
      if (o.over && h) { const [x, y] = seat(h.h), k = Math.min(1, o.t * 3); g.globalAlpha = Math.max(0, 1 - o.t * 0.9); A.star(g, x, y - 150, 60 + k * 200, '#ffb04a', o.t, 11, 0.62); A.star(g, x, y - 150, 30 + k * 130, '#fff1c4', -o.t, 9, 0.62); g.globalAlpha = 1; for (let i = 0; i < 12; i++) { const q = i * 0.524, r = 60 + k * (150 + (i % 3) * 50); A.dot(g, x + Math.cos(q) * r, y - 150 + Math.sin(q) * r + o.t * o.t * 160, 13, '#f0cf95'); } }
    },
    bot(b, s, d, t, me) { const h = s.hub, m = b.mem; if (!h || h.h !== me.seat || s.pass === h.n) return; if (m.n !== h.n) { m.n = h.n; m.at = h.t + b.after() * 0.85 + (b.slip(0.6) ? 0.5 : 0); } if (t >= m.at) b.tap(500, 560); },
    demo: { d: { first: 0, jumps: [1], bang: 99 }, s: { hub: { h: 0, n: 1, t: 1, from: 1, end: null } }, from: 0.2, to: 2.3, do: [[0.2, 760, 860, 0], [1.1, 700, 780, 0], [1.6, 540, 600, 1], [1.75, 540, 600, 0], [2.3, 700, 800, 0]] },
  });
})(globalThis);
