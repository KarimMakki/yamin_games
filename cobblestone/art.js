/* All Cobblestone artwork, drawn as SVG text: an icon for every space, pawns, houses, and the cobbled square. */
(function () {
  'use strict';
  const D = '#3d2216', svg = (box, inside, cls = '') => `<svg viewBox="${box}"${cls ? ` class="${cls}"` : ''} aria-hidden="true">${inside}</svg>`;
  const p = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`, c = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
  const r = (x, y, w, h, fill, rx = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${more}/>`;
  const line = (d, color = D, w = 2.5) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const tram = r(8, 11, 32, 25, '#cf4030', 5) + r(8, 26, 32, 5, '#f4b53f') + r(12, 15, 7, 8, '#ffe7a8', 1.5) + r(20.5, 15, 7, 8, '#ffe7a8', 1.5) + r(29, 15, 7, 8, '#ffe7a8', 1.5) + c(16, 38, 4, D) + c(32, 38, 4, D) + line('M24 11V5M17 5h14') + line('M4 43h40', '#8a6a52', 2);
  const envelope = r(5, 12, 38, 26, '#fffaf0', 3, `stroke="${D}" stroke-width="2"`) + line('M6 14l18 14 18-14', D, 2) + c(24, 27, 5.5, '#cf4030') + p('M24 23.6l1 2.2 2.4.2-1.8 1.6.6 2.3-2.2-1.2-2.2 1.2.6-2.3-1.8-1.6 2.4-.2z', '#ffe0d0');
  const chest = p('M7 22a10 10 0 0 1 10-11h14a10 10 0 0 1 10 11z', '#a8653a') + r(7, 22, 34, 17, '#8a4d2b', 2) + r(7, 20, 34, 4, '#f4b53f') + r(20, 19, 8, 10, '#f4b53f', 2) + c(24, 24, 1.8, D) + c(15, 12, 4, '#ffd57f', 'stroke="#b9741a" stroke-width="1.5"') + c(32, 10, 4, '#ffd57f', 'stroke="#b9741a" stroke-width="1.5"') + r(11, 24, 3, 15, '#6b3f26') + r(34, 24, 3, 15, '#6b3f26');
  const ICONS = [
    /* 0 gate */ p('M6 42V18a18 14 0 0 1 36 0v24h-9V26a9 9 0 0 0-18 0v16z', '#b98a5c') + r(4, 12, 9, 6, '#8a5a3b', 1) + r(35, 12, 9, 6, '#8a5a3b', 1) + r(19.5, 4, 9, 6, '#8a5a3b', 1) + c(24, 21, 4, '#ffd57f') + c(24, 21, 7, '#ffd57f', 'opacity=".35"') + line('M24 13v4', D, 2) + line('M4 43h40', '#6b3f26', 3),
    /* 1 boot */ p('M15 6h14v19c5 2 11 3 11 9v3H15z', '#8a5a3b') + r(14, 36, 27, 5, D, 2) + r(13, 5, 18, 5, '#a9744f', 2) + line('M29 15h-5M29 20h-5', '#f6dfb8', 2) + line('M4 41c3-3 5 2 8 0', '#6f9aa8', 2.5),
    /* 2 */ chest,
    /* 3 barrel */ p('M14 6h20c5 12 5 24 0 36H14C9 30 9 18 14 6z', '#b9773f') + line('M20 6c-3 12-3 24 0 36M28 6c3 12 3 24 0 36', '#8a5230', 1.8) + line('M11.5 15h25M11.5 33h25', '#4d4a4a', 3.2) + c(24, 24, 2.6, D),
    /* 4 town tax */ p('M12 6h20l5 5v31H12z', '#fffaf0', `stroke="${D}" stroke-width="2"`) + line('M17 15h11M17 21h14M17 27h8', '#a58a72', 2) + c(32, 34, 8, '#f4b53f', 'stroke="#b9741a" stroke-width="2"') + line('M29 34h6M32 31v6', '#8a5210', 2),
    tram,
    /* 6 duck */ p('M8 27c4 0 6 1 9 0 1-4-1-6-1-10a8 8 0 0 1 16 0c0 3-1 5 0 7 6 0 9 4 8 8-1 6-8 8-16 8S9 36 8 27z', '#f6c945') + p('M32 15l8 3-8 3z', '#e07b28') + c(26, 15, 1.8, D) + line('M18 32c4 3 9 2 12-1', '#d99a1c', 2.5) + line('M4 41c4-3 6 2 10 0s6 2 10 0 6 2 10 0 6 2 10 0', '#4f93b0', 2.5),
    envelope,
    /* 8 willow */ line('M25 43c1-8-1-14 0-22', '#7a4d2e', 5) + p('M24 5C12 5 6 13 7 24c0 5-1 8-2 12 3-1 5-4 5-8 1 5 0 8-1 11 4-2 6-6 6-11 1 4 2 7 1 11 3-3 4-7 4-12h9c0 5 1 9 4 12-1-4 0-7 1-11 0 5 2 9 6 11-1-3-2-6-1-11 0 4 2 7 5 8-1-4-2-7-2-12C43 13 36 5 24 5z', '#6fa352') + p('M24 5C16 5 10 9 8 16c6-5 14-6 20-4 5 1 9 4 12 7C39 10 33 5 24 5z', '#86bb66'),
    /* 9 boat */ p('M25 5v23H8z', '#fffaf0', `stroke="${D}" stroke-width="1.8" stroke-linejoin="round"`) + p('M28 10v18h12z', '#cf4030') + p('M6 31h36l-6 9H12z', '#8a5230') + line('M4 43c4-3 6 2 10 0s6 2 10 0 6 2 10 0 6 2 10 0', '#4f93b0', 2.5),
    /* 10 lock-up */ r(7, 7, 34, 34, '#8f8478', 4) + r(12, 12, 24, 24, '#3a3231', 3) + c(24, 25, 9, '#ffd57f', 'opacity=".28"') + line('M17 12v24M24 12v24M31 12v24', '#c9c0b5', 3) + line('M12 24h24', '#c9c0b5', 2.5),
    /* 11 ribbon */ p('M24 20C16 8 6 9 6 17s10 8 18 5c8 3 18 3 18-5S32 8 24 20z', '#d95f97') + p('M22 22L12 42l7-3 3 4 4-20zM26 22l10 20-7-3-3 4-4-20z', '#c04a80') + r(19.5, 16.5, 9, 8, '#f08fb8', 3),
    /* 12 lamp works */ c(24, 19, 17, '#ffd57f', 'opacity=".35"') + p('M24 5a13 13 0 0 1 8 23c-2 2-2 3-2 5H18c0-2 0-3-2-5a13 13 0 0 1 8-23z', '#ffe08c', `stroke="${D}" stroke-width="2"`) + line('M20 21l4 4 4-4M24 25v8', '#cf7a1c', 2) + r(18, 34, 12, 4, '#8a7d70', 1) + r(19.5, 38, 9, 4, '#5d534a', 2),
    /* 13 toy horse */ p('M12 17l7-8 3 4c6 2 8 5 9 9h5c4 0 5 3 5 7h-5l1 8h-5l-2-7H20l-3 7h-5l2-12c-1-3 0-5 1-7l-4 2z', '#c98a4e') + p('M21 12c5 1 8 5 9 10h-4c-1-4-3-7-6-8z', '#cf4030') + c(17.5, 16, 1.3, D) + line('M6 37c10 8 26 8 36 0', '#2f72b3', 3.5),
    /* 14 carousel */ p('M24 4L6 17h36z', '#d95f97') + p('M24 4l-6 13h12z', '#fff1d6') + r(6, 16, 36, 5, '#f4b53f', 2) + line('M13 21v17M35 21v17M24 21v17', '#a9744f', 2.5) + p('M15 29c3-3 5-1 7 0v5h-7zM27 29c3-3 5-1 7 0v5h-7z', '#4d8f80') + r(7, 37, 34, 5, '#8a5230', 2) + c(24, 4, 2.3, '#cf4030'),
    tram,
    /* 16 bread */ p('M6 28c0-9 6-14 18-14s18 5 18 14c0 5-2 8-5 8H11c-3 0-5-3-5-8z', '#d9954a') + p('M9 26c1-6 6-9 15-9s14 3 15 9c-9-3-21-3-30 0z', '#eab56c') + line('M16 19l3 6M24 18l2 6M32 19l2 6', '#a8622a', 2.5) + line('M17 9c-2-3 2-3 0-6M26 9c-2-3 2-3 0-6', '#b7a08c', 2),
    chest,
    /* 18 cinnamon bun */ c(24, 25, 17, '#d99a55') + line('M24 25c0-3 5-3 5 1 0 6-10 6-10-1 0-9 15-9 15 1 0 12-21 12-21-1', '#9a5526', 3) + line('M12 15c5-6 13-8 20-4', '#fff6e6', 3.5) + line('M37 20c2 5 1 9-1 12', '#fff6e6', 3),
    /* 19 market stall */ r(9, 20, 3, 22, '#8a5230') + r(36, 20, 3, 22, '#8a5230') + p('M8 7h32l4 12H4z', '#fff1d6') + p('M8 7h6l-2 12H4zM20 7h8l1 12H19zM34 7h6l4 12h-8z', '#e07b28') + r(7, 29, 34, 7, '#a9744f', 1) + c(14, 27, 3.5, '#cf4030') + c(21, 27, 3.5, '#6fa352') + c(28, 27, 3.5, '#eeae25') + c(34.5, 27, 3.5, '#cf4030'),
    /* 20 green */ r(21.5, 28, 5, 14, '#7a4d2e') + c(24, 17, 12, '#5a9a52') + c(15, 23, 8, '#4c8a48') + c(33, 23, 8, '#4c8a48') + c(21, 14, 6, '#7ab868') + p('M4 42c8-5 32-5 40 0z', '#86bb66') + r(30, 35, 11, 2.5, '#8a5230', 1) + line('M32 37v4M39 37v4', '#8a5230', 2),
    /* 21 fiddle */ `<g transform="rotate(38 24 24)">` + p('M24 21c-7 0-9 3-9 7 0 2 2 3 2 5s-4 3-4 7c0 5 5 7 11 7s11-2 11-7c0-4-4-5-4-7s2-3 2-5c0-4-2-7-9-7z', '#b5562a') + r(22, 3, 4, 30, '#3a2a22', 1) + r(20, 1, 8, 5, '#8a4320', 2) + r(20, 38, 8, 2.5, '#3a2a22', 1) + line('M23 6v32M25 6v32', '#f6dfb8', .7) + '</g>',
    envelope,
    /* 23 theatre */ r(5, 6, 38, 35, '#5a2320', 3) + r(9, 11, 30, 25, '#ffd98a') + p('M5 6h38v7c-4 4-8 4-11 0-3 4-13 4-16 0-3 4-7 4-11 0z', '#cf4030') + p('M7 11h9c0 11-3 18-9 24zM41 11h-9c0 11 3 18 9 24z', '#b83225') + c(24, 25, 5.5, '#fff6e6') + line('M22 27c1 1.4 3 1.4 4 0', D, 1.4) + c(22, 24, .9, D) + c(26, 24, .9, D) + r(5, 36, 38, 5, '#8a5230', 1),
    /* 24 lantern */ c(24, 26, 19, '#ffd57f', 'opacity=".35"') + p('M14 17h20l-3 21H17z', '#ffe7a8', `stroke="${D}" stroke-width="2.4" stroke-linejoin="round"`) + p('M11 17l13-9 13 9z', '#4a3630') + r(15, 38, 18, 4, '#4a3630', 1.5) + p('M24 22c4 5 4 10 0 11-4-1-4-6 0-11z', '#f08a24') + line('M24 8V4', '#4a3630', 3),
    tram,
    /* 26 goldsmith */ c(24, 29, 12, 'none', 'stroke="#e0a52a" stroke-width="5"') + c(24, 29, 12, 'none', 'stroke="#ffe39a" stroke-width="1.4"') + p('M17 8h14l4 5-11 10L13 13z', '#8fd0e0') + p('M20 13h8l-4 10z', '#c8eef5') + line('M13 13h22', '#4f93a8', 1.5),
    /* 27 orchard */ p('M24 15c-9-6-17 0-16 11 1 10 8 17 16 14 8 3 15-4 16-14 1-11-7-17-16-11z', '#d1402f') + p('M14 19c-3 3-3 8-1 11', 'none', 'stroke="#f2937f" stroke-width="3" stroke-linecap="round"') + line('M24 16c0-5 1-8 4-11', '#6b3f26', 3) + p('M27 11c3-6 9-6 12-4-2 5-7 7-12 4z', '#6fa352'),
    /* 28 mill */ c(24, 23, 17, 'none', 'stroke="#8a5230" stroke-width="4"') + line('M24 6v34M7 23h34M12 11l24 24M36 11L12 35', '#a9744f', 3) + c(24, 23, 4.5, '#6b3f26') + p('M3 37c4-3 6 2 10 0s7 2 11 0 7 2 11 0 6 2 10 0v7H3z', '#6fb0c8'),
    /* 29 honey */ p('M12 17h24c5 6 5 20-3 25H15C7 37 7 23 12 17z', '#e9a62c') + p('M12 17h24l1 3c-1 5-3 5-4 2-1 6-4 7-5 1-1 4-4 4-5 0-2 8-6 6-6-1-2 3-5 2-6-2z', '#ffd873') + r(10, 10, 28, 8, '#8a5230', 3) + r(16, 28, 16, 8, '#fff6e6', 2) + line('M20 32h8', '#8a5230', 2),
    /* 30 caught: whistle */ p('M6 17h22a12 12 0 1 1-12 14L6 27z', '#d8a42c') + c(27, 29, 6, '#7a4d10') + c(27, 29, 3, '#f6dfb8') + r(4, 16, 6, 12, '#b9741a', 1.5) + line('M31 10l3-5M38 14l5-3M24 9V4', '#cf4030', 2.8),
    /* 31 abbey gardens */ line('M24 44V26M24 38c-6 0-9-3-10-7 6-1 9 2 10 7M24 36c5 0 8-2 10-6-6-1-9 1-10 6', '#4c8a48', 3) + c(24, 11, 5.5, '#e88bb2') + c(32, 17, 5.5, '#e88bb2') + c(29, 25, 5.5, '#e88bb2') + c(19, 25, 5.5, '#e88bb2') + c(16, 17, 5.5, '#e88bb2') + c(24, 19, 5, '#f4c64a'),
    /* 32 telescope */ line('M23 29L13 43M23 29l10 14M23 29v14', '#8a5230', 3) + `<g transform="rotate(-28 24 22)">` + r(6, 18, 15, 8, '#b9741a', 1) + r(20, 16.5, 13, 11, '#e0a52a', 1) + r(32, 14.5, 9, 15, '#b9741a', 2) + '</g>' + p('M10 5l1.4 3 3.2.3-2.4 2.2.7 3.2-2.9-1.7-2.8 1.7.7-3.2-2.4-2.2 3.2-.3z', '#f4b53f'),
    chest,
    /* 34 cathedral */ p('M10 42V20l5-14 5 14v6h8v-6l5-14 5 14v22z', '#c3b6a3') + p('M10 20l5-14 5 14zM28 20l5-14 5 14z', '#5f7f94') + c(24, 31, 4.5, '#ffd57f', `stroke="${D}" stroke-width="1.6"`) + p('M21 42v-3a3 3 0 0 1 6 0v3z', D) + r(13.5, 25, 3, 7, '#7a6a5a', 1.5) + r(31.5, 25, 3, 7, '#7a6a5a', 1.5),
    tram,
    envelope,
    /* 37 castle */ p('M7 42V16h4v4h4v-4h5v4h8v-4h5v4h4v-4h4v26z', '#a79a8c') + p('M17 20V8h4v3h6V8h4v12z', '#8f8274') + p('M19 42v-7a5 5 0 0 1 10 0v7z', D) + r(11, 26, 3.5, 6, '#ffd57f', 1.5) + r(33.5, 26, 3.5, 6, '#ffd57f', 1.5) + line('M24 8V2', D, 2) + p('M24 2l9 2.5L24 7z', '#cf4030'),
    /* 38 jewel tax */ p('M13 9h22l8 11-19 22L5 20z', '#5aa7c8') + p('M13 9l4 11H5zM35 9l-4 11h12zM17 20h14l-7 22z', '#a6dcea') + line('M5 20h38M13 9l4 11 7 22 7-22 4-11', '#2f6f8c', 1.5),
    /* 39 crown */ p('M6 14l9 9 9-15 9 15 9-9-4 24H10z', '#f4b53f', 'stroke="#b9741a" stroke-width="2" stroke-linejoin="round"') + r(10, 35, 28, 6, '#d98e1c', 2) + c(24, 28, 3.2, '#cf4030') + c(15, 30, 2.2, '#2f72b3') + c(33, 30, 2.2, '#2f72b3') + c(24, 7, 2.6, '#ffe39a') + c(6, 13, 2.4, '#ffe39a') + c(42, 13, 2.4, '#ffe39a'),
  ];

  const shade = (hex, k) => '#' + [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0'); }).join('');
  const win = (x, y, w = 4.4, h = 6) => `<rect class="pane" x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2.2}"/>`;
  const Art = {
    icon: (at) => svg('0 0 48 48', ICONS[at]),
    house: () => svg('0 0 24 26', r(16.5, 2, 3.5, 8, '#6b3f26') + r(3, 11, 18, 15, '#fff1d6', 0, `stroke="${D}" stroke-width="1.4"`) + p('M0.6 12.5L12 1.5l11.4 11z', '#3f8f4f', `stroke="${D}" stroke-width="1.4" stroke-linejoin="round"`) + win(5.5, 14) + win(14, 14) + p('M10 26v-4.5a2 2 0 0 1 4 0V26z', '#8a4d2b'), 'house'),
    hotel: () => svg('0 0 44 34', r(3, 11, 38, 23, '#fff1d6', 0, `stroke="${D}" stroke-width="1.6"`) + p('M1 12L9 3h26l8 9z', '#cf4030', `stroke="${D}" stroke-width="1.6" stroke-linejoin="round"`) + win(6.5, 15, 5, 7) + win(14, 15, 5, 7) + win(25, 15, 5, 7) + win(32.5, 15, 5, 7) + r(13, 24, 18, 3.4, '#f4b53f', 1) + p('M18.5 34v-6h7v6z', '#8a4d2b') + r(7, 26, 5, 5, '#c79b6b', 1) + r(32, 26, 5, 5, '#c79b6b', 1), 'hotel'),
    pawn: (color) => { const { hex, symbol } = Cozy.COLORS[color], dark = shade(hex, -0.35);
      return svg('0 0 40 56', `<ellipse cx="20" cy="51" rx="16" ry="4.5" fill="#1c0f08" opacity=".35"/>` + p('M4 47c0-5 5-6 7-12 1-4 1-7 1-10h16c0 3 0 6 1 10 2 6 7 7 7 12 0 6-32 6-32 0z', hex, `stroke="${dark}" stroke-width="1.8"`) + p('M27 27c1 9 2 13 7 18 1 2 0 4-5 5 1-7-3-13-4-23z', '#000', 'opacity=".14"') + `<ellipse cx="20" cy="26" rx="10.5" ry="3.6" fill="${shade(hex, 0.25)}" stroke="${dark}" stroke-width="1.6"/>` + c(20, 14, 11.5, hex, `stroke="${dark}" stroke-width="1.8"`) + `<ellipse cx="15.5" cy="8.5" rx="4.2" ry="2.6" fill="#fff" opacity=".5" transform="rotate(-30 15.5 8.5)"/>` + `<g transform="translate(12.2 32) scale(.65)"><path d="${symbol}" fill="#fff"/></g>`); },
    coin: () => svg('0 0 24 24', c(12, 12, 11, '#b9741a') + c(12, 11, 10, '#f4b53f') + c(12, 11, 7, 'none', 'stroke="#d98e1c" stroke-width="1.6"') + p('M8 15V9.5L12 7l4 2.5V15z', '#b9741a'), 'coin'),
    post: () => svg('0 0 40 100', `<circle class="halo" cx="20" cy="24" r="20"/>` + line('M20 96V36', '#28150d', 4.5) + r(11, 93, 18, 5, '#28150d', 2) + `<path class="lit" d="M11 36L13.5 15h13L29 36z" stroke="#28150d" stroke-width="2.5" stroke-linejoin="round"/>` + p('M10 15l10-8 10 8z', '#28150d') + line('M12 46h16', '#28150d', 2.5)),
    /** A row of old townhouses at the edge of the square. */
    skyline() {
      const next = Cozy.rng(5), walls = ['#cf6a55', '#f3dcae', '#4d8f80', '#e9b7a0', '#5f86b0', '#e6c070', '#b98a9c', '#f3dcae', '#7f9a6a'], roofs = ['#8c3527', '#a8653a', '#2b5a50', '#8c4a37', '#34506f', '#8a5a2b', '#5d3b52', '#a8653a', '#47603b'], tall = [70, 96, 78, 108, 74, 92, 80, 100, 72]; let out = '', panes = '', x = 0;
      walls.forEach((wall, k) => {
        const w = [48, 44, 50, 40, 52, 44, 46, 42, 48][k], h = tall[k], y = 130 - h, doors = ['#2f6f60', '#cf4030', '#8a4d2b', '#2f72b3', '#eeae25'], rows = Math.floor((h - 34) / 20);
        out += r(x, y, w, h, wall) + r(x + w - 6, y, 6, h, '#000', 0, 'opacity=".12"');
        out += k % 3 === 0 ? p(`M${x - 3} ${y}L${x + w / 2} ${y - 24}L${x + w + 3} ${y}Z`, roofs[k]) : k % 3 === 1 ? p(`M${x - 2} ${y}v-7h8v-7h8v-7h${w - 28}v7h8v7h8v7z`, roofs[k]) : r(x + w - 15, y - 26, 7, 16, roofs[k]) + p(`M${x - 3} ${y}L${x + 7} ${y - 18}H${x + w - 7}L${x + w + 3} ${y}Z`, roofs[k]);
        if (k % 3 === 0) panes += `<circle class="pane" cx="${x + w / 2}" cy="${y - 8}" r="4"/>`;
        for (let q = 0; q < rows; q++) for (const f of [0.27, 0.73]) panes += `<rect class="pane${next() < 0.28 ? ' off' : ''}" x="${x + w * f - 4.5}" y="${y + 8 + q * 20}" width="9" height="12" rx="4.5"/>`;
        out += p(`M${x + w / 2 - 6} 130v-14a6 6 0 0 1 12 0v14z`, doors[k % 5]); x += w;
      });
      return svg(`0 0 ${x} 132`, `<ellipse cx="${x / 2}" cy="131" rx="${x / 2 + 8}" ry="7" fill="#28150d" opacity=".35"/><g class="walls">${out}</g>${panes}`);
    },
    /** The square: rings of worn stones around the middle. */
    square() {
      const next = Cozy.rng(11), tones = ['#c6a780', '#bb9a73', '#d1b48e', '#b08e6a', '#c9ad8b', '#bda283']; let out = '';
      for (let ring = 1, rad = 26; rad < 640; ring++, rad += 34) {
        const n = Math.max(6, Math.round((2 * Math.PI * rad) / 46)), gap = 5 / rad, turn = next();
        for (let i = 0; i < n; i++) {
          const a = ((i + turn) / n) * 2 * Math.PI, b = a + (2 * Math.PI) / n - gap, i0 = rad - 13 + next() * 2, o = rad + 14 - next() * 2, at = (k, t) => `${(450 + k * Math.cos(t)).toFixed(0)} ${(450 + k * Math.sin(t)).toFixed(0)}`;
          const x = 450 + rad * Math.cos(a), y = 450 + rad * Math.sin(a); if (x < -40 || x > 940 || y < -40 || y > 940) continue;
          out += `<path d="M${at(i0, a)}L${at(o, a)}A${rad} ${rad} 0 0 1 ${at(o, b)}L${at(i0, b)}A${rad} ${rad} 0 0 0 ${at(i0, a)}Z" fill="${tones[Math.floor(next() * tones.length)]}" stroke="${tones[Math.floor(next() * tones.length)]}" stroke-width="5" stroke-linejoin="round"/>`;
        }
      }
      return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 900"><rect width="900" height="900" fill="#8f7050"/>${out}</svg>`)}")`;
    },
  };
  window.Art = Art;
})();
