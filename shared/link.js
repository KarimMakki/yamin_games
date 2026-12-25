/* A live connection to tools/phones.js that repairs itself. Used by the big screen (phones.js) and by the phones (phone/phone.js). */
(function () {
  'use strict';
  const WAIT = [100, 250, 500, 1000, 1500];

  /**
   * new Cozy.Link({ hello, receive, state })
   *   hello()       first message after every (re)connection, or null
   *   receive(msg)  every message
   *   state(open)   the connection came up or went down
   */
  Cozy.Link = class {
    constructor({ hello, receive, state }) {
      Object.assign(this, { hello, receive, state, open: false, tries: 0, ms: null, wanted: false });
      this.wake = () => { if (this.wanted && !document.hidden) this.probe(); };
      addEventListener('online', this.wake); addEventListener('pageshow', this.wake); addEventListener('focus', this.wake);
      document.addEventListener('visibilitychange', this.wake);
      addEventListener('pagehide', () => this.cut()); // browsers may keep a page frozen with its connection open; pageshow opens it again
      this.tick = Date.now(); setInterval(() => this.beat(), 1000);
    }
    start() { if (!this.wanted) { this.wanted = true; this.tries = 0; this.connect(); } }
    /** Close on purpose and stay closed until start(). */
    stop() { this.wanted = false; this.cut(); }
    send(msg) { if (!this.open) return false; this.ws.send(JSON.stringify(msg)); return true; }
    /** Bytes that have not left this device yet. */
    get queued() { return this.ws ? this.ws.bufferedAmount : 0; }

    connect() {
      clearTimeout(this.timer); this.cut();
      const ws = (this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/phones`)), mine = () => this.ws === ws;
      this.timer = setTimeout(() => mine() && this.retry(), 4000); // a phone that just woke up can hang here
      ws.onopen = () => {
        if (!mine()) return ws.close();
        clearTimeout(this.timer); this.open = true; this.tries = 0; this.heard = Date.now(); this.asked = 0;
        const first = this.hello(); if (first) this.send(first);
        this.state(true); this.ping();
      };
      ws.onmessage = (e) => {
        if (!mine()) return;
        this.heard = Date.now(); this.asked = 0;
        const m = JSON.parse(e.data);
        if (m.t === 'pong') this.ms = performance.now() - m.n; else if (m.t !== 'beat') this.receive(m);
      };
      ws.onclose = () => { if (mine()) this.retry(); };
    }
    /** Forget the current socket. Its late events are ignored. */
    cut() {
      clearTimeout(this.timer);
      const { ws, open } = this; this.ws = null; this.open = false;
      if (ws) { try { ws.close(); } catch { /* already gone */ } }
      if (open) this.state(false);
    }
    retry() { this.cut(); if (this.wanted) this.timer = setTimeout(() => this.connect(), WAIT[Math.min(this.tries++, WAIT.length - 1)]); }
    ping() { this.send({ t: 'ping', n: performance.now(), ms: this.ms }); }
    /** Is it really still there? Ask, and reconnect when no answer comes soon. */
    probe() {
      if (!this.open) { this.tries = 0; if (!this.ws || this.ws.readyState > 1) this.connect(); return; }
      if (!this.asked) { this.asked = Date.now(); this.ping(); }
    }
    beat() {
      const now = Date.now(), late = now - this.tick > 2500; this.tick = now;
      if (!this.open) return;
      if (late) { this.heard = now; this.asked = 0; this.probe(); return; } // this page was asleep: old times mean nothing
      if (now - this.heard > 6000 || (this.asked && now - this.asked > 1500)) return this.retry();
      if (++this.n % 2 === 0) this.ping();
    }
    n = 0;
  };
})();
