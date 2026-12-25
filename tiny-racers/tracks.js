/* The tracks: corners in, everything a race needs out. Pure geometry, also used by test.js.
   The world is 1600 by 900; the top 74 belong to the scoreboard. y points down, so "right of the road" is (-ty, tx). */
(function (root) {
  'use strict';
  const STEP = 6, HALF = 58, WALL = 14; // half the road, and the border next to it
  const wrap = (v, n) => ((v % n) + n) % n;

  /** Corners [x, y, radius] become straight lines and arcs, then evenly spaced points. */
  const trace = (corners, closed, radius) => {
    const n = corners.length, raw = [];
    const add = (x, y) => { const l = raw.at(-1); if (!l || Math.hypot(l[0] - x, l[1] - y) > 0.01) raw.push([x, y]); };
    corners.forEach(([x, y, r = radius], i) => {
      if (!closed && (i === 0 || i === n - 1)) return add(x, y);
      const a = corners[wrap(i - 1, n)], b = corners[wrap(i + 1, n)], la = Math.hypot(a[0] - x, a[1] - y), lb = Math.hypot(b[0] - x, b[1] - y);
      const ux = (a[0] - x) / la, uy = (a[1] - y) / la, vx = (b[0] - x) / lb, vy = (b[1] - y) / lb, inner = Math.acos(Math.max(-1, Math.min(1, ux * vx + uy * vy)));
      if (inner > 3.1) return add(x, y);
      const cut = Math.min(r / Math.tan(inner / 2), la * 0.5, lb * 0.5), rr = cut * Math.tan(inner / 2), mx = ux + vx, my = uy + vy, ml = Math.hypot(mx, my), far = rr / Math.sin(inner / 2), cx = x + (mx / ml) * far, cy = y + (my / ml) * far;
      const from = Math.atan2(y + uy * cut - cy, x + ux * cut - cx), to = Math.atan2(y + vy * cut - cy, x + vx * cut - cx), turn = Math.atan2(Math.sin(to - from), Math.cos(to - from)), k = Math.max(2, Math.ceil(Math.abs(turn) * rr / 4));
      for (let j = 0; j <= k; j++) add(cx + Math.cos(from + (turn * j) / k) * rr, cy + Math.sin(from + (turn * j) / k) * rr);
    });
    if (closed) raw.push(raw[0]);
    const at = [0]; for (let i = 1; i < raw.length; i++) at.push(at[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const length = at.at(-1), count = Math.round(length / STEP), step = length / count, m = closed ? count : count + 1, X = new Float64Array(m), Y = new Float64Array(m);
    for (let i = 0, j = 0; i < m; i++) { const s = Math.min(length, i * step); while (j < at.length - 2 && at[j + 1] < s) j++; const k = (s - at[j]) / (at[j + 1] - at[j] || 1); X[i] = raw[j][0] + (raw[j + 1][0] - raw[j][0]) * k; Y[i] = raw[j][1] + (raw[j + 1][1] - raw[j][1]) * k; }
    return finish({ X, Y, n: m, step, length, closed });
  };
  const finish = (p) => {
    const { X, Y, n, closed } = p, TX = (p.TX = new Float64Array(n)), TY = (p.TY = new Float64Array(n)), bend = (p.bend = new Float64Array(n));
    for (let i = 0; i < n; i++) { const a = closed ? wrap(i - 1, n) : Math.max(0, i - 1), b = closed ? (i + 1) % n : Math.min(n - 1, i + 1), dx = X[b] - X[a], dy = Y[b] - Y[a], l = Math.hypot(dx, dy) || 1; TX[i] = dx / l; TY[i] = dy / l; }
    for (let i = 0; i < n; i++) { const a = closed ? wrap(i - 2, n) : Math.max(0, i - 2), b = closed ? (i + 2) % n : Math.min(n - 1, i + 2); bend[i] = Math.asin(Math.max(-1, Math.min(1, TX[a] * TY[b] - TY[a] * TX[b]))) / (4 * p.step); }
    return p;
  };
  /** Where a point is on a path: s along it, d to the right of it, dist from it. Only looks `reach` around `near`, so a road next door is never confused with this one. */
  const project = (p, x, y, near, reach, out = {}) => {
    const { X, Y, n, step, closed } = p, mid = Math.round(near / step), w = Math.ceil(reach / step); let best = Infinity, at = 0;
    for (let j = mid - w; j <= mid + w; j++) { if (!closed && (j < 0 || j >= n)) continue; const i = closed ? wrap(j, n) : j, dx = x - X[i], dy = y - Y[i], q = dx * dx + dy * dy; if (q < best) { best = q; at = i; } }
    const i = at, dx = x - X[i], dy = y - Y[i], tx = p.TX[i], ty = p.TY[i]; let along = dx * tx + dy * ty; const half = step * 0.5; if (along > half && (closed || i < n - 1)) along = half; if (along < -half && (closed || i > 0)) along = -half;
    out.i = i; out.s = closed ? wrap(i * step + along, p.length) : Math.max(0, Math.min(p.length, i * step + along)); out.d = -dx * ty + dy * tx; out.dist = Math.sqrt(best); out.tx = tx; out.ty = ty;
    return out;
  };
  /** The point at distance s and d to the right, with its direction. */
  const point = (p, s, d = 0) => { const { n, step, closed } = p, f = s / step, a = closed ? wrap(Math.floor(f), n) : Math.max(0, Math.min(n - 1, Math.floor(f))), b = closed ? (a + 1) % n : Math.min(n - 1, a + 1), k = closed ? f - Math.floor(f) : Math.max(0, Math.min(1, f - a)), tx = p.TX[a] + (p.TX[b] - p.TX[a]) * k, ty = p.TY[a] + (p.TY[b] - p.TY[a]) * k; return { x: p.X[a] + (p.X[b] - p.X[a]) * k - ty * d, y: p.Y[a] + (p.Y[b] - p.Y[a]) * k + tx * d, tx, ty }; };
  /** The line a good driver takes: as straight as the road allows. One offset per point. */
  const racingLine = (p, room) => {
    const { X, Y, TX, TY, n, closed } = p, o = new Float64Array(n), at = (i) => (closed ? wrap(i, n) : Math.max(0, Math.min(n - 1, i)));
    for (const [k, times] of [[14, 160], [7, 160], [3, 120]]) for (let t = 0; t < times; t++) for (let i = 0; i < n; i++) {
      const a = at(i - k), b = at(i + k), c = at(i - 2 * k), e = at(i + 2 * k), px = (j) => X[j] - TY[j] * o[j], py = (j) => Y[j] + TX[j] * o[j];
      const wx = 0.75 * ((4 * (px(a) + px(b)) - px(c) - px(e)) / 6) + 0.125 * (px(a) + px(b)), wy = 0.75 * ((4 * (py(a) + py(b)) - py(c) - py(e)) / 6) + 0.125 * (py(a) + py(b));
      o[i] += 0.6 * (Math.max(-room, Math.min(room, -(wx - X[i]) * TY[i] + (wy - Y[i]) * TX[i])) - o[i]);
    }
    return o;
  };

  const build = (def) => {
    const main = trace(def.path, true, def.radius || 85), track = { ...def, main, half: HALF, wall: WALL, length: main.length };
    const find = ([x, y]) => project(main, x, y, 0, main.length / 2 + STEP).s;
    // distance 0 is the finish line
    const zero = Math.round(find(def.line) / main.step), roll = (a) => { const b = a.slice(); for (let i = 0; i < main.n; i++) b[i] = a[(i + zero) % main.n]; return b; };
    for (const k of ['X', 'Y', 'TX', 'TY', 'bend']) main[k] = roll(main[k]);
    track.find = find;
    track.line = racingLine(main, HALF - 24);
    const zone = (z) => { const a = find(z.from), b = find(z.to); return { ...z, a, b: b < a ? b + main.length : b }; }, inside = (z, s) => (s >= z.a && s <= z.b) || (s + main.length >= z.a && s + main.length <= z.b);
    track.open = (def.open || []).map(zone); track.bridge = def.bridge ? zone(def.bridge) : null;
    /** Is there no border on this side (1 right, -1 left)? */
    track.isOpen = (s, side) => track.open.some((z) => z.side === side && inside(z, s));
    track.onBridge = (s) => !!track.bridge && inside(track.bridge, s);
    track.cut = null;
    if (def.cut) {
      const path = trace(def.cut.path, false, def.cut.radius || 50), a = find(def.cut.path[0]), b = find(def.cut.path.at(-1));
      track.cut = { ...def.cut, main: path, a, b: b < a ? b + main.length : b, half: def.cut.half || 34, line: new Float64Array(path.n) };
      // the mouth: where the two roads share their tarmac no border may stand
      const mouth = (s) => { const q = point(path, s), r = project(main, q.x, q.y, a + (s / path.length) * (track.cut.b - a), 260); return r.dist; };
      let i = 0, o = path.length; while (i < o && mouth(i) < HALF + WALL * 0.5) i += 3; while (o > i && mouth(o) < HALF + WALL * 0.5) o -= 3; track.cut.in = i; track.cut.out = o;
    }
    track.patches = (def.patches || []).map((p) => ({ rot: 0, ry: p.rx, ...p, cos: Math.cos(p.rot || 0), sin: Math.sin(p.rot || 0) }));
    track.boxes = (def.boxes || []).flatMap((b) => { const s = find(b); return [-36, -12, 12, 36].map((d) => { const q = point(main, s, d * 1.08); return { x: q.x, y: q.y, s, d: d * 1.08 }; }); });
    if (def.train) track.rail = trace(def.train.path, true, def.train.radius || 60);
    return track;
  };

  /* ---------- the five places ---------- */
  const DEFS = [
    {
      id: 'kitchen', name: 'Breakfast Run', place: 'on the kitchen table', short: 'Kitchen', tip: 'Cut through the sugar gap, or keep it clean and go around.',
      path: [[130, 162], [1470, 162], [1470, 392], [1010, 392], [1010, 592], [1470, 592], [1470, 800], [640, 800], [640, 400], [380, 400], [380, 800], [130, 800]], radius: 82, line: [420, 162],
      open: [{ side: -1, from: [1370, 800], to: [760, 800] }],
      cut: { path: [[640, 640], [380, 640]], half: 36, radius: 40 },
      patches: [{ kind: 'sugar', x: 510, y: 640, rx: 92, ry: 34 }, { kind: 'sugar', x: 1240, y: 188, rx: 86, ry: 26, rot: 0.1 }, { kind: 'sugar', x: 1210, y: 566, rx: 72, ry: 24, rot: -0.08 }],
      boxes: [[900, 162], [1240, 392], [1080, 800], [130, 480]],
    },
    {
      id: 'desk', name: 'Homework Desk', place: 'on the writing desk', short: 'Desk', tip: 'Over the book bridge. The pencil lane is short but very narrow.',
      path: [[130, 800], [1000, 800], [1000, 162], [1470, 162], [1470, 800], [1235, 800], [1235, 480], [660, 480], [660, 162], [395, 162], [395, 560], [130, 560]], radius: 84, line: [430, 800],
      bridge: { from: [1000, 640], to: [1000, 320] },
      cut: { path: [[1190, 162], [1290, 162], [1470, 342], [1470, 460]], half: 30, radius: 60 },
      patches: [{ kind: 'ink', x: 860, y: 458, rx: 70, ry: 30, rot: 0.1 }, { kind: 'ink', x: 420, y: 330, rx: 28, ry: 62 }, { kind: 'ink', x: 1445, y: 640, rx: 27, ry: 60 }],
      boxes: [[700, 800], [1090, 162], [1130, 480], [395, 420]],
    },
    {
      id: 'bath', name: 'Bath Time', place: 'on the bathroom floor', short: 'Bath', tip: 'Wet tiles are slippery. Straight through the foam is shorter, but slow.',
      path: [[140, 162], [560, 162], [770, 420], [980, 162], [1470, 162], [1470, 800], [1215, 800], [1180, 430], [960, 480], [900, 800], [600, 800], [560, 430], [330, 430], [330, 800], [130, 800]], radius: 100, line: [330, 162],
      cut: { path: [[540, 162], [1000, 162]], half: 36 },
      patches: [{ kind: 'foam', x: 770, y: 162, rx: 120, ry: 42 }, { kind: 'wet', x: 1450, y: 330, rx: 40, ry: 90 }, { kind: 'wet', x: 1000, y: 470, rx: 70, ry: 38, rot: -0.2 }, { kind: 'wet', x: 750, y: 815, rx: 105, ry: 34 }, { kind: 'wet', x: 440, y: 415, rx: 74, ry: 36 }],
      duck: { from: [1418, 560], to: [1522, 560], r: 23, every: 6 },
      boxes: [[450, 162], [1220, 162], [1470, 690], [580, 620]],
    },
    {
      id: 'toys', name: 'Toy Town', place: 'in the playroom', short: 'Toys', tip: 'The fuzzy rug is a shortcut, when the train lets you.',
      path: [[1470, 800], [130, 800], [130, 566], [440, 566], [440, 340], [130, 340], [130, 162], [745, 162], [745, 580], [1000, 580], [1000, 162], [1470, 162]], radius: 74, line: [1090, 800],
      cut: { path: [[1000, 420], [1000, 350], [1080, 350], [1390, 590], [1470, 590], [1470, 680]], half: 36, radius: 45 },
      patches: [{ kind: 'rug', x: 1235, y: 470, rx: 175, ry: 60, rot: 0.66 }], train: { path: [[1130, 270], [1350, 270], [1350, 690], [1130, 690]], radius: 90 },
      boxes: [[620, 800], [440, 450], [500, 162], [1200, 162]],
    },
    {
      id: 'fire', name: 'Fireside', place: 'on the living room rug', short: 'Fireside', tip: 'Fast bends. The cat only wants to play.',
      path: [[1470, 162], [130, 162], [130, 800], [470, 800], [610, 400], [870, 400], [760, 800], [1470, 800], [1470, 580], [1100, 580], [1100, 372], [1470, 372]], radius: 118, line: [1180, 162],
      cut: { path: [[130, 530], [130, 590], [330, 785], [470, 800]], half: 32, radius: 60 },
      paw: { x: 288, y: 432, from: 3.7, to: 2.6, reach: 140, every: 6.5 },
      patches: [], boxes: [[760, 162], [250, 800], [745, 400], [1100, 800]],
    },
  ];
  const cache = new Map(), api = { STEP, HALF, WALL, list: DEFS, wrap, trace, project, point, build, get(id) { if (!cache.has(id)) cache.set(id, build(DEFS.find((d) => d.id === id))); return cache.get(id); } };
  if (typeof module !== 'undefined') module.exports = api; else root.Tracks = api;
})(typeof window === 'undefined' ? globalThis : window);
