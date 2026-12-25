/* Hold still!  Keep a finger on the flower and don't move. A butterfly comes to sit on it. */
(({ QH, QHArt: A }) => {
  const COMES = 1.1, SITS = 2.3, TOL = 46;
  const flower = (g, x, y, k, hex, t) => A.at(g, x, y, () => { for (let i = 0; i < 8; i++) { const a = i * 0.785 + Math.sin(t) * 0.04; A.oval(g, Math.cos(a) * 128, Math.sin(a) * 128, 92, 62, i % 2 ? hex : A.light(hex, 0.22), a); } A.dot(g, 0, 0, 92, A.C.honey); A.ring(g, 0, 0, 66, '#d99a2b', 8); }, k);
  const butterfly = (g, x, y, k, t, calm) => A.at(g, x, y, () => { const f = calm ? 0.75 + Math.sin(t * 3) * 0.2 : 0.35 + Math.abs(Math.sin(t * 13)) * 0.65; for (const s of [-1, 1]) A.at(g, 0, 0, () => { A.path(g, 'M0-8C30-90 118-90 112-34C108 0 50 8 0 4Z', '#f08a3c', '#7a3f1c', 6); A.path(g, 'M0 0C46 4 86 26 74 62C58 92 14 52 0 16Z', '#ffc35a', '#7a3f1c', 6); A.dot(g, 76, -40, 13, '#fff1c8'); A.dot(g, 48, 40, 9, '#fff8e4'); }, s * f, 0, 1); A.oval(g, 0, 0, 10, 44, '#4a2f22'); A.path(g, 'M-3-40Q-22-72-30-74M3-40Q22-72 30-74', null, '#4a2f22', 5); }, k);
  /** 0 far away, 1 sitting. */
  const near = (s, t) => (s.on == null ? 0 : QH.clamp((t - s.on) / COMES)), where = (s, t, q) => { const e = QH.soft(q); return [(1 - e) * (260 + Math.sin(t * 2.6) * 130), -(1 - e) * (300 + Math.cos(t * 3.7) * 90)]; };
  QH.mini({
    id: 'still', one: true, kind: 'still', best: 'Steadiest', say: 'Hold still!', how: "Finger on the flower. Don’t move", seconds: 6.5, make: (rnd) => ({ x: Math.round(400 + rnd() * 200), y: Math.round(480 + rnd() * 120) }), start: () => ({ on: null, far: 0 }),
    down(s, d, p, t) { if (s.on != null || Math.hypot(p.x - d.x, p.y - d.y) > 300) return; s.on = t; s.x = p.x; s.y = p.y; s.far = 0; },
    move(s, d, p, t, me) { if (s.on == null) return; const q = near(s, t); if (q < 1) { s.x = p.x; s.y = p.y; if (Math.hypot(p.x - d.x, p.y - d.y) > 330) s.on = null; return; } const far = Math.hypot(p.x - s.x, p.y - s.y); s.far = Math.max(s.far, Math.round(far)); if (far > TOL * me.ease) this.gone(s, t, 'It flew away'); },
    gone(s, t, note) { s.fled = t; s.r = QH.miss(note, { flop: 'Twitchy fingers!' }); },
    up(s, d, p, t) { if (s.on == null) return; if (near(s, t) < 1) { s.on = null; return; } this.gone(s, t, 'Let go'); },
    step(s, d, t, me) { if (s.on != null && t - s.on >= COMES + SITS) s.r = QH.win(1 - s.far / (TOL * me.ease * 1.2), s.far < 8 ? 'Like a statue' : 'Steady'); },
    over: () => QH.miss('No butterfly', { flop: 'Shy butterfly!' }),
    sheet: '#cfe3b4',
    phone(g, s, d, t, me) { g.strokeStyle = '#6fa15a'; g.lineWidth = 34; g.beginPath(); g.moveTo(d.x, d.y); g.quadraticCurveTo(d.x - 60, 800, 500, 985); g.stroke(); flower(g, d.x, d.y, 1.3, me.hex, t); if (s.on == null && !s.r) A.ring(g, d.x, d.y, 120 + Math.sin(t * 6) * 10, A.C.ink, 10); const q = s.fled != null ? 0 : near(s, t), [x, y] = where(s, t, q), away = s.fled != null ? (t - s.fled) * 700 : 0; const bx = (s.x ?? d.x) + x + away, by = (s.y ?? d.y) - 190 + y - away; butterfly(g, bx, by, 1.5, t, q === 1); if (q === 1 && !s.r) { const k = QH.clamp((t - s.on - COMES) / SITS); A.box(g, 200, 40, 600, 40, 20, 'rgba(70,100,40,.25)'); A.box(g, 200, 40, Math.max(40, 600 * k), 40, 20, me.hex); } },
    tv(g, s, d, t, a) { A.box(g, -200, 236, 760, 64, 0, '#8fbf66'); for (const [x, k] of [[40, 0.12], [318, 0.16], [280, 0.1]]) { A.line(g, [[x, 270], [x, 250 - k * 200]], '#6fa15a', 5); flower(g, x, 250 - k * 200, k, x > 300 ? '#fff' : '#f0a8bc', t); } const q = s.fled != null ? 0 : near(s, t), [x, y] = where(s, t, q), away = s.fled != null ? Math.min(3, t - s.fled) * 170 : 0; a.mitt(g, 180, 278, 0.94, { mood: s.fled != null ? 'sad' : q === 1 ? 'focus' : 'calm', look: q === 1 ? [0, -0.9] : [0.7, -0.8], thumb: 0.2, plain: q === 1 && a.over && s.r?.ok }); butterfly(g, 180 + x * 0.5 + away, 92 + y * 0.24 - away * 0.6, 0.52, t, q === 1); },
    bot(b, s, d, t, me) { const m = b.mem; b.once('d', b.after(), () => { b.down(d.x + b.off(16), d.y + b.off(16)); m.x = b.x; m.y = b.y; m.bad = b.slip(1) ? t + COMES + 0.3 + b.rnd() * 1.7 : 99; }); if (b.held) { if (t > m.bad) b.up(); else b.to(m.x + Math.sin(t * 3) * 4 * b.aim, m.y + Math.cos(t * 2.3) * 4 * b.aim); } },
    demo: { d: { x: 480, y: 520 }, from: 0, to: 2.8, do: [[0, 700, 760, 0], [0.4, 490, 540, 1], [2.8, 490, 540, 1]] },
  });
})(globalThis);
