/* What each place looks like: the ground, the road, its border and the things around it. Painted once per race onto one picture. */
(function (root) {
  'use strict';
  const { PROPS, tools, seeded } = Props, TAU = Math.PI * 2, T = Tracks;

  /** Floorboards or a table top, along x. */
  const planks = (g, t, { base, dark, lite, high = 128, seed = 3, x0 = -500, x1 = 2100, y0 = -300, y1 = 1200, joints = true }) => {
    const r = seeded(seed); g.fillStyle = base; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    for (let y = y0, n = 0; y < y1; y += high, n++) {
      g.save(); g.beginPath(); g.rect(x0, y, x1 - x0, high); g.clip(); g.fillStyle = n % 2 ? lite : dark; g.globalAlpha = 0.1 + r() * 0.16; g.fillRect(x0, y, x1 - x0, high); g.lineCap = 'round';
      for (let i = 0; i < 26; i++) { const yy = y + r() * high, len = 240 + r() * 900, x = x0 + r() * (x1 - x0), b = (r() - 0.5) * 16; g.globalAlpha = 0.07 + r() * 0.13; g.strokeStyle = r() < 0.72 ? dark : lite; g.lineWidth = 1 + r() * 2.6; g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x + len * 0.3, yy + b, x + len * 0.7, yy - b, x + len, yy + b * 0.4); g.stroke(); }
      for (let i = 0; i < 2; i++) { const x = x0 + r() * (x1 - x0), yy = y + high * (0.25 + r() * 0.5); g.strokeStyle = dark; for (let k = 1; k < 4; k++) { g.globalAlpha = 0.16; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, yy, 9 * k + 5, 3.4 * k, 0, 0, TAU); g.stroke(); } }
      g.restore(); g.globalAlpha = 0.34; g.fillStyle = dark; g.fillRect(x0, y, x1 - x0, 2.4); g.globalAlpha = 0.16; g.fillStyle = lite; g.fillRect(x0, y + 2.4, x1 - x0, 1.8); if (joints) { const x = x0 + 300 + ((n * 677) % 1700); g.globalAlpha = 0.34; g.fillStyle = dark; g.fillRect(x, y, 2.6, high); } g.globalAlpha = 1;
    }
  };
  const gingham = (g, x, y, w, h, s, c) => { g.fillStyle = '#fffaf0'; g.fillRect(x, y, w, h); g.fillStyle = c; g.globalAlpha = 0.42; for (let i = 0; i < w; i += s * 2) g.fillRect(x + i, y, Math.min(s, w - i), h); for (let j = 0; j < h; j += s * 2) g.fillRect(x, y + j, w, Math.min(s, h - j)); g.globalAlpha = 1; };
  const speckle = (g, n, seed, colors, size = 2, box = [-300, -200, 2200, 1300]) => { const r = seeded(seed); for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; g.globalAlpha = 0.25 + r() * 0.4; const s = size * (0.4 + r()); g.fillRect(box[0] + r() * box[2], box[1] + r() * box[3], s, s); } g.globalAlpha = 1; };

  const SCENES = {
    kitchen: {
      road: '#f4e4c6', edge: '#cdab78', paint: '#c8452f', dash: '#dcbf90', mark: '#5b3a22', dust: '#e8d3ab', cut: '#e6cd9f',
      ground(g, t) {
        g.fillStyle = '#6d8f8a'; g.fillRect(-500, 860, 2600, 400); g.fillStyle = '#5f807b'; for (let i = -6; i < 28; i++) g.fillRect(i * 90 + (i % 2) * 0, 860, 45, 400); g.fillStyle = '#0003'; g.fillRect(-500, 872, 2600, 34);
        g.save(); g.beginPath(); g.rect(-500, -300, 2600, 1168); g.clip(); planks(g, t, { base: '#c08447', dark: '#7a4a24', lite: '#e9bd80', high: 150 }); g.restore(); g.fillStyle = '#8a5429'; g.fillRect(-500, 868, 2600, 9); g.fillStyle = '#ffe2b030'; g.fillRect(-500, 864, 2600, 4);
        g.save(); g.shadowColor = '#3d221666'; g.shadowBlur = 10; g.fillStyle = '#fff'; g.fillRect(716, 246, 210, 472); g.restore(); gingham(g, 716, 246, 210, 472, 15, '#2f72b3');
      },
      border: { cubes: true },
      props: [['plate', 821, 372, 0, 1, { hex: '#cf4030' }], ['pancakes', 821, 372], ['fork', 742, 560, 1.57, 0.92], ['knife', 900, 560, 1.57, 0.88], ['mug', 818, 580, -0.5, 0.86, { hex: '#3f8f4f' }], ['jamjar', 256, 392, 0.2], ['egg', 256, 500], ['toast', 256, 620, -0.12, 0.92], ['spoon', 400, 282, 0.04, 1.1], ['cube', 540, 280, 0.4], ['cube', 562, 292, -0.3], ['cube', 548, 262, 0.1], ['cube', 480, 545, 0.3, 1.2], ['cube', 512, 520, -0.2, 1.3], ['cube', 540, 552, 0.6, 1.2], ['cube', 505, 560, 0.05, 1.2], ['sugarbowl', 511, 790, 0, 0.92], ['spoon', 1300, 492, 3.18, 1.15], ['cube', 1170, 486, 0.5, 1.1], ['cube', 1192, 500, 0.1, 1.1], ['banana', 1120, 688, 0.05, 0.86], ['cheese', 940, 700, 0.03, 0.8], ['egg', 1290, 696, 0, 0.86]],
      photo: [820, 470],
    },
    desk: {
      road: '#f7f3e8', edge: '#b9c2c4', paint: '#2f72b3', dash: '#c5d3da', mark: '#4c5a66', dust: '#ddd6c6', cut: '#e9dfc4', grid: '#c9dbe6',
      ground(g, t) {
        planks(g, t, { base: '#5a3422', dark: '#28150d', lite: '#8a5637', high: 190, seed: 8 }); g.save(); g.shadowColor = '#0008'; g.shadowBlur = 18; t.box(-260, 60, 2120, 1000, 26).fill('#2f6350'); g.restore(); t.box(-246, 74, 2092, 972, 20).line('#e8c98f66', 3); speckle(g, 5200, 5, ['#1d4537', '#4a8069'], 3, [-250, 66, 2100, 980]);
      },
      border: { colors: ['#cf4030', '#eeae25', '#3f8f4f', '#2f72b3', '#7f4fa5'], tip: '#eecb98' },
      props: [['notebook', 172, 300, -0.12, 1.12], ['pencup', 262, 142, 0, 0.95], ['pencil', 172, 440, 0.06, 1, { hex: '#cf4030' }], ['clip', 60, 420, 0.7], ['clip', 40, 150, 2], ['clip', 84, 130, 0.2, 1, { hex: '#eeae25' }], ['calc', 527, 330, 0.03, 0.98], ['eraser', 527, 470, -0.3, 0.98], ['ruler', 620, 684, 0.02, 1.2], ['sticky', 520, 590, -0.1, 1, { text: 'Go,|go, go!' }], ['sticky', 700, 610, 0.08, 1, { hex: '#f7a8b8', text: 'Eat|lunch' }], ['pencil', 312, 682, 0.05, 1, { hex: '#2f72b3' }], ['sharpener', 850, 606, 0.3, 1], ['book', 832, 236, 0.05, 1.05, { hex: '#7c4b86', text: 'Big|Maps' }], ['mug', 1112, 640, 2.2, 0.68, { hex: '#eeae25' }], ['eraser', 1118, 800, 1.4, 0.92], ['clip', 1108, 726, 1], ['glasses', 1170, 318, 0.1, 0.86], ['pencil', 1352, 610, 1.6, 1.05, { hex: '#3f8f4f' }], ['clip', 1130, 385, -0.4, 1, { hex: '#2fb0ab' }]],
      photo: [540, 640],
    },
    bath: {
      road: '#5d93a8', edge: '#3f7287', paint: '#fff6e0', dash: '#87b6c6', mark: '#2c5264', dust: '#d8f0f6', cut: '#cfe6ea', tile: '#6fa3b6',
      ground(g, t) {
        g.fillStyle = '#eef3ee'; g.fillRect(-500, -300, 2600, 1600); const r = seeded(12), c = ['#bfe0df', '#b4d9da', '#c9e6e2', '#aed3d6', '#d6ebe4']; for (let y = -5; y < 22; y++) for (let x = -9; x < 38; x++) { g.fillStyle = (x + y) % 7 === 0 && r() < 0.35 ? '#f3c9b4' : c[Math.floor(r() * 5)]; g.beginPath(); g.roundRect(x * 56 + 2, y * 56 + 2, 52, 52, 6); g.fill(); g.fillStyle = '#ffffff38'; g.fillRect(x * 56 + 6, y * 56 + 5, 44, 5); }
      },
      border: { rope: '#fffdf8', twist: '#e2574a', twist2: '#38b2ac' },
      props: [['soap', 330, 292, 0.12, 1.02], ['brush', 465, 300, 0.75, 0.8, { hex: '#e97fa9' }], ['shampoo', 1180, 292, 0.05, 1.05], ['boat', 768, 590, -0.5, 1.15], ['bubble', 720, 530, 0, 1, { r: 16 }], ['bubble', 800, 660, 0, 1, { r: 22 }], ['bubble', 756, 690, 0, 1, { r: 12 }], ['bubble', 826, 540, 0, 1, { r: 9 }], ['sponge', 1062, 640, 0.25, 1.1], ['towel', 1062, 800, 0, 0.72], ['paste', 1346, 520, 1.62, 1.1], ['brush', 1318, 650, 1.35, 0.6], ['bubble', 1290, 300, 0, 1, { r: 15 }], ['bubble', 1326, 275, 0, 1, { r: 9 }], ['bubble', 442, 560, 0, 1, { r: 13 }], ['bubble', 450, 640, 0, 1, { r: 20 }], ['shampoo', 450, 790, 1.5, 0.72, { hex: '#3f8f4f' }], ['bubble', 230, 360, 0, 1, { r: 11 }], ['bubble', 768, 258, 0, 1, { r: 15 }], ['bubble', 742, 272, 0, 1, { r: 8 }], ['bubble', 795, 268, 0, 1, { r: 9 }]],
      photo: [770, 600],
    },
    toys: {
      road: '#6a6670', edge: '#4d4a54', paint: '#ffd65c', dash: '#f7f1e4', mark: '#2f2c34', dust: '#e6d7bd', cut: '#d98a9a', center: true,
      ground(g, t) {
        g.fillStyle = '#e2c79c'; g.fillRect(-500, -300, 2600, 1600); const c = ['#8fc3a3', '#f1c56b', '#e99a86', '#8dbbd6']; for (let y = -2; y < 6; y++) for (let x = -3; x < 11; x++) { g.fillStyle = c[(x + y * 3 + 40) % 4]; g.fillRect(x * 230 - 20, y * 230 - 16, 230, 230); }
        g.strokeStyle = '#ffffff55'; g.lineWidth = 3; for (let x = -3; x < 12; x++) { g.beginPath(); for (let y = -300; y < 1200; y += 46) { g.lineTo(x * 230 - 20, y); g.arc(x * 230 - 20, y + 23, 11, -Math.PI / 2, Math.PI / 2, (y / 46) % 2 === 0); } g.stroke(); } for (let y = -2; y < 7; y++) { g.beginPath(); for (let x = -500; x < 2100; x += 46) { g.lineTo(x, y * 230 - 16); g.arc(x + 23, y * 230 - 16, 11, Math.PI, 0, (x / 46) % 2 === 0); } g.stroke(); } speckle(g, 5000, 3, ['#ffffff', '#00000055'], 2.4);
      },
      border: { blocks: ['#cf4030', '#f1b32c', '#3f8f4f', '#2f72b3', '#7f4fa5'] },
      props: [['bear', 594, 372, 0.12, 1.05], ['robot', 588, 590, -0.15, 0.95], ['rings', 874, 430, 0, 1.1], ['block', 868, 268, 0.2, 1, { text: 'A', hex: '#2f72b3' }], ['block', 896, 316, -0.15, 1, { text: 'B', hex: '#cf4030' }], ['block', 850, 330, 0.5, 0.95, { text: 'C', hex: '#3f8f4f' }], ['top', 872, 170, 0, 1.05], ['crayon', 300, 684, 0.05, 1, { hex: '#7f4fa5' }], ['crayon', 420, 690, -0.14, 1, { hex: '#eeae25' }], ['marble', 505, 686], ['marble', 536, 672, 0, 0.8, { hex: '#3f8f4f' }], ['crayon', 760, 690, 0.1, 1, { hex: '#2f72b3' }], ['marble', 860, 684, 0, 1, { hex: '#cf4030' }], ['marble', 930, 694, 0, 0.8, { hex: '#eeae25' }], ['block', 1002, 690, 0.12, 0.98, { text: 'T', hex: '#7f4fa5' }], ['block', 66, 453, 0.1, 1.05, { text: 'R', hex: '#cf4030' }], ['block', 130, 455, -0.12, 1.05, { text: 'A', hex: '#eeae25' }], ['block', 194, 451, 0.06, 1.05, { text: 'C', hex: '#3f8f4f' }], ['block', 258, 455, -0.06, 1.05, { text: 'E', hex: '#2f72b3' }], ['marble', 322, 452, 0, 1.1, { hex: '#7f4fa5' }], ['marble', 1200, 640, 0, 1, { hex: '#cf4030' }], ['block', 1190, 600, 0.3, 0.8, { text: 'Z', hex: '#eeae25' }], ['block', 1300, 350, 0.3, 0.9, { text: 'S', hex: '#3f8f4f' }]],
      photo: [590, 480],
    },
    fire: {
      road: '#d8b98b', edge: '#a07a4e', paint: '#8f2f2a', dash: '#c39f6d', mark: '#4c2d1c', dust: '#d9c09a', cut: '#b98a5c', weave: '#c9a573',
      ground(g, t) {
        planks(g, t, { base: '#6e4029', dark: '#2f1810', lite: '#a0653e', high: 96, seed: 21 }); g.save(); g.shadowColor = '#0009'; g.shadowBlur = 22; t.box(40, 100, 1520, 762, 16).fill('#8d2f2f'); g.restore();
        t.box(58, 118, 1484, 726, 8).line('#e8b04a', 5); t.box(74, 134, 1452, 694, 6).line('#28405a', 13); t.box(92, 152, 1416, 658, 4).line('#e8b04a', 3); g.save(); t.box(100, 160, 1400, 642, 3); g.clip(); for (let y = 0; y < 8; y++) for (let x = 0; x < 15; x++) { const a = 150 + x * 100, b = 200 + y * 92; g.save(); g.translate(a + (y % 2) * 50, b); g.rotate(Math.PI / 4); g.fillStyle = (x + y) % 2 ? '#a63d35' : '#7a2629'; g.fillRect(-26, -26, 52, 52); g.strokeStyle = '#e8b04a88'; g.lineWidth = 2; g.strokeRect(-19, -19, 38, 38); g.fillStyle = '#28405a'; g.fillRect(-7, -7, 14, 14); g.restore(); } g.restore();
        g.strokeStyle = '#f1dcb4'; g.lineWidth = 2.4; g.beginPath(); for (let y = 106; y < 858; y += 8) { g.moveTo(40, y); g.lineTo(22, y + 2); g.moveTo(1560, y); g.lineTo(1578, y + 2); } g.stroke();
      },
      border: { rope: '#8a5a34', twist: '#c9965c', twist2: '#5d3820', lights: ['#ffd36b', '#ff9a6b', '#9fd8ff', '#b6f0a0'] }, night: true,
      props: [['cat', 372, 392, 0, 1.02], ['yarn', 436, 590, 0, 0.98], ['yarn', 300, 640, 1.2, 0.72, { hex: '#2fb0ab' }], ['cookies', 958, 420, 0, 0.98], ['milk', 968, 520, 0.3, 0.95], ['cushion', 945, 640, 0.12, 0.98], ['book', 660, 282, 1.6, 0.62, { hex: '#2b4a6b', text: 'Tales' }], ['glasses', 800, 292, 0.1, 0.6], ['candle', 1100, 282, 0, 0.98], ['remote', 1240, 284, 0.06, 0.95], ['candle', 625, 610, 0, 1], ['sock', 628, 760, 0.1, 0.95], ['sock', 1230, 690, 1.4, 0.72, { hex: '#3f8f4f' }], ['candle', 1090, 690, 0, 0.9], ['yarn', 1340, 688, 2, 0.75, { hex: '#eeae25' }], ['log', 1320, 476, 0.02, 0.92], ['log', 1450, 474, 3.1, 0.86]],
      photo: [640, 660],
    },
  };

  /* ---------- painting a whole track ---------- */
  const pathOf = (p, from = 0, to = p.n) => { const d = new Path2D(); for (let i = from; i < to; i++) { const j = p.closed ? ((i % p.n) + p.n) % p.n : i; i === from ? d.moveTo(p.X[j], p.Y[j]) : d.lineTo(p.X[j], p.Y[j]); } if (p.closed && to - from === p.n) d.closePath(); return d; };
  /** Runs of points beside the road, leaving out the places where keep() says no. */
  const beside = (p, d, keep) => { const runs = []; let run = null; const n = p.closed ? p.n + 1 : p.n; for (let k = 0; k < n; k++) { const i = k % p.n, x = p.X[i] - p.TY[i] * d, y = p.Y[i] + p.TX[i] * d; if (keep(i * p.step, x, y)) { if (!run) runs.push((run = [])); run.push([x, y]); } else run = null; } return runs; };
  const trace = (run) => { const d = new Path2D(); run.forEach(([x, y], i) => (i ? d.lineTo(x, y) : d.moveTo(x, y))); return d; };
  const along = (run, gap, fn) => { let left = gap / 2, n = 0; for (let i = 1; i < run.length; i++) { const [ax, ay] = run[i - 1], [bx, by] = run[i], l = Math.hypot(bx - ax, by - ay); let at = left; while (at <= l) { fn(ax + ((bx - ax) * at) / l, ay + ((by - ay) * at) / l, Math.atan2(by - ay, bx - ax), n++); at += gap; } left = at - l; } };

  const borders = (g, t, runs, style) => {
    g.lineJoin = 'round'; g.save(); g.translate(3, 5); g.strokeStyle = '#2a160c55'; g.lineWidth = 14; g.lineCap = 'butt'; runs.forEach((r) => g.stroke(trace(r))); g.restore();
    runs.forEach((run) => {
      const d = trace(run); g.lineCap = 'round';
      if (style.cubes) along(run, 17.5, (x, y, a, i) => { g.save(); g.translate(x, y); g.rotate(a + ((i * 37) % 10 - 5) * 0.022); g.fillStyle = '#d6cab4'; g.fillRect(-7.6, -7, 15.2, 15); g.fillStyle = i % 9 === 4 ? '#e9c894' : '#fffdf6'; g.fillRect(-7.6, -7.6, 15.2, 13); g.fillStyle = '#ffffff'; g.fillRect(-5, -5, 5, 3); g.restore(); });
      if (style.blocks) along(run, 25, (x, y, a, i) => { g.save(); g.translate(x, y); g.rotate(a); t.box(-11.6, -7.5, 23.2, 15, 3).fill('#e3b878'); t.box(-9.6, -5.5, 19.2, 9, 2.4).fill(style.blocks[(i * 3) % 5]); g.fillStyle = '#ffffff40'; g.fillRect(-9.6, -5.5, 19.2, 3); g.restore(); });
      if (style.colors) { g.lineCap = 'butt'; g.strokeStyle = style.tip; g.lineWidth = 12; g.stroke(d); g.lineWidth = 13; style.colors.forEach((c, i) => { g.setLineDash([62, 8 + 70 * (style.colors.length - 1)]); g.lineDashOffset = -70 * i; g.strokeStyle = c; g.stroke(d); }); g.setLineDash([]); g.strokeStyle = '#ffffff44'; g.lineWidth = 3.4; g.stroke(d); }
      if (style.rope) { g.lineCap = 'butt'; g.strokeStyle = style.rope; g.lineWidth = 13; g.stroke(d); g.lineWidth = 13; g.setLineDash([7, 21]); g.strokeStyle = style.twist; g.stroke(d); g.lineDashOffset = 14; g.strokeStyle = style.twist2; g.stroke(d); g.setLineDash([]); g.lineDashOffset = 0; g.strokeStyle = '#ffffff55'; g.lineWidth = 3; g.stroke(d); }
    });
  };
  const chevron = (g, x, y, a, s = 1) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.beginPath(); g.moveTo(-15, -22); g.lineTo(-1, -22); g.lineTo(15, 0); g.lineTo(-1, 22); g.lineTo(-15, 22); g.lineTo(1, 0); g.closePath(); g.fill(); g.restore(); };

  const patch = (g, t, p) => {
    const r = seeded(Math.round(p.x + p.y)), n = 22, pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, k = 0.9 + r() * 0.2; return [Math.cos(a) * p.rx * k, Math.sin(a) * p.ry * k]; }), blob = new Path2D(); pts.forEach(([x, y], i) => { const [u, v] = pts[(i + 1) % n], m = [(x + u) / 2, (y + v) / 2]; i ? blob.quadraticCurveTo(x, y, ...m) : blob.moveTo((x + pts[n - 1][0]) / 2, (y + pts[n - 1][1]) / 2), i || blob.quadraticCurveTo(x, y, ...m); }); blob.closePath();
    const scatter = (count, fn) => { for (let i = 0; i < count; i++) { const a = r() * TAU, d = Math.sqrt(r()); fn(Math.cos(a) * d * p.rx, Math.sin(a) * d * p.ry, r(), i, a); } }, ring = (count, fn) => { for (let i = 0; i < count; i++) { const a = r() * TAU, d = 1 + r() * 0.35; fn(Math.cos(a) * d * p.rx, Math.sin(a) * d * p.ry, r()); } };
    g.save(); g.translate(p.x, p.y); g.rotate(p.rot || 0);
    if (p.kind === 'sugar') { g.save(); g.shadowColor = '#7a4a2466'; g.shadowBlur = 8; g.fillStyle = '#fffefb'; g.fill(blob); g.restore(); g.save(); g.clip(blob); scatter(340, (x, y, k, i) => { g.fillStyle = i % 3 ? '#e4ddd0' : '#c9d3da'; g.globalAlpha = 0.8; g.fillRect(x, y, 1.6 + k * 2, 1.6 + k * 2); }); g.globalAlpha = 1; g.restore(); ring(90, (x, y, k) => { g.fillStyle = k < 0.5 ? '#fff' : '#efe7d8'; g.fillRect(x, y, 2 + k * 2, 2 + k * 2); }); }
    if (p.kind === 'ink') { g.fillStyle = '#26406e'; g.fill(blob); ring(9, (x, y, k) => t.circle(x, y, 2 + k * 5).fill('#26406e')); g.save(); g.clip(blob); t.oval(p.rx * 0.12, p.ry * 0.12, p.rx * 0.82, p.ry * 0.78).fill('#35568c'); g.globalAlpha = 0.5; t.oval(-p.rx * 0.3, -p.ry * 0.4, p.rx * 0.3, p.ry * 0.13).fill('#a9c6ee'); g.restore(); }
    if (p.kind === 'wet') { g.globalAlpha = 0.72; g.fillStyle = '#a5dcec'; g.fill(blob); g.globalAlpha = 1; g.strokeStyle = '#e4fafd'; g.lineWidth = 3; g.stroke(blob); g.save(); g.clip(blob); g.globalAlpha = 0.7; for (const [x, y, s] of [[-0.35, -0.35, 0.34], [0.3, 0.25, 0.26], [0.05, -0.05, 0.14]]) t.oval(p.rx * x, p.ry * y, p.rx * s, p.ry * 0.12).fill('#f4feff'); g.restore(); g.globalAlpha = 1; ring(12, (x, y, k) => t.circle(x, y, 1.5 + k * 4).fill('#c4ecf5')); }
    if (p.kind === 'foam') { scatter(130, (x, y, k) => { const s = 7 + k * 13; t.circle(x, y, s).fill('#ffffffd8'); t.circle(x, y, s).line('#cfe3ea', 1.2); }); scatter(40, (x, y, k) => t.circle(x, y, 3 + k * 5).line(k < 0.5 ? '#bfe0ee' : '#f3cfe0', 1.4)); }
    g.restore();
  };

  /** Everything that never moves. Returns nothing; `g` already uses world units. */
  const paint = (g, track, sprite) => {
    const s = SCENES[track.id], t = tools(g), { main, cut, half, bridge } = track, whole = pathOf(main), W = half * 2, n = (v) => Math.round(v / main.step); g.lineJoin = 'round'; g.lineCap = 'round'; s.ground(g, t);
    if (track.rail) { const p = pathOf(track.rail); g.strokeStyle = '#2a160c33'; g.lineWidth = 30; g.stroke(p); }
    // the road
    const cutPath = cut && pathOf(cut.main); g.save(); g.shadowColor = '#2a160c88'; g.shadowBlur = 16; g.strokeStyle = s.edge; g.lineWidth = W + 20; g.stroke(whole); if (cut) { g.lineWidth = cut.half * 2 + 16; g.lineCap = 'butt'; g.stroke(cutPath); g.lineCap = 'round'; } g.restore();
    if (cut) { g.strokeStyle = s.cut; g.lineWidth = cut.half * 2 + 6; g.stroke(cutPath); if (track.id === 'toys') { g.save(); const r = seeded(6), q = cut.main; g.lineWidth = 2; for (let i = 0; i < 1500; i++) { const a = T.point(q, r() * q.length, (r() - 0.5) * cut.half * 2); g.strokeStyle = r() < 0.5 ? '#f0aebb' : '#bb6a7c'; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x + (r() - 0.5) * 8, a.y - 6 * r()); g.stroke(); } g.restore(); } }
    g.strokeStyle = s.road; g.lineWidth = W + 6; g.stroke(whole);
    // surface details stay on the road
    const surface = (from = 0, to = main.n) => {
      const p = pathOf(main, from, to), whole = to - from === main.n; g.lineCap = whole ? 'round' : 'butt';
      if (s.grid || s.tile || s.weave) { for (let k = from; k < to; k += 4) { const i = k % main.n, x = main.X[i], y = main.Y[i], a = main.TX[i], b = main.TY[i]; g.strokeStyle = s.grid || s.tile || s.weave; g.lineWidth = s.weave ? 7 : 1.5; g.globalAlpha = s.weave ? 0.35 : 0.7; if (!s.weave || k % 8 === 0) { g.beginPath(); g.moveTo(x - b * -half, y + a * -half); g.lineTo(x - b * half, y + a * half); g.stroke(); } } g.globalAlpha = 0.7; if (!s.weave) for (const d of [-40, -16, 8, 32]) { g.lineWidth = 1.5; for (const run of beside(whole ? main : main, d, (at) => whole || (at >= from * main.step && at <= to * main.step))) g.stroke(trace(run)); } g.globalAlpha = 1; }
      g.strokeStyle = s.paint; g.lineWidth = 3; g.globalAlpha = 0.75; for (const d of [-half + 7, half - 7]) for (const run of beside(main, d, (at, x, y) => (whole ? !(cut && nearCut(x, y, -3)) : at >= from * main.step && at <= to * main.step))) g.stroke(trace(run)); g.globalAlpha = 1;
      if (s.center) { g.strokeStyle = s.dash; g.lineWidth = 5; g.setLineDash([24, 26]); g.stroke(p); g.setLineDash([]); }
      g.lineCap = 'round';
    };
    const nearCut = (x, y, more) => { const q = T.project(cut.main, x, y, cut.main.length / 2, cut.main.length); return q.dist < cut.half + more; };
    surface();
    if (track.id === 'kitchen') { g.strokeStyle = '#d9bd8b'; g.lineWidth = 2.2; g.setLineDash([9, 8]); for (const d of [-half + 14, half - 14]) for (const run of beside(main, d, () => true)) g.stroke(trace(run)); g.setLineDash([]); }
    for (const p of track.patches) if (p.kind !== 'rug') patch(g, t, p);
    // arrows, a few per straight and before every bend
    const arrows = (from = 0, to = main.length, skip = () => false) => { g.fillStyle = s.paint; for (let at = from + 150; at < to - 60; at += 205) { if (skip(at)) continue; const q = T.point(main, at), a = Math.atan2(q.ty, q.tx); g.globalAlpha = 0.3; chevron(g, q.x, q.y, a); const q2 = T.point(main, at + 22); chevron(g, q2.x, q2.y, Math.atan2(q2.ty, q2.tx)); g.globalAlpha = 1; } };
    arrows(0, main.length, (at) => track.onBridge(at) || track.patches.some((p) => Math.hypot(T.point(main, at).x - p.x, T.point(main, at).y - p.y) < Math.max(p.rx, p.ry) + 12));
    if (cut) { g.fillStyle = s.paint; for (const at of [cut.in + 6, cut.in + 24]) { const q = T.point(cut.main, at); g.globalAlpha = 0.75; chevron(g, q.x, q.y, Math.atan2(q.ty, q.tx), 0.62); } g.globalAlpha = 1; }
    // the finish: a checkered ribbon
    const q0 = T.point(main, 0), a0 = Math.atan2(q0.ty, q0.tx); g.save(); g.translate(q0.x, q0.y); g.rotate(a0); g.fillStyle = '#fffdf6'; g.fillRect(-16, -half - 2, 32, W + 4); g.fillStyle = '#352018'; const c = (W + 4) / 11; for (let i = 0; i < 11; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) g.fillRect(-16 + j * (32 / 3), -half - 2 + i * c, 32 / 3, c); g.restore();
    // rails lie on top of the shortcut
    if (track.rail) { const { rail } = track, p = pathOf(rail); g.strokeStyle = '#a8733d'; g.lineWidth = 6; for (let at = 0; at < rail.length; at += 17) { const q = T.point(rail, at); g.beginPath(); g.moveTo(q.x - q.ty * -15, q.y + q.tx * -15); g.lineTo(q.x - q.ty * 15, q.y + q.tx * 15); g.stroke(); } for (const d of [-8.5, 8.5]) { const o = trace(beside(rail, d, () => true)[0]); g.strokeStyle = '#4c4a50'; g.lineWidth = 4.4; g.stroke(o); g.strokeStyle = '#d6dbe0'; g.lineWidth = 1.8; g.stroke(o); } }
    // borders, with gaps for the shortcut, the table edge and under the bridge
    const crosses = bridge && ((x, y) => { for (let k = n(bridge.a); k < n(bridge.b); k += 2) { const i = k % main.n; if (Math.hypot(main.X[i] - x, main.Y[i] - y) < half + 10) return true; } return false; }), off = half + 8;
    for (const side of [1, -1]) borders(g, t, beside(main, off * side, (at, x, y) => !track.isOpen(at, side) && !track.onBridge(at) && !(cut && nearCut(x, y, 5)) && !(crosses && crosses(x, y))), s.border);
    if (cut) for (const side of [1, -1]) borders(g, t, beside(cut.main, (cut.half + 6) * side, (at, x, y) => T.project(main, x, y, cut.a + (cut.b - cut.a) / 2, (cut.b - cut.a) / 2 + 260).dist > half + 9), s.border);
    for (const z of track.open) { g.fillStyle = '#cf4030'; g.globalAlpha = 0.85; for (let at = z.a; at < z.b; at += 44) { const q = T.point(main, at, (half + 3) * z.side); g.save(); g.translate(q.x, q.y); g.rotate(Math.atan2(q.ty, q.tx)); t.box(-13, -3, 26, 6, 3).fill('#cf4030'); g.restore(); } g.globalAlpha = 1; }
    // household things, each with a soft shadow
    for (const [name, x, y, rot = 0, size = 1, more = {}] of s.props) sprite(g, (h, ht) => PROPS[name](h, ht, more), x, y, rot, size);
    // the bridge of books is its own picture, so cars can pass under it
    return bridge ? (h) => {
      const u = tools(h), a = T.point(main, bridge.a), b = T.point(main, bridge.b), up = Math.atan2(b.y - a.y, b.x - a.x), len = Math.hypot(b.x - a.x, b.y - a.y); h.save(); h.translate((a.x + b.x) / 2, (a.y + b.y) / 2); h.rotate(up); const w = W + 34;
      h.save(); h.shadowColor = '#0009'; h.shadowBlur = 22; h.shadowOffsetX = 9; h.shadowOffsetY = 12; u.box(-len / 2 + 34, -w / 2, len - 68, w, 8).fill('#a03c38'); h.restore();
      for (const e of [-1, 1]) { u.box(e * (len / 2 - 26) - 26, -w / 2 + 6, 52, w - 12, 5).fill(e < 0 ? '#3f8f4f' : '#2f72b3'); h.fillStyle = '#0002'; h.fillRect(e * (len / 2 - 26) - (e < 0 ? -20 : 26), -w / 2 + 6, 6, w - 12); } u.box(-len / 2 + 34, -w / 2, len - 68, w, 8).fill('#a03c38'); u.box(-len / 2 + 42, -w / 2 + 7, len - 84, w - 14, 5).line('#ffd98c', 2.5);
      h.fillStyle = '#f7ecd4'; h.fillRect(-len / 2, -half, len, W); h.globalAlpha = 0.5; h.fillStyle = '#e2d0a8'; for (const x of [-len / 2 + 50, len / 2 - 56]) h.fillRect(x, -half, 6, W); h.globalAlpha = 0.32; h.fillStyle = s.paint; for (const x of [-60, 0, 60]) chevron(h, x, 0, 0); h.globalAlpha = 1; h.fillStyle = '#ffd98c'; h.font = '15px Caprasimo'; h.textAlign = 'center'; h.fillText('ADVENTURES', 0, -half - 4.5); h.save(); h.rotate(Math.PI); h.fillText('ADVENTURES', 0, -half - 4.5); h.restore();
      for (const e of [-1, 1]) { h.fillStyle = '#6b1f1c'; h.fillRect(-len / 2 + 4, e * (half + 1.5) - 2, len - 8, 4); } h.restore();
    } : null;
  };
  root.Scenes = { SCENES, paint, chevron, pathOf };
})(window);
