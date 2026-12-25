/* The random number wheel. The result is drawn fairly first; the animation then lands on it. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const PALETTE = [['#cf4030', '#fff1d6'], ['#f6deb4', '#352018'], ['#2f6f60', '#fff1d6'], ['#f4b53f', '#352018'], ['#3f6f9e', '#fff1d6'], ['#e9c08a', '#352018']];
  const s = (tag, attrs, text) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text != null) n.textContent = text; return n; };
  const pt = (r, deg) => { const a = ((deg - 90) * Math.PI) / 180; return [r * Math.cos(a), r * Math.sin(a)]; };

  /** Wheel colors made from one player's color: new Cozy.Wheel({ palette: Cozy.wheelPalette('#cf4030') }) */
  Cozy.wheelPalette = (hex) => {
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const mix = (to, k) => rgb.map((v) => Math.round(v + (to - v) * k));
    return [rgb, mix(255, 0.72), mix(0, 0.28), mix(255, 0.55)].map((c) => [`rgb(${c})`, c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 140 ? '#352018' : '#fff1d6']);
  };

  /**
   * const wheel = new Cozy.Wheel({ values:[1,2,3,4,5,6], label:'Wheel', palette }); parent.append(wheel.el);
   * await wheel.press(signal)       lights the wheel up and waits for a click, Enter or Space. Does not spin.
   * await wheel.spin({ result: 4 }) spins and lands on that value. Without a result it draws a fair one.
   *                                 `time` in ms overrides the length, for example 2000 for computer turns.
   * wheel.idle(), wheel.cancel()    rest; forget a pending press or spin (its promise never resolves)
   * In a game: ask() waits for press() and returns the action with its number already drawn by Cozy.pick(wheel.values);
   * show() then spins to that number, on every device. Repeat a value in `values` to make it more likely.
   * Clicking while it spins skips to the result.
   */
  class Wheel {
    constructor({ values = [1, 2, 3, 4, 5, 6], label = 'Wheel', palette = PALETTE } = {}) {
      this.values = values; this.label = label; this.angle = 0; this.run = 0;
      const n = values.length, w = (this.slice = 360 / n);
      this.el = Cozy.el('button', { type: 'button', class: 'wheel', disabled: true });
      const root = s('svg', { viewBox: '-110 -114 220 224', 'aria-hidden': 'true' });
      root.append(s('circle', { r: 106, fill: '#3d2216' }), s('circle', { r: 102, fill: '#8a5230' }), s('circle', { r: 93, fill: '#3d2216' }));
      this.disc = s('g', {}); this.slices = [];
      values.forEach((v, i) => {
        // with a count that leaves the first and last slice the same color, shift the last one
        const [bg, fg] = palette[(i === n - 1 && i % palette.length === 0 ? 1 : i) % palette.length];
        const g = s('g', { class: 'slice' }), [x1, y1] = pt(91, -w / 2), [x2, y2] = pt(91, w / 2);
        g.setAttribute('transform', `rotate(${i * w})`);
        g.append(s('path', { d: `M0 0L${x1} ${y1}A91 91 0 0 1 ${x2} ${y2}Z`, fill: bg, stroke: '#3d2216', 'stroke-width': 2, 'stroke-linejoin': 'round' }),
          s('text', { y: -63, fill: fg, 'font-size': n > 8 ? 24 : 36 }, v));
        this.slices.push(g); this.disc.append(g);
      });
      for (let i = 0; i < n; i++) { const [cx, cy] = pt(97.5, i * w + w / 2); this.disc.append(s('circle', { cx, cy, r: 3.6, fill: '#f4b53f', stroke: '#3d2216' })); }
      const hub = s('g', { class: 'hub' });
      this.hubText = s('text', { y: 1, fill: '#352018', 'font-size': 20 });
      hub.append(s('circle', { r: 32, cy: 2, fill: '#b9741a' }), s('circle', { r: 32, fill: '#f4b53f' }), s('circle', { r: 27, fill: '#ffd57f' }), this.hubText);
      this.pointer = s('g', {});
      this.pointer.append(s('path', { d: 'M0 -76L-12 -103Q-12 -113 0 -113Q12 -113 12 -103Z', fill: '#fff1d6', stroke: '#3d2216', 'stroke-width': 3, 'stroke-linejoin': 'round' }));
      root.append(this.disc, hub, this.pointer); this.el.append(root);
      this.group = [this];
      this.el.addEventListener('click', () => { if (this.group.some((w) => w.skip)) this.group.forEach((w) => w.skip?.()); else this.onpress?.(); });
      this.idle();
    }
    say(text, size) { this.hubText.textContent = text; this.hubText.setAttribute('font-size', size); }
    turn(a) { this.angle = a; this.disc.setAttribute('transform', `rotate(${a})`); }
    aria(t) { this.el.setAttribute('aria-label', `${this.label}: ${t}`); }
    /** Rest state, not clickable. */
    idle() { this.onpress = this.skip = null; this.el.disabled = true; this.el.classList.remove('ready', 'landed'); this.slices.forEach((g) => g.classList.remove('hit')); this.say('', 20); this.aria('waiting'); }
    cancel() { this.run++; cancelAnimationFrame(this.raf); this.idle(); }
    ready(onpress) { this.idle(); this.el.disabled = false; this.el.classList.add('ready'); this.say('Spin', 20); this.aria('press to spin'); this.onpress = onpress; }
    press(signal) {
      this.cancel();
      return new Promise((res) => { if (signal?.aborted) return; signal?.addEventListener('abort', () => { if (this.onpress) this.cancel(); }, { once: true }); this.ready(() => { this.idle(); res(); }); });
    }
    spin({ result, time: wanted } = {}) {
      this.cancel();
      const run = this.run, n = this.values.length;
      const index = result === undefined ? Cozy.randomInt(n) : this.values.indexOf(result);
      if (index < 0) throw new Error(`Wheel has no value ${result}`);
      const from = this.angle, quick = Cozy.settings.speed === 'quick';
      const rest = -index * this.slice + (Math.random() - 0.5) * this.slice * 0.66;
      const to = from + (quick ? 360 : 1440) + ((((rest - from) % 360) + 360) % 360);
      const time = Cozy.reducedMotion() ? 0 : (wanted ?? (quick ? 750 : 3600)) + this.group.indexOf(this) * (quick ? 90 : 260);
      this.el.disabled = false; this.say('', 20); this.aria('spinning');
      return new Promise((res) => {
        let skipped = false, t0, last = Math.floor((from + this.slice / 2) / this.slice), kick = 0;
        this.skip = () => { skipped = true; };
        const land = () => {
          this.turn(((to % 360) + 360) % 360); this.pointer.removeAttribute('transform'); this.skip = null; this.el.disabled = true;
          const v = this.values[index];
          this.slices[index].classList.add('hit'); this.el.classList.add('landed'); this.say(v, 38); this.aria(`landed on ${v}`); Cozy.sound('land');
          setTimeout(() => { if (run === this.run) res(v); }, Cozy.ms(380));
        };
        const frame = (t) => {
          if (run !== this.run) return;
          t0 ??= t; const p = time ? Math.min(1, (t - t0) / time) : 1;
          if (skipped || p >= 1) return land();
          this.turn(from + (to - from) * (1 - (1 - p) ** 3.2));
          const peg = Math.floor((this.angle + this.slice / 2) / this.slice);
          if (peg !== last) { last = peg; kick = 1; if (this.group[0] === this) Cozy.sound('tick'); }
          kick *= 0.82; this.pointer.setAttribute('transform', `rotate(${-16 * kick} 0 -108)`);
          this.raf = requestAnimationFrame(frame);
        };
        this.raf = requestAnimationFrame(frame);
      });
    }
  }

  /**
   * Several wheels that act as one: new Cozy.WheelSet({ count: 2 }). press(signal) as above;
   * spin({ result: [3, 5] }) resolves the list of numbers. use(n) shows only the first n wheels.
   */
  class WheelSet {
    constructor({ count = 2, label = 'Wheel', ...opts } = {}) {
      this.all = Array.from({ length: count }, (_, i) => new Wheel({ ...opts, label: count > 1 ? `${label} ${i + 1}` : label }));
      this.values = this.all[0].values; this.el = Cozy.el('div', { class: 'wheel-set' }, this.all.map((w) => w.el)); this.use(count);
    }
    use(n) { this.wheels = this.all.slice(0, n); this.all.forEach((w, i) => { w.el.hidden = i >= n; w.group = this.wheels; }); this.el.dataset.n = n; }
    idle() { this.wheels.forEach((w) => w.idle()); }
    cancel() { this.wheels.forEach((w) => w.cancel()); }
    press(signal) { return Promise.race(this.wheels.map((w) => w.press(signal))).then(() => this.idle()); }
    spin({ result = [], time } = {}) { return Promise.all(this.wheels.map((w, i) => w.spin({ result: result[i], time }))); }
  }
  /** Spin separate wheels or sets at the same time, for example attacker against defender: Cozy.spinAll([[red, [6, 4]], [blue, [5]]]) */
  Cozy.spinAll = async (pairs) => {
    const flat = pairs.flatMap(([w]) => w.wheels || [w]), old = flat.map((w) => w.group);
    flat.forEach((w) => (w.group = flat));
    try { return await Promise.all(pairs.map(([w, result]) => w.spin({ result }))); } finally { flat.forEach((w, i) => (w.group = old[i])); }
  };
  Cozy.Wheel = Wheel; Cozy.WheelSet = WheelSet;
})();
