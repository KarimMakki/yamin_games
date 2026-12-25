/* Ring the bell!  A slingshot: pull back, aim ahead of the swinging bell, let go. As many shots as you like. */
(({ QH, QHArt: A }) => {
  const X = 500, Y = 730, V = 1750, HIGH = 215, HIT = 118, MIN = 90;
  const bell = (d, t) => 500 + 300 * Math.sin(t * d.w + d.f), away = (s) => { const [x, y] = s.aim || [0, 0], n = Math.hypot(x, y); return n < MIN ? null : [-x / n, -y / n]; };
  const draw = (g, s, d, t, hex, big) => {
    const bx = bell(d, t), rung = s.r?.ok; A.line(g, [[40, 60], [960, 60]], '#a86f43', 26); A.line(g, [[500, 60], [bx, HIGH - 90]], '#8a6650', 9); A.at(g, bx, HIGH, () => A.thing(g, 'bell', 0, 0, 2.7), 1, rung ? Math.sin(t * 22) * 0.35 : (500 - bx) / 1400); if (rung) for (let i = 1; i < 4; i++) { g.globalAlpha = 0.7 - i * 0.18; A.ring(g, bx, HIGH, 120 + i * 40 + ((t * 60) % 40), A.C.honey, 12); } g.globalAlpha = 1;
    const dir = away(s), n = Math.hypot(...(s.aim || [0, 0])), pull = Math.min(190, n), px = X - (dir ? dir[0] : 0) * pull, py = Y - (dir ? dir[1] : 0) * pull;
    if (dir && big) for (let i = 1; i < 8; i++) { g.globalAlpha = 0.75 - i * 0.085; A.dot(g, X + dir[0] * i * 62, Y + dir[1] * i * 62, 13 - i * 0.8, '#8a6650'); } g.globalAlpha = 1;
    A.line(g, [[X - 78, Y - 40], [px, py]], '#7a3b2a', 15); A.path(g, `M${X} 985V850C${X} 800 ${X - 82} 810 ${X - 82} ${Y - 50}M${X} 850C${X} 800 ${X + 82} 810 ${X + 82} ${Y - 50}`, null, '#a86f43', 42); if (!s.shot) A.oval(g, px, py, 34, 40, '#b5743a'); if (!s.shot) A.oval(g, px, py - 24, 36, 18, '#7a4a28'); A.line(g, [[X + 78, Y - 40], [px, py]], '#7a3b2a', 15);
    if (s.shot) { const k = t - s.shot[2], x = X + s.shot[0] * V * k, y = Y + s.shot[1] * V * k; A.oval(g, x, y, 34, 40, '#b5743a'); A.oval(g, x, y - 24, 36, 18, '#7a4a28'); }
  };
  QH.mini({
    id: 'bell', one: true, kind: 'aiming', say: 'Ring the bell!', how: 'Pull back, aim, let go', seconds: 7, make: (rnd) => ({ w: 1.35 + rnd() * 0.35, f: Math.round(rnd() * 60) / 10 }), start: () => ({ aim: null, shot: null, n: 0 }),
    down(s, d, p) { s.a = [p.x, p.y]; s.aim = [0, 0]; }, move(s, d, p) { if (s.a) s.aim = [Math.round(p.x - s.a[0]), Math.round(p.y - s.a[1])]; },
    up(s, d, p, t) { const dir = away(s); s.a = null; s.aim = null; if (dir && !s.shot && dir[1] < 0.2) { s.shot = [...dir, t]; s.n++; } },
    step(s, d, t, me) { if (!s.shot) return; const k = t - s.shot[2], x = X + s.shot[0] * V * k, y = Y + s.shot[1] * V * k; if (Math.hypot(x - bell(d, t), y - HIGH) < HIT * (me.ease > 1 ? 1.25 : 1)) { s.shot = null; s.r = QH.win(1 - t / 9, QH.sec(t / me.pace)); } else if (y < -60 || x < -60 || x > 1060 || y > 1100) s.shot = null; },
    over: (s) => QH.miss(s.n ? `${s.n} ${s.n > 1 ? 'shots' : 'shot'}, no ring` : 'No shot', s.n > 2 ? { flop: 'So close!' } : {}),
    phone(g, s, d, t, me) { draw(g, s, d, t, me.hex, true); },
    tv(g, s, d, t, a) { A.at(g, 128, 4, () => draw(g, s, d, t, a.hex, false), 0.27); const n = Math.min(1, Math.hypot(...(s.aim || [0, 0])) / 190); a.mitt(g, 78 - n * 14, 274, 0.76, { mood: s.r?.ok ? 'happy' : 'focus', look: [0.8, -0.8], lean: -n * 0.14, thumb: 0.8 }); },
    bot(b, s, d, t, me) {
      const m = b.mem; if (s.shot || s.r) { m.on = 0; return; } if (!m.on) { m.on = 1; m.at = t + b.after() * 1.1; m.err = b.off(80) + (b.slip() ? 170 : 0); } if (m.on === 1 && t >= m.at) { m.on = 2; m.go = t; b.down(500, 640); }
      if (m.on === 2) { const k = QH.clamp((t - m.go) / (0.5 / b.quick)); const fly = 0.34, tx = bell(d, t + fly) + m.err, a = Math.atan2(HIGH - Y, tx - X); b.to(500 - Math.cos(a) * 210 * k, 640 - Math.sin(a) * 210 * k); if (k >= 1) { b.up(); m.on = 3; } } if (m.on === 3) m.on = 0;
    },
    demo: { d: { w: 1.3, f: 4.2 }, from: 0, to: 2.2, do: [[0, 560, 640, 0], [0.4, 520, 640, 1], [1.25, 540, 880, 1], [1.45, 540, 880, 0], [2.2, 640, 860, 0]] },
  });
})(globalThis);
