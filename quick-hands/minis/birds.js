/* Red birds only!  Red birds are round with a crest, blue ones are slim with a long tail. Everybody shares the same sky on the TV. */
(({ QH, QHArt: A }) => {
  const at = (b, t) => { const k = t - b.at; return k < 0 ? null : [b.dir > 0 ? -110 + b.v * k : 1110 - b.v * k, b.y + Math.sin(k * 3 + b.at * 9) * 26]; };
  const bird = (g, b, t, k = 1) => {
    const flap = Math.sin(t * 15 + b.at * 7) * 0.7;
    if (b.dir < 0) g.scale(-1, 1); if (k !== 1) g.scale(k, k);
    if (b.red) { A.path(g, 'M-52-6L-92-22L-88 10Z', '#a83226'); A.path(g, 'M8-52L-4-88L18-66L30-90L34-54Z', '#a83226'); A.dot(g, 0, 0, 60, '#dc4a38'); A.oval(g, 6, 24, 38, 30, '#f7b79c'); A.path(g, 'M54-12L90 2L54 16Z', A.C.honey); A.dot(g, 28, -18, 13, '#fff'); A.dot(g, 32, -17, 7, A.C.ink); A.at(g, -14, 2, () => A.oval(g, -8, -22, 24, 34, '#b93a2b', -0.3), 1, flap); }
    else { A.path(g, 'M-40-2L-150-34L-112-2L-150 26Z', '#24598f'); A.oval(g, 0, 0, 66, 34, '#3f86c6'); A.oval(g, 10, 14, 42, 17, '#d9ecf5'); A.path(g, 'M58-10L104-4L58 6Z', '#4a3a34'); A.dot(g, 42, -10, 8, '#fff'); A.dot(g, 44, -9.5, 4.5, A.C.ink); A.at(g, -8, -6, () => A.path(g, 'M-26 0L-40-74L26 0Z', '#24598f'), 1, flap * 0.7); }
  };
  QH.mini({
    id: 'birds', kind: 'reacting', stage: true, easy: true, say: 'Red birds only!', how: 'Tap red. Leave blue', seconds: 5.6,
    make: (rnd, { level }) => { const kinds = QH.shuffle([1, 1, 1, 1, 0, 0, 0, ...(level > 1 ? [0] : [])], rnd), lanes = [190, 390, 590, 790], list = []; let lane = 0; kinds.forEach((red, i) => { lane = (lane + 1 + Math.floor(rnd() * 3)) % 4; list.push({ red: !!red, at: Math.round((0.15 + i * 0.44 + rnd() * 0.14) * 100) / 100, y: lanes[lane], dir: rnd() < 0.5 ? 1 : -1, v: Math.round(400 + rnd() * 110) }); }); return { list }; },
    start: () => ({ got: [], bad: [], n: 0 }),
    down(s, d, p, t, me) {
      const i = QH.near(d.list.map((b, k) => (s.got.includes(k) || s.bad.includes(k) ? null : at(b, t))), p.x, p.y, 155); s.last = [i, t]; if (i < 0) return;
      if (d.list[i].red) s.got.push(i); else s.bad.push(i); if (s.got.length === d.list.filter((b) => b.red).length && !s.bad.length) s.r = QH.win(1 - t / 8, QH.sec(t / me.pace));
    },
    over(s, d) { const reds = d.list.filter((b) => b.red).length; return s.bad.length ? QH.miss(s.bad.length > 1 ? `${s.bad.length} blue ones` : 'A blue one', { flop: 'Wrong bird!', fx: s.bad.length > 1 ? 'dizzy' : undefined }) : s.got.length >= reds - 1 ? QH.win(0.2, `${s.got.length} of ${reds}`) : QH.miss(`${s.got.length} of ${reds}`); },
    sheet: '#cfe8ea',
    phone(g, s, d, t) {
      A.cloud(g, 240, 200, 1.4); A.cloud(g, 760, 520, 1.7); A.cloud(g, 300, 860, 1.2);
      d.list.forEach((b, i) => { const p = at(b, t); if (!p || p[0] < -160 || p[0] > 1160) return; const got = s.got.includes(i), bad = s.bad.includes(i); g.save(); g.translate(...p); if (got) { A.ring(g, 0, 0, 88, '#fff', 12); g.globalAlpha = 0.45; } if (bad) g.rotate(Math.sin(t * 30) * 0.12); bird(g, b, t, 1.12); g.restore(); if (got || bad) A.tick(g, p[0], p[1] - 96, 34, got); });
    },
    stage(g, t, d, list, o) {
      A.meadow(g, 560); A.cloud(g, 260, 120, 1.5); A.cloud(g, 900, 60, 1.2); A.cloud(g, 1380, 170, 1.4);
      d.list.forEach((b, i) => { const p = at(b, t); if (!p || p[0] < -160 || p[0] > 1160) return; const x = p[0] * 1.6, y = p[1] * 0.46 - 6; g.save(); g.translate(x, y); bird(g, b, t, 0.92); g.restore(); list.filter((q) => q.s.got.includes(i) || q.s.bad.includes(i)).forEach(({ a }, k, all) => { const px = x + (k - (all.length - 1) / 2) * 34; A.dot(g, px, y + 78, 18, '#fff'); A.dot(g, px, y + 78, 15, a.hex); A.symbol(g, a.color, px, y + 78, 18); }); });
      list.forEach(({ s, a, x }) => { const next = d.list.map((b) => at(b, t)).find((p) => p && p[0] > 60 && p[0] < 940), k = s.last ? t - s.last[1] : 9; a.mitt(g, x, 650 - (k < 0.35 ? Math.sin((k / 0.35) * Math.PI) * 60 : 0), a.size * 0.9, { mood: k < 0.6 && d.list[s.last[0]] ? (d.list[s.last[0]].red ? 'happy' : 'shock') : 'focus', look: [next ? QH.clamp((next[0] * 1.6 - x) / 500, -1, 1) : 0, -1], thumb: k < 0.35 ? 1 : 0.3 }); });
    },
    bot(b, s, d, t, me) { d.list.forEach((v, i) => { const at0 = (b.mem[i] ??= v.at + 0.42 + b.after() * 1.1 + (b.slip(0.8) ? 9 : 0)), dumb = (b.mem['b' + i] ??= !v.red && b.slip(0.35)); if ((v.red || dumb) && !s.got.includes(i) && !s.bad.includes(i) && t >= at0 && !b.held) { const p = at(v, t); if (p[0] > 40 && p[0] < 960) { b.tap(QH.clamp(p[0] + b.off(38), 0, 1000), p[1] + b.off(38)); b.mem[i] = t + 0.45 * me.pace; } } }); },
    demo: { d: { list: [{ red: true, at: 0, y: 330, dir: 1, v: 420 }, { red: false, at: 0.5, y: 700, dir: -1, v: 420 }, { red: true, at: 1.1, y: 380, dir: -1, v: 430 }, { red: true, at: 9, y: 0, dir: 1, v: 1 }] }, from: 0.3, to: 2.8, do: [[0.3, 600, 640, 0], [1.25, 420, 340, 1], [1.35, 420, 340, 0], [2.4, 560, 380, 1], [2.5, 560, 380, 0], [2.8, 640, 600, 0]] },
  });
})(globalThis);
