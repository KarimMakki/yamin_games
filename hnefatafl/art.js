/* Hnefatafl: everything that is drawn or heard. Board, carved pieces, winter scenery, small diagrams, sounds. */
(() => {
  'use strict';
  const n = (v) => +v.toFixed(3), uri = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`, MARGIN = 0.8;
  /** Mixes a color with white (k > 0) or black (k < 0). */
  const mix = (hex, k) => '#' + [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0'); }).join('');

  /* ---------- pieces: little carved warriors, each with a shield in its player's color ---------- */
  const WOOD = {
    a: { light: '#8a5a3c', mid: '#5f3822', dark: '#351b10', line: '#23110a', face: '#c89566', helm: '#4a4a50', helmLight: '#8b8c94', beard: '#2d1810' },
    d: { light: '#fff0cd', mid: '#ecca92', dark: '#b98549', line: '#7a4f2a', face: '#ffe3b8', helm: '#d6a55f', helmLight: '#ffe9bb', beard: '#c4792f' },
  };
  WOOD.k = { ...WOOD.d, beard: '#fffaf0' };
  const cache = {};
  const shield = (hex, x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${mix(hex, -0.45)}"/><circle cx="${x}" cy="${y - 1}" r="${r - 2.5}" fill="${hex}"/><path d="M${x} ${y - r + 1}V${y + r - 4}M${x - r + 2.5} ${y - 1}H${x + r - 2.5}" stroke="#fff1d6" stroke-width="3" opacity=".85"/><circle cx="${x}" cy="${y - 1}" r="5" fill="#f3dfae" stroke="${mix(hex, -0.5)}" stroke-width="1.6"/>`;
  const drawn = (kind, hex) => {
    const c = WOOD[kind], king = kind === 'k', g = `<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="${c.light}"/><stop offset=".5" stop-color="${c.mid}"/><stop offset="1" stop-color="${c.dark}"/></linearGradient><linearGradient id="h" x1="0" y1="0" x2="1" y2=".2"><stop offset="0" stop-color="${c.helmLight}"/><stop offset=".6" stop-color="${c.helm}"/><stop offset="1" stop-color="${mix(c.helm, -0.4)}"/></linearGradient><linearGradient id="r" x1="0" y1="0" x2="1" y2=".2"><stop offset="0" stop-color="${mix(hex, 0.25)}"/><stop offset="1" stop-color="${mix(hex, -0.4)}"/></linearGradient></defs>`;
    const eyes = (y) => `<circle cx="42" cy="${y}" r="3" fill="#24130b"/><circle cx="58" cy="${y}" r="3" fill="#24130b"/>`;
    const body = `<path d="M13 101C9 72 20 52 31 45H69C80 52 91 72 87 101Q50 123 13 101Z" fill="url(#b)" stroke="${c.line}" stroke-width="3.5"/>`;
    const grain = `<path d="M23 66Q19 84 21 101M31 56Q27 82 32 108M77 66Q81 84 79 101" fill="none" stroke="${c.line}" stroke-opacity=".28" stroke-width="2.2" stroke-linecap="round"/>`;
    if (king) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 128">${g}
      <path d="M9 104C3 70 16 48 28 41H72C84 48 97 70 91 104Q50 126 9 104Z" fill="url(#r)" stroke="${mix(hex, -0.6)}" stroke-width="3.5"/>
      <path d="M31 110C26 76 32 56 38 48H62C68 56 74 76 69 110Q50 116 31 110Z" fill="url(#b)"/><path d="M12 97Q50 121 88 97" fill="none" stroke="#fffaf0" stroke-width="7"/><path d="M12 97Q50 121 88 97" fill="none" stroke="#6d4c39" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>
      <ellipse cx="50" cy="41" rx="21" ry="19" fill="${c.face}" stroke="${c.line}" stroke-width="3"/>${eyes(40)}<circle cx="37" cy="47" r="4" fill="#e58a62" opacity=".8"/><circle cx="63" cy="47" r="4" fill="#e58a62" opacity=".8"/>
      <path d="M29 42Q31 52 41 50Q50 45 59 50Q69 52 71 42Q75 70 50 90Q25 70 29 42Z" fill="${c.beard}" stroke="#bfa27a" stroke-width="2.5" stroke-linejoin="round"/><path d="M41 60Q43 70 48 78M59 60Q57 70 52 78" fill="none" stroke="#cdb48d" stroke-width="2" stroke-linecap="round"/><path d="M45 55Q50 59 55 55" fill="none" stroke="#a4643c" stroke-width="2.4" stroke-linecap="round"/></svg>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 128">${g}${body}${grain}
      <ellipse cx="50" cy="51" rx="21" ry="17" fill="${c.face}" stroke="${c.line}" stroke-width="2.6"/>${eyes(51)}
      <path d="M29 54Q34 60 42 58Q50 54 58 58Q66 60 71 54Q72 74 50 84Q28 74 29 54Z" fill="${c.beard}" stroke="${c.line}" stroke-width="2.4" stroke-linejoin="round"/>
      ${kind === 'a' ? `<path d="M24 46Q26 21 50 5Q74 21 76 46Q50 34 24 46Z" fill="url(#h)" stroke="${c.line}" stroke-width="3.2" stroke-linejoin="round"/><path d="M50 7V38" stroke="${c.helmLight}" stroke-width="4"/><path d="M24 46Q50 33 76 46L74 38Q50 26 26 38Z" fill="#b98b45" stroke="${c.line}" stroke-width="1.8"/><path d="M46.5 36H53.5L52.5 56H47.5Z" fill="#a37a3c" stroke="${c.line}" stroke-width="1.6"/>`
        : `<path d="M24 47Q22 17 50 17Q78 17 76 47Q50 36 24 47Z" fill="url(#h)" stroke="${c.line}" stroke-width="3.2" stroke-linejoin="round"/><path d="M24 47Q50 35 76 47L76 39Q50 27 24 39Z" fill="#fff3d3" stroke="${c.line}" stroke-width="1.8"/><circle cx="50" cy="15" r="6" fill="#fff3d3" stroke="${c.line}" stroke-width="2.4"/>`}
      ${shield(hex, 50, 91, 18)}</svg>`;
  };
  /** Picture of a piece as an address: 'a', 'd' or 'k' (without crown). */
  const picture = (kind, hex) => cache[kind + hex] || (cache[kind + hex] = uri(drawn(kind, hex)));
  const CROWN = `<path d="M27 27L21 3L36 13L50 -4L64 13L79 3L73 27Q50 36 27 27Z" fill="#f6bb3f" stroke="#8c5411" stroke-width="3.2" stroke-linejoin="round"/><path d="M28 25Q50 34 72 25" fill="none" stroke="#fff0b8" stroke-width="3"/><circle cx="50" cy="15" r="4.6" fill="#cf4030" stroke="#8c5411" stroke-width="1.4"/><circle cx="35" cy="19" r="2.8" fill="#2f72b3"/><circle cx="65" cy="19" r="2.8" fill="#2f72b3"/>`;
  const crown = uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -8 100 128">${CROWN}</svg>`);
  const kingWhole = (hex) => cache['w' + hex] || (cache['w' + hex] = uri(drawn('k', hex).replace('viewBox="0 0 100 128"', 'viewBox="0 -8 100 136"').replace('</svg>', CROWN + '</svg>')));

  /* ---------- board ---------- */
  /** Two ropes winding around each other along one side of the frame. */
  const weave = (len) => {
    const k = Math.round(len / 0.62), p = len / k, amp = 0.15; let a = '', b = '', over = '';
    const wave = (from, to, sign) => { let d = ''; for (let i = 0; i <= 10; i++) { const x = from + ((to - from) * i) / 10; d += `${i ? 'L' : 'M'}${n(x)} ${n(sign * amp * Math.sin((x / p) * Math.PI))}`; } return d; };
    for (let i = 0; i < k; i++) { a += wave(i * p, (i + 1) * p, 1); b += wave(i * p, (i + 1) * p, -1); }
    for (let i = 0; i <= k; i += 2) over += wave(Math.max(0, (i - 0.28) * p), Math.min(len, (i + 0.28) * p), 1);
    const rope = (d, c) => `<path d="${d}" stroke="#1f0f08" stroke-width=".15"/><path d="${d}" stroke="${c}" stroke-width=".095"/><path d="${d}" stroke="#fff0c4" stroke-opacity=".5" stroke-width=".022"/>`;
    return `<g fill="none" stroke-linejoin="round">${rope(a, '#d59a4c')}${rope(b, '#b0653a')}${rope(over, '#d59a4c')}</g>`;
  };
  /** Interlaced knot in a square of side 1 around 0,0. */
  const knot = (c1, c2, edge, id) => {
    const loop = (turn, c) => `<g transform="rotate(${turn})"><ellipse rx=".4" ry=".17" stroke="${edge}" stroke-width=".155"/><ellipse rx=".4" ry=".17" stroke="${c}" stroke-width=".09"/></g>`;
    return `<clipPath id="${id}"><circle cy="-.22" r=".115"/><circle cy=".22" r=".115"/></clipPath><g fill="none">${loop(45, c1)}${loop(-45, c2)}<g clip-path="url(#${id})">${loop(45, c1)}</g></g><circle r=".055" fill="${c1}" stroke="${edge}" stroke-width=".03"/>`;
  };
  let ids = 0;
  /** The whole board without pieces, one unit per square, with the frame around it. */
  const plate = (size, start = '') => {
    const id = 'k' + ++ids, S = size + MARGIN * 2, mid = (size - 1) / 2; let cells = '';
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const corner = (x === 0 || x === size - 1) && (y === 0 || y === size - 1), throne = x === mid && y === mid;
      const at = `translate(${x + 0.5} ${y + 0.5})`;
      if (corner) cells += `<g transform="${at}"><g class="gate" data-c="${y * size + x}"><rect x="-.48" y="-.48" width=".96" height=".96" rx=".09" fill="#54221a"/><rect x="-.43" y="-.43" width=".86" height=".86" rx=".06" fill="none" stroke="#e3a848" stroke-width=".035"/>${knot('#f5c45c', '#e08f3a', '#32100b', id + x + y)}</g></g>`;
      else if (throne) cells += `<g transform="${at}"><rect x="-.48" y="-.48" width=".96" height=".96" rx=".09" fill="#8c2f24"/><rect x="-.42" y="-.42" width=".84" height=".84" rx=".06" fill="none" stroke="#f0bc5a" stroke-width=".04" stroke-dasharray=".07 .035"/><g transform="scale(.86)">${knot('#ffdc86', '#f0bc5a', '#4d140e', id + 't')}</g></g>`;
      else {
        const v = ((x * 7 + y * 13) % 5) * 0.012, mark = start[y * size + x];
        cells += `<rect x="${x + 0.02}" y="${y + 0.02}" width=".96" height=".96" rx=".07" fill="${(x + y) % 2 ? '#e8c184' : '#f2d3a0'}"/><rect x="${x + 0.02}" y="${y + 0.02}" width=".96" height=".96" rx=".07" fill="#6b3f26" opacity="${n(v)}"/>`;
        if (mark === 'a' || mark === 'd') cells += `<path transform="${at}" d="M0 -.27L.27 0L0 .27L-.27 0Z" fill="${mark === 'a' ? '#8a4b2b' : '#fff5dc'}" fill-opacity="${mark === 'a' ? 0.16 : 0.5}" stroke="#8a4b2b" stroke-opacity=".34" stroke-width=".028"/>`;
      }
    }
    const side = (t) => `<g transform="${t}">${weave(size + 0.5)}</g>`, far = size + 0.38, stud = (x, y) => `<g transform="translate(${n(x)} ${n(y)})"><rect x="-.3" y="-.3" width=".6" height=".6" rx=".1" fill="#c98f3f" stroke="#1f0f08" stroke-width=".05"/><path d="M-.16 0L0 -.16L.16 0L0 .16Z" fill="#7c2a1e" stroke="#ffe3a0" stroke-width=".035"/></g>`;
    return `<svg viewBox="${-MARGIN} ${-MARGIN} ${S} ${S}" aria-hidden="true"><rect x="-.09" y="-.09" width="${size + 0.18}" height="${size + 0.18}" rx=".1" fill="#321a0f"/><g>${cells}</g>
      ${side(`translate(-.25 -.38)`)}${side(`translate(-.25 ${far})`)}${side(`translate(-.38 -.25) rotate(90)`)}${side(`translate(${far} -.25) rotate(90)`)}${[[-0.38, -0.38], [far, -0.38], [-0.38, far], [far, far]].map(([x, y]) => stud(x, y)).join('')}</svg>`;
  };

  /** Small picture for the rules: rows of 'a', 'd', 'k', 't' (throne), 'c' (corner), '.', 'x' (captured attacker), 'y' (captured defender). arrows: [[x1,y1,x2,y2]] */
  const figure = (rows, arrows = [], attackers = '#2f72b3', kings = '#cf4030') => {
    const w = rows[0].length, h = rows.length; let s = '', p = '';
    rows.forEach((r, y) => [...r].forEach((c, x) => {
      s += c === 'c' || c === 't' ? `<g transform="translate(${x + 0.5} ${y + 0.5})"><rect x="-.48" y="-.48" width=".96" height=".96" rx=".09" fill="${c === 'c' ? '#54221a' : '#8c2f24'}"/>${knot('#f5c45c', '#e08f3a', '#32100b', 'f' + ++ids)}</g>` : `<rect x="${x + 0.02}" y="${y + 0.02}" width=".96" height=".96" rx=".08" fill="${(x + y) % 2 ? '#e8c184' : '#f2d3a0'}"/>`;
      const kind = c === 'x' ? 'a' : c === 'y' ? 'd' : c; if (!'adk'.includes(kind)) return;
      p += `<g${c === 'x' || c === 'y' ? ' opacity=".8"' : ''}><ellipse cx="${x + 0.52}" cy="${y + 0.82}" rx=".33" ry=".13" fill="#3b1c0c" opacity=".4"/><image href="${kind === 'k' ? kingWhole(kings) : picture(kind, kind === 'a' ? attackers : kings)}" x="${x + 0.08}" y="${y - 0.13}" width=".84" height="${kind === 'k' ? 1.1 : 1.07}"/></g>`;
      if (c === 'x' || c === 'y') p += `<path d="M${x + 0.66} ${y + 0.02}l.28 .28m0 -.28l-.28 .28" stroke="#fff" stroke-width=".2" stroke-linecap="round"/><path d="M${x + 0.66} ${y + 0.02}l.28 .28m0 -.28l-.28 .28" stroke="#cf2f1f" stroke-width=".11" stroke-linecap="round"/>`;
    }));
    const a = arrows.map(([x1, y1, x2, y2]) => { const t = Math.atan2(y2 - y1, x2 - x1), q = (d) => `${n(x2 - Math.cos(t + d) * 0.26)} ${n(y2 - Math.sin(t + d) * 0.26)}`, d = `M${x1} ${y1}L${x2} ${y2}M${q(0.6)}L${x2} ${y2}L${q(-0.6)}`; return `<path d="${d}" stroke="#fff8e2" stroke-width=".24"/><path d="${d}" stroke="#d9820f" stroke-width=".12"/>`; }).join('');
    return `<svg class="fig" viewBox="-.12 -.2 ${w + 0.24} ${h + 0.32}" style="--w:${w}" aria-hidden="true"><rect x="-.12" y="-.12" width="${w + 0.24}" height="${h + 0.24}" rx=".16" fill="#4a2817"/>${s}${p}<g fill="none" stroke-linecap="round" stroke-linejoin="round">${a}</g></svg>`;
  };

  /* ---------- the winter night behind the table ---------- */
  const pine = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-4 0H4V-14H-4Z" fill="#2a1a16"/>${[[0, 40], [-24, 33], [-46, 25], [-65, 17]].map(([t, w]) => `<path d="M${-w} ${t - 8}L0 ${t - 48}L${w} ${t - 8}Q0 ${t + 2} ${-w} ${t - 8}Z" fill="${c}"/><path d="M${-w * 0.52} ${t - 29}L0 ${t - 48}L${w * 0.52} ${t - 29}Q${w * 0.2} ${t - 22} 0 ${t - 29}Q${-w * 0.2} ${t - 21} ${-w * 0.52} ${t - 29}Z" fill="#dfeaf2" opacity=".85"/>`).join('')}</g>`;
  const hut = (x, y, s, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})"><path d="M-92 0V-34H92V0Z" fill="#3a2219"/><path d="M-92 -26H92M-92 -12H92" stroke="#24130d" stroke-width="2.5"/><path d="M-112 -30Q0 -112 112 -30L104 -22Q0 -92 -104 -22Z" fill="#e9f2f7"/><path d="M-104 -22Q0 -92 104 -22L96 -20Q0 -78 -96 -20Z" fill="#a9c0d0"/><path d="M-112 -30L-124 -48M112 -30L124 -48" stroke="#5b3824" stroke-width="6" stroke-linecap="round"/><path d="M-16 0V-32Q0 -46 16 -32V0Z" fill="#ffc25e"/><path d="M0 0V-39" stroke="#8a4d1c" stroke-width="2.5"/><rect x="-66" y="-27" width="24" height="16" rx="2" fill="#ffd27c"/><rect x="42" y="-27" width="24" height="16" rx="2" fill="#ffd27c"/><path d="M-54 -27V-11M54 -27V-11" stroke="#8a4d1c" stroke-width="2.5"/></g>`;
  const scene = () => {
    const stars = Array.from({ length: 70 }, (_, i) => `<circle cx="${(i * i * 197 + i * 61) % 1600}" cy="${(i * i * 83 + i * 29) % 430}" r="${n(0.7 + ((i * 31) % 10) / 9)}" opacity="${n(0.3 + ((i * 17) % 7) / 10)}"/>`).join('');
    return `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1d33"/><stop offset=".5" stop-color="#1f3e55"/><stop offset="1" stop-color="#4c6f7d"/></linearGradient><linearGradient id="snowy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9cfdb"/><stop offset="1" stop-color="#5b7c90"/></linearGradient></defs>
      <rect width="1600" height="1000" fill="url(#sky)"/><g fill="#fff">${stars}</g>
      <path d="M0 760L160 520L250 620L420 400L560 610L700 500L860 660L1020 450L1150 610L1330 380L1470 580L1600 480V1000H0Z" fill="#2b4a61"/><path d="M420 400L360 482L400 470L425 500L460 468L486 498ZM1330 380L1262 470L1306 456L1334 492L1366 462L1398 484ZM1020 450L966 524L1004 512L1030 534L1072 522ZM160 520L118 584L160 566L198 566Z" fill="#dbe8ef" opacity=".85"/>
      <path d="M0 800Q200 730 420 790T860 780T1260 790T1600 760V1000H0Z" fill="#3b6076"/>${[60, 250, 330, 500, 640, 760, 930, 1080, 1290, 1390, 1540].map((x, i) => pine(x, 815 + ((i * 37) % 30), 0.75 + ((i * 13) % 5) / 14, '#1c3b45')).join('')}
      <path d="M0 890Q260 820 560 880T1100 870T1600 850V1000H0Z" fill="url(#snowy)"/>${hut(170, 905, 1.05)}${hut(1440, 890, 0.9, -1)}${pine(40, 930, 1.5, '#16323a')}${pine(330, 950, 1.35, '#1a3942')}${pine(1290, 940, 1.4, '#16323a')}${pine(1575, 940, 1.7, '#1a3942')}</svg>`;
  };
  const torch = `<svg viewBox="0 0 80 220" aria-hidden="true"><path d="M34 96H46L43 214H37Z" fill="#3d2216" stroke="#1f0f08" stroke-width="2"/><path d="M36 130H45M36 150H45M37 170H44" stroke="#a5733c" stroke-width="3"/><path d="M14 74H66L56 102H24Z" fill="#4a4a50" stroke="#1d1d22" stroke-width="3" stroke-linejoin="round"/><path d="M12 72H68" stroke="#8b8c94" stroke-width="5" stroke-linecap="round"/><g class="flame f1"><path d="M40 6Q60 34 58 54Q56 74 40 74Q24 74 22 54Q22 38 32 28Q33 38 38 38Q44 26 40 6Z" fill="#e8622a"/></g><g class="flame f2"><path d="M42 26Q54 44 52 58Q50 74 40 74Q29 74 28 58Q29 48 35 42Q38 50 41 46Q44 38 42 26Z" fill="#ffab3d"/></g><g class="flame f3"><path d="M40 46Q47 56 46 64Q44 73 40 73Q35 73 34 64Q35 56 40 46Z" fill="#fff0b0"/></g></svg>`;

  /* ---------- sound: wood on wood, drums, a horn. All made here, no files. ---------- */
  let ctx, out, hiss;
  const audio = () => {
    if (!Cozy.settings.sound) return null;
    try {
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0.45; out.connect(ctx.destination); hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (ctx.state === 'suspended') ctx.resume(); return ctx.state === 'running' ? ctx : null;
    } catch { return null; }
  };
  addEventListener('pointerdown', audio, { capture: true }); addEventListener('keydown', audio, { capture: true });
  const tone = (f, at, len, vol, type = 'sine', to, attack = 0.008) => {
    const c = audio(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.03);
  };
  const rush = (at, len, vol, f, q = 1, to) => {
    const c = audio(); if (!c) return; const t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = hiss; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, len / 4)); g.gain.setValueAtTime(vol, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b).connect(g).connect(out); s.start(t); s.stop(t + len + 0.02);
  };
  const knock = (f, at = 0, vol = 0.5) => { tone(f, at, 0.1, vol, 'triangle', f * 0.55); tone(f * 2.7, at, 0.04, vol * 0.35); rush(at, 0.035, vol * 0.5, 1800); };
  const drum = (at, vol = 0.7, f = 92) => { tone(f, at, 0.38, vol, 'sine', f * 0.45); rush(at, 0.06, vol * 0.25, 300); };
  const horn = (f, at, len, vol = 0.16) => { tone(f, at, len, vol, 'sawtooth', undefined, 0.09); tone(f * 1.004, at, len, vol * 0.6, 'triangle', undefined, 0.09); tone(f / 2, at, len, vol * 0.8, 'triangle', undefined, 0.09); };
  const bell = (f, at, vol = 0.2) => { tone(f, at, 0.9, vol); tone(f * 2.76, at, 0.3, vol * 0.25); };
  const sound = {
    lift() { knock(520, 0, 0.16); }, peek() { tone(620, 0, 0.08, 0.05); }, peekTake() { tone(330, 0, 0.12, 0.12, 'triangle', 250); },
    slide(sec, king) { rush(0, Math.max(0.12, sec), king ? 0.13 : 0.1, king ? 420 : 650, 1.4, king ? 330 : 480); },
    land(king) { knock(king ? 190 : 270, 0, king ? 0.6 : 0.5); if (king) bell(784, 0.03, 0.06); },
    /** Capture number i of one move, from 0: each next one sounds higher. */
    capture(i) { knock(240 + i * 70, 0, 0.7); knock(250 + i * 70, 0.07, 0.55); rush(0.09, 0.22, 0.2, 900 + i * 300, 0.8, 300); tone(420 + i * 110, 0.05, 0.3, 0.2, 'triangle', 130); },
    many() { [392, 523, 659, 784].forEach((f, i) => bell(f, 0.05 + i * 0.08, 0.16)); },
    danger() { drum(0); drum(0.26, 0.45); drum(0.9); drum(1.16, 0.45); }, road() { [659, 880, 1319].forEach((f, i) => bell(f, i * 0.11, 0.15)); },
    door() { rush(0, 0.7, 0.12, 300, 2, 1600); [523, 784, 1047, 1568].forEach((f, i) => bell(f, 0.1 + i * 0.12, 0.16)); },
    escape() { horn(196, 0, 0.5); horn(294, 0.45, 0.45); horn(392, 0.85, 1.5, 0.2); horn(294, 0.85, 1.5, 0.1); drum(0.85); [784, 988, 1175].forEach((f, i) => bell(f, 1 + i * 0.13, 0.1)); },
    fall() { knock(150, 0, 0.8); bell(1245, 0.5, 0.13); bell(1109, 0.72, 0.1); bell(988, 0.9, 0.08); }, close(i) { drum(0, 0.75, 84 + i * 8); knock(170 + i * 12, 0.02, 0.5); },
    caught() { horn(147, 0, 0.7, 0.18); horn(139, 0.6, 0.6, 0.18); horn(98, 1.1, 1.7, 0.24); drum(1.1, 0.9, 70); },
    link(i) { knock(210 + i * 9, 0, 0.35); },
  };
  window.TaflArt = { MARGIN, picture, crown, kingWhole, plate, figure, scene, torch, sound };
})();
