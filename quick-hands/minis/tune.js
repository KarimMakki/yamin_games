/* Copy the tune!  Four keys light up in turn, then you play the same. Every player has another tune, equally long. */
(({ QH, QHArt: A }) => {
  const GAP = 0.55, FROM = 0.45, KEYS = [['#e0604c', 'red'], ['#3f86c6', 'blue'], ['#e9ac2c', 'yellow'], ['#4b9a5b', 'green']], AT = [[265, 265], [735, 265], [265, 735], [735, 735]];
  const ready = (d) => FROM + d.list.length * GAP, key = (d, me, i) => (d.list[i] + me.seat) % 4, NOTE = [0, 2, 4, 7];
  const shape = (g, k, x, y, r, hex) => { if (k === 0) A.dot(g, x, y, r, hex); if (k === 1) A.box(g, x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76, r * 0.25, hex); if (k === 2) A.star(g, x, y + r * 0.08, r * 1.2, hex); if (k === 3) A.poly(g, [[x, y - r * 1.05], [x + r * 1.1, y + r * 0.8], [x - r * 1.1, y + r * 0.8]], hex); };
  QH.mini({
    id: 'tune', kind: 'remembering', say: 'Copy the tune!', how: 'Watch first, then play it', seconds: (d) => ready(d) + 4.6,
    make: (rnd, { level }) => { const list = [Math.floor(rnd() * 4)]; while (list.length < (level > 1 ? 4 : 3)) list.push((list.at(-1) + 1 + Math.floor(rnd() * 3)) % 4); return { list }; },
    start: () => ({ i: 0, hit: null }), cues: (d) => d.list.map((k, i) => [FROM + i * GAP, 'note', NOTE[k]]),
    down(s, d, p, t, me) { if (t < ready(d) - 0.05) { s.soon = t; return; } const k = QH.near(AT, p.x, p.y, 900), ok = k === key(d, me, s.i); s.hit = [k, ok, t]; if (!ok) { s.r = QH.miss(`${s.i} of ${d.list.length}`, { flop: 'Wrong note!' }); return; } s.i++; if (s.i === d.list.length) s.r = QH.win(1 - (t - ready(d)) / 6, QH.sec((t - ready(d)) / me.pace)); },
    over: (s, d) => QH.miss(`${s.i} of ${d.list.length}`),
    phone(g, s, d, t, me) {
      const show = t < ready(d) - 0.05, now = Math.floor((t - FROM) / GAP), lit = show ? (now >= 0 && (t - FROM) % GAP < GAP * 0.72 ? key(d, me, now) : -1) : s.hit && t - s.hit[2] < 0.22 ? s.hit[0] : -1;
      AT.forEach(([x, y], k) => { const on = k === lit, [hex] = KEYS[k], y2 = y + (on ? 12 : 0); A.box(g, x - 215, y - 205, 430, 430, 70, A.dark(hex, 0.45)); A.box(g, x - 215, y2 - 215, 430, 418, 70, on ? A.light(hex, 0.45) : show ? A.mix(hex, '#b9a488', 0.38) : hex); shape(g, k, x, y2, on ? 116 : 92, on ? '#fff' : 'rgba(255,255,255,.62)'); });
      A.dot(g, 500, 500, 106, A.C.paper); if (show) { A.oval(g, 500, 500, 58, 36, '#fff'); A.oval(g, 500, 500, 58, 36, null); A.path(g, 'M438 500Q500 432 562 500Q500 568 438 500Z', '#fff', A.C.ink, 9); A.dot(g, 500, 500, 22, A.C.ink); } else d.list.forEach((_, i) => A.dot(g, 500 + (i - (d.list.length - 1) / 2) * 44, 500, 16, i < s.i ? A.C.leaf : '#dcc49c'));
    },
    tv(g, s, d, t, a) {
      const show = t < ready(d) - 0.05, on = s.hit && t - s.hit[2] < 0.3; A.poly(g, [[158, 150], [340, 164], [340, 226], [158, 240]], '#a86f43'); KEYS.forEach(([hex], k) => { const h = 112 - k * 14, lit = on && s.hit[0] === k; A.box(g, 166 + k * 43, 195 - h / 2 + (lit ? 5 : 0), 36, h, 10, lit ? A.light(hex, 0.5) : hex, A.dark(hex, 0.4), 3); });
      d.list.forEach((_, i) => A.dot(g, 249 + (i - (d.list.length - 1) / 2) * 26, 116, 9, i < s.i ? A.C.leaf : 'rgba(80,50,20,.25)')); a.mitt(g, 84, 274, 0.78, { mood: show ? 'focus' : on ? (s.hit[1] ? 'happy' : 'shock') : 'calm', look: [show ? 0.2 : 0.9, show ? -0.6 : 0.4], thumb: on ? 1 : 0.4, lean: show ? Math.sin(t * 5) * 0.06 : 0 }); A.line(g, [[132 + (on ? 26 + s.hit[0] * 40 : 10), on ? 190 : 130], [126, 200]], '#8a5a38', 7); A.dot(g, 132 + (on ? 26 + s.hit[0] * 40 : 10), on ? 190 : 130, 11, A.C.red);
    },
    bot(b, s, d, t, me) { const m = b.mem; if (t < ready(d)) return; if (m.i !== s.i) { m.i = s.i; m.at = t + b.after() * (s.i ? 0.85 : 1.05); m.k = key(d, me, s.i); if (b.slip(0.33 + s.i * 0.12)) m.k = (m.k + 1 + Math.floor(b.rnd() * 3)) % 4; } if (t >= m.at) { m.at = 99; b.tap(...AT[m.k]); } },
    demo: { d: { list: [0, 1, 3] }, from: 0.4, to: 4.3, speed: 1.35, do: [[0.4, 560, 640, 0], [2.2, 560, 640, 0], [2.55, 300, 300, 1], [2.68, 300, 300, 0], [3.1, 720, 300, 1], [3.22, 720, 300, 0], [3.7, 720, 760, 1], [3.85, 720, 760, 0], [4.3, 640, 640, 0]] },
  });
})(globalThis);
