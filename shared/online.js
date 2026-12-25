/* Rooms for online play: a write-once list of moves in a Firebase Realtime Database, over plain fetch and EventSource.
   Only match.js uses this file. Two devices can never write the same move number, so everyone always sees the same game. */
(function () {
  'use strict';
  const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
  const newId = (n) => Array.from({ length: n }, () => LETTERS[Cozy.randomInt(LETTERS.length)]).join('');
  const key = (n) => 'a' + String(n).padStart(5, '0');
  const url = (path) => { const [base, query] = (window.COZY_DB || '').split('?'); return `${base.replace(/\/$/, '')}/${path}.json${query ? '?' + query : ''}`; };
  let device = Cozy.store.get('device');
  if (!device) Cozy.store.set('device', (device = newId(16)));

  class Room {
    constructor(id) { this.id = id; this.tree = {}; this.onchange = null; this.first = new Promise((r) => (this.loaded = r)); }
    get start() { return this.tree.start ? JSON.parse(this.tree.start) : null; }
    get next() { return this.tree.next || null; }
    get link() { return `${location.href.split('#')[0]}#room=${this.id}`; }
    get length() { let n = this.known || 0; while (this.tree.log?.[key(n)] !== undefined) n++; return (this.known = n); }
    entry(n) { const v = this.tree.log?.[key(n)]; return v === undefined ? undefined : JSON.parse(v); }
    seat(i) { return this.tree.seats?.['s' + i] || ''; }

    listen() {
      const es = (this.es = new EventSource(url('rooms/' + this.id)));
      const merge = (e) => {
        const { path, data } = JSON.parse(e.data), steps = path.split('/').filter(Boolean);
        if (e.type === 'patch') for (const k in data || {}) this.set([...steps, ...k.split('/')], data[k]);
        else this.set(steps, data);
        this.loaded(); this.onchange?.();
      };
      es.addEventListener('put', merge); es.addEventListener('patch', merge);
      es.onerror = () => { if (es.readyState === EventSource.CLOSED && this.es === es) this.timer = setTimeout(() => this.listen(), 3000); };
    }
    close() { clearTimeout(this.timer); this.es?.close(); this.es = null; this.onchange = null; }
    set(steps, value) {
      if (!steps.length) { this.tree = value || {}; return; }
      let node = this.tree;
      for (const s of steps.slice(0, -1)) node = node[s] = node[s] || {};
      if (value === null) delete node[steps.at(-1)]; else node[steps.at(-1)] = value;
    }
    /** Resolves true when stored, false when the database refused it. Keeps trying while the connection is down. */
    async put(path, value) {
      for (let tries = 0; ; tries++) {
        try {
          const r = await fetch(url(`rooms/${this.id}/${path}`), { method: 'PUT', body: JSON.stringify(value) });
          if (r.ok) { this.set(path.split('/'), value); this.onchange?.(); return true; }
          if (r.status === 401 || r.status === 403) return false;
        } catch { /* offline: try again */ }
        if (tries === 1) Cozy.toast('Connection lost, trying again', 3000);
        await Cozy.sleep(Math.min(8000, 600 * 2 ** tries));
      }
    }
    async write(n, action) {
      if (await this.put('log/' + key(n), JSON.stringify(action))) return;
      // refused: normally because another device already made this move, and it is on its way to us
      const there = await (await fetch(url(`rooms/${this.id}/log/${key(n)}`))).json();
      if (there === null) throw new Error('The online room refused a move');
      this.set(['log', key(n)], there); this.onchange?.();
    }
    claim(i, who) { return this.put('seats/s' + i, who); }
    follow(id) { return this.put('next', id); }
  }

  Cozy.online = {
    device,
    available: () => !!window.COZY_DB && location.protocol.startsWith('http'),
    async create(start, seats) {
      const room = new Room(newId(14));
      if (!(await room.put('start', JSON.stringify(start)))) throw new Error('Could not create the online room');
      await Promise.all(seats.map((who, i) => who && room.claim(i, who)));
      room.listen(); await room.first;
      return room;
    },
    /** Resolves the room, or null when there is no such room. */
    async open(id) {
      const room = new Room(id); room.listen();
      await Promise.race([room.first, Cozy.sleep(12000)]);
      if (!room.tree.start) { room.close(); return null; }
      return room;
    },
  };
})();
