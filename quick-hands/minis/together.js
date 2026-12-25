/* All together!  Three lanterns light up in rhythm, the fourth stays dark. Everybody presses on that fourth beat, or nobody scores. */
(({ QH, QHArt: A }) => {
  const FROM = 1, beat = (d, i) => FROM + i * d.gap, goal = (d) => beat(d, 3), CLOSE = 0.36;
  const lantern = (g, x, y, k, on, last) => A.at(g, x, y, () => { if (on > 0) { g.globalAlpha = on * 0.35; A.dot(g, 0, 0, 120, '#ffd977'); g.globalAlpha = 1; } A.box(g, -30, -82, 60, 20, 8, '#6b3f26'); A.oval(g, 0, 0, 66, 72, on > 0 ? A.mix('#c9a27a', '#ffd35e', Math.round(on * 4) / 4) : last ? '#e8d6b4' : '#c9a27a'); for (const s of [-30, 0, 30]) A.oval(g, s, 0, 5, 62, 'rgba(107,63,38,.25)'); A.box(g, -30, 62, 60, 20, 8, '#6b3f26'); A.text(g, last ? '!' : '', 0, 24, 76, A.C.ink); }, k);
  const glow = (d, i, t) => (t < beat(d, i) ? 0 : QH.mix(1, 0.55, QH.clamp((t - beat(d, i)) / 0.5)));
  QH.mini({
    id: 'together', kind: 'together', stage: true, real: true, same: true, flat: 3, say: 'All together!', how: 'One, two, three... everybody press!',
    seconds: (d) => goal(d) + 1.3, make: (rnd, { level }) => ({ gap: [0.85, 0.78, 0.7, 0.64][level] }), start: () => ({ p: null }), cues: (d) => [0, 1, 2].map((i) => [beat(d, i), 'beat', i]),
    down(s, d, p, t) { if (t < beat(d, 1)) return; s.p = Math.round(t * 1000) / 1000; const off = t - goal(d); s.r = { ok: true, q: 0, wait: true, note: Math.abs(off) < 0.05 ? 'Spot on' : `${Math.abs(off).toFixed(2)} s ${off < 0 ? 'early' : 'late'}` }; },
    over: () => ({ ok: false, q: 0, wait: true, note: 'Never pressed' }),
    settle(list, d) {
      const fine = list.map(({ s, me }) => s.p != null && Math.abs(s.p - goal(d)) <= CLOSE * me.ease), all = fine.every(Boolean);
      return list.map(({ s }, i) => { const note = s.p == null ? 'Never pressed' : s.r?.note || ''; return all ? QH.win(1, note) : fine[i] ? QH.miss(note, { spare: true, brave: true }) : QH.miss(note, { flop: s.p == null ? 'Where were you?' : s.p < goal(d) ? 'Too early!' : 'Too late!', fx: 'dizzy' }); });
    },
    phone(g, s, d, t, me) { for (let i = 0; i < 4; i++) lantern(g, 155 + i * 230, 170, 1.35, i < 3 ? glow(d, i, t) : 0, i === 3); const y = A.button(g, 500, 640, 290, me.hex, s.p != null); A.text(g, 'Now!', 500, y + 45, 140, '#fff'); },
    stage(g, t, d, list, o) {
      A.box(g, -400, -300, 2400, 1300, 0, '#39466f'); for (let i = 0; i < 30; i++) A.dot(g, (i * 311) % 1600, -40 + ((i * 137) % 420), 3 + (i % 3), 'rgba(255,241,196,.5)'); A.box(g, -400, 560, 2400, 500, 0, '#6d5a7a'); A.box(g, -400, 552, 2400, 14, 0, '#87719a'); for (let i = 0; i < 4; i++) lantern(g, 350 + i * 300 - (i > 1 ? 0 : 0), 62, 0.72, i < 3 ? glow(d, i, t) : o.over && list.every((q) => q.a.r?.ok) ? 1 : 0, i === 3);
      const good = o.over && list.every((q) => q.a.r?.ok), ring = o.over ? Math.min(1, o.t * 2) : 0; A.line(g, [[600, 560], [620, 150], [980, 150], [1000, 560]], '#8a3b2c', 22); const sway = good ? Math.sin(o.t * 14) * 14 * Math.max(0, 1 - o.t / 2) : 0; A.line(g, [[720, 150], [720 + sway, 236]], '#e0b25a', 7); A.line(g, [[880, 150], [880 + sway, 236]], '#e0b25a', 7); if (good) for (let i = 0; i < 4; i++) { const k = (o.t * 0.8 + i * 0.25) % 1; g.globalAlpha = (1 - k) * 0.6; A.ring(g, 800, 340, 140 + k * 460, '#ffd977', 10); g.globalAlpha = 1; }
      A.dot(g, 800 + sway, 340, 150, '#a8701f'); A.dot(g, 800 + sway, 340, 138, '#e3ab42'); A.ring(g, 800 + sway, 340, 100, '#c98f2a', 7); A.dot(g, 800 + sway, 340, 48, '#f3c662'); if (o.over) { A.at(g, 800, 330, () => A.text(g, good ? 'GONG!' : 'clonk...', 0, 30, good ? 170 : 96, good ? '#fff4d0' : '#e6d8c0', { edge: '#4a2c1a', w: 22 }), QH.mix(0.5, 1, QH.soft(ring))); }
      list.forEach(({ s, a, x }) => { const hit = s.p != null ? QH.clamp((t - s.p) / 0.12) : 0, side = x < 800 ? 1 : -1; a.mitt(g, x, 664, a.size * 0.92, { mood: s.p != null ? 'happy' : 'focus', look: [side * 0.6, -0.8], thumb: hit ? 1 : 0.4, lean: hit * side * 0.15 }); const k = a.size; A.at(g, x + side * 44 * k, 664 - 96 * k, () => { A.line(g, [[0, 0], [0, -110]], '#8a5a38', 12); A.oval(g, 0, -128, 32, 26, a.hex); A.ring(g, 0, -128, 24, A.light(a.hex, 0.5), 5); }, k, side * QH.mix(-0.7, 0.75, hit)); });
    },
    bot(b, s, d, t) { b.once('p', b.mem.at ??= goal(d) + b.gauss() * b.sd * 0.75 + (b.slip(0.12) ? (b.rnd() < 0.5 ? -0.55 : 0.5) : 0), () => b.tap(500, 640)); },
    demo: { d: { gap: 0.6 }, from: 0.6, to: 3.6, do: [[0.6, 800, 820, 0], [2.5, 700, 760, 0], [2.8, 540, 680, 1], [3.0, 540, 680, 0], [3.6, 700, 800, 0]] },
  });
})(globalThis);
