/* The phone screen of Quick Hands. One view for everything: the ready question, the short picture, the mini-game itself, and how it went.
   The mini-game runs here, on the phone. Touches are judged by the phone's own clock, at the moment they happen; the TV only hears the outcome.
   The phone knows how far its clock is from the TV's clock, so everybody starts at the same moment, however slow the connection. */
(() => {
  'use strict';
  const { el } = Cozy, here = document.currentScript.src, now = () => performance.now();
  const load = (file) => new Promise((done) => { const s = el('script', { class: 'from-game', src: new URL(file, here).href }); s.async = false; s.onload = () => done(true); s.onerror = () => done(false); document.head.append(s); });
  const ready = Promise.all(['core.js', 'draw.js', 'minis/list.js'].map(load)).then(() => window.QH.ready);
  const GUARD = 0.25; // seconds in which a finger that is still busy with the last game can't do anything
  const EXTRA = 'quick-hands:extra';

  Phone.view('quick', (root, api) => {
    const title = el('h1', { 'aria-live': 'polite' }), how = el('p'), bar = el('i'), time = el('div', { class: 'qh-time', 'aria-hidden': true }, bar), canvas = el('canvas', { 'aria-hidden': true }), field = el('div', { class: 'qh-field' }, canvas), g = canvas.getContext('2d');
    const go = el('button', { type: 'button', class: 'btn primary', onclick: () => sendReady(false) }), more = el('button', { type: 'button', class: 'btn', role: 'switch', onclick: () => { extra = !extra; Cozy.store.set(EXTRA, extra); Cozy.sound('tap'); sendReady(true); words(); } }), ask = el('div', { class: 'qh-ask', hidden: true }, go, more);
    const page = el('div', { class: 'qh' }, el('div', { class: 'qh-head' }, title, how, time), field, ask); root.append(page);
    let spec = {}, extra = !!Cozy.store.get(EXTRA, false), offset = null, bestTrip = 1e9, syncs = 0, syncAt = 0, startAt = 0, run = null, me = null, m = null, demo = null, frame = 0, last = 0, sentAt = 0, sentText = '', tapped = false, loaded = false, failed = false, main = null, asked = false, since = 0, finalAt = 0, k = 1;
    const fingers = new Map(); // pointer id -> 'live' when it counts, 'dead' until it is lifted

    /* ---------- the same time as the TV ---------- */
    const sync = () => { syncAt = now(); syncs++; api.data({ k: 'sync', a: syncAt }); };
    const heard = ([a, b]) => { const t = now(), trip = t - a; if (!(trip >= 0) || trip > 4000) return; bestTrip += 0.4; if (trip <= bestTrip) { bestTrip = trip; offset = b - (a + t) / 2; } };

    const sendReady = (quiet) => { api.data({ k: 'ready', extra, quiet }); if (!quiet) { Cozy.sound('good'); Phone.buzz(20); } };
    const words = () => { go.textContent = spec.ready ? 'Waiting for the others' : 'I’m ready!'; go.disabled = !!spec.ready; more.replaceChildren(el('b', {}, `Extra time: ${extra ? 'on' : 'off'}`), el('small', {}, extra ? 'A slower clock, small misses are fine' : 'Good for children')); more.setAttribute('aria-checked', String(extra)); };

    /* ---------- a new mini-game ---------- */
    const begin = () => {
      const { QH } = window; m = QH.minis[spec.mini]; if (!m) return; me = { ...QH.me(m, spec.game, { seat: spec.seat, n: spec.n, extra: spec.extra, color: api.me.color, hex: api.me.hex }) }; run = new QH.Run(m, spec.d, me); run.s.hub = spec.hub; demo = new QH.Demo(m, { hex: api.me.hex, color: api.me.color });
      const t = now(); startAt = offset == null ? t + spec.lead : spec.start - offset; if (startAt < t + 100 && t - startAt < 1500 && !m.same && !m.real) startAt = t + 150; // the news came late: this phone gets its full time anyway
      sentText = ''; sentAt = 0; finalAt = 0; main = null; for (const id of fingers.keys()) fingers.set(id, 'dead'); root.dataset.mini = spec.mini;
    };
    const send = (final) => { if (!run || spec.sit) return; const { hub, ...s } = run.s, text = JSON.stringify(s); if (!final && text === sentText) return; if (!final && api.queued() > 1500) return; if (api.data({ k: 's', g: spec.g, s: JSON.parse(text), t: Math.round(run.t * 1000) / 1000, tap: tapped })) { sentText = text; sentAt = now(); tapped = false; } };

    /* ---------- fingers ---------- */
    const real = (e) => { const t = now(), at = e && Math.abs(t - e.timeStamp) < 400 ? e.timeStamp : t; return (at - startAt) / 1000; };
    const spot = (e) => { const b = canvas.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * 1000, y: ((e.clientY - b.top) / b.height) * 1000, id: e.pointerId }; };
    const playing = () => spec.phase === 'go' && run && !spec.sit && !run.done;
    const down = (e) => {
      if (e.button > 0 || e.target.closest?.('button')) return; e.preventDefault(); try { root.setPointerCapture(e.pointerId); } catch { /* finger already gone */ }
      const t = real(e), ok = playing() && t > GUARD && !(m.one && main != null); fingers.set(e.pointerId, ok ? 'live' : 'dead'); if (!ok) return; main = e.pointerId; run.finger('down', spot(e), t * me.pace); tapped = true; Phone.buzz(8); send(run.done);
    };
    const move = (e) => { if (e.pointerId !== main || fingers.get(e.pointerId) !== 'live' || !playing()) return; const all = e.getCoalescedEvents?.() || []; for (const q of all.length ? all : [e]) run.finger('move', spot(q), real(q) * me.pace); if (run.done) send(true); };
    const up = (e) => { const was = fingers.get(e.pointerId); fingers.delete(e.pointerId); if (main !== e.pointerId) return; main = null; if (was === 'live' && playing()) { run.finger('up', spot(e), real(e) * me.pace); send(run.done); } };
    root.addEventListener('pointerdown', down); root.addEventListener('pointermove', move); for (const t of ['pointerup', 'pointercancel']) root.addEventListener(t, up);
    const calm = (e) => { if (e.cancelable && !e.target.closest('button')) e.preventDefault(); }; for (const t of ['touchstart', 'touchmove', 'contextmenu']) root.addEventListener(t, calm, { passive: false });
    // on a computer the space bar is a finger in the middle
    const key = (e) => { if (e.code !== 'Space' || e.repeat || document.querySelector('dialog[open]') || e.target.closest?.('button')) return; e.preventDefault(); if (e.type === 'keydown') { if (playing() && real() > GUARD) { run.finger('down', { x: 500, y: 600, id: -1 }, real() * me.pace); tapped = true; send(run.done); } } else if (playing()) { run.finger('up', { x: 500, y: 600, id: -1 }, real() * me.pace); send(run.done); } }; addEventListener('keydown', key); addEventListener('keyup', key);

    /* ---------- painting ---------- */
    const size = () => { const s = Math.floor(Math.min(field.clientWidth, field.clientHeight, 640)); if (s < 40) return; const r = Math.min(2.5, devicePixelRatio || 1), px = Math.min(1200, Math.round(s * r)); canvas.style.width = canvas.style.height = s + 'px'; if (canvas.width !== px) canvas.width = canvas.height = px; k = px / 1000; };
    const seen = new ResizeObserver(size); seen.observe(field);
    const sheet = (fill) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.width); g.setTransform(k, 0, 0, k, 0, 0); g.beginPath(); g.roundRect(0, 0, 1000, 1000, 60); g.fillStyle = fill; g.fill(); g.save(); g.clip(); };
    const HEART = 'M12 21C5 15.500 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 7.500-10 13z';
    const hearts = (A, y) => { if (spec.lives == null) return; for (let i = 0; i < 3; i++) A.at(g, 350 + i * 110, y, () => A.path(g, HEART, i < spec.lives ? '#cf4030' : 'rgba(60,30,20,.16)'), 3.6); };
    const nth = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
    const paint = (t, dt) => {
      const A = window.QHArt, mine = { hex: api.me.hex, color: api.me.color, seat: spec.seat || 0, t: t / 1000 }; since += dt;
      if (spec.phase === 'go' && run) {
        const r = (t - startAt) / 1000; if (r > 0 && !spec.sit) { run.to(r * me.pace); }
        sheet(m.sheet || A.C.paper);
        if (r <= 0) { demo.go(dt); const q = demo.run; m.phone(g, q.s, q.d, q.t, q.me); A.hand(g, demo.x, demo.y, demo.held, 1.25); if (m.demo.no) { A.ring(g, demo.x + 20, demo.y + 130, 190, '#cf4030', 34); A.line(g, [[demo.x - 112, demo.y - 2], [demo.x + 152, demo.y + 262]], '#cf4030', 34); } }
        else {
          m.phone(g, run.s, spec.d, run.t, me);
          if (spec.sit) { A.box(g, 0, 0, 1000, 1000, 0, 'rgba(255,244,222,.86)'); A.text(g, 'You’re back!', 500, 470, 120); A.text(g, 'You play in the next one', 500, 570, 62, A.C.soft, { font: 'b' }); }
          else if (run.done) { finalAt = finalAt || t; const q = window.QH.soft((t - finalAt) / 180 - 0.6), { ok, note, wait } = run.s.r; if (q > 0) { g.globalAlpha = q; A.box(g, 90, 760 + (1 - q) * 60, 820, 190, 60, 'rgba(53,32,24,.93)'); if (wait) A.text(g, 'Look at the TV!', 500, 885 + (1 - q) * 60, 92, A.C.cream); else { A.tick(g, 200, 855 + (1 - q) * 60, 62, ok); A.text(g, note || (ok ? 'Made it!' : 'Missed'), 560, 885 + (1 - q) * 60, 88, A.C.cream, { max: 570 }); } g.globalAlpha = 1; } }
          else if ([...fingers.values()].includes('dead') && main == null) { A.box(g, 130, 430, 740, 140, 60, 'rgba(53,32,24,.9)'); A.text(g, 'Lift your finger first', 500, 520, 68, A.C.cream); }
        }
        g.restore(); if (run.done && t - sentAt > 400) send(true); else if (r > 0 && !run.done && t - sentAt > 80) send(false);
        const left = r <= 0 ? 1 : 1 - (r * me.pace) / run.len; time.style.visibility = m.real || m.hub ? 'hidden' : ''; bar.style.transform = `scaleX(${Math.max(0, Math.min(1, left))})`; page.classList.toggle('live', r > 0); return;
      }
      if (spec.phase === 'show' && spec.r) {
        const { ok, fx, flop } = spec.r, up = ok ? Math.abs(Math.sin(since * 6.5)) * Math.max(0, 2 - since) * 60 : 0; sheet(ok ? '#dcebc0' : '#f3d9c6'); A.mitt(g, 500, 720 - up, 2.3, { ...mine, mood: ok ? 'happy' : fx === 'asleep' ? 'asleep' : ['soot', 'mud', 'pie', 'wet'].includes(fx) ? 'shock' : flop ? 'dizzy' : 'sad', fx, crown: spec.best, thumb: ok ? 0.6 + Math.sin(since * 14) * 0.4 : 0 });
        if (spec.got) { A.dot(g, 810, 205, 118, '#8a4f10'); A.dot(g, 810, 192, 118, A.C.honey); A.text(g, '+' + spec.got, 806, 236, 124); } if (spec.r.note) A.text(g, spec.r.note, 500, 840, 84, A.C.ink, { max: 900 }); if (spec.lives == null) A.text(g, `${spec.score} ${spec.score === 1 ? 'point' : 'points'}`, 500, 930, 62, A.C.soft, { font: 'b' }); else hearts(A, 868); g.restore(); return;
      }
      sheet('#f6e2b6'); if (spec.phase === 'table' || spec.phase === 'final') { A.mitt(g, 500, 560, 1.75, { ...mine, mood: spec.place === 1 ? 'happy' : 'calm', crown: spec.place === 1, thumb: 0.5 + Math.sin(since * 9) * 0.4 }); A.text(g, `${nth(spec.place)} place`, 500, 730, 140); if (spec.lives == null) A.text(g, `${spec.score} points`, 500, 850, 88, A.C.soft); else hearts(A, 790); }
      else { const up = spec.ready; A.mitt(g, 500, 860, 3.1, { ...mine, mood: up ? 'happy' : 'asleep', thumb: up ? 0.6 + Math.sin(since * 9) * 0.4 : 0.1 }); } g.restore();
    };
    const tick = (t) => {
      frame = requestAnimationFrame(tick); const dt = Math.min(0.1, Math.max(0, (t - last) / 1000)); last = t; const at = now();
      if (at - syncAt > (syncs < 7 ? 160 : 1100)) sync();
      if (!loaded || canvas.clientWidth < 40) return; paint(at, dt);
    };
    frame = requestAnimationFrame(tick);
    ready.then(() => { loaded = true; if (spec.phase === 'go') begin(); }, () => { failed = true; title.textContent = 'This screen could not load. Reload the page.'; });

    window.quickHands = { get run() { return run; }, get spec() { return spec; }, get at() { return real(); }, get trip() { return bestTrip; }, get offset() { return offset; }, canvas }; // for play-test.js
    let version = '';
    return {
      update(next) {
        if (next.sync) heard(next.sync); const { sync: _, hub, lead, ...rest } = next, v = JSON.stringify(rest), fresh = v !== version, attempt = next.phase !== spec.phase || next.g !== spec.g; const before = spec; spec = next; if (run && spec.phase === 'go') run.s.hub = spec.hub; if (!fresh) return; version = v;
        if (failed) return; title.textContent = next.title || ''; page.dataset.phase = next.phase; ask.hidden = next.phase !== 'ready'; time.hidden = next.phase !== 'go'; how.textContent = next.phase === 'go' ? next.how : next.phase === 'ready' ? (next.ready ? 'Look at the TV' : 'Two or three words on the TV, then quick!') : next.phase === 'show' ? (next.r?.brave ? 'Not your fault' : `Game ${next.game} of ${next.length}`) : next.phase === 'table' ? 'Everything speeds up' : 'Look at the TV';
        if (next.phase === 'ready') { if (!asked) { asked = true; if (extra && !next.extra) sendReady(true); else extra = !!next.extra; } else if (before.phase === 'ready' && next.extra !== extra) { extra = !!next.extra; Cozy.store.set(EXTRA, extra); } words(); }
        page.classList.toggle('boss', next.phase === 'go' && !!next.boss); if (attempt) { since = 0; page.classList.remove('live'); if (next.phase === 'go' && loaded) begin(); if (next.phase !== 'go') run = null; } size();
      },
      release() { if (main != null && playing()) { run.finger('up', { x: 500, y: 500, id: main }, real() * me.pace); } main = null; for (const id of fingers.keys()) fingers.set(id, 'dead'); },
      close() { cancelAnimationFrame(frame); seen.disconnect(); removeEventListener('keydown', key); removeEventListener('keyup', key); for (const t of ['touchstart', 'touchmove', 'contextmenu']) root.removeEventListener(t, calm); },
    };
  });
})();
