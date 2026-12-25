/* Pour the tea!  Hold to pour, let go just before the cup spills. */
(({ QH, QHArt: A }) => {
  const GOOD = 0.8;
  /** Cup with its rim at y and height h. */
  const cup = (g, x, y, w, h, v, spill, t) => {
    A.ring(g, x + w * 0.56, y + h * 0.42, h * 0.24, '#fffdf6', h * 0.1); A.ring(g, x + w * 0.56, y + h * 0.42, h * 0.24, '#d9c4a0', h * 0.02); A.oval(g, x, y + h * 1.02, w * 0.62, h * 0.1, '#e6cfa6'); A.oval(g, x, y + h * 0.99, w * 0.6, h * 0.09, '#fffdf6');
    const shape = (k) => { g.beginPath(); g.moveTo(x - w * 0.5, y); g.bezierCurveTo(x - w * 0.48, y + h * 0.7, x - w * 0.3, y + h * 0.98, x - w * 0.2, y + h * 0.98); g.lineTo(x + w * 0.2, y + h * 0.98); g.bezierCurveTo(x + w * 0.3, y + h * 0.98, x + w * 0.48, y + h * 0.7, x + w * 0.5, y); g.closePath(); if (k) g.clip(); };
    g.save(); shape(true); g.fillStyle = '#fffdf6'; g.fillRect(x - w, y, w * 2, h); g.fillStyle = '#ffe3a0'; g.fillRect(x - w, y + h * 0.04, w * 2, h * (1 - GOOD) * 0.94); const top = y + h * (0.97 - Math.min(1, v) * 0.95); g.fillStyle = '#b8702f'; g.beginPath(); g.moveTo(x - w, y + h); for (let i = -10; i <= 10; i++) g.lineTo(x + (i / 10) * w * 0.55, top + Math.sin(i * 1.3 + t * 7) * h * 0.008); g.lineTo(x + w, y + h); g.fill(); g.fillStyle = 'rgba(255,220,150,.35)'; g.fillRect(x - w, top, w * 2, h * 0.03); g.restore();
    shape(); g.strokeStyle = '#d9c4a0'; g.lineWidth = h * 0.022; g.stroke(); A.line(g, [[x - w * 0.5, y], [x + w * 0.5, y]], '#d9c4a0', h * 0.03);
    if (spill) for (const [q, l] of [[-0.46, 0.8], [-0.2, 0.55], [0.1, 0.72], [0.42, 0.9]]) A.line(g, [[x + q * w, y], [x + q * w * 1.02, y + h * l]], '#b8702f', h * 0.07);
  };
  const pot = (g, x, y, k, tilt, hex) => A.at(g, x, y, () => { A.ring(g, 92, -6, 46, A.dark(hex, 0.2), 18); A.path(g, 'M-70 26C-130 18-116-46-150-54L-128-68C-92-60-84-26-58-22Z', A.dark(hex, 0.12)); A.oval(g, 4, 10, 92, 78, hex); A.box(g, -46, -78, 100, 22, 11, A.dark(hex, 0.2)); A.dot(g, 4, -86, 15, A.C.gold); A.star(g, 4, 14, 34, A.light(hex, 0.75)); }, k, tilt);
  const flow = (g, x, y, y2, w) => { const s = g.createLinearGradient(x - w, 0, x + w, 0); s.addColorStop(0, '#a35f24'); s.addColorStop(0.5, '#d08a45'); s.addColorStop(1, '#a35f24'); g.fillStyle = s; g.beginPath(); g.roundRect(x - w / 2, y, w, y2 - y, w / 2); g.fill(); };
  QH.mini({
    id: 'tea', one: true, kind: 'timing', best: 'Best pourer', easy: true, say: 'Pour the tea!', how: 'Hold. Let go before it spills', seconds: 5.5,
    make: (rnd) => ({ rate: 0.34 + rnd() * 0.12 }), start: () => ({ v: 0, on: false }),
    down(s) { s.on = true; },
    up(s) { s.on = false; if (s.v < 0.25) return; const note = `${Math.round(s.v * 100)}% full`; s.r = s.v >= GOOD ? QH.win((s.v - GOOD) / (1 - GOOD), note) : QH.miss(note, s.v < 0.5 ? { flop: 'One sip!' } : {}); },
    step(s, d, t, me, dt) { if (!s.on) return; s.v += d.rate * dt * (0.8 + s.v * 0.5); if (s.v > 1) { s.v = 1.04; s.on = false; s.r = QH.miss('Spilled', { flop: 'Soaked!', fx: 'wet' }); } },
    over(s) { this.up(s); return s.r || QH.miss('Empty cup'); },
    phone(g, s, d, t, me) { cup(g, 480, 470, 560, 430, s.v, s.r?.fx, t); if (s.on) flow(g, 480, 262, 900 - s.v * 410, 34); pot(g, 720, 190, 1.55, s.on ? -0.34 : 0, me.hex); },
    tv(g, s, d, t, a) { cup(g, 238, 158, 128, 104, s.v, s.r?.fx, t); if (s.on) flow(g, 238, 88, 258 - s.v * 98, 9); pot(g, 294, 66, 0.4, s.on ? -0.34 : 0, a.hex); a.mitt(g, 84, 274, 0.78, { mood: s.on ? (s.v > 0.75 ? 'shock' : 'focus') : 'calm', look: [0.8, 0], thumb: s.on ? 0.8 : 0.2 }); },
    bot(b, s, d, t, me) { b.once('go', b.after() * 0.9, () => b.down(500, 600)); b.mem.at ??= b.slip(0.8) ? (b.rnd() < 0.6 ? 1.1 : 0.6) : Math.min(1.03, 0.94 + b.off(0.035)); if (s.on && s.v >= b.mem.at) b.up(); },
    demo: { d: { rate: 0.5 }, from: 0, to: 2.4, do: [[0, 680, 700, 0], [0.3, 500, 640, 1], [2.05, 500, 640, 0], [2.4, 640, 700, 0]] },
  });
})(globalThis);
