/* What's gone?  Remember the tray. A magpie takes one thing; pick what is missing. The other choices were never there. */
(({ QH, QHArt: A }) => {
  const SEEN = 2.1, BACK = 2.75, OPT = [[145, 850], [382, 850], [618, 850], [855, 850]];
  const spots = (n) => Array.from({ length: n }, (_, i) => { const top = Math.ceil(n / 2), row = i < top ? 0 : 1, k = row ? i - top : i, c = row ? n - top : top; return [500 + (k - (c - 1) / 2) * 230, 118 + row * 188]; });
  const magpie = (g, x, y, k, t, item) => A.at(g, x, y, () => { const f = Math.sin(t * 14); if (item) A.thing(g, item, 78, 62, 0.8); A.path(g, 'M-60 0L-190-14L-180 26L-60 24Z', '#1d2f42'); A.oval(g, 0, 6, 74, 44, '#22252e'); A.oval(g, 6, 22, 48, 26, '#fffdf6'); A.at(g, -10, -10, () => A.path(g, 'M-36 0L-60-110L34 0Z', '#22384c'), 1, f * 0.5); A.dot(g, 62, -18, 32, '#22252e'); A.path(g, 'M88-26L132-10L88-2Z', '#4a4038'); A.dot(g, 70, -24, 9, '#fff'); A.dot(g, 73, -23, 5, '#111'); }, k);
  const tray = (g, d, t, cx, y, k, over) => A.at(g, cx, y, () => {
    A.box(g, -400, 60, 800, 480, 70, '#8a5a38'); A.box(g, -378, 74, 756, 442, 56, '#d9a766'); const gone = t >= SEEN + 0.3, pos = spots(d.items.length), order = gone ? d.after : d.items.map((_, i) => i);
    order.forEach((i, at) => A.thing(g, d.items[i], pos[at][0] - 500, pos[at][1] + 85, 1.65)); if (over) return;
    const c = t < SEEN ? 0 : t < BACK ? 1 : 1 - QH.soft((t - BACK) * 6); if (c > 0) { const down = t < SEEN + 0.25 ? QH.soft((t - SEEN) * 4) : 1; g.globalAlpha = t >= BACK ? c : 1; g.save(); g.translate(0, (1 - down) * -620); A.box(g, -430, 40, 860, 520, 60, '#5b7fa8'); for (let i = 0; i < 18; i++) A.star(g, -350 + (i % 6) * 140, 130 + Math.floor(i / 6) * 160, 26, '#7fa0c4', i); g.restore(); g.globalAlpha = 1; }
  }, k);
  QH.mini({
    id: 'magpie', kind: 'remembering', stage: true, same: true, say: 'What’s gone?', how: 'Remember, then tap what is missing', seconds: (d, me) => BACK + 3.8 * me.ease,
    make: (rnd, { level }) => { const all = QH.shuffle(d0, rnd), n = 5 + (level > 1 ? 1 : 0), items = all.slice(0, n), gone = Math.floor(rnd() * n), rest = items.map((_, i) => i).filter((i) => i !== gone); return { items, gone, after: level ? QH.shuffle(rest, rnd) : rest, opts: QH.shuffle([items[gone], ...all.slice(n, n + 3)], rnd) }; },
    start: () => ({ pick: null }), cues: () => [[SEEN, 'swish']],
    down(s, d, p, t, me) { if (t < BACK || p.y < 640) return; const i = QH.near(OPT, p.x, p.y, 400); if (i < 0) return; s.pick = i; const ok = d.opts[(i + me.seat) % 4] === d.items[d.gone]; s.r = ok ? QH.win(1 - (t - BACK) / 5, QH.sec((t - BACK) / me.pace)) : QH.miss('Not that one', { flop: 'Never there!' }); },
    over: () => QH.miss(),
    phone(g, s, d, t, me) { tray(g, d, t, 500, 20, 1); if (t >= BACK) OPT.forEach(([x, y], i) => { A.dot(g, x, y + 8, 108, '#d6bd92'); A.dot(g, x, y, 108, s.pick === i ? '#ffe3a0' : '#fff'); A.ring(g, x, y, 104, me.hex, 9); A.thing(g, d.opts[(i + me.seat) % 4], x, y, 1.45); }); else A.text(g, 'Remember these', 500, 850, 70, A.C.soft); },
    stage(g, t, d, list, o) {
      A.box(g, -400, -300, 2400, 1300, 0, '#8fb0a0'); for (let i = -2; i < 12; i++) A.box(g, i * 160, -300, 80, 900, 0, 'rgba(255,255,255,.07)'); A.box(g, -400, 500, 2400, 500, 0, '#a86f43'); A.box(g, -400, 500, 2400, 16, 0, '#c48a50'); tray(g, d, t, 800, -46, 0.98, o.over);
      const k = (t - SEEN - 0.1) / 1.3; if (k > 0 && k < 1 && !o.over) magpie(g, 700 + k * 1000, 210 - k * 260, 1.3, t); if (o.over) { magpie(g, 1330, 160 + Math.sin(t * 3) * 10, 1.35, t * 0.6, d.items[d.gone]); }
      list.forEach(({ s, a, x }) => a.mitt(g, x, 664, a.size * 0.9, { mood: t > SEEN && t < BACK ? 'shock' : s.pick != null ? 'calm' : 'focus', look: [QH.clamp(((k > 0 && k < 1 ? 700 + k * 1000 : 800) - x) / 500, -1, 1), -0.8], thumb: s.pick != null ? 1 : 0.3 }));
    },
    bot(b, s, d, t, me) { const m = b.mem; m.at ??= BACK + b.after() * 2.2; if (t >= m.at && s.pick == null) { let i = [0, 1, 2, 3].find((k) => d.opts[(k + me.seat) % 4] === d.items[d.gone]); if (b.slip(0.95)) i = (i + 1 + Math.floor(b.rnd() * 3)) % 4; b.tap(...OPT[i]); } },
    demo: { d: { items: ['apple', 'key', 'cup', 'fish'], gone: 1, after: [0, 2, 3], opts: ['bell', 'key', 'sock', 'candle'] }, from: 0.7, to: 4.2, speed: 1.35, do: [[0.7, 640, 960, 0], [3.0, 600, 960, 0], [3.5, 390, 870, 1], [3.65, 390, 870, 0], [4.2, 480, 960, 0]] },
  });
  const d0 = ['teapot', 'key', 'candle', 'apple', 'sock', 'bell', 'mushroom', 'fish', 'cup', 'clover', 'spoon', 'button'];
})(globalThis);
