/* Everything drawn: the board, the little wooden people, the icons. The board is 15 squares wide; a square is 100. */
(function () {
  'use strict';
  const R = LudoRules, INK = '#352018', DARK = '#3d2216', CREAM = '#fff1d6';
  const NAMES = ['red', 'green', 'yellow', 'blue'], HEX = NAMES.map((n) => Cozy.COLORS[n].hex);
  const mix = (hex, to, k) => '#' + [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(v + (to - v) * k).toString(16).padStart(2, '0'); }).join('');
  const dark = (hex, k = 0.28) => mix(hex, 0, k), light = (hex, k = 0.5) => mix(hex, 255, k);

  /* ---------- where things are, in squares from the top left ---------- */
  const run = (x, y, dx, dy, n) => Array.from({ length: n }, (_, i) => [x + dx * i, y + dy * i]);
  /** Shared squares 0..51, clockwise from red's start. */
  const TRACK = [...run(1, 6, 1, 0, 5), ...run(6, 5, 0, -1, 6), [7, 0], ...run(8, 0, 0, 1, 6), ...run(9, 6, 1, 0, 6), [14, 7], ...run(14, 8, -1, 0, 6), ...run(8, 9, 0, 1, 6), [7, 14], ...run(6, 14, 0, -1, 6), ...run(5, 8, -1, 0, 6), [0, 7], [0, 6]];
  const LANE = [run(1, 7, 1, 0, 5), run(7, 1, 0, 1, 5), run(13, 7, -1, 0, 5), run(7, 13, 0, -1, 5)];
  const YARDS = [[0, 0], [9, 0], [9, 9], [0, 9]], NEST = [[1.5, 1.45], [3.5, 1.45], [1.5, 3.45], [3.5, 3.45]];
  const HOME = [[[5.83, 6.12], [5.83, 6.62], [5.83, 7.12], [5.83, 7.62]], [[6.25, 5.72], [6.75, 5.72], [7.25, 5.72], [7.75, 5.72]], [[8.17, 6.12], [8.17, 6.62], [8.17, 7.12], [8.17, 7.62]], [[6.25, 8.02], [6.75, 8.02], [7.25, 8.02], [7.75, 8.02]]];
  /** Top left of the square under a piece: [x, y, size]. corner 0..3, p as in the rules, i is the number of the piece. */
  const spot = (corner, p, i, count = 4) => {
    if (p === R.YARD) { const [x, y] = YARDS[corner], n = count === 2 ? [[1.5, 2.45], [3.5, 2.45]][i] : NEST[i]; return [x + n[0], y + n[1], 1.12]; }
    if (p === R.HOME) return [...HOME[corner][count === 2 ? i + 1 : i], 0.6];
    return [...(p > R.LAST_SHARED ? LANE[corner][p - 51] : TRACK[(corner * 13 + p) % R.TRACK]), 1];
  };

  /* ---------- the board ---------- */
  const sym = (color, x, y, size, fill, extra = '') => `<path d="${Cozy.COLORS[color].symbol}" fill="${fill}" transform="translate(${x} ${y}) scale(${size / 24}) translate(-12 -12)" ${extra}/>`;
  const STAR = Cozy.COLORS.yellow.symbol;
  const tile = ([x, y], fill, inner = '') => `<g transform="translate(${x * 100} ${y * 100})"><rect x="4" y="7" width="92" height="91" rx="13" fill="#000" opacity=".28"/><rect x="4" y="3" width="92" height="91" rx="13" fill="${fill}"/><rect x="9" y="7" width="82" height="5" rx="2.5" fill="#fff" opacity=".35"/>${inner}</g>`;
  const arrow = (turn, fill) => `<path d="M-22 -12H2V-27L30 0L2 27V12H-22Z" fill="${fill}" transform="translate(50 49) rotate(${turn})" stroke="${fill}" stroke-width="5" stroke-linejoin="round"/>`;
  const board = (used, count) => {
    const tiles = TRACK.map((at, sq) => {
      const c = Math.floor(sq / 13), k = sq % 13;
      if (k === 0) return tile(at, HEX[c], `<circle cx="50" cy="49" r="33" fill="${CREAM}" opacity=".95"/>${sym(NAMES[c], 50, 50, 44, HEX[c])}`);
      if (k === 8) return tile(at, '#f9d894', `<path d="${STAR}" transform="translate(50 49) scale(3.3) translate(-12 -12)" fill="#f4b53f" stroke="#b9741a" stroke-width="1.1" stroke-linejoin="round"/>`);
      if (k === 11) { const n = (c + 1) % 4; return tile(at, CREAM, arrow([0, 90, 180, 270][n], light(HEX[n], 0.15))); }
      return tile(at, sq % 2 ? '#fbe9c8' : CREAM);
    }).join('');
    const lanes = LANE.map((l, c) => l.map((at, i) => tile(at, light(HEX[c], 0.08 + i * 0.03), `<circle cx="50" cy="49" r="${7 + i * 2}" fill="#fff" opacity=".5"/>`)).join('')).join('');
    const yards = YARDS.map(([x, y], c) => {
      const on = used.includes(c), hex = on ? HEX[c] : mix(HEX[c], 200, 0.42), n = count === 2 ? [[2, 2.95], [4, 2.95]] : NEST.map(([a, b]) => [a + 0.5, b + 0.5]);
      const print = [[48, 48], [552, 48], [48, 552], [552, 552]].map(([a, b]) => sym(NAMES[c], a, b, 44, '#fff', 'opacity=".5"')).join('');
      return `<g transform="translate(${x * 100} ${y * 100})"><rect x="8" y="12" width="584" height="584" rx="46" fill="#000" opacity=".3"/><rect x="8" y="8" width="584" height="582" rx="46" fill="${hex}"/><rect x="8" y="8" width="584" height="582" rx="46" fill="url(#felt)"/>
        <rect x="22" y="22" width="556" height="554" rx="34" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-dasharray="19 15" stroke-linecap="round"/>${print}
        <circle cx="300" cy="304" r="224" fill="#000" opacity=".18"/><circle cx="300" cy="296" r="224" fill="${CREAM}"/><circle cx="300" cy="296" r="206" fill="none" stroke="${hex}" stroke-width="5" stroke-dasharray="15 13" stroke-linecap="round" opacity=".55"/>
        ${on ? n.map(([a, b]) => `<ellipse cx="${a * 100}" cy="${b * 100 + 39}" rx="66" ry="50" fill="${light(hex, 0.62)}"/><ellipse cx="${a * 100}" cy="${b * 100 + 37}" rx="66" ry="46" fill="${light(hex, 0.35)}"/><ellipse cx="${a * 100}" cy="${b * 100 + 40}" rx="50" ry="33" fill="${hex}"/><ellipse cx="${a * 100}" cy="${b * 100 + 44}" rx="44" ry="26" fill="${dark(hex, 0.16)}"/>`).join('') : ''}</g>`;
    }).join('');
    const tri = ['600,600 750,750 600,900', '600,600 750,750 900,600', '900,600 750,750 900,900', '600,900 750,750 900,900'].map((p, c) => `<polygon points="${p}" fill="${HEX[c]}" stroke="${CREAM}" stroke-width="7" stroke-linejoin="round"/>`).join('');
    const cottage = `<g transform="translate(750 750)"><circle r="75" fill="#000" opacity=".2" cy="5"/><circle r="73" fill="#f4b53f" stroke="${CREAM}" stroke-width="7"/><circle class="lamp" r="62" fill="#ffe49a"/>
      <path d="M17 -20V-42H30V-10Z" fill="#6b3f26"/><rect x="-34" y="-10" width="68" height="46" rx="4" fill="${CREAM}"/><path d="M-46 -5L0 -42L46 -5Z" fill="#c4512f" stroke="#8f331e" stroke-width="5" stroke-linejoin="round"/><path d="M-10 36V16a10 10 0 0 1 20 0V36Z" fill="#6b3f26"/><rect x="-28" y="6" width="13" height="14" rx="2" fill="#ffb72e"/><rect x="15" y="6" width="13" height="14" rx="2" fill="#ffb72e"/></g>`;
    return `<svg viewBox="0 0 1500 1500" aria-hidden="true"><defs><pattern id="felt" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 6H9M13 18H22" stroke="#fff" stroke-opacity=".1" stroke-width="3"/><path d="M12 8H20M2 21H8" stroke="#000" stroke-opacity=".07" stroke-width="3"/></pattern></defs>
      <rect width="1500" height="1500" rx="46" fill="#5a3320"/>${yards}<rect x="597" y="0" width="306" height="1500" fill="${DARK}"/><rect x="0" y="597" width="1500" height="306" fill="${DARK}"/>${tiles}${lanes}${tri}${cottage}</svg>`;
  };

  /* ---------- little wooden people ---------- */
  // a different hat for every color, so that nobody has to rely on the color
  const HAT = {
    red: (c) => `<path d="M27 8C27 -14 73 -14 73 8Z" fill="${dark(c)}"/><rect x="24" y="2" width="52" height="11" rx="5.5" fill="${CREAM}" stroke="${dark(c, 0.45)}" stroke-width="3"/><circle cx="50" cy="-14" r="9" fill="${CREAM}" stroke="${dark(c, 0.45)}" stroke-width="3"/>`,
    green: (c) => `<path d="M50 5Q49 -8 50 -13" stroke="${dark(c, 0.4)}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M50 -10C38 -30 24 -26 21 -20C27 -8 40 -6 50 -10ZM50 -10C60 -34 76 -30 80 -23C74 -9 62 -6 50 -10Z" fill="#9bd36a" stroke="${dark(c, 0.4)}" stroke-width="3" stroke-linejoin="round"/>`,
    yellow: (c) => `<path d="M28 9L23 -17L38 -6L50 -24L62 -6L77 -17L72 9Z" fill="#fff0a8" stroke="${dark(c, 0.4)}" stroke-width="4" stroke-linejoin="round"/><circle cx="50" cy="-1" r="4" fill="#cf4030"/>`,
    blue: (c) => `<path d="M26 9C26 -14 48 -24 66 -18C82 -13 86 -2 86 8C78 -2 72 0 74 9Z" fill="${dark(c)}"/><rect x="23" y="3" width="54" height="11" rx="5.5" fill="${CREAM}" stroke="${dark(c, 0.45)}" stroke-width="3"/><circle cx="86" cy="10" r="8" fill="${CREAM}" stroke="${dark(c, 0.45)}" stroke-width="3"/>`,
  };
  const eye = (x) => `<ellipse cx="${x}" cy="29" rx="6.6" ry="8" fill="#fff"/><circle class="pupil" cx="${x}" cy="30.5" r="4" fill="${INK}"/>`;
  const FACE = `<g fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
    <g class="f awake"><g class="eyes" stroke="none">${eye(40)}${eye(60)}</g><path d="M45 41Q50 45 55 41"/></g>
    <g class="f asleep"><path d="M34 30Q40 35 45 30M55 30Q60 35 66 30"/><ellipse cx="50" cy="41" rx="3" ry="2.4" fill="${INK}" stroke="none"/></g>
    <g class="f happy"><path d="M34 31Q40 23 45 31M55 31Q60 23 66 31"/><path d="M42 38Q50 50 58 38Z" fill="#7d1f2a"/></g>
    <g class="f shock"><g stroke-width="2.5" fill="#fff"><circle cx="38" cy="27" r="10"/><circle cx="62" cy="27" r="10"/></g><g fill="${INK}" stroke="none"><circle cx="38" cy="27" r="3"/><circle cx="62" cy="27" r="3"/></g><ellipse cx="50" cy="43" rx="5.5" ry="6.5" fill="#7d1f2a" stroke="none"/></g>
    <g class="f dizzy"><path d="M34 24L45 34M45 24L34 34M55 24L66 34M66 24L55 34"/><path d="M41 43Q44 38 48 43T55 43T60 42"/></g>
    <g class="f sad"><path d="M33 26L44 23M56 23L67 26" stroke-width="3"/><g fill="${INK}" stroke="none"><circle cx="40" cy="31" r="4"/><circle cx="60" cy="31" r="4"/></g><path d="M44 45Q50 39 56 45"/></g></g>`;
  const BODY = 'M22 88C19 70 33 66 36 51C22 43 22 5 50 5C78 5 78 43 64 51C67 66 81 70 78 88C78 99 22 99 22 88Z';
  const person = (color) => {
    const c = Cozy.COLORS[color].hex;
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="${BODY}" fill="${CREAM}" stroke="${CREAM}" stroke-width="13" stroke-linejoin="round"/><path d="${BODY}" fill="${c}" stroke="${dark(c, 0.45)}" stroke-width="3.5"/>
      <path d="M22 88C19 70 33 66 36 51L42 54C40 70 30 74 30 93C24 92 22 91 22 88Z" fill="#fff" opacity=".2"/><path d="M78 88C81 70 67 66 64 51L58 54C61 70 70 74 69 93C75 92 78 91 78 88Z" fill="#000" opacity=".16"/>
      <ellipse cx="50" cy="31" rx="21" ry="18" fill="${light(c, 0.72)}"/><circle cx="33" cy="38" r="3.6" fill="#f08a6a" opacity=".7"/><circle cx="67" cy="38" r="3.6" fill="#f08a6a" opacity=".7"/>${sym(color, 50, 75, 30, '#fff')}${HAT[color](c)}${FACE}</svg>`;
  };

  /* ---------- who sleeps in a yard that nobody plays ---------- */
  const fur = (a, b) => `<ellipse cx="0" cy="62" rx="150" ry="38" fill="${b}" opacity=".35"/><g class="snooze"><path d="M-118 34C-130 -40 -40 -72 30 -56C104 -42 132 6 112 44C90 70 -96 72 -118 34Z" fill="${a}" stroke="${INK}" stroke-width="6"/><path d="M-10 -58Q0 -34 -6 -18M26 -56Q36 -32 30 -14M60 -44Q70 -24 62 -6" fill="none" stroke="${b}" stroke-width="13" stroke-linecap="round"/>
    <path class="tail" d="M108 34C120 66 40 74 -24 64" fill="none" stroke="${INK}" stroke-width="34" stroke-linecap="round"/><path class="tail" d="M108 34C120 66 40 74 -24 64" fill="none" stroke="${a}" stroke-width="23" stroke-linecap="round"/></g>
    <g class="cathead"><path d="M-128 -20L-134 -66L-98 -44L-66 -46L-34 -68L-36 -20C-32 28 -128 30 -128 -20Z" fill="${a}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M-108 -14Q-100 -6 -92 -14M-72 -14Q-64 -6 -56 -14" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M-87 0H-77L-82 6Z" fill="#e87d7d" stroke="${INK}" stroke-width="3"/><path d="M-104 6L-138 0M-104 12L-136 14M-60 6L-26 0M-60 12L-28 14" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".6"/></g>`;
  const pet = (corner) => `<svg viewBox="-200 -160 400 320" aria-hidden="true">${corner === 3 ? fur('#e8a24c', '#c4742a') : fur('#a9a6a4', '#767270')}</svg>`;

  const ICON = {
    capture: '<path d="M12 1l2.6 5.5L20 4l-1.5 5.6L24 12l-5.5 2.4L20 20l-5.4-2.5L12 23l-2.6-5.5L4 20l1.5-5.6L0 12l5.500-2.400L4 4l5.400 2.500z"/>',
    safe: '<path d="M12 1.500l9 3.200v6.800c0 5.500-3.700 9.200-9 11.200-5.300-2-9-5.700-9-11.200V4.700z"/><path d="M7.500 12l3.200 3.200 6-6.500" class="cut"/>',
    home: '<path d="M12 2L1 11.500h3V21h6v-6h4v6h6v-9.500h3z"/>',
    risk: '<path d="M12 1.500L23.500 22H.5z"/><path d="M12 9v6M12 18.200v.1" class="cut"/>',
    calm: '<path d="M4 9h9V3l9 9-9 9v-6H4z"/>',
  };
  ICON.lane = ICON.safe;
  const icon = (kind) => `<svg class="kind ${kind}" viewBox="0 0 24 24" aria-hidden="true">${ICON[kind]}</svg>`;
  window.LudoArt = { NAMES, HEX, TRACK, LANE, YARDS, HOME, spot, board, person, pet, icon, light, dark };
})();
