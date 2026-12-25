/* Remembers a round, ten pictures a second, and finds the moments worth laughing about. The TV shows them only when the round is over. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined', sq = node ? require('./square.js') : root.Crowd.square, R = node ? require('./rules.js') : root.Crowd.rules, F = 13, HZ = 10, CARRY = [null, 'bread', 'cheese', 'flower'];
  const far = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2), whole = (n) => `${Math.max(2, Math.round(n))} seconds`;

  class Story {
    constructor(s) { this.s = s; this.n = s.crowd.length; this.frames = []; this.birds = []; this.events = []; this.notes = []; this.wait = 0; this.reach = s.seats.map(() => null); this.had = []; this.steps = s.seats.map(() => 0); }
    /** Call after every step. */
    watch(dt) {
      const { s } = this; for (const n of s.news) if (n.type === 'caught' || n.type === 'wrong') this.notes.push({ ...n, t: s.t });
      s.seats.forEach((p, a) => { const j = p.alive && p.aim ? p.aim.j : -1, b = j < 0 ? -1 : s.seats.findIndex((q) => q.alive && q.i === j), was = this.reach[a]; if (was && was.b !== b) { this.had.push({ a, b: was.b, t0: was.t, t1: s.t }); this.reach[a] = null; } if (b >= 0 && !this.reach[a]) this.reach[a] = { b, t: s.t }; });
      if ((this.wait -= dt) > 1e-9) return; this.wait += 1 / HZ; const f = new Int16Array(this.n * F);
      s.crowd.forEach((b, i) => { const o = i * F; f[o] = b.x * 10; f[o + 1] = b.y * 10; f[o + 2] = b.dir * 100; f[o + 3] = (b.gait % 3000) * 10; f[o + 4] = b.sp; f[o + 5] = b.act ? b.act.place + 1 : 0; f[o + 6] = b.act ? b.act.t * 100 : 0; f[o + 7] = b.step === null ? 0 : b.step + 1; f[o + 8] = b.stepT * 100; f[o + 9] = b.hop * 100; f[o + 10] = b.with + 1; f[o + 11] = CARRY.indexOf(b.carry); f[o + 12] = b.gone ? 1 : 0; });
      this.frames.push(f); this.birds.push(s.seats.map((p, seat) => (p.bird ? { seat, x: p.bird.x, y: p.bird.y, h: p.bird.h, dir: p.bird.dir, flap: p.bird.flap } : null)).filter(Boolean)); this.events.push(s.event ? { type: s.event.type, on: s.event.on, t: s.event.t } : null);
    }
    get length() { return Math.max(0, (this.frames.length - 1) / HZ); }
    /** The square as it was at a moment, smooth between two pictures. */
    at(time) {
      const p = Math.max(0, Math.min(this.frames.length - 1.001, time * HZ)), i = Math.floor(p), k = p - i, a = this.frames[i], b = this.frames[Math.min(i + 1, this.frames.length - 1)], mix = (o) => a[o] + (b[o] - a[o]) * k, crowd = this.crowd = this.crowd || this.s.crowd.map((c) => ({ look: c.look, flee: 0, did: 0, still: 0 }));
      crowd.forEach((c, n) => { const o = n * F; c.x = mix(o) / 10; c.y = mix(o + 1) / 10; c.dir = a[o + 2] / 100 + R.diff(b[o + 2] / 100, a[o + 2] / 100) * k; c.gait = mix(o + 3) / 10; c.sp = mix(o + 4); c.act = a[o + 5] ? { place: a[o + 5] - 1, t: a[o + 6] / 100 + k / HZ } : null; c.step = a[o + 7] ? a[o + 7] - 1 : null; c.stepT = a[o + 8] / 100 + k / HZ; c.hop = a[o + 9] / 100; c.with = a[o + 10] - 1; c.carry = CARRY[a[o + 11]]; c.gone = !!a[o + 12]; });
      const next = this.birds[Math.min(i + 1, this.birds.length - 1)]; return { t: time, crowd, event: this.events[i], birds: this.birds[i].map((f) => { const g = next.find((x) => x.seat === f.seat) || f; return { ...f, x: f.x + (g.x - f.x) * k, y: f.y + (g.y - f.y) * k }; }), crumbs: [], stars: [], shown: [] };
    }
    /** Where a player's villager was, for the trails. */
    path(seat, from, to) { const o = this.s.seats[seat].i * F, out = []; for (let i = Math.max(0, Math.floor(from * HZ)); i <= Math.min(this.frames.length - 1, to * HZ); i += 3) { const f = this.frames[i]; if (f[o + 12]) break; out.push([f[o] / 10, f[o + 1] / 10]); } return out; }

    /** The best moments: [{ kind, from, to, seats, text, score }]. name(seat) gives a name. */
    moments(name, max = 3) {
      const { s, frames } = this, P = s.seats, spot = (f, q) => { const o = P[q].i * F; return f[o + 12] ? null : { x: f[o] / 10, y: f[o + 1] / 10, act: f[o + 5] }; }, out = [], safe = Math.ceil(s.safe * HZ), caught = this.notes.filter((n) => n.type === 'caught');
      /* two players side by side, and nobody noticed */
      for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) { let run = 0, same = 0; for (let i = safe; i <= frames.length; i++) { const f = frames[i], x = f && spot(f, a), y = f && spot(f, b), near = x && y && far(x, y) < 78; if (near) { run++; if (x.act && x.act === y.act) same++; continue; } if (run >= 25) { const t1 = i / HZ, t0 = t1 - run / HZ, end = caught.find((n) => (n.who === a || n.who === b) && Math.abs(n.t - t1) < 0.4); const place = same > 12 ? sq.PLACES[(frames[i - 1] && spot(frames[i - 1], a)?.act || 0) - 1] : null; if (!end) out.push({ kind: 'side', from: Math.max(t0 - 0.5, t1 - 4.5), to: t1 + 0.7, seats: [a, b], score: 5 + Math.min(8, run / HZ) * 0.6 + (same > 12 ? 1.5 : 0), text: place ? `${name(a)} and ${name(b)} side by side at “${place.name}”. Neither had a clue.` : `${name(a)} and ${name(b)} stood together for ${whole(run / HZ)}. Neither had a clue.` }); } run = same = 0; } }
      /* the wrong villager, with the right one next to them */
      for (const n of this.notes) if (n.type === 'wrong') { const f = frames[Math.min(frames.length - 1, Math.floor(n.t * HZ))], me = spot(f, n.by); if (!me) continue; let best = 170, who = -1; P.forEach((_, q) => { const o = q !== n.by && spot(f, q); if (o && far(o, me) < best) { best = far(o, me); who = q; } }); out.push({ kind: 'wrong', from: n.t - 2.6, to: n.t + 2.2, seats: who >= 0 ? [n.by, who] : [n.by], score: who >= 0 ? 10 - best / 60 : 3, text: who >= 0 ? `${name(n.by)} grabbed the wrong one. ${name(who)} was right there!` : `${name(n.by)} was so sure. So very wrong.` }); }
      /* somebody had another player on the button and let go */
      for (const h of this.had) { const time = h.t1 - h.t0; if (time < 0.8 || caught.some((n) => n.who === h.b && n.t < h.t1 + 5 && n.t > h.t0)) continue; out.push({ kind: 'had', from: Math.max(h.t0 - 0.8, h.t1 - 4.2), to: h.t1 + 0.9, seats: [h.a, h.b], score: 6 + Math.min(4, time * 0.6), text: `${name(h.a)} had ${name(h.b)} on the Catch button for ${whole(time)}, and walked away.` }); }
      /* dancing out of step */
      if (s.slips) for (const d of s.slips) if (d.miss >= 3 && !caught.some((n) => n.who === d.seat && n.t < d.t1 + 4)) out.push({ kind: 'dance', from: Math.max(d.t0, d.t1 - 6), to: d.t1, seats: [d.seat], score: 4.5 + d.miss * 0.7, text: `${name(d.seat)} missed ${d.miss} dance steps. Nobody said a word.` });
      for (const n of caught) out.push({ kind: 'caught', from: n.t - 3.4, to: n.t + 1, seats: [n.by, n.who], score: 5.5, text: `How ${name(n.by)} found ${name(n.who)}.` });
      out.sort((a, b) => b.score - a.score); const pick = [], count = {}, seen = {}; for (const m of out) { if (pick.length >= max) break; const pair = m.seats.slice().sort().join(); if ((count[m.kind] || 0) >= 1 || seen[pair] || pick.some((q) => q.from < m.to && m.from < q.to)) continue; count[m.kind] = 1; seen[pair] = 1; m.from = Math.max(0, m.from); m.to = Math.min(this.length, m.to); pick.push(m); } return pick;
    }
  }
  if (node) module.exports = { Story }; else (root.Crowd = root.Crowd || {}).Story = Story;
})(typeof window === 'undefined' ? globalThis : window);
