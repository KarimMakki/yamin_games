/* Do the opposite!  An arrow points one way, you swipe the other way. */
(({ QH, QHArt: A }) => {
  const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]], ALL = 5, REST = 0.16;
  const arrow = (g, x, y, k, dir, hex, t) => A.at(g, x, y, () => {
    g.save(); g.rotate((dir * Math.PI) / 2); A.path(g, 'M0-230L190-20H88V210H-88V-20H-190Z', A.dark(hex, 0.3)); A.path(g, 'M0-208L160-34H74V196H-74V-34H-160Z', hex); g.restore();
    for (const s of [-42, 42]) { A.oval(g, s, -6, 28, 34, '#fff'); A.dot(g, s + DIR[dir][0] * 12, -4 + DIR[dir][1] * 14, 15, A.C.ink); } A.path(g, 'M-26 56Q0 74 26 56', null, A.C.ink, 9);
  }, k);
  QH.mini({
    id: 'opposite', one: true, kind: 'reacting', say: 'Do the opposite!', how: 'Swipe against the arrow', seconds: 7,
    make: (rnd) => { const list = [Math.floor(rnd() * 4)]; while (list.length < ALL) list.push((list.at(-1) + 1 + Math.floor(rnd() * 3)) % 4); return { list }; },
    start: () => ({ i: 0, good: 0, marks: [], last: null, from: 0 }),
    down(s, d, p, t) { s.a = [p.x, p.y]; }, up(s) { s.a = null; },
    move(s, d, p, t, me) {
      if (!s.a || t < s.from) return; const dx = p.x - s.a[0], dy = p.y - s.a[1]; if (Math.max(Math.abs(dx), Math.abs(dy)) < 120) return; s.a = null;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0, ok = dir === (d.list[s.i] + 2) % 4; s.last = [dir, ok, t]; s.good += ok; s.marks.push(ok ? 1 : 0); s.i++; s.from = t + REST;
      if (s.i >= ALL) s.r = s.good >= ALL - 1 ? QH.win((s.good === ALL ? 1 : 0.5) - (t / 7) * 0.45, s.good === ALL ? QH.sec(t / me.pace) : `${s.good} of ${ALL}`) : QH.miss(`${s.good} of ${ALL}`, s.good < 3 ? { flop: 'All mixed up!', fx: 'dizzy' } : {});
    },
    over: (s) => QH.miss(`${s.good} of ${ALL}`),
    phone(g, s, d, t, me) {
      for (let i = 0; i < ALL; i++) { if (i >= s.i) A.dot(g, 300 + i * 100, 80, 24, 'rgba(80,50,20,.15)'); else A.tick(g, 300 + i * 100, 80, i === s.i - 1 && t - s.last[2] < 0.5 ? 34 : 26, !!s.marks[i]); }
      if (s.last && t < s.from) { const k = QH.clamp((t - s.last[2]) / REST), [x, y] = DIR[s.last[0]]; g.globalAlpha = 1 - k; arrow(g, 500 + x * k * 420, 540 + y * k * 420, 1.35, d.list[s.i - 1], me.hex, t); g.globalAlpha = 1; } else if (s.i < ALL) arrow(g, 500, 540, 1.35 * QH.soft((t - s.from) * 9 + 0.5), d.list[s.i], me.hex, t);
    },
    tv(g, s, d, t, a) {
      const now = s.last && t - s.last[2] < 0.45, [x, y] = now ? DIR[s.last[0]] : [0, 0]; A.box(g, 236, 200, 14, 80, 6, '#a86f43'); A.box(g, 168, 34, 150, 170, 26, '#fffaf0', '#d9c09a', 5); if (s.i < ALL) arrow(g, 243, 119, 0.3, d.list[s.i], a.hex, t); else A.tick(g, 243, 119, 40, s.good >= ALL - 1);
      for (let i = 0; i < ALL; i++) A.dot(g, 195 + i * 24, 222, 8, i < s.i ? (s.marks[i] ? A.C.leaf : A.C.red) : 'rgba(80,50,20,.25)'); a.mitt(g, 82 + x * 24, 274 + (y < 0 ? -26 : 0), 0.78, { mood: now ? (s.last[1] ? 'happy' : 'dizzy') : 'focus', look: now ? [x, y] : [0.9, -0.2], lean: x * 0.3, sy: y > 0 ? 0.8 : 1 });
    },
    bot(b, s, d, t, me) { const m = b.mem; if (m.i !== s.i) { m.i = s.i; m.at = Math.max(t, s.from) + b.after() * 1.35; m.dir = b.slip(0.9) ? d.list[s.i] : (d.list[s.i] + 2) % 4; m.on = false; } if (!m.on && t >= m.at && t >= s.from) { m.on = true; m.go = t; b.down(500, 560); } if (m.on && b.held) { const k = (t - m.go) / 0.12, [x, y] = DIR[m.dir]; b.to(500 + x * k * 220, 560 + y * k * 220); if (k >= 1) b.up(); } },
    demo: { d: { list: [1, 0, 3, 0, 0] }, from: 0, to: 2.7, do: [[0, 560, 620, 0], [0.7, 640, 600, 1], [1.1, 300, 600, 0], [1.6, 520, 480, 1], [2.0, 520, 800, 0], [2.7, 560, 640, 0]] },
  });
})(globalThis);
