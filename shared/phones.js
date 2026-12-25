/* Phones as controllers, seen from the big screen. party.js uses this; a turn game can also use it on its own.
   Needs cozy.js, link.js and qr.js, and the page must come from tools/serve.js ("Play with family"). The phone's side is phone/. */
(function () {
  'use strict';
  const DIRS = ['up', 'down', 'left', 'right'];

  /** What a live controller is doing right now. Computers may move the same fields. */
  class Pad {
    constructor() { this.reset(); }
    /** Let go of everything. */
    reset() { this.x = 0; this.y = 0; this.held = new Set(); this.taps = []; this.turns = []; }
    /** Is the button down? */
    down(id) { return this.held.has(id); }
    /** True once for every press, however short. Ask once per step. */
    pressed(id) { const i = this.taps.indexOf(id); if (i < 0) return false; this.taps.splice(i, 1); return true; }
    /** The next swipe that was not used yet: 'up' 'down' 'left' 'right' or null. */
    turn() { return this.turns.shift() || null; }
    press(id) { if (this.taps.length < 6) this.taps.push(id); }
    swipe(dir) { if (this.turns.length < 3) this.turns.push(dir); }
  }
  Cozy.Pad = Pad;

  /** Which controls a screen has. While this stays the same, updating a title or a score never interrupts a thumb. */
  const controls = (s) => (s.view === 'pad' ? 'pad' + JSON.stringify([s.stick, s.swipe, (s.buttons || []).map((b) => b.id)]) : s.view || 'panel');
  const num = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);

  /** Only answers that the phone could really have given. Returns null for anything else. */
  const legal = (spec, a) => {
    if (!a || typeof a !== 'object') return null;
    if (spec.view && spec.view !== 'panel') return 'value' in a ? { value: a.value } : null;
    const button = a.button === undefined ? null : (spec.buttons || []).find((b) => b.id === a.button && !b.off), { pick } = spec;
    if (a.button !== undefined && !button) return null;
    if (a.text !== undefined) { if (!spec.input || typeof a.text !== 'string') return null; const text = [...a.text.replace(/\s+/g, ' ').trim()].slice(0, spec.input.max || 60).join(''); return text ? { text } : null; }
    const out = {}; if (button) out.button = button.id;
    if (a.cards !== undefined && (!button || button.cards)) {
      if (!pick || !Array.isArray(a.cards) || new Set(a.cards).size !== a.cards.length) return null;
      if (!a.cards.every((id) => (spec.cards || []).some((c) => c.id === id && !c.off))) return null;
      if (a.cards.length < (pick.min ?? 1) || a.cards.length > (pick.max ?? 1)) return null;
      out.cards = a.cards;
    } else if (!button || button.cards) return null;
    return out;
  };

  class Phones {
    constructor({ title, game, custom = false }) {
      Object.assign(this, { title, game, custom, people: [], known: new Map(), open: false, code: null, base: '', wifi: false, listeners: {}, ghosts: new Map(), layers: new Map(), menu: {}, nextId: 1 });
      this.ready = new Promise((r) => (this.go = r));
      const saved = Cozy.store.get('phones') || {}; if (!/^[a-z0-9]{20}$/.test(saved.key)) { saved.key = Array.from({ length: 20 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Cozy.randomInt(31)]).join(''); saved.code = undefined; Cozy.store.set('phones', saved); }
      this.saved = saved; // the same room for every game on this computer, so phones stay connected when you change games
      this.link = new Cozy.Link({
        hello: () => ({ t: 'host', code: this.saved.code, key: this.saved.key, title, game, custom }),
        receive: (m) => this.receive(m),
        state: (open) => { if (!open) { this.open = false; this.people.forEach((p) => p.pad.reset()); this.emit('status', false); } },
      });
      this.link.start();
    }

    /* ----- events: status(open) people() join(person) leave(person) drop(person) back(person) link() pad(person, message) action(person, answer) menu(person, what) moved() ----- */
    on(name, fn) { (this.listeners[name] = this.listeners[name] || new Set()).add(fn); return () => this.listeners[name].delete(fn); }
    emit(name, ...args) { for (const fn of [...(this.listeners[name] || [])]) try { fn(...args); } catch (e) { console.error(name, e); } }

    /* ----- people ----- */
    person(id) { return this.known.get(id) || null; }
    here(id) { return this.people.some((p) => p.id === id); }
    /** The one who may start games from their phone: whoever joined first and is connected. */
    get leader() { return this.people.find((p) => p.online) || null; }
    update(list) {
      const before = new Map(this.people.map((p) => [p.id, p.online])), events = [];
      for (const n of list) this.ghosts.delete(n.id);
      list = [...list, ...this.ghosts.values()];
      const rank = (n) => { const i = this.people.findIndex((p) => p.id === n.id); return i < 0 ? 99 : i; }; list = list.map((n, i) => [rank(n), i, n]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]); // the leader stays the leader after a restart
      this.people = list.map((n) => {
        let p = this.known.get(n.id);
        if (!p) this.known.set(n.id, (p = { id: n.id, pad: new Pad() }));
        Object.assign(p, { name: n.name, color: n.color, hex: Cozy.COLORS[n.color].hex, online: n.online, ms: n.ms });
        if (!before.has(p.id)) events.push(['join', p]); else if (before.get(p.id) !== p.online) events.push([p.online ? 'back' : 'drop', p]);
        if (before.get(p.id) !== p.online) p.pad.reset();
        return p;
      });
      for (const id of before.keys()) if (!this.here(id)) { const p = this.known.get(id); p.online = false; p.pad.reset(); events.push(['leave', p]); }
      this.emit('people'); events.forEach(([name, p]) => this.emit(name, p));
    }
    kick(id) { this.link.send({ t: 'kick', id }); }

    /* ----- what each phone shows. Three layers: the game's screen, a question on top of it, and a cover from the shell (pause, lobby) on top of both. ----- */
    of(id) { let l = this.layers.get(id); if (!l) this.layers.set(id, (l = { base: null, ask: null, cover: null, id: 0, kind: '' })); return l; }
    ids(who) { return who == null ? this.people.map((p) => p.id) : [].concat(who).map((p) => p.id || p); }
    /** show(person | list | null for everybody, spec): the game's own screen. See "Phone screens" in ../CLAUDE.md. */
    show(who, spec) { for (const id of this.ids(who)) { this.of(id).base = spec; this.push(id); } }
    cover(who, spec) { for (const id of this.ids(who)) { const l = this.of(id); if (spec || l.cover) { l.cover = spec; this.push(id); } } }
    top(l) { return l.cover || l.ask?.spec || l.base; }
    push(id) {
      const l = this.of(id), spec = this.top(l) || { title: 'Look at the big screen' }, kind = (l.cover ? 'c' : l.ask ? 'a' + l.ask.n : 'b') + controls(spec);
      if (l.kind !== kind) { l.kind = kind; l.id = this.nextId++; this.person(id)?.pad.reset(); }
      if (this.person(id)?.online) this.link.send({ t: 'out', to: [id], d: { id: l.id, ask: !l.cover && !!l.ask, draft: l.ask ? this.game + l.ask.n : '', spec, menu: this.menu } });
    }
    /** Send every phone its screen again, for example after changing `menu`. */
    refresh() { this.people.forEach((p) => this.push(p.id)); }
    /**
     * Ask one person something. Resolves { button } { cards } { text } or { value }, always something that was really on offer.
     * Stays open while the phone is away and is shown again when it comes back. Rejects only when `signal` aborts.
     */
    ask(who, spec, { signal } = {}) {
      const id = who.id || who, l = this.of(id);
      if (l.ask) throw new Error('This player is already being asked something');
      return new Promise((resolve, reject) => {
        const done = (fn, v) => { if (l.ask !== mine) return; l.ask = null; signal?.removeEventListener('abort', stop); this.push(id); fn(v); };
        const stop = () => done(reject, signal.reason), mine = { spec, n: this.nextId++, answer: (a) => done(resolve, a) };
        l.ask = mine; if (signal?.aborted) return stop(); signal?.addEventListener('abort', stop); this.push(id);
      });
    }
    /** Is somebody waiting for this person's answer? */
    asking(id) { return !!this.of(id).ask; }
    /** Change the text or time of an open question without starting it again. */
    amend(id, patch) { const { ask } = this.of(id); if (ask) { Object.assign(ask.spec, patch); this.push(id); } }
    /** A short buzz on phones that can (not iPhones). */
    buzz(who, pattern = 60) { this.link.send({ t: 'out', to: this.ids(who), d: { buzz: pattern } }); }
    clear() { for (const [id, l] of this.layers) if (!l.ask) { l.base = null; this.push(id); } }

    /* ----- messages ----- */
    receive(m) {
      if (m.t === 'room') {
        this.saved.code = this.code = m.code; Cozy.store.set('phones', this.saved);
        this.open = true; this.base = m.base; this.wifi = m.wifi;
        this.layers.forEach((l) => { l.kind = ''; }); // phones may have missed anything, so every screen starts fresh
        // after a restart the room is empty for a moment: those people are on their way back, they did not leave
        for (const p of this.people) if (!m.people.some((n) => n.id === p.id)) this.ghosts.set(p.id, { id: p.id, name: p.name, color: p.color, online: false, ms: null });
        if (this.ghosts.size) setTimeout(() => { if (this.ghosts.size) { this.ghosts.clear(); this.update(this.list); } }, 60000);
        this.update((this.list = m.people)); this.refresh(); this.go(); this.emit('status', true); this.emit('link');
      }
      if (m.t === 'links') { this.base = m.base; this.wifi = m.wifi; this.emit('link'); }
      if (m.t === 'people') this.update((this.list = m.people));
      if (m.t === 'fresh' && this.here(m.id)) { this.of(m.id).kind = ''; this.push(m.id); }
      if (m.t === 'ms') { const p = this.person(m.id); if (p) p.ms = m.ms; }
      if (m.t === 'moved') { this.link.stop(); this.emit('moved'); }
      if (m.t === 'in' && this.here(m.from) && m.d && typeof m.d === 'object') this.input(this.person(m.from), m.d);
    }
    input(p, d) {
      if (d.menu !== undefined) { if (this.menu[d.menu]) this.emit('menu', p, d.menu); return; }
      const l = this.of(p.id); if (d.id !== l.id) return; // from a screen that is no longer there, such as the second tap of a double tap
      const spec = this.top(l) || {};
      if (spec.view === 'pad') {
        const ids = (spec.buttons || []).filter((b) => !b.off).map((b) => b.id), list = (v) => (Array.isArray(v) ? v.slice(0, 12) : []);
        p.pad.x = num(d.x); p.pad.y = num(d.y); p.pad.held = new Set(list(d.held).filter((b) => ids.includes(b)));
        list(d.taps).filter((b) => ids.includes(b)).forEach((b) => { p.pad.press(b); this.emit('tap', p, b); });
        list(d.turns).filter((t) => DIRS.includes(t)).forEach((t) => p.pad.swipe(t));
        this.emit('pad', p); return;
      }
      if (d.data !== undefined) { this.emit('data', p, d.data); return; }
      const a = legal(spec, d.a);
      if (!a) return this.push(p.id); // shows the screen again, which also unlocks it
      if (l.cover || !l.ask) { l.kind = ''; this.push(p.id); this.emit(l.cover ? 'cover' : 'action', p, a); } else l.ask.answer(a);
    }
    /** The address people can type. */
    get address() { return `${this.base.replace(/^https?:\/\//, '')}/join`; }
    get url() { return `${this.base}/join/${this.code}`; }
    close() { this.link.stop(); }
  }
  Cozy.phones = { available: () => location.protocol.startsWith('http'), open: (info) => new Phones(info), legal, Pad };
})();
