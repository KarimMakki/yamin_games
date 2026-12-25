/* The market square: what stands where, where people can walk, and what they can do at each place. Pure data and geometry. */
(function (root) {
  'use strict';
  const hyp = (a, b) => Math.sqrt(a * a + b * b); // Math.hypot is slow
  const W = 1800, H = 1010, R = 15; // R: how much room a villager's feet take. Below BOUNDS.b is a hedge, where the TV writes its messages
  const BOUNDS = { l: 44, r: 1756, t: 232, b: 922 };
  /** Things nobody walks through: ellipses { x, y, rx, ry } and boxes { x0, y0, x1, y1 }. */
  const SOLIDS = [
    { id: 'fountain', x: 900, y: 560, rx: 112, ry: 58 },
    { id: 'pond', x: 1500, y: 846, rx: 168, ry: 56 },
    { id: 'news', x0: 560, y0: 376, x1: 690, y1: 442 },
    { id: 'cat', x: 1212, y: 452, rx: 30, ry: 18 },
    { id: 'post', x: 300, y: 470, rx: 20, ry: 13 },
    { id: 'music', x: 690, y: 806, rx: 34, ry: 20 },
    { id: 'flowers', x0: 1090, y0: 742, x1: 1230, y1: 776 },
  ];
  /* What people do here. zone: 'ring' is a band around the solid thing, 'box' a rectangle, 'line' a counter with a queue.
     time: how long it takes, cap: how many at once, face: what they look at. carry: what they hold afterwards. */
  const PLACES = [
    { id: 'bread', name: 'Buy bread', zone: 'line', at: [196, 268], step: [46, 0], n: 7, face: [196, 180], time: 4.2, cap: 1, carry: 'bread' },
    { id: 'cheese', name: 'Buy cheese', zone: 'line', at: [1604, 268], step: [-46, 0], n: 7, face: [1604, 180], time: 4.2, cap: 1, carry: 'cheese' },
    { id: 'bell', name: 'Ring the bell', zone: 'box', box: [838, 236, 962, 296], face: [900, 236], time: 4, cap: 3 },
    { id: 'fountain', name: 'Make a wish', zone: 'ring', of: 'fountain', band: 46, time: 4.6, cap: 9 },
    { id: 'ducks', name: 'Feed the ducks', zone: 'ring', of: 'pond', band: 46, time: 5.4, cap: 9 },
    { id: 'news', name: 'Read the news', zone: 'box', box: [556, 442, 694, 506], face: [625, 400], time: 6, cap: 5 },
    { id: 'cat', name: 'Pet the cat', zone: 'ring', of: 'cat', band: 46, time: 5, cap: 5 },
    { id: 'post', name: 'Post a letter', zone: 'ring', of: 'post', band: 44, time: 4, cap: 4 },
    { id: 'music', name: 'Clap for the fiddler', zone: 'ring', of: 'music', band: 62, time: 6, cap: 9 },
    { id: 'flowers', name: 'Smell the flowers', zone: 'around', of: 'flowers', band: 44, time: 5, cap: 7, carry: 'flower' },
  ];
  /** Dry places: the floor under each roof. */
  const ROOFS = [
    { id: 'west', x0: 84, y0: 232, x1: 580, y1: 326 }, { id: 'east', x0: 1220, y0: 232, x1: 1716, y1: 326 },
    { id: 'hall', x0: 120, y0: 640, x1: 470, y1: 736 }, { id: 'tent', x0: 1390, y0: 566, x1: 1716, y1: 662 },
  ];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), solid = (id) => SOLIDS.find((s) => s.id === id);
  for (const p of PLACES) if (p.of) { p.s = solid(p.of); p.face = p.s.rx ? [p.s.x, p.s.y] : [(p.s.x0 + p.s.x1) / 2, (p.s.y0 + p.s.y1) / 2]; }

  /** How far outside a solid thing a point is, about; negative is inside. */
  const gap = (s, x, y) => {
    if (s.rx) { const dx = x - s.x, dy = y - s.y, d = hyp(dx / s.rx, dy / s.ry); if (d < 1e-6) return -s.ry; const k = 1 - 1 / d; return hyp(dx, dy) * k; }
    const dx = Math.max(s.x0 - x, 0, x - s.x1), dy = Math.max(s.y0 - y, 0, y - s.y1); return dx || dy ? hyp(dx, dy) : -Math.min(x - s.x0, s.x1 - x, y - s.y0, s.y1 - y);
  };
  const inZone = (p, x, y) => {
    if (p.zone === 'line') return hyp(x - p.at[0], y - p.at[1]) < 27;
    if (p.zone === 'box') return x >= p.box[0] && y >= p.box[1] && x <= p.box[2] && y <= p.box[3];
    return gap(p.s, x, y) < p.band;
  };
  const placeAt = (x, y) => { for (let i = 0; i < PLACES.length; i++) if (inZone(PLACES[i], x, y)) return i; return -1; };
  const roofAt = (x, y) => ROOFS.findIndex((r) => x > r.x0 - 6 && x < r.x1 + 6 && y > r.y0 - 6 && y < r.y1 + 6);
  /** Keeps feet out of solid things and inside the square. Changes b.x and b.y. */
  const settle = (b) => {
    for (const s of SOLIDS) {
      if (s.rx) { const ax = s.rx + R, ay = s.ry + R, dx = b.x - s.x, dy = b.y - s.y, d = hyp(dx / ax, dy / ay); if (d < 1) { if (d < 1e-6) { b.y = s.y + ay; continue; } b.x = s.x + dx / d; b.y = s.y + dy / d; } }
      else if (b.x > s.x0 - R && b.x < s.x1 + R && b.y > s.y0 - R && b.y < s.y1 + R) { const m = [b.x - s.x0 + R, s.x1 + R - b.x, b.y - s.y0 + R, s.y1 + R - b.y], k = m.indexOf(Math.min(...m)); if (k === 0) b.x = s.x0 - R; if (k === 1) b.x = s.x1 + R; if (k === 2) b.y = s.y0 - R; if (k === 3) b.y = s.y1 + R; }
    }
    b.x = clamp(b.x, BOUNDS.l, BOUNDS.r); b.y = clamp(b.y, BOUNDS.t, BOUNDS.b);
  };

  /* ---------- finding a way: A* on a small grid, then only the corners that matter ---------- */
  const C = 24, GW = Math.ceil(W / C), GH = Math.ceil(H / C), open = new Uint8Array(GW * GH);
  const free = (x, y) => x >= BOUNDS.l && x <= BOUNDS.r && y >= BOUNDS.t && y <= BOUNDS.b && SOLIDS.every((s) => gap(s, x, y) > R + 1);
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) open[j * GW + i] = free(i * C + C / 2, j * C + C / 2) ? 1 : 0;
  const cell = (x, y) => clamp(Math.floor(y / C), 0, GH - 1) * GW + clamp(Math.floor(x / C), 0, GW - 1), mid = (c) => [(c % GW) * C + C / 2, Math.floor(c / GW) * C + C / 2];
  const nearOpen = (c) => { if (open[c]) return c; const cx = c % GW, cy = Math.floor(c / GW); for (let r = 1; r < 9; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const x = cx + i, y = cy + j; if (Math.max(Math.abs(i), Math.abs(j)) === r && x >= 0 && y >= 0 && x < GW && y < GH && open[y * GW + x]) return y * GW + x; } return c; };
  const clear = (x0, y0, x1, y1) => { const d = hyp(x1 - x0, y1 - y0), n = Math.ceil(d / 10); for (let i = 1; i < n; i++) { const k = i / n, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k; for (const s of SOLIDS) if (gap(s, x, y) < R - 2) return false; } return true; };
  const cost = new Float32Array(GW * GH), from = new Int32Array(GW * GH), mark = new Int32Array(GW * GH), shut = new Int32Array(GW * GH); let stamp = 0;
  const path = (x0, y0, x1, y1) => {
    if (clear(x0, y0, x1, y1)) return [[x1, y1]];
    const a = nearOpen(cell(x0, y0)), z = nearOpen(cell(x1, y1)), zx = z % GW, zy = Math.floor(z / GW), heap = []; stamp++;
    const guess = (c) => { const dx = Math.abs((c % GW) - zx), dy = Math.abs(Math.floor(c / GW) - zy); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    const push = (f, c) => { let i = heap.push([f, c]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let i = 0; ;) { let m = i; const l = 2 * i + 1; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
    cost[a] = 0; mark[a] = stamp; from[a] = -1; push(guess(a), a); let found = false;
    while (heap.length) {
      const c = pop(); if (shut[c] === stamp) continue; shut[c] = stamp; if (c === z) { found = true; break; } const cx = c % GW, cy = Math.floor(c / GW);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const x = cx + i, y = cy + j; if (x < 0 || y < 0 || x >= GW || y >= GH) continue; const n = y * GW + x; if (!open[n] || shut[n] === stamp) continue; if (i && j && (!open[cy * GW + x] || !open[y * GW + cx])) continue; const v = cost[c] + (i && j ? 1.414 : 1); if (mark[n] !== stamp || v < cost[n]) { mark[n] = stamp; cost[n] = v; from[n] = c; push(v + guess(n), n); } }
    }
    if (!found) return [[x1, y1]];
    const cells = []; for (let c = z; c !== -1; c = from[c]) cells.push(mid(c)); cells.reverse(); cells.push([x1, y1]);
    const out = []; let px = x0, py = y0; for (let i = 0; i < cells.length;) { let k = i; while (k + 1 < cells.length && clear(px, py, ...cells[k + 1])) k++; out.push(cells[k]); [px, py] = cells[k]; i = k + 1; } return out;
  };

  /** Somewhere to stand at a place, with nobody exactly there. taken(x, y) says whether a spot is in use. */
  const standAt = (p, random, taken = () => false) => {
    let best = null;
    for (let k = 0; k < 14; k++) {
      let x, y;
      if (p.zone === 'line') { x = p.at[0] + (random() - 0.5) * 16; y = p.at[1] + (random() - 0.5) * 12; }
      else if (p.zone === 'box') { x = p.box[0] + 10 + random() * (p.box[2] - p.box[0] - 20); y = Math.max(BOUNDS.t + 4, p.box[1] + R + 3) + random() * (p.box[3] - Math.max(BOUNDS.t, p.box[1] + R) - 12); }
      else if (p.s.rx) { const a = random() * 6.2832, d = R + 4 + random() * (p.band - R - 10); x = p.s.x + Math.cos(a) * (p.s.rx + d); y = p.s.y + Math.sin(a) * (p.s.ry + d); }
      else { const d = R + 4 + random() * (p.band - R - 10), w = p.s.x1 - p.s.x0; x = p.s.x0 + random() * w; y = random() < 0.35 ? p.s.y0 - d : p.s.y1 + d; }
      if (!free(x, y) || !inZone(p, x, y)) continue; best = [x, y]; if (!taken(x, y)) break;
    }
    return best || (p.zone === 'line' ? p.at : [p.face[0], p.face[1] + 90]);
  };
  const slot = (p, k) => [p.at[0] + p.step[0] * k, p.at[1] + p.step[1] * k];
  const anywhere = (random) => { for (let k = 0; k < 60; k++) { const x = BOUNDS.l + random() * (BOUNDS.r - BOUNDS.l), y = BOUNDS.t + random() * (BOUNDS.b - BOUNDS.t); if (free(x, y)) return [x, y]; } return [900, 700]; };
  const api = { W, H, R, BOUNDS, SOLIDS, PLACES, ROOFS, gap, inZone, placeAt, roofAt, settle, free, clear, path, standAt, slot, anywhere, clamp };
  if (typeof module !== 'undefined') module.exports = api; else (root.Crowd = root.Crowd || {}).square = api;
})(typeof window === 'undefined' ? globalThis : window);
