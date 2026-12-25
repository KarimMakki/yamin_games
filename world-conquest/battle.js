/* The battle tray: up to three wheels for the attacker against two for the defender.
   const tray = new BattleTray(element); tray.set({ from, to }); await tray.play(trace, { slow, onround, stopped }) */
(function () {
  'use strict';
  const el = Cozy.el, R = ConquestRules, sleep = Cozy.sleep;

  /** Turns one shared wheel to a number in exactly `ms`; the shared spin() has a fixed length, and battles need short ones too. */
  const rest = (w) => { w.cancel(); w.el.classList.remove('won', 'lost', 'spare'); };
  const settle = (w, value) => { rest(w); const i = w.values.indexOf(value); w.turn((((-i * w.slice) % 360) + 360) % 360); w.slices[i].classList.add('hit'); w.el.classList.add('landed'); w.say(value, 40); w.aria(`landed on ${value}`); };
  const whirl = (w, value, ms, turns, ticks, over) => new Promise((done) => {
    rest(w); const i = w.values.indexOf(value), from = w.angle, home = -i * w.slice + (Math.random() - 0.5) * w.slice * 0.6, to = from + turns * 360 + ((((home - from) % 360) + 360) % 360), t0 = performance.now(); let last = 0;
    if (ms < 20 || Cozy.reducedMotion()) { settle(w, value); return done(); }
    const frame = (t) => {
      const p = over() ? 1 : Math.min(1, Math.max(0, (t - t0) / ms)); w.turn(from + (to - from) * (1 - (1 - p) ** 2.8));
      const peg = Math.floor(w.angle / w.slice); if (ticks && peg !== last) { last = peg; Cozy.sound('tick'); }
      if (p < 1) return requestAnimationFrame(frame); w.turn(((to % 360) + 360) % 360); w.slices[i].classList.add('hit'); w.el.classList.add('landed'); w.say(value, 40); w.aria(`landed on ${value}`); done();
    };
    requestAnimationFrame(frame);
  });

  class BattleTray {
    constructor(host) {
      this.host = host; this.sets = new Map();
      const side = (kind) => { const s = { kind, token: el('span', { class: 'who' }), name: el('span', { class: 'where' }), count: el('b', { class: 'count' }), wheels: el('div', { class: 'spinners' }) }; s.el = el('div', { class: 'fighter ' + kind }, el('div', { class: 'line' }, s.token, s.name, s.count), s.wheels); return s; };
      this.a = side('attack'); this.d = side('defend');
      this.gauge = el('div', { class: 'gauge' }, el('i'), el('span')); host.append(this.a.el, this.d.el, this.gauge);
      host.addEventListener('click', () => { if (this.playing) this.hurry = true; });
    }
    get open() { return !this.host.hidden; }
    hide() { if (this.playing) return; this.host.hidden = true; }
    wheels(player, n) {
      const key = player.hex + n; if (!this.sets.has(key)) this.sets.set(key, new Cozy.WheelSet({ count: n, label: `${n === 3 ? 'Attack' : 'Defense'} wheel`, palette: Cozy.wheelPalette(player.hex) })); return this.sets.get(key);
    }
    fighter(s, player, where, armies, n, use) {
      s.token.replaceChildren(el('span', { class: 'token', style: `--c:${player.hex}`, html: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${player.symbol}"/></svg>` })); s.name.textContent = where; this.count(s, armies);
      const set = this.wheels(player, n); if (s.set !== set) { s.set = set; s.wheels.replaceChildren(set.el); } set.use(use);
    }
    count(s, n) { s.count.textContent = n; }
    /** Shows who fights whom. from and to: { player, region, armies }. onspin makes the attacker's wheels a button. */
    set({ from, to, risk, onspin, text = '' }) {
      this.host.hidden = false; const wheels = Math.min(3, risk ?? from.armies - 1);
      this.fighter(this.a, from.player, R.name(from.region), from.armies, 3, Math.max(1, wheels)); this.fighter(this.d, to.player, R.name(to.region), to.armies, 2, Math.min(2, to.armies)); this.odds(null); this.say(text);
      for (const w of this.a.set.wheels.concat(this.d.set.wheels)) rest(w); if (onspin) for (const w of this.a.set.wheels) w.ready(() => setTimeout(onspin)); // later, or the tap that starts a battle would also hurry it
    }
    odds(win) { this.gauge.classList.toggle('odds', win != null); if (win == null) return; const p = win > 0.995 && win < 1 ? 99 : win < 0.005 && win > 0 ? 1 : Math.round(win * 100); this.gauge.firstChild.style.width = p + '%'; this.gauge.firstChild.style.background = this.a.set.wheels[0] ? this.a.token.firstChild.style.getPropertyValue('--c') : ''; this.gauge.lastChild.textContent = `${p}% chance to take it`; }
    say(text) { if (!this.gauge.classList.contains('odds')) this.gauge.lastChild.textContent = text; }
    judge(round) { // strongest against strongest, second against second
      const order = (list) => list.map((v, i) => [v, i]).sort((x, y) => y[0] - x[0]).map((x) => x[1]), a = order(round.attack), d = order(round.defend), A = this.a.set.wheels, D = this.d.set.wheels;
      a.forEach((i, k) => { if (k >= d.length) return A[i].el.classList.add('spare'); const won = round.attack[i] > round.defend[d[k]]; A[i].el.classList.add(won ? 'won' : 'lost'); D[d[k]].el.classList.add(won ? 'lost' : 'won'); }); d.slice(a.length).forEach((i) => D[i].el.classList.add('spare'));
    }
    /** Plays a whole battle. slow: somebody here takes part, so the first spin takes its time. onround(round) after each. */
    async play(trace, { slow, onround, gone }) {
      this.playing = true; this.hurry = false; const { rounds } = trace, n = rounds.length, over = () => this.hurry || gone(), ms = (t) => (over() ? 0 : Cozy.ms(t));
      const pause = async (t) => { for (const end = performance.now() + ms(t); performance.now() < end && !over(); ) await sleep(Math.min(40, Math.max(0, end - performance.now()))); };
      try {
        for (const [k, round] of rounds.entries()) {
          this.a.set.use(round.attack.length); this.d.set.use(round.defend.length); const all = this.a.set.wheels.concat(this.d.set.wheels), values = round.attack.concat(round.defend);
          const grand = slow && (k === 0 || (k === n - 1 && n > 3)), beat = Math.min(slow ? 240 : 140, Math.max(28, (slow ? 2300 : 560) / n));
          if (n > 1) this.say(k ? `Round ${k + 1}` : 'To the end!'); else this.say('');
          if (grand) await Promise.all(all.map((w, i) => whirl(w, values[i], ms((k ? 520 : 950) + i * 110), k ? 1 : 2, i === 0, over)));
          else if (beat > 90) await Promise.all(all.map((w, i) => whirl(w, values[i], ms(beat * 0.62), 0, i === 0, over)));
          else { all.forEach((w, i) => settle(w, values[i])); if (!over() || k === n - 1) Cozy.sound('tick'); }
          if (grand && !over()) { Cozy.sound('land'); await pause(130); } this.judge(round); this.count(this.a, round.from); this.count(this.d, round.to); onround(round, k, over());
          if (k < n - 1 && !over()) await pause(grand ? 460 : beat * 0.38); else if (k === n - 1) await pause(slow ? 380 : 110);
        }
      } finally { this.playing = false; }
    }
  }
  window.BattleTray = BattleTray;
})();
