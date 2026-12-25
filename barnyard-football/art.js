/* Every drawing of the game, on a canvas. Used by the big screen and by the phones (phone.js loads this file too).
   Things seen from above face to the right; faces and emblems look at you. Sizes are for an animal of about 60 across. */
(function (root) {
  'use strict';
  const { PI, sin, cos, abs, min, max } = Math, TAU = PI * 2, LINE = '#3a2219';
  const TEAMS = [
    { id: 0, name: 'Foxes', hex: '#f5801f', dark: '#a84a0c', light: '#ffd9ae', scarf: 'orange scarf' },
    { id: 1, name: 'Badgers', hex: '#2b2527', dark: '#1a1517', light: '#ffffff', scarf: 'striped scarf' },
  ];
  const WOOL = '#f8ecd4', PINK = '#f3aaa6', PINK2 = '#e98d8b', TAN = '#c3a27a', TAN2 = '#a37f58', HEN = '#fffaf0';

  const oval = (g, x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); };
  const ink = (g, fill, w = 2.6) => { g.fillStyle = fill; g.fill(); if (w) { g.strokeStyle = LINE; g.lineWidth = w; g.stroke(); } };
  const shape = (g, pts) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); };
  const eye = (g, x, y, r, look = 0, shut = false) => { if (shut) { g.beginPath(); g.moveTo(x - r * 0.6, y - r * 0.6); g.lineTo(x + r * 0.6, y + r * 0.6); g.moveTo(x + r * 0.6, y - r * 0.6); g.lineTo(x - r * 0.6, y + r * 0.6); g.strokeStyle = LINE; g.lineWidth = r * 0.5; g.stroke(); return; } g.fillStyle = '#fff'; oval(g, x, y, r, r); g.fill(); g.strokeStyle = LINE; g.lineWidth = r * 0.28; g.stroke(); g.fillStyle = '#231512'; oval(g, x + r * 0.28 + look, y, r * 0.56, r * 0.56); g.fill(); g.fillStyle = '#fff'; oval(g, x + r * 0.42 + look, y - r * 0.2, r * 0.18, r * 0.18); g.fill(); };

  /** A band of scarf along the current path: plain orange, or black and white stripes. */
  const scarf = (g, team, w) => {
    g.lineCap = 'butt'; g.lineJoin = 'round'; g.setLineDash([]); g.strokeStyle = LINE; g.lineWidth = w + 4.4; g.stroke();
    if (team) { g.strokeStyle = '#fffdf5'; g.lineWidth = w; g.stroke(); g.strokeStyle = '#231d1f'; g.setLineDash([w * 0.56, w * 0.56]); g.stroke(); g.setLineDash([]); }
    else { g.strokeStyle = '#f5801f'; g.lineWidth = w; g.stroke(); g.strokeStyle = '#ffa851'; g.lineWidth = w * 0.24; g.stroke(); }
  };

  /* ---------- the four players, from above, facing right ---------- */
  const paths = {}; const symbol = (color) => (paths[color] = paths[color] || new Path2D(Cozy.COLORS[color].symbol));
  const feet = (g, o, spots, color, a = 6.5, b = 5) => { const k = 8.5 * min(1, o.speed || 0); spots.forEach(([x, y], i) => { oval(g, x + sin((o.run || 0) + (i === 0 || i === 3 ? 0 : PI)) * k, y, a, b); ink(g, color, 2.2); }); };
  /** The blanket carries the player's color and symbol. The symbol stays upright on the screen, whichever way the animal runs. */
  const blanket = (g, o, a, b, x = -7) => {
    if (!o.color) return; g.beginPath(); g.roundRect(x - a, -b, a * 2, b * 2, 9); g.fillStyle = Cozy.COLORS[o.color].hex; g.fill(); g.strokeStyle = LINE; g.lineWidth = 5.4; g.stroke(); g.strokeStyle = '#fff6e2'; g.lineWidth = 2.8; g.stroke();
    g.save(); g.translate(x, 0); g.rotate(-(o.angle || 0)); g.scale(1.06, 1.06); g.translate(-12, -12); g.fillStyle = '#fff'; g.fill(symbol(o.color)); g.restore();
  };
  const neck = (g, o, x, half, w = 12.5) => {
    if (o.team == null) return; const s = o.speed || 0, t = o.time || 0, wave = sin(t * (5 + s * 9)) * (2 + s * 3);
    for (const [k, len] of [[1, 31], [0.72, 24]]) { g.beginPath(); g.moveTo(x, half * k); g.quadraticCurveTo(x - len * 0.5, half * k + 8 - s * 4 + wave * 0.5, x - len, half * k + 11 - s * 7 - wave + (k < 1 ? -7 : 3)); scarf(g, o.team, w * 0.86); }
    g.beginPath(); g.moveTo(x - 2, -half); g.quadraticCurveTo(x + 8, 0, x - 2, half); scarf(g, o.team, w);
  };
  const BODY = {
    sheep(g, o) {
      feet(g, o, [[13, -20], [13, 20], [-20, -20], [-20, 20]], '#43332e');
      const puff = [[-28, 0, 9], [-22, -14, 12], [-22, 14, 12], [-6, -20, 12.5], [-6, 20, 12.5], [10, -16, 12], [10, 16, 12], [17, 0, 12]]; g.beginPath(); for (const [x, y, r] of puff) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.strokeStyle = LINE; g.lineWidth = 5; g.stroke(); g.fillStyle = WOOL; g.fill(); oval(g, -6, 0, 24, 18); g.fill();
      g.strokeStyle = '#dcc7a0'; g.lineWidth = 2; g.beginPath(); for (const [x, y] of [[-25, -10], [-25, 10], [-4, -24], [-4, 24], [12, -19], [12, 19]]) { g.moveTo(x + 4, y); g.arc(x, y, 4, 0, 3.6); } g.stroke();
      blanket(g, o, 14, 15, -8); neck(g, o, 14, 17);
      for (const s of [-1, 1]) { oval(g, 24, s * 15, 5, 9, s * 0.5); ink(g, '#5a453d', 2.2); } oval(g, 30, 0, 14, 11.5); ink(g, '#5a453d'); g.beginPath(); for (const [x, y, r] of [[20, -5, 6.5], [20, 5, 6.5], [25, 0, 6.5]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fillStyle = WOOL; g.fill();
      eye(g, 33, -6, 4, 0, o.dizzy); eye(g, 33, 6, 4, 0, o.dizzy); g.fillStyle = '#2f211d'; oval(g, 42, -2.4, 1.2, 1.2); g.fill(); oval(g, 42, 2.4, 1.2, 1.2); g.fill();
    },
    pig(g, o) {
      feet(g, o, [[15, -21], [15, 21], [-19, -21], [-19, 21]], '#c96f6d'); g.strokeStyle = LINE; g.lineWidth = 6; g.lineCap = 'round'; const w = sin((o.time || 0) * 9) * 3; for (const [c, l] of [[LINE, 6.4], [PINK2, 3]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(-29, 0); g.bezierCurveTo(-40, -8 + w, -42, 7 + w, -35, 4 + w); g.stroke(); }
      oval(g, -3, 0, 31, 25.5); ink(g, PINK); g.fillStyle = 'rgba(255,255,255,.28)'; oval(g, -6, -13, 17, 6); g.fill(); blanket(g, o, 15, 18, -9); neck(g, o, 15, 21, 13);
      oval(g, 25, 0, 16, 16); ink(g, PINK); for (const s of [-1, 1]) { shape(g, [17, s * 9, 14, s * 23, 28, s * 14]); g.lineJoin = 'round'; ink(g, PINK2, 2.4); }
      oval(g, 38, 0, 6, 9); ink(g, PINK2, 2.4); g.fillStyle = '#7d3b3d'; oval(g, 39.5, -3.4, 1.7, 2.1); g.fill(); oval(g, 39.5, 3.4, 1.7, 2.1); g.fill(); eye(g, 28, -8, 3.9, 0, o.dizzy); eye(g, 28, 8, 3.9, 0, o.dizzy);
    },
    chicken(g, o) {
      const k = min(1, o.speed || 0) * 11; g.strokeStyle = LINE; g.lineCap = 'round'; for (const s of [-1, 1]) { const x = 2 + sin((o.run || 0) * 1.25 + (s > 0 ? PI : 0)) * k; for (const [c, w] of [[LINE, 6], ['#f0a52c', 3]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - 6, s * 11); g.lineTo(x + 5, s * 11); g.moveTo(x + 11, s * 16); g.lineTo(x + 5, s * 11); g.lineTo(x + 12, s * 9); g.stroke(); } }
      for (const a of [-0.45, 0, 0.45]) { oval(g, -29 * cos(a), 25 * sin(a), 13, 6.5, a); ink(g, a ? '#f1dfc0' : HEN, 2.4); }
      const flap = o.flap ? sin((o.time || 0) * 34) * 13 : (o.speed || 0) * (2 + sin((o.run || 0) * 1.25) * 2.4); for (const s of [-1, 1]) { oval(g, -7, s * (19 + max(0, flap)), 17, 8 + abs(flap) * 0.3, s * (0.22 + flap * 0.02)); ink(g, '#f4e4c6', 2.4); }
      oval(g, -3, 0, 25, 20.5); ink(g, HEN); blanket(g, o, 13, 14, -8); neck(g, o, 11, 15, 11.5);
      shape(g, [33, -5, 44, 0, 33, 5]); g.lineJoin = 'round'; ink(g, '#f6ac2b', 2.4); oval(g, 25, 0, 12.5, 12); ink(g, HEN); g.beginPath(); for (const [x, r] of [[31, 4.2], [24.5, 5], [17.5, 4.4]]) { g.moveTo(x + r, 0); g.ellipse(x, 0, r, 3.6, 0, 0, TAU); } ink(g, '#e2412f', 2.2); eye(g, 28, -7.6, 3.5, 0, o.dizzy); eye(g, 28, 7.6, 3.5, 0, o.dizzy);
    },
    goat(g, o) {
      feet(g, o, [[14, -18], [14, 18], [-20, -18], [-20, 18]], '#5c4433'); oval(g, -31, sin((o.time || 0) * 11) * 2, 8, 5); ink(g, '#efe2cb', 2.4); oval(g, -4, 0, 29, 21); ink(g, TAN); g.fillStyle = 'rgba(255,246,226,.4)'; oval(g, -6, -11, 16, 5); g.fill(); blanket(g, o, 14, 15, -9); neck(g, o, 14, 17);
      shape(g, [41, -4, 52, 0, 41, 4]); g.lineJoin = 'round'; ink(g, '#efe2cb', 2.2); for (const s of [-1, 1]) { oval(g, 22, s * 16, 5, 9.5, s * 0.75); ink(g, TAN2, 2.2); }
      g.beginPath(); g.moveTo(20, -9); g.quadraticCurveTo(34, -12, 44, -6); g.quadraticCurveTo(48, 0, 44, 6); g.quadraticCurveTo(34, 12, 20, 9); g.closePath(); ink(g, '#e2cba6'); g.fillStyle = '#fff6e2'; oval(g, 41, 0, 5, 5.6); g.fill(); g.fillStyle = '#5c4433'; oval(g, 44, -2, 1.2, 1.4); g.fill(); oval(g, 44, 2, 1.2, 1.4); g.fill();
      for (const s of [-1, 1]) { for (const [c, w] of [[LINE, 9], ['#8d7863', 5.4]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(25, s * 5); g.bezierCurveTo(17, s * 6, 7, s * 9, 3, s * 19); g.stroke(); } } eye(g, 31, -8, 3.8, 0, o.dizzy); eye(g, 31, 8, 3.8, 0, o.dizzy);
    },
  };
  const SPOTS = [[-20, -8, 7, 5], [4, 12, 8, 5], [-8, -17, 5, 4], [18, -11, 5, 4], [-24, 10, 5, 6]];
  /** o: { color, team, angle, run, speed, time, mud, dizzy, flap, scale, squash } */
  const animal = (g, kind, o) => {
    g.save(); g.rotate(o.angle || 0); const k = o.scale || 1, q = o.squash || 0; g.scale(k * (1 + q), k * (1 - q)); BODY[kind](g, o);
    if (o.mud > 0.05) { g.globalAlpha = min(1, o.mud * 1.6); g.fillStyle = '#6a4527'; for (const [x, y, a, b] of SPOTS) { oval(g, x, y, a, b, x); g.fill(); } g.globalAlpha = 1; } g.restore();
  };

  /* ---------- the same four looking at you, about 100 by 100 around the middle ---------- */
  const smile = (g, x, y, w) => { g.strokeStyle = LINE; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y + w * 0.9, x + w, y); g.stroke(); };
  const peep = (g, y, d, r) => { for (const s of [-1, 1]) { g.fillStyle = '#fff'; oval(g, s * d, y, r, r * 1.15); g.fill(); g.strokeStyle = LINE; g.lineWidth = 2; g.stroke(); g.fillStyle = '#231512'; oval(g, s * d * 0.9, y + 1, r * 0.55, r * 0.68); g.fill(); g.fillStyle = '#fff'; oval(g, s * d * 0.9 + r * 0.2, y - r * 0.25, r * 0.2, r * 0.22); g.fill(); } };
  const FACE = {
    sheep(g) { const ring = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; ring.push([cos(a) * 25, -4 + sin(a) * 25, 13]); } g.beginPath(); for (const [x, y, r] of ring) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.strokeStyle = LINE; g.lineWidth = 6; g.stroke(); g.fillStyle = WOOL; g.fill(); oval(g, 0, -4, 26, 26); g.fill(); for (const s of [-1, 1]) { oval(g, s * 27, -3, 13, 6.5, s * 0.35); ink(g, '#5a453d'); } oval(g, 0, 3, 19, 23); ink(g, '#5a453d', 3); g.beginPath(); for (const [x, y, r] of [[-10, -20, 9], [0, -24, 10], [10, -20, 9]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.fillStyle = WOOL; g.fill(); peep(g, -2, 8, 5.5); g.fillStyle = '#2a1b17'; oval(g, 0, 12, 5, 3.4); g.fill(); g.strokeStyle = '#2a1b17'; smile(g, 0, 17, 6); },
    pig(g) { for (const s of [-1, 1]) { shape(g, [s * 10, -28, s * 34, -40, s * 32, -12]); g.lineJoin = 'round'; ink(g, PINK2, 3); } oval(g, 0, 0, 35, 32); ink(g, PINK, 3); g.fillStyle = 'rgba(233,100,105,.35)'; oval(g, -24, 9, 7, 5); g.fill(); oval(g, 24, 9, 7, 5); g.fill(); peep(g, -8, 14, 6); oval(g, 0, 9, 14, 10); ink(g, PINK2, 2.8); g.fillStyle = '#7d3b3d'; oval(g, -5, 9, 2.8, 4); g.fill(); oval(g, 5, 9, 2.8, 4); g.fill(); smile(g, 0, 23, 8); },
    chicken(g) { g.beginPath(); for (const [x, y, r] of [[-9, -34, 7.5], [1, -39, 8.5], [11, -34, 7.5]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } ink(g, '#e2412f', 3); oval(g, 0, 0, 29, 34); ink(g, HEN, 3); g.fillStyle = 'rgba(240,150,90,.28)'; oval(g, -18, 8, 6, 4.5); g.fill(); oval(g, 18, 8, 6, 4.5); g.fill(); for (const s of [-1, 1]) { oval(g, s * 4.6, 23, 5, 8); ink(g, '#e2412f', 2.4); } peep(g, -8, 12, 6); shape(g, [-11, 5, 0, -1, 11, 5, 0, 18]); g.lineJoin = 'round'; ink(g, '#f6ac2b', 2.8); g.beginPath(); g.moveTo(-10, 6); g.quadraticCurveTo(0, 11, 10, 6); g.strokeStyle = LINE; g.lineWidth = 2; g.stroke(); },
    goat(g) { for (const s of [-1, 1]) { for (const [c, w] of [[LINE, 14], ['#8d7863', 8.6]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(s * 9, -24); g.bezierCurveTo(s * 11, -40, s * 24, -46, s * 34, -36); g.stroke(); } oval(g, s * 31, -7, 14, 6.5, s * 0.5); ink(g, TAN2, 2.8); } shape(g, [-8, 24, 8, 24, 2, 47, -3, 45]); g.lineJoin = 'round'; ink(g, '#efe2cb', 2.8); g.beginPath(); g.moveTo(-25, -14); g.quadraticCurveTo(0, -42, 25, -14); g.quadraticCurveTo(24, 10, 14, 26); g.quadraticCurveTo(0, 38, -14, 26); g.quadraticCurveTo(-24, 10, -25, -14); g.closePath(); ink(g, '#e2cba6', 3); g.fillStyle = '#fff6e2'; oval(g, 0, 19, 13.5, 11); g.fill(); peep(g, -5, 12, 6); g.fillStyle = '#5c4433'; oval(g, -4, 15, 2.2, 3); g.fill(); oval(g, 4, 15, 2.2, 3); g.fill(); smile(g, 0, 22, 7); },
  };
  const face = (g, kind, team = null) => { if (team != null) { g.beginPath(); g.moveTo(17, 38); g.quadraticCurveTo(22, 46, 20, 56); scarf(g, team, 12); } FACE[kind](g); if (team != null) { g.beginPath(); g.moveTo(-28, 27); g.quadraticCurveTo(0, 50, 28, 27); scarf(g, team, 12); } };

  /** The team's badge, 100 across. */
  const emblem = (g, team, disc = true) => {
    if (disc) { oval(g, 0, 0, 48, 48); g.fillStyle = '#fff1d6'; g.fill(); g.lineWidth = 7; g.strokeStyle = team ? '#231d1f' : '#f5801f'; g.stroke(); g.strokeStyle = LINE; g.lineWidth = 2; oval(g, 0, 0, 51.5, 51.5); g.stroke(); }
    g.lineJoin = 'round';
    if (!team) {
      for (const s of [-1, 1]) { shape(g, [s * 8, -18, s * 30, -34, s * 29, -4]); ink(g, '#f5801f', 3); shape(g, [s * 16, -17, s * 26, -26, s * 25, -10]); g.fillStyle = '#5a2a12'; g.fill(); }
      g.beginPath(); g.moveTo(-31, -4); g.quadraticCurveTo(-18, -24, 0, -21); g.quadraticCurveTo(18, -24, 31, -4); g.quadraticCurveTo(22, 14, 0, 31); g.quadraticCurveTo(-22, 14, -31, -4); g.closePath(); ink(g, '#f5801f', 3);
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 30, -3); g.quadraticCurveTo(s * 14, -3, 0, 14); g.lineTo(0, 30); g.quadraticCurveTo(s * 21, 13, s * 30, -3); g.closePath(); g.fillStyle = '#fff6e2'; g.fill(); g.fillStyle = '#231512'; oval(g, s * 12, -5, 3.6, 4.4); g.fill(); g.fillStyle = '#fff'; oval(g, s * 12 + 1.2, -6.4, 1.2, 1.4); g.fill(); } g.fillStyle = '#231512'; oval(g, 0, 27, 5.4, 4.2); g.fill();
    } else {
      for (const s of [-1, 1]) { oval(g, s * 21, -21, 9, 9); ink(g, '#231d1f', 3); oval(g, s * 21, -20, 4, 4); g.fillStyle = '#fffdf5'; g.fill(); }
      g.beginPath(); g.moveTo(-28, -4); g.quadraticCurveTo(-24, -28, 0, -28); g.quadraticCurveTo(24, -28, 28, -4); g.quadraticCurveTo(22, 18, 9, 30); g.quadraticCurveTo(0, 35, -9, 30); g.quadraticCurveTo(-22, 18, -28, -4); g.closePath(); ink(g, '#fffdf5', 3);
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 7, -27); g.quadraticCurveTo(s * 20, -26, s * 24, -12); g.quadraticCurveTo(s * 22, 10, s * 9, 24); g.quadraticCurveTo(s * 8, 0, s * 7, -27); g.closePath(); g.fillStyle = '#231d1f'; g.fill(); g.fillStyle = '#fff'; oval(g, s * 14, -5, 4.4, 5); g.fill(); g.fillStyle = '#231512'; oval(g, s * 13.4, -4.4, 2.6, 3.2); g.fill(); } g.fillStyle = '#231512'; oval(g, 0, 29, 6, 4.4); g.fill();
    }
  };

  /* ---------- the pumpkin: a real ball in the round, so it visibly rolls ---------- */
  const RIBS = 10, BEND = [-1.38, -1.1, -0.75, -0.4, 0, 0.4, 0.75, 1.1, 1.38];
  const at = (m, lon, lat) => { const c = cos(lat), x = cos(lon) * c, y = sin(lon) * c, z = sin(lat); return [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z]; };
  const CRACKS = [[[2.2, 0.7], [2.0, 0.45], [2.35, 0.25], [2.1, -0.05], [2.4, -0.3]], [[3.6, -0.6], [3.8, -0.3], [3.5, 0], [3.9, 0.2], [3.7, 0.55]], [[5.0, 0.5], [4.8, 0.2], [5.15, 0], [4.9, -0.35]], [[1.3, -0.3], [1.55, -0.55], [1.3, -0.8]]];
  const GRIN = { eyes: [[[-0.62, 0.22], [-0.28, 0.16], [-0.42, 0.58]], [[0.62, 0.22], [0.28, 0.16], [0.42, 0.58]]], mouth: [[-0.78, -0.12], [-0.5, -0.28], [-0.36, -0.16], [-0.16, -0.36], [0, -0.2], [0.16, -0.36], [0.36, -0.16], [0.5, -0.28], [0.78, -0.12], [0.55, -0.56], [0.2, -0.72], [-0.2, -0.72], [-0.55, -0.56]] };
  /** m: its rotation. cracks: 0 fresh, 1 about to burst. */
  const pumpkin = (g, m, r, cracks, time = 0) => {
    const ripe = cracks >= 1, pole = at(m, 0, 1.5708), stem = () => { g.strokeStyle = '#33401c'; g.lineCap = 'round'; g.lineWidth = r * 0.42; g.beginPath(); g.moveTo(pole[0] * r * 0.8, pole[1] * r * 0.8); g.lineTo(pole[0] * r * 1.12 + 1, pole[1] * r * 1.12 - 1); g.stroke(); g.strokeStyle = '#7d9a3c'; g.lineWidth = r * 0.24; g.stroke(); };
    if (pole[2] < 0) stem();
    const light = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05); light.addColorStop(0, ripe ? '#ffd257' : '#ffb347'); light.addColorStop(0.55, '#f1801d'); light.addColorStop(1, '#bf4e0b'); oval(g, 0, 0, r, r); g.fillStyle = light; g.fill();
    g.strokeStyle = 'rgba(140,52,6,.62)'; g.lineWidth = r * 0.11; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < RIBS; i++) { let on = false; for (const lat of BEND) { const p = at(m, (i / RIBS) * TAU, lat); if (p[2] < 0.02) { on = false; continue; } on ? g.lineTo(p[0] * r, p[1] * r) : g.moveTo(p[0] * r, p[1] * r); on = true; } } g.stroke();
    if (cracks > 0.12) {
      g.strokeStyle = '#4d1d06'; g.lineWidth = r * 0.1; g.beginPath(); CRACKS.forEach((line, k) => { const n = Math.ceil(line.length * max(0, min(1, (cracks - 0.12 - k * 0.14) / 0.4))); let on = false; for (const [lon, lat] of line.slice(0, n)) { const p = at(m, lon, lat); if (p[2] < 0.05) { on = false; continue; } on ? g.lineTo(p[0] * r, p[1] * r) : g.moveTo(p[0] * r, p[1] * r); on = true; } }); g.stroke();
      const hole = (list, k) => { const pts = list.map(([lon, lat]) => at(m, lon * k, lat * (0.5 + k / 2))); if (pts.some((p) => p[2] < 0.03)) return; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0] * r, p[1] * r) : g.moveTo(p[0] * r, p[1] * r))); g.closePath(); g.fillStyle = ripe ? (sin(time * 14) > 0 ? '#fff0a0' : '#ffd23e') : '#4d1d06'; g.fill(); g.strokeStyle = '#4d1d06'; g.lineWidth = r * 0.07; g.stroke(); };
      if (cracks > 0.35) GRIN.eyes.forEach((e) => hole(e, 1)); if (cracks > 0.6) hole(GRIN.mouth, 1);
    }
    g.fillStyle = 'rgba(255,248,214,.55)'; oval(g, -r * 0.4, -r * 0.48, r * 0.24, r * 0.13, -0.6); g.fill(); if (pole[2] >= 0) stem(); oval(g, 0, 0, r, r); g.strokeStyle = '#5e2307'; g.lineWidth = r * 0.12; g.stroke();
  };

  /* ---------- the rest of the farm, from above, facing right ---------- */
  const goose = (g, { time = 0, peck = 0, tired = 0 }) => { const n = peck > 0 ? 13 : 0; for (const s of [-1, 1]) { const f = peck > 0 ? 12 : sin(time * 3) * 1.5; oval(g, -6, s * (13 + f), 16, 7, s * 0.35); ink(g, '#dfe5e6', 2.4); } oval(g, -6, 0, 22, 14); ink(g, '#fbfbf6'); g.strokeStyle = LINE; g.lineCap = 'round'; g.lineWidth = 13; g.beginPath(); g.moveTo(8, 0); g.lineTo(24 + n, tired > 0 ? sin(time * 12) * 3 : 0); g.stroke(); g.strokeStyle = '#fbfbf6'; g.lineWidth = 8.4; g.stroke(); shape(g, [28 + n, -5, 42 + n, 0, 28 + n, 5]); g.lineJoin = 'round'; ink(g, '#f0862a', 2.4); oval(g, 25 + n, 0, 8.5, 8); ink(g, '#fbfbf6', 2.4); g.fillStyle = '#231512'; oval(g, 27 + n, -5, 1.9, 1.9); g.fill(); oval(g, 27 + n, 5, 1.9, 1.9); g.fill(); };
  const hen = (g, { time = 0, flying = true }) => { const f = flying ? sin(time * 30) * 9 : 0; for (const s of [-1, 1]) { oval(g, -2, s * (11 + f * 0.6), 9, 5 + abs(f) * 0.5, s * 0.3); ink(g, '#f1dfc0', 2); } oval(g, 0, 0, 14, 10.5); ink(g, HEN, 2.2); shape(g, [18, -3, 25, 0, 18, 3]); ink(g, '#f6ac2b', 1.8); oval(g, 13, 0, 7, 6.6); ink(g, HEN, 2.2); oval(g, 12, 0, 6, 2); g.fillStyle = '#e2412f'; g.fill(); g.fillStyle = '#231512'; oval(g, 15, -4, 1.4, 1.4); g.fill(); oval(g, 15, 4, 1.4, 1.4); g.fill(); };
  const dog = (g, { run = 0, time = 0 }) => {
    feet(g, { run, speed: 1 }, [[17, -13], [17, 13], [-22, -13], [-22, 13]], '#fff6e2', 7, 4.6); const w = sin(time * 22) * 10; for (const [c, l] of [[LINE, 13], ['#6d4427', 8.6]]) { g.strokeStyle = c; g.lineWidth = l; g.lineCap = 'round'; g.beginPath(); g.moveTo(-28, 0); g.quadraticCurveTo(-40, 0, -48, w); g.stroke(); } g.strokeStyle = '#fff6e2'; g.lineWidth = 6; g.beginPath(); g.moveTo(-47, w * 0.9); g.lineTo(-49, w * 1.1); g.stroke();
    oval(g, -4, 0, 30, 16); ink(g, '#8a5833'); g.fillStyle = '#6d4427'; oval(g, -10, 0, 16, 11); g.fill(); oval(g, 17, 0, 9, 15); ink(g, '#fff6e2', 2.4); oval(g, 51, 3, 6, 3.6); ink(g, '#f07f8c', 1.8); oval(g, 33, 0, 15, 13); ink(g, '#8a5833'); g.fillStyle = '#fff6e2'; oval(g, 38, 0, 11, 4.6); g.fill(); oval(g, 45, 0, 7, 6.4); ink(g, '#fff6e2', 2.4); for (const s of [-1, 1]) { oval(g, 24, s * 13, 11, 6, s * 0.5); ink(g, '#5a361e', 2.4); eye(g, 37, s * 7, 3.4); } g.fillStyle = '#231512'; oval(g, 50, 0, 3.4, 3.8); g.fill();
  };
  const tractor = (g, { time = 0 }) => {
    const shake = sin(time * 40) * 0.7, tread = (x, y, w, h) => { g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 7); ink(g, '#3b3532', 3); g.strokeStyle = '#6a605a'; g.lineWidth = 3; g.beginPath(); for (let i = -w / 2 + ((time * 70) % 11); i < w / 2 - 2; i += 11) { g.moveTo(x + i, y - h / 2 + 3); g.lineTo(x + i, y + h / 2 - 3); } g.stroke(); };
    tread(-32, -41, 62, 25); tread(-32, 41, 62, 25); tread(48, -31, 38, 17); tread(48, 31, 38, 17); g.save(); g.translate(shake, 0); g.beginPath(); g.roundRect(-62, -28, 60, 56, 10); ink(g, '#b53a28', 3.4); g.beginPath(); g.roundRect(-8, -20, 84, 40, 10); ink(g, '#d6503a', 3.4); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.roundRect(0, -15, 66, 7, 4); g.fill(); g.strokeStyle = '#8e2a1c'; g.lineWidth = 3; g.beginPath(); for (const x of [22, 34, 46]) { g.moveTo(x, -5); g.lineTo(x, 12); } g.stroke(); for (const s of [-1, 1]) { oval(g, 75, s * 13, 5, 6); ink(g, '#fff3b8', 2.4); } oval(g, 14, -9, 5, 5); ink(g, '#4a413d', 2.4);
    oval(g, -2, 0, 5, 14); g.strokeStyle = LINE; g.lineWidth = 3.4; g.stroke(); const wave = sin(time * 7) * 5; g.strokeStyle = LINE; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(-28, 14); g.lineTo(-20, 32 + wave); g.moveTo(-28, -12); g.lineTo(-6, -10); g.stroke(); g.strokeStyle = '#3f6fa8'; g.lineWidth = 7; g.stroke(); oval(g, -30, 0, 13, 18); ink(g, '#3f6fa8', 3); oval(g, -29, 0, 22, 22); ink(g, '#f0cf7d', 3); oval(g, -29, 0, 11.5, 11.5); ink(g, '#e3b95c', 2.6); g.strokeStyle = '#a5432c'; g.lineWidth = 3; oval(g, -29, 0, 12.8, 12.8); g.stroke(); g.restore();
  };
  /** Somebody watching from behind the fence, facing down. mood 0 to 1: how excited. */
  const fan = (g, kind, { time = 0, mood = 0, seed = 0 }) => {
    const hop = abs(sin(time * (mood > 0.1 ? 9 : 1.6) + seed)) * (2 + mood * 13); g.save(); g.translate(0, -hop);
    if (kind === 'cow') { for (const s of [-1, 1]) { oval(g, s * 25, -8, 11, 6, s * 0.5); ink(g, '#f7ead2', 2.6); g.beginPath(); g.moveTo(s * 11, -20); g.quadraticCurveTo(s * 22, -24, s * 20, -34); g.strokeStyle = LINE; g.lineWidth = 8; g.lineCap = 'round'; g.stroke(); g.strokeStyle = '#efe0be'; g.lineWidth = 4; g.stroke(); } oval(g, 0, -2, 21, 23); ink(g, '#fff6e6', 3); g.fillStyle = '#6b4a37'; oval(g, 10, -11, 10, 9, 0.4); g.fill(); peep(g, -6, 9, 4.6); oval(g, 0, 13, 16, 11); ink(g, '#f2b3a7', 2.8); g.fillStyle = '#8a4a45'; oval(g, -6, 11, 2.4, 3.2); g.fill(); oval(g, 6, 11, 2.4, 3.2); g.fill(); }
    if (kind === 'duck') { oval(g, 0, 4, 15, 13); ink(g, '#ffd95e', 2.6); oval(g, 0, -10, 11, 10.5); ink(g, '#ffd95e', 2.6); g.fillStyle = '#231512'; oval(g, -5, -12, 1.9, 2.4); g.fill(); oval(g, 5, -12, 1.9, 2.4); g.fill(); oval(g, 0, -6, 7, 3.6); ink(g, '#f0862a', 2.2); }
    if (kind === 'cat') { for (const s of [-1, 1]) { shape(g, [s * 5, -20, s * 17, -26, s * 16, -10]); g.lineJoin = 'round'; ink(g, '#8d8479', 2.6); } oval(g, 0, 8, 16, 14); ink(g, '#8d8479', 2.8); oval(g, 0, -8, 17, 14.5); ink(g, '#a69c8f', 2.8); peep(g, -9, 7, 4); g.fillStyle = '#e58d8d'; oval(g, 0, -3, 2.4, 1.8); g.fill(); g.strokeStyle = LINE; g.lineWidth = 1.4; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(s * 7, -2); g.lineTo(s * 20, -4); g.moveTo(s * 7, 0); g.lineTo(s * 20, 2); } g.stroke(); }
    g.restore();
  };

  /** A small picture for a page: canvas of `size` CSS pixels, drawn by paint(g) in a box of 120 around the middle. */
  const picture = (size, paint) => { const c = document.createElement('canvas'), k = Math.min(3, (root.devicePixelRatio || 1)) * 1.25; c.width = c.height = Math.round(size * k); c.style.width = c.style.height = size + 'px'; const g = c.getContext('2d'); g.scale(c.width / 120, c.width / 120); g.translate(60, 60); paint(g); return c; };

  root.Farm = Object.assign(root.Farm || {}, { art: { TEAMS, LINE, animal, face, emblem, pumpkin, goose, hen, dog, tractor, fan, scarf, symbol, picture, oval, ink, shape, at } });
})(window);
