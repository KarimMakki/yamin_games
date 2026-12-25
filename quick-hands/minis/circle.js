/* Draw a circle!  In one go, as round as you can. On the TV it becomes the wheel you ride on. */
(({ QH, QHArt: A }) => {
  const FULL = 6.2832;
  const judge = (pts) => {
    const n = pts.length; if (n < 8) return { score: 0, r: 0, cx: 500, cy: 500 }; let cx = 0, cy = 0, all = 0; for (let i = 0; i < n; i++) { const [a, b] = [pts[i], pts[(i + 1) % n]], w = Math.hypot(b[0] - a[0], b[1] - a[1]); cx += ((a[0] + b[0]) / 2) * w; cy += ((a[1] + b[1]) / 2) * w; all += w; } cx /= all; cy /= all;
    const rs = pts.map((p) => Math.hypot(p[0] - cx, p[1] - cy)), r = rs.reduce((a, b) => a + b) / n, sd = Math.sqrt(rs.reduce((a, b) => a + (b - r) ** 2, 0) / n); let turn = 0; for (let i = 1; i < n; i++) { let q = Math.atan2(pts[i][1] - cy, pts[i][0] - cx) - Math.atan2(pts[i - 1][1] - cy, pts[i - 1][0] - cx); if (q > Math.PI) q -= FULL; if (q < -Math.PI) q += FULL; turn += q; }
    const gap = Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) / r, part = Math.abs(turn) / FULL; return { cx, cy, r, score: QH.clamp(1 - (sd / r) * 2.3 - Math.max(0, gap - 0.2) * 0.35 - Math.max(0, 0.88 - part) * 1.4 - Math.max(0, part - 1.35) * 0.4) };
  };
  const finish = (s, me) => { const j = judge(s.pts), note = `${Math.round(j.score * 100)}% round`; s.c = [Math.round(j.cx), Math.round(j.cy), Math.round(j.r)]; return j.r < 120 ? QH.miss(s.pts.length ? 'Too tiny' : 'Nothing drawn') : j.score >= (me.ease > 1 ? 0.62 : 0.75) ? QH.win(j.score, note) : QH.miss(note, j.score < 0.55 ? { flop: 'What a wobble!', fx: 'dizzy' } : {}); };
  const turned = (g, s, hex, w) => { if (s.pts.length > 1) { A.line(g, s.pts, A.dark(hex, 0.3), w * 1.35); A.line(g, s.pts, hex, w); } };
  QH.mini({
    id: 'circle', kind: 'drawing', best: 'Roundest', easy: true, say: 'Draw a circle!', how: 'One go. Big and round', seconds: 5.5, start: () => ({ pts: [], on: false }),
    down(s, d, p) { if (s.on) return; s.on = true; s.pts = [[Math.round(p.x), Math.round(p.y)]]; },
    move(s, d, p) { if (!s.on || s.pts.length >= 130) return; const [a, b] = s.pts.at(-1); if (Math.hypot(p.x - a, p.y - b) >= 24) s.pts.push([Math.round(p.x), Math.round(p.y)]); },
    up(s, d, p, t, me) { s.on = false; if (s.pts.length < 6) { s.pts = []; return; } s.r = finish(s, me); }, over: (s, d, me) => finish(s, me),
    phone(g, s, d, t, me) { if (!s.pts.length) { g.setLineDash([2, 44]); g.lineCap = 'round'; A.ring(g, 500, 500, 330, '#dcc39a', 16); g.setLineDash([]); } turned(g, s, me.hex, 30); if (s.r && s.c) { g.setLineDash([26, 22]); A.ring(g, ...s.c, A.C.ink, 8); g.setLineDash([]); } },
    tv(g, s, d, t, a) {
      const c = s.c || [500, 500, 330], ride = s.r && s.pts.length > 5; if (!ride) { A.box(g, 150, 34, 190, 200, 16, '#fffaf0', '#c9a27a', 6); A.at(g, 160, 50, () => turned(g, s, a.hex, 34), 0.17); a.mitt(g, 78, 276, 0.76, { mood: 'focus', look: [0.8, -0.2], thumb: s.on ? 0.9 : 0.3, lean: s.on ? Math.sin(t * 8) * 0.06 : 0 }); return; }
      const R = 56, k = R / Math.max(60, c[2]), run = t * (s.r.ok ? 3.2 : 2), x = 180 + Math.sin(t * 0.9) * 70, turn = Math.cos(t * 0.9) * 0 + Math.sin(t * 0.9) * 4; let low = 0; const cs = Math.cos(turn), sn = Math.sin(turn); for (const p of s.pts) low = Math.max(low, (p[0] - c[0]) * k * sn + (p[1] - c[1]) * k * cs); const y = 268 - low, bump = Math.min(1, Math.abs(low - R) / 14);
      A.at(g, x, y, () => { g.save(); g.scale(k, k); g.translate(-c[0], -c[1]); A.line(g, s.pts, '#5b4030', 13 / k, true); for (let i = 0; i < 6; i++) { const p = s.pts[Math.floor((i / 6) * s.pts.length)]; A.line(g, [[c[0], c[1]], p], '#c9a27a', 4 / k); } g.restore(); }, 1, turn); A.dot(g, x, y, 9, a.dark); A.line(g, [[x, y], [x, y - 74]], '#8a6650', 8); A.box(g, x - 26, y - 82, 52, 14, 7, '#5b4030'); a.mitt(g, x, y - 74 - bump * 8, 0.56, { mood: s.r.ok ? 'happy' : 'dizzy', lean: Math.sin(run * 3) * (s.r.ok ? 0.05 : 0.3 * bump + 0.05), plain: true });
    },
    bot(b, s, d, t, me) { const m = b.mem; m.at ??= b.after(); if (t < m.at) return; if (!m.on) { m.on = true; m.go = t; m.len = 1.9 / b.quick * me.pace ** 0.4; m.f = b.rnd() * 6; m.w = 0.036 * b.aim + (b.slip() ? 0.16 : 0); m.f2 = b.rnd() * 6; } const k = (t - m.go) / m.len, a = m.f + k * 6.35, r = 310 * (1 + Math.sin(a * 2 + m.f2) * m.w * 1.4 + Math.sin(a * 3 + m.f) * m.w * 0.8 + k * m.w * 0.6), p = [500 + Math.cos(a) * r, 500 + Math.sin(a) * r]; if (!b.held && k < 0.1) b.down(...p); else if (k < 1) b.to(...p); else b.up(); },
    demo: { from: 0, to: 2.2, do: [[0, 300, 260, 0], ...Array.from({ length: 17 }, (_, i) => { const a = -2.4 + (i / 16) * 6.3; return [0.25 + i * 0.105, 500 + Math.cos(a) * 320, 500 + Math.sin(a) * 320, i < 16 ? 1 : 0]; }), [2.2, 420, 420, 0]] },
  });
})(globalThis);
