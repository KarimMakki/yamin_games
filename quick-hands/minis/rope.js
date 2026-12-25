/* Jump the rope!  One long rope for everybody. Tap just before it comes by. */
(({ QH, QHArt: A }) => {
  const AIR = 0.52, HIGH = 1;
  const air = (me) => AIR * (me.ease > 1 ? 1.3 : 1);
  const height = (s, t, me) => { const j = s.j.at(-1); if (j == null) return 0; const k = (t - j) / air(me); return k > 0 && k < 1 ? 4 * k * (1 - k) * HIGH : 0; };
  /** 0 when the rope is on the ground, growing by one turn until the next beat. */
  const phase = (d, t) => { let i = d.beats.findIndex((b) => b > t); if (i < 0) i = d.beats.length; const next = d.beats[i] ?? d.beats.at(-1) + 0.95, prev = d.beats[i - 1] ?? next - 1; return ((t - prev) / (next - prev)) * A.TAU; };
  const rope = (g, x1, x2, y, mid, w, turn, front) => { const back = Math.sin(turn) > 0; if (back === front) return; const low = mid + Math.cos(turn) * (y - mid); g.strokeStyle = '#c98a3c'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, mid); g.bezierCurveTo(x1 + (x2 - x1) * 0.18, mid + (low - mid) * 1.3, x2 - (x2 - x1) * 0.18, mid + (low - mid) * 1.3, x2, mid); g.stroke(); g.strokeStyle = 'rgba(255,232,180,.7)'; g.lineWidth = w * 0.3; g.setLineDash([w * 1.4, w * 1.8]); g.stroke(); g.setLineDash([]); };
  QH.mini({
    id: 'rope', kind: 'timing', stage: true, same: true, best: 'Smoothest', say: 'Jump the rope!', how: 'Tap to jump, again and again',
    seconds: (d) => d.beats.at(-1) + 0.35, make: (rnd) => { const beats = [1.7]; for (let i = 0; i < 5; i++) beats.push(Math.round((beats.at(-1) + 1.02 - i * 0.07 - rnd() * 0.06) * 100) / 100); return { beats }; },
    start: () => ({ j: [], k: 0, hit: 0, trip: -9, off: 0 }), cues: (d) => d.beats.map((b) => [b, 'swish']),
    down(s, d, p, t, me) { if (s.j.length && t - s.j.at(-1) < air(me) + 0.03) return; s.j.push(t); if (s.j.length > 3) s.j.shift(); },
    step(s, d, t, me) { const b = d.beats[s.k]; if (b == null || t < b + 0.06) return; const j = s.j.findLast((v) => v < b), gap = b - (j ?? -9), ok = gap > 0.03 && gap < air(me) - 0.02; s.k++; if (ok) { s.hit++; s.off += Math.abs(gap - air(me) / 2); } else s.trip = t; },
    over(s, d) { const n = d.beats.length, note = `${s.hit} of ${n}`; return s.hit >= n - 1 ? QH.win((s.hit === n ? 1 : 0.5) - s.off / n, note) : QH.miss(note, s.hit <= 2 ? { flop: 'Tangled!', fx: 'dizzy' } : {}); },
    phone(g, s, d, t, me) {
      const turn = phase(d, t), up = height(s, t, me), hurt = t - s.trip < 0.6; g.fillStyle = '#cfe0a8'; g.beginPath(); g.roundRect(0, 640, 1000, 360, [0, 0, 60, 60]); g.fill(); rope(g, 40, 960, 850, 470, 22, turn, false);
      A.oval(g, 500, 842, 110 - up * 40, 18, 'rgba(40,30,10,.2)'); A.mitt(g, 500, 840 - up * 190, 2, { ...me, t, mood: hurt ? 'dizzy' : up > 0 ? 'happy' : 'focus', sy: up > 0 ? 1.06 : 0.97 }); rope(g, 40, 960, 850, 470, 22, turn, true);
      d.beats.forEach((b, i) => { const x = 500 + (i - (d.beats.length - 1) / 2) * 70; A.dot(g, x, 930, 20, i < s.k ? '#fff' : 'rgba(80,60,20,.18)'); if (i < s.k) A.dot(g, x, 930, 13, i < s.hit ? A.C.leaf : A.C.red); });
    },
    stage(g, t, d, list, o) {
      A.meadow(g, 520); A.cloud(g, 300, 110, 1); A.cloud(g, 1240, 70, 1.3); const turn = o.over ? Math.PI : phase(d, t), swing = Math.cos(turn) * 0.2; rope(g, 120, 1480, 636, 420, 14, turn, false);
      list.forEach(({ s, a, x, me }) => { const up = o.over ? 0 : height(s, t, me), hurt = t - s.trip < 0.6 && !o.over, px = 800 + (x - 800) * 0.84; A.oval(g, px, 634, 52 - up * 18, 9, 'rgba(40,50,10,.22)'); a.mitt(g, px, 632 - up * 125, a.size * 0.95, { mood: hurt ? 'dizzy' : up > 0 ? 'happy' : 'focus', sy: up > 0 ? 1.06 : 0.97 }); });
      rope(g, 120, 1480, 636, 420, 14, turn, true); for (const [x, k] of [[82, 1], [1518, -1]]) A.mitt(g, x, 640, 1.15, { hex: '#a98f78', t, mood: 'happy', look: [k, 0], lean: swing * k, seat: x });
    },
    bot(b, s, d, t, me) { d.beats.forEach((v, i) => { const at = (b.mem['t' + i] ??= b.slip(0.75) ? v + 0.1 : v - air(me) / 2 + b.gauss() * b.sd * 0.55 * me.pace); if (!b.mem['d' + i] && t >= at) { b.mem['d' + i] = true; b.tap(500, 700); } }); },
    demo: { d: { beats: [1.1, 2.1, 3.1] }, from: 0.3, to: 2.6, do: [[0.3, 690, 800, 0], [0.82, 640, 700, 1], [0.92, 640, 700, 0], [1.82, 640, 720, 1], [1.94, 640, 720, 0], [2.6, 690, 800, 0]] },
  });
})(globalThis);
