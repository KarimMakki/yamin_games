/* Pictures of everything the modifications add. scene.js calls these; feet or ground at 0,0, like in art.js. */
(function () {
  'use strict';
  const A = Blow.art, R = Blow.rules, { circle, oval, line, both, box, shade, INK, CREAM, TAU } = A, E = R.extras.E;
  const shadow = (g, x, y, a, b) => { g.fillStyle = 'rgba(38,24,10,.28)'; oval(g, x, y, a, b); g.fill(); }, swirl = (g, r, turns, a, back = 1) => { g.beginPath(); for (let i = 0; i <= 26; i++) { const t = i / 26, q = a + t * turns * TAU * back; g.lineTo(Math.cos(q) * r * t, Math.sin(q) * r * t * 0.6); } };

  /* ---------- cups ---------- */
  const mystery = (g, t) => { box(g, -12, -23, 24, 23, 6); line(g, 7, CREAM); both(g, '#8c5fb8'); g.save(); box(g, -12, -23, 24, 23, 6); g.clip(); g.fillStyle = '#a77bd0'; for (let x = -20; x < 20; x += 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6, 0); g.lineTo(x + 14, -24); g.lineTo(x + 8, -24); g.fill(); } g.restore(); g.font = '400 21px Caprasimo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5; g.strokeStyle = INK; g.strokeText('?', 0, -11); g.fillStyle = '#ffe27a'; g.fillText('?', 0, -11); void t; };
  const cookie = (g) => { oval(g, 0, -2, 18, 6); both(g, '#fffdf6'); circle(g, 0, -15, 13); line(g, 7, CREAM); both(g, '#d99a4e'); g.fillStyle = '#3a2117'; for (const [x, y] of [[-6, -19], [3, -22], [7, -14], [-2, -11], [-8, -11], [3, -16], [1, -6]]) { circle(g, x, y, 1.9); g.fill(); } g.fillStyle = '#d95b4a'; for (const [x, y] of [[-1, -17], [6, -9], [-7, -15]]) { circle(g, x, y, 1.6); g.fill(); } };
  const cup = (g, on, t, what) => {
    A.mug(g, false, t); if (!on) return; g.save(); g.translate(0, -16 - Math.abs(Math.sin(t * 2.6)) * 3);
    if (what === 'mystery') { g.rotate(Math.sin(t * 9) * 0.07); mystery(g, t); }
    else if (what === 'cookie') cookie(g);
    else if (what === 'coffee') { g.beginPath(); g.arc(11, -9, 5.5, -1.5, 1.6); line(g, 9, CREAM); line(g, 5.5); line(g, 2.5, '#e8b04a'); box(g, -11, -18, 22, 18, 7); line(g, 7, CREAM); both(g, '#e8b04a'); oval(g, 0, -17, 10, 3.8); both(g, '#2c1a12', 2.2); g.beginPath(); g.moveTo(3, -14); g.lineTo(-5, -7); g.lineTo(0, -7); g.lineTo(-3, -1); g.lineTo(6, -9); g.lineTo(1, -9); g.closePath(); both(g, '#fff6e2', 1.8); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 3; for (const x of [-4, 4]) { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + Math.sin(t * 4 + i + x) * 2.6, -23 - i * 3.4); g.stroke(); } }
    else { // the green one: see it, and leave it
      g.beginPath(); g.moveTo(-12, -24); g.lineTo(12, -24); g.lineTo(8, 0); g.lineTo(-8, 0); g.closePath(); line(g, 7, CREAM); both(g, '#7fc04a'); g.save(); g.clip(); g.fillStyle = '#a5dc6b'; g.fillRect(-14, -26, 28, 7); g.restore(); g.fillStyle = '#d9f5a8'; for (let i = 0; i < 4; i++) { const f = (t * 0.7 + i / 4) % 1; g.globalAlpha = 1 - f; circle(g, Math.sin(i * 5) * 7, -22 - f * 20, 2.4 + i * 0.5); g.fill(); g.lineWidth = 1.4; g.strokeStyle = '#4c7a2a'; g.stroke(); } g.globalAlpha = 1; g.save(); g.translate(0, -11); swirl(g, 8, 1.6, t * 3); line(g, 2.4, '#3f6a22'); g.restore();
    } g.restore();
  };

  /* ---------- the giant fan ---------- */
  const fan = (g, f, time) => {
    const c = Math.cos(f.aim), s = Math.sin(f.aim), on = f.s === 'on', lying = f.s === 'lie' || f.s === 'fall', face = lying ? 1 : Math.max(0.3, Math.abs(s)), spin = on ? time * 26 * Math.min(1, f.t * 1.2) : time * (lying ? 0.8 : 2), sick = f.s === 'broken' ? f.t / 1.4 : 0;
    if (f.s === 'fall') { shadow(g, 0, 0, 30, 11); g.save(); g.translate(0, -f.z - 46); g.beginPath(); g.moveTo(-26, 0); g.lineTo(0, 30); g.lineTo(26, 0); line(g, 2.4); g.beginPath(); g.arc(0, 0, 34, Math.PI, 0); g.quadraticCurveTo(22, -9, 11, 0); g.quadraticCurveTo(0, -9, -11, 0); g.quadraticCurveTo(-22, -9, -34, 0); g.closePath(); line(g, 7, CREAM); both(g, '#d95b4a'); g.restore(); g.translate(0, -f.z); } else if (f.s !== 'held') shadow(g, 0, 2, 27, 9);
    if (sick) { g.globalAlpha = 1 - sick; g.rotate(Math.sin(time * 30) * 0.08 + sick * 0.9); } if (on) g.translate(Math.sin(time * 60) * 0.7, 0);
    g.beginPath(); g.moveTo(-14, 0); g.lineTo(0, -20); g.lineTo(14, 0); line(g, 14, CREAM); line(g, 9); line(g, 4.6, '#a56d3e');
    g.save(); g.translate(0, -36); g.scale(face, 1); circle(g, 0, 0, 27); line(g, 9 / face, CREAM); both(g, s >= -0.1 || lying ? '#e9dcc0' : '#c9a878', 3.4); g.save(); g.rotate(spin); for (let i = 0; i < 4; i++) { g.rotate(TAU / 4); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(13, -14, 23, -5); g.quadraticCurveTo(17, 5, 0, 0); both(g, i % 2 ? '#d95b4a' : '#f4b53f', 2); } g.restore(); g.strokeStyle = 'rgba(58,33,23,.5)'; g.lineWidth = 1.8; for (const r of [9, 18]) { circle(g, 0, 0, r); g.stroke(); } circle(g, 0, 0, 5.5); both(g, '#fff6e2', 2.4); circle(g, 0, 0, 27); line(g, 3.4); g.restore();
    if (!lying && Math.abs(c) > 0.35 && !sick) { g.save(); g.translate(-Math.sign(c) * (27 * face + 5) * 0.55, -36); box(g, -7, -7, 14, 14, 4); both(g, '#8a5a30', 2.4); g.restore(); }
  };

  /* ---------- the glowing pile ---------- */
  const boom = (g, b, time) => {
    const f = Math.min(1, b.t / E.fuse), left = E.fuse - b.t, beat = 1 + Math.sin(b.t * b.t * 1.7 + time) * 0.05 * (0.4 + f); shadow(g, 0, 3, 30 - b.z * 0.03, 11);
    if (b.down) { const gl = g.createRadialGradient(0, -12, 6, 0, -12, 74); gl.addColorStop(0, `rgba(255,${Math.round(200 - f * 90)},70,${0.45 + f * 0.25})`); gl.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = gl; circle(g, 0, -12, 74); g.fill(); }
    g.save(); g.translate(0, -b.z - 19); g.scale(beat * (1 + f * 0.18), beat * (1 + f * 0.18)); g.rotate(b.roll); circle(g, 0, 0, 23); line(g, 8, CREAM); both(g, '#d9682c', 3.2); const tones = ['#f4b53f', '#ee8a3c', '#c9492f', '#ffd76a'];
    for (let i = 0; i < 9; i++) { g.save(); g.rotate((i / 9) * TAU); g.translate(i % 2 ? 13 : 17, 0); g.rotate(i); oval(g, 0, 0, 9, 5); both(g, tones[i % 4], 2); g.restore(); } circle(g, 0, 0, 7); both(g, '#fff1b0', 2); g.restore();
    if (b.down && left > 0) { g.font = '400 34px Caprasimo'; g.textAlign = 'center'; g.textBaseline = 'middle'; const n = Math.ceil(left); g.lineWidth = 9; g.strokeStyle = INK; g.strokeText(n, 0, -b.z - 64); g.fillStyle = n < 3 ? '#ff9a6b' : '#fff1b0'; g.fillText(n, 0, -b.z - 64); }
  };

  /* ---------- events ---------- */
  const tornado = (g, q, time) => {
    const k = q.phase === 'warn' ? 0.35 : q.k; g.save(); g.globalAlpha = 0.95 * Math.min(1, k * 1.6); shadow(g, 0, 4, 60 * k, 22 * k); const n = 9; for (let i = 0; i < n; i++) { const f = i / (n - 1), r = (20 + f * f * 84) * (0.4 + k * 0.6), y = -f * 190 * k, x = Math.sin(time * 3.4 + f * 4) * 13 * f; oval(g, x, y, r, r * 0.3); g.fillStyle = i % 2 ? 'rgba(236,231,240,.72)' : 'rgba(184,177,204,.78)'; g.fill(); g.lineWidth = 5; g.strokeStyle = 'rgba(76,68,104,.8)'; g.beginPath(); g.ellipse(x, y, r, r * 0.3, 0, time * 9 * q.way + i, time * 9 * q.way + i + 3.6); g.stroke(); g.lineWidth = 2.4; g.strokeStyle = '#fff'; g.beginPath(); g.ellipse(x, y, r * 0.86, r * 0.24, 0, time * 11 * q.way + i * 2, time * 11 * q.way + i * 2 + 2); g.stroke(); }
    if (k > 0.3) { const y = -118 * k, x = Math.sin(time * 3.4 + 2.5) * 8; g.fillStyle = INK; for (const d of [-15, 15]) { oval(g, x + d, y, 5, 7); g.fill(); g.beginPath(); g.moveTo(x + d * 1.7, y - 15); g.lineTo(x + d * 0.5, y - 10); line(g, 4); } oval(g, x, y + 17, 8, 6); g.fill(); } g.restore();
  };
  /** Seen from above, driving to the right. */
  const truck = (g, q, time) => {
    g.save(); g.rotate(q.face); g.translate(0, Math.sin(time * 30) * 0.7); g.fillStyle = 'rgba(20,16,10,.32)'; box(g, -68, -34, 142, 78, 14); g.fill(); g.fillStyle = INK; for (const x of [-46, -18, 40]) for (const y of [-35, 27]) { box(g, x - 10, y, 20, 9, 3); g.fill(); } box(g, -70, -31, 98, 62, 9); line(g, 9, CREAM); both(g, '#5f9a5a', 3.6); box(g, -60, -22, 78, 44, 6); both(g, '#2e4a33', 3); g.save(); box(g, -60, -22, 78, 44, 6); g.clip(); const full = Math.min(1, q.n / 90), tones = ['#e07b39', '#c9492f', '#f0b24a', '#a8622d']; for (let i = 0; i < Math.round(6 + full * 46); i++) { g.save(); g.translate(-60 + ((i * 37) % 78), -20 + ((i * 23) % 42)); g.rotate(i); oval(g, 0, 0, 9, 5); both(g, tones[i % 4], 1.6); g.restore(); } g.restore();
    box(g, 32, -28, 40, 56, 10); line(g, 9, CREAM); both(g, '#f4b53f', 3.6); box(g, 52, -21, 13, 42, 5); both(g, '#bfe0ee', 2.8); const lit = Math.sin(time * 5) > 0; circle(g, 40, 0, 6); both(g, lit ? '#ffdf7a' : '#e08a3c', 2.4); g.restore();
  };
  const squirrel = (g, q, time) => {
    const left = Math.cos(q.face) < 0, fur = '#b8622f', run = q.t * 22; shadow(g, 0, 2, 24, 8); g.save(); if (left) g.scale(-1, 1); g.translate(0, -(q.z || 0)); const wag = Math.sin(time * 9) * 3;
    const tail = () => { g.beginPath(); g.moveTo(-12, -8); g.bezierCurveTo(-46, -6, -46, -50 + wag, -22, -52 + wag); g.bezierCurveTo(-6, -52 + wag, -10, -36, -22, -35); g.bezierCurveTo(-30, -30, -18, -20, -8, -20); g.closePath(); }; tail(); line(g, 9, CREAM); tail(); both(g, '#d07a3c');
    for (const x of [-8, 8]) { g.beginPath(); g.moveTo(x, -8); g.lineTo(x + Math.sin(run + x) * 6, -1); line(g, 9); line(g, 5, fur); } const body = () => oval(g, 0, -17, 15, 13), head = () => circle(g, 14, -33, 11.500); body(); line(g, 8, CREAM); head(); line(g, 8, CREAM); body(); both(g, fur); oval(g, 6, -14, 7, 9); g.fillStyle = '#f3d3a8'; g.fill(); for (const x of [8, 18]) { g.beginPath(); g.moveTo(x - 4, -41); g.lineTo(x, -53); g.lineTo(x + 4, -41); g.closePath(); both(g, fur, 2.2); } head(); both(g, fur); oval(g, 21, -30, 6, 5); both(g, '#f3d3a8', 2); circle(g, 26, -32, 2.200); g.fillStyle = INK; g.fill(); circle(g, 16, -36, 2.600); g.fill(); g.beginPath(); g.moveTo(10, -43); g.lineTo(19, -40); line(g, 2.600);
    if (q.bag?.length || q.phase === 'grab') { const n = q.phase === 'grab' ? Math.ceil(q.t * 12) : q.bag.length, tones = ['#e07b39', '#c9492f', '#f0b24a']; for (let i = 0; i < n; i++) { g.save(); g.translate(15 + ((i * 13) % 26) - 10, -8 - ((i * 7) % 26)); g.rotate(i * 1.7); oval(g, 0, 0, 9, 5); both(g, tones[i % 3], 1.8); g.restore(); } } g.restore();
  };
  /** What is about to come, drawn on the ground. */
  const warn = (g, q, time) => {
    const pulse = 0.55 + Math.sin(time * 7) * 0.2; g.save(); g.globalAlpha = pulse;
    if (q.kind === 'tornado' && q.phase === 'warn') { g.save(); g.translate(q.x, q.y); g.setLineDash([18, 14]); oval(g, 0, 0, 108, 72); line(g, 12, '#4c4468'); line(g, 6, '#efeaf7'); g.setLineDash([]); swirl(g, 66, 2, time * 6 * q.way, q.way); line(g, 9, '#4c4468'); line(g, 4, '#fff'); g.restore(); for (let i = 1; i < 7; i++) arrow(g, q, i * 0.05, time, 0.6); }
    if (q.kind === 'truck') { if (q.phase === 'warn') for (let i = 0; i < 9; i++) { const p = R.extras.road(q.u0 + q.way * (i * 0.09 + ((time * 0.12) % 0.09)), 26), p2 = R.extras.road(q.u0 + q.way * (i * 0.09 + ((time * 0.12) % 0.09) + 0.02), 26); chevron(g, p, p2, 1 - i / 10); } else if (q.open) { g.globalAlpha = 0.5 + Math.sin(time * 6) * 0.15; g.setLineDash([14, 11]); g.beginPath(); const a = Math.atan2(-q.oy, -q.ox); g.arc(q.x, q.y, E.bin + 6, a - 1.35, a + 1.35); line(g, 10, '#2e4a33'); line(g, 5, '#d8f0b0'); } }
    if (q.kind === 'squirrel' && q.phase === 'warn') { g.font = '400 54px Caprasimo'; g.textAlign = 'center'; g.lineWidth = 11; g.strokeStyle = INK; g.fillStyle = '#ffd23e'; g.strokeText('!', q.x + (q.x < 500 ? 46 : -46), q.y - 40); g.fillText('!', q.x + (q.x < 500 ? 46 : -46), q.y - 40); }
    g.restore();
  };
  const chevron = (g, p, p2, alpha) => { g.save(); g.globalAlpha = alpha; g.translate(p.x, p.y); g.rotate(Math.atan2(p2.y - p.y, p2.x - p.x)); g.beginPath(); g.moveTo(-10, -17); g.lineTo(10, 0); g.lineTo(-10, 17); line(g, 14, '#2e4a33'); line(g, 7, '#d8f0b0'); g.restore(); };
  const arrow = (g, q, d, time, f) => { const e = R.edge(q.u0 + q.way * (d * 2 + 0.12), f), e2 = R.edge(q.u0 + q.way * (d * 2 + 0.15), f); chevron(g, e, e2, 0.7 - d); void time; };
  const guest = (g, q, time) => { g.save(); g.translate(q.x, q.y); if (q.kind === 'tornado') tornado(g, q, time); if (q.kind === 'truck') truck(g, q, time); if (q.kind === 'squirrel') { g.scale(1.3, 1.3); squirrel(g, q, time); } g.restore(); };
  /** What a drink does to somebody, drawn over their head. */
  const aura = (g, p, time) => {
    if (p.dizzy > 0) for (let i = 0; i < 3; i++) { const a = time * 5 + (i * TAU) / 3; g.save(); g.translate(Math.cos(a) * 27, -62 + Math.sin(a) * 9); swirl(g, 10, 1.7, time * 7 + i); line(g, 6, INK); line(g, 3, '#a5dc6b'); g.restore(); }
    if (p.mystery) { g.save(); g.translate(Math.sin(time * 48) * 4, -80); g.rotate(Math.sin(time * 40) * 0.24); g.scale(1.25, 1.25); mystery(g, time); g.restore(); }
    if (p.sneeze > 0) { const f = 1 - p.sneeze / E.sneeze, t = 'A' + 'a'.repeat(Math.floor(f * 5)) + 'h…'; g.font = `400 ${20 + f * 14}px Caprasimo`; g.textAlign = 'center'; g.lineWidth = 7; g.strokeStyle = INK; g.strokeText(t, 0, -78 - f * 4); g.fillStyle = '#ffd9c4'; g.fillText(t, 0, -78 - f * 4); g.setLineDash([12, 12]); g.globalAlpha = 0.25 + f * 0.45; oval(g, 0, 0, E.sneezeR * (0.4 + f * 0.6), E.sneezeR * (0.4 + f * 0.6)); line(g, 5, '#fff1d6'); g.setLineDash([]); g.globalAlpha = 1; }
  };
  void shade; Blow.more = { cup, fan, boom, guest, warn, aura };
})();
