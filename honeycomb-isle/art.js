/* Honeycomb Isle, all artwork, drawn as SVG text. One hexagon side = 100 units; every sprite stands on its own (0,0). */
(function () {
  'use strict';
  const { hexes: H, verts: V, edges: E, harbors: PIERS } = IsleRules.map, S = 100, n1 = (x) => Math.round(x * 10) / 10;
  const at = (x, y, body, k = 1, flip = 1) => `<g transform="translate(${n1(x)} ${n1(y)}) scale(${n1(k * 10 * flip) / 10} ${n1(k * 10) / 10})">${body}</g>`;
  const hex = (r) => Array.from({ length: 6 }, (_, i) => { const a = ((60 * i - 90) * Math.PI) / 180; return [r * Math.cos(a), r * Math.sin(a)]; });
  /** A hexagon with softly rounded corners. */
  const cell = (r, round = r * 0.14) => {
    const p = hex(r); let d = '';
    p.forEach(([x, y], i) => { const [ax, ay] = p[(i + 5) % 6], [bx, by] = p[(i + 1) % 6], k = round / r; d += `${i ? 'L' : 'M'}${n1(x + (ax - x) * k)} ${n1(y + (ay - y) * k)}Q${n1(x)} ${n1(y)} ${n1(x + (bx - x) * k)} ${n1(y + (by - y) * k)}`; });
    return d + 'Z';
  };
  const shade = (hexa, k) => { const to = k > 0 ? 255 : 0; return 'rgb(' + [1, 3, 5].map((i) => { const v = parseInt(hexa.slice(i, i + 2), 16); return Math.round(v + (to - v) * Math.abs(k)); }).join() + ')'; };

  /* ---------- what grows on the island ---------- */
  const shadow = (rx, ry = rx * 0.34) => `<ellipse rx="${rx}" ry="${ry}" fill="#1c2a1a" opacity=".22"/>`;
  const pine = (c = '#2f6b45', d = '#22543a') => `${shadow(12)}<path d="M-2.5 0h5v-8h-5z" fill="#6b4328"/><path d="M0-44l15 21H7l10 17h-34l10-17h-8z" fill="${c}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/><path d="M0-44l15 21H7l10 17H0z" fill="${d}" stroke="${d}" stroke-width="2" stroke-linejoin="round"/>`;
  const tree = (c = '#5d9c4a', d = '#477f3d') => `${shadow(13)}<path d="M-3 0h6v-14h-6z" fill="#7a4d2d"/><path d="M0-42a14 14 0 0 1 13 9a12 12 0 0 1-3 22h-20a12 12 0 0 1-3-22A14 14 0 0 1 0-42z" fill="${d}"/><path d="M-2-42a13 13 0 0 1 11 9a10 10 0 0 1-6 18h-12a11 11 0 0 1-4-18A14 14 0 0 1-2-42z" fill="${c}"/><circle cx="-6" cy="-31" r="3" fill="#fff" opacity=".18"/>`;
  const sheep = `<g>${shadow(17)}<path d="M-8-3v-8M-3-2v-8M5-2v-8M10-3v-8" stroke="#4a3a3c" stroke-width="3.4" stroke-linecap="round"/><path d="M-13-10a7 7 0 0 1 1-11a8 8 0 0 1 11-6a9 9 0 0 1 13 3a8 8 0 0 1 3 13a7 7 0 0 1-9 5a10 10 0 0 1-12 0a6 6 0 0 1-7-4z" fill="#fffaf0"/><path d="M-13-10a7 7 0 0 0 7 4a10 10 0 0 0 12 0a7 7 0 0 0 9-5a30 12 0 0 1-28 1z" fill="#dfd6c4"/><ellipse cx="-14" cy="-18" rx="6.2" ry="7" fill="#4a3a3c" transform="rotate(16 -14 -18)"/><path d="M-9-24l5 1l-4 4z" fill="#4a3a3c"/><circle cx="-16" cy="-20" r="1.5" fill="#fff"/><circle cx="-12" cy="-26" r="4" fill="#fffaf0"/></g>`;
  const wheat = `<path d="M0 0V-22" stroke="#c98d1f" stroke-width="2.4" stroke-linecap="round"/><path d="M0-36c4 4 4 7 0 11c-4-4-4-7 0-11zM0-27c5-1 7 1 7 6c-5 1-7-1-7-6zM0-27c-5-1-7 1-7 6c5 1 7-1 7-6zM0-20c5-1 7 1 7 6c-5 1-7-1-7-6zM0-20c-5-1-7 1-7 6c5 1 7-1 7-6z" fill="#fbd968" stroke="#c98d1f" stroke-width="1.2" stroke-linejoin="round"/>`;
  const bale = `${shadow(16)}<rect x="-15" y="-19" width="30" height="19" rx="9" fill="#d99e33"/><circle cx="-6" cy="-9.5" r="9.5" fill="#f7cf66" stroke="#c98d1f" stroke-width="1.6"/><path d="M-6-14a4.500 4.500 0 1 1-4 6" fill="none" stroke="#c98d1f" stroke-width="1.8" stroke-linecap="round"/>`;
  const mill = `${shadow(17)}<path d="M-13 0l4-38h18l4 38z" fill="#fff1d6"/><path d="M2 0v-38h7l4 38z" fill="#e5cfa6"/><path d="M-12-37a12 13 0 0 1 24 0z" fill="#b5533a"/><path d="M-4 0v-9a4 4 0 0 1 8 0v9z" fill="#7a4d2d"/>`;
  const sails = `${[20, 110, 200, 290].map((a) => `<g transform="rotate(${a})"><path d="M0 0V-29" stroke="#7a4d2d" stroke-width="2.4"/><path d="M1-9h8v-19h-8z" fill="#fffaf0" stroke="#a97f4c" stroke-width="1.2"/></g>`).join('')}<circle r="3" fill="#7a4d2d"/>`;
  const hive = `${shadow(14)}<path d="M-12 0c-4-9-1-26 12-29c13 3 16 20 12 29z" fill="#f4b53f"/><path d="M3-28c11 5 13 20 9 28h-8c4-9 4-20-1-28z" fill="#d18f26"/><path d="M-12-7h24M-12-14h24M-9-21h18" stroke="#b9741a" stroke-width="1.8" stroke-linecap="round"/><path d="M-4 0v-3a4 4 0 0 1 8 0v3z" fill="#4a2a18"/>`;
  const bee = `<ellipse cx="-1" cy="-5" rx="3" ry="4.500" fill="#fff" opacity=".85" transform="rotate(-20)"/><ellipse rx="6" ry="4" fill="#f4b53f"/><path d="M-1-4v8M2-3.500v7" stroke="#352018" stroke-width="1.7"/>`;
  const kiln = `${shadow(20)}<path d="M-18 0c0-20 6-30 18-30s18 10 18 30z" fill="#a84d30"/><path d="M4-29c9 3 14 12 14 29h-9c1-14-1-24-5-29z" fill="#873a24"/><path d="M-5-29h10v-12h-10z" fill="#873a24"/><path d="M-7 0v-7a7 7 0 0 1 14 0v7z" fill="#46190f"/><path d="M-4 0c-1-5 3-5 3-10c4 3 6 6 5 10z" fill="#f9b13c"/><path d="M-15-9h6M-12-17h6M9-10h6M6-19h6" stroke="#cf7a52" stroke-width="2" stroke-linecap="round"/>`;
  const bricks = [[-11, 0], [0, 0], [11, 0], [-5.5, -7], [5.5, -7], [0, -14]].map(([x, y]) => `<rect x="${x - 5.2}" y="${y - 6.500}" width="10.4" height="6.400" rx="1.4" fill="${(x + y) % 2 ? '#e08a5c' : '#d27445'}" stroke="#8d3f26" stroke-width="1"/>`).join('');
  const peak = (w, h, snow = true) => { const t = h * 0.36; return `<path d="M${-w} 0L${-w * 0.3} ${-h * 0.72}L0 ${-h}L${w * 0.36} ${-h * 0.66}L${w} 0z" fill="#a9b4bd" stroke="#a9b4bd" stroke-width="3" stroke-linejoin="round"/><path d="M0 ${-h}L${w * 0.36} ${-h * 0.66}L${w} 0H${w * 0.12}L${w * 0.2} ${-h * 0.45}L${-w * 0.04} ${-h * 0.62}z" fill="#76838f"/>${snow ? `<path d="M0 ${-h - 1}L${w * 0.36} ${-h + t}L${w * 0.18} ${-h + t * 0.8}L${w * 0.06} ${-h + t * 1.2}L${-w * 0.1} ${-h + t * 0.75}L${-w * 0.27} ${-h + t * 1.02}z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>` : ''}`; };
  const rock = `${shadow(12)}<path d="M-11 0l2-9l8-5l8 4l4 10z" fill="#98a4ae" stroke="#98a4ae" stroke-width="2" stroke-linejoin="round"/><path d="M-1-14l8 4l4 10H2z" fill="#6f7c88"/>`;
  const bare = `${shadow(12)}<path d="M0 0c1-12-1-20 0-34M0-14c6-3 9-8 10-15M0-20c-7-2-10-7-11-13M6-20c4 0 7-1 9-4M-6-25c-4 1-7 0-9-2" fill="none" stroke="#7a5638" stroke-width="3.400" stroke-linecap="round"/>`;
  const den = `<path d="M-30 4c-2-22 10-33 28-33s32 10 32 33z" fill="#c99a63"/><path d="M4-28c16 2 26 12 26 32H16c1-16-3-26-12-32z" fill="#ad7f4c"/><path d="M-13 4c-1-14 4-20 12-20s13 6 13 20z" fill="#4a2a18"/><path d="M-24-14l3 1M-16-23l3 2M18-16l4 1" stroke="#e6c08a" stroke-width="2.500" stroke-linecap="round"/>`;
  const flower = (c) => `<circle r="2.800" fill="${c}"/><circle r="1.100" fill="#fff6d8"/>`;
  const tuft = (c) => `<path d="M-4 0l-2-6M0 0v-8M4 0l2-6" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`;

  const LANDS = { // top color, light, edge
    forest: ['#6fa75a', '#86b96a', '#3f7345'], meadow: ['#b3d468', '#c8e283', '#82a842'], field: ['#f0c352', '#f8d778', '#c4902a'],
    pit: ['#d98a5f', '#e5a27a', '#a5553a'], mountain: ['#b9c0b6', '#cdd3c8', '#7f8a88'], waste: ['#e4c791', '#eed8ab', '#b9935a'],
  };
  /** Sprites for one hexagon, drawn back to front. The middle below stays free for the number. */
  const grow = (land, k, rnd, alive) => {
    // what moves by itself is not part of the still picture: it goes into `alive`, as { kind, x, y, k, flip, body, box }
    const live = (kind, x, y, body, size = 1, flip = 1, box = [-24, -46, 48, 50]) => alive.push({ kind, x, y, k: size, flip, body, box, delay: rnd() });
    const j = (n) => (rnd() - 0.5) * n, list = [], put = (x, y, body, size = 1, flip = 1) => list.push([y, at(x, y, body, size, flip)]), pick = (...a) => a[Math.floor(rnd() * a.length)];
    if (land === 'forest') {
      for (const [x, y] of [[-14, -46], [15, -48], [-42, -32], [42, -30], [-24, -24], [2, -26], [26, -20], [-60, -8], [60, -8], [-62, 24], [62, 26]]) rnd() < 0.62 ? put(x + j(6), y + j(5), pine(...pick(['#2f6b45', '#22543a'], ['#387a4c', '#286040'])), 0.92 + rnd() * 0.28) : put(x + j(6), y + j(5), tree(...pick(['#5d9c4a', '#477f3d'], ['#74ab4c', '#588d3f'])), 0.85 + rnd() * 0.25);
      for (const [x, y] of [[-46, 50], [48, 50]]) live('tree', x, y + 6, rnd() < 0.5 ? pine('#387a4c', '#286040') : tree('#74ab4c', '#588d3f'), 1);
      if (k % 3 === 0) put(-26, 72, `<path d="M-3 0h6v-7h-6z" fill="#fff1d6"/><path d="M-9-6a9 8 0 0 1 18 0z" fill="#cf4030"/><circle cx="-3" cy="-9" r="1.500" fill="#fff"/><circle cx="3" cy="-8" r="1.500" fill="#fff"/>`, 0.9);
    }
    if (land === 'meadow') {
      const flock = [-24, -34, 48, 38]; live('sheep', -34 + j(6), -18 + j(6), sheep, 1.12, 1, flock); live('sheep', 30 + j(6), -32 + j(5), sheep, 1, -1, flock);
      if (k % 2) { put(56, 6, hive, 0.95); live('bee', 40, -8, bee, 0.95, 1, [-9, -11, 18, 18]); live('bee', 68, -28, bee, 0.85, -1, [-9, -11, 18, 18]); live('sheep', -56, 32, sheep, 0.85, -1, flock); } else { live('sheep', 57, 20, sheep, 0.9, -1, flock); live('tree', -2, -56, tree('#8cbf56', '#6ea143'), 0.85); put(-60, 34, tree('#8cbf56', '#6ea143'), 0.8); }
      for (let i = 0; i < 12; i++) { const a = rnd() * 6.3, r = 40 + rnd() * 34; put(Math.cos(a) * r, Math.sin(a) * r * 0.95, rnd() < 0.55 ? flower(pick('#fff', '#f7a8b8', '#ffe27a')) : tuft('#86ad45')); }
    }
    if (land === 'field') {
      const big = k % 2 ? mill : null; if (big) { put(34, -14, big, 1.05); live('sails', 34, -52, sails, 1.05, 1, [-31, -31, 62, 62]); }
      for (const [x, y] of [[-40, -38], [-24, -46], [-8, -50], [8, -54], [-52, -18], [-36, -20], [-20, -22], [-4, -24], [12, -28], [-64, 6], [-49, 8], [62, 12], [50, 6], [-62, 32], [61, 36], [-48, 52], [46, 55]]) put(x + j(4), y + 6 + j(3), wheat, 0.95 + rnd() * 0.2);
      if (!big) { for (const [x, y] of [[26, -30], [42, -36], [30, -8]]) put(x + j(3), y, wheat, 1.05); put(48, -12, bale, 0.9); }
    }
    if (land === 'pit') {
      list.push([-99, `<path d="M-58-6c14-34 90-44 116-6c-24 24-92 26-116 6z" fill="#b9623f"/><path d="M-46-10c14-24 72-30 92-4c-20 16-74 18-92 4z" fill="#984a2f"/><path d="M-58-6c14-34 90-44 116-6" fill="none" stroke="#eeb08a" stroke-width="3" stroke-linecap="round"/>`]);
      put(k % 2 ? 22 : -22, -14, kiln, 1.05); put(k % 2 ? -26 : 26, -8, bricks, 1.1); put(-60, 34, bricks, 0.75); put(59, 32, rock.replace(/#98a4ae/g, '#d58a62').replace('#6f7c88', '#a5553a'), 0.9); put(48, 54, tuft('#a5553a')); put(-42, 56, tuft('#a5553a'));
    }
    if (land === 'mountain') {
      put(-34, -14, peak(30, 48)); put(32, -10, peak(33, 54)); put(0, -4, peak(38, 72)); put(-60, 28, rock, 1); put(60, 30, rock, 0.9, -1); put(44, 56, rock, 0.6); put(-44, 54, pine('#4c7f63', '#3a6650'), 0.6); put(-56, 4, pine('#4c7f63', '#3a6650'), 0.55);
    }
    if (land === 'waste') {
      put(6, -14, den, 1.15); put(-50, -8, bare, 1.15); put(56, 14, rock.replace(/#98a4ae/g, '#cbb08a').replace('#6f7c88', '#a4875f'), 1.1); put(-54, 40, rock.replace(/#98a4ae/g, '#cbb08a').replace('#6f7c88', '#a4875f'), 0.8); put(44, 52, tuft('#b28b4f')); put(-22, 64, tuft('#b28b4f')); put(20, 34, tuft('#b28b4f'));
    }
    return list.sort((a, b) => a[0] - b[0]).map((x) => x[1]).join('');
  };

  /* ---------- resources ---------- */
  const NAMES = ['wood', 'clay', 'wheat', 'wool', 'stone'], TINT = ['#4d8a4f', '#c8683f', '#e6ac2c', '#9cc653', '#7d8b99'];
  const ICONS = [
    '<path d="M4 9.500l12-4.500a4 4 0 0 1 3 7.500L7 17z" fill="#a9693a"/><ellipse cx="5.600" cy="13.200" rx="3.600" ry="4" fill="#f3cf96" stroke="#7a4624" stroke-width="1.200"/><ellipse cx="5.600" cy="13.200" rx="1.400" ry="1.700" fill="none" stroke="#b5773f" stroke-width="1"/><path d="M9 17.500l11.500-3.500a2.500 2.500 0 0 1 1 5L11 21.500a2.200 2.200 0 0 1-2-4z" fill="#8a5230"/>',
    '<path d="M2.500 13.500h9v6h-9zM12.500 13.500h9v6h-9z" fill="#c95d38" stroke="#7d3019" stroke-width="1.200" stroke-linejoin="round"/><path d="M7 6h10v6.500H7z" fill="#e58a5e" stroke="#7d3019" stroke-width="1.200" stroke-linejoin="round"/><path d="M8.800 8h4" stroke="#fbd0b4" stroke-width="1.300" stroke-linecap="round"/>',
    '<path d="M12 22V10" stroke="#a56a10" stroke-width="1.800" stroke-linecap="round"/><path d="M12 1.500c2.800 2.600 2.800 5 0 7.500c-2.800-2.500-2.800-4.900 0-7.500zM12.500 10.500c0-3.400 2-5 5.300-4.800c.2 3.400-2 5-5.300 4.800zM11.500 10.500c0-3.400-2-5-5.300-4.800c-.2 3.400 2 5 5.300 4.800zM12.500 16c0-3.400 2-5 5.300-4.800c.2 3.400-2 5-5.300 4.800zM11.500 16c0-3.400-2-5-5.300-4.800c-.2 3.400 2 5 5.300 4.800z" fill="#ffdf73" stroke="#a56a10" stroke-width="1" stroke-linejoin="round"/>',
    '<path d="M5 17.500a4.300 4.300 0 0 1-1-8a4.500 4.500 0 0 1 6-4.600a5 5 0 0 1 7.500 1.300a4.300 4.300 0 0 1 3 7a4 4 0 0 1-4.500 5a5 5 0 0 1-7 1a4 4 0 0 1-4-1.700z" fill="#fffaf0" stroke="#8f8672" stroke-width="1.100"/><path d="M8.500 12.500a2.600 2.600 0 1 1 3.500 2M14 9a2.400 2.400 0 1 1 1.500 4" fill="none" stroke="#c9bfa8" stroke-width="1.500" stroke-linecap="round"/>',
    '<path d="M2.500 18.500l2.500-8l6-5.500l6.500 2.500l4 7.500l-2 4.500z" fill="#c3ccd4" stroke="#4d5a66" stroke-width="1.200" stroke-linejoin="round"/><path d="M11 5l1.500 7l9 3l-2 4.500h-8.500l1.500-7.500z" fill="#8996a3"/><path d="M5 10.500l7.500 1.500l-1.500-7" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1"/>',
  ];
  const icon = (r) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[r]}</svg>`;
  const nest = (r, size) => `<g transform="translate(${-size / 2} ${-size / 2}) scale(${n1((size / 24) * 100) / 100})">${ICONS[r]}</g>`;

  /* ---------- pieces ---------- */
  const mark = (color, size, fill = '#fff') => `<path d="${Cozy.COLORS[color].symbol}" fill="${fill}" transform="scale(${size / 24}) translate(-12 -12)"/>`;
  const house = (color) => { const c = Cozy.COLORS[color].hex; return `<ellipse cy="17" rx="25" ry="7" fill="#1c1208" opacity=".28"/><path d="M-20 17V-7L0-25L20-7V17z" fill="#fff1d6" stroke="#fff1d6" stroke-width="9" stroke-linejoin="round"/><path d="M-20 17V-7L0-25L20-7V17z" fill="none" stroke="#3d2216" stroke-width="2" stroke-linejoin="round" transform="scale(1.2) translate(0 .6)" opacity=".5"/><path d="M-17 16V-6H17V16z" fill="${c}"/><path d="M8 16V-6h9V16z" fill="#000" opacity=".14"/><path d="M-23-5L0-26L23-5l-4 4.500L0-17L-19-.5z" fill="${shade(c, -0.38)}" stroke="${shade(c, -0.38)}" stroke-width="2" stroke-linejoin="round"/><path d="M9-26v9l6 5v-14z" fill="${shade(c, -0.5)}"/><g transform="translate(0 4.500)">${mark(color, 18)}</g>`; };
  const city = (color) => { const c = Cozy.COLORS[color].hex, d = shade(c, -0.38), o = 'M-33 20V-22L-19-44L-5-22V-14L12-26L33-9V20z'; return `<ellipse cy="20" rx="38" ry="8" fill="#1c1208" opacity=".3"/><path d="${o}" fill="#fff1d6" stroke="#fff1d6" stroke-width="10" stroke-linejoin="round"/><path d="${o}" fill="none" stroke="#3d2216" stroke-width="2" stroke-linejoin="round" transform="scale(1.160) translate(0 1)" opacity=".5"/><path d="M-30 19V-20h22V19z" fill="${shade(c, 0.12)}"/><path d="M-8 19V-8H31V19z" fill="${c}"/><path d="M21 19V-8h10V19z" fill="#000" opacity=".14"/><path d="M-35-19L-19-45L-3-19z" fill="${d}" stroke="${d}" stroke-width="2" stroke-linejoin="round"/><path d="M-10-6L12-26L35-6l-3 4H-8z" fill="${d}" stroke="${d}" stroke-width="2" stroke-linejoin="round"/><path d="M-19-45v-13" stroke="#3d2216" stroke-width="2.500" stroke-linecap="round"/><path d="M-18-58l14 4.500l-14 4.500z" fill="#f4b53f" stroke="#3d2216" stroke-width="1.200" stroke-linejoin="round"/><path d="M-23-10a4 4 0 0 1 8 0v6h-8z" fill="#ffe9a8"/><path d="M-23 4h8v7h-8z" fill="#ffe9a8"/><g transform="translate(11 7)">${mark(color, 20)}</g>`; };
  /** A plank road along edge e, drawn around the middle of the edge. */
  const angle = (e) => { const a = V[E[e].a], b = V[E[e].b]; return n1((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI); };
  const road = (color, e) => { const c = Cozy.COLORS[color].hex; return `<g transform="rotate(${angle(e)})"><rect x="-32" y="-7" width="64" height="20" rx="8" fill="#1c1208" opacity=".25"/><rect x="-33" y="-11" width="66" height="22" rx="8" fill="#3d2216" opacity=".55"/><rect x="-32" y="-10" width="64" height="20" rx="7" fill="#fff1d6"/><rect x="-29" y="-7" width="58" height="14" rx="4" fill="${c}"/><path d="M-29 3h58v0a4 4 0 0 1-4 4h-50a4 4 0 0 1-4-4z" fill="#000" opacity=".16"/><path d="M-19-7v14M19-7v14" stroke="#fff1d6" stroke-opacity=".6" stroke-width="2"/></g><circle r="10.500" fill="${c}"/>${mark(color, 15)}`; };
  const fox = `<ellipse cy="2" rx="26" ry="8" fill="#1c1208" opacity=".3"/><g stroke="#fff1d6" stroke-width="9" stroke-linejoin="round" fill="#fff1d6"><path d="M14 0c18 2 26-14 17-32c-2 12-8 14-15 16z"/><path d="M-15 0c-4-14 0-24 4-30h22c5 7 8 18 5 30z"/><path d="M-20-62l4 19c-2 8 6 18 16 18s18-10 16-18l4-19l-13 9h-14z"/></g><path d="M14 0c18 2 26-14 17-32c-2 12-8 14-15 16z" fill="#d9641f"/><path d="M31-32c5 9 4 18 0 24c-3-3-4-7-3-14c2-3 3-6 3-10z" fill="#fff6e6"/><path d="M-15 0c-4-14 0-24 4-30h22c5 7 8 18 5 30z" fill="#ee7c2b"/><path d="M-7 0c-3-10-2-20 0-26h14c2 6 3 16 0 26z" fill="#fff6e6"/><path d="M-20-62l4 19c-2 8 6 18 16 18s18-10 16-18l4-19l-13 9h-14z" fill="#ee7c2b"/><path d="M-16-41c4 0 10 3 12 9l4 5l4-5c2-6 8-9 12-9c1 8-7 16-16 16s-17-8-16-16z" fill="#fff6e6"/><path d="M-17-56l2 9l6-4zM17-56l-2 9l-6-4z" fill="#5a2c14"/><circle cx="-7.500" cy="-41" r="2.700" fill="#352018"/><circle cx="7.500" cy="-41" r="2.700" fill="#352018"/><path d="M-3.500-29.500h7l-3.500 4z" fill="#352018" stroke="#352018" stroke-width="1.500" stroke-linejoin="round"/><path d="M-9 0v-6M9 0v-6" stroke="#5a2c14" stroke-width="5" stroke-linecap="round"/>`;
  /** The number of a hexagon, on a cell of beeswax, with its odds as dots. */
  const cellToken = (n) => { const p = IsleRules.pips(n), hot = p === 5 ? '#c5281c' : '#352018'; return `<path d="${cell(35, 7)}" transform="translate(0 4)" fill="#1c1208" opacity=".3"/><path d="${cell(35, 7)}" fill="#c98a2c"/><path d="${cell(31, 6)}" fill="#fff4da"/><path d="M-22-13L0-26L22-13" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><text y="${-3}" class="num" fill="${hot}">${n}</text>${Array.from({ length: p }, (_, i) => `<circle cx="${n1((i - (p - 1) / 2) * 7)}" cy="17.500" r="2.500" fill="${hot}"/>`).join('')}`; };

  const harbor = (type, i) => {
    const e = E[PIERS[i]], h = H[e.hexes[0]], len = Math.hypot(e.x - h.x, e.y - h.y), nx = (e.x - h.x) / len, ny = (e.y - h.y) / len, x = e.x * S + nx * 66, y = e.y * S + ny * 60;
    const planks = [e.a, e.b].map((v) => { const ax = V[v].x * S + nx * 8, ay = V[v].y * S + ny * 8, bx = x + (V[v].x - e.x) * 34, by = y + 14 + (V[v].y - e.y) * 22; return `<path d="M${n1(ax)} ${n1(ay + 5)}L${n1(bx)} ${n1(by + 5)}" stroke="#12414c" stroke-opacity=".35" stroke-width="13" stroke-linecap="round"/><path d="M${n1(ax)} ${n1(ay)}L${n1(bx)} ${n1(by)}" stroke="#6b3f26" stroke-width="13" stroke-linecap="round"/><path d="M${n1(ax)} ${n1(ay)}L${n1(bx)} ${n1(by)}" stroke="#d29a5f" stroke-width="10" stroke-dasharray="6 2"/>`; }).join('');
    const sail = type === 'any' ? '#fff1d6' : TINT[type], sign = type === 'any' ? '<text y="-15" class="ratio" fill="#352018">?</text>' : `<g transform="translate(0 -15)">${nest(type, 30)}</g>`;
    const boat = `<ellipse cy="26" rx="38" ry="7" fill="#12414c" opacity=".3"/><path d="M0 14V-42" stroke="#5a331d" stroke-width="4" stroke-linecap="round"/><path d="M-24-35Q0-44 24-35Q30-14 24 6Q0-1-24 6Q-30-14-24-35z" fill="${sail}" stroke="#fff1d6" stroke-width="4" stroke-linejoin="round"/>${sign}<path d="M-36 8H36Q32 28 18 28H-18Q-32 28-36 8z" fill="#8a5230" stroke="#5a331d" stroke-width="2" stroke-linejoin="round"/><path d="M-34 14H34" stroke="#c48a50" stroke-width="3"/><g transform="translate(0 21)"><rect x="-22" y="-12" width="44" height="25" rx="8" fill="#fff4da" stroke="#5a331d" stroke-width="2"/><text class="price" fill="#352018">${type === 'any' ? '3:1' : '2:1'}</text></g>`;
    return { planks, boat, x, y };
  };
  const lighthouse = `<ellipse cx="0" cy="8" rx="62" ry="24" fill="#bfeee6" opacity=".5"/><ellipse cx="0" cy="4" rx="46" ry="16" fill="#8d7a63"/><ellipse cx="-2" cy="-1" rx="42" ry="14" fill="#b6a184"/>${at(-26, -2, rock, 0.9)}<path d="M-14-2l4-58h20l4 58z" fill="#fff4da"/><path d="M-12.800-20h25.600l1.200 18h-28zM-10.700-50h21.400l1.200 15h-23.800z" fill="#cf4030"/><path d="M4-60h6l4 58h-7z" fill="#000" opacity=".12"/><rect x="-14" y="-64" width="28" height="5" rx="2" fill="#5a331d"/><rect x="-8" y="-78" width="16" height="14" fill="#ffe27a"/><path d="M-12-77L0-90L12-77z" fill="#5a331d" stroke="#5a331d" stroke-width="2" stroke-linejoin="round"/>${at(26, 2, pine(), 0.6)}`;

  /** The island itself. Never changes during a game, so it is drawn once. */
  const island = (state) => {
    const rnd = Cozy.rng(state.hexes.reduce((t, h, i) => t + h.n * (i + 3) + h.land.length * i * i, 7));
    const all = H.map((h) => `M${hex(S).map(([x, y]) => `${n1(h.x * S + x)} ${n1(h.y * S + y)}`).join('L')}Z`).join('');
    const dunes = IsleRules.map.coast.map((e) => { const p = E[e], k = 1.03 + rnd() * 0.035; return [n1(p.x * S * k), n1(p.y * S * k), n1(24 + rnd() * 14)]; });
    const ring = (w, fill, dy = 0, grow2 = 0, extra = '') => `<g transform="translate(0 ${dy})" ${extra}><path d="${all}" fill="${fill}" stroke="${fill}" stroke-width="${w}" stroke-linejoin="round"/>${dunes.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + grow2}" fill="${fill}"/>`).join('')}</g>`;
    const piers = state.harbors.map(harbor);
    const alive = [];
    const tiles = H.map((h, i) => {
      const { land } = state.hexes[i], [top, light, edge] = LANDS[land], mine = [], crop = grow(land, i, rnd, mine); for (const a of mine) alive.push({ ...a, hex: i, x: a.x + h.x * S, y: a.y + h.y * S });
      return `<g transform="translate(${n1(h.x * S)} ${n1(h.y * S)})"><g class="tile" style="--i:${i}"><path d="${cell(91)}" transform="translate(0 6)" fill="${edge}"/><path d="${cell(91)}" fill="${top}"/><path d="${cell(82)}" fill="${light}" opacity=".55"/><g class="crop">${crop}</g></g></g>`;
    });
    // back rows first, so mountains and trees overlap the row behind them
    return {
      land: `${ring(104, '#6fc9c4', 6, 34, 'opacity=".45"')}${ring(74, '#a5e4d8', 6, 20, 'opacity=".75"')}${ring(54, '#f7fffb', 5, 11, 'opacity=".9"')}${ring(40, '#c79a5e', 10, 4)}${ring(40, '#f0d69c', 0, 4)}${ring(22, '#f9e6b8', 0, -7)}${piers.map((p) => p.planks).join('')}${tiles.join('')}`,
      boats: piers.map((p, i) => ({ x: p.x, y: p.y, body: p.boat, type: state.harbors[i] })),
      alive,
    };
  };

  /** The market stall on its own sandbank: this is the bank. */
  const stall = `<ellipse cy="10" rx="62" ry="22" fill="#bfeee6" opacity=".5"/><ellipse cy="7" rx="50" ry="16" fill="#c79a5e"/><ellipse cy="3" rx="48" ry="14" fill="#f0d69c"/><path d="M-32 0v-44M32 0v-44" stroke="#6b3f26" stroke-width="5" stroke-linecap="round"/><path d="M-36-20h72v22h-72z" fill="#a9693a" stroke="#5a331d" stroke-width="2" stroke-linejoin="round"/><path d="M-36-13h72M-36-5h72" stroke="#8a5230" stroke-width="2"/><circle cx="-22" cy="-24" r="6" fill="#cf4030"/><circle cx="-11" cy="-24" r="6" fill="#cf4030"/><circle cx="-16" cy="-32" r="6" fill="#e2604d"/><path d="M4-19v-12h13v12z" fill="#f4b53f" stroke="#5a331d" stroke-width="1.500"/><rect x="2" y="-34" width="17" height="4.500" rx="2" fill="#fff1d6" stroke="#5a331d" stroke-width="1.200"/><path d="M25-19v-10M29-19v-13" stroke="#c98d1f" stroke-width="3" stroke-linecap="round"/><path d="M-44-44L-34-64H34L44-44z" fill="#fff4da" stroke="#5a331d" stroke-width="2" stroke-linejoin="round"/><path d="M-44-44L-34-64H-20L-26-44zM-9-44L-6.500-64H6.500L9-44zM26-44L20-64H34L44-44z" fill="#2f8a80"/><path d="M-44-44a9 8 0 0 0 17.600 0a9 8 0 0 0 17.600 0a9 8 0 0 0 17.600 0a9 8 0 0 0 17.600 0a9 8 0 0 0 17.600 0z" fill="#fff4da" stroke="#5a331d" stroke-width="1.500"/>`;
  /** Guests of honour for the big moments, each about 120 wide. */
  const CAST = {
    shrug: `<g transform="scale(2.600)"><g class="arm l"><path d="M-13-13l-9-9" stroke="#4a3a3c" stroke-width="4.500" stroke-linecap="round"/></g><g class="arm r"><path d="M13-13l9-9" stroke="#4a3a3c" stroke-width="4.500" stroke-linecap="round"/></g><path d="M-14-2a8 8 0 0 1 0-14a9 9 0 0 1 9-9h10a9 9 0 0 1 9 9a8 8 0 0 1 0 14a8 8 0 0 1-9 4h-10a8 8 0 0 1-9-4z" fill="#fffaf0" stroke="#8f8672" stroke-width="1"/><ellipse cy="-27" rx="8.500" ry="9.500" fill="#4a3a3c"/><path d="M-8-31l-7 2l5 4zM8-31l7 2l-5 4z" fill="#4a3a3c"/><circle cx="-4" cy="-36" r="4" fill="#fffaf0"/><circle cx="3" cy="-37" r="4.500" fill="#fffaf0"/><circle cx="-3.300" cy="-29" r="2.200" fill="#fff"/><circle cx="3.300" cy="-29" r="2.200" fill="#fff"/><circle cx="-2.800" cy="-29.600" r="1" fill="#221"/><circle cx="3.800" cy="-29.600" r="1" fill="#221"/><path d="M-3-22.500q3-2 6 0" fill="none" stroke="#fffaf0" stroke-width="1.300" stroke-linecap="round"/></g>`,
    bee: `<g transform="scale(4)"><g class="wing"><ellipse cx="-3" cy="-10" rx="5" ry="8" fill="#fff" opacity=".9" transform="rotate(-24 -3 -10)"/><ellipse cx="4" cy="-10" rx="5" ry="8" fill="#fff" opacity=".9" transform="rotate(20 4 -10)"/></g><ellipse rx="12" ry="8.500" fill="#f4b53f" stroke="#352018" stroke-width="1.200"/><path d="M-3-8v16M3.500-8v16" stroke="#352018" stroke-width="3.200"/><circle cx="-9" cy="-1" r="1.300" fill="#352018"/><path d="M-10.500 2q1.500 1.500 3 0" fill="none" stroke="#352018" stroke-width="1" stroke-linecap="round"/><path d="M-9-7q-3-4-5-3M-7-8q-1-5-3-5" fill="none" stroke="#352018" stroke-width="1"/></g>`,
    weed: `<g class="roll" fill="none" stroke="#a87c3f" stroke-width="5" stroke-linecap="round"><circle r="34"/><path d="M-30-12Q0 10 28-18M-26 20Q4-20 30 10M-8-32Q-14 6 10 32M14-30Q22 2-18 28M-33 4Q-4-14 32 0"/></g>`,
    fox: `<g transform="scale(3)">${fox}</g>`,
  };
  const FACE = { // how a computer looks at an offer in the making
    keen: '<circle cx="12" cy="12" r="10" fill="#8fce6b" stroke="#2f5a2c" stroke-width="1.500"/><path d="M7.500 13.500q4.500 5 9 0" fill="none" stroke="#24451f" stroke-width="1.900" stroke-linecap="round"/><circle cx="8.500" cy="9.500" r="1.500" fill="#24451f"/><circle cx="15.500" cy="9.500" r="1.500" fill="#24451f"/>',
    unsure: '<circle cx="12" cy="12" r="10" fill="#ffd96b" stroke="#6b4a14" stroke-width="1.500"/><path d="M8 15.500h7.500" fill="none" stroke="#5a3d10" stroke-width="1.900" stroke-linecap="round"/><circle cx="8.500" cy="10" r="1.500" fill="#5a3d10"/><circle cx="15.500" cy="10" r="1.500" fill="#5a3d10"/><path d="M13.500 6.300l4-1" stroke="#5a3d10" stroke-width="1.500" stroke-linecap="round"/>',
    cool: '<circle cx="12" cy="12" r="10" fill="#f0a08a" stroke="#6b2a1a" stroke-width="1.500"/><path d="M8 16.500q4-3.500 8 0" fill="none" stroke="#5a2214" stroke-width="1.900" stroke-linecap="round"/><circle cx="8.500" cy="10.500" r="1.500" fill="#5a2214"/><circle cx="15.500" cy="10.500" r="1.500" fill="#5a2214"/>',
    wary: '<circle cx="12" cy="12" r="10" fill="#b9a6d8" stroke="#3d2a5a" stroke-width="1.500"/><path d="M8 16h8M6.500 9h4M13.500 9h4" fill="none" stroke="#2f1f49" stroke-width="1.900" stroke-linecap="round"/><circle cx="9.500" cy="10.700" r="1.200" fill="#2f1f49"/><circle cx="16.500" cy="10.700" r="1.200" fill="#2f1f49"/>',
  };

  const CARD = {
    ranger: { name: 'Ranger', text: 'Chase the Fox to another hexagon and take a card from a player there. Most Rangers, at least 3, is worth 2 points.', tint: '#2f6f60', art: `<path d="M12 .8l10 3.200v7c0 6.600-4.400 10-10 12.200c-5.600-2.200-10-5.600-10-12.200v-7z" fill="#f4b53f" stroke="#fff1d6" stroke-width="1.300"/><g transform="translate(12 18.500) scale(.2)">${fox}</g>` },
    roads: { name: 'Trail Crew', text: 'Build 2 roads for free.', tint: '#8a5230', art: '<path d="M8 22L11 3h2l3 19z" fill="#f0d69c"/><path d="M12 6v3M12 12v3M12 18v3" stroke="#a9693a" stroke-width="1.500" stroke-linecap="round"/><path d="M3 10h6M15 13h6" stroke="#f4b53f" stroke-width="3" stroke-linecap="round"/>' },
    harvest: { name: 'Full Baskets', text: 'Take any 2 resources from the bank.', tint: '#b9741a', art: '<path d="M4 11h16l-2 9H6z" fill="#c48a50" stroke="#5a331d" stroke-width="1.200" stroke-linejoin="round"/><path d="M5 15h14M9 11l1 9M15 11l-1 9" stroke="#8a5230" stroke-width="1"/><circle cx="9" cy="8.500" r="3" fill="#cf4030"/><circle cx="14.500" cy="8" r="3.300" fill="#f4b53f"/><path d="M4 11a8 9 0 0 1 16 0" fill="none" stroke="#5a331d" stroke-width="1.400"/>' },
    monopoly: { name: 'Town Crier', text: 'Name a resource. Every other player hands you all they have of it.', tint: '#7f4fa5', art: '<path d="M3 10v4h4l8 5V5L7 10z" fill="#f4b53f" stroke="#5a331d" stroke-width="1.200" stroke-linejoin="round"/><path d="M17.500 9c2 2 2 4 0 6M20 6.500c3.500 3.500 3.500 7.500 0 11" fill="none" stroke="#fff1d6" stroke-width="1.700" stroke-linecap="round"/>' },
    point: { name: 'Honey Pot', text: 'Worth 1 point. It counts by itself, and stays secret until you win.', tint: '#cf7a1f', art: '<path d="M5 9c-2 5-1 12 3 12h8c4 0 5-7 3-12z" fill="#fff1d6" stroke="#5a331d" stroke-width="1.200"/><rect x="4" y="5" width="16" height="4.500" rx="2" fill="#f4b53f" stroke="#5a331d" stroke-width="1.200"/><path d="M8 9.500v4a1.500 1.500 0 0 0 3 0v-1a1.500 1.500 0 0 1 3 0v4a1.500 1.500 0 0 0 3 0v-7z" fill="#f4b53f"/>' },
  };
  const small = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
  window.IsleArt = {
    S, NAMES, TINT, CARD, icon, cell, house, city, road, angle, fox, cellToken, island, lighthouse, small,
    face: (card) => small(CARD[card].art), stall, CAST, moodFace: (m) => small(FACE[m]), beeSprite: bee,
    ui: {
      road: small('<path d="M3 20L21 4" stroke="#3d2216" stroke-width="7.500" stroke-linecap="round"/><path d="M3 20L21 4" stroke="var(--me,#c48a50)" stroke-width="4.500" stroke-linecap="round"/>'),
      town: small('<path d="M4 21V10L12 3l8 7v11z" fill="var(--me,#c48a50)" stroke="#3d2216" stroke-width="1.800" stroke-linejoin="round"/><path d="M10 21v-6h4v6z" fill="#fff1d6"/>'),
      city: small('<path d="M2 21V9l4.500-6L11 9v3l5-4l6 5v8z" fill="var(--me,#c48a50)" stroke="#3d2216" stroke-width="1.800" stroke-linejoin="round"/><path d="M5 11h3v3H5zM14 21v-5h4v5z" fill="#fff1d6"/>'),
      card: small('<rect x="5" y="2.500" width="14" height="19" rx="3" fill="#2f6f60" stroke="#3d2216" stroke-width="1.800"/><path d="M12 17v-6c-3 0-4-2-4-4c3 0 4 2 4 4c0-3 1-5 4-5c0 3-1 5-4 5" fill="#a5d66a" stroke="#a5d66a" stroke-width="1.200" stroke-linejoin="round"/>'),
      hand: small('<rect x="3" y="6" width="11" height="15" rx="2.500" transform="rotate(-10 8 13)" fill="currentColor" opacity=".55"/><rect x="9" y="4" width="11" height="15" rx="2.500" transform="rotate(8 14 12)" fill="currentColor"/>'),
      grow: small('<path d="M12 21v-9C7 12 4 9 4 4c5 0 8 3 8 8c0-4 3-7 8-7c0 5-3 8-8 8" fill="currentColor" stroke="currentColor" stroke-width="1.500" stroke-linejoin="round"/>'),
      ranger: small('<path d="M12 2l9 3v6c0 6-4 9-9 11c-5-2-9-5-9-11V5z" fill="currentColor"/>'),
      path: small('<path d="M4 20c8 0 2-8 8-8s0-8 8-8" fill="none" stroke="currentColor" stroke-width="4.500" stroke-linecap="round"/>'),
      trade: small('<path d="M4 8h14l-4-4M20 16H6l4 4" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>'),
    },
  };
})();
