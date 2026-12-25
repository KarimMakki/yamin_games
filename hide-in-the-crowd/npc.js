/* The mind of one computer villager. It moves an imaginary joystick, with the small errors of a real thumb, and rules.js treats that joystick
   exactly like a player's. It sees only `eyes`: the villagers on the square and the event that is going on. Nobody in there is marked as a player. */
(function (root) {
  'use strict';
  const hyp = (a, b) => Math.sqrt(a * a + b * b); // Math.hypot is slow
  const sq = typeof module !== 'undefined' ? require('./square.js') : root.Crowd.square, { PLACES, ROOFS } = sq, TAU = Math.PI * 2;

  class Brain {
    constructor(random) {
      this.random = random; this.x = 0; this.y = 0; this.gen = null; this.hush = 0; this.jolts = 0; this.rain = 0; this.music = 0; this.beat = -1; this.step = null; this.last = -1;
      // everybody is a little different, and nobody is always the same
      this.clumsy = random() < 0.2 ? 0.2 : 0.05; this.busy = 0.6 + random() * 0.8; this.chatty = 0.4 + random() * 1.3; this.dreamy = 0.4 + random() * 1.3; this.quick = 0.7 + random() * 0.8; this.likes = PLACES.map(() => 0.5 + random());
    }
    between(a, b) { return a + this.random() * (b - a); }
    chance(p) { return this.random() < p; }
    pick(list) { return list[Math.floor(this.random() * list.length)]; }
    /** Something like a bell curve around 0, mostly between -1 and 1. */
    wobble() { return (this.random() + this.random() + this.random() - 1.5) / 0.9; }
    get me() { return this.eyes.crowd[this.i]; }

    /** One moment of thinking. Leaves the joystick in x and y. */
    think(eyes, i, dt) {
      this.eyes = eyes; this.i = i; this.dt = dt; this.x = this.y = 0; const { event } = eyes, me = this.me;
      if (eyes.jolts !== this.jolts) { this.jolts = eyes.jolts; this.hush = this.between(0, 2.4); }
      if (event?.type === 'dance' && event.on) return this.dance(event);
      if (this.music) { this.music = 0; this.beat = -1; this.gen = this.afterwards(); }
      if (event?.type === 'rain' && event.on && this.rain !== event.n) { this.rain = event.n; this.gen = this.shelter(this.gen); }
      if (me.flee > 0) { this.scared = true; return; } if (this.scared) { this.scared = false; if (event?.type !== 'rain') this.gen = this.afterwards(); else this.gen = this.shelter(null, true); }
      if (this.hush > 0) { this.hush -= dt; return; }
      if (this.found === undefined) this.found = 2 + this.random() * eyes.safe * 0.6;
      if (!this.gen) this.gen = eyes.t < this.found ? this.wake() : eyes.t < eyes.safe ? this.visit(this.choose()) : this.next();
      if (this.gen.next().done) this.gen = null;
    }
    dance(event) {
      this.music = 1; this.gen = null; if (event.k !== this.beat) { this.beat = event.k; const right = event.cue; this.step = right == null ? null : !this.chance(this.clumsy) ? right : this.chance(0.5) ? null : (right + 1 + Math.floor(this.random() * 3)) % 4; }
      if (this.step != null) { this.x = [0, 1, 0, -1][this.step]; this.y = [-1, 0, 1, 0][this.step]; }
    }

    /* ----- moving ----- */
    push(a) { this.x = Math.cos(a); this.y = Math.sin(a); }
    *hold(a, time) { for (; time > 0; time -= this.dt) { this.push(a); yield; } }
    *stand(time) { for (; time > 0; time -= this.dt) yield; }
    /** Walk like somebody with a thumb: aim, notice it is a bit off, correct. True when there. */
    *walk(tx, ty, { stop = 13, limit = 24, until = 0 } = {}) {
      let way = sq.path(this.me.x, this.me.y, tx, ty), k = 0, fix = 0, a = 0, age = 0, mark = [this.me.x, this.me.y], since = 0, side = 0, dodge = 0, jams = 0;
      for (;;) {
        const me = this.me, [gx, gy] = way[k], last = k === way.length - 1, d = hyp(gx - me.x, gy - me.y);
        if (d < (last ? stop : 24)) { if (last) return true; k++; fix = 0; continue; }
        age += this.dt; fix -= this.dt; since += this.dt; dodge -= this.dt; if (age > limit || (until && age > until)) return false;
        if (fix <= 0) { a = Math.atan2(gy - me.y, gx - me.x) + this.wobble() * (d > 70 ? 0.16 : 0.05); fix = Math.min(this.between(0.25, 1.15), Math.max(0.12, d / 260)); }
        if (since > 0.5) { if (hyp(me.x - mark[0], me.y - mark[1]) < 14) { jams++; side = this.chance(0.5) ? 1 : -1; dodge = this.between(0.3, 0.7); fix = 0; if (last && d < 46 && jams > 1) return true; if (jams > 5) return false; } mark = [me.x, me.y]; since = 0; }
        this.push(dodge > 0 ? a + side * 1.2 : a); yield;
      }
    }
    others(x, y, r, still = true) { let n = 0; this.eyes.crowd.forEach((b, j) => { if (j !== this.i && !b.gone && (!still || b.still > 0) && Math.abs(b.x - x) < r && hyp(b.x - x, b.y - y) < r) n++; }); return n; }

    /* ----- what to do next ----- */
    next() {
      const r = this.random() * (0.68 * this.busy + 0.13 + 0.14 * this.chatty + 0.05 * this.dreamy + 0.09); let v = 0.68 * this.busy;
      if (r < v) return this.visit(this.choose()); if (r < (v += 0.13)) return this.stroll(); if (r < (v += 0.14 * this.chatty)) return this.chat(); if (r < (v += 0.05 * this.dreamy)) return this.linger(); return this.odd();
    }
    choose() {
      const me = this.me, w = PLACES.map((p, i) => { if (i === this.last && !this.chance(0.12)) return 0; const n = this.others(p.zone === 'line' ? p.at[0] + p.step[0] * 2 : p.face[0], p.zone === 'line' ? p.at[1] : p.face[1], p.zone === 'line' ? 130 : 150), full = p.zone === 'line' ? n / 5 : n / p.cap; return this.likes[i] * Math.exp(-hyp(p.face[0] - me.x, p.face[1] - me.y) / 800) * (full >= 1.1 ? 0.05 : 1.15 - full * 0.75) * (p.zone === 'line' ? 1.5 : 1); });
      let r = this.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((r -= w[i]) <= 0) return i; return 0;
    }
    /** The first moments: everybody shuffles about for a while, as if looking for themselves, and then walks off, each at another time. As players do. */
    *wake() {
      yield* this.stand(this.between(0.2, 1) ** 2 * 3.5);
      while (this.eyes.t < this.found) { if (this.chance(0.6)) { yield* this.fidget(); yield* this.stand(this.between(0.2, 1.3)); } else { const [x, y] = this.near(this.between(50, 190)); yield* this.walk(x, y); yield* this.stand(this.between(0.2, 1.2)); } }
    }
    *afterwards() { yield* this.stand(this.between(0.2, 1) ** 2 * 3.4); }
    near(r) { const me = this.me; for (let k = 0; k < 12; k++) { const a = this.random() * TAU, x = me.x + Math.cos(a) * r, y = me.y + Math.sin(a) * r; if (sq.free(x, y)) return [x, y]; } return sq.anywhere(this.random); }
    /** Go somewhere, and sometimes think again on the way. False means a new idea is needed. */
    *go(x, y, opt = {}) {
      const far = hyp(x - this.me.x, y - this.me.y); if (opt.sure || far < 160 || !this.chance(0.11)) return yield* this.walk(x, y, opt);
      yield* this.walk(x, y, { ...opt, until: this.between(0.25, 0.8) * (far / 125) }); yield* this.stand(this.between(0.3, 2.2)); if (this.chance(0.35)) return yield* this.walk(x, y, opt); return false;
    }
    *visit(i, sure = false) {
      const p = PLACES[i]; this.last = i; if (p.zone === 'line') return yield* this.queue(p, i, sure);
      const [x, y] = sq.standAt(p, this.random, (a, b) => this.others(a, b, 34) > 0); if (!(yield* this.go(x, y, { sure }))) return false;
      return yield* this.busyAt(p, i, sure);
    }
    /** Stand still until it is done. Leave after a moment, stay for more, or lose patience. */
    *busyAt(p, i, sure) {
      let had = this.me.did, wait = 0, leave = !sure && this.chance(0.07) ? this.between(0.8, p.time) : 0;
      for (let shuffled = 0; ;) {
        yield; const me = this.me; wait += me.act ? 0 : this.dt; if (leave && (leave -= this.dt) <= 0) return false;
        if (me.did !== had) { if (!sure && this.chance(0.16)) { had = me.did; wait = -4; continue; } break; }
        if (wait > 1.4 && !shuffled && !sq.inZone(p, me.x, me.y)) { shuffled = 1; const [x, y] = sq.standAt(p, this.random, (a, b) => this.others(a, b, 32) > 0); yield* this.walk(x, y, { stop: 9, limit: 4 }); }
        if (wait > 5 * this.quick + 2) return false;
      }
      yield* this.stand(this.between(0.15, 1.05) ** 2 * 2.5); return true;
    }
    /** Join the end of the line, step up when there is room. A few people push in. */
    *queue(p, i, sure) {
      const used = (k) => { const [x, y] = sq.slot(p, k); return this.others(x, y, 25) > 0; }, tail = () => { let k = p.n; while (k > 0 && !used(k - 1)) k--; return k; };
      let k = this.chance(0.035) ? 0 : Math.max(0, tail()); if (k >= p.n) { yield* this.stand(this.between(0.3, 1.5)); return false; }
      const [ax, ay] = sq.slot(p, k); if (!(yield* this.go(ax + this.wobble() * 5, ay + 30 + this.wobble() * 12, { sure, stop: 24 }))) return false; k = Math.min(k, tail()); let bored = this.between(20, 44), had = this.me.did, wait = 0, slow = 0;
      for (;;) {
        const [x, y] = sq.slot(p, k), me = this.me;
        if (hyp(me.x - x, me.y - y) > 17) { yield* this.walk(x + this.wobble() * 4, y + this.wobble() * 5, { stop: 11, limit: 5 }); const here = this.me; if (hyp(here.x - x, here.y - y) > 30) { k = tail(); if (k >= p.n) return false; if ((bored -= 3) < 0) return false; } }
        slow = this.between(0.2, 1.3);
        while (k > 0 && (bored > 0 || sure)) { yield; bored -= this.dt; if (!used(k - 1)) { if ((slow -= this.dt) <= 0) { k--; break; } } else slow = Math.max(slow, 0.15); }
        if (k > 0 && bored <= 0 && !sure) return false;
        const [cx, cy] = p.at; if (k === 0 && hyp(this.me.x - cx, this.me.y - cy) < 20) { while (wait < 7) { yield; if (!this.me.act) wait += this.dt; if (this.me.did !== had) { yield* this.stand(this.between(0.1, 0.8)); return true; } } return false; }
      }
    }
    *stroll() { const [x, y] = sq.anywhere(this.random); yield* this.go(x, y); yield* this.stand(this.between(0.2, 1.1) ** 2 * 3); }
    *linger() { let t = this.between(3, this.chance(0.15) ? 20 : 10); while (t > 0) { const a = Math.min(t, this.between(1.5, 5)); yield* this.stand(a); t -= a; if (t > 0 && this.chance(0.4)) yield* this.hold(this.random() * TAU, this.between(0.05, 0.4)); } }
    /** Walk up to somebody, anybody, and stand with them for a while. */
    *chat() {
      const me = this.me, list = []; this.eyes.crowd.forEach((b, j) => { if (j !== this.i && !b.gone && !b.act && hyp(b.x - me.x, b.y - me.y) < 520) list.push(j); }); if (!list.length) return false;
      const calm = list.filter((j) => this.eyes.crowd[j].still > 0.5), j = this.pick(calm.length && this.chance(0.75) ? calm : list); if (!(yield* this.approach(j))) return false;
      let t = this.between(2.5, 11), gone = this.between(0.4, 2.5); while (t > 0) { yield; t -= this.dt; const b = this.eyes.crowd[j]; if (b.gone || hyp(b.x - this.me.x, b.y - this.me.y) > 80) { if ((gone -= this.dt) <= 0) return true; } } return true;
    }
    *approach(j, { reach = 44, limit = 9 } = {}) {
      let left = limit, side = this.random() * TAU;
      for (let n = 0; n < 7 && left > 0; n++) { const b = this.eyes.crowd[j]; if (b.gone) return false; let x = b.x + Math.cos(side) * reach, y = b.y + Math.sin(side) * reach * 0.8; for (let k = 0; k < 8 && !sq.free(x, y); k++) { side += 0.8; x = b.x + Math.cos(side) * reach; y = b.y + Math.sin(side) * reach * 0.8; } const d = hyp(x - this.me.x, y - this.me.y), t = Math.min(left, Math.max(0.5, d / 190)); left -= t; yield* this.walk(x, y, { until: d < 90 ? 0 : t, limit: t + 1 }); const c = this.eyes.crowd[j]; if (hyp(c.x - this.me.x, c.y - this.me.y) < reach + 18) return true; }
      return false;
    }
    /** The small mistakes and strange ideas that make a crowd a crowd. */
    *odd() {
      const what = this.pick(['fidget', 'fidget', 'fidget', 'lap', 'pace', 'corner', 'follow', 'follow', 'forgot', 'zigzag', 'circle', 'hesitate']);
      if (what === 'fidget') { yield* this.fidget(); if (this.chance(0.5)) { yield* this.stand(this.between(0.4, 2)); yield* this.fidget(); } }
      if (what === 'lap') { const f = sq.SOLIDS[0], way = this.chance(0.5) ? 1 : -1; let a = Math.atan2((this.me.y - f.y) / f.ry, (this.me.x - f.x) / f.rx); for (let k = 0; k < this.between(5, 13); k++) { yield* this.walk(f.x + Math.cos(a) * (f.rx + 62), f.y + Math.sin(a) * (f.ry + 58), { stop: 26, limit: 9 }); a += way * 0.7; } }
      if (what === 'pace') { const [x, y] = this.near(this.between(90, 200)), { x: hx, y: hy } = this.me; for (let k = 0; k < 2 + this.random() * 3; k++) { yield* this.walk(x, y, { limit: 5 }); yield* this.stand(this.between(0.2, 1.1)); yield* this.walk(hx, hy, { limit: 5 }); yield* this.stand(this.between(0.2, 1.1)); } }
      if (what === 'corner') { const { l, r, t, b } = sq.BOUNDS, [x, y] = this.pick([[l + 8, this.between(360, 900)], [r - 8, this.between(360, 700)], [this.between(100, 1200), b - 6], [this.between(600, 800), t + 6], [this.between(1000, 1200), t + 6]]); yield* this.walk(x, y); yield* this.stand(this.between(2, 9)); }
      if (what === 'follow') { const j = Math.floor(this.random() * this.eyes.crowd.length); if (j !== this.i && !this.eyes.crowd[j].gone) { let t = this.between(4, 11); while (t > 0) { const b = this.eyes.crowd[j], d = hyp(b.x - this.me.x, b.y - this.me.y); if (b.gone || d > 420) break; if (d > 74) { yield* this.walk(b.x, b.y, { until: 0.6, stop: 60 }); t -= 0.6; } else { yield* this.stand(0.4); t -= 0.4; } } } }
      if (what === 'forgot') { const { x: hx, y: hy } = this.me, [x, y] = sq.anywhere(this.random); yield* this.walk(x, y, { until: this.between(1, 3.4) }); yield* this.stand(this.between(0.4, 1.6)); yield* this.walk(hx, hy); }
      if (what === 'zigzag') { let a = this.random() * TAU; for (let k = 0; k < 6; k++) yield* this.hold((a += (k % 2 ? 1 : -1) * this.between(0.7, 1.5)), this.between(0.4, 1)); }
      if (what === 'circle') { let a = this.random() * TAU; const way = this.chance(0.5) ? 1 : -1, n = this.between(8, 22); for (let k = 0; k < n; k++) yield* this.hold((a += way * 0.55), 0.16); }
      if (what === 'hesitate') for (let k = 0; k < 3; k++) { yield* this.hold(this.random() * TAU, this.between(0.3, 1.1)); yield* this.stand(this.between(0.4, 1.8)); }
      yield* this.stand(this.between(0.2, 1.6));
    }
    /** What somebody does who is looking for their own villager. Computer villagers do it too, so it is no clue. */
    *fidget() {
      const side = this.chance(0.7) ? (this.chance(0.7) ? 0 : Math.PI / 2) : this.random() * TAU, wild = this.chance(0.25);
      for (let k = 0, n = 2 + this.random() * 5; k < n; k++) { yield* this.hold(wild ? this.random() * TAU : side + (k % 2) * Math.PI + this.wobble() * 0.2, this.between(0.2, 0.85)); if (this.chance(0.5)) yield* this.stand(this.between(0.05, 0.5)); }
    }
    /** Rain. Most hurry to the nearest roof, some notice late, one or two enjoy it. */
    *shelter(before, again = false) {
      const { event } = this.eyes; if (!again) { const late = this.chance(0.07), mad = this.chance(0.035); let wait = late ? this.between(4, 7.5) : this.between(0.2, 1) ** 2 * 3; while (wait > 0) { wait -= this.dt; if (before && !before.next().done) { yield; } else { before = null; yield; } } this.x = this.y = 0; if (mad) { while (this.eyes.event?.n === event.n && this.eyes.event.on) { if (this.chance(0.5)) yield* this.fidget(); yield* this.stand(this.between(0.4, 2)); } return; } }
      const me = this.me, raining = () => this.eyes.event?.n === event.n && this.eyes.event.on; let r = sq.roofAt(me.x, me.y);
      if (r < 0) { const w = ROOFS.map((o) => Math.exp(-hyp(Math.max(o.x0 - me.x, 0, me.x - o.x1), Math.max(o.y0 - me.y, 0, me.y - o.y1)) / 130) * (this.others((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, 190) > 20 ? 0.15 : 1)); let k = this.random() * w.reduce((a, b) => a + b, 0); r = Math.max(0, w.findIndex((v) => (k -= v) <= 0)); const o = ROOFS[r]; let to = null; for (let n = 0; n < 8; n++) { to = [this.between(o.x0 + 22, o.x1 - 22), this.between(o.y0 + 18, o.y1 - 14)]; if (!this.others(...to, 34)) break; } yield* this.walk(...to, { stop: 14, limit: 12 }); }
      while (raining()) { yield* this.stand(this.between(0.6, 3)); if (!raining()) break; const m = this.me, o = ROOFS[r]; if (sq.roofAt(m.x, m.y) < 0) yield* this.walk(this.between(o.x0 + 24, o.x1 - 24), this.between(o.y0 + 20, o.y1 - 16), { limit: 5 }); else if (this.chance(0.3)) yield* this.hold(Math.atan2((o.y0 + o.y1) / 2 - m.y, (o.x0 + o.x1) / 2 - m.x) + this.wobble() * 1.4, this.between(0.1, 0.45)); }
      yield* this.stand(this.between(0.1, 1) ** 2 * 5);
    }
  }
  if (typeof module !== 'undefined') module.exports = { Brain }; else (root.Crowd = root.Crowd || {}).Brain = Brain;
})(typeof window === 'undefined' ? globalThis : window);
