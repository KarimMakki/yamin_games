/* Firefly Jar: the rules of one night, pure, for the browser and for Node. See BRIEF.md.
   The meadow is seen from above: x to the right, y toward the viewer, in steps of about a pixel on a 1600 wide TV.
   step(w, inputs, dt) moves everything by dt seconds and returns what happened, as a list of events for the screen and the sounds. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, len = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /** Sizes, speeds and times. Lengths in steps, times in seconds. */
  const T = {
    HX: 720, HY: 410, r: 26, walk: 255, slow: 0.8, grip: 11, night: 60, dawn: 8,
    lure: 250, pull: 125, drift: 44, catch: 42, // a lit lantern calls fireflies from this far, and they come this fast
    scareR: 52, snatch: 2, stun: 1, safe: 4.5, rest: 4, // sneaking up on a lit gnome in the dark
    owlFirst: 9, owlGap: [9, 14], owlWarn: 1.7, owlSpeed: 620, owlTurn: 2.6, owlSee: 560, owlR: 62, owlStun: 1.4,
    itemGap: [6, 10], itemLife: 15, itemR: 44, honeyR: 330, boost: 1.45,
    goldGap: [9, 14], goldFlee: 290, goldSpeed: 235, gold: 3, // the golden one is faster than a gnome with its lantern up
    flies: (n) => Math.min(34, 9 + 3 * n), fresh: (n) => 0.25 + 0.3 * n, // how many there are at most, and how many new ones a second
  };
  const ITEMS = { honey: { name: 'Honey', line: 'They come to you, even in the dark', t: 7 }, lid: { name: 'Jar lid', line: 'Nothing gets out, once' }, swift: { name: 'Quick boots', line: 'Faster for a while', t: 6 } };
  const bush = (x, y, r = 46) => ({ type: 'bush', x, y, rx: r, ry: r * 0.78 }), tree = (x, y) => ({ type: 'tree', x, y, rx: 34, ry: 25 });
  const ARENAS = {
    meadow: { name: 'The Meadow', line: 'Wide and open', pond: 0, blocks: [bush(-390, -150), bush(400, 140), bush(-290, 235, 38), bush(300, -225, 38)] },
    pond: { name: 'The Pond', line: 'Fireflies love the water. Lure them out!', pond: 0.5, blocks: [{ type: 'pond', x: 0, y: 10, rx: 250, ry: 160 }, bush(-540, -250, 38), bush(545, 265, 38)] },
    orchard: { name: 'The Orchard', line: 'Trees to slip behind', pond: 0, blocks: [tree(-440, -200), tree(-150, -50), tree(150, -235), tree(430, -70), tree(-330, 190), tree(40, 205), tree(360, 240)] },
  };
  /** The meadows of a game, never the same twice in a row. */
  const route = (nights, random = Math.random) => { const all = Object.keys(ARENAS), out = []; while (out.length < nights) { const rest = all.filter((a) => a !== out.at(-1) && (out.length % all.length ? !out.slice(-(out.length % all.length)).includes(a) : true)); out.push(rest[Math.floor(random() * rest.length)]); } return out; };

  const between = (w, [a, b]) => a + w.random() * (b - a);
  /** 0 on the middle of a block, 1 on its edge, as seen by something r wide. */
  const inside = (b, x, y, r) => { const dx = (x - b.x) / (b.rx + r), dy = (y - b.y) / (b.ry + r); return dx * dx + dy * dy; };
  const blocked = (w, x, y, r = T.r) => w.blocks.some((b) => inside(b, x, y, r * 0.7) < 1);
  const keepOut = (w, s) => { for (const b of w.blocks) { const q = inside(b, s.x, s.y, T.r * 0.7); if (q < 1) { const k = 1 / (Math.sqrt(q) || 0.001); s.x = b.x + (s.x - b.x) * k; s.y = b.y + (s.y - b.y) * k; } } s.x = clamp(s.x, -T.HX, T.HX); s.y = clamp(s.y, -T.HY, T.HY); };
  const fly = (w, kind, at) => {
    const r = w.random; let x, y;
    if (at) [x, y] = at; else if (w.kind.pond && r() < w.kind.pond) { const p = w.blocks[0], a = r() * TAU, d = Math.sqrt(r()) * 0.85; x = p.x + Math.cos(a) * p.rx * d; y = p.y + Math.sin(a) * p.ry * d; } else { x = (r() * 2 - 1) * (T.HX - 40); y = (r() * 2 - 1) * (T.HY - 40); }
    const f = { id: w.ids++, kind, x, y, vx: 0, vy: 0, a: r() * TAU, v: T.drift * (0.6 + r() * 0.8), ph: r() * TAU, free: 0, age: 0, to: -1 }; w.flies.push(f); return f;
  };

  /** A new night. count: how many gnomes; arena: a key of ARENAS; random: a function like Math.random. */
  const create = ({ count, arena = 'meadow', random = Math.random }) => {
    const kind = ARENAS[arena], w = { arena, kind, random, time: 0, over: false, ids: 1, blocks: kind.blocks.map((b, id) => ({ ...b, id })), flies: [], items: [], gnomes: [], itemIn: 0, goldIn: 0, dawned: false };
    w.owl = { state: 'away', t: T.owlFirst + random() * 3, x: 0, y: -T.HY - 150, a: Math.PI / 2, visits: 0 }; w.itemIn = 4 + random() * 3; w.goldIn = between(w, T.goldGap);
    for (let i = 0; i < count; i++) { const a = -Math.PI / 2 + (i / count) * TAU, s = { i, x: Math.cos(a) * 330, y: Math.sin(a) * 250, vx: 0, vy: 0, face: a + Math.PI, lit: false, jar: 0, stun: 0, safe: 0, rest: 0, honey: 0, swift: 0, lid: false, caught: 0, lost: 0, won: 0, sneaks: 0, place: 0 }; keepOut(w, s); w.gnomes.push(s); }
    for (let n = T.flies(count); n > 0; n--) fly(w, 'plain');
    return w;
  };
  /** How far the sun is up: 0 at night, 1 when the night is over. */
  const sun = (w) => clamp((w.time - (T.night - T.dawn)) / T.dawn, 0, 1);

  /** Something frightens gnome b: another gnome out of the dark (by), or the owl (by is null). Fireflies get out. */
  const scare = (w, b, by, events) => {
    b.safe = T.safe; if (by) by.rest = T.rest;
    if (b.lid) { b.lid = false; events.push({ type: 'saved', i: b.i, by: by ? by.i : null }); return; }
    const lost = by ? Math.min(b.jar, 2 + Math.floor(b.jar / 5)) : Math.ceil(b.jar / 2), got = by ? Math.min(T.snatch, lost) : 0;
    b.jar -= lost; b.lost += lost; b.stun = by ? T.stun : T.owlStun; b.lit = false; if (by) { by.jar += got; by.won += got; by.sneaks++; }
    for (let n = 0; n < lost - got; n++) { const f = fly(w, 'plain', [b.x, b.y]); f.free = 1.3; f.vx = Math.cos(f.a) * 300; f.vy = Math.sin(f.a) * 300; }
    events.push({ type: 'scare', i: b.i, by: by ? by.i : null, lost, got });
  };

  /** inputs: one { x, y, light } for each gnome; x and y from -1 to 1, light is the lantern held up. */
  const step = (w, inputs, dt) => {
    const events = [], r = w.random; if (w.over) return events; w.time += dt;
    if (!w.dawned && w.time >= T.night - T.dawn) { w.dawned = true; events.push({ type: 'dawn' }); }
    // gnomes
    for (const s of w.gnomes) {
      const o = inputs[s.i] || {}; s.stun = Math.max(0, s.stun - dt); s.safe = Math.max(0, s.safe - dt); s.rest = Math.max(0, s.rest - dt);
      if (s.honey > 0 && (s.honey -= dt) <= 0) { s.honey = 0; events.push({ type: 'spent', i: s.i, item: 'honey' }); } if (s.swift > 0 && (s.swift -= dt) <= 0) { s.swift = 0; events.push({ type: 'spent', i: s.i, item: 'swift' }); }
      let ix = o.x || 0, iy = o.y || 0; const n = len(ix, iy); if (n > 1) { ix /= n; iy /= n; } if (s.stun > 0) ix = iy = 0;
      const lit = !!o.light && s.stun <= 0; if (lit !== s.lit) { s.lit = lit; events.push({ type: lit ? 'on' : 'off', i: s.i }); }
      const sp = T.walk * (s.swift > 0 ? T.boost : 1) * (s.lit ? T.slow : 1), k = Math.min(1, dt * T.grip);
      s.vx += (ix * sp - s.vx) * k; s.vy += (iy * sp - s.vy) * k; s.x += s.vx * dt; s.y += s.vy * dt; if (n > 0.2) s.face = Math.atan2(iy, ix); keepOut(w, s);
    }
    for (const a of w.gnomes) for (const b of w.gnomes) if (a.i < b.i) { const d = len(b.x - a.x, b.y - a.y) || 0.01, gap = T.r * 1.5 - d; if (gap > 0) { const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d; a.x -= ux * gap / 2; a.y -= uy * gap / 2; b.x += ux * gap / 2; b.y += uy * gap / 2; } }
    for (const s of w.gnomes) keepOut(w, s); // pushed by another gnome, but never into a bush or off the meadow
    // out of the dark: whoever has the lantern down frightens whoever holds one up
    for (const a of w.gnomes) if (!a.lit && a.stun <= 0 && a.rest <= 0) { const b = w.gnomes.find((q) => q !== a && q.lit && q.safe <= 0 && q.jar > 0 && len(q.x - a.x, q.y - a.y) < T.scareR); if (b) scare(w, b, a, events); }
    // the owl: it hoots, then comes for a lantern that is still up
    const owl = w.owl;
    if (owl.state === 'away') { if ((owl.t -= dt) <= 0) { if (w.time > T.night - T.dawn - 4) owl.t = 99; else { owl.state = 'warn'; owl.t = T.owlWarn; owl.x = (r() * 2 - 1) * 520; owl.y = -T.HY - 150; owl.a = Math.PI / 2; owl.visits++; events.push({ type: 'hoot', x: owl.x }); } } }
    else if (owl.state === 'warn') { if ((owl.t -= dt) <= 0) { owl.state = 'dive'; owl.t = 0; const g = w.gnomes.filter((s) => s.lit).sort((p, q) => len(p.x - owl.x, p.y - owl.y) - len(q.x - owl.x, q.y - owl.y))[0]; owl.a = g ? Math.atan2(g.y - owl.y, g.x - owl.x) : Math.atan2(T.HY, -owl.x * 0.6); events.push({ type: 'dive' }); } }
    else {
      owl.t += dt;
      if (owl.state === 'dive') {
        let g = null, gd = T.owlSee; for (const s of w.gnomes) if (s.lit && s.safe <= 0) { const d = len(s.x - owl.x, s.y - owl.y); if (d < gd) { gd = d; g = s; } }
        if (g) { let turn = Math.atan2(g.y - owl.y, g.x - owl.x) - owl.a; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); owl.a += clamp(turn, -T.owlTurn * dt, T.owlTurn * dt); if (gd < T.owlR) { scare(w, g, null, events); owl.state = 'leave'; } }
      }
      const v = T.owlSpeed * (owl.state === 'leave' ? 1.15 : 1); owl.x += Math.cos(owl.a) * v * dt; owl.y += Math.sin(owl.a) * v * dt;
      if (Math.abs(owl.x) > T.HX + 260 || Math.abs(owl.y) > T.HY + 260 || owl.t > 5) { owl.state = 'away'; owl.t = between(w, T.owlGap); events.push({ type: 'gone' }); }
    }
    // fireflies: they drift, come to a light, and the golden one runs from it
    for (const f of w.flies) {
      f.age += dt; f.free = Math.max(0, f.free - dt); f.ph += dt * (2.2 + (f.id % 5) * 0.3); let tx, ty, sp, who = null, wd = 1e9;
      if (f.kind === 'gold') { for (const s of w.gnomes) if (s.lit) { const d = len(s.x - f.x, s.y - f.y); if (d < T.goldFlee && d < wd) { wd = d; who = s; } } }
      else if (f.free <= 0) for (const s of w.gnomes) { const reach = s.lit ? T.lure : s.honey > 0 ? T.honeyR : 0, d = reach && len(s.x - f.x, s.y - f.y); if (reach && d < reach && d < wd) { wd = d; who = s; } }
      if (who && f.kind === 'gold') { tx = (f.x - who.x) / (wd || 1); ty = (f.y - who.y) / (wd || 1); sp = T.goldSpeed; f.a = Math.atan2(ty, tx); if (Math.abs(f.x) > T.HX - 30) tx = -Math.sign(f.x) * 0.2; if (Math.abs(f.y) > T.HY - 30) ty = -Math.sign(f.y) * 0.2; }
      else if (who) { tx = (who.x - f.x) / (wd || 1); ty = (who.y - f.y) / (wd || 1); sp = T.pull; f.a = Math.atan2(ty, tx); }
      else { f.a += (r() - 0.5) * 5 * dt; if (Math.abs(f.x) > T.HX - 50 || Math.abs(f.y) > T.HY - 50) f.a = Math.atan2(-f.y, -f.x) + (r() - 0.5); tx = Math.cos(f.a); ty = Math.sin(f.a); sp = f.v * (f.kind === 'gold' ? 1.3 : 1); }
      f.to = who && f.kind !== 'gold' ? who.i : -1; const k = Math.min(1, dt * (f.free > 0 ? 1.5 : 4)); f.vx += (tx * sp - f.vx) * k; f.vy += (ty * sp - f.vy) * k; f.x = clamp(f.x + f.vx * dt, -T.HX - 10, T.HX + 10); f.y = clamp(f.y + f.vy * dt, -T.HY - 10, T.HY + 10);
    }
    // into the jar
    for (const s of w.gnomes) if (s.stun <= 0) for (let n = w.flies.length - 1; n >= 0; n--) { const f = w.flies[n]; if (f.free > 0 || len(f.x - s.x, f.y - s.y) > T.catch) continue; const worth = f.kind === 'gold' ? T.gold : 1; w.flies.splice(n, 1); s.jar += worth; s.caught += worth; events.push({ type: 'caught', i: s.i, kind: f.kind, x: f.x, y: f.y, jar: s.jar }); }
    // new ones come out of the grass
    const want = T.flies(w.gnomes.length), plain = w.flies.filter((f) => f.kind === 'plain').length; if (plain < want && r() < dt * T.fresh(w.gnomes.length)) fly(w, 'plain');
    if ((w.goldIn -= dt) <= 0) { w.goldIn = between(w, T.goldGap); if (!w.flies.some((f) => f.kind === 'gold') && !w.dawned) { const side = r() < 0.5 ? -1 : 1, f = fly(w, 'gold', [side * (T.HX - 20), (r() * 2 - 1) * (T.HY - 60)]); f.a = side > 0 ? Math.PI : 0; events.push({ type: 'gold', x: f.x, y: f.y }); } }
    // mushrooms with something good in them
    if ((w.itemIn -= dt) <= 0) {
      w.itemIn = between(w, T.itemGap);
      if (w.items.length < 2 && !w.dawned) for (let tries = 0; tries < 30; tries++) { const x = (r() * 2 - 1) * (T.HX - 90), y = (r() * 2 - 1) * (T.HY - 70); if (blocked(w, x, y, 60) || w.gnomes.some((s) => len(s.x - x, s.y - y) < 150) || w.items.some((q) => len(q.x - x, q.y - y) < 200)) continue; const type = Object.keys(ITEMS)[Math.floor(r() * 3)], q = { id: w.ids++, type, x, y, t: 0 }; w.items.push(q); events.push({ type: 'sprout', id: q.id, item: type, x, y }); break; }
    }
    for (let n = w.items.length - 1; n >= 0; n--) {
      const q = w.items[n]; q.t += dt; const s = q.t > 0.4 && w.gnomes.find((p) => p.stun <= 0 && len(p.x - q.x, p.y - q.y) < T.itemR);
      if (s) { w.items.splice(n, 1); if (q.type === 'lid') s.lid = true; else s[q.type] = ITEMS[q.type].t; events.push({ type: 'item', i: s.i, item: q.type, x: q.x, y: q.y }); } else if (q.t > T.itemLife) { w.items.splice(n, 1); events.push({ type: 'wilt', x: q.x, y: q.y }); }
    }
    if (w.time >= T.night) { w.over = true; for (const s of w.gnomes) { s.lit = false; s.place = 1 + w.gnomes.filter((q) => q.jar > s.jar).length; } events.push({ type: 'end' }); }
    return events;
  };

  const api = { T, ITEMS, ARENAS, route, create, step, sun, blocked, inside };
  if (typeof module !== 'undefined') module.exports = api; else root.FireflyRules = api;
})(typeof window === 'undefined' ? globalThis : window);
