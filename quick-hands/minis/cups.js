/* Follow the pea!  Three cups swap places. Big on the TV and the same on every phone. */
(({ QH, QHArt: A }) => {
  const FROM = 1.25, SX = [190, 500, 810];
  const gap = (d) => d.gap, done = (d) => FROM + d.swaps.length * gap(d) + 0.1;
  /** Where cup i is: [slot position from 0 to 2, in front?]. */
  const place = (d, i, t) => { let slot = i; for (let n = 0; n < d.swaps.length; n++) { const [a, b] = d.swaps[n], k = (t - FROM - n * gap(d)) / gap(d); if (k <= 0) break; const to = slot === a ? b : slot === b ? a : slot; if (k < 1) { const e = QH.soft(k * 1.12); return [QH.mix(slot, to, e), slot === to ? 0 : Math.sin(e * Math.PI) * (slot === a ? 1 : -1)]; } slot = to; } return [slot, 0]; };
  const final = (d) => place(d, d.pea, 999)[0];
  const cup = (g, x, y, k, up, hex, sad) => A.at(g, x, y, () => { if (up < 1) A.oval(g, 0, 6, 128, 26, 'rgba(60,30,10,.22)'); g.translate(0, -up * 190); g.rotate(up * 0.24); A.path(g, 'M-84-250H84L122 0H-122Z', hex, A.dark(hex, 0.4), 7); A.box(g, -132, -30, 264, 36, 16, A.light(hex, 0.25), A.dark(hex, 0.4), 7); A.oval(g, 0, -250, 84, 18, A.light(hex, 0.3)); A.star(g, 0, -140, 40, A.light(hex, 0.6)); }, k);
  const scene = (g, d, t, y, X, k, up) => { const list = [0, 1, 2].map((i) => [i, ...place(d, i, t)]).sort((a, b) => a[2] - b[2]); for (const [i, slot, z] of list) { const x = X(slot), yy = y + z * 62 * k, open = up(i, Math.round(slot)); if (i === d.pea && open > 0.02) { A.dot(g, x, yy - 26 * k, 34 * k, '#6fae4e'); A.oval(g, x - 9 * k, yy - 40 * k, 9 * k, 6 * k, '#d3efb8'); } } for (const [i, slot, z] of list) cup(g, X(slot), y + z * 62 * k, k * (1 + z * 0.07), up(i, Math.round(slot)), '#cf7a4a'); };
  const first = (t) => QH.clamp(1 - Math.abs(t - 0.45) / 0.35 + 0.55) * (t < 0.95 ? 1 : 0);
  QH.mini({
    id: 'cups', kind: 'remembering', stage: true, same: true, say: 'Follow the pea!', how: 'Then tap its cup', seconds: (d, me) => done(d) + 2.6 * me.ease,
    make: (rnd, { level }) => { const swaps = []; for (let i = 0; i < 4 + level; i++) { const all = [[0, 1], [1, 2], [0, 2]].filter((p) => !swaps.at(-1) || p.some((v, k) => v !== [...swaps.at(-1)].sort()[k])), p = all[Math.floor(rnd() * all.length)]; swaps.push(rnd() < 0.5 ? p : [p[1], p[0]]); } return { pea: Math.floor(rnd() * 3), gap: 0.56, swaps }; },
    start: () => ({ pick: null }), cues: (d) => d.swaps.map((_, i) => [FROM + i * d.gap, 'slide']),
    down(s, d, p, t, me) { if (t < done(d) - 0.12) return; s.pick = QH.near(SX.map((x) => [x, 0]), p.x, 0, 9999); s.at = t; s.r = s.pick === final(d) ? QH.win(1 - (t - done(d)) / 4, QH.sec(Math.max(0, t - done(d)) / me.pace)) : QH.miss('Empty cup', { flop: 'Nothing there!' }); },
    over: () => QH.miss('No cup picked'),
    sheet: '#f3dcb2',
    phone(g, s, d, t, me) { A.oval(g, 500, 640, 480, 230, '#e5c48c'); scene(g, d, t, 700, (v) => QH.mix(SX[0], SX[2], v / 2), 1.02, (i, slot) => (s.pick != null ? (slot === s.pick ? QH.soft((t - s.at) * 5) : 0) : i === d.pea ? first(t) : 0)); if (t >= done(d) && s.pick == null) SX.forEach((x) => A.ring(g, x, 860, 34, me.hex, 12)); },
    stage(g, t, d, list, o) {
      A.box(g, -400, -300, 2400, 1300, 0, '#5a4a6e'); for (let i = 0; i < 9; i++) A.oval(g, i * 200, -40, 118, 150, i % 2 ? '#70598a' : '#7d6499'); A.box(g, 130, 392, 1340, 60, 30, '#8a5a38'); A.oval(g, 800, 400, 690, 96, '#c48a50'); A.oval(g, 800, 392, 660, 80, '#dba566');
      const X = (v) => 420 + v * 380, end = final(d); scene(g, d, t, 412, X, 0.98, (i, slot) => (o.over ? QH.soft(o.t * 3) : i === d.pea ? first(t) : 0)); if (t >= done(d) && !o.over) A.text(g, 'Which cup?', 800, 74, 62, A.C.cream, { edge: '#3a2c4a' });
      list.forEach(({ s, a, x }) => { const [slot] = place(d, d.pea, t); a.mitt(g, x, 664, a.size * 0.9, { mood: s.pick != null ? 'calm' : t > done(d) ? 'focus' : 'calm', look: [QH.clamp((X(s.pick ?? slot) - x) / 500, -1, 1) * (s.pick != null || t < done(d) ? 1 : Math.sin(t * 6)), -0.9], thumb: s.pick != null ? 1 : 0.3 }); if (s.pick != null && o.over) A.symbol(g, a.color, X(s.pick) + (a.seat - (list.length - 1) / 2) * 34, 480, 30, A.light(a.hex, 0.25)); });
    },
    bot(b, s, d, t) { const m = b.mem; m.at ??= done(d) + b.after() * 1.2; if (t >= m.at && s.pick == null) { let c = final(d); if (b.slip(0.2 * d.swaps.length)) c = (c + 1 + Math.floor(b.rnd() * 2)) % 3; b.tap(SX[c], 560); } },
    demo: { d: { pea: 0, gap: 0.62, swaps: [[0, 1], [1, 2]] }, from: 0.1, to: 3.6, speed: 1.2, do: [[0.1, 640, 900, 0], [2.6, 700, 880, 0], [3.0, 800, 640, 1], [3.15, 800, 640, 0], [3.6, 800, 760, 0]] },
  });
})(globalThis);
