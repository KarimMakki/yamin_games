/* How Snowball Fight looks: penguins in bobble hats, snowmen, clouds, the yard at dusk, parcels. Everything is drawn here, by hand, on a canvas.
   The yard is seen from above and a little from the front: a place (x, y) on the snow is drawn at (x, y * TILT), and what stands on it grows upwards from there. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, TILT = 0.74, CREAM = '#fff8ea', NAVY = '#2c3553', NAVY_LIGHT = '#46527a', ORANGE = '#f29a38', SNOW = '#fbfdff', SHADE = '#cfdff0', LINE = '#9db7d6';
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const ball = (g, x, y, r) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); };
  const oval = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); g.fill(); };
  /** A picture that is drawn once and stamped many times. (ox, oy) is where its own zero point lies. */
  const sprite = (w, h, ox, oy, scale, draw) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * scale)); c.height = Math.max(1, Math.ceil(h * scale)); const g = c.getContext('2d'); g.scale(scale, scale); g.translate(ox, oy); draw(g); return { c, w, h, ox, oy }; };
  const put = (g, s, x = 0, y = 0) => g.drawImage(s.c, x - s.ox, y - s.oy, s.w, s.h);
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /** One player's colors and symbol. */
  const look = (color) => { const { hex, symbol } = Cozy.COLORS[color]; return { hex, dark: mix(hex, '#1b1430', 0.32), light: mix(hex, '#ffffff', 0.5), ink: color === 'yellow' || color === 'pink' ? '#4a2c14' : '#ffffff', path: new Path2D(symbol) }; };

  /* ---------- the bobble hat and scarf everybody wears, so a snowman and a cloud are still somebody ---------- */
  const hat = (g, l, y, wide = 21, mark = true) => {
    g.fillStyle = l.hex; g.beginPath(); g.moveTo(-wide, y); g.bezierCurveTo(-wide, y - 30, wide, y - 30, wide, y); g.closePath(); g.fill();
    g.fillStyle = l.dark; g.globalAlpha = 0.25; g.beginPath(); g.moveTo(wide * 0.2, y); g.bezierCurveTo(wide * 0.5, y - 20, wide, y - 22, wide, y); g.fill(); g.globalAlpha = 1;
    g.fillStyle = l.light; g.beginPath(); g.roundRect(-wide - 2.5, y - 5, wide * 2 + 5, 10, 5); g.fill();
    g.fillStyle = CREAM; ball(g, 0, y - 25, 7.5); g.fillStyle = SHADE; ball(g, 2, y - 23, 3);
    if (mark) { g.save(); g.translate(-7.2, y - 20.5); g.scale(0.6, 0.6); g.fillStyle = l.ink; g.fill(l.path); g.restore(); }
  };
  const scarf = (g, l, y, wide, wave, side) => {
    g.fillStyle = l.hex; g.beginPath(); g.roundRect(-wide, y - 5, wide * 2, 10, 5); g.fill(); g.fillStyle = l.light; for (let x = -wide + 6; x < wide - 3; x += 11) g.fillRect(x, y - 5, 4, 10);
    g.save(); g.translate(side * (wide - 7), y + 3); g.rotate(side * (0.35 + wave * 0.5)); g.fillStyle = l.hex; g.beginPath(); g.roundRect(-4.5, 0, 9, 20, 3); g.fill(); g.fillStyle = l.light; g.fillRect(-4.5, 12, 9, 4); g.restore();
  };

  /**
   * A penguin, standing on (0, 0). p: face (where it looks, as on the snow), walk (running count for the feet), stride 0..1, warm 3..1, swing 0..1 (a throw),
   * blinking (eyes shut), cold 0..1 (in the blizzard), chill (slowed by a cloud), mood 'happy' 'ouch' '', clock.
   */
  const penguin = (g, l, p) => {
    const sx = Math.cos(p.face), front = Math.sin(p.face) > -0.3, turn = front ? sx : -sx, step = Math.sin(p.walk) * p.stride, shiver = p.warm === 1 || p.cold > 0.3 ? Math.sin(p.clock * 46) * 1.3 : 0, side = sx >= 0 ? 1 : -1;
    g.save(); g.translate(shiver, 0); g.rotate(step * 0.07);
    g.fillStyle = ORANGE; oval(g, -10, -3 - Math.max(0, step) * 6, 9, 5); oval(g, 10, -3 - Math.max(0, -step) * 6, 9, 5);
    const flipper = (s, lift) => { g.save(); g.translate(s * 23, -44); g.rotate(-s * (0.28 + lift)); g.fillStyle = NAVY; oval(g, 0, 13, 7.5, 17); g.restore(); };
    const throwing = p.swing > 0 ? Math.sin(p.swing * Math.PI) * 2.2 : 0; flipper(-side, 0.1 + Math.abs(step) * 0.25); if (!front) flipper(side, 0.1 + throwing);
    g.fillStyle = NAVY; g.beginPath(); g.ellipse(0, -35, 25, 32, 0, 0, TAU); g.fill();
    g.fillStyle = NAVY_LIGHT; g.beginPath(); g.ellipse(-9, -44, 9, 16, 0.3, 0, TAU); g.globalAlpha = 0.5; g.fill(); g.globalAlpha = 1;
    if (front) {
      g.fillStyle = CREAM; oval(g, turn * 7, -29, 17 - Math.abs(turn) * 3, 24); g.fillStyle = p.cold > 0.3 || p.chill ? '#cfe4f7' : CREAM; oval(g, turn * 9, -57, 16 - Math.abs(turn) * 2, 11);
      scarf(g, l, -45, 22, Math.sin(p.clock * 7) * 0.3 + p.stride * 0.5, -side);
      const ex = turn * 10, ey = -59; if (p.mood === 'ouch') { g.strokeStyle = NAVY; g.lineWidth = 2.4; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(ex + s * 7 - 3, ey - 3); g.lineTo(ex + s * 7 + 3, ey + 3); g.moveTo(ex + s * 7 + 3, ey - 3); g.lineTo(ex + s * 7 - 3, ey + 3); g.stroke(); } }
      else if (p.mood === 'happy' || p.blinking) { g.strokeStyle = NAVY; g.lineWidth = 2.4; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.arc(ex + s * 7, ey + 1, 3.2, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } }
      else { g.fillStyle = '#fff'; ball(g, ex - 7, ey, 4.6); ball(g, ex + 7, ey, 4.6); g.fillStyle = '#1d2238'; ball(g, ex - 7 + turn * 1.6, ey + 0.4, 2.5); ball(g, ex + 7 + turn * 1.6, ey + 0.4, 2.5); }
      g.fillStyle = '#f4a9b4'; g.globalAlpha = 0.75; ball(g, ex - 13, ey + 6, 3.2); ball(g, ex + 13, ey + 6, 3.2); g.globalAlpha = 1;
      g.fillStyle = ORANGE; g.beginPath(); g.moveTo(ex - 5, ey + 4); g.quadraticCurveTo(ex + turn * 9, ey + 2, ex + turn * 13, ey + 8); g.quadraticCurveTo(ex + turn * 4, ey + 12, ex - 5 + turn * 3, ey + 10); g.closePath(); g.fill();
    } else scarf(g, l, -45, 22, Math.sin(p.clock * 7) * 0.3 + p.stride * 0.5, side);
    hat(g, l, -64, 20, true);
    if (front) flipper(side, 0.1 + throwing);
    // the more hits, the more snow sticks
    g.fillStyle = SNOW; if (p.warm <= 2) { oval(g, -8, -86, 9, 5, -0.3); oval(g, 17, -50, 8, 5, 0.5); oval(g, -19, -49, 7, 4.5, -0.5); }
    if (p.warm <= 1) { g.fillStyle = SHADE; oval(g, 0, -10, 32, 17); g.fillStyle = SNOW; oval(g, 0, -14, 30, 17); oval(g, -15, -22, 12, 9); oval(g, 14, -24, 13, 9); oval(g, 5, -84, 12, 6, 0.2); }
    g.restore();
  };
  /** The same penguin, flat on its belly and very fast. at: the way it goes, on the screen. */
  const slider = (g, l, at, clock) => {
    g.save(); g.translate(0, -15); g.rotate(at); if (Math.cos(at) < 0) g.scale(1, -1);
    g.fillStyle = ORANGE; oval(g, -35, -7, 8, 4.5, 0.4); oval(g, -35, 7, 8, 4.5, -0.4); g.fillStyle = NAVY; oval(g, -6, -17, 14, 6, -0.5); oval(g, 0, 0, 34, 20); g.fillStyle = CREAM; oval(g, 4, 7, 26, 11);
    g.save(); g.translate(22, -3); g.rotate(Math.PI / 2 - 0.2); scarf(g, l, 9, 17, Math.sin(clock * 30) * 0.4, -1); hat(g, l, -3, 16, false); g.restore();
    g.fillStyle = '#fff'; ball(g, 33, -3, 4); g.fillStyle = '#1d2238'; ball(g, 34.5, -3, 2.2); g.fillStyle = ORANGE; g.beginPath(); g.moveTo(38, 2); g.lineTo(50, 6); g.lineTo(38, 10); g.closePath(); g.fill();
    g.restore();
  };
  /** What is left of a penguin that lost all its warmth. grow 0..1 lets it pop up. */
  const snowman = (g, l, grow = 1, clock = 0) => {
    const s = grow < 1 ? 1 + Math.sin(grow * Math.PI) * 0.25 : 1; g.save(); g.scale(grow < 1 ? 0.3 + grow * 0.7 : 1, (grow < 1 ? 0.3 + grow * 0.7 : 1) * s);
    g.fillStyle = SHADE; ball(g, 0, -22, 28); g.fillStyle = SNOW; ball(g, -2, -24, 26); g.fillStyle = SHADE; ball(g, 0, -57, 20); g.fillStyle = SNOW; ball(g, -1.5, -58.5, 18.5);
    g.strokeStyle = '#6b4a2f'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(-22, -34); g.lineTo(-40, -48 + Math.sin(clock * 2) * 2); g.moveTo(-34, -43); g.lineTo(-37, -53); g.moveTo(22, -34); g.lineTo(40, -50 - Math.sin(clock * 2) * 2); g.moveTo(34, -45); g.lineTo(41, -41); g.stroke();
    scarf(g, l, -42, 19, 0.2, 1); g.fillStyle = '#2b2a33'; ball(g, -7, -62, 2.6); ball(g, 7, -62, 2.6); ball(g, 0, -28, 2.4); ball(g, 0, -17, 2.4); g.fillStyle = ORANGE; g.beginPath(); g.moveTo(-1, -58); g.lineTo(13, -55); g.lineTo(-1, -52); g.closePath(); g.fill();
    hat(g, l, -72, 17, true); g.restore();
  };
  /** The player of a snowman floats on as a cloud. ready: it has snow to drop. */
  const cloud = (g, l, clock, ready, face) => {
    g.save(); g.translate(0, Math.sin(clock * 2.2) * 3);
    g.fillStyle = '#b9cde6'; oval(g, 0, 7, 40, 13); g.fillStyle = '#fff'; ball(g, -24, 0, 15); ball(g, 23, 1, 14); ball(g, -8, -9, 18); ball(g, 11, -8, 16); oval(g, 0, 4, 36, 11);
    if (ready) { g.fillStyle = SNOW; g.strokeStyle = LINE; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 21 + Math.sin(clock * 6) * 1.5, 7, 0, TAU); g.fill(); g.stroke(); }
    const ex = Math.cos(face) * 3; g.fillStyle = '#39425f'; ball(g, ex - 8, -3, 2.6); ball(g, ex + 8, -3, 2.6); g.strokeStyle = '#39425f'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.arc(ex, 1, 5, 0.25, Math.PI - 0.25); g.stroke(); g.fillStyle = '#f4a9b4'; g.globalAlpha = 0.7; ball(g, ex - 14, 2, 3); ball(g, ex + 14, 2, 3); g.globalAlpha = 1;
    g.save(); g.translate(3, -22); g.rotate(0.12); hat(g, l, 0, 15, true); g.restore(); g.restore();
  };

  /* ---------- things in the yard ---------- */
  /** A heap of snow to hide behind; it gets smaller with every hit. */
  const mound = (g, k, shake = 0) => {
    const s = (0.66 + 0.34 * Math.min(1, k.hp / 3)) * (1 + shake * 0.08), r = k.r * 1.12; g.save(); g.translate(k.x + Math.sin(shake * 40) * shake * 4, k.y * TILT); g.scale(s, s);
    g.fillStyle = 'rgba(96,128,170,.28)'; oval(g, 4, 4, r * 1.08, r * 0.42); g.fillStyle = SHADE; g.beginPath(); g.ellipse(0, 0, r, r * 0.5, 0, 0, Math.PI); g.bezierCurveTo(-r, -r * 1.35, r, -r * 1.35, r, 0); g.fill();
    g.fillStyle = SNOW; g.beginPath(); g.ellipse(-2, -3, r * 0.93, r * 0.42, 0, 0, Math.PI); g.bezierCurveTo(-r * 0.95, -r * 1.3, r * 0.8, -r * 1.3, r * 0.91, -3); g.fill();
    g.fillStyle = '#fff'; oval(g, -r * 0.3, -r * 0.62, r * 0.28, r * 0.12, -0.3);
    if (k.hp < 3) { g.strokeStyle = LINE; g.lineWidth = 2.2; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(r * 0.1, -r * 0.92); g.lineTo(r * 0.25, -r * 0.6); g.lineTo(r * 0.05, -r * 0.4); g.lineTo(r * 0.2, -r * 0.1); if (k.hp < 2) { g.moveTo(-r * 0.5, -r * 0.7); g.lineTo(-r * 0.35, -r * 0.4); g.lineTo(-r * 0.55, -r * 0.15); g.moveTo(r * 0.25, -r * 0.6); g.lineTo(r * 0.55, -r * 0.45); } g.stroke(); }
    g.restore();
  };
  const treeSprite = (scale) => sprite(150, 210, 75, 190, scale, (g) => {
    g.fillStyle = 'rgba(96,128,170,.3)'; oval(g, 6, 2, 46, 15); g.fillStyle = '#6b4a2f'; g.fillRect(-8, -30, 16, 32); g.fillStyle = '#4d3420'; g.fillRect(2, -30, 6, 32);
    [[58, -22, 62], [47, -66, 58], [35, -108, 52]].forEach(([wide, y, tall], i) => {
      g.fillStyle = '#2f6b55'; g.beginPath(); g.moveTo(0, y - tall); g.quadraticCurveTo(wide * 0.5, y - tall * 0.3, wide, y); g.quadraticCurveTo(0, y + 12, -wide, y); g.quadraticCurveTo(-wide * 0.5, y - tall * 0.3, 0, y - tall); g.fill();
      g.fillStyle = '#255646'; g.beginPath(); g.moveTo(0, y - tall); g.quadraticCurveTo(wide * 0.5, y - tall * 0.3, wide, y); g.quadraticCurveTo(wide * 0.4, y + 7, wide * 0.1, y + 5); g.closePath(); g.fill();
      g.fillStyle = SNOW; g.beginPath(); g.moveTo(0, y - tall - 2); g.quadraticCurveTo(wide * 0.36, y - tall * 0.46, wide * 0.62, y - tall * 0.3); g.quadraticCurveTo(wide * 0.3, y - tall * 0.34, wide * 0.16, y - tall * 0.2); g.quadraticCurveTo(0, y - tall * 0.36, -wide * 0.2, y - tall * 0.2); g.quadraticCurveTo(-wide * 0.3, y - tall * 0.36, -wide * 0.6, y - tall * 0.28); g.quadraticCurveTo(-wide * 0.36, y - tall * 0.46, 0, y - tall - 2); g.fill();
      if (i < 2) { g.fillStyle = SNOW; oval(g, -wide * 0.62, y - 3, 9, 4, 0.2); oval(g, wide * 0.5, y - 2, 10, 4, -0.2); }
    });
  });

  /* ---------- parcels ---------- */
  const GIFT = { triple: '#2f72b3', giant: '#7f4fa5', rapid: '#e8642f', bouncy: '#2fb0ab', shield: '#4f97cf', cocoa: '#cf4030' };
  /** What a parcel holds, about 30 wide, around (0, 0). */
  const icon = (g, type) => {
    g.lineCap = 'round'; g.lineJoin = 'round'; const snow = (x, y, r) => { g.fillStyle = '#fff'; g.strokeStyle = '#7fa3cc'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); };
    if (type === 'triple') { snow(-7, 6, 6.5); snow(7, 6, 6.5); snow(0, -6, 6.5); }
    else if (type === 'giant') { snow(0, 0, 13); g.strokeStyle = '#b9cfe8'; g.lineWidth = 2.4; g.beginPath(); g.arc(-1, 1, 7, 3.6, 5.6); g.stroke(); g.beginPath(); g.arc(2, 3, 9, 0.3, 1.6); g.stroke(); }
    else if (type === 'rapid') { g.fillStyle = '#ffd24a'; g.strokeStyle = '#8a5a12'; g.lineWidth = 2; g.beginPath(); g.moveTo(3, -15); g.lineTo(-9, 2); g.lineTo(-1, 2); g.lineTo(-4, 15); g.lineTo(9, -3); g.lineTo(1, -3); g.closePath(); g.fill(); g.stroke(); }
    else if (type === 'bouncy') { g.strokeStyle = '#1e7f7b'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(-9, 13); for (let i = 0; i < 4; i++) g.lineTo(i % 2 ? -9 : 9, 8 - i * 5); g.stroke(); snow(0, -10, 6); }
    else if (type === 'shield') { g.fillStyle = '#8a5a32'; g.beginPath(); g.roundRect(-10, 8, 20, 7, 3); g.fill(); g.fillStyle = 'rgba(190,226,255,.75)'; g.strokeStyle = '#3f7fb8'; g.lineWidth = 2; g.beginPath(); g.arc(0, -2, 12.5, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#fff'; ball(g, -4, -6, 2.4); ball(g, 4, 1, 1.6); ball(g, -3, 3, 1.4); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(0, -2, 9, 3.5, 4.6); g.stroke(); }
    else if (type === 'cocoa') { g.strokeStyle = '#a8301f'; g.lineWidth = 3.4; g.beginPath(); g.arc(10, 3, 5.5, -1.3, 1.3); g.stroke(); g.fillStyle = '#cf4030'; g.beginPath(); g.roundRect(-11, -5, 21, 19, [3, 3, 8, 8]); g.fill(); g.fillStyle = '#6b3a22'; oval(g, -0.5, -5, 10, 3.2); g.fillStyle = '#fff'; ball(g, -3, -5.5, 2.4); ball(g, 2.5, -5, 2); g.strokeStyle = '#fff'; g.lineWidth = 2; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(-4, -10); g.quadraticCurveTo(-8, -14, -4, -18); g.moveTo(3, -10); g.quadraticCurveTo(7, -14, 3, -18); g.stroke(); g.globalAlpha = 1; }
  };
  /** A round badge with the parcel's picture: on the snow, and small beside a name. */
  const badge = (scale, type, r = 25) => sprite(r * 2 + 8, r * 2 + 8, r + 4, r + 4, scale, (g) => { g.fillStyle = 'rgba(40,50,90,.25)'; ball(g, 0, 3, r); g.fillStyle = GIFT[type]; ball(g, 0, 0, r); g.fillStyle = CREAM; ball(g, 0, 0, r - 4.5); g.save(); g.scale(r / 23, r / 23); icon(g, type); g.restore(); });
  /** A parcel coming down on its little parachute. h: how high it still is. */
  const parcel = (g, type, h, clock) => {
    g.save(); g.translate(Math.sin(clock * 3) * Math.min(8, h * 0.05), -h - 16); g.strokeStyle = '#8b7a66'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-22, -40); g.lineTo(-8, -10); g.moveTo(22, -40); g.lineTo(8, -10); g.moveTo(0, -46); g.lineTo(0, -10); g.stroke();
    g.fillStyle = GIFT[type]; g.beginPath(); g.moveTo(-26, -40); g.bezierCurveTo(-24, -70, 24, -70, 26, -40); g.quadraticCurveTo(13, -46, 0, -40); g.quadraticCurveTo(-13, -46, -26, -40); g.fill(); g.fillStyle = CREAM; g.beginPath(); g.moveTo(-9, -42); g.bezierCurveTo(-9, -62, 9, -62, 9, -42); g.quadraticCurveTo(0, -45, -9, -42); g.fill();
    g.fillStyle = CREAM; g.beginPath(); g.roundRect(-13, -12, 26, 24, 4); g.fill(); g.fillStyle = GIFT[type]; g.fillRect(-3, -12, 6, 24); g.fillRect(-13, -3, 26, 6); g.restore();
  };

  /* ---------- the evening around the yard, and the yard itself ---------- */
  /** Sky, far hills, pines and a cabin with a light on. One picture as large as the screen. (px, py) is the middle of the yard, k the size of a unit. */
  const backdrop = (W, H, px, py, k) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), far = py - 372 * k, sky = g.createLinearGradient(0, 0, 0, far + 20 * k); sky.addColorStop(0, '#27315c'); sky.addColorStop(0.55, '#55508c'); sky.addColorStop(0.85, '#c9799a'); sky.addColorStop(1, '#f7c08e'); g.fillStyle = sky; g.fillRect(0, 0, W, far + 20 * k);
    g.save(); g.translate(px, py); g.scale(k, k); const wide = W / k / 2 + 20;
    for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(255,250,232,${0.35 + hash(i) * 0.6})`; ball(g, (hash(i + 50) * 2 - 1) * wide, -372 - 30 - hash(i + 9) * 380, 1 + hash(i + 3) * 1.6); }
    g.fillStyle = '#fff3d0'; ball(g, wide * 0.62, -420, 20); g.fillStyle = 'rgba(255,243,208,.16)'; ball(g, wide * 0.62, -420, 46);
    g.fillStyle = '#a9b6d9'; g.beginPath(); g.moveTo(-wide, -360); for (let x = -wide; x <= wide; x += 40) g.lineTo(x, -372 - 26 - Math.sin(x * 0.006 + 1) * 22 - Math.sin(x * 0.017) * 9); g.lineTo(wide, -360); g.fill();
    const snow = g.createLinearGradient(0, -380, 0, 460); snow.addColorStop(0, '#d5e2f3'); snow.addColorStop(0.35, '#e9f1fa'); snow.addColorStop(1, '#f6fafe'); g.fillStyle = snow; g.fillRect(-wide, -374, wide * 2, 374 + (H - py) / k + 10);
    const pine = (x, y, s, dark) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = dark; g.beginPath(); g.moveTo(0, -92); g.lineTo(26, -30); g.lineTo(13, -32); g.lineTo(34, 4); g.lineTo(-34, 4); g.lineTo(-13, -32); g.lineTo(-26, -30); g.closePath(); g.fill(); g.fillStyle = '#eef4fb'; g.beginPath(); g.moveTo(0, -94); g.lineTo(13, -62); g.lineTo(4, -66); g.lineTo(-3, -58); g.lineTo(-12, -63); g.closePath(); g.fill(); g.restore(); };
    for (let i = 0; i < 26; i++) { const x = -wide + (i + hash(i) * 0.7) * (wide * 2 / 25); if (Math.abs(x + 706) < 110) continue; pine(x, -364 + hash(i + 7) * 14, 0.7 + hash(i + 20) * 0.75, i % 3 ? '#3f6a6b' : '#345a62'); }
    // the cabin: somebody is keeping the cocoa warm
    g.save(); g.translate(-706, -362); g.fillStyle = '#7a4a2e'; g.fillRect(-62, -58, 124, 62); g.fillStyle = '#5f3823'; for (let y = -48; y < 0; y += 13) g.fillRect(-62, y, 124, 2.5); g.fillStyle = '#6b3f27'; g.fillRect(26, -104, 18, 40);
    g.fillStyle = '#eef4fb'; g.beginPath(); g.moveTo(-78, -54); g.lineTo(0, -102); g.lineTo(78, -54); g.lineTo(70, -46); g.lineTo(0, -88); g.lineTo(-70, -46); g.closePath(); g.fill(); g.fillStyle = '#eef4fb'; g.beginPath(); g.roundRect(22, -110, 26, 9, 4); g.fill();
    const glow = g.createRadialGradient(-22, -26, 4, -22, -26, 70); glow.addColorStop(0, 'rgba(255,214,120,.55)'); glow.addColorStop(1, 'rgba(255,214,120,0)'); g.fillStyle = glow; g.fillRect(-100, -100, 160, 150);
    g.fillStyle = '#ffd87a'; g.fillRect(-38, -40, 32, 28); g.strokeStyle = '#5f3823'; g.lineWidth = 3; g.strokeRect(-38, -40, 32, 28); g.beginPath(); g.moveTo(-22, -40); g.lineTo(-22, -12); g.moveTo(-38, -26); g.lineTo(-6, -26); g.stroke(); g.fillStyle = '#4d2e1c'; g.fillRect(16, -36, 24, 40); g.fillStyle = '#ffd87a'; ball(g, 35, -14, 2.2); g.restore();
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(150,178,214,${0.08 + hash(i + 80) * 0.1})`; oval(g, (hash(i + 31) * 2 - 1) * wide, -330 + hash(i + 62) * 800, 30 + hash(i) * 70, 5 + hash(i + 5) * 8); }
    g.restore(); return c;
  };
  const corner = 46, pad = 14;
  /** The snow of the yard with its fence at the back, and the fence at the front as a second picture that goes over the penguins. */
  const yard = (w, scale) => {
    const { a, b } = w, top = -b * TILT, tall = b * 2 * TILT, box = [a * 2 + 150, tall + 250, a + 75, b * TILT + 140];
    const post = (g, x, y, s = 1) => { g.fillStyle = '#5b3a24'; g.fillRect(x - 5 * s, y - 34 * s, 10 * s, 36 * s); g.fillStyle = '#8a5a36'; g.fillRect(x - 5 * s, y - 34 * s, 6 * s, 36 * s); g.fillStyle = SNOW; g.beginPath(); g.roundRect(x - 7 * s, y - 39 * s, 14 * s, 8 * s, 4 * s); g.fill(); };
    const rail = (g, x1, y1, x2, y2) => { for (const [dy, c, wide] of [[-24, '#8a5a36', 6], [-11, '#7a4d2e', 6]]) { g.strokeStyle = c; g.lineWidth = wide; g.beginPath(); g.moveTo(x1, y1 + dy); g.lineTo(x2, y2 + dy); g.stroke(); } };
    const ground = sprite(...box, scale, (g) => {
      const x0 = -a - pad, y0 = top - pad * TILT, wide = (a + pad) * 2, high = tall + pad * 2 * TILT; g.fillStyle = 'rgba(120,150,195,.22)'; g.beginPath(); g.roundRect(x0 - 6, y0 - 2, wide + 12, high + 12, corner); g.fill();
      const snow = g.createLinearGradient(0, y0, 0, y0 + high); snow.addColorStop(0, '#f1f6fc'); snow.addColorStop(1, '#ffffff'); g.fillStyle = snow; g.beginPath(); g.roundRect(x0, y0, wide, high, corner); g.fill(); g.save(); g.clip();
      for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(170,196,228,${0.1 + hash(i + w.a) * 0.12})`; oval(g, (hash(i * 3 + 1) * 2 - 1) * a, (hash(i * 7 + 2) * 2 - 1) * b * TILT, 16 + hash(i) * 46, 3 + hash(i + 11) * 6); }
      for (let i = 0; i < 90; i++) { g.fillStyle = '#fff'; ball(g, (hash(i * 5 + 4) * 2 - 1) * a, (hash(i * 9 + 6) * 2 - 1) * b * TILT, 1.4 + hash(i + 40) * 1.4); }
      if (w.ice) { const { x, y, rx, ry } = w.ice; g.fillStyle = '#c4dbf0'; oval(g, x, y * TILT + 4, rx + 12, (ry + 12) * TILT); const ice = g.createLinearGradient(0, (y - ry) * TILT, 0, (y + ry) * TILT); ice.addColorStop(0, '#a9d3ec'); ice.addColorStop(1, '#d3ecf8'); g.fillStyle = ice; oval(g, x, y * TILT, rx, ry * TILT); g.save(); g.beginPath(); g.ellipse(x, y * TILT, rx, ry * TILT, 0, 0, TAU); g.clip(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const sx = x + (hash(i + 70) * 2 - 1) * rx * 0.85, sy = (y + (hash(i + 90) * 2 - 1) * ry * 0.8) * TILT, long = 26 + hash(i + 3) * 70; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + long, sy - long * 0.45); g.stroke(); } g.restore(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.ellipse(x, y * TILT, rx, ry * TILT, 0, 0, TAU); g.stroke(); }
      g.restore();
      // the back of the fence, with lights on it
      const yb = top - pad * TILT + 4; rail(g, -a - pad + 20, yb, a + pad - 20, yb); for (let x = -a - pad + 24; x <= a + pad - 20; x += (a * 2 + pad * 2 - 44) / Math.round(a / 42)) post(g, x, yb);
      for (const s of [-1, 1]) { const x = s * (a + pad - 4); rail(g, x, yb + 12, x, top + tall + 2); for (let i = 1; i < 5; i++) post(g, x, yb + (tall * i) / 5, 1); }
      const bulbs = ['#cf4030', '#eeae25', '#3f8f4f', '#2f72b3', '#e97fa9', '#2fb0ab'], n = Math.round(a / 21); g.strokeStyle = '#3a2a22'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i <= n; i++) { const x = -a + (i / n) * a * 2, y = yb - 30 + Math.sin((i / n) * Math.PI * Math.round(a / 42)) ** 2 * 9; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      for (let i = 0; i <= n; i++) { const x = -a + (i / n) * a * 2, y = yb - 26 + Math.sin((i / n) * Math.PI * Math.round(a / 42)) ** 2 * 9, c = bulbs[i % bulbs.length]; g.fillStyle = c; g.globalAlpha = 0.25; ball(g, x, y, 9); g.globalAlpha = 1; ball(g, x, y, 3.6); }
    });
    const front = sprite(...box, scale, (g) => { const yf = top + tall + pad * TILT + 2; rail(g, -a - pad + 20, yf, a + pad - 20, yf); for (let x = -a - pad + 24; x <= a + pad - 20; x += (a * 2 + pad * 2 - 44) / Math.round(a / 42)) post(g, x, yf); g.fillStyle = SNOW; for (let i = 0; i < 14; i++) oval(g, (hash(i + 14) * 2 - 1) * a, yf + 3, 30 + hash(i) * 30, 6); });
    return { ground, front, box };
  };

  window.SnowArt = { TILT, CREAM, NAVY, SNOW, SHADE, LINE, GIFT, mix, ball, oval, sprite, put, hash, look, hat, penguin, slider, snowman, cloud, mound, treeSprite, icon, badge, parcel, backdrop, yard };
})();
