/* Everything that is drawn: sky, island, sheep, clouds, mushrooms. Parts that never change are painted once into small pictures (sprites) and reused.
   The scene is seen from above at a slant: a point (x, y, z) of the rules lands on (x, y * TILT - z). */
(function () {
  'use strict';
  const TILT = 0.72, R = SheepRules.T.R, AP = SheepRules.AP, TAU = Math.PI * 2, CREAM = '#fff4dc', INK = '#4a2f22';
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const light = (h, t) => mix(h, '#fff6e0', t), dark = (h, t) => mix(h, '#2a1420', t);
  /** A picture of w by h scene units around the point (ox, oy), painted at `scale` pixels per unit. */
  const sprite = (w, h, ox, oy, scale, paint) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale); const g = c.getContext('2d'); g.scale(scale, scale); g.translate(ox, oy); paint(g); return { c, w, h, ox, oy }; };
  const put = (g, s, x = 0, y = 0) => g.drawImage(s.c, x - s.ox, y - s.oy, s.w, s.h);
  const ball = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }, oval = (g, x, y, a, b, t = 0) => { g.beginPath(); g.ellipse(x, y, a, b, t, 0, TAU); g.fill(); };

  /* ---------- the island ---------- */
  const THEMES = {
    meadow: { sky: ['#79bdd6', '#bfe2dc', '#ffe9c2'], sun: '#fff3c9', cloud: '#fffaf0', shade: '#dfe6e4', grass: ['#b4d068', '#abc95f', '#bcd673'], lip: '#6f9a3c', glow: '#dbeb9d', soil: ['#a86c43', '#8a5233', '#6b3f28'], flowers: ['#fffaf0', '#f7a6b8', '#ffd35e'] },
    donut: { sky: ['#ee9a78', '#f8c78f', '#ffeac4'], sun: '#fff0bd', cloud: '#fff1df', shade: '#f3c9a8', grass: ['#c5cb62', '#bbc258', '#cfd46f'], lip: '#8b9238', glow: '#eef0a0', soil: ['#b06a44', '#8f4f35', '#6d3a2b'], flowers: ['#fff3dd', '#ff9d7a', '#ffdc6b'] },
    twins: { sky: ['#7d76b4', '#d096b4', '#fbd0a9'], sun: '#ffe7c4', cloud: '#fbe9ea', shade: '#d3aec6', grass: ['#a9c67c', '#9fbd72', '#b4d088'], lip: '#648a4a', glow: '#d6e8ae', soil: ['#9a6350', '#7c4a40', '#5e3634'], flowers: ['#fff', '#d9b3f0', '#ffd27d'] },
    mushrooms: { sky: ['#62a99b', '#b9dab6', '#fbedc0'], sun: '#fdf6c8', cloud: '#fbf8e8', shade: '#cfe0cb', grass: ['#9fc46b', '#95bb62', '#abce78'], lip: '#58853f', glow: '#cfe79f', soil: ['#94633f', '#774a30', '#593624'], flowers: ['#fff8e6', '#f3b0a0', '#f6d365'] },
    pond: { sky: ['#8db6d6', '#cfe2ee', '#fdeee0'], sun: '#fffaf0', cloud: '#ffffff', shade: '#d4e1ec', grass: ['#e6eee6', '#dce7e1', '#eff4ea'], lip: '#9fb9b4', glow: '#ffffff', soil: ['#93756a', '#755a55', '#584345'], flowers: ['#c9dbe0', '#d7e4e4', '#c4d8d2'], ice: ['#bfe3f1', '#b5dcee', '#c9e9f4'], snow: true },
    lucky: { sky: ['#6fb2df', '#b9e0ee', '#fff3cf'], sun: '#fff6cf', cloud: '#fffdf4', shade: '#d7e8ee', grass: ['#a3d06e', '#99c764', '#afd97c'], lip: '#559243', glow: '#d4f0a4', soil: ['#ad7347', '#8d5736', '#6c4229'], flowers: ['#fff', '#ffd95e', '#8bc34f'], rainbow: true },
  };
  const V = [[0, -R], [AP, -R / 2], [AP, R / 2], [0, R], [-AP, R / 2], [-AP, -R / 2]].map(([x, y]) => [x, y * TILT]);
  // which corners lie on the side towards each neighbor, in the order of SheepRules.DIRS
  const SIDES = [[1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 1]];
  const hex = (g, grow = 0) => { g.beginPath(); V.forEach(([x, y], i) => { const d = Math.hypot(x, y); g[i ? 'lineTo' : 'moveTo'](x + (x / d) * grow, y + (y / d) * grow); }); g.closePath(); };
  const blade = (g, x, y, s) => { g.moveTo(x, y); g.quadraticCurveTo(x - s * 0.1, y - s * 0.6, x - s * 0.5, y - s); g.moveTo(x, y); g.lineTo(x, y - s * 1.15); g.moveTo(x, y); g.quadraticCurveTo(x + s * 0.1, y - s * 0.6, x + s * 0.5, y - s * 0.9); };
  /** All pictures for one island theme. */
  const land = (name, scale) => {
    const th = THEMES[name], rnd = Cozy.rng(name.length * 77 + 5), w = AP * 2 + 8, h = R * 2 * TILT + 8, r = (a, b) => a + rnd() * (b - a);
    const top = (colors, n, icy) => sprite(w, h, w / 2, h / 2, scale, (g) => {
      hex(g, 1); g.fillStyle = colors[n % 3]; g.fill(); g.save(); g.clip();
      if (icy) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const x = r(-30, 20), y = r(-22, 22), l = r(10, 26); g.lineWidth = r(1.5, 3.5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y - l * 0.35); g.stroke(); } g.restore(); return; }
      g.fillStyle = light(colors[n % 3], 0.18); for (let i = 0; i < 2; i++) oval(g, r(-34, 34), r(-24, 24), r(12, 22), r(6, 10));
      g.strokeStyle = th.lip; g.globalAlpha = 0.6; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < (th.snow ? 1 : 3); i++) blade(g, r(-34, 34), r(-14, 26), r(6, 10)); g.stroke(); g.globalAlpha = 1;
      if (n % 4 === 1) for (let i = 0; i < 2 + (n % 3); i++) { const x = r(-32, 32), y = r(-20, 22), s = r(2.2, 3.2); g.fillStyle = th.flowers[Math.floor(rnd() * 3)]; for (let k = 0; k < 5; k++) ball(g, x + Math.cos(k * 1.257) * s, y + Math.sin(k * 1.257) * s * 0.8, s * 0.8); g.fillStyle = '#e8a33a'; ball(g, x, y, s * 0.65); }
      g.restore();
    });
    const cliff = (n, depth) => sprite(w, depth + 95, w / 2, 0, scale, (g) => {
      const [a, b, c] = [V[4], V[3], V[2]], low = (x) => { const t = x / AP; return R * TILT * (1 - Math.abs(t) * 0.5) + depth * (1 - Math.abs(t) * 0.18); };
      g.beginPath(); g.moveTo(a[0] - 0.7, a[1] - 2); g.lineTo(b[0], b[1] - 2); g.lineTo(c[0] + 0.7, c[1] - 2); const steps = 3, hang = [0, 1, 2, 3].map(() => r(-0.16, 0.12) * depth), edge = AP + 0.7; g.lineTo(edge, low(edge) - depth * 0.1); for (let i = 0; i < steps; i++) { const x = edge - (edge * 2 * i) / steps, x2 = edge - (edge * 2 * (i + 1)) / steps, m = (x + x2) / 2, up = i === steps - 1 ? depth * 0.1 : depth * 0.2; g.bezierCurveTo(x - 2, low(m) + hang[i] + 10, x2 + 2, low(m) + hang[i] + 10, x2, low(x2) - up); } g.closePath(); g.save(); g.clip();
      const f = g.createLinearGradient(0, 20, 0, depth + 50); f.addColorStop(0, th.soil[0]); f.addColorStop(0.5, th.soil[1]); f.addColorStop(1, th.soil[2]); g.fillStyle = f; g.fillRect(-w, 0, w * 2, depth + 90); g.fillStyle = 'rgba(40,16,24,.12)'; g.fillRect(0, 0, w, depth + 90); g.strokeStyle = 'rgba(255,220,170,.16)'; g.lineWidth = 5; for (const v of [0.3, 0.62]) { g.beginPath(); for (let x = -AP - 4; x <= AP + 4; x += 8) g.lineTo(x, R * TILT * (1 - (Math.abs(x) / AP) * 0.5) + depth * v + Math.sin(x * 0.12 + n) * 3); g.stroke(); }
      for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? 'rgba(255,226,180,.2)' : 'rgba(50,20,20,.2)'; const x = r(-42, 42); oval(g, x, low(x) - depth * r(0.15, 0.7), r(4, 10), r(3, 6), r(-0.4, 0.4)); }
      g.restore(); // grass hanging over
      g.fillStyle = th.lip; g.beginPath(); g.moveTo(a[0] - 0.7, a[1] - 3); g.lineTo(b[0], b[1] - 3); g.lineTo(c[0] + 0.7, c[1] - 3); for (let i = 0; i < 8; i++) { const x = AP - (AP * 2 * i) / 8, x2 = AP - (AP * 2 * (i + 1)) / 8, m = (x + x2) / 2, e = (v) => R * TILT * (1 - (Math.abs(v) / AP) * 0.5); g.lineTo(x, e(x) + 5); g.quadraticCurveTo(m, e(m) + r(11, 22), x2, e(x2) + 5); } g.closePath(); g.fill();
    });
    const crack = (n) => sprite(w, h, w / 2, h / 2, scale, (g) => { hex(g, -1); g.save(); g.clip(); const go = (x, y, a, l, wide) => { if (l < 5) return; g.lineWidth = wide; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 3; i++) { a += r(-0.6, 0.6); x += Math.cos(a) * l * 0.4; y += Math.sin(a) * l * 0.4 * TILT; g.lineTo(x, y); } g.stroke(); go(x, y, a + r(0.4, 0.9), l * 0.6, wide * 0.7); go(x, y, a - r(0.4, 0.9), l * 0.6, wide * 0.7); }; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#6b2b1b'; const a0 = r(0, 6); for (let k = 0; k < 3; k++) go(r(-6, 6), r(-4, 4), a0 + k * 2.1, 24, 4.5); g.restore(); });
    return { th, tops: Array.from({ length: 12 }, (_, n) => top(th.grass, n)), ices: th.ice ? [0, 1, 2, 3, 4, 5].map((n) => top(th.ice, n, true)) : [], cliffs: [34, 62, 92].map((d) => [0, 1, 2].map((n) => cliff(n, d))), cracks: [0, 1, 2, 3].map(crack) };
  };
  /** The outlines of what still stands: where the island ends, and where ice meets grass. Made again whenever a tile falls. */
  const coast = (w) => {
    const front = new Path2D(), back = new Path2D(), shore = new Path2D();
    for (const t of w.order) if (t.on) SheepRules.around(w, t).forEach((n, i) => { const [a, b] = SIDES[i].map((k) => [t.x + V[k][0], t.y * TILT + V[k][1]]), p = !n ? (i === 1 || i === 2 ? front : back) : t.ice && !n.ice ? shore : null; if (p) { p.moveTo(...a); p.lineTo(...b); } });
    return { front, back, shore };
  };

  /* ---------- the sky ---------- */
  const puffy = (g, list, color) => { g.fillStyle = color; for (const [x, y, r] of list) ball(g, x, y, r); };
  const CLOUD = [[-52, 0, 22], [-28, -14, 28], [4, -22, 34], [36, -10, 27], [58, 2, 19], [-10, 4, 30], [24, 6, 26]];
  const cloudSprite = (th, scale) => sprite(170, 100, 85, 62, scale, (g) => { puffy(g, CLOUD.map(([x, y, r]) => [x, y + 5, r]), th.shade); g.globalCompositeOperation = 'source-atop'; puffy(g, CLOUD.map(([x, y, r]) => [x - 2, y - 5, r * 0.96]), th.cloud); });
  /** The same cloud in one color, for the sea of clouds below. */
  const bankSprite = (color, scale) => sprite(170, 100, 85, 62, scale, (g) => puffy(g, CLOUD, color));
  /** The still part of the sky, as big as the canvas. cx and cy are the middle of the scene in pixels, k its scale. */
  const sky = (name, W, H, cx, cy, k) => {
    const th = THEMES[name], c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 0, H); th.sky.forEach((s, i) => f.addColorStop([0, 0.5, 0.92][i], s)); g.fillStyle = f; g.fillRect(0, 0, W, H);
    g.translate(cx, cy); g.scale(k, k); const s = g.createRadialGradient(430, -250, 10, 430, -250, 620); s.addColorStop(0, th.sun); s.addColorStop(0.09, th.sun + 'd0'); s.addColorStop(0.12, th.sun + '70'); s.addColorStop(1, th.sun + '00'); g.fillStyle = s; g.fillRect(-1600, -900, 3200, 1800);
    if (th.rainbow) { g.lineWidth = 15; ['#e98074', '#f2b25c', '#f5dc74', '#93c97c', '#7ab8dc', '#ab93d0'].forEach((c, i) => { g.strokeStyle = c; g.globalAlpha = 0.4; g.beginPath(); g.arc(-60, 330, 790 - i * 15, Math.PI, TAU); g.stroke(); }); g.globalAlpha = 1; }
    // little islands far away
    for (const [x, y, z] of [[-640, -170, 1], [655, -60, 0.8], [-700, 130, 0.6], [560, 250, 0.55]]) { g.save(); g.translate(x, y); g.scale(z, z); g.globalAlpha = 0.5; g.fillStyle = mix(th.soil[0], th.sky[1], 0.5); g.beginPath(); g.moveTo(-62, 0); g.lineTo(-30, 34); g.lineTo(-12, 40); g.lineTo(4, 62); g.lineTo(24, 36); g.lineTo(62, 0); g.fill(); g.fillStyle = mix(th.grass[0], th.sky[1], 0.35); oval(g, 0, 0, 66, 15); g.fillStyle = mix(th.lip, th.sky[1], 0.4); ball(g, -18, -26, 15); ball(g, -30, -17, 11); ball(g, -7, -17, 11); g.fillRect(-21, -20, 5, 20); g.restore(); }
    return c;
  };

  /* ---------- sheep ---------- */
  const seeded = (n) => { const r = Cozy.rng(n); return (a, b) => a + r() * (b - a); };
  /** The fleece in four stages: 3 is all fluff, 0 nearly shorn. */
  const fleece = (color, stage, scale) => sprite(124, 104, 62, 62, scale, (g) => {
    const r = seeded(11), full = [0.76, 0.86, 0.95, 1.04][stage], lumps = [], n = 12; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; if (stage < 2 && [1, 5, 8].slice(0, 3 - stage).includes(i)) continue; lumps.push([Math.cos(a) * 34 * full, Math.sin(a) * 22 * full, (14.5 + r(-1, 2)) * (0.6 + full * 0.42)]); }
    const inner = [[-15, -8, 17], [14, -9, 17], [0, 7, 19], [-19, 8, 14], [20, 7, 14]].map(([x, y, s]) => [x * full, y * full, s * full]);
    puffy(g, lumps.map(([x, y, s]) => [x, y, s + 4]), CREAM); g.fillStyle = CREAM; oval(g, 0, 0, 37, 27); g.fillStyle = '#efc9ab'; oval(g, 0, 0, 34, 24);
    for (const [x, y, s] of [...lumps, ...inner]) { const f = g.createRadialGradient(x - s * 0.3, y - s * 0.45, s * 0.1, x, y, s); f.addColorStop(0, light(color, 0.3)); f.addColorStop(0.55, light(color, 0.06)); f.addColorStop(1, dark(color, 0.1)); g.fillStyle = f; ball(g, x, y, s); }
    g.globalCompositeOperation = 'source-atop'; const f = g.createLinearGradient(0, -34, 0, 40); f.addColorStop(0, 'rgba(255,246,220,.16)'); f.addColorStop(0.5, 'rgba(255,255,255,0)'); f.addColorStop(1, 'rgba(40,10,30,.3)'); g.fillStyle = f; g.fillRect(-62, -62, 124, 104);
    g.strokeStyle = dark(color, 0.32); g.globalAlpha = 0.5; g.lineWidth = 2; g.lineCap = 'round'; for (const [x, y, s] of lumps) { g.beginPath(); g.arc(x * 0.98, y, s * 0.55, r(0, 2), r(3.4, 5)); g.stroke(); }
  });
  const look = (color, scale) => { const { hex, symbol } = Cozy.COLORS[color]; return { color, hex, light: light(hex, 0.3), dark: dark(hex, 0.25), path: new Path2D(symbol), ink: ['yellow', 'pink', 'teal'].includes(color) ? '#33201a' : '#fff', stages: [0, 1, 2, 3].map((s) => fleece(hex, s, scale)) }; };

  const eye = (g, x, y, mood, blink) => {
    if (mood === 'happy') { g.beginPath(); g.arc(x, y + 1.5, 4, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); return; }
    if (mood === 'dizzy') { g.beginPath(); for (let a = 0; a < 11; a += 0.6) g.lineTo(x + Math.cos(a) * a * 0.5, y + Math.sin(a) * a * 0.5); g.stroke(); return; }
    if (mood === 'scared') { g.fillStyle = '#fff'; ball(g, x, y - 1, 7); g.lineWidth = 1.8; g.stroke(); g.fillStyle = INK; ball(g, x, y - 1, 2.3); return; }
    if (blink) { g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.stroke(); return; }
    g.fillStyle = '#2d1a14'; oval(g, x, y, 3.8, 5.2); g.fillStyle = '#fff'; ball(g, x + 1.2, y - 2, 1.5);
    if (mood === 'angry') { const s = Math.sign(x) || 1; g.lineWidth = 3; g.beginPath(); g.moveTo(x - s * 5, y - 5); g.lineTo(x + s * 5, y - 9.5); g.stroke(); }
  };
  const head = (g, l, p) => {
    const away = p.sin < -0.45, turn = p.cos * 5.5, hot = p.charge > 0 ? p.charge : 0, flap = p.flap || 0, face = hot ? mix('#fde8cd', '#ef8f6d', hot * 0.75) : '#fde8cd';
    g.lineCap = g.lineJoin = 'round';
    for (const s of [-1, 1]) { g.save(); g.translate(s * 14 - turn * 0.4, -7); g.rotate(s * (0.45 - flap)); g.fillStyle = INK; oval(g, s * 11, 0, 13, 7.2); g.fillStyle = face; oval(g, s * 11, 0, 10.8, 5); if (!away) { g.fillStyle = '#f3b19c'; oval(g, s * 11.5, 0.6, 7, 2.8); } g.restore(); }
    g.fillStyle = INK; oval(g, 0, 0, 19.4, 20.4); g.fillStyle = face; oval(g, 0, 0, 17, 18);
    if (!away) {
      g.fillStyle = hot ? mix('#ffd9c0', '#f7a888', hot) : '#fff3e0'; oval(g, turn, 8, 11.5, 8.4); g.fillStyle = 'rgba(240,120,100,.35)'; ball(g, turn - 12, 4.5, 3.6); ball(g, turn + 12, 4.5, 3.6);
      g.strokeStyle = INK; g.lineWidth = 2.4; eye(g, turn - 6.6, -2.5, p.mood, p.blink); g.lineWidth = 2.4; eye(g, turn + 6.6, -2.5, p.mood, p.blink); g.lineWidth = 2.2;
      g.fillStyle = INK; oval(g, turn, 5.4, 3.4, 2.2);
      if (p.mood === 'scared' || p.mood === 'baa') { g.fillStyle = '#8c2f2a'; oval(g, turn, 12, 4.6, p.mood === 'baa' ? 5 : 6); g.fillStyle = '#f08c86'; oval(g, turn, 14.6, 2.8, 2.4); } else { g.beginPath(); if (p.mood === 'dizzy') { g.moveTo(turn - 5, 12); g.quadraticCurveTo(turn - 2, 9, turn, 12); g.quadraticCurveTo(turn + 2, 15, turn + 5, 12); } else g.arc(turn, 8.6, 3.6, 0.35, Math.PI - 0.35, false); g.stroke(); }
    }
    for (const [x, y, s] of [[-9, -15, 7.5], [9, -15, 7.5], [0, -18, 9]]) { g.fillStyle = CREAM; ball(g, x, y, s + 2); } for (const [x, y, s] of [[-9, -15, 7.5], [9, -15, 7.5], [0, -18, 9]]) { g.fillStyle = l.hex; ball(g, x, y, s); g.fillStyle = l.light; ball(g, x - s * 0.2, y - s * 0.3, s * 0.5); }
  };
  const tail = (g, l, x, y) => { const L = [[-4.5, 2, 5.5], [4.5, 2, 5.5], [0, -4, 6]]; g.fillStyle = CREAM; for (const [a, b, r] of L) ball(g, x + a, y + b, r + 2.4); g.fillStyle = l.hex; for (const [a, b, r] of L) ball(g, x + a, y + b, r); g.fillStyle = l.light; ball(g, x - 1.5, y - 5.5, 2.6); };
  /**
   * One sheep, its feet at the origin. p: face (direction), walk (step phase), stride 0 to 1, rot, sx, sy, wool 0 to 1, charge, mood, blink, kick (legs run in the air), legs, bob.
   */
  const sheep = (g, l, p) => { // p.sin > 0 looks at us
    const cos = (p.cos = Math.cos(p.face)), sin = (p.sin = Math.sin(p.face)), stage = p.wool > 0.8 ? 3 : p.wool > 0.55 ? 2 : p.wool > 0.28 ? 1 : 0, bob = p.bob || 0, low = p.charge > 0 ? p.charge * 5 : 0;
    g.save(); g.translate(0, -40); g.rotate(p.rot || 0); g.translate(0, 40);
    if (p.legs !== false) { // four legs; those further away first
      g.lineCap = 'round'; for (const [x, y, k] of [[-21, -15, 0], [21, -15, Math.PI], [-14, -10, Math.PI], [14, -10, 0]]) { const a = Math.sin(p.walk + k) * (p.kick ? 1 : p.stride), fx = x + a * (p.kick ? 13 : 9) * (Math.abs(cos) > 0.3 ? Math.sign(cos) : 0.4), fy = y + 13 - Math.max(0, Math.cos(p.walk + k)) * (p.kick ? 9 : 7) * (p.kick ? 1 : p.stride); g.strokeStyle = CREAM; g.lineWidth = 13; g.beginPath(); g.moveTo(x, y - 8); g.lineTo(fx, fy - 3); g.stroke(); g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(x, y - 8); g.lineTo(fx, fy - 3); g.stroke(); }
    }
    g.scale(p.sx, p.sy); const hx = cos * (30 + low), hy = -46 + sin * 13 - bob + low * 1.1, headUp = () => { g.save(); g.translate(hx, hy); g.rotate((p.nod || 0) + cos * low * 0.03); head(g, l, p); g.restore(); };
    if (sin < -0.15) headUp();
    if (sin >= 0.2) tail(g, l, -cos * 38, -54 - bob);
    put(g, l.stages[stage], 0, -43 - bob);
    if (sin <= -0.15) tail(g, l, -cos * 34, -29 - bob);
    // the symbol, always readable: it moves away from the head
    const up = Math.max(0, sin), size = 1.62; g.save(); g.translate(-cos * 17, -47 - bob - up * 12 + (sin < 0 ? sin * 7 : 0)); g.scale(size, size); g.translate(-12, -12); g.lineJoin = 'round'; g.strokeStyle = l.dark; g.lineWidth = 3.4; g.stroke(l.path); g.fillStyle = '#fffaf0'; g.fill(l.path); g.restore();
    if (sin >= -0.15) headUp();
    g.restore();
  };

  /* ---------- small things ---------- */
  const mushroom = (g, m, squash) => { const s = m.r / 34; g.save(); g.translate(m.x, m.y * TILT); g.scale(s * (1 + squash * 0.22), s * (1 - squash * 0.3)); g.fillStyle = 'rgba(50,40,30,.2)'; oval(g, 0, 3, 34, 15); g.fillStyle = INK; g.beginPath(); g.roundRect(-15, -34, 30, 40, 13); g.fill(); g.fillStyle = '#fbe9cf'; g.beginPath(); g.roundRect(-12.5, -34, 25, 37.5, 11); g.fill(); const [c, d] = [['#e2723f', '#b9502b'], ['#dd5b4c', '#ab3b35'], ['#e79a3c', '#bd7126']][m.hue]; g.fillStyle = INK; g.beginPath(); g.moveTo(-41, -28); g.bezierCurveTo(-42, -78, 42, -78, 41, -28); g.bezierCurveTo(30, -13, -30, -13, -41, -28); g.fill(); g.fillStyle = d; g.beginPath(); g.moveTo(-38, -29); g.bezierCurveTo(-39, -74, 39, -74, 38, -29); g.bezierCurveTo(28, -16, -28, -16, -38, -29); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(-38, -32); g.bezierCurveTo(-38, -74, 38, -74, 38, -32); g.bezierCurveTo(26, -24, -26, -24, -38, -32); g.fill(); g.fillStyle = '#fff3de'; oval(g, -16, -47, 7.5, 6, -0.4); oval(g, 10, -55, 6, 4.6, 0.2); oval(g, 22, -38, 5.4, 5, 0.5); oval(g, -1, -37, 4, 3.2); g.restore(); };
  const clover = (g, x, y, t, s = 1) => { g.save(); g.translate(x, y); g.scale(s, s); const f = g.createRadialGradient(0, 0, 4, 0, 0, 58); f.addColorStop(0, 'rgba(255,238,150,.95)'); f.addColorStop(1, 'rgba(255,238,150,0)'); g.fillStyle = f; ball(g, 0, 0, 58); g.rotate(Math.sin(t * 2.4) * 0.16); g.strokeStyle = '#a8720f'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(4, 16, 12, 28); g.stroke(); for (const [c, grow] of [['#a8720f', 2.6], ['#f7c437', 0], ['#ffe58a', -4.5]]) { g.fillStyle = c; for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2 + Math.PI / 4); ball(g, -6, -15, 8.6 + grow); ball(g, 6, -15, 8.6 + grow); if (grow > -4) { g.beginPath(); g.moveTo(-14 - grow, -13); g.lineTo(0, 1); g.lineTo(14 + grow, -13); g.fill(); } g.restore(); } } g.restore(); };
  const starPath = new Path2D(Cozy.COLORS.yellow.symbol);
  const star = (g, x, y, t, big) => { const s = (big ? 2.5 : 1.75) * (1 + Math.sin(t * 5) * 0.06); g.save(); g.translate(x, y); g.fillStyle = 'rgba(255,240,170,.4)'; ball(g, 0, 0, s * 16); g.rotate(Math.sin(t * 1.7) * 0.25); g.scale(s, s); g.translate(-12, -12.6); g.lineJoin = 'round'; g.strokeStyle = '#a8720f'; g.lineWidth = 3.4; g.stroke(starPath); g.fillStyle = big ? '#ffdf5e' : '#f9c43c'; g.fill(starPath); g.fillStyle = 'rgba(255,255,255,.65)'; ball(g, 9.6, 9.6, 1.7); g.restore(); };
  /** The cloud somebody rides on after falling, with an edge in their color. */
  const ridden = (color, scale) => sprite(124, 62, 62, 32, scale, (g) => { const L = [[-38, 4, 13], [-22, -3, 17], [0, -5, 19], [22, -3, 17], [39, 4, 13], [-12, 8, 15], [12, 8, 15]]; puffy(g, L.map(([x, y, r]) => [x, y + 1, r + 3.5]), Cozy.COLORS[color].hex); puffy(g, L.map(([x, y, r]) => [x, y + 3, r]), '#dfe6ec'); g.save(); g.beginPath(); for (const [x, y, r] of L) { g.moveTo(x + r, y + 3); g.arc(x, y + 3, r, 0, TAU); } g.clip(); puffy(g, L.map(([x, y, r]) => [x, y - 2, r]), '#fffdf6'); g.restore(); });

  window.SheepArt = { TILT, THEMES, V, hex, mix, light, dark, sprite, put, ball, oval, land, coast, sky, cloudSprite, bankSprite, look, sheep, mushroom, clover, star, ridden, CREAM, INK };
})();
