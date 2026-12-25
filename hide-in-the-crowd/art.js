/* Drawing: villagers, pigeons, and an icon for every place. Used by the TV and by the phones, so both always look the same.
   A villager is drawn from what everybody may see of them (rules.sight). There is no way to tell this file who is a player. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, INK = '#3a241a', HATS = ['Straw hat', 'Bobble cap', 'Headscarf', 'Tall hat', 'Hair bun'], CLOTHES = ['blue coat', 'striped shirt', 'green apron'];
  const SKIN = ['#f2c9a0', '#c98f62', '#8a5a3c', '#e3ae82', '#f6d6b4'], HAIR = ['#6b3f26', '#2b1c17', '#b5622d', '#d9a24a', '#8d8480'];
  const paths = new Map(), P = (d) => { let p = paths.get(d); if (!p) paths.set(d, (p = new Path2D(d))); return p; };
  const fill = (g, d, c) => { g.fillStyle = c; g.fill(P(d)); }, line = (g, d, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(P(d)); }, both = (g, d, c, w = 2.4, ink = INK) => { fill(g, d, c); line(g, d, ink, w); };
  const dot = (g, x, y, r, c, ry = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, TAU); g.fill(); };
  const at = (g, x, y, a, fn, k = 1, ky = k) => { g.save(); g.translate(x, y); if (a) g.rotate(a); if (k !== 1 || ky !== 1) g.scale(k, ky); fn(); g.restore(); };
  const lookName = (look) => [HATS[look % 5], CLOTHES[Math.floor(look / 5)]];

  /* ---------- the upper body, once for each look and each of eight directions ---------- */
  const COAT = 'M-11-43C-15-34-17-22-18-13C-8-8 8-8 18-13C17-22 15-34 11-43C5-48-5-48-11-43Z';
  const torso = (g, look, a) => {
    const kind = Math.floor(look / 5), c = Math.cos(a), s = Math.sin(a), front = s > -0.4;
    fill(g, COAT, ['#3f6fa3', '#fbeccb', '#5d8f4e'][kind]); g.save(); g.clip(P(COAT));
    if (kind === 0) { if (front) { line(g, `M${c * 7} -46V-6`, '#2c5380', 2); for (const y of [-36, -27, -18]) dot(g, c * 7 + 4, y, 2.1, '#fff1d6'); } fill(g, 'M-20-15H20V-4H-20Z', '#325c8b'); }
    if (kind === 1) for (const y of [-41, -31, -21, -11]) fill(g, `M-20 ${y}H20V${y + 5}H-20Z`, '#c8452f');
    if (kind === 2) { if (front) { fill(g, `M${c * 6 - 8}-40H${c * 6 + 8}L${c * 6 + 12}-4H${c * 6 - 12}Z`, '#fff6e2'); line(g, `M${c * 6 - 5}-20h10`, '#d9c39a', 2.4); } else line(g, 'M-18-28H18M0-28l-6 10M0-28l6 10', '#fff6e2', 3.4); }
    fill(g, 'M8-50C16-34 16-20 12-4H24V-50Z', 'rgba(40,20,10,.13)'); g.restore(); line(g, COAT, INK, 2.4);
  };
  const head = (g, look, a) => {
    const hat = look % 5, skin = SKIN[(look * 2 + Math.floor(look / 5)) % 5], hair = HAIR[(look * 3 + 1) % 5], c = Math.cos(a), s = Math.sin(a), front = s > -0.4, fx = c * 6.5, y = -58;
    dot(g, 0, y, 15.6, INK, 15.2); dot(g, 0, y, 13.6, front ? skin : hair, 13.2);
    if (front) { g.save(); g.beginPath(); g.arc(0, y, 13.6, 0, TAU); g.clip(); dot(g, -c * 5, y - 10, 15, hair, 9.5); if (s < 0.5) dot(g, -c * 13, y - 1, 8, hair, 13); g.restore(); const e = 4.8 * (0.55 + 0.45 * Math.abs(s)), ey = y + 1 + s; if (fx - e > -12) dot(g, fx - e, ey, 1.9, INK, 2.5); if (fx + e < 12) dot(g, fx + e, ey, 1.9, INK, 2.5); dot(g, fx - e - 2.5, ey + 5, 2.6, 'rgba(226,96,72,.38)', 1.8); dot(g, fx + e + 2.5, ey + 5, 2.6, 'rgba(226,96,72,.38)', 1.8); line(g, `M${(fx - 2.4).toFixed(1)} ${(ey + 5.5).toFixed(1)}q2.400 2 4.800 0`, INK, 1.5); }
    const lean = c * 1.6;
    at(g, lean, y, c * 0.05, () => {
      if (hat === 0) { dot(g, 0, -7, 25, INK, 8.4); dot(g, 0, -7.4, 22.8, '#f0c75e', 6.4); both(g, 'M-12-8C-12-23 12-23 12-8C6-4.500-6-4.500-12-8Z', '#f7d780', 2.2); line(g, 'M-11.500-9.500C-6-6.500 6-6.500 11.500-9.500', '#c8452f', 3.6); }
      if (hat === 1) { both(g, 'M-15-5C-16-26 16-26 15-5Z', '#d9623d', 2.2); line(g, 'M-7-19V-9M0-21V-9M7-19V-9', '#fbe3b8', 2.6); both(g, 'M-16-9.500H16V-2.500H-16Z', '#fff1d6', 2.2); dot(g, 0, -24, 7.4, INK); dot(g, 0, -24, 5.4, '#fff1d6'); }
      if (hat === 2) { both(g, front ? 'M-15 3C-20-21 20-21 15 3C10-9-10-9-15 3Z' : 'M-15 3C-20-21 20-21 15 3C8 15-8 15-15 3Z', '#7f4fa5', 2.2); for (const [x, yy] of [[-9, -10], [0, -13], [9, -10]]) dot(g, x, yy, 1.9, '#fbe3b8'); if (front) both(g, `M${fx * 0.7}14l-6 7M${fx * 0.7}14l6 7`, '#7f4fa5', 3); }
      if (hat === 3) { dot(g, 0, -8, 18, INK, 5.6); both(g, 'M-10.500-9L-11.500-34C-5-37 5-37 11.500-34L10.500-9C5-6-5-6-10.500-9Z', '#5a4a55', 2.2); line(g, 'M-10-13.500C-5-10.500 5-10.500 10-13.500', '#eeae25', 4); }
      if (hat === 4) { dot(g, 0, -20, 9.6, INK); dot(g, 0, -20, 7.6, hair); both(g, 'M-14.500-2C-15-19 15-19 14.500-2C8-10-8-10-14.500-2Z', hair, 2.2); dot(g, 8, -12, 4.4, INK); dot(g, 8, -12, 3, '#fff1d6'); dot(g, 8, -12, 1.2, '#eeae25'); }
    });
  };
  const sprites = new Map(), SW = 64, SH = 112; let size = 2;
  /** Pictures are made for the current screen. Call this when its scale changes. */
  const sharp = (k) => { const v = Math.max(1, Math.min(3, Math.ceil(k * 4) / 4)); if (v !== size) { size = v; sprites.clear(); } };
  const sprite = (look, d) => {
    const key = look * 8 + d; let c = sprites.get(key); if (c) return c; c = document.createElement('canvas'); c.width = Math.ceil(SW * size); c.height = Math.ceil(SH * size); const g = c.getContext('2d'); g.scale(size, size); g.translate(SW / 2, SH - 4); torso(g, look, (d * TAU) / 8); head(g, look, (d * TAU) / 8); sprites.set(key, c); return c;
  };

  /* ---------- a whole villager, feet at 0,0 ---------- */
  const limb = (g, x0, y0, x1, y1, w, c) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = w + 3.6; g.stroke(); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  /** b is one entry of rules.sight, i its number (only to keep everybody's idle motion apart), t the time. */
  const villager = (g, b, i, t) => {
    const walk = Math.min(1, b.sp / 60), step = Math.sin(b.gait), hop = b.hop > 0 ? Math.sin((b.hop / 0.45) * Math.PI) * 22 : 0, c = Math.cos(b.dir), s = Math.sin(b.dir), idle = Math.sin(t * 2.1 + i * 1.7), sleeve = ['#3f6fa3', '#fbeccb', '#5d8f4e'][Math.floor(b.look / 5)], skin = SKIN[(b.look * 2 + Math.floor(b.look / 5)) % 5];
    let up = Math.abs(step) * 3.4 * walk + hop, tilt = step * 0.07 * walk, squash = 1 + idle * 0.008 * (1 - walk), dx = 0, L = [-16, -25], A = [16, -25];
    L = [-16 + step * 5 * walk * c, -25 + step * 3 * walk]; A = [16 + -step * 5 * walk * c, -25 - step * 3 * walk]; const act = b.act?.place, u = b.act ? b.act.t : 0, side = c >= 0 ? 1 : -1;
    if (act !== undefined && act !== null) {
      const wave = Math.sin(u * 5);
      if (act <= 1) { L = [-9, -38 - Math.max(0, wave) * 4]; A = [9, -38 - Math.max(0, -wave) * 4]; }
      if (act === 2) { const pull = Math.sin(u * 4.7); L = [-5, -72 - pull * 8]; A = [5, -66 - pull * 8]; squash = 1 - pull * 0.05; }
      if (act === 3) { const k = (u % 2.3) / 2.3; A = [side * (12 + 10 * k), -34 - Math.sin(k * Math.PI) * 26]; }
      if (act === 4) { const k = (u % 1.35) / 1.35; A = [side * (10 + 16 * k), -30 - Math.sin(k * Math.PI) * 16]; L = [-side * 8, -32]; }
      if (act === 5) { L = [-7, -36]; A = [8, -46 + Math.max(0, Math.sin(u * 1.7)) * 9]; tilt = Math.sin(u * 1.3) * 0.04; }
      if (act === 6) { A = [side * 25, -30 + wave * 3]; tilt = side * 0.1; }
      if (act === 7) { A = [side * 24, -40 + Math.max(0, Math.sin(u * 3)) * 5]; }
      if (act === 8) { const k = Math.abs(Math.sin(u * 6.5)); L = [-3 - 9 * k, -42]; A = [3 + 9 * k, -42]; up += k * 1.6; }
      if (act === 9) { tilt = side * (0.13 + 0.03 * Math.sin(u * 2)); L = [-7, -36]; A = [7, -36]; }
    }
    if (b.step !== null && b.step !== undefined) {
      const k = Math.min(1, b.stepT / 0.62), e = Math.sin(k * Math.PI);
      if (b.step === 0) { up += e * 20; L = [-15 - 4 * e, -40 - 38 * e]; A = [15 + 4 * e, -40 - 38 * e]; } if (b.step === 2) { squash = 1 - e * 0.24; L = [-22, -22 + e * 8]; A = [22, -22 + e * 8]; }
      if (b.step === 1 || b.step === 3) { const q = b.step === 1 ? 1 : -1; dx = q * e * 21; tilt = q * e * 0.22; up += Math.sin(k * TAU) ** 2 * 5; L = [-20 + q * e * 6, -30 - (q < 0 ? e * 24 : 0)]; A = [20 + q * e * 6, -30 - (q > 0 ? e * 24 : 0)]; }
    }
    g.save(); g.translate(dx, 0); dot(g, 0, 0, 17 - Math.min(6, hop * 0.2), 'rgba(58,32,18,.26)', 6.5);
    for (const q of [-1, 1]) { const w = q * step * walk, fx = q * 6 + w * 8 * c, fy = w * 4 * s - Math.max(0, q * Math.cos(b.gait)) * 4 * walk - hop - (b.step === 0 ? up - hop : 0); limb(g, q * 6, -13 - up, fx, fy - 3, 5, '#6b4a35'); dot(g, fx + c * 2.4, fy - 1.4, 6.2, INK, 4); }
    g.translate(0, -up); g.rotate(tilt); if (squash !== 1) g.scale(2 - squash, squash); const back = s < -0.4, d = ((Math.round((b.dir / TAU) * 8) % 8) + 8) % 8, img = sprite(b.look, d), arms = () => { limb(g, -11, -40, ...L, 6, sleeve); limb(g, 11, -40, ...A, 6, sleeve); dot(g, ...L, 4.6, INK); dot(g, ...L, 3.2, skin); dot(g, ...A, 4.6, INK); dot(g, ...A, 3.2, skin); held(g, b, A, side); };
    if (back) arms(); g.drawImage(img, -SW / 2, -SH + 4, SW, SH); if (!back) arms(); g.restore();
  };
  const held = (g, b, [x, y], side) => { if (!b.carry || b.act) return; at(g, x, y - 1, 0, () => { if (b.carry === 'bread') at(g, 0, 0, -0.9, () => { both(g, 'M-13-4C-9-8 9-8 13-4C13 2 9 4 0 4S-13 2-13-4Z', '#d8944a', 2); line(g, 'M-6-5l2 5M0-6l2 5M6-5l2 4', '#fbe0a8', 1.8); }); if (b.carry === 'cheese') both(g, 'M-9 3L7-9C10-6 11-1 10 3Z', '#f7cf4f', 2); if (b.carry === 'flower') { line(g, 'M0 4V-10', '#3f8f4f', 2.6); for (let k = 0; k < 5; k++) dot(g, Math.cos(k * 1.257) * 4, -14 + Math.sin(k * 1.257) * 4, 3, '#e97fa9'); dot(g, 0, -14, 2.4, '#fff1d6'); } }); };
  /** Two villagers who stand together talk: little bubbles, in turn. */
  const bubble = (g, b, i, t) => { if (b.with < 0) return; const pair = Math.min(i, b.with) * 7 + Math.max(i, b.with), k = (t * 0.55 + pair * 0.37) % 2, mine = i < b.with ? k < 0.8 : k > 1 && k < 1.8; if (!mine) return; const e = Math.min(1, ((i < b.with ? k : k - 1) / 0.8) * 6, (0.8 - (i < b.with ? k : k - 1)) * 8); at(g, 15, -86, 0, () => { both(g, 'M-13-9C-13-16 13-16 13-9V-3C13 3 3 3-3 3L-9 9L-8 3C-12 2-13 0-13-3Z', '#fffaf0', 2); for (const q of [-6, 0, 6]) dot(g, q, -5.5, 1.9, INK); }, Math.max(0.01, e)); };

  const pigeon = (g, { hex, color, dir = 1, h = 0, flap = 0 }, t) => {
    dot(g, 0, 0, 15 - h * 0.08, 'rgba(58,32,18,.24)', 5); const fly = h > 8 || flap > 0, w = fly ? Math.sin(t * (flap > 0 ? 40 : 22)) : 0;
    at(g, 0, -h, 0, () => {
      g.scale(dir * 1.35, 1.35); if (!fly) line(g, 'M-3-6V0M3-6V0', '#d9623d', 2.6); if (fly) at(g, -2, -18, -w * 0.9 - 0.2, () => both(g, 'M0 0C-6-16 6-26 14-26C12-14 10-4 6 2Z', '#9aa3b5', 2)); both(g, 'M-26-14C-16-20-8-24 2-24C14-24 17-14 13-8C8-2-8-2-14-9Z', '#c3cad8', 2.2); line(g, 'M-24-13L-15-14', '#8b94a8', 2);
      const bob = fly ? 0 : Math.sin(t * 5) * 1.2; at(g, bob, 0, 0, () => { both(g, 'M5-20C4-34 9-39 14-39C21-39 23-32 20-27C18-22 17-20 16-16Z', '#aab3c6', 2.2); fill(g, 'M22-34L29-31L22-29Z', '#eeae25'); dot(g, 16, -33, 2.6, '#fff'); dot(g, 16.6, -33, 1.5, INK); both(g, 'M3-22C8-17 14-17 19-22L18-16C13-12 7-12 3-16Z', hex, 2); fill(g, 'M6-15L1-4L9-7L11-14Z', hex); });
      if (fly) at(g, 0, -17, w * 0.9 + 0.1, () => both(g, 'M0 0C-14-10-14-24-8-32C2-26 10-12 10 0Z', '#dfe4ee', 2)); else both(g, 'M-14-13C-6-20 4-20 8-14C2-7-6-7-14-13Z', '#dfe4ee', 1.8);
      if (color && Cozy.COLORS[color]) at(g, 0, -13, 0, () => { g.scale(dir, 1); });
    });
  };

  /* ---------- an icon for every place, drawn in a box from -50 to 50 ---------- */
  const ICONS = [
    (g) => { at(g, 0, 0, -0.5, () => { both(g, 'M-42-6C-36-22 36-22 42-6C44 12 32 20 0 20S-44 12-42-6Z', '#d8944a', 5); line(g, 'M-20-12l8 16M-2-14l8 16M16-12l8 14', '#fbe0a8', 6); }); },
    (g) => { both(g, 'M-40 22L-40 2L24-30C38-22 42-10 42 2V22Z', '#f7cf4f', 5); line(g, 'M-40 2H42', INK, 4); dot(g, -16, 13, 6, '#d9a02c'); dot(g, 14, 12, 5, '#d9a02c'); dot(g, 18, -10, 5, '#d9a02c'); },
    (g) => { both(g, 'M-34 20C-24 10-26-30 0-34C26-30 24 10 34 20Z', '#eeae25', 5); line(g, 'M-34 20H34', INK, 7); dot(g, 0, 30, 8, INK); dot(g, 0, -38, 6, INK); line(g, 'M-13-14C-15-4-16 4-18 10', '#fff1c4', 5); },
    (g) => { line(g, 'M0 8V-20M0-20C-6-36-24-34-26-14M0-20C6-36 24-34 26-14', '#4b9cc4', 7); both(g, 'M-42 8H42C40 30 22 36 0 36S-40 30-42 8Z', '#cbb79a', 5); fill(g, 'M-34 11H34L31 19H-31Z', '#7cc4e0'); dot(g, 0, -36, 9, INK); dot(g, 0, -36, 6, '#f4b53f'); },
    (g) => { both(g, 'M-42 2C-30 12-22 2-8 2C2 2 4-2 2-10C-4-34 28-38 32-16C34-4 40 4 38 16C34 34-18 36-32 22C-38 16-42 10-42 2Z', '#fff6e2', 5); both(g, 'M31-18L48-12L31-6Z', '#e8842c', 4); dot(g, 18, -18, 4.5, INK); line(g, 'M-14 14C-4 24 10 22 16 12', '#d9c39a', 5); },
    (g) => { both(g, 'M-34-36H34V36H-34Z', '#fffaf0', 5); line(g, 'M-22-22H22', INK, 8); line(g, 'M-22-4H-2M-22 8H-2M-22 20H22M8 8H22', '#8b7b6a', 5); fill(g, 'M6-10H24V4H6Z', '#c8452f'); },
    (g) => { both(g, 'M-32-38L-12-24H12L32-38C36-20 38-6 34 8C28 30 12 36 0 36S-28 30-34 8C-38-6-36-20-32-38Z', '#e39a4a', 5); dot(g, -14, 0, 5.5, INK, 7); dot(g, 14, 0, 5.500, INK, 7); fill(g, 'M-5 11H5L0 17Z', '#c8452f'); line(g, 'M0 17C-2 24-9 24-11 20M0 17C2 24 9 24 11 20', INK, 3.5); line(g, 'M-20 14L-42 10M-20 20L-40 24M20 14L42 10M20 20L40 24', INK, 3); },
    (g) => { both(g, 'M-42-26H42V28H-42Z', '#fffaf0', 5); line(g, 'M-42-26L0 8L42-26', INK, 5); dot(g, 0, 6, 9, INK); dot(g, 0, 6, 6.5, '#c8452f'); },
    (g) => { at(g, 0, 0, 0.7, () => { line(g, 'M0-10V-46', '#6b3f26', 8); both(g, 'M0-16C-18-18-20-2-13 6C-24 14-20 36 0 38C20 36 24 14 13 6C20-2 18-18 0-16Z', '#c4703a', 5); line(g, 'M-4-40V24M4-40V24', '#fff1d6', 2.5); }); line(g, 'M-40 34L38-30', '#8a5a3c', 5); },
    (g) => { line(g, 'M0 0V42M0 30C10 30 18 24 20 14', '#3f8f4f', 7); for (let k = 0; k < 6; k++) { dot(g, Math.cos(k * 1.047) * 19, -12 + Math.sin(k * 1.047) * 19, 15.5, INK); } for (let k = 0; k < 6; k++) dot(g, Math.cos(k * 1.047) * 19, -12 + Math.sin(k * 1.047) * 19, 12, '#e97fa9'); dot(g, 0, -12, 13, INK); dot(g, 0, -12, 10, '#f4b53f'); },
  ];
  const icon = (g, place, x, y, k = 1) => at(g, x, y, 0, () => ICONS[place](g), k);
  /** A round sign with an icon. */
  const sign = (g, place, x, y, r = 26) => { dot(g, x, y, r + 3, INK); dot(g, x, y, r, '#fff1d6'); icon(g, place, x, y, r / 64); };
  const star = (g, r, c) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.55 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = r * 0.24; g.stroke(); g.fillStyle = c; g.fill(); };
  /** Head and shoulders of a look, for the Catch button. Centered on 0,0, about 80 high. */
  const portrait = (g, look) => at(g, 0, 58, 0, () => { torso(g, look, Math.PI / 2); head(g, look, Math.PI / 2); });
  const api = { HATS, CLOTHES, INK, lookName, villager, bubble, pigeon, icon, sign, star, portrait, sharp, dot, at, fill, line, both, P };
  (root.Crowd = root.Crowd || {}).art = api;
})(window);
