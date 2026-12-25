/* Computer players. They get what a person gets: the square as the TV shows it (rules.publicView) and their own phone (rules.phoneView).
   They have to find their own villager by wiggling the stick, they lose track of people, and they walk with the same thumb as computer villagers. */
(function (root) {
  'use strict';
  const hyp = (a, b) => Math.sqrt(a * a + b * b); // Math.hypot is slow
  const node = typeof module !== 'undefined', sq = node ? require('./square.js') : root.Crowd.square, { Brain } = node ? require('./npc.js') : root.Crowd, SPEED = 122;
  /* notice: how much of what happens they see. keep: seconds until they lose track of somebody. sure: how certain before they catch.
     slip: mistakes while dancing. find: seconds they need at least to spot themselves. react: how fast. rash: seconds between silly guesses, 0 is never. */
  const LEVELS = {
    easy: { notice: 0.3, keep: 10, sure: 0.42, slip: 0.18, find: 5, react: 1, rash: 130 },
    medium: { notice: 0.6, keep: 26, sure: 0.36, slip: 0.11, find: 3.5, react: 0.65, rash: 0 },
    hard: { notice: 0.88, keep: 40, sure: 0.6, slip: 0.05, find: 2.5, react: 0.4, rash: 0 },
  };

  class Player {
    /** style is for the balance test: 'still' hides, 'rash' catches anybody, 'tasks' never catches, 'hunter' does no tasks. */
    constructor({ level = 'medium', random, style = 'normal' }) {
      Object.assign(this, { k: LEVELS[level], random, style, me: -1, n: 0, fits: null, px: null, stick: [], doubt: null, did: [], t: 0, out: { x: 0, y: 0, grab: null, flap: false }, wiggle: null, looked: 0, due: null, hunt: -1, tired: 0, seenEvent: 0, danceK: -1, slip: null, judged: -1, rested: 0, was: [] });
      this.brain = new Brain(random); const next = this.brain.next.bind(this.brain); this.usual = next; this.brain.next = () => this.idea(); this.brain.wake = () => this.idea(); this.nextGuess = this.between(25, 60);
    }
    between(a, b) { return a + this.random() * (b - a); }

    think(pub, phone, dt) {
      const o = this.out; o.x = o.y = 0; o.grab = null; o.flap = false; this.pub = pub; this.phone = phone; this.dt = dt; this.t += dt; if (phone.bird) return this.bird();
      this.watch(); this.compare();
      if (this.me < 0) this.search(); else this.act();
      this.stick.push([o.x, o.y]); if (this.stick.length > 9) this.stick.shift(); return o;
    }

    /* ----- which one am I? Compare how everybody moves with what my thumb just did. ----- */
    compare() {
      const c = this.pub.crowd, n = c.length; if (!this.fits) { this.fits = new Float32Array(n); this.px = c.map((b) => [b.x, b.y]); this.doubt = new Float32Array(n).fill(0); this.was = c.map((b) => b.did); return; }
      const [ax, ay] = this.stick[0] || [0, 0], m = hyp(ax, ay), ex = m > 0.3 ? ax / m : 0, ey = m > 0.3 ? ay / m : 0, leak = 1 - this.dt / 5;
      for (let i = 0; i < n; i++) { const b = c[i], p = this.px[i], vx = (b.x - p[0]) / this.dt / SPEED, vy = (b.y - p[1]) / this.dt / SPEED; p[0] = b.x; p[1] = b.y; this.fits[i] = b.gone ? -99 : this.fits[i] * leak + (0.7 - Math.min(1.6, hyp(vx - ex, vy - ey))) * this.dt; }
    }
    search() {
      const { brain, out } = this; this.looked += this.dt; if (this.pub.event?.type === 'dance' && this.pub.event.on) return this.dance();
      if (!this.wiggle) this.wiggle = this.random() < 0.8 ? brain.fidget() : brain.stand(this.between(0.2, 1)); brain.dt = this.dt; brain.x = brain.y = 0; if (this.wiggle.next().done) this.wiggle = null; out.x = brain.x; out.y = brain.y;
      let a = -1, b = -1; this.fits.forEach((v, i) => { if (a < 0 || v > this.fits[a]) { b = a; a = i; } else if (b < 0 || v > this.fits[b]) b = i; });
      if (this.looked > this.k.find && this.fits[a] - this.fits[b] > 0.5) { this.me = a; this.looked = 0; this.lost = 0; this.wiggle = null; brain.gen = brain.stand(this.between(0.2, 1)); }
    }
    /** Lost among all the others? Then look again. */
    sure() { let top = -99; this.fits.forEach((v, i) => { if (i !== this.me && v > top) top = v; }); this.lost = this.fits[this.me] < top - 0.9 ? (this.lost || 0) + this.dt : 0; if (this.lost > 1.2 || this.pub.crowd[this.me].gone) { this.me = -1; this.looked = this.k.find - 1; return false; } return true; }

    /* ----- living as a villager ----- */
    act() {
      if (!this.sure()) return; const { brain, out, pub, phone, k } = this; if (pub.event?.type === 'dance' && pub.event.on) { brain.music = 1; return this.dance(); }
      this.guess -= this.dt; if (this.style === 'still') return;
      const hot = this.style !== 'tasks' && phone.cool <= 0 && !phone.safe && this.hunt < 0 && (pub.event?.type !== 'rain') && this.tired <= 0 ? this.suspect() : -1; this.tired -= this.dt;
      if (hot >= 0) { this.hunt = hot; brain.gen = this.stalk(hot); }
      if (phone.shown > 0 && !this.ran) { this.ran = true; this.hunt = -1; brain.gen = brain.stroll(); } if (!phone.shown) this.ran = false;
      brain.think(pub, this.me, this.dt); out.x = brain.x; out.y = brain.y;
    }
    /** The next thing to do, whenever the last is finished. */
    idea() {
      const { pub, phone } = this; this.hunt = -1; if (this.due === null) this.due = this.between(1, 14) + pub.t; const todo = phone.tasks.filter((t) => !t.done), hurry = pub.left < 22 + todo.length * 16;
      if (this.style !== 'hunter' && todo.length && (pub.t > this.due || hurry)) { const c = pub.crowd[this.me], best = todo.map((t) => { const [x, y] = sq.PLACES[t.place].face; return [hyp(x - c.x, y - c.y) + this.random() * 500, t.place]; }).sort((a, b) => a[0] - b[0])[0][1]; return this.task(best); }
      return this.usual();
    }
    *task(place) { const before = this.phone.tasks.filter((t) => t.done).length; yield* this.brain.visit(place, true); if (this.phone.tasks.filter((t) => t.done).length > before) { this.due = this.pub.t + this.between(9, 30); if (this.random() < 0.6) yield* this.brain.stand(this.between(0.3, 2)); } }
    dance() {
      const d = this.phone.dance; if (!d) return; if (d.k !== this.danceK) { this.danceK = d.k; const right = d.steps[d.k]; this.slip = right === undefined ? null : this.random() > this.k.slip ? right : this.random() < 0.6 ? null : (right + 1 + Math.floor(this.random() * 3)) % 4; this.late = this.between(0.15, 0.55); }
      if ((this.late -= this.dt) <= 0 && this.slip !== null && this.style !== 'still') { this.out.x = [0, 1, 0, -1][this.slip]; this.out.y = [-1, 0, 1, 0][this.slip]; }
    }

    /* ----- who are the others? ----- */
    odds(j, times) { const p = Math.min(0.97, Math.max(0.001, this.prior() + this.doubt[j])), o = (p / (1 - p)) * times; this.doubt[j] = o / (1 + o) - this.prior(); }
    prior() { const alive = this.pub.caught.filter((c) => !c).length - 1; return Math.max(0.0001, alive) / Math.max(1, this.pub.crowd.length - 1); }
    watch() {
      const { pub, k } = this; if (!this.doubt) return; const c = pub.crowd, fade = Math.exp(-this.dt / k.keep); for (let i = 0; i < c.length; i++) this.doubt[i] *= fade;
      for (const n of pub.news) {
        if (n.type === 'did' && this.random() < k.notice) this.did.push({ ...n, t: pub.t });
        if (n.type === 'star' && n.place >= 0) { const who = [...new Set(this.did.filter((d) => d.place === n.place && pub.t - d.t < 28 && d.i !== this.me && !c[d.i].gone).map((d) => d.i))]; const base = this.prior(), sum = who.reduce((a, j) => a + base + Math.max(0, this.doubt[j]), 0), unseen = (1 - k.notice) + 0.15; for (const j of who) { const p = base + Math.max(0, this.doubt[j]), share = (p / (sum || 1)) * (1 - unseen); this.doubt[j] = share + (1 - share) * p - base; } }
        if (n.type === 'wrong' && n.me !== this.me) this.doubt[n.me] = 0.97;
        if (n.type === 'beat') this.judge = 0.42; if (n.type === 'crumb') this.told = 0;
      }
      this.did = this.did.filter((d) => pub.t - d.t < 30);
      if (this.judge > 0 && (this.judge -= this.dt) <= 0) { const votes = [0, 0, 0, 0]; c.forEach((b) => { if (!b.gone && b.step !== null) votes[b.step]++; }); const right = votes.indexOf(Math.max(...votes)); c.forEach((b, j) => { if (b.gone || j === this.me || this.random() > k.notice) return; this.odds(j, b.step === right ? 0.95 : 1.9); }); }
      if (pub.event?.type === 'rain' && pub.event.t > 9 && this.judged !== pub.event.n) { this.judged = pub.event.n; c.forEach((b, j) => { if (!b.gone && j !== this.me && this.random() < k.notice) this.odds(j, sq.roofAt(b.x, b.y) < 0 ? 3.5 : 0.95); }); }
      if ((this.rested += this.dt) > 9) { this.rested = 0; c.forEach((b, j) => { if (!b.gone && j !== this.me && b.still > 26 && this.random() < k.notice) this.odds(j, 2.2); }); }
    }
    suspect() {
      const { pub, k, phone } = this, c = pub.crowd, me = c[this.me], base = this.prior();
      if (this.style === 'rash' || (k.rash && this.t > this.nextGuess)) { this.nextGuess = this.t + this.between(0.6, 1.4) * (k.rash || 1); const near = c.map((b, j) => [b.gone || j === this.me ? 1e9 : hyp(b.x - me.x, b.y - me.y), j]).sort((a, b) => a[0] - b[0]); return near[Math.floor(this.random() * 4)][1]; }
      const nothing = phone.tasks.every((t) => t.done) && pub.left < 30 ? 0.12 : 0; let best = -1, top = k.sure - nothing; c.forEach((b, j) => { if (b.gone || j === this.me) return; const p = base + this.doubt[j], d = hyp(b.x - me.x, b.y - me.y); if (p - d / 5000 > top && d < 750) { top = p - d / 5000; best = j; } }); return best;
    }
    /** Walk up to them, wait until the phone shows the right face, and press. */
    *stalk(j) {
      const b = () => this.pub.crowd[j]; let wait = this.between(0.6, 1.4) * this.k.react, left = 13;
      const right = () => { const { aim } = this.phone, me = this.pub.crowd[this.me]; return aim && hyp(me.x + aim.dx - b().x, me.y + aim.dy - b().y) < 9; };
      while (left > 0 && !b().gone && this.phone.cool <= 0) {
        if (right()) { if ((wait -= this.dt) <= 0) { this.out.grab = this.phone.aim.n; yield; this.hunt = -1; this.tired = this.between(1, 3); return; } if (hyp(b().x - this.pub.crowd[this.me].x, b().y - this.pub.crowd[this.me].y) > 46 && b().still === 0) { this.brain.push(Math.atan2(b().y - this.pub.crowd[this.me].y, b().x - this.pub.crowd[this.me].x)); } left -= this.dt; yield; }
        else { const me = this.pub.crowd[this.me], d = hyp(b().x - me.x, b().y - me.y), step = d > 90 ? 0.7 : 0.25; yield* this.brain.walk(b().x, b().y, { stop: 38, until: step, limit: 2 }); left -= step; if (d <= 38 && !right()) { yield* this.brain.hold(Math.atan2(b().y - me.y, b().x - me.x), 0.12); left -= 0.12; } }
      }
      this.hunt = -1; this.tired = this.between(4, 9);
    }

    /* ----- a pigeon's life ----- */
    bird() {
      const { pub, out } = this; if (this.seat === undefined) return out; const me = pub.birds.find((b) => b.seat === this.seat); if (!me) return out;
      const to = pub.crumbs.slice().sort((a, b) => hyp(a.x - me.x, a.y - me.y) - hyp(b.x - me.x, b.y - me.y))[0]; if (!this.roam || this.random() < this.dt / 4) this.roam = sq.anywhere(this.random); const [x, y] = to && this.t % 7 > this.k.react * 2 ? [to.x, to.y] : this.roam, d = hyp(x - me.x, y - me.y);
      if (d > 18) { out.x = (x - me.x) / d; out.y = (y - me.y) / d; } if (me.rest <= 0 && this.random() < this.dt / 7 && pub.crowd.filter((b) => !b.gone && hyp(b.x - me.x, b.y - me.y) < 100).length > 2) out.flap = true; return out;
    }
  }
  if (node) module.exports = { Player, LEVELS }; else (root.Crowd = root.Crowd || {}).ai = { Player, LEVELS };
})(typeof window === 'undefined' ? globalThis : window);
