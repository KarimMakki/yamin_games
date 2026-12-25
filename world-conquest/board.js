/* The paper map: land, seas, army badges, arrows, moving armies, dragging and zooming. Knows nothing about turns.
   const map = new ConquestMap(element); map.paint(owner, armies, palette); await map.travel(...) */
(function () {
  'use strict';
  const R = ConquestRules, M = WorldMap, W = M.width, H = M.height, NS = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs = {}, ...kids) => { const n = document.createElementNS(NS, tag); for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]); n.append(...kids); return n; };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  /* where the badge of each region sits */
  const SPOT = {
    alaska: [122, 142], arctic: [262, 140], greenland: [549, 74], rockies: [250, 221], greatLakes: [345, 208], quebec: [478, 226], west: [290, 322], east: [406, 352], mexico: [334, 446],
    caribbean: [502, 566], andes: [462, 668], amazon: [552, 652], patagonia: [500, 790],
    iceland: [640, 106], britain: [665, 208], nordics: [786, 96], centralEurope: [806, 250], atlantic: [694, 306], mediterranean: [868, 336], steppe: [950, 196],
    sahara: [716, 500], nile: [838, 472], horn: [900, 556], congo: [826, 628], cape: [846, 752], madagascar: [942, 726],
    arabia: [962, 436], centralAsia: [1050, 316], urals: [1080, 176], siberia: [1166, 138], yakutia: [1300, 134], kamchatka: [1432, 140], baikal: [1246, 212], mongolia: [1246, 288], japan: [1362, 350], china: [1192, 376], india: [1096, 446], indochina: [1198, 482],
    indonesia: [1240, 600], newGuinea: [1376, 632], outback: [1296, 744], reef: [1388, 772],
  };
  const AT = R.IDS.map((id) => SPOT[id]);
  /* dashed lines over water, from coast to coast */
  const ROUTES = 'M62 128Q30 116-6 116M1562 128Q1584 114 1606 116M512 120Q528 108 543 106M412 206C408 128 512 190 553 146M502 184Q532 182 556 160M600 78L604 84M632 112Q640 126 646 142M652 92Q690 82 728 94M684 152Q704 132 730 128M690 218L711 212M668 249L673 263M796 164Q804 172 800 184M608 638Q650 616 688 572M654 408L661 416M788 418Q776 420 768 428M848 425Q852 440 846 456M878 376L897 382M912 664Q934 668 946 686M902 712L929 714M925 522L934 520M1330 298Q1350 286 1372 298M1307 366Q1314 376 1326 376M1184 584L1172 588M1288 628Q1312 612 1336 622M1276 664Q1292 672 1300 690M1366 656Q1350 664 1340 680M1386 660L1380 676';
  const LABEL = { northAmerica: [128, 326], southAmerica: [352, 742], europe: [562, 330], africa: [676, 690], asia: [1478, 300], oceania: [1150, 806] };
  const PAPER = { northAmerica: '#f6e6a8', southAmerica: '#eeb893', europe: '#cfe0a8', africa: '#f3c97f', asia: '#e6c0b4', oceania: '#a9d0d4' };

  /* small ink drawings for the empty seas */
  const ART = `
    <g transform="translate(172 640)"><circle r="62" stroke-width="1.5"/><circle r="55" stroke-width=".8"/><circle r="17" stroke-width="1.5"/>
      ${[0, 90, 180, 270].map((a) => `<path transform="rotate(${a})" d="M0-86L9-12H-9Z" class="p"/><path transform="rotate(${a})" d="M0-86L9-12H0Z" class="i"/>`).join('')}${[45, 135, 225, 315].map((a) => `<path transform="rotate(${a})" d="M0-52L6-14H-6Z" class="p"/><path transform="rotate(${a})" d="M0-52L6-14H0Z" class="i"/>`).join('')}<circle r="7" class="p"/><text y="-94" class="n">N</text></g>
    <g transform="translate(590 452)"><path d="M-34 14Q-30 34-10 34H22Q34 32 40 12L28 16H-22Z" class="p"/><path d="M-6 16V-44M20 16V-30"/><path d="M-30 4Q-14-14-8-40Q14-22 10 4Q-10-4-30 4Z" class="p"/><path d="M14 6Q22-6 21-28Q40-14 36 6Q26 0 14 6Z" class="p"/><path d="M-6-44Q4-52 12-46Q6-42-6-40" class="i"/><path d="M-20 24H26M-50 42q8-8 16 0t16 0t16 0t16 0t16 0t16 0"/></g>
    <g transform="translate(262 868)"><path d="M-64 8C-56-30 0-38 34-18C50-8 58-14 60-30C48-32 44-44 52-50C58-48 64-44 66-38C68-46 76-50 84-48C86-38 78-30 70-28C70 0 52 22 16 24C-18 28-56 26-64 8Z" class="p"/><path d="M-62 8Q-36 20-8 10M-8 14Q-2 26-14 34Q-26 30-24 18"/><circle cx="-40" cy="-4" r="2.5" class="i"/><path d="M-22-32Q-26-50-38-52M-22-32Q-20-50-8-54M-84 32q8-7 16 0t16 0M34 34q8-7 16 0t16 0t16 0"/></g>
    <g transform="translate(1072 664)"><path d="M-72 22C-72-22-44-24-40 22M-26 22C-26-26 10-26 12 22M26 22C24-10 34-40 58-44C76-46 86-34 84-24C76-18 68-20 62-22C52-18 48 0 50 22" class="p"/><path d="M84-24L72-28M56-44Q52-58 40-58Q46-50 46-42M58-60Q60-52 62-45"/><circle cx="66" cy="-35" r="2.4" class="i"/><path d="M-92 24q8-7 16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0t16 0M-66 2l-8-5M-58-8l-4-9M-48-6l4-8M-20 0l-8-4M-10-12l-3-9M2-8l5-8M32-10l-9-3M40-28l-8-6" /></g>
    <g transform="translate(744 902)"><path d="M-26 8Q-22 22-8 22H14Q24 20 28 6Z" class="p"/><path d="M0 8V-34"/><path d="M-20 2Q-6-10-2-32Q18-14 14 2Q-2-4-20 2Z" class="p"/><path d="M0-34Q8-40 14-35Q8-32 0-30" class="i"/><path d="M-40 28q8-7 16 0t16 0t16 0t16 0t16 0"/></g>
    <g transform="translate(1520 560)"><path d="M-38 12a15 15 0 0 1 4-29a22 22 0 0 1 40-6a18 18 0 0 1 27 12a13 13 0 0 1-2 23Z" class="p"/><path d="M-14-4q4-4 8 0M4-4q4-4 8 0M-6 5q5 6 10 0M-52 22q-16 6-30 0M-46 32q-20 10-44 2M-56 12q-10 3-18 0"/></g>
    <path d="M60 470q8-7 16 0t16 0M470 420q8-7 16 0t16 0M610 800q8-7 16 0t16 0M985 850q8-7 16 0t16 0t16 0M1030 560q8-7 16 0t16 0M1440 440q8-7 16 0t16 0M1180 930q8-7 16 0t16 0M400 960q8-7 16 0t16 0M250 540q8-7 16 0t16 0M1490 700q8-7 16 0t16 0M690 780q8-7 16 0t16 0M60 860q8-7 16 0t16 0M930 940q8-7 16 0t16 0M546 230q8-7 16 0t16 0M1370 480q8-7 16 0t16 0"/>`;

  const TOKEN = (c) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${c.symbol}"/></svg>`;

  class ConquestMap {
    constructor(host) {
      this.at = AT; this.host = host; this.view = { z: 1, x: 0, y: 0 }; this.shown = { owner: [], armies: [] };
      const land = s('g', { class: 'land' }), defs = s('defs'), bands = s('g');
      this.land = R.IDS.map((id, r) => { const p = s('path', { d: M.regions[id].d, fill: PAPER[R.CONT[R.CONT_OF[r]].id], class: 'region' }); land.append(p); return p; });
      this.band = R.IDS.map((id) => { defs.append(s('clipPath', { id: 'in-' + id }, s('path', { d: M.regions[id].d }))); const p = s('path', { d: M.regions[id].d, 'clip-path': `url(#in-${id})`, class: 'band' }); bands.append(p); return p; });
      defs.insertAdjacentHTML('beforeend', '<radialGradient id="sea" cx="50%" cy="46%" r="72%"><stop offset="0" stop-color="#e6ebd4"/><stop offset=".7" stop-color="#d6e2cf"/><stop offset="1" stop-color="#bfd1bb"/></radialGradient>');
      const art = s('g', { class: 'art' }); art.innerHTML = ART;
      this.svg = s('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true', class: 'paper-map' }, defs, s('rect', { width: W, height: H, fill: 'url(#sea)' }),
        s('path', { class: 'grid', d: [200, 400, 600, 800, 1000, 1200, 1400].map((x) => `M${x} 0V${H}`).join('') + [125, 285, 445, 605, 765, 925].map((y) => `M0 ${y}H${W}`).join('') }), art,
        ...[[30, .16], [20, .2], [11, .32]].map(([w, o]) => s('path', { d: M.coast, class: 'shallows', 'stroke-width': w, opacity: o })), s('path', { d: ROUTES, class: 'routes' }),
        land, bands, s('path', { d: M.lakes, class: 'lakes' }), s('path', { d: M.inner, class: 'inner' }), s('path', { d: M.outer, class: 'outer' }), s('path', { d: M.coast, class: 'coast' }),
        (this.shade = s('g', { class: 'shade' })));
      this.shadow = R.IDS.map((id) => { const p = s('path', { d: M.regions[id].d }); this.shade.append(p); return p; });
      this.over = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'over', 'aria-hidden': 'true' }, (this.glow = s('g')), (this.arrows = s('g')));
      this.badges = Cozy.el('div', { class: 'badges' });
      this.badge = R.IDS.map((id, r) => {
        const b = Cozy.el('button', { type: 'button', class: 'badge', tabindex: -1, style: `left:${(AT[r][0] / W) * 100}%;top:${(AT[r][1] / H) * 100}%` }, Cozy.el('span', { class: 'disc' }, Cozy.el('i'), Cozy.el('b')), Cozy.el('span', { class: R.name(r).length > 14 ? 'rname two' : 'rname' }, R.name(r)), Cozy.el('span', { class: 'tip' }));
        b.addEventListener('click', (e) => { if (e.detail === 0) this.ontap?.(r); }); // keyboard; taps are handled below, by the nearest legal spot
        this.badges.append(b); return b;
      });
      this.ribbon = R.CONT.map((c) => { const [x, y] = LABEL[c.id], n = Cozy.el('div', { class: 'ribbon', style: `left:${(x / W) * 100}%;top:${(y / H) * 100}%;--p:${PAPER[c.id]}` }, Cozy.el('span', {}, c.name), Cozy.el('b', {}, '+' + c.bonus)); this.badges.append(n); return n; });
      this.world = Cozy.el('div', { class: 'world' }, this.svg, Cozy.el('div', { class: 'grain' }), this.over, this.badges);
      const zoom = (k, label, text) => Cozy.el('button', { type: 'button', class: 'zoom', 'aria-label': label, title: label, onclick: () => this.zoomBy(k) }, text);
      this.tools = Cozy.el('div', { class: 'zooms' }, zoom(1.5, 'Zoom in', '+'), zoom(1 / 1.5, 'Zoom out', '−'));
      host.append(this.world, this.tools); this.gestures();
      new ResizeObserver(() => this.fit()).observe(host); this.fit();
    }

    /* ----- view ----- */
    fit() {
      const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
      const first = !this.w, z = this.view.z, was = this.w && [(this.w / 2 - this.view.x) / z / this.base, (this.h / 2 - this.view.y) / z / this.base];
      this.w = w; this.h = h; this.base = Math.min(w / W, h / H); this.cover = Math.max(w / W, h / H) / this.base; this.world.style.width = W * this.base + 'px'; this.world.style.height = H * this.base + 'px';
      if (first || !was) { this.view.z = this.cover; this.center(806, 480); } else { this.view.z = Math.max(z === this.fitted ? this.cover : z, 1); this.center(...was); }
      this.fitted = this.cover;
    }
    center(x, y) { const k = this.base * this.view.z; this.view.x = this.w / 2 - x * k; this.view.y = this.h / 2 - y * k; this.apply(); }
    apply() {
      const v = this.view, w = W * this.base * v.z, h = H * this.base * v.z;
      v.x = w <= this.w ? (this.w - w) / 2 : clamp(v.x, this.w - w, 0); v.y = h <= this.h ? (this.h - h) / 2 : clamp(v.y, this.h - h, 0);
      this.world.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`; const k = this.base * v.z;
      this.world.style.setProperty('--inv', 1 / v.z); const size = clamp(k * 46, 22, 40); this.size = size; this.world.style.setProperty('--badge', size + 'px'); this.spread(k, size);
      this.host.classList.toggle('far', k < 0.48); this.host.classList.toggle('near', k >= 0.48); this.host.classList.toggle('drag', w > this.w + 1 || h > this.h + 1);
    }
    /** On small screens badges would overlap, so they push each other aside a little. Positions depend only on the scale. */
    spread(k, size) {
      const need = (size + 3.5) / k, step = Math.round(need * 2) / 2; if (this.step === step) return; this.step = step; this.at = AT.map((p) => p.slice());
      for (let i = 0; i < 60; i++) { let moved = false; for (let a = 0; a < AT.length; a++) { for (let b = a + 1; b < AT.length; b++) { const p = this.at[a], q = this.at[b], dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1, over = step - d; if (over > 0.5) { const x = (dx / d) * over * 0.26, y = (dy / d) * over * 0.26; p[0] -= x; p[1] -= y; q[0] += x; q[1] += y; moved = true; } } const p = this.at[a]; p[0] += (AT[a][0] - p[0]) * 0.04; p[1] += (AT[a][1] - p[1]) * 0.04; } if (!moved) break; }
      const m = (size / 2 + 4) / k; this.at.forEach((p, r) => { p[0] = clamp(p[0], m, W - m); p[1] = clamp(p[1], m, H - m); this.badge[r].style.left = (p[0] / W) * 100 + '%'; this.badge[r].style.top = (p[1] / H) * 100 + '%'; }); if (this.shot) this.arrow(...this.shot);
    }
    zoomTo(z, px = this.w / 2, py = this.h / 2) { const v = this.view, old = v.z; v.z = clamp(z, 1, Math.max(3, this.cover * 2.2)); v.x = px - ((px - v.x) * v.z) / old; v.y = py - ((py - v.y) * v.z) / old; this.apply(); }
    zoomBy(k) { cancelAnimationFrame(this.pan); const from = this.view.z, to = clamp(from * k, 1, Math.max(3, this.cover * 2.2)), t0 = performance.now(), step = (t) => { const p = clamp((t - t0) / 180, 0, 1); this.zoomTo(from + (to - from) * p); if (p < 1) this.pan = requestAnimationFrame(step); }; this.pan = requestAnimationFrame(step); }
    /** Slides the map so that these regions can be seen. Does nothing when they already are. */
    async look(...regions) {
      if (!this.host.classList.contains('drag') || this.held) return;
      const k = this.base * this.view.z, pts = regions.map((r) => this.at[r]), wraps = regions.length === 2 && Math.abs(pts[0][0] - pts[1][0]) > 800, use = wraps ? [pts[1]] : pts, m = 44;
      const xs = use.map((p) => p[0] * k + this.view.x), ys = use.map((p) => p[1] * k + this.view.y);
      if (Math.min(...xs) > m && Math.max(...xs) < this.w - m && Math.min(...ys) > m * 0.8 && Math.max(...ys) < this.h - m * 0.8) return;
      const from = { ...this.view }, cx = use.reduce((n, p) => n + p[0], 0) / use.length, cy = use.reduce((n, p) => n + p[1], 0) / use.length; this.center(cx, cy); const to = { ...this.view };
      cancelAnimationFrame(this.pan); const t0 = performance.now(), time = Cozy.reducedMotion() ? 1 : Cozy.ms(340);
      await new Promise((done) => { const step = (t) => { const p = clamp((t - t0) / time, 0, 1), e = 1 - (1 - p) ** 3; if (this.held) return done(); this.view.x = from.x + (to.x - from.x) * e; this.view.y = from.y + (to.y - from.y) * e; this.apply(); p < 1 ? (this.pan = requestAnimationFrame(step)) : done(); }; step(t0); setTimeout(done, time + 200); });
    }
    gestures() {
      const live = new Map(); let start, moved, pinch;
      const at = (e) => { const b = this.host.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
      this.host.addEventListener('pointerdown', (e) => { if (e.target.closest('.zoom') || e.button > 0) return; live.set(e.pointerId, at(e)); this.held = true; if (live.size === 1) { start = at(e); moved = false; } if (live.size === 2) { const [a, b] = [...live.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: this.view.z }; moved = true; } });
      addEventListener('pointermove', (e) => {
        const old = live.get(e.pointerId); if (!old) return; const p = at(e);
        if (!moved && Math.hypot(p[0] - start[0], p[1] - start[1]) > 9) moved = true;
        if (!moved) return; live.set(e.pointerId, p);
        if (live.size === 2) { const [a, b] = [...live.values()]; this.zoomTo((pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1])) / pinch.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
        else { this.view.x += p[0] - old[0]; this.view.y += p[1] - old[1]; this.apply(); }
      });
      const end = (e, tap) => { if (!live.delete(e.pointerId)) return; if (!live.size) this.held = false; if (tap && !moved && !live.size) this.tap(...at(e)); };
      addEventListener('pointerup', (e) => end(e, true)); addEventListener('pointercancel', (e) => end(e, false));
      this.host.addEventListener('wheel', (e) => { e.preventDefault(); if (e.ctrlKey || !this.host.classList.contains('drag') || Math.abs(e.deltaY) > 40) this.zoomTo(this.view.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), ...at(e)); else { this.view.x -= e.deltaX; this.view.y -= e.deltaY; this.apply(); } }, { passive: false });
    }
    /** A tap goes to the badge under it, else to the region under it, else to the nearest spot that can be used now. */
    tap(px, py) {
      const k = this.base * this.view.z, x = (px - this.view.x) / k, y = (py - this.view.y) / k, badge = this.size / 2 / k, pt = this.svg.createSVGPoint(); pt.x = x; pt.y = y;
      const far = this.at.map(([a, b]) => Math.hypot(a - x, b - y)), usable = (r) => !this.can || this.can.has(r) || this.also.has(r), best = (list) => list.reduce((a, b) => (a < 0 || far[b] < far[a] ? b : a), -1), all = AT.map((_, r) => r);
      const near = best(all.filter((r) => far[r] < badge * 1.15)), under = this.land.findIndex((p) => p.isPointInFill(pt)), close = best(all.filter((r) => usable(r) && far[r] < Math.max(badge * 2, 34 / k)));
      const r = near >= 0 && usable(near) ? near : under >= 0 && usable(under) ? under : close >= 0 ? close : near >= 0 ? near : under;
      this.ontap?.(r);
    }

    /* ----- what is on the map ----- */
    /** palette(owner) gives { name, hex, symbol }. */
    paint(owner, armies, palette) { this.palette = palette; owner.forEach((o, r) => { this.own(r, o); this.count(r, armies[r]); }); }
    own(r, o) {
      if (this.shown.owner[r] === o && this.shown.pal === this.palette) return; this.shown.owner[r] = o; const c = this.palette(o), b = this.badge[r];
      this.band[r].style.setProperty('--c', c.hex); b.style.setProperty('--c', c.hex); b.querySelector('i').innerHTML = TOKEN(c); this.label(r);
    }
    count(r, n) { if (this.shown.armies[r] === n) return; this.shown.armies[r] = n; const b = this.badge[r].querySelector('b'); b.textContent = n; b.dataset.d = String(n).length; this.label(r); }
    label(r) { if (this.palette && this.shown.owner[r] != null) { const n = this.shown.armies[r]; this.badge[r].setAttribute('aria-label', `${R.name(r)}, ${n} ${n === 1 ? 'army' : 'armies'}, ${this.palette(this.shown.owner[r]).name}${this.tips?.get(r) ? ', ' + this.tips.get(r) : ''}`); } }
    ribbons(owners) { this.ribbon.forEach((n, c) => { const o = owners[c]; n.classList.toggle('held', o != null); n.style.setProperty('--c', o != null ? this.palette(o).hex : ''); }); }
    /** can: regions to choose from, also: others that react to a tap, chosen: the picked one, dim: darken the rest, tips: Map of small notes such as "72%". */
    mark({ can, also = [], chosen = [], dim = false, tips } = {}) {
      this.can = can ? new Set(can) : null; this.also = new Set(also); const pick = new Set([].concat(chosen)); const old = this.tips; this.tips = tips;
      this.badge.forEach((b, r) => {
        const on = !!this.can?.has(r), sel = pick.has(r); b.classList.toggle('can', on); b.classList.toggle('chosen', sel); b.classList.toggle('dim', dim && !on && !sel); b.tabIndex = on || sel || this.also.has(r) ? 0 : -1;
        b.querySelector('.tip').textContent = tips?.get(r) || ''; b.classList.toggle('under', !!tips && this.at[r][1] > this.at[[...pick][0] ?? r][1]); if (tips || old) this.label(r); this.shadow[r].classList.toggle('on', dim && !on && !sel);
      });
      const want = [...pick].map((r) => ['sel', r]).concat(dim ? [...(this.can || [])].map((r) => ['hot', r]) : []); this.glow.replaceChildren(...want.map(([k, r]) => s('path', { d: M.regions[R.IDS[r]].d, class: k })));
    }

    /* ----- arrows and movement ----- */
    /** Pieces of the way between two neighbors, as paths. Alaska and Kamchatka meet over the edge of the paper. */
    way(a, b) {
      const [x1, y1] = this.at[a], [x2, y2] = this.at[b];
      if (Math.abs(x1 - x2) > 800) { const right = x1 > x2; return [`M${x1} ${y1}Q${right ? W - 60 : 60} ${y1 - 40} ${right ? W + 20 : -20} ${y1 - 24}`, `M${right ? -20 : W + 20} ${y2 - 24}Q${right ? 60 : W - 60} ${y2 - 40} ${x2} ${y2}`]; }
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), k = Math.min(26, len * 0.16) * (dx >= 0 ? 1 : -1); return [`M${x1} ${y1}Q${(x1 + x2) / 2 + (dy / len) * k} ${(y1 + y2) / 2 - (dx / len) * k} ${x2} ${y2}`];
    }
    arrow(a, b, color, faded) {
      this.shot = a == null ? null : [a, b, color, faded]; this.arrows.replaceChildren(); if (a == null) return; const edge = this.size / 2 / (this.base * this.view.z) + 5;
      this.way(a, b).forEach((d, i, all) => {
        const p = s('path', { d }), len = p.getTotalLength(), from = i ? 0 : edge, to = i === all.length - 1 ? Math.max(from + 6, len - edge) : len, last = i === all.length - 1, body = [];
        const wide = 6.5, tip = 19, stop = last ? to - tip : to, L = [], Rr = []; const side = (t, w) => { const q = p.getPointAtLength(t), o = p.getPointAtLength(Math.min(len, t + 1)), o2 = p.getPointAtLength(Math.max(0, t - 1)), ax = o.x - o2.x, ay = o.y - o2.y, m = Math.hypot(ax, ay) || 1; return [[q.x + (ay / m) * w, q.y - (ax / m) * w], [q.x - (ay / m) * w, q.y + (ax / m) * w]]; };
        for (let k = 0; k <= 10; k++) { const t = from + ((stop - from) * k) / 10, [l, r] = side(t, stop > from ? 2.5 + (wide - 2.5) * (k / 10) : wide); L.push(l); Rr.unshift(r); }
        if (last) { const [l, r] = side(stop, 15), e = p.getPointAtLength(to); body.push(...L, l, [e.x, e.y], r, ...Rr); } else body.push(...L, ...Rr);
        this.arrows.append(s('path', { d: 'M' + body.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z', class: 'arrow' + (faded ? ' faded' : ''), style: `--c:${color}` }));
      });
    }
    /** An army token walks through a list of neighboring regions. */
    async travel(regions, n, owner, each = 300) {
      const c = this.palette(owner), t = Cozy.el('div', { class: 'walker', style: `--c:${c.hex}` }, Cozy.el('span', { class: 'disc' }, Cozy.el('i', { html: TOKEN(c) }), Cozy.el('b', {}, String(n)))); this.badges.append(t);
      try {
        for (let i = 1; i < regions.length; i++) {
          Cozy.sound('step');
          for (const d of this.way(regions[i - 1], regions[i])) {
            const p = s('path', { d }), len = p.getTotalLength(), time = Cozy.reducedMotion() ? 1 : each; const t0 = performance.now();
            await new Promise((done) => { const step = (now) => { const k = clamp((now - t0) / time, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, q = p.getPointAtLength(len * e); t.style.left = (q.x / W) * 100 + '%'; t.style.top = (q.y / H) * 100 + '%'; t.style.setProperty('--hop', Math.sin(k * Math.PI)); k < 1 ? requestAnimationFrame(step) : done(); }; step(t0); });
          }
        }
      } finally { t.remove(); }
    }
    pop(r, kind = 'pop') { const d = this.badge[r].querySelector('.disc'); d.classList.remove('pop', 'hurt', 'fall'); void d.offsetWidth; d.classList.add(kind); }
    /** A little number that floats up from a badge. */
    float(r, text, kind = '') { const f = Cozy.el('span', { class: 'float ' + kind, style: this.badge[r].style.cssText.replace(/--c:[^;]+;?/, '') }, text); this.badges.append(f); setTimeout(() => f.remove(), Cozy.ms(1000)); }
    /** The whole continent lights up in its new owner's color. */
    async celebrate(c, owner) {
      const { hex } = this.palette(owner), list = R.CONT[c].regions.map((r) => s('path', { d: M.regions[R.IDS[r]].d, class: 'cheer', style: `--c:${hex}` })); this.glow.append(...list);
      this.ribbon[c].classList.add('cheer'); R.CONT[c].regions.forEach((r, i) => setTimeout(() => this.pop(r), i * 50)); await Cozy.sleep(Cozy.ms(1250)); list.forEach((p) => p.remove()); this.ribbon[c].classList.remove('cheer');
    }
  }
  ConquestMap.PAPER = PAPER; ConquestMap.AT = AT; window.ConquestMap = ConquestMap;
})();
