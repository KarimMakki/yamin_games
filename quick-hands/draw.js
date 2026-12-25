/* The drawing kit: everything on the TV and on the phones is painted with these. QHArt.mitt is the star, a knitted mitten with a face in its player's color. */
(function (root) {
  'use strict';
  const QH = root.QH, TAU = Math.PI * 2, { clamp } = QH;
  const C = { paper: '#fff4de', cream: '#fff1d6', tan: '#f0d5a8', ink: '#352018', soft: '#8a6650', honey: '#f4b53f', gold: '#ffcf5a', red: '#cf4030', leaf: '#6fa15a', dark: '#3f6b46', sky: '#a9d6dc', wood: '#a86f43', bark: '#6b3f26', night: '#2d3a63', white: '#fffdf6' };
  const paths = new Map(), P = (d) => { let p = paths.get(d); if (!p) paths.set(d, (p = new Path2D(d))); return p; };
  const mixes = new Map(), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const key = a + b + k; let v = mixes.get(key); if (!v) { const p = rgb(a), q = rgb(b); mixes.set(key, (v = '#' + p.map((x, i) => Math.round(x + (q[i] - x) * k).toString(16).padStart(2, '0')).join(''))); } return v; };
  const dark = (h, k = 0.35) => mix(h, '#23120c', k), light = (h, k = 0.35) => mix(h, '#fff6e0', k);

  const dot = (g, x, y, r, fill) => { if (fill) g.fillStyle = fill; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); };
  const ring = (g, x, y, r, hex, w = 6) => { g.strokeStyle = hex; g.lineWidth = w; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.stroke(); };
  const oval = (g, x, y, a, b, fill, turn = 0) => { if (fill) g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, Math.max(0, a), Math.max(0, b), turn, 0, TAU); g.fill(); };
  const box = (g, x, y, w, h, r, fill, edge, lw = 6) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (edge) { g.strokeStyle = edge; g.lineWidth = lw; g.stroke(); } };
  const line = (g, pts, hex, w = 6, close) => { g.strokeStyle = hex; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); g.stroke(); };
  const poly = (g, pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const path = (g, d, fill, edge, w = 5) => { const p = P(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (edge) { g.strokeStyle = edge; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(p); } };
  const at = (g, x, y, paint, k = 1, turn = 0, ky = k) => { g.save(); g.translate(x, y); if (turn) g.rotate(turn); if (k !== 1 || ky !== 1) g.scale(k, ky); paint(g); g.restore(); };
  const star = (g, x, y, r, fill, turn = 0, n = 5, inner = 0.48) => { g.fillStyle = fill; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = turn - Math.PI / 2 + (i * Math.PI) / n, d = i % 2 ? r * inner : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } g.closePath(); g.fill(); };
  /** Text in the title font. o: align, font 'b' for the plain bold one, edge: outline color, max: widest it may get */
  const text = (g, str, x, y, size, fill = C.ink, o = {}) => {
    str = String(str); g.font = o.font === 'b' ? `800 ${size}px Nunito, system-ui, sans-serif` : `400 ${size}px Caprasimo, Georgia, serif`; g.textAlign = o.align || 'center'; g.textBaseline = 'alphabetic';
    if (o.max) { const w = g.measureText(str).width; if (w > o.max) { size *= o.max / w; g.font = o.font === 'b' ? `800 ${size}px Nunito, system-ui, sans-serif` : `400 ${size}px Caprasimo, Georgia, serif`; } }
    if (o.edge) { g.lineJoin = 'round'; g.lineWidth = o.w || size * 0.22; g.strokeStyle = o.edge; g.strokeText(str, x, y); } g.fillStyle = fill; g.fillText(str, x, y);
  };
  const symbol = (g, color, x, y, size, fill = '#fff') => { const c = root.Cozy?.COLORS?.[color]; if (c) at(g, x - size / 2, y - size / 2, () => path(g, c.symbol, fill), size / 24); };

  /* ---------- the mitten ---------- */
  const BODY = 'M-50-34C-60-84-62-186 0-190C60-188 62-96 50-34Z', THUMB = 'M-17 6C-22-22-22-66 0-68C23-68 23-24 17 6Z';
  const eyes = (g, mood, t, look, lids) => {
    const [lx, ly] = look, blink = mood !== 'shock' && (t * 0.31 + lids) % 1 < 0.035;
    if (mood === 'happy' || mood === 'proud') { for (const x of [-20, 20]) { g.strokeStyle = C.ink; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(x, -124, 11, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); } return; }
    if (mood === 'asleep' || blink) { for (const x of [-20, 20]) { g.strokeStyle = C.ink; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(x, -132, 11, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); } return; }
    if (mood === 'dizzy') { for (const x of [-20, 20]) { oval(g, x, -128, 15, 18, '#fff'); g.strokeStyle = C.ink; g.lineWidth = 3.2; g.beginPath(); for (let a = 0; a < 13; a += 0.5) g.lineTo(x + Math.cos(a + t * 5) * a * 0.95, -128 + Math.sin(a + t * 5) * a * 0.95); g.stroke(); } return; }
    const big = mood === 'shock' ? 1.22 : 1; for (const x of [-20, 20]) { oval(g, x, -128, 14.5 * big, 18 * big, '#fff'); dot(g, x + lx * 6, -127 + ly * 8, mood === 'shock' ? 5.5 : 8.5, C.ink); dot(g, x + lx * 6 + 3, -130.5 + ly * 8, 2.6, '#fff'); }
    if (mood === 'focus') { line(g, [[-34, -152], [-12, -146]], C.ink, 5); line(g, [[34, -152], [12, -146]], C.ink, 5); }
    if (mood === 'sad') { line(g, [[-36, -146], [-14, -154]], C.ink, 5); line(g, [[36, -146], [14, -154]], C.ink, 5); }
  };
  const mouth = (g, mood) => {
    if (mood === 'happy' || mood === 'proud') { path(g, 'M-20-104Q0-98 20-104Q18-76 0-76Q-18-76-20-104Z', '#6b1f1a'); oval(g, 0, -81, 10, 5.500, '#f08a7c'); return; }
    if (mood === 'shock') { oval(g, 0, -90, 10, 14, '#6b1f1a'); return; }
    g.strokeStyle = C.ink; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath();
    if (mood === 'sad') g.arc(0, -80, 14, Math.PI * 1.2, Math.PI * 1.8); else if (mood === 'dizzy') { g.moveTo(-18, -92); g.quadraticCurveTo(-9, -102, 0, -92); g.quadraticCurveTo(9, -82, 18, -92); } else if (mood === 'focus') { g.moveTo(-11, -95); g.lineTo(11, -95); } else if (mood === 'asleep') g.ellipse(0, -92, 6, 7, 0, 0, TAU); else g.arc(0, -104, 14, Math.PI * 0.2, Math.PI * 0.8);
    g.stroke(); if (mood === 'focus') { oval(g, 8, -89, 6, 7, '#f08a7c'); }
  };
  /**
   * A mitten standing at x, y (the middle of its cuff's lower edge), 200 units high times `size`.
   * o: hex, color, mood ('calm' focus happy proud sad shock dizzy asleep), t, look [x, y] -1 to 1, lean, thumb (0 down to 1 up), sx, sy, fx, crown, hat, halo
   */
  const mitt = (g, x, y, size, o = {}) => {
    const { hex = '#cf4030', color, mood = 'calm', t = 0, look = [0, 0], lean = 0, thumb = 0.3, sx = 1, sy = 1, fx } = o, flat = fx === 'flat' ? 0.42 : 1, main = fx === 'soot' ? mix(hex, '#2a2320', 0.72) : fx === 'mud' ? mix(hex, '#6d4a2c', 0.3) : hex, edge = dark(main, 0.45), breath = 1 + Math.sin(t * 2.6 + (o.seat || 0)) * 0.012;
    g.save(); g.translate(x, y); g.scale(size * sx * (flat < 1 ? 1.35 : 1), size * sy * flat * breath);
    g.fillStyle = 'rgba(30,15,8,.18)'; g.beginPath(); g.ellipse(0, 0, 56, 10, 0, 0, TAU); g.fill(); g.rotate(lean);
    g.save(); g.translate(44, -66); g.rotate(0.95 - thumb * 0.95); path(g, THUMB, main, edge, 5); g.restore();
    path(g, BODY, main, edge, 5);
    g.save(); g.clip(P(BODY)); g.globalAlpha = 0.16; oval(g, -34, -150, 22, 46, '#fff', 0.2); g.globalAlpha = 0.28; g.strokeStyle = light(main, 0.75); g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); for (let i = -6; i <= 6; i++) g.lineTo(i * 10, i % 2 ? -62 : -52); g.stroke(); g.globalAlpha = 1; g.restore();
    g.globalAlpha = 0.5; oval(g, -37, -104, 9, 6, light('#f0705e', 0.3)); oval(g, 37, -104, 9, 6, light('#f0705e', 0.3)); g.globalAlpha = 1;
    eyes(g, mood, t, look, (o.seat || 0) * 0.137); mouth(g, mood);
    box(g, -54, -46, 108, 44, 13, light(main, 0.62), edge, 5); g.strokeStyle = light(main, 0.35); g.lineWidth = 4; g.beginPath(); for (const i of [-40, -28, 28, 40]) { g.moveTo(i, -38); g.lineTo(i, -10); } g.stroke();
    if (color) { dot(g, 0, -24, 17, main); symbol(g, color, 0, -24, 23); }
    if (fx === 'wet') { g.globalAlpha = 0.85; path(g, 'M-58-150C-50-196 50-198 58-150C58-120 48-118 46-140C40-104 30-110 28-138C20-92 4-96 2-140C-8-110-20-108-22-138C-30-86-44-100-42-138C-50-120-58-124-58-150Z', o.drip || '#a8683a'); g.globalAlpha = 1; for (let i = 0; i < 4; i++) { const k = (t * 0.9 + i * 0.27) % 1; path(g, `M${-36 + i * 24} -100`, null); oval(g, -38 + i * 25, -110 + k * 100, 4, 7, o.drip || '#a8683a'); } }
    if (fx === 'mud') for (const [a, b, r] of [[-30, -160, 15], [22, -172, 12], [38, -84, 13], [-38, -80, 11], [4, -66, 10]]) { dot(g, a, b, r, '#5d3d24'); dot(g, a + r, b + r * 0.6, r * 0.45, '#5d3d24'); }
    if (fx === 'pie') { path(g, 'M-62-150C-66-186-40-182-34-190C-14-206 10-196 26-194C58-196 66-166 60-146C70-118 50-104 44-110C36-92 16-100 8-104C-8-88-30-94-36-108C-58-104-66-128-62-150Z', '#fff3df'); path(g, 'M-40-150C-30-172 26-176 40-146C36-120-30-114-40-150Z', '#d8435a'); for (const s of [-18, 18]) { dot(g, s, -146, 11, '#fff'); dot(g, s, -145, 5, C.ink); } }
    if (fx === 'soot') { g.globalAlpha = 0.5; for (let i = 0; i < 3; i++) { const k = (t * 0.5 + i / 3) % 1; dot(g, Math.sin(i * 2.4 + t) * 20, -196 - k * 60, 10 + k * 14, '#6e6460'); } g.globalAlpha = 1; }
    if (mood === 'asleep' || fx === 'asleep') { const k = (t * 0.45) % 1; g.globalAlpha = 1 - k; text(g, 'z', 44 + k * 20, -176 - k * 40, 30 + k * 14, C.cream, { edge: C.ink, w: 6 }); g.globalAlpha = 1; }
    if (mood === 'dizzy') for (let i = 0; i < 3; i++) { const a = t * 3.4 + i * 2.1; star(g, Math.cos(a) * 52, -200 + Math.sin(a) * 13, 12, C.gold, a); }
    if (o.hat === 'chef') { path(g, 'M-44-176C-84-196-72-250-38-240C-30-272 30-272 38-240C72-250 84-196 44-176Z', '#fffdf6', '#d8c9ae', 5); box(g, -46, -190, 92, 26, 8, '#fffdf6', '#d8c9ae', 5); }
    if (o.crown) { path(g, 'M-34-186L-42-228L-20-208L0-238L20-208L42-228L34-186Z', C.gold, '#b9741a', 5); for (const [a, b] of [[-42, -230], [0, -240], [42, -230]]) dot(g, a, b, 6, '#fff1c4'); }
    if (o.halo) { g.strokeStyle = 'rgba(255,240,180,.95)'; g.lineWidth = 7; g.beginPath(); g.ellipse(0, -214 + Math.sin(t * 2) * 4, 34, 10, 0, 0, TAU); g.stroke(); }
    g.restore();
  };

  /* ---------- a pointing finger, for the short pictures ---------- */
  const hand = (g, x, y, down, size = 1) => {
    if (down) { ring(g, x, y, 46 * size, 'rgba(244,181,63,.95)', 12 * size); }
    at(g, x, y, () => { const e = '#8a5a38'; g.fillStyle = 'rgba(40,20,10,.16)'; g.beginPath(); g.ellipse(30, 250, 96, 60, 0, 0, TAU); g.fill(); path(g, 'M-30 24C-30-10 30-10 30 24L32 128C60 110 124 124 128 168C132 226 120 286 74 300L-14 300C-60 280-92 222-104 186C-108 160-74 152-58 172L-32 198Z', '#fff1dc', e, 9); path(g, 'M34 130L34 180M66 124L66 176M98 134L98 178', null, e, 8); box(g, -36, 292, 130, 54, 16, C.red, dark(C.red), 9); path(g, 'M-14 14C-10 4 10 4 14 14L14 26C6 32-6 32-14 26Z', '#ffd9c0'); }, size * (down ? 0.94 : 1.04), -0.22);
  };

  /* ---------- big soft button ---------- */
  const button = (g, x, y, r, hex, down) => { dot(g, x, y + r * 0.13, r, dark(hex, 0.45)); const y2 = y + (down ? r * 0.09 : 0); dot(g, x, y2, r, hex); g.globalAlpha = 0.25; oval(g, x, y2 - r * 0.48, r * 0.62, r * 0.26, '#fff'); g.globalAlpha = 1; return y2; };

  /* ---------- little things ---------- */
  /** Things of about 100 by 100, around 0, 0. */
  const THINGS = {
    teapot(g) { ring(g, 34, 2, 22, '#2f72b3', 9); path(g, 'M-30 6C-56 2-46-30-58-30L-42-34C-32-30-34-12-22-12Z', '#2f72b3'); oval(g, 0, 8, 38, 34, '#3f86c6'); box(g, -24, -30, 48, 10, 5, '#2f72b3'); dot(g, 0, -34, 7, C.gold); for (const [x, y] of [[-14, 4], [12, 14], [2, -8]]) dot(g, x, y, 5, '#fff1d6'); },
    key(g) { ring(g, -22, 0, 18, '#d99a2b', 12); line(g, [[-4, 0], [44, 0]], '#d99a2b', 12); line(g, [[40, 0], [40, 18]], '#d99a2b', 10); line(g, [[22, 0], [22, 14]], '#d99a2b', 10); },
    candle(g) { box(g, -13, -18, 26, 54, 5, '#fff1d6', '#d9b98a', 4); path(g, 'M0-58C16-38 12-24 0-22C-12-24-16-38 0-58Z', '#f28a2e'); oval(g, 0, -31, 5, 8, '#ffe28a'); oval(g, 0, 38, 32, 9, '#b5792f'); },
    apple(g) { path(g, 'M0-18C-14-34-44-24-42 8C-40 36-18 48 0 40C18 48 40 36 42 8C44-24 14-34 0-18Z', '#d84a3a'); line(g, [[0, -18], [5, -40]], C.bark, 6); path(g, 'M6-32C16-50 34-46 38-42C30-28 16-26 6-32Z', C.leaf); oval(g, -22, -2, 6, 12, 'rgba(255,255,255,.45)', 0.4); },
    sock(g) { path(g, 'M-18-46H18V4C18 14 44 16 42 34C40 48 0 46-10 38C-22 30-18 6-18-46Z', '#7f4fa5'); box(g, -21, -48, 42, 15, 5, '#f4d9ff'); path(g, 'M-18-18H18V-6H-18Z', '#f4d9ff'); },
    bell(g) { path(g, 'M0-44C28-44 26-6 34 14L42 28H-42L-34 14C-26-6-28-44 0-44Z', '#f0b33c', '#b9741a', 5); dot(g, 0, 34, 10, '#8a5a1c'); dot(g, 0, -47, 7, '#b9741a'); },
    mushroom(g) { path(g, 'M-14 2C-10 22-18 42-14 44H14C18 42 10 22 14 2Z', '#fff1d6', '#d9b98a', 4); path(g, 'M-46 6C-46-52 46-52 46 6C30 14-30 14-46 6Z', '#cf4030'); for (const [x, y, r] of [[-20, -14, 8], [8, -26, 7], [26, -6, 6]]) dot(g, x, y, r, '#fff6e6'); },
    fish(g) { path(g, 'M26 0L50-20V20Z', '#2b938f'); oval(g, -4, 0, 38, 24, '#3dbab4'); dot(g, -24, -5, 7, '#fff'); dot(g, -25, -5, 3.5, C.ink); path(g, 'M2-14Q12 0 2 14', null, '#2b938f', 5); },
    cup(g) { ring(g, 30, 0, 15, '#3f8f4f', 9); path(g, 'M-34-30H30C30 18 22 36-2 36C-26 36-34 18-34-30Z', '#58a868'); path(g, 'M-34-14H30V-2H-33Z', '#fff1d6'); },
    clover(g) { line(g, [[0, 6], [8, 46]], '#3f8f4f', 7); for (const a of [0.785, 2.356, 3.927, 5.498]) oval(g, Math.cos(a) * 19, Math.sin(a) * 19 - 6, 17, 17, '#5fb06b'); dot(g, 0, -6, 6, '#3f8f4f'); },
    spoon(g) { line(g, [[4, 4], [34, 40]], '#9aa3a8', 10); oval(g, -14, -18, 20, 27, '#b9c2c6', -0.7); oval(g, -14, -18, 11, 17, '#dbe2e4', -0.7); },
    button(g) { dot(g, 0, 0, 38, '#e8794f'); ring(g, 0, 0, 28, '#c95c34', 5); for (const [x, y] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) dot(g, x, y, 5, '#7c3216'); },
  };
  const thing = (g, name, x, y, k = 1, turn = 0) => at(g, x, y, () => THINGS[name](g), k, turn);
  /** A sheep of about 100 by 80 looking right. */
  const sheep = (g, x, y, k, { left = false, step = 0, hex = '#fffaf0', mood } = {}) => at(g, x, y, () => {
    if (left) g.scale(-1, 1); g.strokeStyle = '#4a3a34'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); for (const [i, lx] of [-24, -8, 10, 24].entries()) { g.moveTo(lx, 20); g.lineTo(lx + Math.sin(step + i * 1.7) * 9, 40); } g.stroke();
    g.fillStyle = '#e6d6bf'; g.beginPath(); for (const [a, b, r] of [[-34, 4, 18], [-18, 14, 20], [6, 16, 21], [28, 8, 17]]) { g.moveTo(a + r, b); g.arc(a, b, r, 0, TAU); } g.fill();
    g.fillStyle = hex; g.beginPath(); for (const [a, b, r] of [[-34, -6, 19], [-16, -18, 21], [8, -20, 22], [28, -8, 19], [0, 0, 28]]) { g.moveTo(a + r, b); g.arc(a, b, r, 0, TAU); } g.fill();
    oval(g, 36, -30, 11, 5, '#4a3a34', -0.5); oval(g, 48, -16, 17, 21, '#5b4840', -0.25); dot(g, 53, -21, 5.5, '#fff'); dot(g, 55, -20.5, 2.8, '#1c1210'); if (mood === 'happy') path(g, 'M50-6Q57-2 61-9', null, '#fff1d6', 3); oval(g, 38, -37, 12, 8, hex);
  }, k);
  /** Grass, sky and hills behind a big scene. y: where the ground begins. */
  const meadow = (g, y, { sky = ['#9ed2dc', '#e6f1da'], hill = '#a5c97a', ground = '#86b45e', w = 2400, h = 900 } = {}) => { const s = g.createLinearGradient(0, -120, 0, y); s.addColorStop(0, sky[0]); s.addColorStop(1, sky[1]); g.fillStyle = s; g.fillRect(-400, -300, w, y + 340); oval(g, 260, y + 90, 520, 190, hill); oval(g, 1180, y + 110, 640, 230, hill); g.fillStyle = ground; g.fillRect(-400, y, w, h); };
  const cloud = (g, x, y, k, hex = 'rgba(255,253,246,.9)') => { g.fillStyle = hex; g.beginPath(); for (const [a, b, r] of [[-50, 6, 30], [-14, -12, 40], [32, -4, 34], [64, 10, 24]]) { g.moveTo(x + (a + r) * k, y + b * k); g.arc(x + a * k, y + b * k, r * k, 0, TAU); } g.fill(); };
  /** The part of a face that tells right from wrong without color. */
  const tick = (g, x, y, r, ok) => { dot(g, x, y, r, ok ? '#3f8f4f' : '#a8433a'); if (ok) line(g, [[x - r * 0.42, y + r * 0.04], [x - r * 0.1, y + r * 0.36], [x + r * 0.46, y - r * 0.34]], '#fff', r * 0.24); else { line(g, [[x - r * 0.34, y - r * 0.34], [x + r * 0.34, y + r * 0.34]], '#fff', r * 0.24); line(g, [[x + r * 0.34, y - r * 0.34], [x - r * 0.34, y + r * 0.34]], '#fff', r * 0.24); } };

  root.QHArt = { C, P, TAU, mix, dark, light, dot, ring, oval, box, line, poly, path, at, star, text, symbol, mitt, hand, button, thing, THINGS: Object.keys(THINGS), sheep, meadow, cloud, tick, clamp };
})(window);
