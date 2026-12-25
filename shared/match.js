/* The engine every game runs on: turns, computer players, saving, undo, online rooms, secret hands, game over.
   A game supplies rules, drawing and computer thinking; see "The engine" in ../CLAUDE.md and shared/example. */
(function () {
  'use strict';
  const GONE = Symbol('gone');

  class Match {
    constructor(game) {
      this.game = game; this.rules = game.rules; this.key = game.id + ':save';
      this.states = []; this.log = []; this.room = null; this.viewer = null; this.turnNo = 0;
      this.bar = Cozy.page({ title: game.title, rules: game.howTo, onNew: () => this.newGame(true) });
      this.linkBtn = Cozy.el('button', { type: 'button', class: 'icon-btn', hidden: true, 'aria-label': 'Invite and online players', title: 'Invite and online players', onclick: () => this.invite(), html: Cozy.icon('online') });
      this.bar.querySelector('h1').after(this.linkBtn);
      addEventListener('hashchange', () => { if (this.hashRoom() && this.hashRoom() !== this.room?.id) location.reload(); });
    }

    /* ----- what a game may read ----- */
    get state() { return this.states[this.states.length - 1]; }
    get setup() { return this.start.setup; }
    get players() { return this.start.setup.players; }
    get online() { return !!this.room; }
    /** 'human' sits at this device, 'computer', or 'online' for somebody elsewhere. */
    kind(seat) {
      if (!this.room) return this.players[seat].kind;
      const who = this.room.seat(seat);
      return who === 'computer' ? 'computer' : who === Cozy.online.device ? 'human' : 'online';
    }
    locals() { return this.players.map((_, i) => i).filter((i) => this.kind(i) === 'human'); }

    /* ----- starting ----- */
    hashRoom() { return Cozy.online?.available() ? /[#&]room=([a-z0-9]+)/.exec(location.hash)?.[1] : null; }
    /** Call once, when the page is ready. */
    async boot() {
      const invited = this.hashRoom();
      if (invited && (await this.join(invited))) return;
      const saved = Cozy.store.get(this.key);
      if (saved && (saved.room ? Cozy.online?.available() : saved.start?.version === (this.game.version || 1))) {
        const go = await Cozy.dialog({ title: 'Welcome back', body: '<p>Your last game is still on the table.</p>', closable: false, actions: [{ label: 'New game', value: false }, { label: 'Continue', value: true, primary: true }] });
        if (go && (saved.room ? await this.join(saved.room) : this.launch(saved.start, saved.log))) return;
      }
      Cozy.store.remove(this.key);
      await this.newGame(false);
    }
    async newGame(cancelable) {
      const setup = await Cozy.setup({ ...this.game.setup, id: this.game.id, title: this.game.title, cancelable });
      if (setup) await this.begin(setup);
    }
    /** seats: who already holds each online seat, for a rematch. */
    async begin(setup, { seed = Cozy.randomInt(2 ** 31), seats = [] } = {}) {
      const start = { version: this.game.version || 1, game: this.game.id, setup, seed }, old = this.room;
      if (!setup.players.some((p) => p.kind === 'online')) { this.leave(); this.save(start, []); this.launch(start); return; }
      const me = (start.host = Cozy.online.device);
      let room;
      try { room = await Cozy.online.create(start, setup.players.map((p, i) => seats[i] || (p.kind === 'human' ? me : p.kind === 'computer' ? 'computer' : ''))); }
      catch (e) { console.error(e); Cozy.toast('Could not start an online game', 3000); return; }
      if (seats.length && old && !(await old.follow(room.id))) { await Cozy.sleep(300); room.close(); if (old.next) await this.join(old.next); return; }
      this.enter(room); this.launch(start);
      if (!seats.length) this.invite();
    }
    async join(id) {
      const room = await Cozy.online.open(id), start = room?.start;
      if (!start || start.game !== this.game.id) { room?.close(); Cozy.toast('That online game is no longer there', 3000); if (this.hashRoom()) history.replaceState(null, '', location.pathname + location.search); return false; }
      if (start.version !== (this.game.version || 1)) { room.close(); Cozy.toast('That game was started on an older version', 3000); return false; }
      this.enter(room); this.start = start;
      if (!this.locals().length) {
        const open = start.setup.players.map((p, i) => ({ p, i, who: room.seat(i) })).filter((s) => s.who !== 'computer').sort((a, b) => !!a.who - !!b.who);
        const seat = await Cozy.dialog({ title: 'Who are you?', closable: false, body: '<p>Pick your player to join the game.</p>', stack: true,
          actions: [...open.map((s, k) => ({ label: s.p.name + (s.who ? ' (already joined)' : ''), color: s.p.color, value: s.i, primary: k === 0 && !s.who })), { label: 'Just watch', value: -1 }] });
        if (seat >= 0) await room.claim(seat, Cozy.online.device);
      }
      return this.launch(start);
    }
    enter(room) {
      this.leave(); this.room = room; this.hostAway = false; this.linkBtn.hidden = false;
      room.onchange = () => this.check();
      history.replaceState(null, '', '#room=' + room.id); Cozy.store.set(this.key, { room: room.id });
    }
    leave() {
      this.halt(); this.room?.close(); this.room = null; this.linkBtn.hidden = true;
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    }
    save(start, log) { Cozy.store.set(this.key, { start, log }); }
    launch(start, log = []) {
      this.halt(); this.start = start; this.log = log; this.viewer = null;
      try { this.states = [this.rules.create(start.setup, Cozy.rng(start.seed))]; this.catchUp(); }
      catch (e) { console.error('This saved game cannot be replayed', e); if (!this.room) return false; throw e; }
      if (!this.game.secret || this.locals().length === 1) this.viewer = this.locals()[0] ?? null;
      this.game.begin?.(this); this.draw();
      this.loop().catch((e) => { console.error(e); Cozy.toast('Something went wrong. Reload to continue this game.', 6000); });
      return true;
    }
    halt() { this.runNo = (this.runNo || 0) + 1; this.stop?.(); this.stop = null; }
    draw() { this.game.draw(this.state, this); }

    /* ----- the turn loop ----- */
    get done() { return this.states.length - 1; }
    count() { return this.room ? this.room.length : this.log.length; }
    entry(n) { return this.room ? this.room.entry(n) : this.log[n]; }
    catchUp() { while (this.done < this.count()) this.states.push(this.rules.apply(this.state, this.entry(this.done))); }
    /** Resolves when test() becomes true; checked whenever the online room changes. */
    until(test) { return new Promise((r) => { this.waiting = { test, r }; this.check(); }); }
    check() { if (this.waiting?.test()) { const { r } = this.waiting; this.waiting = null; r(); } }
    look(viewer) { if (this.viewer !== viewer) { this.viewer = viewer; this.draw(); } }

    async loop() {
      const run = this.runNo, alive = () => run === this.runNo, abort = new AbortController();
      const gone = new Promise((r) => { this.stop = () => { abort.abort(); r(GONE); }; });
      const or = (p) => Promise.race([p, gone]);
      while (alive()) {
        const behind = this.count() - this.done;
        if (behind > 5) { this.catchUp(); this.draw(); continue; }
        if (behind > 0) {
          const action = this.entry(this.done), before = this.state, after = this.rules.apply(before, action);
          try { if ((await or(this.game.show(action, before, after, this))) === GONE) return; } catch (e) { console.error('show()', e); }
          if (!alive()) return;
          this.states.push(after); this.draw(); continue;
        }
        const seat = this.rules.turn(this.state);
        if (seat == null) return this.finish(or);
        const kind = this.kind(seat), turn = new AbortController(), n = this.done;
        this.stop = ((stop) => () => { turn.abort(); stop(); })(this.stop);
        const choice = this.choose(seat, kind, turn.signal).then((action) => ({ action }));
        const got = await or(Promise.race([choice, this.until(() => this.count() > n || this.kind(seat) !== kind)]));
        this.waiting = null; turn.abort();
        if (got === GONE || !alive()) return;
        if (got) await this.commit(got.action, kind);
      }
    }
    async choose(seat, kind, signal) {
      const ctx = { signal, match: this };
      if (kind === 'human') {
        if (this.game.secret && this.locals().length > 1 && this.viewer !== seat) { this.look(null); await Cozy.handover(this.players[seat], signal); }
        if (signal.aborted) return new Promise(() => {});
        this.look(seat);
        return this.game.ask(this.state, seat, ctx);
      }
      if (this.game.secret && this.locals().length > 1) this.look(null);
      this.game.wait?.(this.state, seat, ctx);
      if (kind === 'online') return new Promise(() => {});
      // the device that made the room plays the computers; the others step in only if it is away
      const helper = this.room && this.start.host !== Cozy.online.device;
      await Cozy.sleep(helper && !this.hostAway ? 6000 + Math.random() * 3000 : Cozy.ms(this.game.pace ?? 450) + (helper ? Math.random() * 400 : 0));
      if (signal.aborted) return new Promise(() => {});
      this.hostAway = helper; // had to step in once: from now on don't wait for it
      return this.game.think(this.state, seat, ctx);
    }
    async commit(action, kind) {
      action = JSON.parse(JSON.stringify(action));
      try { this.rules.apply(this.state, action); }
      catch (e) { if (kind === 'computer') throw e; console.error('Not a legal action', action, e); Cozy.sound('no'); return; }
      if (this.room) await this.room.write(this.done, action);
      else { this.log.push(action); this.save(this.start, this.log); }
    }

    /* ----- undo, for local games of games that set undo: true ----- */
    undoPoint() {
      if (!this.game.undo || this.room || !this.start) return -1;
      for (let i = this.done - 1; i >= 0; i--) { const s = this.rules.turn(this.states[i]); if (s != null && this.kind(s) === 'human') return i; }
      return -1;
    }
    canUndo() { return this.undoPoint() >= 0; }
    undo() {
      const i = this.undoPoint(); if (i < 0) return;
      const { start } = this, log = this.log.slice(0, i);
      this.save(start, log); this.launch(start, log);
    }

    /* ----- the end ----- */
    async finish(or) {
      if (!this.room) Cozy.store.remove(this.key);
      const { title, body = '', hex, cheer = true } = this.game.result(this.state, this), stop = new AbortController();
      this.viewer = null; this.draw();
      cheer ? Cozy.celebrate(hex) : Cozy.sound('good');
      if ((await or(Cozy.sleep(Cozy.ms(900)))) === GONE) return;
      const next = this.until(() => !!this.room?.next).then(() => 'next');
      const answer = Cozy.dialog({ title, body, signal: stop.signal, actions: [{ label: 'Change players', value: 'setup' }, { label: 'Play again', value: 'again', primary: true }] }).then((v) => v ?? new Promise(() => {}));
      const pick = await or(Promise.race([answer, next])); stop.abort();
      if (pick === GONE) return;
      if (pick === 'next') { Cozy.toast('Starting the next game'); await this.join(this.room.next); }
      if (pick === 'setup') await this.newGame(true);
      if (pick === 'again') await this.begin({ ...this.setup, round: (this.setup.round || 0) + 1 }, { seats: this.room ? this.players.map((_, i) => this.room.seat(i)) : [] });
    }

    /* ----- online helpers ----- */
    async invite() {
      const { room } = this; if (!room) return;
      const input = Cozy.el('input', { type: 'text', class: 'link', readonly: true, value: room.link, 'aria-label': 'Invite link', onfocus: (e) => e.target.select() });
      const rows = this.players.map((p, i) => Cozy.el('div', { class: 'seat' }, Cozy.token(p.color), Cozy.el('b', { class: 'who' }, p.name),
        this.kind(i) === 'human' ? Cozy.el('span', {}, 'You') : Cozy.seg([{ value: false, label: 'Friend' }, { value: true, label: 'Computer' }], this.kind(i) === 'computer', (c) => room.claim(i, c ? 'computer' : ''), `Who plays ${p.name}`)));
      const copy = async () => { try { await navigator.clipboard.writeText(room.link); Cozy.toast('Link copied'); } catch { input.focus(); document.execCommand('copy'); Cozy.toast('Link copied'); } };
      await Cozy.dialog({ title: 'Play online', body: Cozy.el('div', {}, Cozy.el('p', {}, 'Send this link. Whoever opens it picks a player and joins, now or later.'), input, Cozy.el('button', { type: 'button', class: 'btn', onclick: copy }, 'Copy link'), Cozy.el('div', { class: 'seats' }, rows)),
        actions: [{ label: 'Done', value: null, primary: true }] });
    }
  }
  Cozy.match = (game) => new Match(game);
})();
