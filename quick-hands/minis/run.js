/* Run!  Left foot, right foot, left, right. The same foot twice gets you nowhere. A race on the TV. */
(({ QH, QHArt: A }) => {
  const foot = (g, x, y, k, side, hex) => A.at(g, x, y, () => { g.scale(side ? 1 : -1, 1); A.path(g, 'M-62-150C-20-190 60-170 70-100C78-40 44 10 50 66C56 140 28 180-14 178C-60 174-66 128-56 78C-46 26-84-20-88-70C-90-108-82-136-62-150Z', hex); }, k);
  QH.mini({
    id: 'run', kind: 'fast', stage: true, aside: true, say: 'Run!', how: 'Left, right, left, right', seconds: 6.2, make: () => ({ need: 20 }), start: () => ({ n: 0, last: -1, at: 0 }),
    down(s, d, p, t, me) { const side = p.x < 500 ? 0 : 1; if (side === s.last) { s.no = t; return; } s.last = side; s.n++; s.at = t; if (s.n >= d.need) s.r = QH.win(1 - t / 8, QH.sec(t / me.pace)); },
    over: (s, d) => QH.miss(`${Math.round((s.n / d.need) * 100)}% there`, s.n < d.need * 0.4 ? { flop: 'Too comfy!', fx: 'asleep' } : {}),
    phone(g, s, d, t, me) { A.box(g, 40, 40, 920, 60, 30, '#e8d2a6'); A.box(g, 40, 40, Math.max(60, 920 * Math.min(1, s.n / d.need)), 60, 30, me.hex); for (const side of [0, 1]) { const x = side ? 745 : 255, next = s.last !== side, on = s.last === side && t - s.at < 0.12; A.box(g, x - 220, 170, 440, 780, 90, A.dark(me.hex, 0.45)); A.box(g, x - 220, on ? 168 : 150, 440, 772, 90, next ? me.hex : A.mix(me.hex, '#b9a488', 0.55)); foot(g, x, on ? 566 : 545, 1.55, side, next ? '#fff' : 'rgba(255,255,255,.5)'); } },
    stage(g, t, d, list, o) {
      A.meadow(g, 250); A.cloud(g, 420, 40, 1.1); A.cloud(g, 1220, 70, 1.4); const n = list.length, top = 262, h = 408 / n; A.box(g, -400, top - 8, 2400, 424, 0, '#c98a5a'); for (let i = 0; i <= n; i++) A.box(g, -400, top + i * h - 3, 2400, 6, 0, '#f3dcb8');
      for (let i = 0; i < 10 * 2; i++) A.box(g, 1420 + (i % 2) * 21, top + Math.floor(i / 2) * 40.8, 21, 20.4, 0, '#fff'), A.box(g, 1420 + ((i + 1) % 2) * 21, top + Math.floor(i / 2) * 40.8 + 20.4, 21, 20.4, 0, '#fff'), A.box(g, 1420 + ((i + 1) % 2) * 21, top + Math.floor(i / 2) * 40.8, 21, 20.4, 0, '#3a2c24'), A.box(g, 1420 + (i % 2) * 21, top + Math.floor(i / 2) * 40.8 + 20.4, 21, 20.4, 0, '#3a2c24');
      const k = Math.min(1.05, h / 150 + 0.18); list.forEach(({ s, a }, i) => { const far = Math.min(1, s.n / d.need), goal = 130 + far * 1335 + (s.r?.ok ? 44 : 0), m = (a.mem.run ??= { x: 130 }); if (t < 0.2) m.x = 130; m.x += (goal - m.x) * 0.18; const moving = t - s.at < 0.3 && !s.r, y = top + (i + 1) * h - 5; if (moving) for (let q = 0; q < 3; q++) A.dot(g, m.x - 60 * k - q * 22, y - 6 - ((t * 60 + q * 9) % 18), 9 - q * 2, 'rgba(255,240,214,.7)'); a.mitt(g, m.x, y - (moving ? Math.abs(Math.sin(s.n * 1.57)) * 12 : 0), k * 0.85, { mood: s.r?.ok ? 'happy' : moving ? 'focus' : t - s.no < 0.4 ? 'shock' : 'calm', lean: moving ? 0.17 : 0, look: [1, 0], thumb: s.last ? 0.9 : 0.2 }); });
    },
    bot(b, s, d, t, me) { const m = b.mem; m.at ??= b.after(); if (t < m.at) return; m.v ??= 0.82 + b.rnd() * 0.4; m.at = t + m.v * (0.15 / b.quick) * (0.8 + b.rnd() * 0.4) * me.pace ** 0.85; const side = b.slip(0.3) ? s.last : s.last === 0 ? 1 : 0; b.tap(side ? 745 : 255, 560); b.lift = t + 0.04; },
    demo: { d: { need: 20 }, from: 0, to: 2.3, do: [[0, 400, 640, 0], ...Array.from({ length: 14 }, (_, i) => [0.25 + i * 0.145, Math.floor(i / 2) % 2 ? 745 : 255, 560, i % 2 ? 0 : 1]), [2.3, 500, 640, 0]] },
  });
})(globalThis);
