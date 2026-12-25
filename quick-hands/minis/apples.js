/* Catch the apples!  Slide the basket under the apples, and keep it away from old boots. */
(({ QH, QHArt: A }) => {
  const FALL = 1.45, CATCH = 790, WIDE = 135;
  const boot = (g, x, y, k, turn) => A.at(g, x, y, () => { A.path(g, 'M-26-50H20V6C24 14 52 14 52 34V44H-26Z', '#7a5236', '#4a2f20', 5); A.box(g, -30, 40, 86, 12, 5, '#4a2f20'); A.box(g, -30, -54, 54, 14, 6, '#c9a27a'); A.line(g, [[-8, -24], [16, -18]], '#f0d5a8', 5); A.line(g, [[-8, -8], [18, -2]], '#f0d5a8', 5); }, k, turn);
  const y = (it, t) => { const k = (t - it.at) / FALL; return k < 0 ? null : 40 + (CATCH - 40) * (0.35 * k + 0.65 * k * k); };
  const basket = (g, x, y, k, n) => A.at(g, x, y, () => { for (let i = 0; i < Math.min(5, n); i++) A.thing(g, 'apple', -70 + i * 35, -28 - (i % 2) * 12, 0.75); A.path(g, 'M-125-20H125L96 90H-96Z', '#c48a50', '#8a5a30', 7); g.strokeStyle = '#8a5a30'; g.lineWidth = 5; g.beginPath(); for (const i of [-72, -24, 24, 72]) { g.moveTo(i * 1.2, -16); g.lineTo(i, 86); } g.moveTo(-116, 18); g.lineTo(116, 18); g.moveTo(-106, 54); g.lineTo(106, 54); g.stroke(); A.box(g, -136, -32, 272, 24, 12, '#d9a263', '#8a5a30', 6); }, k);
  const leaves = (g, w, h, k) => { g.fillStyle = '#5f9a50'; g.beginPath(); for (let i = -1; i < 11; i++) { const x = (i * w) / 9; g.moveTo(x + 90 * k, 0); g.arc(x, (i % 2 ? 24 : -6) * k, 90 * k, 0, A.TAU); } g.fill(); g.fillStyle = '#74b062'; g.beginPath(); for (let i = 0; i < 11; i++) { const x = (i * w) / 9 - 30 * k; g.moveTo(x + 50 * k, -30 * k); g.arc(x, -30 * k, 60 * k, 0, A.TAU); } g.fill(); };
  QH.mini({
    id: 'apples', one: true, kind: 'aiming', best: 'Best catcher', easy: true, say: 'Catch the apples!', how: 'Slide the basket. No boots!', seconds: 5.9,
    make: (rnd) => { const kinds = [1, ...QH.shuffle([1, 1, 1, 1, 0, 0], rnd)], list = []; let x = 500; kinds.forEach((ok, i) => { const far = 170 + rnd() * 230; x = x + far > 860 ? x - far : x - far < 140 ? x + far : x + (rnd() < 0.5 ? far : -far); list.push({ ok: !!ok, x: Math.round(x), at: Math.round((0.2 + i * 0.6) * 100) / 100 }); }); return { list }; },
    start: () => ({ x: 500, k: 0, got: 0, bad: 0, off: 0 }),
    down(s, d, p) { s.x = QH.clamp(p.x, 100, 900); }, move(s, d, p) { s.x = QH.clamp(p.x, 100, 900); },
    step(s, d, t, me) {
      const it = d.list[s.k]; if (!it || t < it.at + FALL) return; s.k++; const off = Math.abs(it.x - s.x), hit = off < (it.ok ? WIDE * (me.ease > 1 ? 1.2 : 1) : 105); if (hit) { if (it.ok) { s.got++; s.off += off; } else s.bad++; s.last = [it.ok, t]; } else if (it.ok) s.last = [null, t];
      if (s.k === d.list.length) { const all = d.list.filter((v) => v.ok).length, note = `${s.got} of ${all}`; s.r = s.bad ? QH.miss(s.bad > 1 ? `${s.bad} boots` : 'An old boot', { flop: 'Bonk!', fx: 'dizzy' }) : s.got >= all - 1 ? QH.win((s.got === all ? 1 : 0.5) - s.off / 4000, note) : QH.miss(note); }
    },
    sheet: '#e4efd0',
    phone(g, s, d, t) { d.list.forEach((it, i) => { if (i < s.k) return; const v = y(it, t); if (v == null) return; it.ok ? A.thing(g, 'apple', it.x, v, 1.25, Math.sin(t * 3 + i) * 0.3) : boot(g, it.x, v, 1.35, t * 2 + i); }); g.save(); g.beginPath(); g.roundRect(0, 0, 1000, 300, [60, 60, 0, 0]); g.clip(); leaves(g, 1000, 0, 1); g.restore(); basket(g, s.x, 850, 1.05, s.got); if (s.last && t - s.last[1] < 0.5 && s.last[0] != null) A.tick(g, s.x, 720, 40, s.last[0]); },
    tv(g, s, d, t, a) { const k = 0.26, X = (x) => 50 + x * k; A.path(g, 'M14 300C34 200 26 100 14 20H-20V300Z', '#a86f43'); d.list.forEach((it, i) => { if (i < s.k) return; const v = y(it, t); if (v == null) return; it.ok ? A.thing(g, 'apple', X(it.x), v * 0.17, 0.42, i) : boot(g, X(it.x), v * 0.17, 0.44, t * 2 + i); }); A.at(g, -110, 0, () => leaves(g, 580, 0, 0.42)); const hurt = s.last && t - s.last[1] < 0.6; a.mitt(g, X(s.x), 280, 0.62, { mood: hurt ? (s.last[0] ? 'happy' : s.last[0] === false ? 'dizzy' : 'sad') : 'focus', look: [0, -1], thumb: 0.9 }); basket(g, X(s.x), 146 + (hurt && s.last[0] === false ? 8 : 0), 0.36, s.got); },
    bot(b, s, d, t, me) {
      b.once('go', b.after() * 0.6, () => b.down(500, 800)); if (!b.held) return; const it = d.list[s.k]; if (!it) return; const m = b.mem; if (m.k !== s.k) { m.k = s.k; m.at = Math.max(t, it.at) + b.after() * 0.5; m.off = b.off(34) + (b.slip(0.6) ? (b.rnd() < 0.5 ? -200 : 200) : 0); }
      if (t < m.at) return; let to = it.x + m.off; if (!it.ok) { const next = d.list[s.k + 1]; to = next && Math.abs(next.x - it.x) > 170 ? next.x : it.x > 500 ? it.x - 230 : it.x + 230; if (Math.abs(m.off) > 190) to = it.x; } const v = 1500 * b.quick / 60; b.to(s.x + QH.clamp(to - s.x, -v, v), 800);
    },
    demo: { d: { list: [{ ok: true, x: 300, at: 0 }, { ok: false, x: 340, at: 0.75 }, { ok: true, x: 740, at: 1.0 }, { ok: true, x: 500, at: 99 }] }, from: 0.3, to: 2.8, do: [[0.3, 520, 850, 1], [1.2, 300, 850, 1], [1.6, 300, 850, 1], [2.1, 740, 850, 1], [2.8, 740, 850, 1]] },
  });
})(globalThis);
