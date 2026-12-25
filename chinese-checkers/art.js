/* Chinese Checkers: how things look and sound. Glass marbles are shaded pixel by pixel once, then used as pictures. */
(function () {
  'use strict';
  const { HOLES, POINTS, NEXT } = StarRules;
  const VIEW = { x: -7.05, y: -8.05, w: 14.1, h: 16.3 }; // in hole-to-hole distances

  /* ---------- glass marbles ---------- */
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  /** deep: the glass at the rim. mark: the symbol inside. bands: ribbons in the glass, different for every color. */
  const GLASS = {
    red: { deep: '#6f1010', lit: '#ff7a5c', mark: '#fff3e2', bands: 2 }, yellow: { deep: '#a35f05', lit: '#ffe07a', mark: '#6b3a06', bands: 5 },
    green: { deep: '#124524', lit: '#8fdc85', mark: '#f7ffe6', bands: 3 }, blue: { deep: '#0f3568', lit: '#84c8f7', mark: '#f2faff', bands: 4 },
    purple: { deep: '#3f1c62', lit: '#cf9cf0', mark: '#fff0ff', bands: 6 }, charcoal: { deep: '#151214', lit: '#978b8d', mark: '#ffe9c4', bands: 1 },
  };
  const marble = (color, size = 168) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d', { willReadFrequently: true }), look = GLASS[color], base = rgb(Cozy.COLORS[color].hex), deep = rgb(look.deep), lit = rgb(look.lit), mark = rgb(look.mark);
    // the symbol, drawn flat first and then seen through the glass
    g.fillStyle = '#fff'; g.save(); g.translate(size / 2, size / 2); g.scale(size / 47, size / 47); g.translate(-12, -12); g.fill(new Path2D(Cozy.COLORS[color].symbol)); g.restore();
    const flat = g.getImageData(0, 0, size, size).data, out = g.createImageData(size, size), R = size / 2;
    for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
      const x = (px + 0.5) / R - 1, y = (py + 0.5) / R - 1, r = Math.hypot(x, y); if (r > 1) continue;
      const z = Math.sqrt(1 - r * r), rim = 1 - z;
      // light comes from the top left, gathers at the bottom right
      const glow = clamp((x * 0.5 + y * 0.75) * 0.8 + 0.25) * smooth(1, 0.55, r), shade = clamp(0.62 - x * 0.22 - y * 0.3 + z * 0.25);
      let col = mix(deep, base, smooth(0.05, 0.75, z * 0.75 + shade * 0.35)); col = mix(col, lit, glow * 0.75);
      const angle = Math.atan2(y, x) + r * 2.1, ribbon = smooth(0.55, 1, Math.sin(angle * look.bands)) * smooth(0.25, 0.6, r) * smooth(0.98, 0.7, r); col = mix(col, lit, ribbon * 0.42);
      const bend = 0.78 + 0.22 * r * r, sx = Math.round((x * bend + 1) * R - 0.5), sy = Math.round((y * bend + 1) * R - 0.5), inlay = flat[(sy * size + sx) * 4 + 3] / 255; col = mix(col, mark, inlay * (0.93 - rim * 0.3));
      const shine = Math.exp(-(((x + 0.34) * 1.1 + (y + 0.5) * 0.45) ** 2 * 11 + ((y + 0.52) * 1.1 - (x + 0.34) * 0.45) ** 2 * 42)), dot = Math.exp(-((x - 0.5) ** 2 + (y - 0.56) ** 2) * 90) * 0.4, edge = smooth(0.86, 0.97, r) * clamp(x * 0.6 + y * 0.7) * 0.45;
      col = mix(col, [1, 1, 1], clamp(shine * 0.92 + dot + edge));
      const i = (py * size + px) * 4; out.data[i] = col[0] * 255; out.data[i + 1] = col[1] * 255; out.data[i + 2] = col[2] * 255; out.data[i + 3] = 255 * clamp((1 - r) * R);
    }
    g.putImageData(out, 0, 0); return c.toDataURL();
  };
  const cache = {}, picture = (color) => (cache[color] = cache[color] || marble(color));

  /* ---------- the board ---------- */
  const S3 = Math.sqrt(3), n = (v) => +v.toFixed(3);
  const triangle = (tipY, d) => { const s = Math.sign(tipY); return `M0 ${n(tipY + s * 2 * d)}L${n(s * -(6 + d * S3))} ${n(-tipY / 2 - s * d)}L${n(s * (6 + d * S3))} ${n(-tipY / 2 - s * d)}Z`; };
  const star = (d) => triangle(-4 * S3, d) + triangle(4 * S3, d);
  /** The three corner holes of a point, tip first, moved outwards by d. */
  const corners = (p, d) => {
    const l = POINTS[p].map((h) => HOLES[h]), cx = l.reduce((a, h) => a + h.x, 0) / 10, cy = l.reduce((a, h) => a + h.y, 0) / 10;
    return l.slice().sort((a, b) => Math.hypot(b.x - cx, b.y - cy) - Math.hypot(a.x - cx, a.y - cy)).slice(0, 3).map((h) => { const k = 1 + d / Math.hypot(h.x - cx, h.y - cy); return [cx + (h.x - cx) * k, cy + (h.y - cy) * k]; }).sort((a, b) => Math.hypot(...b) - Math.hypot(...a));
  };
  const tri = (p, d) => 'M' + corners(p, d).map((c) => c.map(n).join(' ')).join('L') + 'Z';
  /** A point's outline with rounded corners, between the marbles and the rim. */
  const edge = (p) => {
    const c = corners(p, 0.95), to = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return `${n(a[0] + ((b[0] - a[0]) * 0.75) / l)} ${n(a[1] + ((b[1] - a[1]) * 0.75) / l)}`; };
    return c.map((k, i) => `${i ? 'L' : 'M'}${to(k, c[(i + 2) % 3])}Q${n(k[0])} ${n(k[1])} ${to(k, c[(i + 1) % 3])}`).join('') + 'Z';
  };
  const plate = () => {
    const grain = getComputedStyle(document.documentElement).getPropertyValue('--grain').trim().replace(/^url\(["']?|["']?\)$/g, '').replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    const pattern = (id, turn, w = 15) => `<pattern id="${id}" width="${w}" height="${w / 2}" patternUnits="userSpaceOnUse" patternTransform="rotate(${turn})"><image href="${grain}" width="${w}" height="${w / 2}" preserveAspectRatio="none"/></pattern>`;
    const lines = new Set(); HOLES.forEach((h, i) => { for (let d = 0; d < 3; d++) { const k = NEXT[i][d]; if (k >= 0) lines.add(`M${n(h.x)} ${n(h.y)}L${n(HOLES[k].x)} ${n(HOLES[k].y)}`); } });
    return `<defs>${pattern('g0', 0)}${pattern('g1', 60, 11)}${pattern('g2', 120, 11)}${pattern('g3', 90, 11)}
      <radialGradient id="hole" cx=".5" cy=".62" r=".62"><stop offset="0" stop-color="#8a5630"/><stop offset=".55" stop-color="#5b331b"/><stop offset="1" stop-color="#2e170c"/></radialGradient>
      <linearGradient id="face" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#fbe5bd"/><stop offset="1" stop-color="#dfb478"/></linearGradient>
      <linearGradient id="rim" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#8d5735"/><stop offset="1" stop-color="#5a3320"/></linearGradient></defs>
      <g stroke-linejoin="round"><path d="${star(0.2)}" transform="translate(0 .2)" fill="#28150d" stroke="#28150d" stroke-width="1.32"/>
      <path d="${star(0.2)}" fill="url(#rim)" stroke="#6f4227" stroke-width="1.32"/><path d="${star(0.2)}" fill="url(#g0)" stroke="url(#g0)" stroke-width="1.32" opacity=".8"/>
      <path d="${star(0.2)}" fill="#3d2216" stroke="#3d2216" stroke-width=".78"/><path d="${star(0.2)}" fill="#efcd97" stroke="#efcd97" stroke-width=".66"/><path d="${star(0.2)}" fill="url(#face)"/><path d="${star(0.2)}" fill="url(#g0)" stroke="url(#g0)" stroke-width=".66" opacity=".62"/>
      ${POINTS.map((_, p) => `<g class="inlay" data-p="${p}"><path d="${tri(p, 0.42)}" fill="currentColor" stroke="currentColor" stroke-width=".5"/><path d="${tri(p, 0.42)}" fill="url(#g${1 + (p % 3)})" stroke="url(#g${1 + (p % 3)})" stroke-width=".5" opacity=".75"/><path d="${tri(p, 0.6)}" fill="none" stroke="#fff0c9" stroke-opacity=".5" stroke-width=".05"/></g>`).join('')}</g>
      <path d="${[...lines].join('')}" stroke="#5b331b" stroke-opacity=".34" stroke-width=".05"/>
      ${HOLES.map((h) => `<circle cx="${n(h.x)}" cy="${n(h.y + 0.035)}" r=".345" fill="#fff0cf" opacity=".6"/><circle cx="${n(h.x)}" cy="${n(h.y)}" r=".33" fill="url(#hole)"/>`).join('')}`;
  };

  /* ---------- sound: soft glass notes that climb with every hop ---------- */
  let ctx, out;
  const audio = () => {
    if (!Cozy.settings.sound) return null;
    try {
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0.42; out.connect(ctx.destination); }
      if (ctx.state === 'suspended') ctx.resume(); return ctx.state === 'running' ? ctx : null;
    } catch { return null; }
  };
  addEventListener('pointerdown', audio, { capture: true }); addEventListener('keydown', audio, { capture: true });
  const tone = (f, at, len, vol, type = 'sine') => {
    const c = audio(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.03);
  };
  const SCALE = [0, 2, 4, 7, 9], pitch = (i) => 392 * 2 ** ((SCALE[i % 5] + 12 * Math.floor(Math.min(i, 14) / 5)) / 12);
  const glass = (f, at = 0, vol = 0.3) => { tone(f, at, 0.55, vol); tone(f * 2.76, at, 0.16, vol * 0.22); tone(180, at, 0.05, vol * 0.6, 'triangle'); };
  const sound = {
    /** Hop number i of a chain, from 0. Later hops ring a little fuller. */
    hop(i) { glass(pitch(i)); if (i >= 3) tone(pitch(i) * 1.5, 0.03, 0.5, 0.08); if (i >= 5) tone(pitch(i) * 2, 0.06, 0.6, 0.07); },
    lift() { tone(520, 0, 0.12, 0.09); }, peek(i) { tone(pitch(Math.min(i, 9)), 0, 0.1, 0.06); },
    chain(k) { for (let i = 0; i < Math.min(4 + k, 10); i++) glass(pitch(i + 3), 0.05 + i * 0.065, 0.13); },
    home(k) { glass(pitch(k % 5), 0, 0.24); glass(pitch((k % 5) + 2), 0.12, 0.24); glass(pitch((k % 5) + 4), 0.24, 0.26); },
  };
  window.StarArt = { VIEW, picture, plate, tri, edge, sound };
})();
