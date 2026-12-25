/* Find the odd sheep!  The whole flock looks one way, one sheep looks the other way. Each player's odd one stands somewhere else. */
(({ QH, QHArt: A }) => {
  const odd = (d, me) => (d.odd + me.seat * 7) % (d.cols * d.rows), spot = (d, i) => { const c = i % d.cols, r = Math.floor(i / d.cols), w = 960 / d.cols, h = 940 / d.rows; return [20 + w * (c + 0.5) + d.off[i][0] * w * 0.1, 30 + h * (r + 0.5) + d.off[i][1] * h * 0.1]; };
  QH.mini({
    id: 'flock', kind: 'finding', say: 'Find the odd sheep!', how: 'Tap the one facing the wrong way', seconds: 6.5,
    make: (rnd, { level }) => { const cols = 4, rows = level > 1 ? 5 : 4; return { cols, rows, left: rnd() < 0.5, odd: Math.floor(rnd() * cols * rows), off: Array.from({ length: cols * rows }, () => [Math.round((rnd() * 2 - 1) * 100) / 100, Math.round((rnd() * 2 - 1) * 100) / 100]) }; },
    start: () => ({ bad: 0, wait: 0, tried: -1 }),
    down(s, d, p, t, me) { if (t < s.wait) return; const i = QH.near(d.off.map((_, k) => spot(d, k)), p.x, p.y, 200); if (i < 0) return; if (i === odd(d, me)) { s.found = true; s.r = QH.win(1 - t / 8, QH.sec(t / me.pace)); } else { s.bad++; s.tried = i; s.wait = t + 0.55; } },
    over: (s) => QH.miss(s.bad ? `${s.bad} wrong` : 'Too slow', s.bad > 2 ? { flop: 'Baaad guess!', fx: 'dizzy' } : {}),
    sheet: '#a9cf7c',
    phone(g, s, d, t, me) { const n = d.cols * d.rows, k = d.rows > 4 ? 1.62 : 1.86; for (let i = 0; i < n; i++) { const [x, y] = spot(d, i), me2 = i === odd(d, me), wrong = i === s.tried && t < s.wait; if (s.found && me2) A.dot(g, x, y - 6, 118, '#fff3c4'); A.sheep(g, x + (wrong ? Math.sin(t * 40) * 8 : 0), y - (s.found && me2 ? 12 : 0), k, { left: d.left !== me2, step: 0, mood: s.found && me2 ? 'happy' : '' }); if (wrong) A.tick(g, x, y - 60, 34, false); } },
    tv(g, s, d, t, a) { const n = Math.min(12, d.cols * d.rows); A.box(g, 0, 178, 360, 122, 0, '#8fbf66'); A.box(g, 0, 170, 360, 14, 6, '#a5cf7c'); for (let i = 0; i < n; i++) { const x = 168 + (i % 4) * 52 + (Math.floor(i / 4) % 2) * 12, y = 176 + Math.floor(i / 4) * 40; A.sheep(g, x, y + Math.abs(Math.sin(t * 3 + i)) * -2, 0.5, { left: d.left, step: 0 }); } if (s.found) A.sheep(g, 250, 96 - Math.abs(Math.sin(t * 6)) * 14, 0.95, { left: !d.left, mood: 'happy' }); const wrong = t < s.wait; a.mitt(g, 78, 280, 0.76, { mood: s.found ? 'happy' : wrong ? 'shock' : 'focus', look: [0.5 + Math.sin(t * 4) * 0.5, 0.4], thumb: s.found ? 1 : 0.3 }); if (wrong) A.text(g, 'Baa?', 250, 130, 34, A.C.ink, { edge: '#fff' }); },
    bot(b, s, d, t, me) { const m = b.mem; m.at ??= b.after() + (0.7 + b.rnd() * 2.4) * me.pace / b.quick + (b.slip() ? 2.5 : 0); if (!m.sure) { m.sure = true; m.wrong = b.slip(1) ? 1 : 0; } if (t >= m.at && t >= s.wait) { if (m.wrong) { m.wrong = 0; m.at = t + 1.3; b.tap(...spot(d, (odd(d, me) + 5) % (d.cols * d.rows))); } else { m.at = t + 0.8; b.tap(...spot(d, odd(d, me))); } } },
    demo: { d: { cols: 3, rows: 3, left: false, odd: 4, off: Array.from({ length: 9 }, () => [0, 0]) }, from: 0, to: 1.9, do: [[0, 760, 900, 0], [0.9, 640, 620, 0], [1.2, 510, 520, 1], [1.35, 510, 520, 0], [1.9, 640, 640, 0]] },
  });
})(globalThis);
