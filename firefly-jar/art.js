/* Firefly Jar's pictures, all drawn by code: gnomes, the owl, mushrooms, and a meadow by night.
   Lengths are steps of the scene (see rules.js). Things on the ground are drawn at (x, y * TILT), so the meadow lies a little flat. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, TILT = 0.8, CREAM = '#fff8ea', SKIN = '#f3c9a0', BEARD = '#fdf6ea', WOOD = '#3a2a1e', ITEM = { honey: '#e2a23b', lid: '#3fa7a3', swift: '#d9604a' };
  const ball = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); };
  const oval = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); g.fill(); };
  /** A small picture drawn once and stamped many times. ox, oy: where its own 0,0 lies. */
  const sprite = (w, h, ox, oy, scale, draw) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * scale)); c.height = Math.max(1, Math.ceil(h * scale)); const g = c.getContext('2d'); g.scale(scale, scale); g.translate(ox, oy); draw(g); return { c, w, h, ox, oy }; };
  const put = (g, s, x = 0, y = 0) => g.drawImage(s.c, x - s.ox, y - s.oy, s.w, s.h);
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const look = (color) => { const { hex, symbol } = Cozy.COLORS[color]; return { hex, dark: mix(hex, '#241a33', 0.36), light: mix(hex, '#ffffff', 0.55), ink: color === 'yellow' || color === 'pink' ? '#4a2c14' : '#ffffff', path: new Path2D(symbol) }; };
  /** A soft round light, r wide to its edge. Also used to cut holes into the dark. */
  const glow = (r, rgb, core = 0.3) => sprite(r * 2, r * 2, r, r, 1, (g) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgba(${rgb},1)`); q.addColorStop(core, `rgba(${rgb},.72)`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); });
  /** Stamps a light: rx wide, ry high. */
  const shine = (g, s, x, y, rx, ry = rx) => g.drawImage(s.c, x - rx, y - ry, rx * 2, ry * 2);

  /** The jar, around its middle: n fireflies inside. */
  const jar = (g, n, clock, lid) => {
    g.fillStyle = 'rgba(190,230,255,.3)'; g.strokeStyle = 'rgba(232,247,255,.9)'; g.lineWidth = 1.8; g.beginPath(); g.roundRect(-10, -12, 20, 25, 6); g.fill(); g.stroke();
    if (n > 0) { g.fillStyle = `rgba(214,255,120,${0.2 + Math.min(n, 20) * 0.022})`; g.beginPath(); g.roundRect(-8, -10, 16, 21, 5); g.fill(); for (let j = 0; j < Math.min(n, 7); j++) { const a = clock * (1.3 + j * 0.23) + j * 2.4; g.fillStyle = Math.sin(clock * 3 + j * 1.7) > -0.4 ? '#f8ffae' : '#a8c94a'; ball(g, Math.cos(a) * 5, 1 + Math.sin(a * 1.3) * 7, 1.9); } }
    g.fillStyle = lid ? '#f0b84a' : '#8a6a48'; g.beginPath(); g.roundRect(lid ? -11 : -8.5, lid ? -19 : -17, lid ? 22 : 17, lid ? 8 : 6, 2.5); g.fill(); if (lid) { g.fillStyle = '#8a5a1c'; ball(g, 0, -20, 3); }
  };
  /** The lantern, hanging from 0,0. */
  const lantern = (g, on, clock) => {
    g.strokeStyle = WOOD; g.lineWidth = 2; g.beginPath(); g.arc(0, 5, 5, Math.PI, TAU); g.stroke(); g.fillStyle = WOOD; g.beginPath(); g.roundRect(-7, 4, 14, 4, 1.5); g.fill(); g.beginPath(); g.roundRect(-7, 21, 14, 4, 1.5); g.fill();
    g.fillStyle = on ? '#ffd76a' : '#5a5560'; g.beginPath(); g.roundRect(-5.5, 8, 11, 13, 2); g.fill(); if (on) { g.fillStyle = '#fffbe0'; ball(g, 0, 14.5 + Math.sin(clock * 20) * 0.5, 3.2); }
  };
  /** A gnome standing on 0,0. o: dir (-1 looks left, 1 right), walk, stride (0 to 1), lit, jar, lid, mood ('', 'scared', 'happy'), clock. */
  const gnome = (g, l, o) => {
    const flip = o.dir >= 0 ? 1 : -1, wide = Math.max(0.3, Math.abs(o.dir)) * flip, bob = Math.sin(o.walk * 2) * 2.2 * o.stride, foot = Math.sin(o.walk) * 6 * o.stride, scared = o.mood === 'scared', up = scared ? -7 : 0, tip = Math.sin(o.walk * 2 + 1) * 3 * o.stride + (scared ? Math.sin(o.clock * 40) * 2 : 0);
    g.save(); g.scale(wide, 1); g.fillStyle = '#4a3324'; oval(g, -7 + foot, -2, 8, 4.5); oval(g, 7 - foot, -2, 8, 4.5); g.translate(0, bob + up);
    g.save(); g.translate(-23, -25 + Math.sin(o.walk * 2 + 2) * 1.5 * o.stride); g.rotate(-0.12); jar(g, o.jar, o.clock, o.lid); g.restore();
    g.fillStyle = l.dark; g.beginPath(); g.moveTo(-17, -6); g.quadraticCurveTo(-22, -38, 0, -43); g.quadraticCurveTo(22, -38, 17, -6); g.quadraticCurveTo(0, 1, -17, -6); g.fill();
    g.fillStyle = '#ffe07a'; ball(g, 3, -14, 2); ball(g, 3, -22, 2);
    g.fillStyle = BEARD; g.beginPath(); g.moveTo(-9, -45); g.quadraticCurveTo(-13, -22, 5, -15); g.quadraticCurveTo(20, -24, 15, -45); g.closePath(); g.fill();
    g.fillStyle = SKIN; ball(g, 4, -47, 11.5); g.fillStyle = '#e8a07c'; ball(g, 12.5, -43.5, 5.2);
    if (scared) { g.fillStyle = '#fff'; ball(g, 8, -50, 3.6); ball(g, 0.5, -50, 3.6); g.fillStyle = '#241a33'; ball(g, 8.6, -50, 1.6); ball(g, 1.1, -50, 1.6); ball(g, 8, -36.5, 2.8); }
    else if (o.mood === 'happy') { g.strokeStyle = '#241a33'; g.lineWidth = 1.8; g.lineCap = 'round'; g.beginPath(); g.arc(8, -49, 2.4, Math.PI, TAU); g.moveTo(-1.4, -49); g.arc(1, -49, 2.4, Math.PI, TAU); g.stroke(); }
    else { g.fillStyle = '#241a33'; ball(g, 8, -50, 1.8); ball(g, 1.5, -50, 1.8); }
    // the hat is the gnome's color
    g.fillStyle = l.hex; g.beginPath(); g.moveTo(-18, -52); g.quadraticCurveTo(-9, -86, -13 + tip, -106); g.quadraticCurveTo(11, -90, 22, -52); g.quadraticCurveTo(2, -60, -18, -52); g.fill();
    g.strokeStyle = l.light; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-16, -55); g.quadraticCurveTo(2, -62.5, 20, -55); g.stroke(); g.fillStyle = l.light; ball(g, -13 + tip, -106, 4.2);
    // the arm with the lantern: up high when it shines
    const hx = o.lit ? 25 : 19, hy = o.lit ? -62 : -24; g.strokeStyle = l.dark; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(9, -33); g.lineTo(hx, hy); g.stroke(); g.fillStyle = SKIN; ball(g, hx, hy, 4);
    g.save(); g.translate(hx, hy); g.rotate(Math.sin(o.walk * 2) * 0.12 * o.stride); lantern(g, o.lit, o.clock); g.restore(); g.restore();
  };

  /** The owl from above, flying to the right. flap from -1 to 1. */
  const owl = (g, flap) => {
    const wing = 96 + flap * 14, sweep = flap * 18;
    for (const s of [-1, 1]) { g.save(); g.scale(1, s); g.fillStyle = '#5b4a3f'; g.beginPath(); g.moveTo(16, 8); g.quadraticCurveTo(12 - sweep, wing * 0.6, -6 - sweep, wing); g.quadraticCurveTo(-32 - sweep, wing * 0.78, -28, wing * 0.46); g.quadraticCurveTo(-36, wing * 0.3, -22, 6); g.closePath(); g.fill(); g.strokeStyle = '#8a7361'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); for (let j = 1; j <= 4; j++) { const q = j / 5; g.moveTo(-2 - q * 6, wing * q * 0.5 + 8); g.lineTo(-20 - sweep * q, wing * q * 0.9 + 4); } g.stroke(); g.restore(); }
    g.fillStyle = '#4d3e35'; g.beginPath(); g.moveTo(-18, -9); g.lineTo(-46, -15); g.lineTo(-50, 0); g.lineTo(-46, 15); g.lineTo(-18, 9); g.closePath(); g.fill();
    g.fillStyle = '#6b5748'; oval(g, 0, 0, 31, 22); g.fillStyle = '#8a7361'; for (let j = 0; j < 7; j++) ball(g, -16 + (j % 4) * 9, -9 + ((j * 7) % 19), 2.6);
    g.fillStyle = '#7b6657'; ball(g, 25, 0, 18); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(18, s * 13); g.lineTo(11, s * 28); g.lineTo(30, s * 15); g.closePath(); g.fill(); }
    g.fillStyle = '#eadcc4'; ball(g, 31, -7.5, 8); ball(g, 31, 7.5, 8); g.fillStyle = '#ffd23f'; ball(g, 32, -7.5, 5.4); ball(g, 32, 7.5, 5.4); g.fillStyle = '#1c1420'; ball(g, 33.5, -7.5, 2.5); ball(g, 33.5, 7.5, 2.5);
    g.fillStyle = '#f29a38'; g.beginPath(); g.moveTo(39, -3.5); g.lineTo(47, 0); g.lineTo(39, 3.5); g.closePath(); g.fill();
  };

  /** What a mushroom holds, drawn within about 12 of 0,0. */
  const icon = (g, type) => {
    if (type === 'honey') { g.fillStyle = '#e2a23b'; g.beginPath(); g.roundRect(-8, -5, 16, 14, 5); g.fill(); g.fillStyle = '#8a5a1c'; g.beginPath(); g.roundRect(-9.5, -9, 19, 5, 2); g.fill(); g.fillStyle = '#ffe07a'; g.beginPath(); g.moveTo(-6, -4); g.quadraticCurveTo(-4, 5, -1, -1); g.quadraticCurveTo(2, 7, 6, -4); g.closePath(); g.fill(); }
    else if (type === 'lid') { g.fillStyle = '#8a6a48'; oval(g, 0, 4, 11.5, 5.5); g.fillStyle = '#e2a23b'; oval(g, 0, 0.5, 11.5, 5.5); g.fillStyle = '#ffe07a'; oval(g, 0, -0.5, 7.5, 3.2); g.fillStyle = '#8a5a1c'; ball(g, 0, -4.5, 3.2); }
    else { g.fillStyle = '#c8553d'; g.beginPath(); g.moveTo(-5, -10); g.lineTo(3, -10); g.lineTo(3, 0); g.quadraticCurveTo(12, 0, 12, 6); g.lineTo(12, 8); g.lineTo(-5, 8); g.closePath(); g.fill(); g.fillStyle = '#5a2c20'; g.fillRect(-6, 7, 19, 3.2); g.strokeStyle = '#3f6fb0'; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(-8, -6); g.lineTo(-14, -8); g.moveTo(-8, -1); g.lineTo(-15, -1); g.moveTo(-8, 4); g.lineTo(-14, 6); g.stroke(); }
  };
  const badge = (scale, type, r = 20) => sprite(r * 2 + 8, r * 2 + 8, r + 4, r + 4, scale, (g) => { g.fillStyle = ITEM[type]; ball(g, 0, 0, r + 3); g.fillStyle = CREAM; ball(g, 0, 0, r - 0.5); g.save(); g.scale(r / 15, r / 15); icon(g, type); g.restore(); });
  /** A mushroom standing on 0,0, its cap in the color of what it holds. */
  const mushroom = (g, type) => { g.fillStyle = '#efe6d2'; g.beginPath(); g.roundRect(-6.5, -19, 13, 20, 5.5); g.fill(); g.fillStyle = ITEM[type]; g.beginPath(); g.moveTo(-21, -16); g.quadraticCurveTo(-19, -42, 0, -42); g.quadraticCurveTo(19, -42, 21, -16); g.quadraticCurveTo(0, -10.5, -21, -16); g.fill(); g.fillStyle = 'rgba(255,255,255,.88)'; ball(g, -8, -28, 3.6); ball(g, 6, -33, 2.8); ball(g, 10, -22, 2.3); };

  /** A bush as wide as its block, standing on 0,0. n makes every bush a little different. */
  const bushSprite = (scale, b, n) => { const r = b.rx; return sprite(r * 2 + 40, r * 1.9 + 40, r + 20, r * 1.6 + 20, scale, (g) => { g.fillStyle = 'rgba(12,40,34,.35)'; oval(g, 0, 4, r * 1.02, r * 0.5); const blob = (c, lift, size) => { g.fillStyle = c; for (let j = 0; j < 7; j++) { const a = (j / 7) * TAU + n; ball(g, Math.cos(a) * r * 0.55, -r * 0.5 + Math.sin(a) * r * 0.26 - lift, r * size * (0.82 + hash(n * 9 + j) * 0.3)); } ball(g, 0, -r * 0.55 - lift, r * size * 1.15); }; blob('#1f5c36', 0, 0.5); blob('#2c7a45', r * 0.16, 0.4); blob('#3f9655', r * 0.34, 0.25); for (let j = 0; j < 7; j++) { g.fillStyle = j % 2 ? '#f4a6c0' : '#fff4d6'; ball(g, (hash(n + j * 3) - 0.5) * r * 1.5, -r * 0.3 - hash(n + j * 5) * r * 0.8, 3.2); } }); };
  const treeSprite = (scale) => sprite(230, 280, 115, 262, scale, (g) => {
    g.fillStyle = 'rgba(12,40,34,.35)'; oval(g, 0, 4, 60, 24); g.fillStyle = '#5a3d28'; g.beginPath(); g.moveTo(-15, 4); g.quadraticCurveTo(-9, -40, -13, -96); g.lineTo(13, -96); g.quadraticCurveTo(9, -40, 15, 4); g.closePath(); g.fill(); g.fillStyle = '#6f4d33'; g.fillRect(-4, -90, 6, 84);
    const crown = (c, dy, k) => { g.fillStyle = c; for (let j = 0; j < 8; j++) { const a = (j / 8) * TAU; ball(g, Math.cos(a) * 58 * k, -150 + dy + Math.sin(a) * 46 * k, 40 * k); } ball(g, 0, -150 + dy, 62 * k); }; crown('#1f5c36', 6, 1); crown('#2c7a45', -4, 0.86); crown('#3f9655', -18, 0.6);
    for (let j = 0; j < 9; j++) { const x = (hash(j * 3.1) - 0.5) * 150, y = -150 + (hash(j * 5.7) - 0.5) * 110; g.fillStyle = '#b8342c'; ball(g, x, y + 1.5, 7.5); g.fillStyle = '#e2453c'; ball(g, x - 1, y, 6.5); g.fillStyle = 'rgba(255,255,255,.7)'; ball(g, x - 3, y - 2.5, 1.8); }
  });

  /** The whole meadow floor of one night, as one picture. */
  const ground = (w, scale, T) => {
    const BW = 2600, BH = 1400, OX = 1300, OY = 760, hx = T.HX + 56, top = -(T.HY + 44) * TILT, bottom = (T.HY + 58) * TILT, seed = w.arena.length * 7.3;
    return sprite(BW, BH, OX, OY, scale, (g) => {
      g.fillStyle = '#1d5236'; g.fillRect(-OX, -OY, BW, BH);
      g.strokeStyle = '#17442d'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); for (let j = 0; j < 520; j++) { const x = (hash(j + seed) - 0.5) * BW, y = (hash(j * 1.7 + seed) - 0.5) * BH + 60; g.moveTo(x, y); g.lineTo(x + (hash(j * 2.3) - 0.5) * 14, y - 16 - hash(j * 3.1) * 18); } g.stroke();
      g.fillStyle = '#2b7040'; g.beginPath(); g.roundRect(-hx - 14, top - 10, hx * 2 + 28, bottom - top + 22, 150); g.fill();
      const grass = g.createLinearGradient(0, top, 0, bottom); grass.addColorStop(0, '#4c9a4c'); grass.addColorStop(1, '#5fae52'); g.fillStyle = grass; g.beginPath(); g.roundRect(-hx, top, hx * 2, bottom - top, 140); g.fill(); g.save(); g.clip();
      for (let j = 0; j < 26; j++) { g.fillStyle = j % 3 ? 'rgba(150,214,98,.2)' : 'rgba(30,96,62,.16)'; oval(g, (hash(j * 4.1 + seed) - 0.5) * hx * 2, top + hash(j * 6.3 + seed) * (bottom - top), 70 + hash(j) * 130, 26 + hash(j * 2) * 40); }
      for (const [c, n0] of [['#2f8245', 0], ['#86cc66', 400]]) { g.strokeStyle = c; g.lineWidth = 2.6; g.beginPath(); for (let j = 0; j < 380; j++) { const x = (hash(j + n0 + seed) - 0.5) * hx * 2, y = top + hash(j * 1.3 + n0 + seed) * (bottom - top); g.moveTo(x - 5, y); g.lineTo(x - 2, y - 9); g.moveTo(x, y); g.lineTo(x + 1, y - 12); g.moveTo(x + 5, y); g.lineTo(x + 4, y - 8); } g.stroke(); }
      for (let j = 0; j < 110; j++) { const x = (hash(j * 2.9 + seed) - 0.5) * hx * 1.96, y = top + 12 + hash(j * 4.7 + seed) * (bottom - top - 24), c = ['#ffffff', '#ffe07a', '#f4a6c0', '#cdb6ff'][j % 4]; g.fillStyle = c; for (let p = 0; p < 5; p++) ball(g, x + Math.cos(p * 1.257) * 4, y + Math.sin(p * 1.257) * 3.2, 2.7); g.fillStyle = '#f29a38'; ball(g, x, y, 2); }
      g.restore();
      for (const b of w.blocks) if (b.type === 'pond') {
        const y = b.y * TILT, ry = b.ry * TILT; g.fillStyle = '#2a6a44'; oval(g, b.x, y + 5, b.rx + 14, ry + 10); g.fillStyle = '#245f94'; oval(g, b.x, y, b.rx, ry); g.fillStyle = '#2f7ab5'; oval(g, b.x - 16, y - 8, b.rx * 0.76, ry * 0.66); g.fillStyle = 'rgba(255,255,255,.2)'; oval(g, b.x - 70, y - 40, 60, 12, -0.1);
        for (let j = 0; j < 9; j++) { const a = hash(j * 3.3) * TAU, d = 0.35 + hash(j * 7.1) * 0.5, x = b.x + Math.cos(a) * b.rx * d, py = y + Math.sin(a) * ry * d, r = 15 + hash(j) * 9; g.fillStyle = '#3f9655'; g.beginPath(); g.moveTo(x, py); g.ellipse(x, py, r, r * 0.6, 0, 0.5 + j, 0.5 + j + TAU - 0.7); g.closePath(); g.fill(); if (j % 3 === 0) { g.fillStyle = '#f4a6c0'; for (let p = 0; p < 6; p++) oval(g, x + Math.cos(p * 1.05) * 5, py - 3 + Math.sin(p * 1.05) * 3, 4.4, 2.6, p * 1.05); g.fillStyle = '#ffe07a'; ball(g, x, py - 3, 2.6); } }
        g.strokeStyle = '#2f8245'; g.lineWidth = 3.4; g.lineCap = 'round'; for (let j = 0; j < 22; j++) { const a = Math.PI + 0.25 + hash(j * 2.2) * (Math.PI - 0.5), x = b.x + Math.cos(a) * (b.rx + 4), py = y + Math.sin(a) * (ry + 3), h = 30 + hash(j * 5) * 30; g.beginPath(); g.moveTo(x, py); g.quadraticCurveTo(x + 3, py - h * 0.6, x + (hash(j) - 0.5) * 12, py - h); g.stroke(); if (j % 3 === 0) { g.fillStyle = '#6f4d33'; oval(g, x + (hash(j) - 0.5) * 10, py - h + 6, 3.4, 9); } }
      }
    });
  };

  /** The sky above the far edge of the meadow, once by night and once at sunrise. edge: how far down the trees reach, in pixels. */
  const sky = (W, edge, k, dawn) => {
    const c = document.createElement('canvas'); c.width = W; c.height = Math.max(2, Math.ceil(edge + 30 * k)); const g = c.getContext('2d'), far = g.createLinearGradient(0, 0, 0, edge);
    if (dawn) { far.addColorStop(0, '#4b4a8c'); far.addColorStop(0.55, '#e88f7a'); far.addColorStop(1, '#ffd08a'); } else { far.addColorStop(0, '#0a0e2c'); far.addColorStop(1, '#1b2a5c'); } g.fillStyle = far; g.fillRect(0, 0, W, edge);
    if (!dawn) { g.fillStyle = '#fff'; for (let j = 0; j < 90; j++) { g.globalAlpha = 0.35 + hash(j * 3) * 0.6; ball(g, hash(j * 1.9) * W, hash(j * 4.3) * edge * 0.86, (0.7 + hash(j * 7) * 1.3) * k); } g.globalAlpha = 1; const mx = 76 * k, my = Math.min(edge * 0.42, 56 * k); g.fillStyle = 'rgba(255,246,214,.16)'; ball(g, mx, my, 44 * k); g.fillStyle = '#fff6d6'; ball(g, mx, my, 25 * k); g.fillStyle = '#0d1436'; ball(g, mx + 11 * k, my - 5 * k, 21 * k); }
    else { const sx = W - 190 * k, glowing = g.createRadialGradient(sx, edge, 0, sx, edge, 330 * k); glowing.addColorStop(0, 'rgba(255,244,190,.95)'); glowing.addColorStop(0.25, 'rgba(255,214,130,.6)'); glowing.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = glowing; g.fillRect(0, 0, W, edge); g.fillStyle = '#fff3c4'; ball(g, sx, edge - 4 * k, 40 * k); }
    // the wood behind the meadow
    g.fillStyle = dawn ? '#234a3c' : '#081326'; g.beginPath(); g.moveTo(0, c.height); g.lineTo(0, edge - 18 * k); for (let x = 0, j = 0; x < W + 60 * k; j++) { const wide = (36 + hash(j * 2.7) * 46) * k, high = (16 + hash(j * 5.1) * 30) * k; if (j % 4 === 2) { g.lineTo(x + wide * 0.5, edge - high * 1.7 - 14 * k); g.lineTo(x + wide, edge - 16 * k); } else g.quadraticCurveTo(x + wide * 0.5, edge - high * 1.5 - 16 * k, x + wide, edge - 16 * k); x += wide; } g.lineTo(W, c.height); g.closePath(); g.fill();
    const fade = g.createLinearGradient(0, edge - 4 * k, 0, c.height); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, edge - 4 * k, W, c.height); return c;
  };

  window.FireflyArt = { TILT, CREAM, ITEM, mix, ball, oval, sprite, put, hash, look, glow, shine, jar, lantern, gnome, owl, icon, badge, mushroom, bushSprite, treeSprite, ground, sky };
})();
