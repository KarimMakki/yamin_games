/* The shell every phone game runs in: lobby with a QR code, start, countdown, pause, lost phones, results, rematch.
   A game only supplies play(); see "Phone games" in ../CLAUDE.md and shared/example-phones. */
(function () {
  'use strict';
  const { el } = Cozy, COLORS = ['red', 'blue', 'yellow', 'green', 'purple', 'pink', 'charcoal', 'teal'], BOTS = ['Biscuit', 'Pickle', 'Mochi', 'Waffle', 'Noodle', 'Pepper', 'Olive', 'Crumb'];
  const and = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`), nth = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
  const btn = (label, onclick, primary) => el('button', { type: 'button', class: 'btn' + (primary ? ' primary' : ''), onclick: () => { Cozy.sound('tap'); onclick(); } }, label);
  const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>', FULL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';

  const SWITCH = [{ value: false, label: 'Off' }, { value: true, label: 'On' }];
  /** Modifications: choices that change the rules. Without choices it is a switch, off by default. when(mods) says whether it has any effect at the moment. */
  const modsOf = (game) => (game.mods || []).map((m) => ({ ...m, choices: m.choices || SWITCH, value: m.value ?? false, onOff: !m.choices }));

  class Party {
    constructor(game) {
      this.game = game; this.min = game.min || 2; this.max = Math.min(8, game.max || 8); this.key = game.id + ':party';
      const saved = Cozy.store.get(this.key, {}); this.options = {}; this.bots = game.computers ? Math.max(0, Math.min(7, saved.bots | 0)) : 0;
      for (const o of game.options || []) this.options[o.id] = o.choices.some((c) => c.value === saved.options?.[o.id]) ? saved.options[o.id] : o.value;
      this.modList = modsOf(game); this.mods = {}; for (const m of this.modList) this.mods[m.id] = m.choices.some((c) => c.value === saved.mods?.[m.id]) ? saved.mods[m.id] : m.value;
      Object.assign(this, { page: '', phase: 'boot', players: [], round: 0, wins: new Map(), played: new Map(), paused: null, counting: 0, countNo: 0, clock: 0, since: 0, waits: new Set(), asks: new Set(), seen: new Set(), signal: null });
    }

    /** Live games count down, pause for a lost phone and stop when nobody looks. */
    get live() { const { mode } = this.game; return (typeof mode === 'function' ? mode(this.options) : mode) !== 'turns'; }

    /* ----- page ----- */
    async boot() {
      const { game } = this, icon = (label, html, onclick) => el('button', { type: 'button', class: 'icon-btn', 'aria-label': label, title: label, html, onclick });
      this.stage = document.getElementById('stage'); this.bar = Cozy.page({ title: game.title, rules: game.howTo });
      this.chip = el('button', { type: 'button', class: 'join-chip', hidden: true, title: 'Join with a phone', onclick: () => this.showCode() }); this.pauseBtn = icon('Pause', PAUSE, () => (this.paused ? this.resume() : this.pause('menu'))); this.pauseBtn.hidden = true;
      const full = icon('Full screen', FULL, () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()));
      this.bar.querySelector('h1').after(this.chip, this.pauseBtn, full); if (!document.documentElement.requestFullscreen) full.hidden = true;
      // reading the rules or settings must not cost anybody a life
      this.bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b !== this.pauseBtn && b !== full && this.phase === 'play' && !this.paused) this.pause('menu'); }, true);
      this.cloth = el('div', { class: 'party', hidden: true }); this.count = el('div', { class: 'count', 'aria-hidden': true, hidden: true }); document.body.append(this.cloth, this.count);
      if (!Cozy.phones.available()) return this.guide();
      this.overlay('note', el('h2', {}, 'Getting ready for phones'));
      const slow = setTimeout(() => { if (!this.phones.code) this.overlay('note', el('h2', {}, 'Phones can’t connect yet'), el('p', {}, 'Close the “Play with family” window, then double-click “Play with family” in the games folder again. This page continues by itself.')); }, 4000);
      const phones = (this.phones = Cozy.phones.open({ title: game.title, game: location.pathname.replace(/^\/|\/[^/]*$/g, ''), custom: !!game.custom }));
      phones.on('people', () => this.sync()); phones.on('link', () => this.sync());
      phones.on('join', (p) => { Cozy.sound('land'); if (this.phase === 'play' && !this.back(p)) Cozy.toast(`${p.name} joined and plays next time`, 2600); });
      phones.on('back', (p) => this.back(p)); phones.on('leave', (p) => this.gone(p));
      phones.on('status', () => { this.watch(); this.sync(); }); phones.on('moved', () => { this.moved = true; this.watch(); this.sync(); });
      phones.on('menu', (p, what) => { if (what === 'pause' && this.phase === 'play' && !this.paused) this.pause('menu', p); });
      phones.on('cover', (p, a) => { if (p === phones.leader || (this.paused && p === this.paused.by)) this.command(a.button); });
      setInterval(() => this.watch(), 400);
      document.addEventListener('visibilitychange', () => { if (document.hidden && this.live && this.phase === 'play' && !this.paused) this.pause('menu'); });
      addEventListener('beforeunload', (e) => { if (this.phase === 'play') { e.preventDefault(); e.returnValue = ''; } }); // a stray reload would end everybody's game
      addEventListener('pointerdown', () => this.phase === 'lobby' && setTimeout(() => this.sync(), 50));
      await phones.ready; clearTimeout(slow);
      for (;;) { await this.lobby(); while (await this.playRound()); }
    }
    guide() {
      this.overlay('note', el('h2', {}, 'This game uses your phones'), el('ol', {}, el('li', {}, 'Open the games folder.'), el('li', {}, 'Double-click “Play with family”.'), el('li', {}, `Pick ${this.game.title} on the shelf that opens.`)),
        el('a', { class: 'btn primary', href: 'http://localhost:8123/' + location.href.split(/[?#]/)[0].slice(this.bar.querySelector('a').href.length - 'index.html'.length) }, 'It’s already open'));
    }
    overlay(kind, ...kids) { this.cloth.className = 'party ' + kind; this.cloth.hidden = !kids.length; this.cloth.replaceChildren(...(kids.length ? [el('div', { class: 'party-in' }, ...kids.filter(Boolean))] : [])); this.shown = kind; }
    qr() { const { url } = this.phones; if (this.qrFor !== url) { this.qrFor = url; this.qrSvg = Cozy.qr(url); } return el('div', { class: 'qr', html: this.qrSvg }); }
    joinCard() {
      const { phones } = this;
      return el('div', { class: 'join-card' }, this.qr(), el('div', {}, el('b', {}, 'Scan with your phone’s camera'), el('p', {}, 'or go to ', el('strong', {}, phones.address)), el('p', { class: 'code' }, phones.code),
        phones.wifi ? null : el('p', { class: 'warn' }, 'Phones can’t reach this yet. Start the games with “Play with family”, on the same Wi-Fi.')));
    }
    showCode() { if (this.phase === 'play' && !this.paused) this.pause('menu'); Cozy.dialog({ title: 'Join with a phone', body: this.joinCard(), actions: [{ label: 'Done', value: null, primary: true }] }); }

    /* ----- lobby ----- */
    lobby() { this.phase = 'lobby'; this.page = ''; this.phones.menu = {}; this.sync(); return new Promise((r) => (this.begin = r)); }
    get online() { return this.phones.people.filter((p) => p.online); }
    get extra() { return this.game.computers ? Math.min(this.bots, Math.max(0, this.max - this.online.length)) : 0; }
    get enough() { return this.online.length > 0 && Math.min(this.online.length, this.max) + this.extra >= this.min; }
    get need() { const n = this.min - this.online.length - this.extra; return !this.online.length ? 'Join with a phone to play' : n > 0 ? `${n} more ${n > 1 ? 'players' : 'player'} needed` : ''; }
    save() { Cozy.store.set(this.key, { options: this.options, bots: this.bots, ...(this.modList.length ? { mods: this.mods } : {}) }); }
    setOption(id, value) { this.options[id] = value; this.save(); this.sync(); }
    setBots(n) { this.bots = Math.max(0, Math.min(this.max - 1, n)); this.save(); this.sync(); }
    /** What is different from the normal game: [{ id, label, text }]. Settings that do nothing right now are left out. */
    get changes() { return this.modList.filter((m) => this.mods[m.id] !== m.value && (!m.when || m.when(this.mods))).map((m) => ({ id: m.id, label: m.label, text: m.onOff && !m.value ? m.label : `${m.label}: ${m.choices.find((c) => c.value === this.mods[m.id]).label.toLowerCase()}` })); }
    get changesNote() { const n = this.changes.length; return n ? `${n} ${n > 1 ? 'changes' : 'change'}` : 'Normal'; }
    setMod(id, value) { this.mods[id] = value; this.save(); this.sync(); }
    /** All back to normal, then what a ready-made mix changes. */
    mix(set = {}) { for (const m of this.modList) this.mods[m.id] = set[m.id] ?? m.value; this.save(); this.sync(); }
    surprise() {
      const set = {}, deal = (list, n) => { for (const m of Cozy.shuffle(list, Math.random).slice(0, n)) set[m.id] = Cozy.pick(m.choices.filter((c) => c.value !== m.value)).value; };
      deal(this.modList.filter((m) => !m.extra && !m.when), 1); deal(this.modList.filter((m) => m.extra), 3); this.mix(set);
    }
    /** Buttons on the TV and on the leader's phone do the same things. */
    command(id) {
      if (this.phase === 'lobby') {
        if (id === 'start' && this.enough && !this.page) { const go = this.begin; this.begin = null; go?.(); }
        if (id === 'more') this.setBots(this.extra + 1); if (id === 'fewer') this.setBots(this.extra - 1);
        const show = { mods: 'mods', 'mods-settings': 'settings', 'mods-extras': 'extras', 'mods-back': 'mods', 'mods-done': '' }[id]; if (show !== undefined && this.modList.length) { this.page = show; this.sync(); }
        if (id === 'mods-reset') this.mix(); if (id === 'mods-surprise') this.surprise(); const mix = (this.game.mixes || []).find((x) => 'mix-' + x.id === id); if (mix) this.mix(mix.set);
        const m = this.modList.find((x) => 'mod-' + x.id === id); if (m) this.setMod(m.id, m.choices[(m.choices.findIndex((c) => c.value === this.mods[m.id]) + 1) % m.choices.length].value);
        const o = (this.game.options || []).find((x) => 'opt-' + x.id === id); if (o) this.setOption(o.id, o.choices[(o.choices.findIndex((c) => c.value === this.options[o.id]) + 1) % o.choices.length].value);
      }
      if (this.phase === 'play' && this.paused) { if (id === 'resume') this.resume(); if (id === 'without') this.without(); if (id === 'end') this.end(); }
      if (this.phase === 'results' && (id === 'again' || id === 'lobby')) this.pick?.(id);
    }
    drawLobby() {
      const { phones, game } = this, { people, leader } = phones, extra = this.extra, free = COLORS.filter((c) => !people.some((p) => p.color === c)), slots = [];
      for (const p of people) slots.push(el('li', { class: (p.online ? '' : 'away') + (this.seen.has(p.id) ? '' : ' new'), 'data-id': p.id }, Cozy.token(p.color), el('b', {}, p.name), this.wins.get(p.id) ? el('span', { class: 'won', title: 'Wins' }, `★ ${this.wins.get(p.id)}`) : null, p === leader ? el('small', {}, 'Leader') : !p.online ? el('small', {}, 'Away') : null, el('button', { type: 'button', class: 'kick', 'aria-label': `Remove ${p.name}`, title: `Remove ${p.name}`, onclick: () => phones.kick(p.id) }, '×')));
      for (let i = 0; i < extra; i++) slots.push(el('li', { class: 'bot' }, Cozy.token(free[i % free.length]), el('b', {}, BOTS[i]), el('small', {}, 'Computer')));
      people.forEach((p) => this.seen.add(p.id));
      while (slots.length < this.max) slots.push(el('li', { class: 'free' }, el('span', { class: 'hole' }), el('b', {}, 'Free')));
      // keep whatever button had the focus, for people who use a keyboard
      const focus = this.cloth.contains(document.activeElement) ? document.activeElement.dataset.do : null;
      const start = btn(this.enough ? 'Start' : this.need, () => this.command('start'), true); start.disabled = !this.enough; start.classList.add('start'); start.dataset.do = 'start';
      const fewer = btn('−', () => this.command('fewer')), more = btn('+', () => this.command('more')); fewer.ariaLabel = 'One computer player less'; more.ariaLabel = 'Add a computer player'; fewer.dataset.do = 'fewer'; more.dataset.do = 'more'; fewer.disabled = !extra; more.disabled = this.online.length + extra >= this.max;
      const quiet = navigator.userActivation && !navigator.userActivation.hasBeenActive && Cozy.settings.sound;
      this.overlay('lobby', this.joinCard(), el('div', { class: 'who-plays' }, game.tagline ? el('p', { class: 'tagline' }, game.tagline) : null, el('ul', { class: 'slots', 'data-n': slots.length }, slots),
        this.online.length > this.max ? el('p', { class: 'warn' }, `Up to ${this.max} play at once. Everybody gets a turn.`) : null,
        el('div', { class: 'dials' }, game.computers ? el('div', { class: 'dial' }, el('span', {}, 'Computers'), el('div', { class: 'step' }, fewer, el('b', {}, String(extra)), more)) : null,
          (game.options || []).map((o) => el('div', { class: 'dial' }, el('span', {}, o.label), Cozy.seg(o.choices, this.options[o.id], (v) => this.setOption(o.id, v), o.label))),
          this.modList.length ? el('div', { class: 'dial' }, el('span', {}, 'Modifications'), this.twin('mods', this.changesNote + ' ›', this.changes.length ? 'changed' : '')) : null),
        start, el('p', { class: 'quiet' }, quiet ? 'Click anywhere once to turn on the sound.' : this.enough && leader ? `${leader.name} can also start from their phone.` : ' ')));
      if (focus) this.cloth.querySelector(`[data-do="${focus}"]`)?.focus();
    }
    /** A button that does what its twin on the leader's phone does. */
    twin(id, label, cls = '', primary = false, as = id) { const b = btn(label, () => this.command(id), primary); b.dataset.do = as; if (cls) b.classList.add(cls); return b; }
    drawMods() {
      const { game, mods } = this, focus = this.cloth.contains(document.activeElement) ? document.activeElement.dataset.do : null, scroll = this.shown === 'mods' ? this.cloth.scrollTop : 0, idle = (m) => !!m.when && !m.when(mods), look = (m) => (mods[m.id] !== m.value && !idle(m) ? ' changed' : '') + (idle(m) ? ' idle' : '');
      const settings = this.modList.filter((m) => !m.extra), extras = this.modList.filter((m) => m.extra), exactly = (set = {}) => this.modList.every((m) => mods[m.id] === (set[m.id] ?? m.value)), text = (m) => [el('b', {}, m.label), el('small', {}, m.note || '')];
      const dial = (m) => { const seg = Cozy.seg(m.choices, mods[m.id], (v) => this.setMod(m.id, v), m.label); seg.querySelectorAll('input').forEach((n, i) => (n.dataset.do = `${m.id}-${i}`)); return el('div', { class: 'mod' + look(m) }, el('div', {}, text(m)), seg); };
      const toggle = (m) => el('button', { type: 'button', class: 'mod extra' + look(m), role: 'switch', 'aria-checked': String(!!mods[m.id]), 'data-do': 'x-' + m.id, onclick: () => { Cozy.sound(mods[m.id] ? 'tap' : 'good'); this.setMod(m.id, !mods[m.id]); } }, el('span', {}, text(m)), el('i', { 'aria-hidden': 'true' }));
      const mixBtn = (id, label, note, on, as) => { const b = this.twin(id, label, on ? 'on' : '', false, as); b.title = note || ''; b.setAttribute('aria-pressed', String(on)); return b; }, reset = this.twin('mods-reset', 'Reset to default'); reset.disabled = exactly();
      this.overlay('mods', el('header', {}, el('h2', {}, 'Modifications'), el('div', { class: 'mixes' }, mixBtn('mods-reset', 'Normal', 'The game as it was made', exactly(), 'mix-normal'), (game.mixes || []).map((x) => mixBtn('mix-' + x.id, x.label, x.note, exactly(x.set))), mixBtn('mods-surprise', 'Surprise me', 'A few changes, picked at random', false))),
        el('div', { class: 'mod-lists' }, settings.length ? el('section', {}, el('h3', {}, 'Settings'), settings.map(dial)) : null, extras.length ? el('section', { class: 'extras' }, el('h3', {}, 'Extras'), el('div', {}, extras.map(toggle))) : null),
        el('footer', {}, reset, el('span', {}, this.changes.length ? this.changesNote : 'Everything is normal'), this.twin('mods-done', 'Done', '', true)));
      this.cloth.scrollTop = scroll; if (focus) this.cloth.querySelector(`[data-do="${focus}"]`)?.focus();
    }

    /* ----- what everybody sees between and around the game ----- */
    sync() {
      const { phones, phase } = this; if (!phones?.code) return;
      if (this.offline) { if (phase !== 'play') this.overlay('note', ...this.lostNote()); }
      else if (phase === 'lobby') { if (this.page) this.drawMods(); else this.drawLobby(); } else if (phase === 'results' && this.shown !== 'results' && this.resultParts) this.overlay('results', ...this.resultParts);
      this.chip.hidden = (phase === 'lobby' && !this.page) || phase === 'boot'; this.chip.textContent = 'Join: ' + phones.code; this.pauseBtn.hidden = phase !== 'play';
      document.body.classList.toggle('in-play', phase === 'play' && !this.paused);
      if (this.paused) this.drawPause();
      for (const p of phones.people) phones.cover(p, this.coverFor(p));
    }
    get offline() { return !this.phones.open && (this.moved || (this.lostAt > 0 && performance.now() - this.lostAt > 1200)); }
    lostNote() { return this.moved ? [el('h2', {}, 'Your phones moved to another window'), btn('Bring them back here', () => this.reclaim(), true)] : [el('h2', {}, 'Reconnecting to the phones'), el('p', {}, 'This continues by itself. If it doesn’t, check that the “Play with family” window is still open.')]; }
    /** The modifications in the leader's hand, in small bites. */
    modsCover() {
      const { page, modList, mods } = this, one = (m) => ({ id: 'mod-' + m.id, label: m.label, note: m.when && !m.when(mods) ? 'No effect now' : m.choices.find((c) => c.value === mods[m.id]).label });
      if (page !== 'mods') return { title: page === 'extras' ? 'Extras' : 'Settings', text: 'The big screen explains each one.', buttons: [{ id: 'mods-back', label: 'Back', primary: true }, ...modList.filter((m) => !!m.extra === (page === 'extras')).map(one)] };
      const part = (id, label, extra) => { const list = modList.filter((m) => !!m.extra === extra), n = this.changes.filter((c) => list.some((m) => m.id === c.id)).length; return list.length ? [{ id, label, note: n ? `${n} changed` : 'Normal' }] : []; };
      return { title: 'Modifications', text: this.changes.length ? `${and(this.changes.map((c) => c.text))}.` : 'Everything is normal.', buttons: [{ id: 'mods-done', label: 'Done', primary: true }, ...part('mods-settings', 'Settings', false), ...part('mods-extras', 'Extras', true),
        ...(this.game.mixes || []).map((x) => ({ id: 'mix-' + x.id, label: x.label, note: 'Mix' })), { id: 'mods-surprise', label: 'Surprise me', note: 'Mix' }, { id: 'mods-reset', label: 'Reset to default', off: modList.every((m) => mods[m.id] === m.value) }] };
    }
    coverFor(p) {
      const { phones, game } = this, { leader } = phones, boss = p === leader, player = this.players.find((x) => x.id === p.id);
      if (this.phase === 'lobby') {
        if (boss && this.page) return this.modsCover();
        const text = [game.hint, this.changes.length ? `Changed today: ${and(this.changes.map((c) => c.text))}.` : '', boss ? (this.enough ? 'Start when everybody is here.' : `${this.need}.`) : `${leader?.name || 'Somebody'} starts the game.`].filter(Boolean).join('\n');
        return { title: `You’re in, ${p.name}!`, text, buttons: boss ? [{ id: 'start', label: 'Start', primary: true, off: !this.enough }, ...(game.computers ? [{ id: 'more', label: 'Add a computer', note: `${this.extra} now`, off: this.online.length + this.extra >= this.max }, ...(this.extra ? [{ id: 'fewer', label: 'Remove a computer' }] : [])] : []),
          ...(game.options || []).map((o) => ({ id: 'opt-' + o.id, label: o.label, note: o.choices.find((c) => c.value === this.options[o.id]).label })), ...(this.modList.length ? [{ id: 'mods', label: 'Modifications', note: this.changesNote }] : [])] : [] };
      }
      if (this.phase === 'play') {
        if (!player) return { title: 'You’re in!', text: 'This game has already started. You play in the next one.' };
        if (!this.paused) return null;
        const { late } = this.paused, power = boss || p === this.paused.by;
        return { title: 'Paused', text: late.length ? `Waiting for ${and(late.map((x) => x.name))}.` : power ? '' : `${leader?.name} can continue.`, buttons: power ? [late.length ? { id: 'without', label: 'Play on without them', primary: true } : { id: 'resume', label: 'Continue', primary: true }, { id: 'end', label: 'End this game' }] : [] };
      }
      if (this.phase === 'results') {
        const place = this.places?.findIndex((g) => g.some((r) => r.player.id === p.id)) ?? -1, mine = place >= 0 && this.places[place].find((r) => r.player.id === p.id), at = place < 0 ? 0 : 1 + this.places.slice(0, place).reduce((n, g) => n + g.length, 0);
        return { title: place < 0 ? this.said : at === 1 ? 'You win!' : `${nth(at)} place`, text: [mine?.note, boss ? '' : `${leader?.name} picks what’s next.`].filter(Boolean).join('\n'), buttons: boss && this.pick ? [{ id: 'again', label: 'Play again', primary: true, off: !this.enough }, { id: 'lobby', label: 'Change players or options' }] : [] };
      }
      return null;
    }

    /* ----- one game ----- */
    async playRound() {
      const { phones, game } = this, all = this.online, turnOf = new Map(all.map((p, i) => [p, i]));
      // with more people than chairs, whoever played least goes first
      const people = all.slice().sort((a, b) => (this.played.get(a.id) || 0) - (this.played.get(b.id) || 0) || turnOf.get(a) - turnOf.get(b)).slice(0, this.max).sort((a, b) => turnOf.get(a) - turnOf.get(b));
      const free = COLORS.filter((c) => !phones.people.some((p) => p.color === c));
      this.players = people.map((p) => { this.played.set(p.id, (this.played.get(p.id) || 0) + 1); return { id: p.id, name: p.name, color: p.color, hex: p.hex, computer: false, away: false, person: p, pad: p.pad, get auto() { return this.away; } }; });
      for (let i = 0, n = this.extra; i < n; i++) { const c = free[i % free.length]; this.players.push({ id: 'computer' + i, name: BOTS[i], color: c, hex: Cozy.COLORS[c].hex, computer: true, away: false, person: null, pad: new Cozy.Pad(), get auto() { return true; } }); }
      this.players.forEach((p, i) => (p.seat = i));
      const stop = (this.stop = new AbortController()); this.signal = stop.signal; this.round++; this.phase = 'play'; this.paused = null; this.counting = 0; this.clock = 0; this.since = performance.now(); this.places = null;
      phones.menu = { pause: true }; phones.clear(); this.players.forEach((p) => p.pad.reset()); this.overlay(''); this.sync(); phones.refresh();
      let result = null;
      try { result = (await game.play({ players: this.players, options: { ...this.options, ...(this.modList.length ? { mods: { ...this.mods } } : {}) }, round: this.round, party: this, stage: this.stage, signal: stop.signal })) || {}; }
      catch (e) { if (!stop.signal.aborted) { console.error(e); Cozy.toast('Something went wrong, back to the lobby', 4000); } result = null; }
      if (stop.signal.aborted) result = null; // whatever the game still said after being ended
      stop.abort(new DOMException('The game is over', 'AbortError')); this.countNo++; this.counting = 0; this.count.hidden = true; this.paused = null; this.thaw();
      phones.menu = {}; phones.clear();
      if (!result) return false;
      return (await this.results(result)) === 'again' && this.enough;
    }
    async results(r) {
      const { players, phones } = this; let places = null;
      if (r.order) places = r.order.map((g) => [].concat(g).map((player) => ({ player, note: '' })));
      else if (r.scores) { const say = r.text || ((s) => `${s} ${s === 1 ? 'point' : 'points'}`), by = new Map(); players.forEach((player, i) => { const s = r.scores[i]; if (!by.has(s)) by.set(s, []); by.get(s).push({ player, note: say(s, player) }); }); places = [...by].sort((a, b) => (r.low ? a[0] - b[0] : b[0] - a[0])).map(([, g]) => g); }
      const best = places?.[0].map((x) => x.player) || [], title = r.title || (!places ? 'The end' : best.length === players.length && best.length > 1 ? 'It’s a tie!' : best.length === 1 ? `${best[0].name} wins!` : `${and(best.map((p) => p.name))} win!`);
      this.phase = 'results'; this.places = places; this.said = title; this.pick = null; if (best.length < players.length) best.forEach((p) => this.wins.set(p.id, (this.wins.get(p.id) || 0) + 1));
      let at = 1; const rows = (places || []).flatMap((g) => { const n = at; at += g.length; return g.map((x) => el('li', { class: n === 1 ? 'first' : '' }, el('i', {}, nth(n)), Cozy.token(x.player.color), el('b', {}, x.player.name), el('span', {}, x.note), this.wins.get(x.player.id) ? el('span', { class: 'won', title: 'Wins' }, `★ ${this.wins.get(x.player.id)}`) : null)); });
      const again = btn('Play again', () => this.command('again'), true), change = btn('Change players or options', () => this.command('lobby')), row = el('div', { class: 'actions' }, change, again); row.style.visibility = 'hidden';
      this.resultParts = [el('h2', {}, title), r.body ? el('p', {}, r.body) : null, rows.length ? el('ol', { class: 'places', 'data-n': rows.length }, rows) : null, row]; this.overlay('results', ...this.resultParts);
      const cheer = r.cheer ?? best.some((p) => !p.computer); cheer ? Cozy.celebrate(best[0]?.hex) : Cozy.sound('good'); this.sync();
      // somebody is still hammering their button: offer nothing to press for a moment
      await Cozy.sleep(1600); const choice = new Promise((done) => (this.pick = done)); row.style.visibility = ''; again.focus({ focusVisible: false }); this.sync();
      const pick = await choice; this.pick = null; this.resultParts = null; return pick;
    }
    end() { this.stop?.abort(new DOMException('The game was ended', 'AbortError')); }

    /* ----- pausing and lost phones ----- */
    get frozen() { return !!this.paused || this.counting > 0; }
    pause(why, by = null) { if (this.phase !== 'play') return; this.countNo++; this.counting = 0; this.count.hidden = true; this.paused = { why, by, late: [], manual: why === 'menu' }; this.thaw(); this.players.forEach((p) => !p.computer && p.pad.reset()); this.watch(); Cozy.sound('tap'); this.sync(); }
    resume() { if (!this.paused) return; this.paused = null; this.overlay(''); if (this.live) this.countdown(); this.thaw(); this.sync(); this.watch(); }
    drawPause() {
      const { why, by, late } = this.paused;
      if (why === 'link') return this.overlay('pause', ...this.lostNote());
      this.overlay('pause', el('h2', {}, late.length ? `Waiting for ${and(late.map((p) => p.name))}` : 'Paused'), late.length ? el('p', {}, 'Unlock the phone, or scan the code again. The game continues by itself.') : by ? el('p', {}, `by ${by.name}`) : null,
        el('div', { class: 'actions' }, btn('End this game', () => this.command('end')), late.length ? btn('Play on without them', () => this.command('without'), true) : btn('Continue', () => this.command('resume'), true)), this.joinCard());
    }
    reclaim() { this.moved = false; this.phones.link.start(); }
    /** Runs a few times a second: pauses for a phone that stays away, goes on when it is back. */
    watch() {
      const now = performance.now(), { phones } = this; if (!phones.code) return;
      if (!phones.open) { this.lostAt = this.lostAt || now; if (!this.offline) return; if (this.phase !== 'play') { if (this.shown !== 'note') this.sync(); } else if (this.paused?.why !== 'link') { if (this.paused) { this.paused.why = 'link'; this.sync(); } else this.pause('link'); } return; }
      this.lostAt = 0; if (this.phase !== 'play') return;
      const missing = this.players.filter((p) => { const out = !p.auto && !p.person.online && (this.live || phones.asking(p.id)); p.goneAt = out ? p.goneAt || now : 0; return out; }), late = missing.filter((p) => now - p.goneAt > (this.live ? 1500 : 5000));
      if (!this.paused) { if (late.length) this.pause('missing'); return; }
      if (this.paused.why === 'link') { this.paused.why = this.paused.manual ? 'menu' : 'missing'; this.paused.names = null; }
      const names = missing.map((p) => p.id).join(); if (names !== this.paused.names) { this.paused.names = names; this.paused.late = missing; this.sync(); }
      if (this.paused.why === 'missing' && !missing.length) this.resume();
    }
    /** Whoever is missing now is played by the computer, or sits still, until their phone comes back. */
    without() { this.paused?.late.forEach((p) => this.away(p)); this.paused && (this.paused.late = []); this.resume(); }
    away(p) { p.away = true; p.pad.reset(); [...this.asks].forEach((a) => a.player === p && a.skip()); if (this.players.every((x) => x.auto)) { Cozy.toast('Everybody left', 3000); this.end(); } }
    gone(person) { const p = this.phase === 'play' && this.players.find((x) => x.id === person.id); if (p && !p.away) { Cozy.toast(`${p.name} left the game`, 2600); this.away(p); } }
    back(person) { const p = this.phase === 'play' && this.players.find((x) => x.id === person.id); if (!p) return false; p.name = person.name; if (p.away) { p.away = false; p.pad.reset(); Cozy.toast(`${p.name} is back`, 2200); } return true; }

    /* ----- for games: time that stands still during a pause ----- */
    /** Milliseconds of play so far. */
    get now() { return this.clock + (this.frozen || this.stopped ? 0 : performance.now() - this.since); }
    thaw() {
      const still = this.frozen; if (still && !this.stopped) { this.clock += performance.now() - this.since; this.stopped = true; } if (!still && this.stopped) { this.since = performance.now(); this.stopped = false; }
      this.waits.forEach((w) => { clearTimeout(w.timer); if (!still) w.arm(); });
    }
    wait(ms) {
      const { signal } = this;
      const promise = new Promise((resolve, reject) => {
        const w = { arm: () => { w.timer = setTimeout(() => { const left = at - this.now; left > 1 ? w.arm() : done(resolve); }, Math.max(0, at - this.now)); } }, at = this.now + ms;
        const done = (fn, v) => { clearTimeout(w.timer); this.waits.delete(w); signal.removeEventListener('abort', stop); fn(v); }, stop = () => done(reject, signal.reason);
        if (signal.aborted) return reject(signal.reason); signal.addEventListener('abort', stop); this.waits.add(w); if (!this.frozen) w.arm();
      });
      promise.catch(() => {}); return promise; // a wait nobody listens to anymore is no error
    }
    /** 3, 2, 1. loop() does this by itself in live games. */
    async countdown() {
      const me = ++this.countNo; this.counting = me; this.thaw();
      for (const n of ['3', '2', '1']) { this.count.hidden = false; this.count.replaceChildren(el('b', {}, n)); Cozy.sound('tick'); await Cozy.sleep(700); if (me !== this.countNo) return; }
      this.players.forEach((p) => { const { held, x, y } = p.pad; p.pad.reset(); if (!p.auto) Object.assign(p.pad, { held, x, y }); });
      this.counting = 0; this.thaw(); this.count.replaceChildren(el('b', { class: 'go' }, 'Go!')); Cozy.sound('good'); await Cozy.sleep(600); if (me === this.countNo) this.count.hidden = true;
    }
    /**
     * The heart of a live game. step(dt) runs exactly 60 times per second of play and ends the loop by returning a result.
     * draw(part) runs once per picture; part (0 to 1) is how far we are between two steps.
     */
    loop({ step, draw, countdown = this.live }) {
      const { signal } = this, dt = 1 / 60;
      return new Promise((resolve, reject) => {
        let last = 0, pile = 0, frame = 0; const stop = () => { cancelAnimationFrame(frame); reject(signal.reason); };
        if (signal.aborted) return reject(signal.reason); signal.addEventListener('abort', stop, { once: true });
        const run = (t) => {
          try {
            if (this.frozen || document.querySelector('dialog[open]')) { last = 0; } else {
              if (last) { let d = (t - last) / 1000; if (Math.abs(d - dt) < 0.003) d = dt; pile += Math.min(0.1, d); } last = t;
              while (pile >= dt - 1e-9) { pile = Math.max(0, pile - dt); const r = step(dt); if (r !== undefined && r !== false) { draw?.(0); signal.removeEventListener('abort', stop); return resolve(r); } if (this.frozen) break; }
            }
            draw?.(pile / dt);
          } catch (e) { signal.removeEventListener('abort', stop); return reject(e); }
          frame = requestAnimationFrame(run);
        };
        if (countdown) this.countdown(); frame = requestAnimationFrame(run);
      });
    }

    /* ----- for games: phones. Computers and people who are away are skipped or answered for. ----- */
    /** Show a screen: one player, a list, or a function that makes one for each player. */
    show(who, spec) { for (const p of who ? [].concat(who) : this.players) if (p.person) this.phones.show(p.id, typeof spec === 'function' ? spec(p) : spec); }
    buzz(who, pattern) { const ids = [].concat(who).filter((p) => p.person && !p.away).map((p) => p.id); if (ids.length) this.phones.buzz(ids, pattern); }
    /**
     * Ask one player. Resolves with their answer: { button } { cards } { text } { value }.
     * auto() supplies the answer for a computer, for somebody who is away, and when `seconds` run out. Without it that is null.
     */
    async ask(player, spec, { seconds = 0, auto = () => null, think = 1100 } = {}) {
      const { signal } = this; if (signal.aborted) throw signal.reason;
      const skipped = async () => { await this.wait(Cozy.ms(think)); return player.auto ? auto(player) : this.ask(player, spec, { seconds, auto, think }); };
      if (player.auto) return skipped();
      const stop = new AbortController(), over = new DOMException('Too late', 'AbortError'), total = seconds * 1000, until = this.now + total, mine = { ...spec };
      if (seconds) Object.defineProperty(mine, 'time', { enumerable: true, get: () => ({ left: Math.max(0, until - this.now), total }) }); // always right, also after a pause or a reload of the phone
      const me = { player }, skip = new Promise((r) => (me.skip = () => r('skip'))); this.asks.add(me);
      const ended = () => stop.abort(signal.reason); signal.addEventListener('abort', ended);
      try {
        const answer = this.phones.ask(player.id, mine, { signal: stop.signal }).then((a) => ({ a })); answer.catch(() => {});
        const got = await Promise.race([answer, skip, ...(seconds ? [this.wait(total + 250).then(() => 'late')] : [])]);
        if (got === 'skip') { stop.abort(over); return await skipped(); }
        if (got === 'late') { stop.abort(over); return auto(player); }
        return got.a;
      } finally { this.asks.delete(me); signal.removeEventListener('abort', ended); if (!stop.signal.aborted) stop.abort(over); }
    }
    /** Ask several players at once. spec(player) makes each question. Resolves a Map from player to answer. answered(player) is called as each comes in. */
    async askAll(players, spec, { auto, answered, ...rest } = {}) {
      const got = new Map(); await Promise.all(players.map(async (p) => { const a = await this.ask(p, typeof spec === 'function' ? spec(p) : spec, { ...rest, auto, think: (rest.think ?? 1100) * (1 + Math.random() * 2) }); got.set(p, a); answered?.(p, a); }));
      return new Map(players.map((p) => [p, got.get(p)]));
    }
  }
  /** Cozy.party({ id, title, howTo, tagline, hint, mode: 'live' | 'turns', min, max, computers, options, mods, mixes, custom, play }) */
  Cozy.party = (game) => { const p = new Party(game); p.boot().catch((e) => { console.error(e); Cozy.toast('Something went wrong. Reload the page.', 6000); }); return p; };
})();
