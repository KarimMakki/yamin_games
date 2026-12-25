/* All the drawing that the TV and the ghost's phone share: the house, the haunted things, the people and the ghost. Plain canvas, in house units. */
(function (root) {
  'use strict';
  const R = root.GhostRules, { sin, cos, PI, abs, max, min } = Math, paths = new Map();
  const INK = '#352018', WOOD = '#8a5532', DARKWOOD = '#5b3420', GOLD = '#e8b04a', CREAM = '#fff1d6', SPOOK = '#a8f0dc';
  // iPhones from before 2022 have no roundRect
  const ctx2d = root.CanvasRenderingContext2D?.prototype; if (ctx2d && !ctx2d.roundRect) ctx2d.roundRect = function (x, y, w, h, r = 0) { const k = max(0, min(r, w / 2, h / 2)); this.moveTo(x + k, y); this.arcTo(x + w, y, x + w, y + h, k); this.arcTo(x + w, y + h, x, y + h, k); this.arcTo(x, y + h, x, y, k); this.arcTo(x, y, x + w, y, k); this.closePath(); };
  const P = (d) => { let p = paths.get(d); if (!p) paths.set(d, (p = new Path2D(d))); return p; };
  const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const egg = (g, x, y, a, b, c, turn = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, 7); g.fill(); };
  const box = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const fill = (g, d, c) => { g.fillStyle = c; g.fill(P(d)); };
  const line = (g, d, c, w = 4) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(P(d)); };
  const at = (g, x, y, turn, fn, sx = 1, sy = sx) => { g.save(); g.translate(x, y); if (turn) g.rotate(turn); if (sx !== 1 || sy !== 1) g.scale(sx, sy); fn(); g.restore(); };
  const shadow = (g, x, y, a, b) => egg(g, x, y, a, b, 'rgba(30,16,20,.28)');

  /* ---------- the house, painted once ---------- */
  const LOOK = {
    library: { floor: '#b98352', plank: '#a87444', paper: '#66855f', rug: ['#7f3f39', '#e0b56a'] }, music: { floor: '#c08a56', plank: '#af7a49', paper: '#a5564b', rug: ['#2f6f60', '#f0cf8a'] },
    kitchen: { floor: '#efdcb4', tile: '#dfc48f', paper: '#dd9f58' }, garden: { floor: '#b4c19a', tile: '#a1b187', paper: '#7fb3a2' }, bath: { floor: '#c6dedb', tile: '#adcfce', paper: '#6f9fa8' },
    hall: { floor: '#c99860', plank: '#b98851', paper: '#85607c', rug: ['#a5443c', '#f0c777'] }, dining: { floor: '#b88350', plank: '#a87443', paper: '#577693', rug: ['#5d4a86', '#e7c98f'] },
    bedroom: { floor: '#c79b6e', plank: '#b88c5f', paper: '#7b85ae', rug: ['#4d7aa8', '#f3e3c0'] }, nursery: { floor: '#dcb67f', plank: '#cda76f', paper: '#dd9484', rug: ['#e9a94c', '#fff1d6'] }, living: { floor: '#bd8751', plank: '#ac7844', paper: '#a8683f', rug: ['#8c3f4a', '#f0cf8a'] },
  };
  const FACE = 34; // how much of the wall behind a room can be seen
  /** Small warm lamps: decoration only. x, y and how strong. */
  const LAMPS = [[270, 40, 0.8], [586, 40, 0.8], [872, 40, 0.8], [928, 40, 0.7], [34, 296, 0.7], [292, 300, 0.8], [848, 300, 0.8], [912, 296, 0.8], [312, 580, 0.8], [368, 580, 0.8], [668, 580, 0.8], [1150, 662, 1.5]];
  const house = (g) => {
    for (const r of R.ROOMS) {
      const l = LOOK[r.id]; g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); g.fillStyle = l.floor; g.fillRect(r.x, r.y, r.w, r.h);
      if (l.tile) { g.fillStyle = l.tile; const s = 36; for (let y = 0; y * s < r.h; y++) for (let x = 0; x * s < r.w; x++) if ((x + y) % 2) g.fillRect(r.x + x * s, r.y + y * s, s, s); } else {
        g.strokeStyle = l.plank; g.lineWidth = 2.5; g.beginPath(); for (let y = r.y + 20, n = 0; y < r.y + r.h; y += 22, n++) { g.moveTo(r.x, y); g.lineTo(r.x + r.w, y); for (let x = r.x + 40 + ((n * 67) % 110); x < r.x + r.w; x += 130) { g.moveTo(x, y); g.lineTo(x, y + 22); } } g.stroke();
      }
      if (l.rug) {
        const cx = r.x + r.w / 2, cy = r.y + r.h / 2 + 18;
        if (r.id === 'music' || r.id === 'nursery') { dot(g, cx, cy, 78, l.rug[0]); g.strokeStyle = l.rug[1]; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, 64, 0, 7); g.stroke(); if (r.id === 'nursery') { g.save(); g.translate(cx - 42, cy - 42); g.scale(3.5, 3.5); fill(g, 'M12 2l3 6.6 7.2.8-5.4 4.8 1.6 7.1L12 17.6l-6.4 3.7 1.6-7.1L1.8 9.4 9 8.600z', l.rug[1]); g.restore(); } else dot(g, cx, cy, 26, l.rug[1]); } else {
          const w = r.w * (r.id === 'hall' ? 0.78 : 0.56), h = r.id === 'hall' ? 116 : 116; box(g, cx - w / 2, cy - h / 2, w, h, 10, l.rug[0]); g.strokeStyle = l.rug[1]; g.lineWidth = 5; g.beginPath(); g.roundRect(cx - w / 2 + 11, cy - h / 2 + 11, w - 22, h - 22, 6); g.stroke();
          g.fillStyle = l.rug[1]; g.globalAlpha = 0.55; for (let x = cx - w / 2 + 46; x <= cx + w / 2 - 40; x += (w - 92) / Math.max(1, Math.round((w - 92) / 74))) { g.beginPath(); g.moveTo(x, cy - 24); g.lineTo(x + 17, cy); g.lineTo(x, cy + 24); g.lineTo(x - 17, cy); g.fill(); } g.globalAlpha = 1;
        }
      }
      // the wall behind, with paper and a skirting board
      const top = r.y + (r.y ? R.T : 0); g.fillStyle = l.paper; g.fillRect(r.x, top, r.w, FACE); g.fillStyle = 'rgba(255,255,255,.13)'; for (let x = r.x + 12; x < r.x + r.w; x += 24) g.fillRect(x, top, 9, FACE); g.fillStyle = '#f0dcb4'; g.fillRect(r.x, top + FACE - 6, r.w, 6); g.fillStyle = 'rgba(40,20,20,.16)'; g.fillRect(r.x, top + FACE, r.w, 9);
      g.restore();
    }
    /* things that only stand there */
    const books = (x, y, w, h) => { box(g, x, y, w, h, 4, DARKWOOD); const C = ['#cf4030', '#eeae25', '#3f8f4f', '#2f72b3', '#7f4fa5', '#f6dfb8']; for (let s = 0; s < 2; s++) { const y0 = y + 4 + (s * (h - 4)) / 2, hh = (h - 4) / 2 - 5; for (let i = 0, bx = x + 5; bx < x + w - 10; i++) { const bw = 6 + ((i * 7 + s * 3) % 5); g.fillStyle = C[(i * 5 + s * 2) % 6]; g.fillRect(bx, y0 + ((i * 3) % 4), bw, hh - ((i * 3) % 4)); bx += bw + 1.5; } } };
    const window_ = (x, y, w = 58) => { box(g, x - w / 2 - 4, y, w + 8, 29, 4, '#f0dcb4'); box(g, x - w / 2, y + 3, w, 23, 2, '#3f5f86'); dot(g, x + w * 0.24, y + 10, 5, '#fff4cf'); g.fillStyle = '#f0dcb4'; g.fillRect(x - 1.5, y + 3, 3, 23); };
    const curtain = (x, y, w, c) => { for (const s of [-1, 1]) { g.fillStyle = c; g.beginPath(); g.moveTo(x + s * (w / 2 + 12), y - 1); g.lineTo(x + s * (w / 2 - 12), y - 1); g.quadraticCurveTo(x + s * (w / 2 - 6), y + 22, x + s * (w / 2 + 2), y + 31); g.lineTo(x + s * (w / 2 + 12), y + 31); g.fill(); } };
    books(112, 0, 132, 44); window_(360, 1); curtain(360, 1, 58, '#c9695b'); window_(556, 1); curtain(556, 1, 58, '#c9695b');
    box(g, 742, 6, 118, 36, 4, '#9b6238'); for (let i = 0; i < 3; i++) { box(g, 747 + i * 38, 11, 32, 26, 3, '#b97a48'); dot(g, 773 + i * 38, 25, 2.6, GOLD); }
    window_(980, 1, 80); window_(1072, 1, 60); box(g, 40, 268, 54, 34, 6, '#f6f3ea'); box(g, 46, 272, 42, 20, 10, '#9cc4c6'); box(g, 300, 268, 0.01, 0.01, 0, CREAM);
    window_(950, 269); curtain(950, 269, 58, '#8c6fae'); box(g, 1112, 268, 72, 40, 4, '#6e4227'); for (const x of [1126, 1148, 1170]) { dot(g, x, 284, 9, '#f6f3ea'); dot(g, x, 284, 5, '#d9e4e6'); }
    window_(56, 549); curtain(56, 549, 58, '#5a6da0'); box(g, 232, 548, 62, 42, 5, '#a5683c'); box(g, 238, 553, 50, 14, 3, '#bb7d4c'); box(g, 238, 571, 50, 14, 3, '#bb7d4c'); dot(g, 263, 560, 2.6, GOLD); dot(g, 263, 578, 2.6, GOLD);
    window_(580, 549); curtain(580, 549, 58, '#f0c05a'); for (const [x, c] of [[386, '#cf4030'], [402, '#2f72b3'], [394, '#eeae25']]) box(g, x - 8, c === '#eeae25' ? 554 : 570, 16, 16, 3, c);
    window_(860, 549, 80); curtain(860, 549, 80, '#8c3f4a'); books(910, 548, 78, 40);
    // the fireplace
    box(g, 1130, 602, 70, 128, 6, '#8f8176'); for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#a19387' : '#7f7268'; g.fillRect(1134, 606 + i * 24, 62, 21); } box(g, 1146, 630, 54, 70, 8, '#2d1a18'); box(g, 1122, 596, 16, 140, 5, '#6e4227');
    /* walls from above, then the frame around the house */
    g.fillStyle = 'rgba(40,20,20,.18)'; for (const w of R.WALLS) if (w.w < w.h) g.fillRect(w.x + w.w, w.y, 8, w.h);
    for (const w of R.WALLS) box(g, w.x, w.y, w.w, w.h, 3, '#6b3f26'); g.fillStyle = '#8a5838'; for (const w of R.WALLS) g.fillRect(w.x + 3, w.y + 3, w.w - 6, 4);
    for (const d of R.DOORS) { g.fillStyle = '#e2b878'; if (d.flat) { g.fillRect(d.x - d.w / 2, d.y - R.T, d.w, 2 * R.T); for (const s of [-1, 1]) box(g, d.x + (s * d.w) / 2 - 5, d.y - R.T - 3, 10, 2 * R.T + 6, 3, '#5b3420'); } else { g.fillRect(d.x - R.T, d.y - d.w / 2, 2 * R.T, d.w); for (const s of [-1, 1]) box(g, d.x - R.T - 3, d.y + (s * d.w) / 2 - 5, 2 * R.T + 6, 10, 3, '#5b3420'); } }
    g.strokeStyle = '#4a2a19'; g.lineWidth = 18; g.beginPath(); g.roundRect(-9, -9, R.W + 18, R.H + 18, 10); g.stroke(); g.strokeStyle = '#7a4a2c'; g.lineWidth = 5; g.beginPath(); g.roundRect(-11, -11, R.W + 22, R.H + 22, 10); g.stroke();
  };
  /** The lamps themselves, small enough to stay out of everybody's way. */
  const lamps = (g, t) => LAMPS.forEach(([x, y, k], i) => {
    if (k > 1) { for (let n = 0; n < 3; n++) { const f = 1 + 0.18 * sin(t * (7 + n * 2) + n * 2); at(g, 1172, 692, 0, () => fill(g, 'M-15 0C-20-20-4-26-2-46C10-34 18-20 14 0Z', ['#e8693a', '#f4a53f', '#ffe08a'][n]), (1 - n * 0.27) * 1.05, f * (1 - n * 0.27)); } return; }
    const s = 1 + 0.03 * sin(t * 3 + i * 1.7); g.fillStyle = '#5b3420'; g.fillRect(x - 2, y - 6, 4, 20); fill(g, `M${x - 13} ${y - 4}L${x - 7} ${y - 24}H${x + 7}L${x + 13} ${y - 4}Z`, '#ffd98a'); dot(g, x, y - 3, 4 * s, '#fff6d8');
  });
  /** A calm plan of the house for a small screen. */
  const plan = (g) => {
    const C = { library: '#4c6350', music: '#74493f', kitchen: '#80683f', garden: '#4f7061', bath: '#466878', hall: '#5f4a63', dining: '#435a75', bedroom: '#50597f', nursery: '#7d5750', living: '#6f4d3a' };
    for (const r of R.ROOMS) { g.fillStyle = C[r.id]; g.fillRect(r.x, r.y, r.w, r.h); }
    g.fillStyle = '#f3d9a4'; for (const w of R.WALLS) g.fillRect(w.x - 1, w.y - 1, w.w + 2, w.h + 2); g.strokeStyle = '#f3d9a4'; g.lineWidth = 16; g.beginPath(); g.roundRect(2, 2, R.W - 4, R.H - 4, 14); g.stroke();
  };

  /* ---------- the ten things. a is how wild they are, 0 to 1; t is time ---------- */
  const eyes = (g, x, y, s, look = 0) => { for (const k of [-1, 1]) { dot(g, x + k * s * 1.3, y, s, '#fff'); dot(g, x + k * s * 1.3 + look * s * 0.4, y + s * 0.15, s * 0.5, INK); } };
  const THING = {
    painting(g, t, a) {
      at(g, 0, -34, a * 0.32 * sin(t * 13), () => {
        line(g, 'M0-14L-16 4M0-14L16 4', '#cfa24a', 2.5); box(g, -33, -2, 66, 74, 6, '#b9741a'); box(g, -30, 1, 60, 68, 4, GOLD); box(g, -23, 8, 46, 54, 2, '#4f7f78');
        fill(g, 'M-20 62C-20 44-10 38 0 38S20 44 20 62Z', '#7f3f6a'); fill(g, 'M-14 20L-13 8L-4 15H4L13 8L14 20C16 34 8 40 0 40S-16 34-14 20Z', '#e8a45c'); eyes(g, 0, 23, 3.6, a ? sin(t * 9) * 2 : 0.4); line(g, 'M-3 31Q0 34 3 31M-16 28H-8M16 28H8', INK, 1.6); dot(g, 0, 28.5, 1.8, '#c9524a'); if (a) egg(g, 0, 33.5, 4, 2 + 2.5 * abs(sin(t * 12)) * a, '#7a2f2f');
        fill(g, 'M-12 41L0 46L12 41V51L0 46L-12 51Z', '#f4b53f');
      });
    },
    piano(g, t, a) {
      shadow(g, 0, 34, 62, 12); at(g, 0, -abs(sin(t * 11)) * 7 * a, 0.05 * a * sin(t * 11), () => {
        box(g, -56, -42, 112, 74, 6, '#4a2a1c'); box(g, -52, -38, 104, 32, 4, '#6b3f26'); box(g, -18, -34, 36, 22, 3, CREAM); line(g, 'M-12-28H12M-12-23H12M-12-18H12', '#b79b78', 1.4); box(g, -60, -4, 120, 24, 5, '#5b3420');
        for (let i = 0; i < 14; i++) { const d = a * 4 * max(0, sin(t * 16 + i * 1.9)); box(g, -53 + i * 7.6, 1 + d, 6.8, 15, 1.5, '#fffaf0'); if (i % 7 !== 2 && i % 7 !== 6 && i < 13) box(g, -48.4 + i * 7.6, 1 + d, 4.4, 9, 1, INK); } box(g, -54, 20, 9, 20, 2, '#3d2216'); box(g, 45, 20, 9, 20, 2, '#3d2216'); for (const x of [-42, 42]) { box(g, x - 2.5, -52, 5, 12, 1, CREAM); egg(g, x, -57, 3, 5 + sin(t * 9 + x), '#ffcf5a'); }
      });
    },
    kettle(g, t, a) {
      shadow(g, 0, 34, 46, 10); box(g, -40, -20, 80, 56, 6, '#e9e2d2'); box(g, -40, -20, 80, 10, 4, '#cfc4ae'); box(g, -28, 0, 56, 28, 4, '#4a3d3a'); box(g, -24, 4, 48, 20, 3, '#e8693a'); for (const x of [-30, -20, 20, 30]) dot(g, x, -7, 2.8, '#8f8176');
      at(g, 0, -24 - abs(sin(t * 15)) * 9 * a, a * 0.14 * sin(t * 15), () => { fill(g, 'M-24 4C-28-16-15-26 0-26S28-16 24 4Z', '#cf4030'); fill(g, 'M20-12L36-24L38-17L24 0Z', '#b43426'); line(g, 'M-14-26C-14-46 14-46 14-26', '#3d2216', 5); egg(g, 0, -27 - 6 * a * abs(sin(t * 22)), 12, 4, '#e35b48'); dot(g, 0, -32 - 6 * a * abs(sin(t * 22)), 3.6, INK); eyes(g, -3, -11, 3.6); line(g, 'M-7-3Q-3 1 1-3', INK, 2); });
      const n = a ? 5 : 2; for (let i = 0; i < n; i++) { const k = (t * (a ? 1.3 : 0.35) + i / n) % 1; dot(g, 40 + k * 14 * sin(i * 2 + t), -44 - k * 44, 4 + k * 9, `rgba(255,255,255,${(a ? 0.6 : 0.25) * (1 - k)})`); }
    },
    plant(g, t, a) {
      shadow(g, 0, 38, 34, 9); const sway = (0.05 + a * 0.35) * sin(t * (a ? 9 : 1.4));
      at(g, 0, 10, sway, () => { line(g, 'M0 6C-3-16 4-30 0-52', '#3f7f45', 7); for (const [x, y, r] of [[-24, -14, -0.5], [24, -22, 0.5], [-20, -36, -0.3]]) at(g, x * 0.9, y, r + sway * 2, () => egg(g, 0, 0, 20, 9, '#4fa35f')); at(g, 0, -60, sway * 1.4, () => { for (let i = 0; i < 8; i++) egg(g, cos((i * PI) / 4) * 17, sin((i * PI) / 4) * 17, 10, 7, '#f0a0b8', (i * PI) / 4); dot(g, 0, 0, 14, '#ffd25f'); eyes(g, 0, -3, 3.4); a ? egg(g, 0, 6, 4.5, 2 + 3 * abs(sin(t * 10)), '#8c3f2a') : line(g, 'M-4 5Q0 9 4 5', INK, 2); }, 1 + a * 0.15); });
      fill(g, 'M-23 8H23L17 40H-17Z', '#cf6a45'); box(g, -26, 4, 52, 11, 4, '#e07f58');
    },
    duck(g, t, a) {
      shadow(g, 0, 44, 60, 10); box(g, -56, -18, 112, 60, 28, '#fdfaf2'); box(g, -47, -13, 94, 34, 17, '#8fcbd6'); for (let i = 0; i < 6; i++) { const w = sin(t * (2 + a * 6) + i); dot(g, -36 + i * 14.5, -6 + 5 * w * (0.3 + a), 8 + (i % 3) * 2, 'rgba(255,255,255,.85)'); }
      at(g, 4, -14 - abs(sin(t * 7)) * 34 * a, a ? 0.3 * sin(t * 14) : 0.06 * sin(t * 2), () => { egg(g, 0, 4, 20, 13, '#ffce3d'); fill(g, 'M14 2C24-2 26-8 25-12C18-10 12-6 10 0Z', '#ffce3d'); dot(g, -9, -13, 12, '#ffd95c'); fill(g, 'M-19-14C-28-15-30-10-29-8C-25-6-20-7-17-9Z', '#ee7f2d'); dot(g, -12, -16, 2.6, INK); egg(g, 4, 3, 9, 6, '#f0b52c', 0.2); }, 1.12); box(g, -56, 6, 112, 32, 16, '#fdfaf2'); box(g, -50, 26, 100, 6, 3, '#e4dccb');
      if (a) for (let i = 0; i < 6; i++) { const k = (t * 0.9 + i / 6) % 1; g.strokeStyle = `rgba(255,255,255,${0.9 * (1 - k)})`; g.lineWidth = 2; g.beginPath(); g.arc(-40 + i * 16 + 6 * sin(t * 3 + i), -16 - k * 56, 5 + (i % 3) * 2, 0, 7); g.stroke(); }
    },
    clock(g, t, a) {
      shadow(g, 0, 36, 30, 8); at(g, 0, 34, a * 0.2 * sin(t * 10), () => {
        box(g, -25, -106, 50, 106, 6, '#7a4527'); fill(g, 'M-29-102L0-122L29-102Z', '#5b3420'); box(g, -30, -8, 60, 10, 3, '#5b3420'); box(g, -14, -52, 28, 40, 4, '#3d2216'); at(g, 0, -52, (0.3 + 0.35 * a) * sin(t * (a ? 9 : 2.4)), () => { g.fillStyle = GOLD; g.fillRect(-1.5, 0, 3, 24); dot(g, 0, 26, 6.500, GOLD); });
        dot(g, 0, -79, 21, GOLD); dot(g, 0, -79, 17.500, CREAM); for (const [turn, len, w] of [[a ? t * 16 : t * 0.05 + 1, 13, 2.4], [a ? -t * 9 : 5.2, 8.5, 3.2]]) at(g, 0, -79, turn, () => { g.fillStyle = INK; g.fillRect(-w / 2, -len, w, len); }); eyes(g, 0, -83, 2.8); line(g, 'M-4-72Q0-69 4-72', INK, 1.8);
      }); if (a) at(g, 0, -86 - 12 * abs(sin(t * 6)), 0, () => { egg(g, 0, 0, 9, 7, '#2f72b3'); fill(g, 'M8-1L15 1L8 4Z', '#f4b53f'); dot(g, 3, -2, 1.8, '#fff'); });
    },
    armor(g, t, a) {
      shadow(g, 0, 40, 32, 8); const j = a * 4 * sin(t * 21); at(g, j, 0, 0, () => {
        for (const s of [-1, 1]) { box(g, s * 9 - 7, 16, 14, 24, 4, '#8795a1'); at(g, s * 24, -14, s * (0.1 + a * (0.9 + 0.5 * sin(t * 12 + s))), () => box(g, -6, 0, 12, 32, 6, '#94a3ae')); } box(g, -20, -20, 40, 42, 10, '#a9b7c0'); fill(g, 'M0-16V18M-14-4H14', '#a9b7c0'); line(g, 'M0-14V16M-13-2H13', '#7e8d99', 2.5); dot(g, -21, -14, 8, '#c3cfd6'); dot(g, 21, -14, 8, '#c3cfd6');
        at(g, 0, -34 - a * 7 * abs(sin(t * 14)), a * 0.25 * sin(t * 9), () => { fill(g, 'M-17 13V-4C-17-20 17-20 17-4V13Z', '#b7c4cc'); box(g, -13, -5, 26, 9, 3, '#2a2431'); eyes(g, 0, -0.5, 3); g.fillStyle = '#93a2ad'; for (const x of [-6, 0, 6]) g.fillRect(x - 1, 6, 2, 6); at(g, 0, -15, 0.2 * sin(t * 5), () => fill(g, 'M0 0C-14-10-6-26 8-24C2-18 8-10 0 0Z', '#cf4030')); });
      });
    },
    bed(g, t, a) {
      shadow(g, 0, 58, 58, 10); const hop = a * 12 * abs(sin(t * 9)); at(g, 0, -hop, a * 0.05 * sin(t * 9), () => {
        box(g, -52, -58, 104, 18, 8, '#6e4227'); box(g, -48, -46, 96, 98, 10, '#fdf6e6'); box(g, -52, 46, 104, 14, 6, '#8a5532'); for (const s of [-1, 1]) at(g, s * 23, -30 - a * 13 * abs(sin(t * 9 + s)), s * 0.06 + a * 0.4 * sin(t * 8 + s), () => box(g, -19, -11, 38, 23, 10, '#ffffff')); fill(g, 'M-50-12H50V44C50 50 46 52 42 52H-42C-46 52-50 50-50 44Z', '#4d7aa8'); const C = ['#eeae25', '#cf6a45', '#7fb3a2']; for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) if ((x + y) % 2 === 0) { g.fillStyle = C[(x + y * 2) % 3]; g.fillRect(-46 + x * 19, -4 + y * 18, 16, 15); } box(g, -50, -16, 100, 12, 5, '#fdf6e6');
      });
    },
    toys(g, t, a) {
      shadow(g, 0, 32, 40, 9); const up = a ? 30 + 12 * sin(t * 9) : 0; if (a) { g.strokeStyle = '#8f8176'; g.lineWidth = 3.5; g.beginPath(); for (let i = 0; i <= 14; i++) g.lineTo((i % 2 ? 8 : -8) + (i / 14) * 9 * sin(t * 8), -14 - (i / 14) * (up + 4)); g.stroke();
        at(g, 9 * sin(t * 8), -28 - up, 0.4 * sin(t * 8), () => { for (const s of [-1, 1]) { dot(g, s * 13, -11, 7, '#b97a48'); dot(g, s * 13, -11, 3.6, '#e8b98a'); } dot(g, 0, 0, 17, '#b97a48'); egg(g, 0, 6, 9, 7, '#f0d0a4'); dot(g, 0, 3, 2.8, INK); for (const s of [-1, 1]) dot(g, s * 6.500, -4, 2.8, INK); egg(g, 0, 9, 4, 2 + 2 * abs(sin(t * 11)), '#8c3f2a'); fill(g, 'M-9-15L1-36L10-15Z', '#2f72b3'); dot(g, 1, -37, 4, '#f4b53f'); }); }
      box(g, -32, -14, 64, 46, 5, '#cf4030'); g.fillStyle = '#f4b53f'; for (const x of [-22, 0, 22]) { g.beginPath(); g.moveTo(x, -4); g.lineTo(x + 9, 9); g.lineTo(x, 22); g.lineTo(x - 9, 9); g.fill(); } at(g, -34, -14, a ? -1.9 + 0.2 * sin(t * 13) : 0, () => box(g, 0, -9, 68, 11, 4, '#b43426')); line(g, 'M32 12H42V4', '#8f8176', 3.5); dot(g, 42, 2, 4, '#f4b53f');
    },
    music(g, t, a) {
      shadow(g, 0, 34, 40, 9); box(g, -30, 4, 60, 28, 5, '#8a5532'); box(g, -34, 0, 68, 8, 3, '#a5683c'); box(g, -22, 13, 44, 11, 3, '#6b3f26'); egg(g, -6, -3, 25, 7, '#2a2431'); at(g, -6, -3, 0, () => { g.rotate(t * (a ? 9 : 0.8)); egg(g, 4, 0, 5, 5, '#cf4030'); }, 1, 0.3);
      const s = 1 + a * 0.22 * sin(t * 12); at(g, 18, -8, a * 0.25 * sin(t * 6), () => { line(g, 'M0 4C10-6 8-16 0-20', '#b9741a', 6); at(g, -4, -26, -0.5, () => { fill(g, 'M4 8L-26-26C-14-44 22-44 32-26Z', GOLD); egg(g, 3, -28, 30, 13, '#b9741a'); egg(g, 3, -28, 24, 9.500, '#7a4527'); eyes(g, 3, -28, 4); }, s); });
    },
  };
  /** One of the ten, in place. o: { busy, done, part, t } */
  const thing = (g, i, { busy, done, t = 0, scale = 1 } = {}) => { const o = R.THINGS[i]; at(g, o.x, o.y, 0, () => THING[o.id](g, t + i * 1.3, busy ? 1 : done ? 0.16 : 0), scale); };

  /* ---------- people ---------- */
  const SKIN = ['#f3cfa6', '#c98f62', '#8d5a3a', '#e8b98a', '#a8714a', '#f7dcbc'], HAIR = ['#6b3f26', '#2f2320', '#1f1a1c', '#c46a2f', '#3d2a22', '#e3b85a'];
  /** o: { hex, symbol: Path2D, look: number, dir, walked, moving, light, drop, jump, shut, helper, t } */
  const person = (g, o) => {
    const { dir, t } = o, fx = cos(dir), fy = sin(dir), back = fy < -0.55, step = o.moving ? sin(o.walked * 0.11) : 0, hop = o.jump > 0 ? abs(sin(o.jump * 9)) * 20 : abs(step) * 3, k = o.look % 6; shadow(g, 0, 15, 20, 7);
    const torch = () => { if (o.drop > 0) return; at(g, fx * 21 + (abs(fx) < 0.4 ? 13 : 0), 1 + fy * 9 - hop, dir, () => { box(g, -7, -4.5, 17, 9, 3, '#5a4a55'); fill(g, 'M8-5.5L18-8.5V8.5L8 5.5Z', '#8b7b86'); if (o.light) egg(g, 18, 0, 3.5, 8.5, '#fff6cf'); }); dot(g, fx * 17 + (abs(fx) < 0.4 ? 13 : 0), 2 + fy * 8 - hop, 5.5, SKIN[k]); };
    if (back) torch();
    for (const s of [-1, 1]) egg(g, s * 8, 14 - max(0, s * step) * 5 - (o.jump > 0 ? hop : 0), 7, 4.5, o.helper ? '#8c6f9e' : '#fff1d6');
    at(g, 0, -hop, o.moving ? step * 0.05 : 0, () => {
      fill(g, 'M-16 12C-18-6-10-14 0-14S18-6 16 12C10 17-10 17-16 12Z', o.hex); if (!back) { g.save(); g.translate(-7.8, -6); g.scale(0.65, 0.65); g.fillStyle = CREAM; if (o.symbol) g.fill(o.symbol); g.restore(); } line(g, 'M-15 10C-8 15 8 15 15 10', 'rgba(255,241,214,.65)', 2.5);
      dot(g, 0, -25, 16.5, SKIN[k]); if (back) fill(g, 'M-16-26C-16-6 16-6 16-26Z', o.helper ? '#e9e4dc' : HAIR[k]); else {
        const lx = fx * 5, ly = fy * 2.5; for (const s of [-1, 1]) { if (o.shut) line(g, `M${s * 6 - 3 + lx} -24Q${s * 6 + lx} -21 ${s * 6 + 3 + lx} -24`, INK, 2); else egg(g, s * 6 + lx, -24 + ly, 2.6, o.jump > 0 || o.drop > 2.6 ? 4.6 : 3.3, INK); egg(g, s * 11 + lx * 0.6, -18, 3.4, 2.2, 'rgba(226,96,80,.45)'); }
        if (o.jump > 0 || o.drop > 2.6) egg(g, lx, -15, 3.6, 4.6, '#7a2f2f'); else line(g, `M${lx - 3.5} -16.5Q${lx} ${-13.5} ${lx + 3.5} -16.5`, INK, 1.9); if (o.helper) { for (const s of [-1, 1]) { g.strokeStyle = '#8f6f3a'; g.lineWidth = 1.6; g.beginPath(); g.arc(s * 6 + lx, -24 + ly, 5.4, 0, 7); g.stroke(); } if (o.look % 2) fill(g, `M${lx - 9} -18C${lx - 5} -21 ${lx + 5} -21 ${lx + 9} -18C${lx + 5} -14 ${lx - 5} -14 ${lx - 9} -18Z`, '#f1ede6'); }
      }
      // the nightcap flops behind
      const fl = -fx * 13 + 4 * sin(t * 4 + o.walked * 0.05); fill(g, `M-17 -29C-15 -45 ${8 - fl * 0.2} -50 ${fl} -53C${fl + 6} -48 17 -42 17 -29Z`, o.hex); box(g, -18, -33, 36, 7.5, 3.7, CREAM); dot(g, fl, -53, 5, CREAM);
    });
    if (!back) torch();
    if (o.drop > 0) { const f = min(1, (3.6 - o.drop) * 2.6); at(g, 24 * f + 6, 14 - sin(f * PI) * 26, f * 7 + 0.3, () => { box(g, -11, -4.5, 16, 9, 3, '#5a4a55'); fill(g, 'M4-5.5L13-8.500V8.500L4 5.5Z', '#8b7b86'); }); }
  };

  /** The bedsheet ghost. o: { t, face, hex, symbol, mood: 'calm' | 'lit' | 'boo' | 'haunt' | 'sleepy', lean } */
  const ghost = (g, o) => {
    const { t, mood = 'calm' } = o, s = mood === 'boo' ? 1.35 : 1, f = o.face || 1, bob = sin(t * 3.4) * 2.4, w = (i) => 3.6 * sin(t * 7 + i * 1.5), shake = mood === 'lit' ? sin(t * 42) * 1.6 : 0;
    at(g, shake, bob - 6, (o.lean || 0) * 0.16, () => {
      g.beginPath(); g.moveTo(-23, 20 + w(0)); g.bezierCurveTo(-27, -12, -19, -36, 0, -36); g.bezierCurveTo(19, -36, 27, -12, 23, 20 + w(5)); for (let i = 4; i >= 0; i--) { const x = -23 + (i * 46) / 5; g.quadraticCurveTo(x + 4.6, 29 + w(i), x, 20 + w(i)); } g.closePath();
      g.fillStyle = '#fffdf6'; g.fill(); g.strokeStyle = 'rgba(74,84,130,.38)'; g.lineWidth = 2.2; g.stroke(); g.save(); g.clip(); egg(g, -16 * f, 8, 13, 40, 'rgba(140,160,210,.2)'); g.restore();
      if (mood === 'boo') for (const k of [-1, 1]) at(g, k * 24, -10, k * (0.7 + 0.2 * sin(t * 20)), () => egg(g, 0, 0, 7.500, 13, '#fffdf6'));
      const ex = 4.5 * f; for (const k of [-1, 1]) { if (mood === 'haunt' || mood === 'sleepy') line(g, `M${k * 7.500 + ex - 4} -14Q${k * 7.500 + ex} ${mood === 'haunt' ? -19 : -10} ${k * 7.500 + ex + 4} -14`, INK, 2.8); else { egg(g, k * 7.500 + ex, -14, mood === 'lit' ? 4.6 : 3.8, mood === 'calm' ? 5.400 : 6.6, INK); dot(g, k * 7.500 + ex + 1.2, -16.500, 1.5, '#fff'); } egg(g, k * 13 + ex, -5.5, 4.2, 2.700, 'rgba(240,120,130,.55)'); }
      if (mood === 'boo') { egg(g, ex, 0, 6.500, 8, INK); egg(g, ex, 4, 3.8, 3.4, '#e8697a'); } else if (mood === 'lit') egg(g, ex, -3, 3, 3.8, INK); else line(g, `M${ex - 3.6} -4.500Q${ex} -0.500 ${ex + 3.6} -4.500`, INK, 2.2);
      if (o.hex) { box(g, -8 - 2 * f, 7, 14, 14, 3, o.hex); if (o.symbol) { g.save(); g.translate(-6.2 - 2 * f, 8.8); g.scale(0.43, 0.43); g.fillStyle = '#fff'; g.fill(o.symbol); g.restore(); } }
    }, s);
  };
  /** A sticker that says: this one is haunted. */
  const mark = (g, x, y, t = 0, s = 1) => at(g, x, y + sin(t * 2.4) * 2, 0, () => { dot(g, 0, 0, 14, '#2c6f66'); dot(g, 0, 0, 11.500, SPOOK); at(g, 0, 1.5, 0, () => ghost(g, { t: t * 0.6 }), 0.3); }, s);
  const symbol = (color) => P(Cozy.COLORS[color].symbol);

  root.GhostArt = { house, lamps, LAMPS, plan, thing, THING, person, ghost, mark, symbol, dot, egg, box, fill, line, at, INK, CREAM, GOLD, SPOOK };
})(window);
