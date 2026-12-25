/* Everything that moves in Leaf Blowers, drawn once at the right size: leaves, people with their hats, animals. Also used by the phones, for the picture of yourself. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, INK = '#3a2117', CREAM = '#fff4dc', Blow = (root.Blow = root.Blow || {});
  /** A picture made once. x and y are where its origin lies, in units. */
  const sprite = (w, h, x, y, k, paint) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * k)); c.height = Math.max(1, Math.ceil(h * k)); const g = c.getContext('2d'); g.scale(k, k); g.translate(x, y); g.lineJoin = g.lineCap = 'round'; paint(g); return { c, w, h, x, y }; };
  const put = (g, s) => g.drawImage(s.c, -s.x, -s.y, s.w, s.h);
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16), m = (v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f), p = [n >> 16, (n >> 8) & 255, n & 255].map(m); return '#' + p.map((v) => v.toString(16).padStart(2, '0')).join(''); };

  /* ---------- leaves ---------- */
  const SHAPES = {
    maple: 'M0 -11L2.4 -6.500L6.500 -8.200L5.800 -4L10.500 -3L7.200 0.500L8 4L3 3.600L0.800 6L-0.800 6L-3 3.600L-8 4L-7.200 0.500L-10.500 -3L-5.800 -4L-6.500 -8.200L-2.400 -6.500Z',
    oak: 'M0 -11C2.600 -11 3 -8.600 2.800 -7.400C5 -8.600 7 -6.600 5.400 -4.200C8 -4.600 8.600 -1.600 6 -0.200C8 0.800 7 3.400 4 2.800C3.600 4.600 2 6 0 6C-2 6 -3.600 4.600 -4 2.800C-7 3.400 -8 0.800 -6 -0.200C-8.600 -1.600 -8 -4.600 -5.400 -4.200C-7 -6.600 -5 -8.600 -2.800 -7.400C-3 -8.600 -2.600 -11 0 -11Z',
    beech: 'M0 -11.500C6.500 -7.500 7.500 0 0 6.500C-7.500 0 -6.500 -7.500 0 -11.500Z',
    birch: 'M0 -11C3 -7.500 8.500 -4 7 1C5.600 5 2.500 5.600 0 5.600C-2.500 5.600 -5.600 5 -7 1C-8.500 -4 -3 -7.500 0 -11Z',
  };
  // brown, rust and dull gold: kept softer than every player's color on purpose
  const TINTS = ['#b8662b', '#c68a3f', '#9b4b2e', '#8c6238', '#cda35a', '#a9713a'], KINDS = Object.keys(SHAPES), CELL = 34;
  /** One picture with all leaves: rows are lying, flying, wet lying, wet flying. Column = look. */
  const leafSheet = (k) => {
    const c = document.createElement('canvas'), s = Math.ceil(CELL * k); c.width = s * 24; c.height = s * 4; const g = c.getContext('2d'); g.lineJoin = g.lineCap = 'round';
    for (let look = 0; look < 24; look++) for (let row = 0; row < 4; row++) {
      const path = new Path2D(SHAPES[KINDS[look % 4]]), wet = row > 1, tint = wet ? shade(TINTS[look % 6], -0.42) : TINTS[look % 6]; g.setTransform(k, 0, 0, k, (look + 0.5) * s, (row + 0.5) * s); g.scale(1.12, 1.12); g.translate(0, 1.5);
      if (row % 2 === 0) { g.save(); g.translate(1.4, 2); g.fillStyle = 'rgba(38,24,10,.3)'; g.fill(path); g.restore(); }
      g.strokeStyle = shade(tint, -0.48); g.lineWidth = 1.7; g.stroke(path); g.beginPath(); g.moveTo(0, 5); g.lineTo(0.8, 11); g.stroke(); g.fillStyle = tint; g.fill(path);
      g.save(); g.clip(path); g.fillStyle = shade(tint, 0.2); g.beginPath(); g.ellipse(-4, -5, 5.500, 9, 0.4, 0, TAU); g.fill(); g.restore();
      g.strokeStyle = shade(tint, -0.3); g.lineWidth = 0.9; g.beginPath(); g.moveTo(0, 6); g.lineTo(0, -8); g.moveTo(0, 1); g.lineTo(3.600, -2.600); g.moveTo(0, 1); g.lineTo(-3.600, -2.600); g.moveTo(0, -3); g.lineTo(2.600, -5.600); g.moveTo(0, -3); g.lineTo(-2.600, -5.600); g.stroke();
      if (wet) { g.fillStyle = 'rgba(190,228,240,.95)'; for (const [x, y, r] of [[-3, -4.500, 1.9], [3, -1, 1.5], [-1, 2.500, 1.2]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } }
    }
    return { c, s };
  };
  const goldLeaf = (k) => sprite(64, 64, 32, 32, k, (g) => {
    const glow = g.createRadialGradient(0, 0, 6, 0, 0, 31); glow.addColorStop(0, 'rgba(255,236,150,.95)'); glow.addColorStop(1, 'rgba(255,236,150,0)'); g.fillStyle = glow; g.fillRect(-32, -32, 64, 64);
    const p = new Path2D(SHAPES.maple); g.save(); g.scale(2.05, 2.05); g.translate(0, 1.6); g.strokeStyle = '#7a4a08'; g.lineWidth = 2; g.stroke(p); g.fillStyle = '#ffd23e'; g.fill(p); g.save(); g.clip(p); g.fillStyle = '#fff1a8'; g.beginPath(); g.ellipse(-4, -6, 5, 9, 0.4, 0, TAU); g.fill(); g.restore(); g.restore();
    g.font = '400 17px Caprasimo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#fff6cf'; g.strokeText('10', 0, -1); g.fillStyle = '#5b3506'; g.fillText('10', 0, -1);
  });
  /** Draw the leaves whose height is within lo..hi. k, ox, oy place the scene on the canvas. */
  const drawLeaves = (g, w, sheet, k, ox, oy, lo, hi, still = false) => {
    const { n, x, y, z, high, rot, flip, look, kind } = w, { c, s } = sheet, half = CELL / 2; let drawn = 0;
    for (let i = 0; i < n; i++) {
      const h = z[i]; if (h < lo || h >= hi || kind[i] >= 2) continue; const up = h > 0.5 && !still, wet = kind[i] === 1 ? 2 : 0;
      const a = rot[i], co = Math.cos(a), si = Math.sin(a), turn = up ? Math.cos(flip[i] * 1.7) : 1, f = up ? (Math.abs(turn) < 0.25 ? 0.25 * Math.sign(turn || 1) : turn) : 1, big = k * (1 + h * 0.0016), X = ox + x[i] * k, Y = oy + (y[i] - h - high[i]) * k;
      g.setTransform(co * big, si * big, -si * f * big, co * f * big, X, Y); g.drawImage(c, look[i] * s, (wet + (up ? 1 : 0)) * s, s, s, -half, -half, CELL, CELL); drawn++;
    }
    return drawn;
  };
  /** Soft spots under the leaves that fly. */
  const leafShadows = (g, w, k, ox, oy) => { const { n, x, y, z } = w; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(38,24,10,.2)'; g.beginPath(); for (let i = 0; i < n; i++) if (z[i] > 3) { const r = Math.max(2.5, 7 - z[i] * 0.02) * k, X = ox + x[i] * k, Y = oy + (y[i] + 3) * k; g.moveTo(X + r, Y); g.ellipse(X, Y, r, r * 0.6, 0, 0, TAU); } g.fill(); };

  /* ---------- people ---------- */
  const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); }, oval = (g, x, y, a, b, t = 0) => { g.beginPath(); g.ellipse(x, y, a, b, t, 0, TAU); }, line = (g, w = 3, c = INK) => { g.lineWidth = w; g.strokeStyle = c; g.stroke(); }, both = (g, c, w = 2.6) => { g.fillStyle = c; g.fill(); line(g, w); }, box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const SKIN = { red: '#f3c9a2', blue: '#c98f63', yellow: '#8d5a3b', green: '#f7d5b4', purple: '#e0ab7c', pink: '#a96f49', charcoal: '#f0c39b', teal: '#6f4530' };
  /** Every color has its own hat, so nobody depends on color alone. All drawn round a head of radius 15 at 0,0. */
  const dome = (g) => { g.beginPath(); g.moveTo(-16.5, -3); g.bezierCurveTo(-18, -23, 18, -23, 16.500, -3); g.quadraticCurveTo(0, -8, -16.500, -3); g.closePath(); };
  const HATS = {
    red: { name: 'bobble hat', paint(g, c) { circle(g, 0, -22, 7.500); both(g, '#fff4dc'); dome(g); both(g, c.hex); g.save(); dome(g); g.clip(); g.strokeStyle = c.light; g.lineWidth = 3; for (const x of [-9, 0, 9]) { g.beginPath(); g.moveTo(x * 0.6, -20); g.lineTo(x * 1.2, -2); g.stroke(); } g.restore(); box(g, -18, -8.500, 36, 8.500, 4); both(g, '#fff4dc'); } },
    blue: { name: 'umbrella hat', paint(g, c) { dome(g); both(g, c.dark); g.beginPath(); g.moveTo(0, -16); g.lineTo(0, -36); line(g, 4); const rim = () => { g.beginPath(); g.moveTo(-31, -16); g.bezierCurveTo(-28, -42, 28, -42, 31, -16); for (const x of [21, 10.500, 0, -10.500, -21, -31]) g.quadraticCurveTo(x + 5.200, -21, x, -16); g.closePath(); }; rim(); g.fillStyle = c.hex; g.fill(); g.save(); rim(); g.clip(); g.fillStyle = '#fff8ea'; for (const [a, b] of [[-21, -10.500], [0, 10.500], [21, 31]]) { g.beginPath(); g.moveTo(0, -37); g.quadraticCurveTo(a * 0.9, -33, a, -14); g.lineTo(b, -14); g.quadraticCurveTo(b * 0.9, -33, 0, -37); g.fill(); } g.restore(); rim(); line(g); circle(g, 0, -37, 2.800); both(g, '#f4b53f', 2); } },
    yellow: { name: 'straw hat', paint(g, c) { oval(g, 0, -5, 29, 9.500); both(g, c.hex); oval(g, 0, -6.500, 22, 5); g.strokeStyle = c.dark; g.lineWidth = 1.6; g.stroke(); g.beginPath(); g.moveTo(-15, -7); g.bezierCurveTo(-15, -27, 15, -27, 15, -7); g.quadraticCurveTo(0, -2, -15, -7); g.closePath(); both(g, c.light); g.beginPath(); g.moveTo(-15, -9); g.quadraticCurveTo(0, -3.500, 15, -9); line(g, 5, '#2f6fae'); circle(g, 13, -11, 4); both(g, '#fff4dc', 1.8); } },
    green: { name: 'frog hat', paint(g, c) { dome(g); both(g, c.hex); for (const x of [-10, 10]) { circle(g, x, -20, 8); both(g, c.hex); circle(g, x, -20.500, 5); g.fillStyle = '#fff'; g.fill(); circle(g, x + 0.8, -20, 2.500); g.fillStyle = INK; g.fill(); } g.beginPath(); g.moveTo(-9, -10.500); g.quadraticCurveTo(0, -5.500, 9, -10.500); line(g, 2.2); for (const x of [-12, 12]) { circle(g, x, -9, 2.200); g.fillStyle = '#f4a0a8'; g.fill(); } } },
    purple: { name: 'wizard hat', paint(g, c) { oval(g, 0, -4.500, 26, 7.500); both(g, c.hex); g.beginPath(); g.moveTo(-15, -6); g.bezierCurveTo(-9, -18, -9, -34, 10, -48); g.bezierCurveTo(4, -34, 13, -20, 15, -6); g.quadraticCurveTo(0, -1, -15, -6); g.closePath(); both(g, c.hex); g.beginPath(); g.moveTo(-14, -9); g.quadraticCurveTo(0, -3.500, 14, -9); line(g, 4.500, '#f4b53f'); g.fillStyle = '#ffe27a'; for (const [x, y, r] of [[-1, -19, 4.200], [4, -31, 2.800]]) { g.beginPath(); for (let i = 0; i < 10; i++) g.lineTo(x + Math.sin(i * Math.PI / 5) * r * (i % 2 ? 0.45 : 1), y - Math.cos(i * Math.PI / 5) * r * (i % 2 ? 0.45 : 1)); g.fill(); } } },
    pink: { name: 'bunny ears', paint(g, c) { for (const s of [-1, 1]) { g.save(); g.translate(s * 8, -15); g.rotate(s * 0.2); oval(g, 0, -15, 6.800, 17); both(g, c.hex); oval(g, 0, -14, 3, 11.500); g.fillStyle = '#fff0f3'; g.fill(); g.restore(); } dome(g); both(g, c.hex); g.beginPath(); g.moveTo(-15, -5.500); g.quadraticCurveTo(0, -10.500, 15, -5.500); line(g, 3, '#fff0f3'); } },
    charcoal: { name: 'top hat', paint(g, c) { oval(g, 0, -6, 24, 7); both(g, c.hex); g.beginPath(); g.moveTo(-13, -8); g.lineTo(-15.500, -38); g.quadraticCurveTo(0, -42, 15.500, -38); g.lineTo(13, -8); g.quadraticCurveTo(0, -4, -13, -8); g.closePath(); both(g, c.hex); oval(g, 0, -38, 15, 4); g.fillStyle = c.light; g.fill(); line(g, 2); g.beginPath(); g.moveTo(-13.500, -13); g.quadraticCurveTo(0, -8.500, 13.500, -13); line(g, 6.500, '#fff4dc'); } },
    teal: { name: 'propeller cap', paint(g, c, spin = 0) { dome(g); both(g, c.hex); g.save(); dome(g); g.clip(); g.fillStyle = '#fff4dc'; g.beginPath(); g.moveTo(0, -20); g.lineTo(-7, 0); g.lineTo(7, 0); g.fill(); g.restore(); dome(g); line(g); oval(g, 4, -4, 15, 4.200, 0.06); both(g, c.dark); g.beginPath(); g.moveTo(0, -18); g.lineTo(0, -26); line(g, 3); const a = Math.cos(spin) * 17; for (const s of [-1, 1]) { oval(g, s * a * 0.55, -27, Math.max(2.500, Math.abs(a) * 0.55), 4.200); both(g, s > 0 ? '#e8503f' : '#ffd23e', 2.2); } circle(g, 0, -27, 2.600); g.fillStyle = INK; g.fill(); } },
  };
  const look = (color) => { const hex = root.Cozy.COLORS[color].hex; return { color, hex, dark: shade(hex, -0.3), light: shade(hex, color === 'charcoal' ? 0.32 : 0.42), skin: SKIN[color], hat: HATS[color], sign: new Path2D(root.Cozy.COLORS[color].symbol), ink: color === 'yellow' || color === 'pink' ? '#3a2117' : '#fff' }; };

  const hats = {}; let hatScale = 0;
  /** Hats and heads with their cream edge, made once. */
  const wardrobe = (k) => {
    if (hatScale === k) return; hatScale = k; for (const color of Object.keys(HATS)) {
      const c = look(color), edgeOf = (paint) => { const S = 96, a = sprite(S, S, S / 2, 66, k, paint), out = sprite(S, S, S / 2, 66, k, (g) => { for (let i = 0; i < 12; i++) { g.save(); g.translate(Math.cos(i * TAU / 12) * 3, Math.sin(i * TAU / 12) * 3); put(g, a); g.restore(); } g.globalCompositeOperation = 'source-in'; g.fillStyle = CREAM; g.fillRect(-S, -S, S * 2, S * 2); }); return { a, out }; };
      const frames = color === 'teal' ? [0, 0.7, 1.4, 2.1, 2.8].map((s) => edgeOf((g) => c.hat.paint(g, c, s))) : [edgeOf((g) => c.hat.paint(g, c))]; hats[color] = { frames };
    }
  };
  const hatOf = (color, t) => { const f = hats[color].frames; return f[Math.floor(t * 14) % f.length]; };

  /**
   * One person, feet at 0,0. s: { face, step (walking), move 0..1, on, held, tumble 0..1, hat (is it on), sheet, cloth, wind, windA, time, strong, cocoa, cheer, duel }
   */
  const person = (g, L, s) => {
    const c = Math.cos(s.face), n = Math.sin(s.face), swing = Math.sin(s.step) * 5 * s.move, bob = Math.abs(Math.cos(s.step)) * 2.6 * s.move, puff = s.on ? 1 + Math.sin(s.time * 38) * 0.03 : 1, lean = s.wind * 0.26 * Math.cos(s.windA) - (s.on ? c * 0.07 : 0), back = n < -0.35, size = s.strong ? 1.25 : 1;
    g.save(); if (s.tumble > 0) { g.translate(0, -26 - Math.sin(s.tumble * Math.PI) * 26); g.rotate((1 - s.tumble) * TAU * 1.5 * (c >= 0 ? 1 : -1)); g.translate(0, 26); }
    const legs = (w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(-6, -11); g.lineTo(-6 + swing * c, -3 + swing * n * 0.4); g.moveTo(6, -11); g.lineTo(6 - swing * c, -3 - swing * n * 0.4); g.stroke(); };
    const shoes = (r, col) => { g.fillStyle = col; for (const k of [-1, 1]) { oval(g, k * 6 - k * -swing * c * 1 + c * 2, -3 - k * swing * n * 0.4, r, r * 0.72); g.fill(); } };
    legs(13, CREAM); shoes(9, CREAM); legs(9, INK); shoes(6.500, INK); legs(4.500, '#59423a');
    g.translate(0, -bob); g.rotate(lean);
    const coat = () => { g.beginPath(); g.moveTo(-11, -33); g.bezierCurveTo(-18, -26, -18, -14, -15.500, -8); g.quadraticCurveTo(0, -3.500, 15.500, -8); g.bezierCurveTo(18, -14, 18, -26, 11, -33); g.closePath(); }, pack = () => { g.save(); g.translate(-c * 14, -24 - n * 5); g.scale(size, size); box(g, -9.500, -12, 19, 22, 6); line(g, 8, CREAM); both(g, s.strong ? '#f4b53f' : '#7d8d8f'); box(g, -5, -7.500, 10, 6, 3); g.fillStyle = s.strong ? '#fff4dc' : '#c9d4d2'; g.fill(); g.restore(); };
    const tube = () => { const x0 = c * 7 - n * 7, y0 = -20 + n * 3, x1 = c * 36 * size, y1 = -17 + n * 30 * size, shake = s.on ? Math.sin(s.time * 55) * 0.8 : 0, seg = (w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 4, x1, y1 + shake); g.stroke(); }; seg(17 * size, CREAM); seg(12.500 * size, INK); seg(7.500 * size, s.strong ? '#f4b53f' : '#aebcbb'); g.save(); g.translate(x1, y1 + shake); g.rotate(Math.atan2(y1 - y0, x1 - x0)); g.beginPath(); g.moveTo(-5, -6 * size); g.lineTo(7, -9 * size); g.lineTo(7, 9 * size); g.lineTo(-5, 6 * size); g.closePath(); both(g, L.hex, 2.6); g.restore(); g.fillStyle = L.skin; circle(g, x0 + (x1 - x0) * 0.35, y0 + (y1 - y0) * 0.35 + 3, 5); both(g, L.skin, 2.2); };
    if (!back) pack(); else tube();
    coat(); line(g, 9, CREAM); coat(); both(g, L.hex, 2.8); g.save(); coat(); g.clip(); g.fillStyle = L.dark; g.fillRect(-20, -12, 40, 9); if (!back) { g.fillStyle = '#fff4dc'; for (const y of [-25, -18]) { circle(g, c * 7, y, 1.900); g.fill(); } } g.restore(); if (back) pack();
    // head: the face looks where the blower points
    g.translate(c * 2, -44 + (s.on ? n * 1.5 : 0)); g.rotate(s.duel ? Math.sin(s.time * 40) * 0.05 : 0); const hat = s.hat ? hatOf(L.color, s.time * (s.on || s.wind > 0.2 ? 2 : 0.5)) : null, cheek = s.on ? 2.600 : 0;
    circle(g, 0, 0, 18.500); g.fillStyle = CREAM; g.fill(); if (hat) put(g, hat.out); circle(g, 0, 0, 15); both(g, L.skin, 2.8);
    if (!s.hat) { g.beginPath(); g.moveTo(-13, -8); g.bezierCurveTo(-10, -20, 10, -20, 13, -8); g.quadraticCurveTo(6, -11, 3, -8); g.quadraticCurveTo(-4, -13, -13, -8); both(g, '#5a3a28', 2.2); g.beginPath(); g.moveTo(0, -16); g.quadraticCurveTo(4, -24, 9, -21); g.moveTo(-3, -16); g.quadraticCurveTo(-4, -23, -9, -21); line(g, 2.6); }
    if (!back) {
      const ex = c * 7.500, ey = n * 3 + 1, gap = 5.600 * (1 - Math.abs(c) * 0.35), wild = s.wind > 0.35 || s.duel; if (wild || s.on) { g.fillStyle = 'rgba(236,110,90,.6)'; for (const k of [-1, 1]) { circle(g, ex * 0.7 + k * (gap + 4), ey + 5.500, 3.600 + cheek * 0.5 + (wild ? Math.sin(s.time * 45 + k) * 1.1 : 0)); g.fill(); } }
      g.fillStyle = g.strokeStyle = INK; g.lineWidth = 2.2; for (const k of [-1, 1]) { const x = ex + k * gap; if (s.tumble > 0) { g.beginPath(); g.moveTo(x - 2.400, ey - 2.400); g.lineTo(x + 2.400, ey + 2.400); g.moveTo(x + 2.400, ey - 2.400); g.lineTo(x - 2.400, ey + 2.400); g.stroke(); } else if (wild) { g.beginPath(); g.moveTo(x - 3, ey - 2 * k * 0.6); g.lineTo(x + 3, ey + 2 * k * 0.6); g.stroke(); } else if (s.cheer) { g.beginPath(); g.arc(x, ey + 1, 2.800, Math.PI, 0); g.stroke(); } else { oval(g, x, ey, 2.200, 2.900); g.fill(); } }
      if (s.on) { circle(g, ex * 1.1, ey + 7, 2.600 * puff); g.fill(); } else if (s.cheer) { g.beginPath(); g.arc(ex, ey + 5, 4, 0, Math.PI); g.closePath(); g.fillStyle = '#a5402f'; g.fill(); } else { g.beginPath(); g.arc(ex, ey + 4.500, 3.200, 0.2, Math.PI - 0.2); g.stroke(); }
    }
    if (hat) put(g, hat.a); g.translate(-c * 2, 44); if (!back) tube();
    if (s.sheet > 0) cloth(g, s.cloth, s.time, L); g.restore();
  };
  /** Somebody walked into the washing. */
  const cloth = (g, what, t, L) => {
    const f = Math.sin(t * 9) * 2; if (what === 'pants') { g.save(); g.translate(0, -52); g.scale(1.25, 1.25); pants(g, f); g.restore(); return; } if (what === 'sock') { g.save(); g.translate(-3, -58); g.rotate(0.5); g.scale(1.3, 1.3); sock(g); g.restore(); return; }
    const p = () => { g.beginPath(); g.moveTo(-22, -4); g.bezierCurveTo(-25, -44, -20, -70, 0, -71); g.bezierCurveTo(20, -70, 25, -44, 22, -4 + f); g.quadraticCurveTo(16, -10, 11, -3); g.quadraticCurveTo(5, -10, 0, -3 - f); g.quadraticCurveTo(-6, -10, -11, -3); g.quadraticCurveTo(-17, -10, -22, -4); g.closePath(); }; p(); line(g, 9, CREAM); p(); both(g, what === 'shirt' ? '#cfe3f2' : '#fffdf6'); g.save(); p(); g.clip(); g.fillStyle = what === 'shirt' ? '#9fc4e0' : '#e6edf0'; for (let x = -18; x < 24; x += 12) g.fillRect(x, -80, what === 'shirt' ? 5 : 2, 90); g.restore(); g.fillStyle = INK; for (const x of [-6, 6]) { oval(g, x, -44, 3, 4.600); g.fill(); } oval(g, 0, -33, 3.500, 2.600); g.fill();
    circle(g, 0, -16, 8); both(g, L.hex, 2);
  };
  const pants = (g, f = 0) => { g.beginPath(); g.moveTo(-17, -13); g.lineTo(17, -13); g.quadraticCurveTo(22, 2, 19 + f, 13); g.lineTo(4, 12); g.lineTo(0, 1); g.lineTo(-4, 12); g.lineTo(-19 + f, 13); g.quadraticCurveTo(-22, 2, -17, -13); g.closePath(); line(g, 7, CREAM); both(g, '#fffdf6'); g.fillStyle = '#e58a9b'; for (const [x, y] of [[-10, -4], [9, -6], [-12, 6], [12, 5], [0, -7]]) { circle(g, x, y, 2.400); g.fill(); } }, sock = (g) => { const p = () => { g.beginPath(); g.moveTo(-7, -17); g.lineTo(7, -17); g.lineTo(8, 4); g.quadraticCurveTo(20, 8, 18, 15); g.quadraticCurveTo(8, 19, -4, 14); g.quadraticCurveTo(-9, 8, -7, -17); g.closePath(); }; p(); line(g, 7, CREAM); p(); both(g, '#fff4dc'); g.save(); p(); g.clip(); g.fillStyle = '#d95b4a'; for (const y of [-13, -4, 5]) g.fillRect(-20, y, 50, 4.500); g.restore(); p(); line(g, 2.6); };
  /** Washing in the air. */
  const washing = (g, what, t) => { if (what === 'pants') return pants(g, Math.sin(t * 12) * 3); if (what === 'sock') return sock(g); const f = Math.sin(t * 8) * 6, p = () => { g.beginPath(); if (what === 'shirt') { g.moveTo(-14, -24); g.lineTo(14, -24); g.lineTo(34, -12 + f); g.lineTo(28, 2 + f); g.lineTo(17, -4); g.quadraticCurveTo(20, 14, 17, 26 - f); g.lineTo(-17, 26 + f); g.quadraticCurveTo(-14, 10, -17, -4); g.lineTo(-28, 2 - f); g.lineTo(-34, -12 - f); } else { g.moveTo(-38, -24 + f); g.quadraticCurveTo(-12, -36, 4, -24); g.quadraticCurveTo(24, -14, 38, -26 - f); g.quadraticCurveTo(32, 4, 40, 24 - f); g.quadraticCurveTo(16, 34, 0, 22); g.quadraticCurveTo(-20, 14, -38, 26 + f); g.quadraticCurveTo(-32, 0, -38, -24 + f); } g.closePath(); }; p(); line(g, 8, CREAM); p(); both(g, what === 'shirt' ? '#cfe3f2' : '#fffdf6'); g.save(); p(); g.clip(); g.fillStyle = what === 'shirt' ? '#9fc4e0' : '#dfe8ee'; for (let x = -36; x < 44; x += what === 'shirt' ? 12 : 22) g.fillRect(x + f, -40, what === 'shirt' ? 5 : 8, 80); g.restore(); };

  /* ---------- animals and things ---------- */
  const hedgehog = (g, s) => { // s: { mode, time, left }
    g.save(); if (s.left) g.scale(-1, 1); const ball = s.mode === 'cross', nap = s.mode === 'sleep'; if (ball) { g.translate(0, -16); g.rotate(s.time * 14); }
    const spikes = (r, y, flat) => { g.beginPath(); for (let i = 0; i <= 26; i++) { const a = ball ? (i / 26) * TAU : Math.PI + (i / 26) * Math.PI, q = r + (i % 2 ? 6 : 0); g.lineTo(Math.cos(a) * q * 1.15, y + Math.sin(a) * q * flat); } g.closePath(); }; const breathe = nap ? 1 + Math.sin(s.time * 2.4) * 0.05 : 1; g.scale(1, breathe);
    if (!ball) { g.fillStyle = 'rgba(38,24,10,.28)'; oval(g, 0, 0, 26, 8); g.fill(); if (!nap) for (const x of [-9, 7]) { oval(g, x + Math.sin(s.time * 16 + x) * 2, 0, 4, 3); both(g, '#c79a6b', 2); } }
    spikes(ball ? 17 : 18, ball ? 0 : 1, 1); line(g, 7, CREAM); spikes(ball ? 17 : 18, ball ? 0 : 1, 1); both(g, '#7a5638', 2.4); g.strokeStyle = '#a67c55'; g.lineWidth = 2; for (let i = 0; i < 7; i++) { const a = Math.PI * 1.1 + i * 0.42; g.beginPath(); g.moveTo(Math.cos(a) * 9, Math.sin(a) * 9 - 1); g.lineTo(Math.cos(a) * 14, Math.sin(a) * 14 - 1); g.stroke(); }
    if (!ball) { g.beginPath(); g.moveTo(9, -14); g.quadraticCurveTo(24, -16, 33, -5); g.quadraticCurveTo(26, 2, 9, 1); g.quadraticCurveTo(5, -6, 9, -14); g.closePath(); line(g, 6, CREAM); both(g, '#e7c69b', 2.4); circle(g, 32, -6, 2.800); g.fillStyle = INK; g.fill(); if (nap) { g.beginPath(); g.arc(20, -8, 2.800, 0.1, Math.PI - 0.1); line(g, 2); } else { circle(g, 20, -8, 2.200); g.fillStyle = INK; g.fill(); } } g.restore();
  };
  const dog = (g, s) => { // s: { time, left, roll, air }
    g.save(); if (s.left) g.scale(-1, 1); const run = s.time * 22, fur = '#f0ddb8', ear = '#a9683a'; if (s.roll) { g.translate(0, -8); g.rotate(Math.PI + Math.sin(s.time * 16) * 0.3); g.translate(0, 8); }
    const leg = (x, p) => { g.beginPath(); g.moveTo(x, -16); g.lineTo(x + (s.air ? Math.sign(x) * 12 : Math.sin(run + p) * 10), s.air ? -6 : -1); }; for (const [x, p] of [[-16, 0], [-10, 2], [12, 3.100], [18, 5]]) { leg(x, p); line(g, 13, CREAM); leg(x, p); line(g, 9.500); leg(x, p); line(g, 5, fur); }
    const wag = Math.sin(s.time * 24) * 0.5; g.save(); g.translate(-24, -27); g.rotate(-0.7 + wag); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-10, -4, -13, -16); line(g, 13, CREAM); line(g, 9.500); line(g, 5, ear); g.restore();
    const body = () => { oval(g, -1, -23, 27, 13.500); }, head = () => { oval(g, 29, -36, 14.500, 13); }; body(); line(g, 9, CREAM); head(); line(g, 9, CREAM); body(); both(g, fur); g.save(); body(); g.clip(); g.fillStyle = ear; oval(g, -12, -30, 13, 9); g.fill(); g.restore(); body(); line(g, 2.6); head(); both(g, fur); oval(g, 41, -32, 8, 6); both(g, '#fff6e2', 2.4); circle(g, 47, -34, 3); g.fillStyle = INK; g.fill(); circle(g, 33, -39, 2.500); g.fill(); g.beginPath(); g.moveTo(39, -28); g.quadraticCurveTo(42, -20 + Math.sin(run) * 2, 45, -28); both(g, '#e97f86', 2); g.save(); g.translate(23, -45); g.rotate(-0.5 - Math.abs(Math.sin(run)) * 0.5); oval(g, -4, 6, 6, 12, 0.3); both(g, ear, 2.4); g.restore(); g.restore();
  };
  const mug = (g, full, t) => { // on a stool
    g.fillStyle = 'rgba(38,24,10,.28)'; oval(g, 2, 2, 19, 7); g.fill(); g.beginPath(); g.moveTo(-10, -13); g.lineTo(-13, 0); g.moveTo(10, -13); g.lineTo(13, 0); g.moveTo(0, -11); g.lineTo(0, 3); line(g, 6.500); g.beginPath(); g.moveTo(-10, -13); g.lineTo(-13, 0); g.moveTo(10, -13); g.lineTo(13, 0); g.moveTo(0, -11); g.lineTo(0, 3); line(g, 2.600, '#b57a45'); oval(g, 0, -14, 17, 6.500); both(g, '#c98a50'); if (!full) return;
    const h = -16 - Math.abs(Math.sin(t * 2.6)) * 3; g.save(); g.translate(0, h); g.beginPath(); g.arc(11, -11, 6.500, -1.5, 1.6); line(g, 9.500, CREAM); line(g, 6); line(g, 2.800, '#fffdf6'); box(g, -11, -21, 22, 21, 5); line(g, 7, CREAM); both(g, '#fffdf6'); g.fillStyle = '#d95b4a'; g.fillRect(-10, -11, 20, 4.500); oval(g, 0, -20, 10, 3.800); both(g, '#6b3a22', 2.2); g.fillStyle = '#fff6e6'; circle(g, -3, -20.500, 2.200); g.fill(); circle(g, 3, -19.500, 2); g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; for (const x of [-4, 4]) { g.beginPath(); for (let i = 0; i < 7; i++) g.lineTo(x + Math.sin(t * 3 + i * 0.9 + x) * 2.600, -26 - i * 3.400); g.stroke(); } g.restore();
  };
  const pumpkin = (g) => { g.fillStyle = 'rgba(38,24,10,.3)'; oval(g, 3, 5, 36, 15); g.fill(); g.strokeStyle = '#5d7a3c'; g.lineWidth = 5; g.beginPath(); g.moveTo(-10, 4); g.bezierCurveTo(-44, 14, -40, -8, -52, -2); g.stroke(); for (const [x, r] of [[-22, 14], [22, 14], [-12, 17], [12, 17], [0, 17]]) { oval(g, x, -14, r, 23); both(g, x ? '#e3853a' : '#ee9748', 3); } g.beginPath(); g.moveTo(-3, -34); g.quadraticCurveTo(-2, -44, 6, -47); g.lineTo(9, -41); g.quadraticCurveTo(5, -40, 5, -33); g.closePath(); both(g, '#6f8a45'); g.fillStyle = 'rgba(255,240,200,.5)'; oval(g, -13, -23, 4, 8, 0.3); g.fill(); };
  const bush = (g) => { g.fillStyle = 'rgba(20,34,20,.32)'; oval(g, 3, 5, 36, 14); g.fill(); g.beginPath(); for (let i = 0; i <= 11; i++) { const a = (i / 11) * TAU + 0.2, x = Math.cos(a) * 27, y = -14 + Math.sin(a) * 21; g.moveTo(x + 11, y); g.arc(x, y, 11, 0, TAU); } line(g, 6); g.fillStyle = '#4f7d5a'; g.fill(); oval(g, 0, -14, 28, 22); g.fill(); g.fillStyle = '#6b9a70'; for (const [x, y, r] of [[-12, -26, 10], [6, -30, 9], [18, -20, 8], [-20, -14, 7]]) { circle(g, x, y, r); g.fill(); } g.fillStyle = '#e9f2f7'; for (const [x, y] of [[-16, -20], [2, -10], [14, -26], [20, -6], [-6, -32], [-24, -4]]) { circle(g, x, y, 3.400); g.fill(); g.fillStyle = '#f4b53f'; circle(g, x, y, 1.300); g.fill(); g.fillStyle = '#e9f2f7'; } };
  const chimney = (g) => { g.fillStyle = 'rgba(20,20,40,.34)'; oval(g, 4, 5, 38, 15); g.fill(); box(g, -28, -40, 56, 48, 5); both(g, '#a8675a', 3.200); g.save(); box(g, -28, -40, 56, 48, 5); g.clip(); g.strokeStyle = '#8a4f46'; g.lineWidth = 2; for (let r = 0; r < 5; r++) { const y = -32 + r * 10; g.beginPath(); g.moveTo(-30, y); g.lineTo(30, y); for (let x = -26 + (r % 2) * 9; x < 30; x += 18) { g.moveTo(x, y); g.lineTo(x, y + 10); } g.stroke(); } g.restore(); box(g, -34, -50, 68, 15, 5); both(g, '#d8b9a0', 3.200); oval(g, 0, -45, 21, 6); both(g, '#3b2a30', 2.600); };
  const treat = { pumpkin, bush, chimney };
  /** Owls and geese: the two teams. */
  const TEAMS = [{ name: 'Owls', one: 'Owl', hex: '#4a5ab0', ink: '#fff', icon: 'M4 3C7 3 8 5 12 5C16 5 17 3 20 3C20 6 21 8 21 12C21 18 17 22 12 22C7 22 3 18 3 12C3 8 4 6 4 3ZM8.300 8.200a3.200 3.200 0 1 0 0 6.400a3.200 3.200 0 1 0 0 -6.400ZM15.700 8.200a3.200 3.200 0 1 0 0 6.400a3.200 3.200 0 1 0 0 -6.400ZM12 14l-1.600 2.400l1.600 2l1.600 -2Z' }, { name: 'Geese', one: 'Goose', hex: '#f6efdf', ink: '#3a2117', icon: 'M9 22C5 18 4 13 6 9C7 4 10 2 13 2C16 2 18 4 18 7L23 9L18 11C16 12 15 13 15 16C15 19 16 20 17 22ZM13.500 5.200a1.300 1.300 0 1 0 0 2.600a1.300 1.300 0 1 0 0 -2.600Z' }];
  /** For HTML: a drawing in its own little canvas. */
  const picture = (w, h, paint, ratio = Math.min(3, root.devicePixelRatio || 1)) => { const c = document.createElement('canvas'); c.width = w * ratio; c.height = h * ratio; c.style.width = w + 'px'; c.style.height = h + 'px'; c.setAttribute('aria-hidden', 'true'); const g = c.getContext('2d'); g.scale(ratio, ratio); g.lineJoin = g.lineCap = 'round'; paint(g); return c; };
  const STILL = { face: 1.25, step: 0, move: 0, on: false, held: 0, tumble: 0, hat: true, sheet: 0, cloth: '', wind: 0, windA: 0, time: 0.4, strong: false, cocoa: false, cheer: true, duel: false };
  /** Somebody's portrait. */
  const portrait = (color, size, extra = {}) => { wardrobe(3); const c = picture(size, size, (g) => { g.translate(size * 0.47, size * 0.93); g.scale(size / 108, size / 108); person(g, look(color), { ...STILL, ...extra }); }); hatScale = 0; return c; };


  Blow.art = { sprite, put, shade, INK, CREAM, TAU, leafSheet, goldLeaf, drawLeaves, leafShadows, TINTS, HATS, look, wardrobe, hatOf, person, STILL, washing, hedgehog, dog, mug, treat, TEAMS, picture, portrait, circle, oval, line, both, box };
})(window);
