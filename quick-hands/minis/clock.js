/* Stop at 5!  A clock starts, a cloth falls over it, and you press when you think it is time. Judged in real seconds on the phone. */
(({ QH, QHArt: A }) => {
  const TURN = 8, SEEN = 1.5;
  const face = (g, x, y, r, d, now, covered, s, t) => {
    A.dot(g, x, y, r * 1.14, '#8a5a38'); A.dot(g, x, y, r, '#fffaf0'); for (let i = 0; i < 16; i++) { const a = (i / 16) * A.TAU - Math.PI / 2, k = i % 2 ? 0.93 : 0.86; A.line(g, [[x + Math.cos(a) * r * k, y + Math.sin(a) * r * k], [x + Math.cos(a) * r * 0.97, y + Math.sin(a) * r * 0.97]], '#c9a880', r * 0.025); }
    for (let i = 1; i <= TURN; i++) { const a = (i / TURN) * A.TAU - Math.PI / 2, hit = i === d.goal; if (hit) A.dot(g, x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68, r * 0.17, A.C.honey); A.text(g, i, x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68 + r * 0.075, r * (hit ? 0.25 : 0.2), hit ? A.C.ink : '#b09474'); }
    const a = (now / TURN) * A.TAU - Math.PI / 2; A.line(g, [[x, y], [x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5]], A.C.red, r * 0.06); A.dot(g, x, y, r * 0.08, A.C.red); A.box(g, x - r * 0.13, y - r * 1.36, r * 0.26, r * 0.24, r * 0.07, '#d99a2b');
    if (covered > 0) { const drop = (1 - QH.soft(covered)) * -r * 2.8, w = Math.sin(t * 2.4) * r * 0.02; A.at(g, x, y + drop, () => { A.path(g, 'M-128-60C-120-130 120-130 128-60L140 92C120 124 104 88 82 110C60 130 44 92 18 112C-6 128-26 92-52 112C-76 128-92 90-112 108C-128 118-140 104-140 92Z', '#cf6a4a', '#a04a30', 5); g.strokeStyle = '#ffe2b8'; g.lineWidth = 9; g.beginPath(); for (const i of [-84, -28, 28, 84]) { g.moveTo(i, -96); g.lineTo(i * 1.08 + w, 96); } g.moveTo(-126, -36); g.lineTo(126, -36); g.moveTo(-134, 34); g.lineTo(134, 34); g.stroke(); A.text(g, '?', 0, 34, 110, '#fff4de', { edge: '#a04a30', w: 16 }); }, r / 104); }
  };
  QH.mini({
    id: 'clock', kind: 'timing', real: true, best: 'Closest', easy: true, say: (d) => `Stop at ${d.goal}!`, how: 'Press when it gets there',
    seconds: (d) => d.goal + 2.2, make: (rnd, { level }) => ({ goal: [5, 5, 4, 3][level] }), start: () => ({ p: null }),
    down(s, d, p, t, me) { s.p = Math.round(t * 1000) / 1000; const off = Math.abs(t - d.goal), note = QH.sec(t); s.r = off <= 0.7 * me.ease ? QH.win(1 - off, note) : QH.miss(note, off > 1.4 ? { flop: 'Way off!', fx: 'dizzy' } : {}); },
    over: () => QH.miss('Never pressed', { flop: 'Fell asleep!', fx: 'asleep' }),
    phone(g, s, d, t, me) { face(g, 500, 440, 300, d, s.p ?? t, s.p == null ? QH.clamp((t - SEEN) * 3) : 0, s, t); const y = A.button(g, 500, 890, 92, me.hex, s.p != null); A.text(g, 'Stop', 500, y + 17, 50, '#fff'); },
    tv(g, s, d, t, a) { face(g, 238, 152, 82, d, s.p ?? t, s.p == null || !a.over ? QH.clamp((t - SEEN) * 3) : 0, s, t); a.mitt(g, 84, 274, 0.78, { mood: s.p == null ? 'focus' : 'calm', look: [0.8, 0.1], thumb: s.p == null ? 0.7 + Math.sin(t * 5) * 0.1 : 0 }); if (s.p != null && !a.over) A.text(g, 'Click!', 238, 50, 26, a.dark, { edge: A.C.paper }); },
    bot(b, s, d, t) { b.once('p', d.goal + (b.mem.g ??= b.gauss() * (b.sd * 3.4)), () => b.tap(500, 890)); },
    demo: { d: { goal: 5 }, from: 1.2, to: 5.4, speed: 1.7, do: [[1.2, 700, 700, 0], [4.7, 500, 860, 0], [5.02, 500, 890, 1], [5.2, 500, 890, 0]] },
  });
})(globalThis);
