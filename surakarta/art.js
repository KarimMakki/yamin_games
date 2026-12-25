/* The Surakarta board as a thing of its own: lines and loops, pieces, the way a capture travels, and choosing a move by tapping.
   The game uses one; the first lesson uses a second one inside its dialog. All sizes are in board units: the board is 1000 by 1000, a square of the grid is 100. */
(function () {
  'use strict';
  const R = SurakartaRules, { el } = Cozy, NS = 'http://www.w3.org/2000/svg', U = 100, O = 250, FAR = O + 5 * U, LOOP = ['#ef7d5c', '#f4b53f'], LOOP_NAME = ['small', 'large'];
  const svg = (tag, attrs = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); n.append(...kids); return n; };
  const xy = (i) => [O + R.col(i) * U, O + R.row(i) * U], CORNERS = [[O, O], [FAR, O], [FAR, FAR], [O, FAR]], where = (i) => `row ${R.row(i) + 1}, column ${R.col(i) + 1}`;
  /** The four lines and four loops of one track, as one path. */
  const trackPath = (k) => { const r = (k + 1) * U, a = O + r, b = FAR - r; return `M${O} ${a}H${FAR}M${O} ${b}H${FAR}M${a} ${O}V${FAR}M${b} ${O}V${FAR}M${O} ${a}A${r} ${r} 0 1 1 ${a} ${O}M${b} ${O}A${r} ${r} 0 1 1 ${FAR} ${a}M${FAR} ${b}A${r} ${r} 0 1 1 ${b} ${FAR}M${a} ${FAR}A${r} ${r} 0 1 1 ${O} ${b}`; };
  /** The way of a capture as closely spaced points, each with how far it is from the start and whether it lies on a loop. */
  const route = (move) => {
    const pts = []; let last = null, loop = null, far = 0; const add = (x, y, on) => { if (pts.length) far += Math.hypot(x - pts.at(-1).x, y - pts.at(-1).y); pts.push({ x, y, far, on }); };
    for (const it of R.path(move)) {
      if (it.cell == null) { loop = it; continue; } const [x, y] = xy(it.cell);
      if (loop) { const [cx, cy] = CORNERS[loop.loop], a0 = Math.atan2(last[1] - cy, last[0] - cx), a1 = Math.atan2(y - cy, x - cx), short = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), turn = short > 0 ? short - Math.PI * 2 : short + Math.PI * 2, r = Math.hypot(x - cx, y - cy); for (let s = 1; s <= 36; s++) add(cx + Math.cos(a0 + (turn * s) / 36) * r, cy + Math.sin(a0 + (turn * s) / 36) * r, true); loop = null; }
      else add(x, y, false);
      last = [x, y];
    }
    return pts;
  };
  const trace = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');

  class Board {
    /** colors: the player colors of side a (starts at the bottom) and side b. */
    constructor(root, { colors = ['red', 'charcoal'] } = {}) {
      this.root = root; this.colors = colors; this.pieces = new Map(); this.run = 0; root.classList.add('sura');
      const grid = []; for (let i = 0; i < 6; i++) grid.push(`M${O} ${O + i * U}H${FAR}M${O + i * U} ${O}V${FAR}`);
      this.lines = svg('svg', { viewBox: '0 0 1000 1000', class: 'lines', 'aria-hidden': 'true' },
        svg('path', { d: grid.join(''), class: 'grid' }), ...[1, 0].flatMap((k) => [svg('path', { d: trackPath(k), class: 'track-edge' }), svg('path', { d: trackPath(k), class: 'track', stroke: LOOP[k] })]),
        ...Array.from({ length: R.CELLS }, (_, i) => svg('circle', { cx: xy(i)[0], cy: xy(i)[1], r: 9, class: 'knot' })));
      this.marks = svg('svg', { viewBox: '0 0 1000 1000', class: 'marks', 'aria-hidden': 'true' }); this.over = svg('svg', { viewBox: '0 0 1000 1000', class: 'marks top', 'aria-hidden': 'true' });
      this.layer = el('div', { class: 'pieces', 'aria-hidden': 'true' });
      this.cells = Array.from({ length: R.CELLS }, (_, i) => el('button', { type: 'button', class: 'cell', style: `left:${xy(i)[0] / 10}%;top:${xy(i)[1] / 10}%`, tabindex: -1, 'data-i': i }));
      this.grid = el('div', { class: 'cells', role: 'group', 'aria-label': 'The board' }, this.cells);
      this.grid.addEventListener('click', (e) => { const b = e.target.closest('.cell'); if (b) this.onpick?.(+b.dataset.i); });
      root.replaceChildren(el('div', { class: 'plate wood-dark' }), this.lines, this.marks, this.layer, this.over, this.grid);
    }
    hex(side) { return Cozy.COLORS[this.colors[side]].hex; }
    make(side, i) { const n = el('div', { class: 'pc ' + R.MARK[side], style: `--c:${this.hex(side)}`, html: Cozy.symbol(this.colors[side]) }); this.put(n, ...xy(i)); this.layer.append(n); return n; }
    put(n, x, y) { n.style.left = x / 10 + '%'; n.style.top = y / 10 + '%'; }
    /** Make the pieces match a board, without animation. Pieces that are already right stay as they are. */
    settle(board) {
      this.run++; this.layer.querySelectorAll('.gone').forEach((n) => n.remove());
      for (let i = 0; i < R.CELLS; i++) { const c = board[i], n = this.pieces.get(i); if (n && (c === '.' || !n.classList.contains(c))) { n.remove(); this.pieces.delete(i); } if (c !== '.' && !this.pieces.has(i)) this.pieces.set(i, this.make(R.MARK.indexOf(c), i)); const p = this.pieces.get(i); if (p) { p.className = 'pc ' + c; this.put(p, ...xy(i)); } }
      this.label(board);
    }
    label(board, extra = () => '') { this.cells.forEach((b, i) => b.setAttribute('aria-label', `${board[i] === '.' ? 'Empty' : Cozy.COLORS[this.colors[R.MARK.indexOf(board[i])]].name + ' piece'}, ${where(i)}${extra(i)}`)); }
    /** A fresh table: no pieces, no marks. */
    reset() { this.run++; this.layer.replaceChildren(); this.pieces.clear(); this.clear(); }
    clear() { this.marks.replaceChildren(); this.over.replaceChildren(); this.pieces.forEach((n) => n.classList.remove('picked', 'can', 'scared')); this.cells.forEach((b) => { b.className = 'cell'; b.tabIndex = -1; }); }
    /** Where the last move went, quietly. */
    showLast(last) { if (!last) return; const [x1, y1] = xy(last.from), [x2, y2] = xy(last.to); this.marks.append(svg('circle', { cx: x1, cy: y1, r: 20, class: 'was' }), svg('circle', { cx: x2, cy: y2, r: 46, class: 'now' })); }
    /** Pieces that the other side could capture next. */
    showThreats(cells) { cells.forEach((i) => this.pieces.get(i)?.classList.add('scared')); }

    /* ----- moving ----- */
    async step(from, to) {
      const n = this.pieces.get(from), run = this.run; if (!n) return; this.pieces.delete(from); this.pieces.set(to, n); n.classList.add('moving'); this.put(n, ...xy(to)); Cozy.sound('step');
      await Cozy.sleep(Cozy.ms(240)); if (run === this.run) n.classList.remove('moving');
    }
    /** The whole show: the piece races along its line, sweeps around the loops with a rolling sound, and knocks the enemy away. */
    async capture(move) {
      const n = this.pieces.get(move.from), victim = this.pieces.get(move.to), run = this.run, alive = () => run === this.run; if (!n) return;
      const pts = route(move), total = pts.at(-1).far, color = LOOP[move.track], line = svg('path', { d: trace(pts), class: 'route', stroke: color, pathLength: 1 }), glow = svg('path', { d: trace(pts), class: 'route-glow', stroke: color }); this.marks.append(glow, line);
      this.pieces.delete(move.from); n.classList.add('flying'); Cozy.sound('hop');
      const calm = Cozy.reducedMotion(), time = calm ? 0 : Cozy.ms(Math.min(2100, 420 + total * 0.72)); let tick = 0;
      if (time) await new Promise((done) => { let t0; const frame = (t) => { if (!alive()) return done(); t0 ??= t; const q = Math.min(1, (t - t0) / time), e = q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q), want = e * total; let i = 0; while (i < pts.length - 2 && pts[i + 1].far < want) i++; const a = pts[i], b = pts[i + 1], f = b.far > a.far ? (want - a.far) / (b.far - a.far) : 0; this.put(n, a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f); line.style.strokeDashoffset = String(1 - e); if (a.on && want - tick > 46) { tick = want; Cozy.sound('tick'); } q < 1 ? requestAnimationFrame(frame) : done(); }; requestAnimationFrame(frame); });
      if (!alive()) return; this.put(n, ...xy(move.to)); n.classList.remove('flying'); this.pieces.set(move.to, n); Cozy.sound('capture');
      if (victim) { const [x, y] = xy(move.to), back = pts.at(-2), dx = x - back.x, dy = y - back.y, d = Math.hypot(dx, dy) || 1; victim.classList.add('gone'); victim.style.setProperty('--dx', `${(dx / d) * 260}%`); victim.style.setProperty('--dy', `${(dy / d) * 260}%`); setTimeout(() => victim.remove(), 900); this.over.append(svg('circle', { cx: x, cy: y, r: 30, class: 'bang' })); }
      await Cozy.sleep(Cozy.ms(420)); if (alive()) { line.remove(); glow.remove(); }
    }

    /* ----- choosing ----- */
    /**
     * Lets somebody pick a move by tapping: first a piece, then where it goes. Resolves the chosen move from the rules, with from and to.
     * state: { board, side }. only: a list of moves that are allowed, for the lesson. tell(text): what the tip line should say. back(): draws what lies under the choices, after every change.
     */
    ask(state, { signal, only, tell = () => {}, back = () => {} } = {}) {
      return new Promise((done) => {
        const legal = only || R.moves(state), by = new Map(); for (const m of legal) { if (!by.has(m.from)) by.set(m.from, []); by.get(m.from).push(m); }
        let from = null; const end = (m) => { this.onpick = null; this.grid.removeEventListener('keydown', keys); this.clear(); done(m); };
        const show = () => {
          this.clear(); back(); const list = from == null ? [] : by.get(from);
          by.forEach((l, i) => { this.cells[i].classList.add('mine'); this.cells[i].tabIndex = 0; if (l.some((m) => m.steps)) this.pieces.get(i)?.classList.add('can'); });
          this.label(state.board, (i) => (by.has(i) ? (by.get(i).some((m) => m.steps) ? ', can capture' : ', can move') : ''));
          if (from == null) return tell(only ? '' : [...by.values()].some((l) => l.some((m) => m.steps)) ? 'A glowing piece can capture. Tap a piece to see where it can go.' : 'Tap a piece to see where it can go.');
          this.pieces.get(from)?.classList.add('picked'); const takes = list.filter((m) => m.steps);
          for (const m of list) {
            const [x, y] = xy(m.to), b = this.cells[m.to]; b.tabIndex = 0;
            if (m.steps) { const pts = route(m); this.marks.append(svg('path', { d: trace(pts), class: 'route-glow', stroke: LOOP[m.track] }), svg('path', { d: trace(pts), class: 'route show', stroke: LOOP[m.track] })); this.over.append(svg('circle', { cx: x, cy: y, r: 47, class: 'take', stroke: LOOP[m.track] })); b.classList.add('goal'); b.setAttribute('aria-label', `Capture the piece on ${where(m.to)}, around the ${LOOP_NAME[m.track]} loop`); }
            else { this.marks.append(svg('circle', { cx: x, cy: y, r: 15, class: 'dot' })); b.classList.add('goal'); b.setAttribute('aria-label', `Step to ${where(m.to)}`); }
          }
          tell(takes.length ? `The colored line shows the way around the loop. Tap the ringed piece to capture${list.length > takes.length ? ', or a dot to step' : ''}.` : 'Tap a dot to step there. To capture, a piece needs a clear way around a loop.');
        };
        this.onpick = (i) => {
          const go = from != null && by.get(from).find((m) => m.to === i); if (go) return end(go);
          if (by.has(i)) { from = from === i ? null : i; Cozy.sound('tap'); return show(); }
          if (state.board[i] === R.MARK[state.side] && !only) { Cozy.sound('no'); return tell('That piece has nowhere to go right now.'); }
          if (from != null && state.board[i] !== '.') { Cozy.sound('no'); return tell('No clear way around a loop to that piece. Something is in the way, or no loop leads there.'); }
          if (from != null) { from = null; show(); }
        };
        // arrow keys walk over the crossings; Enter and Space press
        const keys = (e) => { const i = +e.target.dataset?.i, d = { ArrowUp: -6, ArrowDown: 6, ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || Number.isNaN(i)) return; const to = i + d; if (to < 0 || to >= R.CELLS || (Math.abs(d) === 1 && R.row(to) !== R.row(i))) return; e.preventDefault(); this.cells[to].focus(); };
        this.grid.addEventListener('keydown', keys); signal?.addEventListener('abort', () => { this.onpick = null; this.grid.removeEventListener('keydown', keys); this.clear(); }, { once: true });
        show();
      });
    }
  }
  window.SurakartaBoard = Board; Board.LOOP = LOOP; Board.LOOP_NAME = LOOP_NAME; Board.route = route;
})();
