/* Trace the shell!  Follow the spiral of the snail's shell with one finger, from the outside to the middle. */
(({ QH, QHArt: A }) => {
  const N = 96, TOL = 84, CX = 500, CY = 510;
  const line = (d) => (d.pts ? d.pts : Array.from({ length: N + 1 }, (_, i) => { const k = i / N, a = d.a + d.dir * k * d.turns * 6.2832, r = QH.mix(395, 66, k); return [CX + Math.cos(a) * r, CY + Math.sin(a) * r]; }));
  const memo = new Map(), pts = (d) => { const key = `${d.a}|${d.dir}|${d.turns}`; if (!memo.has(key)) { if (memo.size > 40) memo.clear(); memo.set(key, line(d)); } return memo.get(key); };
  const spiral = (g, d, s, hex, k = 1) => { const p = pts(d); A.dot(g, CX, CY, 470, '#f6d49a'); A.line(g, p, '#d9a45c', 92); A.line(g, p, '#fff3d6', 74); if (s.i > 0) A.line(g, p.slice(0, s.i + 1), hex, 62); };
  QH.mini({
    id: 'snail', one: true, kind: 'drawing', best: 'Smoothest', say: 'Trace the shell!', how: 'Follow the line to the middle', seconds: 7,
    make: (rnd) => ({ a: Math.round(rnd() * 62) / 10, dir: rnd() < 0.5 ? 1 : -1, turns: 1.75 }), start: () => ({ i: 0, off: 0, n: 0, p: null, lost: false }),
    trace(s, d, x, y, t, me) {
      const p = pts(d), tol = TOL * (me.ease > 1 ? 1.2 : 1); let best = -1, far = tol; for (let i = s.i; i <= Math.min(N, s.i + 7); i++) { const q = Math.hypot(p[i][0] - x, p[i][1] - y); if (q <= far) { far = q; best = i; } }
      s.lost = best < 0; if (best > s.i || (best === 0 && !s.n)) { s.i = best; s.off += far; s.n++; } if (s.i >= N - 1) s.r = QH.win(0.55 * (1 - t / 8) + 0.45 * (1 - s.off / s.n / TOL), QH.sec(t / me.pace));
    },
    down(s, d, p, t, me) { s.p = [p.x, p.y]; this.trace(s, d, p.x, p.y, t, me); },
    move(s, d, p, t, me) { if (!s.p) return; const [a, b] = s.p, n = Math.max(1, Math.ceil(Math.hypot(p.x - a, p.y - b) / 24)); for (let i = 1; i <= n && !s.r; i++) this.trace(s, d, QH.mix(a, p.x, i / n), QH.mix(b, p.y, i / n), t, me); s.p = [Math.round(p.x), Math.round(p.y)]; },
    up(s) { s.p = null; s.lost = false; },
    over: (s) => (s.i > N * 0.9 ? QH.win(0.1, 'Nearly') : QH.miss(`${Math.round((s.i / N) * 100)}%`, s.i < N * 0.3 ? { flop: 'Lost in a shell!', fx: 'dizzy' } : {})),
    phone(g, s, d, t, me) { spiral(g, d, s, me.hex); const q = pts(d)[s.i]; if (!s.r) { A.ring(g, ...q, 52 + Math.sin(t * 7) * 7, s.lost ? A.C.red : A.C.ink, 11); A.dot(g, ...q, 26, '#fff'); if (!s.n) { const n = pts(d)[7]; A.at(g, ...n, () => A.poly(g, [[-22, -30], [34, 0], [-22, 30]], A.C.ink), 1, Math.atan2(n[1] - q[1], n[0] - q[0])); } } },
    tv(g, s, d, t, a) { const k = s.i / N, x = 214 + (s.r?.ok ? Math.sin(t * 3) * 8 : 0); A.path(g, `M${x - 92} 262C${x - 60} 226 ${x + 40} 240 ${x + 78} 232C${x + 86} 180 ${x + 122} 178 ${x + 122} 214C${x + 122} 262 ${x + 96} 270 ${x + 60} 270H${x - 92}Z`, '#f0c79a', '#c08a5a', 4); for (const q of [100, 116]) { A.line(g, [[x + q, 188], [x + q + 4, 158]], '#f0c79a', 6); A.dot(g, x + q + 4, 154, 8, '#fff'); A.dot(g, x + q + 6, 154, 4, A.C.ink); } A.path(g, `M${x + 100} 222Q${x + 110} ${s.r?.ok ? 234 : 226} ${x + 119} 220`, null, A.C.ink, 4); A.at(g, x - 78, 88, () => spiral(g, d, s, a.hex), 0.162); a.mitt(g, 66, 278, 0.7, { mood: s.lost ? 'shock' : 'focus', look: [0.8, 0], thumb: 0.5 + k * 0.5, lean: s.p ? Math.sin(t * 9) * 0.05 : 0 }); },
    bot(b, s, d, t, me) { const m = b.mem, p = pts(d); m.at ??= b.after(); if (t < m.at) return; if (!m.on) { m.on = true; m.k = 0; m.v = (N / 3.6) * b.quick / Math.max(1, me.pace * 0.92) * (b.slip() ? 0.5 : 1); m.wob = b.rnd() * 6; b.down(...p[0]); } m.k = Math.min(N, Math.min(m.k + m.v / 60, s.i + 5)); const i = Math.floor(m.k), q = p[i], w = 21 * b.aim; b.to(q[0] + Math.sin(t * 5 + m.wob) * w, q[1] + Math.cos(t * 4 + m.wob) * w); },
    demo: { d: { a: 3.4, dir: 1, turns: 1.75 }, from: 0, to: 2.4, do: [[0, 60, 620, 0], ...Array.from({ length: 15 }, (_, i) => { const k = (i / 14) * 0.62, a = 3.4 + k * 1.75 * 6.2832, r = QH.mix(395, 66, k); return [0.35 + i * 0.135, CX + Math.cos(a) * r, CY + Math.sin(a) * r, 1]; })] },
  });
})(globalThis);
