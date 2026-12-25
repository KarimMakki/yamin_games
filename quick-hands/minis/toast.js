/* Grab the toast!  It pops up when it wants to. Wait, then grab. */
(({ QH, QHArt: A }) => {
  const SEEN = 0.85, jump = (k) => Math.sin(QH.clamp(k / SEEN) * Math.PI);
  const bread = (g, x, y, k, turn = 0, jam) => A.at(g, x, y, () => { A.path(g, 'M-74 80V-20C-112-44-96-96-44-92H44C96-96 112-44 74-20V80Z', '#b06a2c'); A.path(g, 'M-58 68V-26C-88-46-78-78-42-76H42C78-78 88-46 58-26V68Z', jam ? '#d8435a' : '#f0c27a'); if (!jam) { A.dot(g, -22, -8, 6, '#fff3d8'); A.dot(g, 18, 22, 6, '#fff3d8'); } A.dot(g, -24, 4, 7, A.C.ink); A.dot(g, 24, 4, 7, A.C.ink); A.path(g, 'M-14 24Q0 40 14 24', null, A.C.ink, 6); }, k, turn);
  /** The toaster, about 440 by 300, standing on y. */
  const toaster = (g, x, y, k, shake, up, gone, hex, t) => A.at(g, x, y, () => {
    g.translate(Math.sin(t * 46) * shake * 5, 0); if (!gone) bread(g, 0, -262 - up * 330, 1, up * 0.5 * Math.sin(t * 5)); if (up <= 0 && !gone) { g.globalAlpha = 0.45; for (let i = 0; i < 3; i++) { const q = (t * 0.7 + i / 3) % 1; A.dot(g, -70 + i * 70 + Math.sin(t * 3 + i) * 10, -330 - q * 90, 12 + q * 18, '#fff'); } g.globalAlpha = 1; }
    A.box(g, -220, -270, 440, 260, 70, hex); A.box(g, -220, -60, 440, 50, [0, 0, 70, 70], A.dark(hex, 0.2)); g.globalAlpha = 0.3; A.box(g, -180, -238, 210, 34, 17, '#fff'); g.globalAlpha = 1; A.box(g, -150, -284, 300, 28, 14, '#4a3a34'); A.box(g, 214, -210 + (up > 0 || gone ? 0 : 70), 40, 36, 10, '#4a3a34'); A.box(g, -180, -14, 60, 22, 8, '#4a3a34'); A.box(g, 120, -14, 60, 22, 8, '#4a3a34'); A.dot(g, 0, -140, 40, '#fff4de'); A.symbol(g, 'yellow', 0, -140, 46, A.dark(hex, 0.1));
  }, k);
  QH.mini({
    id: 'toast', kind: 'reacting', real: true, easy: true, say: 'Grab the toast!', how: 'Wait... tap when it pops up',
    seconds: (d, me) => d.pop + SEEN * me.ease + 0.05, make: (rnd) => ({ pop: Math.round((1.5 + rnd() * 2.6) * 100) / 100, hop: Math.round((0.7 + rnd() * 0.4) * 100) / 100 }), start: () => ({ p: null }), cues: (d) => [[d.hop, 'rattle'], [d.pop, 'pop']],
    down(s, d, p, t, me) { s.p = t; const ms = t - d.pop; s.r = ms < 0.05 ? QH.miss('Too early', { flop: 'Ouch, hot!', fx: 'soot' }) : ms <= SEEN * me.ease ? QH.win(1 - ms / 1.6, QH.sec(ms)) : QH.miss(); },
    over: () => QH.miss('Too slow', { flop: 'Butterfingers!' }),
    phone(g, s, d, t, me) { const k = t - d.pop, up = s.r?.ok ? 0 : Math.max(0, k > SEEN ? 0 : jump(k)); toaster(g, 500, 900, 1.35, Math.abs(t - d.hop - 0.15) < 0.15 || (k > -0.25 && k < 0) ? 1 : 0, up, s.r?.ok || k > SEEN, me.hex, t); if (s.r?.ok) bread(g, 500, 300, 1.7, Math.sin(t * 3) * 0.08, true); },
    tv(g, s, d, t, a) { const k = t - d.pop, up = Math.max(0, k > SEEN ? 0 : jump(k)), got = s.r?.ok; toaster(g, 252, 270, 0.42, Math.abs(t - d.hop - 0.15) < 0.15 || (k > -0.25 && k < 0) ? 1 : 0, got ? 0 : up, got || k > SEEN, A.mix(a.hex, '#fff1d6', 0.35), t); if (!got && k > SEEN) bread(g, 86, 104, 0.4, 0.3); a.mitt(g, 86, 274, 0.78, { mood: got ? 'happy' : k > 0 && k < 1 ? 'shock' : 'focus', look: [0.9, k > 0 ? -0.8 : 0], thumb: got ? 1 : 0.6 + Math.sin(t * 8) * 0.1 }); if (got) bread(g, 150, 110, 0.44, Math.sin(t * 4) * 0.1, true); },
    bot(b, s, d, t) { b.once('early', b.mem.e ??= b.slip(0.4) ? d.hop + 0.25 + b.rnd() * 0.4 : 99, () => b.tap(500, 600)); b.once('p', d.pop + (b.mem.r ??= b.after()), () => b.tap(500, 600)); },
    demo: { d: { pop: 1.3, hop: 0.5 }, from: 0.3, to: 2.4, do: [[0.3, 720, 720, 0], [1.4, 640, 480, 0], [1.68, 560, 420, 1], [1.85, 560, 420, 0], [2.4, 640, 600, 0]] },
  });
})(globalThis);
