/* The market square on the big screen. draw() gets only what is public (rules.publicView, or a moment of the replay). */
(function (root) {
  'use strict';
  const A = root.Crowd.art, sq = root.Crowd.square, { INK, dot, at, fill, line, both } = A, { W, H, ROOFS, PLACES } = sq, TAU = Math.PI * 2;
  const L = -420, T = -260, BW = W + 840, BH = H + 560; // the painted ground is larger than the square, so any screen shape is filled
  const box = (g, x, y, w, h, c, r = 0, ink = INK, lw = 3) => { g.beginPath(); if (r && g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fillStyle = c; g.fill(); if (ink) { g.strokeStyle = ink; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); } };
  /** Where each place's sign hangs. */
  const SIGNS = [[196, 128], [1604, 128], [984, 150], [900, 612], [1500, 800], [625, 354], [1212, 462], [300, 446], [690, 816], [1160, 768]];

  /** Where a golden star pops up: over the thing itself, not over the people around it. */
  const STARS = [[330, 142], [1470, 142], [1088, 172], [900, 545], [1500, 846], [625, 385], [1212, 440], [300, 448], [690, 772], [1160, 752]];

  /* ---------- everything that never moves ---------- */
  const house = (g, x, w, top, wall, roof, r) => {
    both(g, `M${x - 14} ${top}L${x + 26} ${top - 92}H${x + w - 26}L${x + w + 14} ${top}Z`, roof, 3); for (let k = 1; k < 4; k++) line(g, `M${x - 14 + k * 9} ${top - k * 22}H${x + w + 14 - k * 9}`, 'rgba(40,20,10,.16)', 3); box(g, x, top, w, 232 - top, wall);
    for (let i = 0, n = Math.floor(w / 92); i < n; i++) { const wx = x + (w / n) * (i + 0.5); box(g, wx - 17, top + 20, 34, 42, '#ffe2a0', 5); line(g, `M${wx} ${top + 20}v42M${wx - 17} ${top + 41}h34`, INK, 2.4); box(g, wx - 31, top + 20, 11, 42, r, 2, INK, 2.2); box(g, wx + 20, top + 20, 11, 42, r, 2, INK, 2.2); box(g, wx - 21, top + 62, 42, 8, '#8a5a3c', 2, INK, 2.2); for (const q of [-13, -4, 5, 14]) dot(g, wx + q, top + 60, 5, ['#e97fa9', '#fff1d6', '#d9623d'][(i + q + 26) % 3]); }
  };
  const porch = (g, r, stripe) => { // the roof of a gallery against the houses: high enough to hide nobody
    const { x0, x1, y0, y1 } = r; fill(g, `M${x0} ${y0}H${x1}V${y1}H${x0}Z`, 'rgba(70,60,110,.17)'); line(g, `M${x0} ${y1}H${x1}M${x0} ${y0 + 4}V${y1}M${x1} ${y0 + 4}V${y1}`, 'rgba(58,36,26,.35)', 3);
    cloth(g, x0 - 12, x1 + 12, y0 - 158, y1 - 176, stripe);
  };
  const cloth = (g, x0, x1, top, low, stripe) => { const n = Math.round((x1 - x0) / 42), w = (x1 - x0) / n, q = (x1 - x0) * 0.03; for (let i = 0; i < n; i++) { const a = x0 + i * w, b = a + w, ta = x0 + q + ((x1 - x0 - 2 * q) / n) * i, tb = x0 + q + ((x1 - x0 - 2 * q) / n) * (i + 1), c = i % 2 ? '#fff1d6' : stripe; fill(g, `M${ta} ${top}H${tb}L${b} ${low}H${a}Z`, c); both(g, `M${a} ${low}H${b}V${low + 10}C${b} ${low + 22} ${a} ${low + 22} ${a} ${low + 10}Z`, c, 2.4); } line(g, `M${x0 + q} ${top}H${x1 - q}L${x1} ${low}H${x0}Z`, INK, 3); fill(g, `M${x0} ${low - 8}H${x1}V${low}H${x0}Z`, 'rgba(40,20,10,.14)'); };
  const post = (g, x, y, h) => { dot(g, x, y, 10, 'rgba(58,32,18,.25)', 4); box(g, x - 4.5, y - h, 9, h, '#8a5a3c', 2, INK, 2.4); };
  const paint = (g) => {
    const rnd = Cozy.rng(11); fill(g, `M${L} ${T}h${BW}v${BH}h${-BW}Z`, '#ead09f'); const sky = g.createLinearGradient(0, T, 0, 180); sky.addColorStop(0, '#7fc0d4'); sky.addColorStop(1, '#fbe6bd'); g.fillStyle = sky; g.fillRect(L, T, BW, 180 - T);
    for (const [x, y, k] of [[180, -70, 1.2], [720, -150, 1], [1240, -60, 1.3], [1800, -140, 1]]) at(g, x, y, 0, () => { for (const [a, b, r] of [[0, 0, 40], [44, 8, 32], [-44, 10, 30], [10, -18, 32]]) dot(g, a, b, r, 'rgba(255,250,235,.85)', r * 0.7); }, k);
    fill(g, `M${L} 120C-100 40 200 70 420 40S900 90 1200 36S1700 80 2220 30V240H${L}Z`, '#8fb27a');
    /* cobbles: quiet, so that villagers stand out */
    for (let y = 236, r = 0; y < T + BH; y += 25, r++) for (let x = L + (r % 2) * 24; x < L + BW; x += 48) { const j = rnd(), k = rnd(); g.fillStyle = j < 0.3 ? 'rgba(196,146,88,.16)' : j < 0.6 ? 'rgba(255,244,214,.3)' : 'rgba(196,146,88,.07)'; g.beginPath(); g.ellipse(x + k * 6, y + j * 5, 20, 9.5, 0, 0, TAU); g.fill(); }
    for (let r = 0; r < 4; r++) { g.strokeStyle = 'rgba(180,126,70,.13)'; g.lineWidth = 12; g.beginPath(); g.ellipse(900, 560, 190 + r * 52, 116 + r * 40, 0, 0, TAU); g.stroke(); }
    const walls = ['#f0c9a0', '#f7e2b8', '#e6b48a', '#f3d6c0', '#dfe0c0'], roofs = ['#c8583a', '#a8452f', '#b5622d', '#8f4a3a'], shut = ['#3f7f74', '#5d8f4e', '#3f6fa3', '#a8452f'];
    [[-420, 210, 52], [-196, 230, 30], [46, 270, 44], [328, 262, 20], [604, 160, 56], [1040, 156, 50], [1206, 262, 24], [1480, 266, 46], [1766, 220, 30], [2000, 230, 50]].forEach(([x, w, top], i) => house(g, x, w, top, walls[i % 5], roofs[i % 4], shut[i % 4]));
    /* town hall with the bell */
    box(g, 776, -30, 248, 262, '#f7e2b8'); both(g, 'M752-30L900-140L1048-30Z', '#a8452f', 3); fill(g, 'M846 232V118A54 54 0 0 1 954 118V232Z', '#6b4a3a'); line(g, 'M846 232V118A54 54 0 0 1 954 118V232', INK, 4); for (const x of [800, 984]) { box(g, x - 4, 20, 26, 46, '#ffe2a0', 4); }
    /* counters of the two shops */
    for (const [x, name] of [[196, 0], [1604, 1]]) { box(g, x - 74, 162, 148, 70, '#7a4a30', 6); box(g, x - 66, 168, 132, 34, '#ffe2a0', 4); box(g, x - 84, 200, 168, 26, '#c48a50', 5); for (let k = 0; k < 5; k++) at(g, x - 56 + k * 28, 195, 0, () => A.icon(g, name, 0, 0, 0.26)); }
    porch(g, ROOFS[0], '#d9623d'); porch(g, ROOFS[1], '#4f8f86');
    for (const r of [ROOFS[2], ROOFS[3]]) { const { x0, x1, y0, y1 } = r; box(g, x0 - 4, y0, x1 - x0 + 8, y1 - y0, '#c9a36c', 6, 'rgba(58,36,26,.55)', 3); for (let x = x0 + 26; x < x1; x += 30) line(g, `M${x} ${y0 + 3}V${y1 - 3}`, 'rgba(58,36,26,.16)', 2); fill(g, `M${x0} ${y0}H${x1}V${y1}H${x0}Z`, 'rgba(70,60,110,.16)'); }
    /* chalk on the ground shows where to stand */
    g.setLineDash([12, 10]); g.lineWidth = 3.5; g.strokeStyle = 'rgba(255,252,240,.85)'; g.lineCap = 'round';
    for (const p of PLACES) { g.beginPath(); if (p.zone === 'line') { g.ellipse(p.at[0], p.at[1], 27, 19, 0, 0, TAU); for (let k = 1; k < p.n; k++) { const [x, y] = sq.slot(p, k); dot(g, x, y + 4, 8, 'rgba(255,252,240,.6)', 4.5); } } else if (p.zone === 'box') g.rect(p.box[0], p.box[1] + 4, p.box[2] - p.box[0], p.box[3] - p.box[1] - 4); else if (p.s.rx) g.ellipse(p.s.x, p.s.y, p.s.rx + p.band, p.s.ry + p.band, 0, 0, TAU); else g.roundRect?.(p.s.x0 - p.band, p.s.y0 - p.band, p.s.x1 - p.s.x0 + 2 * p.band, p.s.y1 - p.s.y0 + 2 * p.band, p.band); g.stroke(); } g.setLineDash([]);
    /* pond */
    dot(g, 1500, 848, 184, '#a98a5e', 70); dot(g, 1500, 846, 172, INK, 60); dot(g, 1500, 846, 168, '#6fb7cf', 56); dot(g, 1480, 838, 120, 'rgba(255,255,255,.16)', 32); for (let k = 0; k < 15; k++) { const a = k * 0.42 + 0.2; dot(g, 1500 + Math.cos(a) * 176, 846 + Math.sin(a) * 63, 9 + (k % 3) * 3, ['#cbb79a', '#b9a182', '#dccbae'][k % 3], 6 + (k % 2) * 2); } for (const [x, y] of [[1392, 830], [1606, 862]]) { dot(g, x, y, 15, '#5d9b58', 7); dot(g, x + 3, y - 3, 4, '#e97fa9'); }
    /* hedge behind the notice board, and green edges */
    for (let x = 566; x <= 690; x += 20) dot(g, x, 404 + (x % 3) * 3, 21, '#5d8f4e', 17); for (let x = L; x < L + BW; x += 34) { const y = 972 + 7 * Math.sin(x * 0.7); dot(g, x, y, 32, '#6f9f58', 24); dot(g, x + 12, y + 30, 34, '#5d8f4e', 24); if (Math.abs(x % 102) < 34) dot(g, x, y - 8, 5, '#fff1d6'); } fill(g, `M${L} 990H${L + BW}V${T + BH}H${L}Z`, '#5d8f4e');
    for (const [x, y] of [[-70, 560], [-90, 860], [1880, 480], [1890, 800]]) { box(g, x - 9, y - 70, 18, 74, '#7a4a30', 4); for (const [a, b, r] of [[0, -130, 62], [-40, -96, 44], [42, -98, 46]]) dot(g, x + a, y + b, r + 3, INK); for (const [a, b, r] of [[0, -130, 62], [-40, -96, 44], [42, -98, 46]]) dot(g, x + a, y + b, r, '#6f9f58'); dot(g, x - 16, y - 146, 26, 'rgba(255,240,180,.22)'); }
  };

  /* ---------- things people can walk behind. y: where they touch the ground ---------- */
  const PROPS = [
    { y: 326, still: true, draw(g) { for (const r of [ROOFS[0], ROOFS[1]]) for (const x of [r.x0 - 4, (r.x0 + r.x1) / 2 + 24, r.x1 + 4]) post(g, x, r.y1, 172); } },
    { y: 237, draw(g, v) { const ring = v.crowd.some((b) => b.act?.place === 2 && !b.gone), a = ring ? Math.sin(v.t * 9) * 0.3 : 0; at(g, 900, 78, a, () => { g.translate(0, 46); A.icon(g, 2, 0, 0, 0.92); }); for (const q of [-1, 1]) line(g, `M${900 + q * 14} 168q${q * 8 + a * 20} 24 ${q * 5} ${ring ? 34 + a * 20 : 44}`, '#fff1d6', 4); } },
    { y: 618, draw(g, v) {
      dot(g, 900, 572, 116, INK, 58); dot(g, 900, 566, 112, '#cbb79a', 54); dot(g, 900, 560, 98, '#7cc4e0', 43); for (let k = 0; k < 3; k++) { const q = (v.t * 0.5 + k / 3) % 1; g.strokeStyle = `rgba(255,255,255,${0.5 * (1 - q)})`; g.lineWidth = 3; g.beginPath(); g.ellipse(900, 560, 24 + q * 70, 10 + q * 30, 0, 0, TAU); g.stroke(); }
      box(g, 890, 506, 20, 56, '#cbb79a', 5); dot(g, 900, 506, 33, INK, 12); dot(g, 900, 504, 30, '#dccbae', 9.5); g.strokeStyle = 'rgba(240,250,255,.9)'; g.lineWidth = 4; g.lineCap = 'round'; for (const q of [-1, -0.45, 0.45, 1]) { const w = Math.sin(v.t * 6 + q * 9) * 2; g.beginPath(); g.moveTo(900, 500); g.quadraticCurveTo(900 + q * 34 + w, 470, 900 + q * 56 + w, 552); g.stroke(); } A.sign(g, 3, ...SIGNS[3], 22);
    } },
    { y: 846, draw(g, v) { const sign = () => { line(g, 'M1500 850V806', '#8a5a3c', 7); A.sign(g, 4, ...SIGNS[4], 24); }; sign(); for (let k = 0; k < 3; k++) { const a = v.t * (0.16 + k * 0.03) + k * 2.2, x = 1500 + Math.cos(a) * (112 - k * 14), y = 848 + Math.sin(a) * 32; dot(g, x, y + 6, 20, 'rgba(255,255,255,.35)', 6); at(g, x, y - 8 + Math.sin(v.t * 3 + k) * 1.5, 0, () => { g.scale(Math.sin(a) > 0 ? -0.44 : 0.44, 0.44); A.icon(g, 4, 0, 0, 1); }); if (Math.sin(a) < 0 && Math.abs(x - 1500) < 60) sign(); } } },
    { y: 442, still: true, draw(g) { for (const x of [572, 678]) box(g, x - 5, 372, 10, 70, '#7a4a30', 2); box(g, 560, 348, 130, 74, '#c48a50', 6); for (const [x, y, w, h, a] of [[572, 358, 26, 32, -0.05], [648, 356, 30, 26, 0.06], [650, 388, 26, 26, -0.04], [574, 396, 30, 20, 0.05]]) at(g, x + w / 2, y + h / 2, a, () => { box(g, -w / 2, -h / 2, w, h, '#fffaf0', 1, INK, 1.8); line(g, `M${-w / 2 + 5} -4H${w / 2 - 5}M${-w / 2 + 5} 3H${w / 2 - 8}`, '#a08c78', 2); }); A.sign(g, 5, 625, 384, 24); } },
    { y: 470, draw(g, v) { both(g, 'M1186 426C1180 444 1180 456 1188 470H1236C1244 456 1244 444 1238 426Z', '#a86a3c', 3); line(g, 'M1183 440H1241M1184 458H1240', '#6b4a35', 4); dot(g, 1212, 426, 26, INK, 9); dot(g, 1212, 425, 23, '#c48a50', 7); const pet = v.crowd.some((b) => b.act?.place === 6 && !b.gone), k = Math.sin(v.t * (pet ? 5 : 1.6)); at(g, 1212, 421, 0, () => { both(g, 'M-26 2C-28-16 22-20 27-4C30 8-22 10-26 2Z', '#e39a4a', 2.6); line(g, `M24 0Q${40 + k * 4}-4 ${36 + k * 5}-18`, INK, 9); line(g, `M24 0Q${40 + k * 4}-4 ${36 + k * 5}-18`, '#e39a4a', 5); at(g, -18, -12 + k * 0.8, 0, () => A.icon(g, 6, 0, 0, 0.36)); if (pet) line(g, `M8-${28 + (v.t * 14) % 10}q4-7 0-12`, 'rgba(58,36,26,.55)', 3); }); } },
    { y: 484, still: true, draw(g) { dot(g, 300, 484, 24, 'rgba(58,32,18,.25)', 8); both(g, 'M280 482V432C280 408 320 408 320 432V482Z', '#cf4030', 3); box(g, 274, 476, 52, 10, '#a32f22', 3); box(g, 286, 430, 28, 6, INK, 3, null); at(g, 300, 456, 0, () => { box(g, -15, -11, 30, 22, '#fffaf0', 2, INK, 2.2); line(g, 'M-15-11L0 2L15-11', INK, 2.2); }); } },
    { y: 827, draw(g, v) { box(g, 652, 800, 76, 28, '#c48a50', 4); line(g, 'M652 814H728', 'rgba(58,36,26,.4)', 2.4); A.sign(g, 8, 690, 816, 19); const k = Math.sin(v.t * (v.event?.type === 'dance' ? 9 : 5)); at(g, 690, 804, k * 0.03, () => { for (const q of [-6, 6]) line(g, `M${q}-16V-2`, INK, 8); both(g, 'M-14-46C-20-30-20-20-20-12H20C20-20 20-30 14-46Z', '#7f4fa5', 3); dot(g, 0, -60, 16.5, INK); dot(g, 0, -60, 14, '#f2c9a0'); both(g, 'M-15-62C-16-84 16-84 15-62C22-60 24-56 25-53C10-60-10-60-15-62Z', '#3f8f4f', 2.6); line(g, 'M10-80q10-14 18-8', '#d9623d', 5); dot(g, -5, -57, 2, INK, 2.6); dot(g, 6, -57, 2, INK, 2.600); both(g, 'M-9-50C-4-46 5-46 10-50C5-41-4-41-9-50Z', '#fff1d6', 2); at(g, 16, -40, -0.35, () => { both(g, 'M0-7C8-9 9-4 14-5C22-8 25 4 18 6C12 4 8 8 2 7C-6 5-6-5 0-7Z', '#c4703a', 2.4); line(g, 'M-4 0H-18', '#6b3f26', 4); }); line(g, `M${-6 + k * 12}-26L${34 + k * 12}-46`, '#fff1d6', 3.4); }); } },
    { y: 778, still: true, draw(g) { dot(g, 1160, 780, 82, 'rgba(58,32,18,.22)', 10); for (const x of [1110, 1210]) { dot(g, x, 772, 15, INK); dot(g, x, 772, 11, '#c48a50'); dot(g, x, 772, 3, INK); } box(g, 1088, 742, 144, 26, '#5d8f4e', 5); const c = ['#e97fa9', '#fff1d6', '#d9623d', '#f4b53f', '#b58ad0']; for (let k = 0; k < 13; k++) { const x = 1098 + k * 10.3, y = 734 - (k % 3) * 6; line(g, `M${x} 744V${y}`, '#3f7a40', 3); dot(g, x, y, 8.4, INK); dot(g, x, y, 6.4, c[k % 5]); dot(g, x, y, 2.2, k % 5 === 3 ? '#a8452f' : '#f4b53f'); } A.sign(g, 9, 1160, 762, 19); } },
    ...[ROOFS[2], ROOFS[3]].flatMap((r, n) => [
      { y: r.y0, still: true, draw(g) { for (const x of [r.x0 + 4, r.x1 - 4]) post(g, x, r.y0 + 6, 150); } },
      { y: r.y1 + 1, still: true, draw(g) { for (const x of [r.x0 + 4, r.x1 - 4]) post(g, x, r.y1, 164); } },
      { y: r.y1 + 2, still: true, fade: [r.x0 - 26, r.y0 - 170, r.x1 + 26, r.y0 - 4], draw(g) { cloth(g, r.x0 - 14, r.x1 + 14, r.y0 - 162, r.y1 - 178, n ? '#d3a02f' : '#5b7fb0'); } },
    ]),
  ].sort((a, b) => a.y - b.y);

  class Scene {
    constructor(stage) {
      this.canvas = Cozy.el('canvas', { class: 'square', role: 'img', 'aria-label': 'A busy market square seen from above' }); this.g = this.canvas.getContext('2d'); stage.append(this.canvas); this.ground = document.createElement('canvas'); this.scale = 0; this.fx = []; this.wet = 0; this.party = 0; this.fades = new Map(); this.order = []; this.stills = new Map(); this.lifts = new Map(); this.cam = { x: W / 2, y: H / 2, k: 1 };
      const rnd = Cozy.rng(3); this.drops = Array.from({ length: 170 }, () => [rnd(), rnd(), 0.7 + rnd() * 0.6]);
    }
    size() {
      const c = this.canvas, w = c.clientWidth, h = c.clientHeight, css = Math.min(w / W, h / H), ratio = Math.min(2, devicePixelRatio || 1) * (w * h > 2.4e6 ? 1920 / Math.max(1920, w * Math.min(2, devicePixelRatio || 1)) : 1), pw = Math.round(w * ratio), ph = Math.round(h * ratio); if (!pw || !ph) return false;
      if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; } const k = Math.min(pw / W, ph / H); this.ox = (pw - W * k) / 2; this.oy = (ph - H * k) / 2;
      if (css !== this.css) { this.css = css; c.parentNode.style.setProperty('--strip', `${css * 58}px`); c.parentNode.style.setProperty('--low', `${(h - H * css) / 2 + css * 6}px`); }
      if (k !== this.scale) { this.scale = k; this.ground.width = Math.ceil(BW * k); this.ground.height = Math.ceil(BH * k); const g = this.ground.getContext('2d'); g.setTransform(k, 0, 0, k, -L * k, -T * k); paint(g); A.sharp(k * 1.25); this.stills.clear(); } return true;
    }
    /** Things that never move are painted once. */
    still(p) { let c = this.stills.get(p); if (!c) { c = document.createElement('canvas'); const k = this.scale; c.width = Math.ceil(W * k); c.height = Math.ceil(230 * k); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, (205 - p.y) * k); p.draw(g); this.stills.set(p, c); } return c; }
    add(type, x, y, more = {}) { this.fx.push({ type, x, y, t: 0, len: 1, ...more }); }
    /** view: what is public. who(seat): name, color and hex. marks: villagers to point at (somebody who was found out, or everybody in the replay). */
    draw(view, { dt = 0, who, marks = [], focus = null, trails = null, dim = 0 } = {}) {
      if (!this.size()) return; const { g, canvas } = this, k0 = this.scale, ease = 1 - Math.exp(-dt * 4), to = focus || { x: W / 2, y: H / 2, k: 1 }, m = this.cam; m.x += (to.x - m.x) * ease; m.y += (to.y - m.y) * ease; m.k += (to.k - m.k) * ease; if (!focus && Math.abs(m.k - 1) < 0.002) Object.assign(m, to);
      const k = k0 * m.k, tx = canvas.width / 2 - m.x * k, ty = canvas.height / 2 - m.y * k; g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.ground, L * k + tx, T * k + ty, BW * k, BH * k); g.setTransform(k, 0, 0, k, tx, ty); const { t, event } = view, raining = event?.type === 'rain';
      this.lanterns(t);
      if (trails) for (const r of trails) { g.strokeStyle = r.hex; g.lineCap = g.lineJoin = 'round'; for (let i = 1; i < r.at.length; i++) { g.globalAlpha = 0.65 * (i / r.at.length); g.lineWidth = 3 + 7 * (i / r.at.length); g.beginPath(); g.moveTo(...r.at[i - 1]); g.lineTo(...r.at[i]); g.stroke(); } g.globalAlpha = 1; }
      for (const m of marks) { const b = view.crowd[m.i]; if (!b || b.gone) continue; const p = who(m.seat), r = 27 + Math.sin(t * 6) * 2; dot(g, b.x, b.y, r + 4, '#fff6e2', (r + 4) * 0.5); dot(g, b.x, b.y, r, p.hex, r * 0.5); dot(g, b.x, b.y, r - 8, '#fff6e2', (r - 8) * 0.5); }
      for (const c of view.crumbs || []) { const q = 1 + Math.sin(t * 5 + c.x) * 0.12, e = Math.min(1, (t - c.t) * 3); at(g, c.x, c.y, 0, () => { dot(g, 0, 0, 17, 'rgba(255,214,110,.55)', 9); for (const [a, b, r] of [[-6, 0, 5.5], [5, 2, 4.5], [1, -5, 5]]) { dot(g, a, b - 2, r + 1.8, INK); dot(g, a, b - 2, r, '#e8ab4c'); } }, Math.max(0.01, q * e)); }
      /* everybody and everything, from back to front. Two villagers at the same height go left to right, never by number. */
      const list = this.order; if (list.length !== view.crowd.length) { list.length = 0; view.crowd.forEach((_, i) => list.push(i)); } const c = view.crowd; list.sort((a, b) => c[a].y - c[b].y || c[a].x - c[b].x); let n = 0;
      const upTo = (y) => { while (n < list.length && c[list[n]].y <= y) { const i = list[n++], b = c[i]; if (b.gone) continue; g.save(); g.translate(b.x, b.y); A.villager(g, b, i, t); g.restore(); } };
      for (const p of PROPS) {
        upTo(p.y); let alpha = 1; if (p.fade) { const [x0, y0, x1, y1] = p.fade, some = c.some((b) => !b.gone && b.x > x0 && b.x < x1 && b.y > y0 && b.y < y1); let f = this.fades.get(p) ?? 1; f += ((some ? 0.25 : 1) - f) * Math.min(1, dt * 7); this.fades.set(p, f); alpha = f; }
        if (alpha !== 1) g.globalAlpha = alpha; if (p.still) { const s = this.still(p); g.drawImage(s, 0, p.y - 205, s.width / k0, s.height / k0); } else p.draw(g, view); g.globalAlpha = 1;
      }
      upTo(1e9); c.forEach((b, i) => { if (!b.gone && b.with >= 0 && !(event?.type === 'dance' && event.on)) { g.save(); g.translate(b.x, b.y); A.bubble(g, b, i, t); g.restore(); } });
      for (const f of view.birds || []) { const p = who(f.seat); g.save(); g.translate(f.x, f.y); A.pigeon(g, { ...f, hex: p.hex, color: p.color }, t + f.seat); g.restore(); this.tag(p, f.x, f.y - f.h * 1 - 66, 0.62); }
      this.weather(view, dt, raining && event.on, event?.type === 'dance'); this.effects(dt, t, view); if (dim) { g.fillStyle = `rgba(30,20,40,${dim})`; g.fillRect(-500, -400, W + 1000, H + 800); }
      for (const s of view.stars || []) this.star(s, t); this.tags = []; [...marks].sort((a, b) => (view.crowd[b.i]?.y || 0) - (view.crowd[a.i]?.y || 0)).forEach((m) => { const b = view.crowd[m.i]; if (b && !b.gone) this.tag(who(m.seat), b.x, b.y - 100 - Math.abs(Math.sin(t * 4)) * 5, m.size || 1, true, m.text); });
    }
    weather({ t }, dt, rain, dance) {
      const { g } = this; this.wet += ((rain ? 1 : 0) - this.wet) * Math.min(1, dt * 1.6); this.party += ((dance ? 1 : 0) - this.party) * Math.min(1, dt * 2.5);
      if (this.wet > 0.02) { g.fillStyle = `rgba(38,52,92,${0.32 * this.wet})`; g.fillRect(-500, -400, W + 1000, H + 800); g.strokeStyle = `rgba(214,232,255,${0.5 * this.wet})`; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); for (const [x, y, v] of this.drops) { const py = ((y + t * v * 1.25) % 1) * 1300 - 200, px = x * 2300 - 250 - py * 0.12; g.moveTo(px, py); g.lineTo(px - 5, py + 38 * v); } g.stroke(); g.strokeStyle = `rgba(230,240,255,${0.55 * this.wet})`; g.lineWidth = 2; for (let i = 0; i < 60; i++) { const [x, y] = this.drops[i], q = (t * 1.7 + x * 9) % 1, sx = (((x + Math.floor(t * 1.7 + x * 9) * 0.37) % 1) * 1.1 - 0.05) * W, sy = 250 + y * 690; if (sq.roofAt(sx, sy) >= 0) continue; g.beginPath(); g.ellipse(sx, sy, 4 + q * 13, 2 + q * 6, 0, 0, TAU); g.globalAlpha = 1 - q; g.stroke(); } g.globalAlpha = 1; }
      if (this.party > 0.02) { for (let i = 0; i < 7; i++) { const q = (t * 0.22 + i / 7) % 1; g.globalAlpha = this.party * Math.sin(q * Math.PI); at(g, 690 + Math.sin(i * 2.4 + t) * 60 + (i % 2 ? 1 : -1) * q * 120, 700 - q * 260, Math.sin(t * 2 + i) * 0.25, () => { dot(g, -5, 10, 9, INK, 7); line(g, 'M3 9V-22L17-17V-8', INK, 5); }); } g.globalAlpha = 1; }
    }
    /** Hung against the houses, behind everybody. */
    lanterns(t) {
      const { g } = this; if (this.party < 0.02) return; g.fillStyle = `rgba(120,50,30,${0.14 * this.party})`; g.fillRect(-500, -400, W + 1000, H + 800); for (const [x0, y0, x1, y1] of [[590, 150, 780, 150], [1022, 150, 1212, 150], [-200, 170, 70, 160], [1730, 160, 2000, 170]]) { const n = 5; g.strokeStyle = `rgba(58,36,26,${this.party})`; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, y0 + 70, x1, y1); g.stroke(); for (let i = 0; i <= n; i++) { const q = i / n, x = x0 + (x1 - x0) * q, y = (1 - q) ** 2 * y0 + 2 * (1 - q) * q * (y0 + 70) + q * q * y1 + 9, on = 0.65 + 0.35 * Math.sin(t * 6 + i * 2); g.globalAlpha = this.party * on * 0.5; dot(g, x, y, 24, '#ffd97a'); g.globalAlpha = this.party; dot(g, x, y, 10, INK); dot(g, x, y, 8, ['#ffd97a', '#ff9d7a', '#a8e0c8'][i % 3]); } } g.globalAlpha = 1;
    }
    star(s, t) {
      const { g } = this, q = t - s.t, [x, y] = s.place < 0 ? [1088, 172] : STARS[s.place], e = Math.min(1, q * 3), out = Math.min(1, (5 - q) * 2), k = (1 + 0.5 * Math.exp(-q * 5) * Math.cos(q * 16)) * e * out; if (k <= 0) return;
      at(g, x, y, 0, () => { g.save(); g.rotate(t * 0.5); g.globalAlpha = 0.5; for (let i = 0; i < 10; i++) { g.rotate(TAU / 10); fill(g, 'M-7 0L0-100L7 0Z', '#ffe08a'); } g.restore(); g.save(); g.rotate(Math.sin(t * 3) * 0.08); A.star(g, 58, '#f9c23c'); g.restore(); dot(g, 0, 2, 27, '#fff6e2'); if (s.place >= 0) A.icon(g, s.place, 0, 2, 0.4); else { g.fillStyle = INK; g.font = '44px Caprasimo'; g.textAlign = 'center'; g.fillText('?', 0, 17); } }, k * 0.86);
    }
    /** Name, color and symbol on a little board. */
    tag(p, x, y, k = 1, arrow = false, text = '') {
      const { g } = this; const show = () => { g.font = '800 27px Nunito'; const w = g.measureText(p.name).width + 62;
      if (arrow) { let up = 0; const hits = () => this.tags.find((o) => Math.abs(o.x - x) < (o.w + w * k) / 2 && Math.abs(o.y - (y - up)) < 50 * k); for (let n = 0, o; n < 9 && (o = hits()); n++) up = y - o.y + 51 * k; this.tags.push({ x, y: y - up, w: w * k }); const was = this.lifts.get(p) || 0, now = was + (up - was) * 0.5; this.lifts.set(p, now); y -= now; }
      at(g, Math.max(w / 2 - 80, Math.min(W + 80 - w / 2, x)), y, 0, () => { box(g, -w / 2, -23, w, 46, '#fff6e2', 23, INK, 3); dot(g, -w / 2 + 24, 0, 17, p.hex); g.save(); g.translate(-w / 2 + 14, -10); g.scale(0.83, 0.83); g.fillStyle = '#fff'; g.fill(A.P(Cozy.COLORS[p.color].symbol)); g.restore(); g.fillStyle = INK; g.textAlign = 'left'; g.fillText(p.name, -w / 2 + 48, 9.5); if (arrow) both(g, 'M-9 22H9L0 34Z', '#fff6e2', 3); if (text) { g.font = '800 23px Nunito'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = '#fff6e2'; g.lineJoin = 'round'; g.strokeText(text, 0, -34); g.fillText(text, 0, -34); } }, k); }; show();
    }
    effects(dt, t) {
      const { g } = this; this.fx = this.fx.filter((f) => (f.t += dt) < f.len);
      for (const f of this.fx) { const q = f.t / f.len;
        if (f.type === 'puff') { for (let i = 0; i < 9; i++) { const a = i * 0.7 + f.x, d = 14 + q * 58; g.globalAlpha = (1 - q) * 0.9; dot(g, f.x + Math.cos(a) * d, f.y - 34 + Math.sin(a) * d * 0.7, 17 * (1 - q * 0.5), '#fff6e2'); } g.globalAlpha = 1; for (let i = 0; i < 7; i++) { const a = i * 1.1 + 0.4; at(g, f.x + Math.cos(a) * 80 * Math.sqrt(q) + Math.sin(f.t * 5 + i) * 10, f.y - 46 + Math.sin(a) * 40 * Math.sqrt(q) + q * q * 60, a + f.t * 2, () => { g.globalAlpha = Math.min(1, (1 - q) * 2); both(g, 'M-12 0C-6-7 6-7 13-1C6 6-6 6-12 0Z', '#dfe4ee', 1.8); line(g, 'M-15 1L8-1', '#8b94a8', 1.6); }); } g.globalAlpha = 1; }
        if (f.type === 'say') { const e = Math.min(1, q * 9, (1 - q) * 7); g.font = '800 25px Nunito'; const w = g.measureText(f.text).width + 34, x = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, f.x)); at(g, x, f.y - 118, 0, () => { box(g, -w / 2, -21, w, 42, '#fffaf0', 18, INK, 3); both(g, 'M-6 20H8L0 34Z', '#fffaf0', 3); fill(g, 'M-8 14H10V21H-8Z', '#fffaf0'); g.fillStyle = INK; g.textAlign = 'center'; g.fillText(f.text, 0, 8.5); }, Math.max(0.01, e)); }
        if (f.type === 'flap') { g.strokeStyle = `rgba(255,250,235,${0.9 * (1 - q)})`; g.lineWidth = 7 * (1 - q) + 1; g.beginPath(); g.ellipse(f.x, f.y, 20 + q * 110, 12 + q * 72, 0, 0, TAU); g.stroke(); }
        if (f.type === 'crumb') { g.globalAlpha = 1 - q; g.fillStyle = INK; g.font = '800 26px Nunito'; g.textAlign = 'center'; g.fillText('Peck!', f.x, f.y - 50 - q * 30); g.globalAlpha = 1; }
      }
    }
  }
  root.Crowd.Scene = Scene;
})(window);
