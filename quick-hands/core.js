/* The heart of Quick Hands, without a screen: the list of mini-games, one player's run through one of them, computer fingers, the program of a match, and points.
   The same code runs on the TV, on every phone and in Node. How a mini-game is built: see BRIEF.md. */
(function (root) {
  'use strict';
  const Cozy = typeof window === 'undefined' ? require('../shared/core.js') : window.Cozy, STEP = 1 / 60;
  const QH = (root.QH = { minis: {}, rng: Cozy.rng, shuffle: Cozy.shuffle });
  QH.clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  QH.mix = (a, b, k) => a + (b - a) * k;
  /** 0 to 1 with a soft start and end. */
  QH.soft = (k) => { k = QH.clamp(k); return k * k * (3 - 2 * k); };
  QH.near = (list, x, y, reach) => { let best = -1, far = reach; list.forEach((p, i) => { if (!p) return; const d = Math.hypot(p[0] - x, p[1] - y); if (d < far) { far = d; best = i; } }); return best; };
  QH.sec = (v) => v.toFixed(2) + ' s';
  /** What a mini-game says at the end. q (0 to 1) decides who was best. */
  QH.win = (q, note = '') => ({ ok: true, q: Math.round(QH.clamp(q) * 1000) / 1000, note });
  /** extra: { flop: 'Soaked!', fx: 'wet' } makes it a funny disaster. fx: wet mud pie soot dizzy flat asleep. spare: true never costs a life. */
  QH.miss = (note = 'Too slow', extra = {}) => ({ ok: false, q: 0, note, ...extra });

  /** Adds a mini-game. Everything that is left out gets a sensible default. */
  QH.mini = (m) => { QH.minis[m.id] = { how: '', best: 'Fastest', seconds: 5, make: () => ({}), start: () => ({}), over: () => QH.miss(), ...m, len: (d, me) => (typeof m.seconds === 'function' ? m.seconds(d, me) : m.seconds || 5), words: (d) => (typeof m.say === 'function' ? m.say(d) : m.say) }; };
  QH.all = () => Object.values(QH.minis);

  /* ---------- speed ---------- */
  const SPEEDS = [1, 1.12, 1.24, 1.36, 1.46, 1.55];
  QH.level = (game) => Math.min(SPEEDS.length - 1, Math.floor((game - 1) / 5));
  QH.speed = (game) => SPEEDS[QH.level(game)];
  /** How time runs for one player. Extra time means a slower clock and wider margins; where all share one clock (`same`, `real`), only wider margins. */
  QH.me = (m, game, { seat, n, extra = false, color, hex }) => ({ seat, n, extra, color, hex, ease: extra ? 1.6 : 1, pace: m.real ? 1 : QH.speed(game) * (extra && !m.same ? 0.68 : 1) });
  QH.data = (m, game, seed, who) => { const level = QH.level(game); return { ...m.make(Cozy.rng(seed), { level: Math.min(3, level), n: who.length, human: who }) }; };

  /** One player's try at one mini-game. Times are in game seconds: real seconds times the player's pace. */
  QH.Run = class {
    constructor(m, d, me) { Object.assign(this, { m, d, me, t: 0, s: { ...m.start(d, me), r: null } }); this.len = m.len(d, me); }
    get done() { return !!this.s.r; }
    to(t) {
      const { m, d, me, s } = this;
      while (!s.r && this.t + STEP <= t + 1e-9) {
        if (this.echo && this.t + STEP >= this.len) return; // the copy of somebody's phone on the TV: only the phone itself decides how it ends
        this.t += STEP; if (this.t >= this.len - 1e-9) { s.r = m.over(s, d, me); break; } m.step?.(s, d, this.t, me, STEP); if (this.echo) s.r = null;
      }
    }
    finger(what, p, t) { this.to(t); if (!this.s.r && t >= 0 && t < this.len) this.m[what]?.(this.s, this.d, p, t, this.me); }
  };

  /* ---------- computer players ---------- */
  // react and sd: seconds. err: how often a silly mistake happens. aim: how far off a finger lands. quick: how fast fingers move.
  const SKILL = { easy: { react: 0.66, sd: 0.17, err: 0.3, aim: 2, quick: 0.62 }, medium: { react: 0.45, sd: 0.1, err: 0.13, aim: 1.2, quick: 0.82 }, hard: { react: 0.32, sd: 0.055, err: 0.045, aim: 0.65, quick: 1.04 } };
  /** A finger moved by the computer. It plays a Run through the same three doors as a person: down, move, up. */
  QH.Bot = class {
    constructor(run, level, random) { Object.assign(this, { run, rnd: random, mem: {}, x: 500, y: 620, held: false, lift: 0, ...SKILL[level] }); }
    gauss() { return Math.sqrt(-2 * Math.log(1 - this.rnd())) * Math.cos(6.2832 * this.rnd()); }
    /** A believable reaction time, in game seconds. */
    after() { return Math.max(0.2, this.react + this.gauss() * this.sd) * this.run.me.pace; }
    slip(k = 1) { return this.rnd() < this.err * k; }
    off(size) { return this.gauss() * this.aim * size; }
    down(x, y) { if (this.held) this.up(); this.held = true; this.x = x; this.y = y; this.run.finger('down', { x, y, id: 1 }, this.run.t); }
    to(x, y) { this.x = x; this.y = y; if (this.held) this.run.finger('move', { x, y, id: 1 }, this.run.t); }
    up() { if (this.held) { this.held = false; this.run.finger('up', { x: this.x, y: this.y, id: 1 }, this.run.t); } this.lift = 0; }
    tap(x, y) { this.down(x, y); this.lift = this.run.t + 0.07 * this.run.me.pace; }
    /** Do something once, when its time has come. */
    once(key, at, act) { if (!this.mem[key] && this.run.t >= at) { this.mem[key] = true; act(); } }
    step(t) {
      const { run } = this;
      while (!run.done && run.t + STEP <= t + 1e-9) { run.to(run.t + STEP); if (run.done) break; if (this.lift && run.t >= this.lift) this.up(); run.m.bot(this, run.s, run.d, run.t, run.me); }
    }
  };

  /** One mini-game with everybody in it, as the TV sees it. People play on their phones and arrive here through take(); computers play here. */
  QH.Round = class {
    constructor(m, d, mes) { Object.assign(this, { m, d, mes, runs: mes.map((me) => Object.assign(new QH.Run(m, d, me), { echo: true })), bots: mes.map(() => null), hub: m.hub ? m.hub.start(d, mes.length) : null }); this.share(); }
    /** A computer plays on for this seat from wherever things are. */
    bot(i, level, random) { this.runs[i].echo = false; this.bots[i] = new QH.Bot(this.runs[i], level, random); }
    /** News from a phone: its state after t game seconds. */
    take(i, s, t) { const run = this.runs[i]; if (this.bots[i] || run.s.r) return; const { hub } = run.s; run.s = { ...run.s, ...s }; if (this.hub) run.s.hub = hub; if (Number.isFinite(t)) run.t = QH.clamp(t, 0, run.len); }
    share() { if (this.hub) { const v = this.m.hub.view(this.hub); this.runs.forEach((r) => { r.s.hub = v; }); this.news = (this.news || 0) + 1; } }
    /** real: seconds since the start. */
    step(real) {
      this.runs.forEach((run, i) => { const t = real * this.mes[i].pace; this.bots[i] ? this.bots[i].step(t) : run.to(t); });
      if (this.hub) for (let i = 0; i < 4 && this.m.hub.step(this.hub, this.d, real * this.mes[0].pace, this.runs); i++) this.share();
    }
    get done() { return this.hub ? this.m.hub.done(this.hub) : this.runs.every((r) => r.done); }
    /** Seconds until nobody has any time left. */
    get longest() { return Math.max(...this.runs.map((r) => r.len / r.me.pace)); }
    results() { const { m, d } = this; this.runs.forEach((r) => { if (!r.s.r) r.s.r = m.over(r.s, d, r.me); }); return m.settle ? m.settle(this.runs, d, this.hub) : this.runs.map((r) => r.s.r); }
  };

  /* ---------- the short picture of what the fingers do ---------- */
  /** Plays a mini-game by a script of [time, x, y, down] and says where the finger is. */
  QH.Demo = class {
    constructor(m, look = {}) { this.m = m; this.look = look; this.reset(); }
    reset() { const { demo } = this.m; this.run = new QH.Run(this.m, JSON.parse(JSON.stringify(demo.d || {})), { seat: 0, n: 3, ease: 1, pace: 1, demo: true, ...this.look }); if (demo.s) Object.assign(this.run.s, JSON.parse(JSON.stringify(demo.s))); this.held = false; this.x = demo.do[0][1]; this.y = demo.do[0][2]; this.at = demo.from || 0; this.run.to(this.at); this.skip = 0; }
    /** Moves on by dt seconds. */
    go(dt) {
      const { demo } = this.m, to = demo.to; this.at += dt * (demo.speed || 1); if (this.at > to + 0.5) return this.reset(); const t = Math.min(this.at, to), { run } = this;
      while (run.t + STEP <= t && !(run.done && run.t > to)) {
        const now = run.t + STEP; run.to(now); if (run.done) run.t = now; let i = demo.do.findIndex((k) => k[0] > now); if (i < 0) i = demo.do.length; const a = demo.do[Math.max(0, i - 1)], b = demo.do[Math.min(i, demo.do.length - 1)], k = b[0] > a[0] ? QH.clamp((now - a[0]) / (b[0] - a[0])) : 0, down = !!a[3];
        this.x = QH.mix(a[1], b[1], k); this.y = QH.mix(a[2], b[2], k); const p = { x: this.x, y: this.y, id: 1 };
        if (down && !this.held) run.finger('down', p, now); else if (down) run.finger('move', p, now); else if (this.held) run.finger('up', p, now); this.held = down;
      }
    }
  };

  /* ---------- the program of a match ---------- */
  /** Picks the mini-games: no repeats, neighbors of different kinds, an easy start, a boss at every tenth place. `before`: ids from the last match, better not again. */
  QH.plan = (random, length, before = []) => {
    const all = QH.all(), bosses = Cozy.shuffle(all.filter((m) => m.boss), random), pool = all.filter((m) => !m.boss), old = new Set(before), n = length - Math.floor(length / 10);
    bosses.sort((a, b) => old.has(a.id) - old.has(b.id));
    const pick = [...Cozy.shuffle(pool.filter((m) => !old.has(m.id)), random), ...Cozy.shuffle(pool.filter((m) => old.has(m.id)), random)].slice(0, n); if (!pick.some((m) => m.easy)) pick[n - 1] = Cozy.shuffle(pool.filter((m) => m.easy), random)[0]; const best = Cozy.shuffle(pick, random);
    const full = () => { let r = 0, b = 0; return Array.from({ length }, (_, i) => (i % 10 === 9 ? bosses[b++ % bosses.length] : best[r++])); };
    const cost = () => full().reduce((bad, m, i, best) => { const p = best[i - 1], q = best[i - 2]; if (!i && !m.easy) bad += 9; if (p?.kind === m.kind) bad += 10; if (q?.kind === m.kind) bad += 2; if (p && q && !!p.stage === !!m.stage && !!q.stage === !!m.stage) bad += 1; if (m.kind === 'together') { if (i < 2) bad += 4; for (let k = 1; k < 4; k++) if (best[i - k]?.kind === 'together') bad += 6; } return bad; }, 0);
    // swap two at a time as long as the mix gets better
    let least = cost(); for (let tries = 0; tries < 900 && least > 0; tries++) { const i = Math.floor(random() * n), j = Math.floor(random() * n), swap = () => { [best[i], best[j]] = [best[j], best[i]]; }; swap(); const now = cost(); if (now <= least) least = now; else swap(); }
    return full().map((m) => m.id);
  };

  /* ---------- points ---------- */
  const MADE = 2, BEST = 1;
  /** results: one per player. Returns [{ points, best }]. Being best only counts when not everybody who made it was equally good. */
  QH.points = (results, m) => {
    const made = results.filter((r) => r.ok), top = Math.max(...made.map((r) => r.q)), first = made.filter((r) => r.q === top), one = !m.flat && first.length > 0 && (first.length < made.length || made.length === 1), times = m.boss ? 3 : 1;
    return results.map((r) => { const best = one && r.ok && r.q === top; return { best, points: r.ok ? (m.flat || MADE + (best ? BEST : 0)) * times : 0 }; });
  };
  QH.LIVES = 3;
  /** Lives after a mini-game. Nobody comes back from zero. */
  QH.lives = (lives, results, m) => lives.map((v, i) => (v <= 0 ? 0 : results[i].ok ? (m.boss ? Math.min(QH.LIVES, v + 1) : v) : results[i].spare ? v : v - 1));

  if (typeof module !== 'undefined') module.exports = QH;
})(typeof window === 'undefined' ? globalThis : window);
