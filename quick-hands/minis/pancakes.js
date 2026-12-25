/* Stack the pancakes!  A pancake slides from side to side. Tap to drop it on the stack. Three on the floor and it is over. */
(({ QH, QHArt: A }) => {
  const NEED = 4, SPARE = 2, WAIT = 0.36, FALL = 0.22, H = 74, FLOOR = 830;
  const slide = (s, t) => 500 + 330 * Math.sin((t - s.from) * (2.1 + s.xs.length * 0.22) + s.turn);
  const cake = (g, x, y, k = 1, turn = 0) => A.at(g, x, y, () => { A.box(g, -160, -34, 320, 68, 34, '#c47a35'); A.box(g, -152, -34, 304, 48, 24, '#eebc6e'); A.oval(g, -60, -22, 40, 7, 'rgba(255,255,255,.35)'); }, k, turn);
  const pile = (g, s, t) => { if (s.r) t = Infinity; A.box(g, 270, FLOOR + 22, 460, 30, 15, '#fffdf6', '#d3bd97', 5); s.xs.forEach((x, i) => { const fresh = i === s.xs.length - 1 ? QH.clamp((t - s.at) / FALL) : 1, y = FLOOR - i * H; cake(g, x, QH.mix(230, y, fresh * fresh)); }); if (s.xs.length >= NEED) { const x = s.xs.at(-1), y = FLOOR - (NEED - 1) * H - 30; A.path(g, `M${x - 90} ${y}Q${x} ${y - 26} ${x + 90} ${y}Q${x + 96} ${y + 60} ${x + 74} ${y + 50}Q${x + 62} ${y + 14} ${x + 36} ${y + 26}Q${x + 26} ${y + 96} ${x + 4} ${y + 72}Q${x - 6} ${y + 16} ${x - 40} ${y + 30}Q${x - 58} ${y + 70} ${x - 74} ${y + 40}Z`, '#a8571c'); A.box(g, x - 34, y - 40, 68, 40, 8, '#ffe27a', '#e0b23c', 4); } };
  const drops = (g, s, t) => { if (s.r) return; for (const f of s.lost) { const k = t - f.t; if (k < 1.1) { const side = f.x < f.on ? -1 : 1; cake(g, f.x + side * k * 230, 230 + k * k * 1200, 1, side * k * 3); } } };
  QH.mini({
    id: 'pancakes', kind: 'timing', say: 'Stack the pancakes!', how: 'Tap to drop', seconds: 7, make: (rnd) => ({ turn: rnd() * 6 }),
    start: (d) => ({ xs: [], from: 0, turn: d.turn, at: -9, lost: [] }),
    down(s, d, p, t, me) {
      if (t < s.from) return; const x = Math.round(slide(s, t)), on = s.xs.at(-1) ?? 500, ok = Math.abs(x - on) <= 135 * (me.ease > 1 ? 1.25 : 1); s.at = t; s.turn = (s.turn + 2.2) % 6.28; s.from = t + WAIT;
      if (!ok) { s.lost.push({ x, on, t }); if (s.lost.length > 3) s.lost.shift(); s.bad = (s.bad || 0) + 1; if (s.bad > SPARE) s.r = this.over(s); return; }
      s.xs.push(x); if (s.xs.length >= NEED) s.r = QH.win(1 - t / 9, QH.sec(t / me.pace));
    },
    over: (s) => QH.miss(`${s.xs.length} of ${NEED}`, s.xs.length < 2 ? { flop: 'Pancake hat!', fx: 'flat' } : {}),
    phone(g, s, d, t) { pile(g, s, t); drops(g, s, t); if (t >= s.from && !s.r) { const x = slide(s, t); A.line(g, [[60, 150], [940, 150]], '#e2c79a', 12); A.line(g, [[x, 150], [x, 200]], '#8a5a38', 16); g.setLineDash([12, 20]); A.line(g, [[x, 290], [x, FLOOR - s.xs.length * H - 50]], 'rgba(120,80,40,.3)', 6); g.setLineDash([]); cake(g, x, 230); } },
    tv(g, s, d, t, a) { A.at(g, 128, 20, () => { pile(g, s, t); drops(g, s, t); if (t >= s.from && !s.r && !a.over) { const x = slide(s, t); A.line(g, [[60, 150], [940, 150]], '#d9b98a', 14); A.line(g, [[x, 150], [x, 200]], '#8a5a38', 18); cake(g, x, 230); } }, 0.235); a.mitt(g, 70, 274, 0.74, { mood: s.bad && t - s.at < 0.6 && s.lost.at(-1)?.t === s.at ? 'shock' : 'focus', look: [0.8, -0.4 + s.xs.length * -0.1] }); const n = s.bad || 0; for (let i = 0; i < Math.min(3, n); i++) A.at(g, 70 + (i % 2 ? 3 : -3), 118 - i * 13, () => cake(g, 0, 0, 0.26, (i - 1) * 0.06)); },
    bot(b, s, d, t, me) {
      const n = s.xs.length + (s.bad || 0), { mem } = b; if (mem.n !== n) { mem.n = n; mem.at = 0; const on = s.xs.at(-1) ?? 500; let v = Math.max(s.from, t) + b.after() * 0.8; const x0 = Math.sign(slide(s, v) - on); for (let i = 0; i < 240; i++) { v += 1 / 60; if (Math.sign(slide(s, v) - on) !== x0) break; } mem.at = v + b.gauss() * b.sd * 0.45 * me.pace + (b.slip(0.8) ? 0.22 : 0); }
      if (mem.at && t >= mem.at) { mem.at = 0; b.tap(500, 600); }
    },
    demo: { d: { turn: 4.5 }, from: 0, to: 2.6, do: [[0, 780, 640, 0], [0.86, 720, 560, 1], [0.96, 720, 560, 0], [1.93, 720, 560, 1], [2.05, 720, 560, 0], [2.6, 780, 640, 0]] },
  });
})(globalThis);
