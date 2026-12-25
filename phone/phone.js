/* The phone's page: joining a room, staying connected, and showing whatever screen the game sends. The screens themselves are in views.js. */
(function () {
  'use strict';
  const { el } = Cozy, $ = (id) => document.getElementById(id), strip = $('strip'), screen = $('screen'), veil = $('veil');
  const ORDER = ['red', 'blue', 'yellow', 'green', 'purple', 'pink', 'charcoal', 'teal'], CODE = /^[A-Z]{4}$/;
  const mine = Object.assign({ name: '', color: '' }, Cozy.store.get('phone', {}));
  if (!/^[a-z0-9]{20}$/.test(mine.token)) mine.token = Array.from({ length: 20 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Cozy.randomInt(31)]).join('');
  const keep = () => Cozy.store.set('phone', mine), session = { get: () => { try { return sessionStorage.getItem('cozy:room'); } catch { return null; } }, set: (v) => { try { v ? sessionStorage.setItem('cozy:room', v) : sessionStorage.removeItem('cozy:room'); } catch { /* private mode */ } } };
  keep();

  let code = /^#([a-z]{4})$/i.exec(location.hash)?.[1].toUpperCase() || '', joined = false, me = null, host = { on: true }, view = null, viewName = '', viewId = null, menu = {}, form = null, lostAt = 0, connected = false, loading = Promise.resolve(), loaded = '', turn = 0;

  const link = new Cozy.Link({
    hello: () => (joined ? { t: 'join', code, token: mine.token, name: me?.name || mine.name, color: me?.color || mine.color } : { t: 'look', code }),
    receive,
    state: (open) => { connected = open; if (!open) view?.release(); cover(); },
  });

  function receive(m) {
    if (m.t === 'look') { form?.look(m); return; }
    if (m.t === 'joined') {
      code = m.code; me = m.me; me.hex = Cozy.COLORS[me.color].hex; joined = true; lostAt = 0; form = null; session.set(code); mine.color = me.color; keep();
      history.replaceState(null, '', '#' + code); Cozy.awake.on(); drawStrip(); cover(); return;
    }
    if (!joined) { if (m.t === 'full') form?.error('This room is full. Eight phones can join.'); if (m.t === 'gone') form?.error('That game is no longer open.'); return; }
    if (m.t === 'host') { host = m; load(m); cover(); }
    if (m.t === 'out' && m.d) { if (m.d.buzz) Phone.buzz(m.d.buzz); if (m.d.spec) { const t = ++turn; loading.then(() => { if (t === turn && joined) show(m.d); }); } }
    // The room is unknown after the computer restarted its server. The big screen brings it back within seconds, so keep asking for a while.
    if (m.t === 'gone') { lostAt = lostAt || Date.now(); if (Date.now() - lostAt > 90000) return out('That game has ended.'); host = { on: false }; cover(); setTimeout(() => joined && lostAt && link.send(link.hello()), 1500); }
    if (m.t === 'full') out('This room is full. Eight phones can join.');
    if (m.t === 'ended') out('The game has ended. Thanks for playing!');
    if (m.t === 'kicked') out('You were removed from the game. You can join again.');
    if (m.t === 'left') out('');
    if (m.t === 'replaced') { link.stop(); joined = false; Cozy.awake.off(); unmount(); session.set(''); note('Your controller is open somewhere else', 'You joined again in another tab.', 'Use this one', () => { joined = true; session.set(code); link.start(); }); }
  }

  /** A game may bring its own phone screens: <game>/phone.js and phone.css. */
  function load({ game, custom }) {
    const want = custom && game ? game : ''; if (want === loaded) return; loaded = want;
    document.querySelectorAll('.from-game').forEach((n) => n.remove()); Phone.face = null; if (!want) return;
    const add = (tag, props) => new Promise((r) => { const n = el(tag, { class: 'from-game', ...props }); n.onload = () => r(true); n.onerror = () => r(false); document.head.append(n); });
    loading = Promise.all([add('link', { rel: 'stylesheet', href: `/${want}/phone.css` }), add('script', { src: `/${want}/phone.js` })]).then(([, ok]) => { if (!ok) { loaded = ''; Cozy.toast('This screen could not load. Reload the page.', 4000); } });
  }

  /* ---------- the current screen ---------- */
  function unmount() { view?.close?.(); view = null; viewName = ''; viewId = null; screen.replaceChildren(); }
  function show({ id, ask, draft, spec, menu: m }) {
    menu = m || {}; const name = Phone.views[spec.view || 'panel'] ? spec.view || 'panel' : 'panel', fresh = id !== viewId;
    if (name !== viewName) {
      unmount(); viewName = name; const root = el('div', { class: 'view view-' + name }); screen.replaceChildren(root);
      view = Phone.views[name](root, { me, send: (d) => link.send({ t: 'in', d: { id: viewId, ...d } }), answer: (value) => link.send({ t: 'in', d: { id: viewId, a: { value } } }), data: (data) => link.send({ t: 'in', d: { id: viewId, data } }), queued: () => link.queued });
    }
    viewId = id; screen.className = 'on'; document.body.classList.toggle('playing', name === 'pad');
    view.update(spec, { fresh, id, ask, draft });
    if (fresh && ask) { Cozy.sound('turn'); Phone.buzz(40); }
    cover();
  }
  const paintMe = () => { document.documentElement.style.setProperty('--me', me ? me.hex : ''); document.documentElement.classList.toggle('mine', !!me); document.querySelector('meta[name=theme-color]').content = me ? me.hex : '#24443d'; };
  function drawStrip() {
    paintMe(); strip.hidden = !me; if (!me) return;
    strip.replaceChildren(Cozy.token(me.color), el('b', {}, me.name), el('span', { class: 'signal', title: 'Connection', 'data-ok': 'yes' }), el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Menu', onclick: openMenu, html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>' }));
  }
  setInterval(() => { const s = strip.querySelector('.signal'); if (s) { const ok = !connected ? 'no' : link.ms > 160 ? 'slow' : 'yes'; if (s.dataset.ok !== ok) { s.dataset.ok = ok; s.title = { yes: 'Connected', slow: 'Slow connection', no: 'Not connected' }[ok]; } } }, 1000);

  let menuOpen = null;
  async function openMenu() {
    if (menuOpen) return; view?.release(); menuOpen = new AbortController();
    const pick = await Cozy.dialog({ title: me.name, stack: true, signal: menuOpen.signal, actions: [menu.pause && { label: 'Pause the game', value: 'pause', primary: true }, { label: 'Change name or color', value: 'rename' }, { label: 'Leave the game', value: 'leave' }, { label: 'Back', value: null }].filter(Boolean) });
    menuOpen = null; if (!joined) return;
    if (pick === 'pause') link.send({ t: 'in', d: { menu: 'pause' } });
    if (pick === 'rename') { const old = mine.name; const f = joinForm({ change: true }); await Cozy.dialog({ title: 'You', body: f.body, actions: [{ label: 'Cancel', value: false }, { label: 'Save', value: true, primary: true }] }).then((ok) => { form = null; if (ok && joined) { f.take(); link.send({ t: 'join', code, token: mine.token, name: mine.name, color: mine.color }); } else mine.name = old; }); }
    if (pick === 'leave') { if (!link.send({ t: 'leave' })) out(''); }
  }

  /* ---------- in between ---------- */
  let slow = 0;
  /** Covers the controls while nothing they do would arrive. A short hiccup shows nothing. */
  function cover() {
    clearTimeout(slow); const text = !joined ? '' : !connected ? 'Reconnecting' : !host.on ? 'Waiting for the big screen' : '';
    if (!text) { veil.hidden = true; return; }
    const put = () => { view?.release(); veil.hidden = false; veil.replaceChildren(el('div', { class: 'wait' }, el('i'), el('i'), el('i')), el('b', {}, text), el('span', {}, connected ? 'It will be right back.' : 'Stay close to the Wi-Fi. This fixes itself.')); };
    if (veil.hidden) slow = setTimeout(put, connected ? 700 : 500); else put();
  }
  function note(title, body, label, action) { me = null; paintMe(); strip.hidden = true; screen.className = 'form'; screen.replaceChildren(el('div', { class: 'join paper' }, el('h1', {}, title), el('p', {}, body), el('button', { type: 'button', class: 'btn primary', onclick: () => { screen.replaceChildren(); action(); } }, label))); cover(); }
  /** Back to the front door. */
  function out(message) { joined = false; lostAt = 0; me = null; session.set(''); turn++; menuOpen?.abort(); Cozy.awake.off(); unmount(); document.body.classList.remove('playing'); drawStrip(); cover(); door(message); link.send({ t: 'look', code }); }

  /* ---------- joining ---------- */
  function joinForm({ change = false } = {}) {
    let taken = [], picked = change ? me.color : '';
    const name = el('input', { type: 'text', class: 'write', maxlength: 12, value: change ? me.name : mine.name, placeholder: 'Your name', 'aria-label': 'Your name', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'done' });
    const colors = el('div', { class: 'colors', role: 'radiogroup', 'aria-label': 'Your color' }, ORDER.map((c) => { const i = el('input', { type: 'radio', name: 'color', value: c, 'aria-label': Cozy.COLORS[c].name, onchange: () => { picked = c; Cozy.sound('tap'); } }); return el('label', {}, i, Cozy.token(c)); }));
    const draw = () => {
      const free = ORDER.filter((c) => !taken.includes(c)), want = [picked, mine.color].find((c) => free.includes(c)) || free[0];
      colors.querySelectorAll('input').forEach((i) => { i.disabled = taken.includes(i.value); i.checked = i.value === want; });
    };
    draw();
    const f = { body: el('div', {}, name, colors), take() { mine.name = name.value.trim(); mine.color = colors.querySelector('input:checked')?.value || ''; keep(); }, look(m) { if (m.gone) return; taken = m.taken; draw(); }, error() {}, name };
    if (change) { form = f; link.send({ t: 'look', code }); }
    return f;
  }
  function door(message = '') {
    const f = joinForm(), title = el('h1', {}, 'Join the game'), say = el('p', { class: 'say-error', role: 'alert' }, message), go = el('button', { type: 'submit', class: 'btn primary' }, 'Join');
    const digits = el('input', { type: 'text', class: 'write code', maxlength: 4, placeholder: 'CODE', 'aria-label': 'Four letters from the big screen', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', enterkeyhint: 'go', value: code });
    const ask = el('div', { class: 'ask-code' }, el('p', {}, 'Type the four letters on the big screen.'), digits), who = el('div', { hidden: true }, f.body, go);
    const page = el('form', { class: 'join paper', novalidate: true }, title, say, ask, who); let found = false, busy = 0;
    digits.addEventListener('input', () => { digits.value = digits.value.toUpperCase().replace(/[^A-Z]/g, ''); say.textContent = ''; if (CODE.test(digits.value)) { code = digits.value; link.send({ t: 'look', code }); } });
    page.addEventListener('submit', (e) => {
      e.preventDefault(); if (!found) return digits.focus(); if (busy) return;
      f.take(); document.activeElement?.blur(); Cozy.sound('tap'); say.textContent = '';
      if (!link.send({ t: 'join', code, token: mine.token, name: mine.name, color: mine.color })) { say.textContent = 'No connection yet. Try again in a moment.'; return; }
      busy = setTimeout(() => { busy = 0; }, 1500);
      if (matchMedia('(pointer:coarse)').matches) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {}); // Android; iPhones don't offer it
    });
    form = {
      look(m) { found = !m.gone; if (found) { code = m.code; digits.value = m.code; f.look(m); say.textContent = m.full ? 'This room is full right now. Eight phones can join.' : say.textContent; } else if (code) { say.textContent = say.textContent || 'No open game has that code.'; }
        ask.hidden = found; who.hidden = !found; title.textContent = found && m.title ? m.title : 'Join the game'; },
      error(t) { busy = 0; say.textContent = t; link.send({ t: 'look', code }); },
    };
    screen.className = 'form'; screen.replaceChildren(page);
  }

  // A locked or hidden phone says goodbye at once instead of leaving its thumb on the stick.
  const away = () => { if (joined) { view?.release(); link.stop(); } }, home = () => { if (!document.hidden && document.visibilityState === 'visible') link.start(); };
  document.addEventListener('visibilitychange', () => (document.hidden ? away() : home())); addEventListener('pagehide', away); addEventListener('pageshow', home);
  addEventListener('hashchange', () => { const c = /^#([a-z]{4})$/i.exec(location.hash)?.[1].toUpperCase(); if (c && c !== code) { session.set(''); location.reload(); } });
  for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });

  if (!location.protocol.startsWith('http')) { screen.className = 'form'; screen.append(el('div', { class: 'join paper' }, el('h1', {}, 'Almost there'), el('p', {}, 'Open this page with the code on the big screen.'))); return; }
  // reloaded in the middle of a game: go straight back in
  if (session.get() && (!code || session.get() === code)) { code = session.get(); joined = true; } else door();
  link.start();
  window.phone = { link, get me() { return me; }, get joined() { return joined; }, get view() { return viewName; }, get id() { return viewId; } }; // for tests
})();
