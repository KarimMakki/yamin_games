/* Computer drivers. They only move a stick and press the button, like everybody else. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', T = node ? require('./tracks.js') : root.Tracks, R = node ? require('./rules.js') : root.Racing, { angle, clamp } = R;
  /* look: how far ahead they see; line: how close to the ideal line; lag: slow hands; slips: seconds between small mistakes; care: how well they avoid things; cut: how often they dare the shortcut */
  const SKILL = {
    easy: { drive: 0.96, look: 0.33, line: 0.4, lag: 9, noise: 0.1, slips: 5, care: 0.4, cut: 0.25, wits: 0.25, every: 14 },
    medium: { drive: 0.99, look: 0.37, line: 0.75, lag: 6, noise: 0.06, slips: 8, care: 0.8, cut: 0.5, wits: 0.6, every: 8 },
    hard: { drive: 1, look: 0.4, line: 1, lag: 3, noise: 0.02, slips: 15, care: 1, cut: 0.8, wits: 0.95, every: 5 },
  };
  const LANES = [-36, -24, -12, 0, 12, 24, 36], maps = new WeakMap();
  /** Which lanes are slow or slippery, for every point of the road. Worked out once per track. */
  const mapOf = (track) => {
    let m = maps.get(track); if (m) return m; const { main } = track; m = LANES.map((d) => new Float32Array(main.n));
    LANES.forEach((d, k) => { for (let i = 0; i < main.n; i++) { if (track.onBridge(i * main.step)) continue; const x = main.X[i] - main.TY[i] * d, y = main.Y[i] + main.TX[i] * d; for (const p of track.patches) { const dx = x - p.x, dy = y - p.y, a = (dx * p.cos + dy * p.sin) / p.rx, b = (-dx * p.sin + dy * p.cos) / p.ry; if (a * a + b * b < 1) m[k][i] = p.kind === 'wet' || p.kind === 'ink' ? 0.6 : 1; } } });
    maps.set(track, m); return m;
  };

  class Driver {
    constructor(level = 'medium', random = Math.random) {
      this.level = level; this.skill = SKILL[level]; this.random = random; this.pace = this.skill.drive * (1 - random() * 0.012); this.taste = (random() - 0.5) * 16; this.shift = null; this.lane = 0; this.tick = Math.floor(random() * 10); this.slip = null; this.next = 2 + random() * this.skill.slips; this.past = []; this.held = 0; this.wait = 0; this.plan = false; this.planned = null; this.wob = random() * 9; this.keys = { left: false, right: false, hold: 0 };
    }
    /** Returns { x, y, use }: where the stick points and whether the button goes down now. */
    think(race, c, dt) {
      const { track } = race, { main, cut } = track, { skill, random } = this, L = main.length;
      if (c.fall > 0) { this.shift = null; this.past.length = 0; return { x: 0, y: 0, use: false }; }
      // small mistakes
      this.next -= dt; if (this.slip && (this.slip.t -= dt) <= 0) this.slip = null;
      if (this.next <= 0 && !this.slip) { this.next = skill.slips * (0.5 + random()); this.slip = { kind: ['late', 'wide', 'wobble'][Math.floor(random() * 3)], t: 0.28 + random() * 0.5, side: random() < 0.5 ? -1 : 1 }; }
      // the shortcut is decided once per lap, just before it
      if (cut) {
        const to = T.wrap(cut.a - c.s, L); if (to < 260 && this.planned !== c.lap + ':' + Math.floor((c.P + 400) / L)) { this.planned = c.lap + ':' + Math.floor((c.P + 400) / L); this.plan = random() < skill.cut && !(random() < skill.care && this.trainAhead(race, (to + cut.main.length * 0.5) / Math.max(120, c.speed))); }
        const past = T.wrap(c.s - cut.a, L); if (c.path === 'main' && past > 8 + cut.in * 0.45 && past < L / 2) this.plan = false; // missed the turn: stay on the road
      }
      const look = 46 + c.speed * skill.look; let aim;
      if (c.path === 'cut') aim = c.t + look < cut.main.length ? T.point(cut.main, c.t + look) : T.point(main, cut.b + c.t + look - cut.main.length);
      else {
        const s = c.s + look, into = cut && this.plan ? T.wrap(s - cut.a, L) : L;
        if (into < 300) aim = T.point(cut.main, Math.min(into, cut.main.length));
        else {
          if (++this.tick % skill.every === 0 || this.shift === null) this.lane = this.choose(race, c, look);
          this.shift = this.shift === null ? c.d : this.shift + clamp(this.lane - this.shift, -95 * dt, 95 * dt);
          aim = T.point(main, s, clamp(this.shift + (this.slip?.kind === 'wide' ? this.slip.side * 20 : 0), -40, 40));
        }
      }
      this.wob += dt * 2.3; const noise = (Math.sin(this.wob) * 0.6 + Math.sin(this.wob * 2.7 + 1) * 0.4) * skill.noise * (this.slip?.kind === 'wobble' ? 5 : 1);
      this.past.push(Math.atan2(aim.y - c.y, aim.x - c.x) + noise); if (this.past.length > skill.lag + 1) this.past.shift();
      if (this.slip?.kind !== 'late') this.held = this.past[0];
      return { x: Math.cos(this.held), y: Math.sin(this.held), use: this.button(race, c, dt) };
    }
    trainAhead(race, seconds) { const { rail, cut } = race.track; if (!rail) return false; for (let k = 0; k < 3; k++) for (const e of [-0.25, 0.1, 0.4]) { const q = T.point(rail, (race.t + seconds + e) * 135 - k * 45), r = T.project(cut.main, q.x, q.y, cut.main.length / 2, cut.main.length); if (r.dist < 48) return true; } return false; }
    /** The best lane ahead: the ideal line, minus everything that is in the way, plus a matchbox if one is wanted. */
    choose(race, c, look) {
      const { track } = race, { main } = track, { skill } = this, L = main.length, i = T.wrap(Math.round((c.s + look) / main.step), main.n), want = track.line[i] * skill.line + this.taste * (1.2 - skill.line), map = mapOf(track), blocks = [];
      const add = (x, y, s, r, w) => { const ds = T.wrap(s - c.s, L); if (ds < 210 && ds > 4) { const q = T.project(main, x, y, s, 40); if (Math.abs(q.d) < 70) blocks.push([q.d, r, w, ds]); } };
      for (const j of race.jams) if (j.lvl === c.lvl) add(j.x, j.y, j.s, 34, 3 * skill.care);
      for (const o of race.cars) if (o !== c && !o.done && !o.fall) { const ds = o.P - c.P; if (ds > 12 && ds < 110 && o.speed < c.speed + 12) blocks.push([o.d, 31, 0.9 * skill.care, ds]); }
      for (const m of race.movers) if (m.kind !== 'train') { const q = T.project(main, m.x, m.y, c.s + 100, 130), ds = T.wrap(q.s - c.s, L); if (ds < 210 && Math.abs(q.d) < 80 && (m.kind !== 'paw' || m.out > 0)) blocks.push([q.d + (m.kind === 'paw' ? 0 : (-m.vx * q.ty + m.vy * q.tx) * Math.min(1, ds / Math.max(100, c.speed))), m.r + 18, 4 * skill.care, ds]); }
      let best = 0, low = Infinity; const here = Math.round(c.s / main.step), from = 4, to = Math.round(200 / main.step);
      LANES.forEach((d, k) => {
        let cost = ((d - want) / 26) ** 2 * (0.35 + 0.65 * skill.line) + ((d - c.d) / 60) ** 2 * 0.35, slow = 0; for (let j = from; j < to; j += 3) slow += map[k][(here + j) % main.n]; cost += (slow / ((to - from) / 3)) * 5 * skill.care;
        for (const [bd, r, w] of blocks) { const near = Math.abs(bd - d); if (near < r) cost += w * (1.3 - near / r); }
        if (!c.item) for (const b of race.boxes) if (b.rest <= 0) { const ds = T.wrap(b.s - c.s, L); if (ds > 20 && ds < 230 && Math.abs(b.d - d) < 15) cost -= 0.9; }
        if (cost < low) { low = cost; best = d; }
      });
      return want + clamp(best - want, -60, 60) * (Math.abs(best - want) < 13 ? 0.3 : 1);
    }
    button(race, c, dt) {
      if (!c.item || c.spin > 0) { this.wait = 0.5 + this.random() * 1.5; return false; } this.wait -= dt; if (this.wait > 0) return false;
      const { main } = race.track, i = Math.round(c.s / main.step), smart = this.random() < this.skill.wits, late = this.wait < -7; let go = false;
      if (c.item === 'fizz' || c.item === 'windup') { let bend = 0; for (let j = 4; j < 34; j += 5) bend = Math.max(bend, Math.abs(main.bend[T.wrap(i + j, main.n)])); go = bend < 0.004 && c.path === 'main'; }
      if (c.item === 'jam') go = race.cars.some((o) => !o.done && c.P - o.P > 45 && c.P - o.P < 260) && !c.lvl;
      if (c.item === 'pea') go = race.cars.some((o) => { const ds = o.P - c.P; return !o.done && !o.ghost && ds > 40 && ds < 330 && Math.abs(angle(Math.atan2(o.y - c.y, o.x - c.x) - c.h)) < 0.3; });
      if (c.item === 'bubble') go = race.peas.some((p) => p.by !== c.i && Math.hypot(p.x - c.x, p.y - c.y) < 260) || this.wait < -2.5;
      if ((go && smart) || late || (!smart && this.random() < 0.01)) { this.wait = 1; return true; } if (go) this.wait = 0.25; return false;
    }
    /** The same driver on two buttons: presses when the nose is clearly off, lets go when it is about right. */
    classic(stick, c, dt) {
      const k = this.keys, a = angle(Math.atan2(stick.y, stick.x) - c.h - c.w * 0.09); k.hold -= dt; if (k.hold <= 0) { const right = a > 0.13, left = a < -0.13; if (right !== k.right || left !== k.left) { k.right = right; k.left = left; k.hold = 0.07; } }
      return { mode: 'classic', left: k.left, right: k.right, use: stick.use };
    }
  }
  const api = { Driver, SKILL };
  if (node) module.exports = api; else root.Drivers = api;
})(typeof window === 'undefined' ? globalThis : window);
